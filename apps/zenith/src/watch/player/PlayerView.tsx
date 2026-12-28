import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';
import type { WebViewRef } from '@/watch/player/bridge';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { SERVERS as PROVIDERS, embedUrl } from './servers';
import { isWrongVideo } from './wrongVideo';
import { openInVlc, vlcAvailable } from './vlc';
import type { StreamSource } from './protocol';
import { formatTimestamp } from '@/watch/lib/time';
import { js, makeToken } from './bridge';
import { PlayerSurface } from './PlayerSurface';
import SeekBar from './SeekBar';
import PlayerMenu, { type MenuPage } from './PlayerMenu';
import PlayerSettings, { type SettingsTab } from './PlayerSettings';
import { INTRO_JUMP, menuRows, nextSubtitle, rememberedCommands, showSkipIntro, sleepDue, type KeyAction, type Sleep, type SleepMode } from './controls';
import { parseCues } from './ownSubtitles';
import { pickSubtitleFile } from './subtitleFile';
import { toggleWindowFullscreen, useMouseWake, useOwnKeys, usePlayerKeys } from './usePlayerKeys';
import VolumeSlider from './VolumeSlider';

/** Desktop: play, skip and volume sit in the bar (a mouse); the phone keeps the big middle buttons. */
const DESKTOP = Platform.OS === 'web';
import { Glass } from '@/ui/kit/Glass';
import GestureLayer from './GestureLayer';
import { fillScale } from './gestures';
import { resetBrightness } from './device';
import { setPlayerSettings, usePlayerSettings } from './playerSettingsStore';
import type { PlayableMedia, PlayerCommand, PlayerHandle, PlayerState } from './types';
import { checkAppMessage } from './protocol';
import { slipped, startAt } from './autoplay';
import { chrome } from './chrome';
import { lastServerIndex, rememberServer } from './lastServer';
import { pickSubtitle } from './subtitlePick';
import { pickQuality } from './quality';
import { getWatchSettings } from '@/watch/store/settings';
import { hexAlpha } from '@/ui/kit/Glass';
import { makeStyles, useTheme } from '@/ui/theme';
import { Icon } from '@/ui/kit/Icon';

// After the viewer taps into the player, how long a server gets to start a
// stream before the next one is tried (START_TIMEOUT_MS on desktop).
const START_TIMEOUT_MS = 20000;
const NO_SERVER = 'No server could play this. Pick one to try again.';
const CONTROLS_HIDE_MS = 3000;
const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** What a set of controls gets to draw and do (the desktop's: src/desktop/watching/Controls.tsx). */
export interface ControlsProps {
  state: PlayerState | null;
  /** Zenith's controls work: the stream plays, and the server's own aren't on. */
  ready: boolean;
  serverControls: boolean;
  /** The mouse moved lately, or it's paused. */
  visible: boolean;
  server: string;
  fullscreen: boolean;
  skipSeconds: number;
  send: (command: PlayerCommand) => void;
  /** The mouse is on something that must stay. */
  wake: () => void;
  openMenu: (page: MenuPage) => void;
  /** Skips the intro; null when there's none to skip now. */
  skipIntro: (() => void) | null;
  onNext?: () => void;
}

export interface PlayerViewProps {
  media: PlayableMedia;
  /** Seconds to start from, applied once when the stream first reports its length. */
  resumeAt?: number;
  /** The second was asked for: not a saved place that may be the end. */
  exact?: boolean;
  /** Start the stream without a tap (Up next, or the viewer pressed Play already). */
  autoplay?: boolean;
  fullscreen: boolean;
  onFullscreenChange: (fullscreen: boolean) => void;
  /** Every report from the player bridge (null: the stream went away). */
  onState?: (state: PlayerState | null) => void;
  onEnded?: () => void;
  /** Shown as a button when there's a next episode. */
  onNext?: () => void;
  onBack?: () => void;
  /** Drawn over the video, under the controls (the Next episode card). */
  overlay?: React.ReactNode;
  /** Which server is in use and whether its own controls are on (for buttons outside the player). */
  onInfo?: (info: { server: number; servers: string[]; serverControls: boolean }) => void;
  /** Controls to draw instead of the player's own. */
  controls?: (c: ControlsProps) => React.ReactNode;
  /** Hears each key first; true: it's done. */
  onKey?: (action: KeyAction) => boolean;
}

/**
 * The player: a server's embed page in a WebView, with Zenith's in-frame
 * script (frame.js) running in its frames, and Zenith's own controls drawn
 * over the picture once the stream plays.
 */
const PlayerView = forwardRef<PlayerHandle, PlayerViewProps>(function PlayerView(props, ref) {
  const t = useTheme();
  const styles = useStyles();
  const { media, resumeAt, exact, autoplay, fullscreen, onFullscreenChange, onState, onEnded, onNext, onBack, overlay, controls, onKey } = props;
  const web = useRef<WebViewRef>(null);
  const token = useMemo(makeToken, []);
  const [providerIndex, setProviderIndex] = useState(lastServerIndex);
  const tried = useRef(new Set<number>([providerIndex]));
  const [state, setState] = useState<PlayerState | null>(null);
  const [loading, setLoading] = useState(true);
  const [serverControls, setServerControls] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  // The gear menu (its page) and the All settings window (its tab).
  const [menu, setMenu] = useState<MenuPage | null>(null);
  const openMenu = (page: MenuPage) => setMenu(page);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Linux desktop: the stream's address, for "Play in VLC".
  const [stream, setStream] = useState<StreamSource | null>(null);
  const [canVlc, setCanVlc] = useState(false);
  useEffect(() => {
    void vlcAvailable().then(setCanVlc);
  }, []);
  const prefs = usePlayerSettings();
  const { gestures } = prefs;
  // For this video only: subtitle timing, the sleep timer, whether Skip intro was used.
  const [delay, setDelay] = useState(0);
  const [sleep, setSleep] = useState<Sleep>({ mode: 'off', startedAt: 0 });
  const sleepRef = useRef(sleep);
  sleepRef.current = sleep;
  const [introUsed, setIntroUsed] = useState(false);
  const remembered = useRef(false);
  /** When the remembered volume and speed were sent (the next reports still show the old ones). */
  const rememberedAt = useRef(0);
  // The screen lock (against stray touches) and the picture filling the screen.
  const [screenLocked, setScreenLocked] = useState(false);
  const [fill, setFill] = useState(false);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const resumed = useRef(false);
  const startTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbacks = useRef({ onState, onEnded });
  const subtitlesApplied = useRef(false);
  const qualityApplied = useRef(false);
  callbacks.current = { onState, onEnded };

  const provider = PROVIDERS[providerIndex];
  const url = embedUrl(provider, media.type, media.id, media.season ?? 1, media.episode ?? 1, media.imdbId);
  const playing = state?.playing ?? false;
  // The page is built once; later titles, episodes and servers load into it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ready = state !== null;

  // The screen stays on while the stream plays, not while it's paused.
  useEffect(() => {
    if (!playing) return;
    void activateKeepAwakeAsync('player');
    return () => {
      void deactivateKeepAwake('player');
    };
  }, [playing]);

  // The jump to where you were, until the video plays from there. A jump of your own ends it.
  const jump = useRef<{ to: number; tries: number; at: number } | null>(null);
  // Where the video was when its server changed: the next one starts there.
  const place = useRef<number | null>(null);
  const send = useCallback((command: PlayerCommand) => {
    if (command.action === 'seek' || command.action === 'seekBy') jump.current = null;
    web.current?.injectJavaScript(js.command(command));
  }, []);

  // A new title, episode or server: load it in the same page.
  const first = useRef(true);
  useEffect(() => {
    setStream(null);
    resumed.current = false;
    jump.current = null;
    wrongRef.current = false;
    qualityApplied.current = false;
    setState(null);
    setLoading(true);
    if (first.current) {
      first.current = false;
      return;
    }
    web.current?.injectJavaScript(js.load(url, true));
  }, [url]);

  // A new title or episode starts again from the first server.
  useEffect(() => {
    const first = lastServerIndex();
    tried.current = new Set([first]);
    place.current = null;
    setProviderIndex(first);
  }, [media.type, media.id, media.season, media.episode]);

  const clearStartTimer = () => {
    if (startTimer.current) clearTimeout(startTimer.current);
    startTimer.current = null;
  };

  const nextServer = useCallback((reason: string) => {
    clearStartTimer();
    const next = PROVIDERS.findIndex((_, i) => !tried.current.has(i));
    if (next === -1) {
      setNotice(NO_SERVER);
      return;
    }
    tried.current.add(next);
    setNotice(`${reason} Trying ${PROVIDERS[next].name}…`);
    setProviderIndex(next);
    // The viewer already asked to play: the next server gets the same time to start, without
    // waiting for another tap, so a title no server has ends in "No server could play this".
    startTimer.current = setTimeout(() => {
      startTimer.current = null;
      nextServerRef.current(`${PROVIDERS[providerIndexRef.current].name} didn't start.`);
    }, START_TIMEOUT_MS);
  }, []);
  const nextServerRef = useRef(nextServer);
  nextServerRef.current = nextServer;

  useEffect(() => {
    // "No server could play this" stays until a server is picked; the others go after 4 s.
    if (!notice || notice === NO_SERVER) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => clearStartTimer, []);

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      // Every frame can post here on Android (ads included): only the
      // wrapper page's own, checked messages count.
      const message = checkAppMessage(event.nativeEvent.data, event.nativeEvent.url);
      if (!message) return;
      switch (message.c) {
        case 'state': {
          const next = message.p;
          // A server that plays something else when it lacks the title (a film far longer than the
          // episode): skipped like one that can't play it, before it's shown or saved.
          if (next && !resumed.current && isWrongVideo(next.duration, runtimeRef.current)) {
            if (!wrongRef.current) {
              wrongRef.current = true;
              nextServer(`${PROVIDERS[providerIndexRef.current].name} played a different video.`);
            }
            return;
          }
          setState(next);
          if (next && next.time > 5) rememberServer(providerIndexRef.current);
          callbacks.current.onState?.(next);
          if (!next) return;
          setLoading(false);
          clearStartTimer();
          if (!resumed.current && next.duration > 0) {
            resumed.current = true;
            if (!serverControlsRef.current) send({ action: 'clean', on: true });
            const to = startAt({ at: place.current ?? resumeAt, duration: next.duration, time: next.time, exact: place.current !== null || !!exact });
            if (to !== null) {
              send({ action: 'seek', time: to });
              jump.current = { to, tries: 1, at: Date.now() };
            }
          } else if (jump.current) {
            const { to, tries, at } = jump.current;
            if (slipped({ to, time: next.time, tries, waited: Date.now() - at })) {
              send({ action: 'seek', time: to });
              jump.current = { to, tries: tries + 1, at: Date.now() };
            } else if (next.playing && next.time >= 5) jump.current = null;
          }
          // Your subtitle language, turned on once per video when its tracks first arrive;
          // what you pick in the panel afterwards stays.
          if (!subtitlesApplied.current && next.tracks.length > 0) {
            subtitlesApplied.current = true;
            const index = pickSubtitle(next.tracks, getWatchSettings().player.subtitleLanguage);
            if (index >= 0 && next.track !== index) send({ action: 'setTrack', index });
          }
          // Your preferred quality, once per server load when its qualities first show;
          // what you pick in the panel afterwards stays.
          if (!qualityApplied.current && next.qualities.length > 1) {
            qualityApplied.current = true;
            const want = pickQuality(next.qualities, getWatchSettings().player.quality);
            if (want && want !== next.quality) send({ action: 'setQuality', quality: want });
          }
          // Remembered volume and speed, once per video.
          if (!remembered.current) {
            remembered.current = true;
            rememberedAt.current = Date.now();
            const p = getWatchSettings().player;
            if (p.remember) for (const c of rememberedCommands(p.remembered)) send(c);
          }
          if (next.event === 'ended') {
            // The sleep timer's "after this episode": stop here, no next episode.
            if (sleepDue(sleepRef.current, Date.now(), true)) {
              setSleep({ mode: 'off', startedAt: 0 });
              setNotice('Sleep timer: stopped.');
              break;
            }
            callbacks.current.onEnded?.();
          }
          break;
        }
        case 'problem':
          // A playing stream isn't interrupted by a "not found" from elsewhere on the page.
          if (readyRef.current) break;
          nextServer(`${PROVIDERS[providerIndexRef.current].name} can't play this.`);
          break;
        case 'load':
          setLoading(false);
          break;
        case 'stream':
          setStream(message.p);
          break;
      }
    },
    [nextServer, resumeAt, exact, send]
  );

  useEffect(() => {
    if (!fullscreen) {
      resetBrightness();
      setFill(false);
      setScreenLocked(false);
    }
  }, [fullscreen]);
  useEffect(() => () => resetBrightness(), []);

  // The look follows the settings: picture fit, volume boost, subtitle look (sent again for each
  // new stream, as a new server's page knows nothing of it).
  useEffect(() => {
    if (!ready) return;
    send({ action: 'setFit', fit: prefs.fit });
    send({ action: 'setBoost', gain: prefs.boost });
    send({ action: 'setSubtitleStyle', style: { size: prefs.subtitleSize, colour: prefs.subtitleColour, box: prefs.subtitleBox, raise: prefs.subtitleRaise } });
  }, [ready, prefs.fit, prefs.boost, prefs.subtitleSize, prefs.subtitleColour, prefs.subtitleBox, prefs.subtitleRaise, send]);
  useEffect(() => {
    if (ready) send({ action: 'setSubtitleDelay', seconds: delay });
  }, [ready, delay, send]);

  // Remember volume and speed as they change (once this video's remembered ones were applied).
  const volume = state?.volume;
  const rate = state?.rate;
  useEffect(() => {
    if (!remembered.current || volume === undefined || rate === undefined || Date.now() - rememberedAt.current < 3000) return;
    const p = getWatchSettings().player;
    if (!p.remember || (p.remembered?.volume === volume && p.remembered?.rate === rate)) return;
    setPlayerSettings({ remembered: { volume, rate } });
  }, [volume, rate]);

  // The sleep timer's 30 and 60 minutes.
  useEffect(() => {
    if (sleep.mode !== '30' && sleep.mode !== '60') return;
    const timer = setInterval(() => {
      if (!sleepDue(sleepRef.current, Date.now(), false)) return;
      send({ action: 'pause' });
      setSleep({ mode: 'off', startedAt: 0 });
      setNotice('Sleep timer: paused.');
    }, 5000);
    return () => clearInterval(timer);
  }, [sleep.mode, send]);

  const openFile = () => {
    setMenu(null);
    pickSubtitleFile().then(
      (file) => {
        if (!file) return;
        const cues = parseCues(file.text);
        if (!cues.length) return setNotice('Zenith can’t read subtitles in that file.');
        send({ action: 'addSubtitles', label: file.name.slice(0, 80), cues: cues.slice(0, 20000) });
        setNotice(`Subtitles: ${file.name}`);
      },
      (e: unknown) => setNotice(e instanceof Error ? e.message : String(e))
    );
  };

  const wrongRef = useRef(false);
  const runtimeRef = useRef(media.runtime);
  runtimeRef.current = media.runtime;
  const readyRef = useRef(false);
  readyRef.current = ready;
  const providerIndexRef = useRef(providerIndex);
  providerIndexRef.current = providerIndex;
  const serverControlsRef = useRef(serverControls);
  serverControlsRef.current = serverControls;

  // Before the stream plays, taps go to the server's page (its play button).
  // The first tap starts the clock on that server.
  const onTouchBeforeReady = () => {
    if (ready || startTimer.current) return;
    startTimer.current = setTimeout(() => {
      startTimer.current = null;
      nextServer(`${PROVIDERS[providerIndexRef.current].name} didn't start.`);
    }, START_TIMEOUT_MS);
  };

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_MS);
  }, []);

  useEffect(() => {
    if (!playing) {
      setControlsVisible(true);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    } else {
      showControls();
    }
  }, [playing, showControls]);

  const toggleServerControls = () => {
    const next = !serverControls;
    setServerControls(next);
    send({ action: 'clean', on: !next });
  };

  const ownControls = ready && !serverControls;

  // Desktop: the mouse moving over the player shows its controls; the pointer hides with them.
  useMouseWake(ownControls && !screenLocked, showControls, ownControls && playing && !controlsVisible && menu === null && settingsTab === null);

  useOwnKeys(ownControls);
  const introNow = ownControls && showSkipIntro({ isEpisode: media.type === 'tv', time: state?.time ?? 0, used: introUsed, enabled: prefs.skipIntro });
  const skipIntro = () => {
    setIntroUsed(true);
    send({ action: 'seekBy', delta: INTRO_JUMP });
  };

  // Desktop keys (none while a field has focus; Esc closes the menu or window first).
  usePlayerKeys(true, (action: KeyAction) => {
    if (action === 'close') {
      if (settingsTab) return setSettingsTab(null);
      if (menu) return setMenu(null);
    }
    if (onKey?.(action) || action === 'close') return;
    if (action === 'fullscreen') return void toggleWindowFullscreen();
    if (action === 'next') return onNext?.();
    if (!ready) return;
    showControls();
    switch (action) {
      case 'toggle':
        return send({ action: 'toggle' });
      case 'back':
        return send({ action: 'seekBy', delta: -prefs.skipSeconds });
      case 'forward':
        return send({ action: 'seekBy', delta: prefs.skipSeconds });
      case 'volUp':
        return send({ action: 'setVolume', volume: Math.min(1, Math.round(((state?.volume ?? 1) + 0.1) * 10) / 10) });
      case 'volDown':
        return send({ action: 'setVolume', volume: Math.max(0, Math.round(((state?.volume ?? 1) - 0.1) * 10) / 10) });
      case 'mute':
        return send({ action: 'setMuted', muted: !state?.muted });
      case 'subtitle':
        return send({ action: 'setTrack', index: nextSubtitle(state?.tracks.length ?? 0, state?.track ?? -1) });
      case 'intro':
        return introNow ? skipIntro() : undefined;
    }
  });
  const time = scrubTime ?? state?.time ?? 0;
  const duration = state?.duration ?? 0;

  const pickServer = (i: number) => {
    setNotice(null);
    tried.current.add(i);
    if (state && state.time > 5 && state.event !== 'ended') place.current = state.time;
    setProviderIndex(i);
    if (i !== providerIndex) return;
    resumed.current = false;
    jump.current = null;
    web.current?.injectJavaScript(js.load(url, true));
  };

  // Buttons outside the player (the title page's bar).
  const outside = useRef({ pickServer, toggleServerControls });
  outside.current = { pickServer, toggleServerControls };
  useImperativeHandle(
    ref,
    () => ({
      command: send,
      pickServer: (i: number) => outside.current.pickServer(i),
      reload: () => outside.current.pickServer(providerIndexRef.current),
      toggleServerControls: () => outside.current.toggleServerControls(),
    }),
    [send]
  );
  const info = useRef(props.onInfo);
  info.current = props.onInfo;
  useEffect(() => {
    info.current?.({ server: providerIndex, servers: PROVIDERS.map((s) => s.name), serverControls });
  }, [providerIndex, serverControls]);

  return (
    <View style={[styles.root, fullscreen && styles.fullscreen]} onLayout={(e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <View
        style={[StyleSheet.absoluteFill, fullscreen && fill && { transform: [{ scale: fillScale(box.width, box.height) }] }]}
        onTouchStart={onTouchBeforeReady}
      >
        <PlayerSurface webRef={web} token={token} initialUrl={url} autoplay={!!autoplay} onMessage={onMessage} />
      </View>

      {overlay}

      {canVlc && stream ? (
        <Pressable
          onPress={() => openInVlc(stream, media.episodeTitle ? `${media.title} · ${media.episodeTitle}` : media.title).then(() => setNotice('Playing in VLC.'), (e) => setNotice(String(e)))}
          accessibilityRole="button"
          accessibilityLabel="Play in VLC"
          style={styles.vlc}
        >
          <Text style={styles.vlcText}>Play in VLC</Text>
        </Pressable>
      ) : null}

      {/* Over a playing stream with our controls, taps never reach the server's page (its ads). */}
      {ownControls && !controls && (
        <GestureLayer
          fullscreen={fullscreen}
          gestures={gestures}
          skipSeconds={prefs.skipSeconds}
          locked={screenLocked}
          onTap={() => (controlsVisible && playing ? setControlsVisible(false) : showControls())}
          onSkip={(seconds) => {
            send({ action: 'seekBy', delta: seconds });
            return true;
          }}
          onFullscreen={onFullscreenChange}
          onZoom={setFill}
        />
      )}

      {/* With the controls hidden, a thin line still shows how far along it is. */}
      {ownControls && !controlsVisible && duration > 0 && (
        <View pointerEvents="none" style={styles.thinTrack}>
          <View style={[styles.thinFill, { width: `${Math.min(100, ((state?.time ?? 0) / duration) * 100)}%` }]} />
        </View>
      )}

      {/* Locked: only the unlock button answers, when a tap brings it up. */}
      {ownControls && screenLocked && controlsVisible && (
        <View style={styles.unlockWrap} pointerEvents="box-none">
          <Pressable
            onPress={() => {
              setScreenLocked(false);
              void Haptics.selectionAsync().catch(() => {});
              showControls();
            }}
            style={styles.unlock}
            accessibilityLabel="Unlock the screen"
          >
            <Icon name="lock-open-outline" color={chrome.black} size={16} />
            <Text style={styles.unlockText}>Tap to unlock</Text>
          </Pressable>
        </View>
      )}

      {loading && !ready && (
        <View style={styles.center} pointerEvents="none">
          <ActivityIndicator color={t.c.accent} size="large" />
        </View>
      )}

      {controls?.({ state, ready: ownControls, serverControls, visible: controlsVisible, server: provider.name, fullscreen, skipSeconds: prefs.skipSeconds, send, wake: showControls, openMenu, skipIntro: introNow ? skipIntro : null, onNext })}

      {!controls && (!ready || serverControls) && (
        <View style={styles.preTop} pointerEvents="box-none">
          {onBack && (
            <IconButton onPress={onBack} label="Back">
              <Icon name="chevron-back" color={chrome.white} size={22} />
            </IconButton>
          )}
          <View style={{ flex: 1 }} />
          {serverControls && (
            <IconButton onPress={() => openMenu('root')} label="Player menu">
              <Icon name="settings-outline" color={chrome.white} size={18} />
            </IconButton>
          )}
          <Pressable onPress={() => openMenu('server')} style={styles.serverPill}>
            <Icon name="server-outline" color={chrome.white} size={14} />
            <Text style={styles.serverText}>{provider.name}</Text>
          </Pressable>
          <IconButton onPress={() => onFullscreenChange(!fullscreen)} label="Fullscreen">
            {fullscreen ? <Icon name="contract" color={chrome.white} size={18} /> : <Icon name="expand" color={chrome.white} size={18} />}
          </IconButton>
        </View>
      )}

      {!controls && ownControls && controlsVisible && !screenLocked && (
        <View style={[StyleSheet.absoluteFill, styles.controls]} pointerEvents="box-none">
          <View style={styles.topRow} pointerEvents="box-none">
            {onBack && (
              <IconButton onPress={onBack} label="Back">
                <Icon name="chevron-back" color={chrome.white} size={22} />
              </IconButton>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>{media.title}</Text>
              {media.type === 'tv' && (
                <Text style={styles.subtitle} numberOfLines={1}>
                  S{media.season} · E{media.episode}
                  {media.episodeTitle ? ` · ${media.episodeTitle}` : ''}
                </Text>
              )}
            </View>
            <Pressable onPress={() => openMenu('server')} style={styles.serverPill}>
              <Icon name="server-outline" color={chrome.white} size={14} />
              <Text style={styles.serverText}>{provider.name}</Text>
            </Pressable>
          </View>

          {DESKTOP ? (
            <View style={styles.middleRow} pointerEvents="none">
              {state?.buffering && <ActivityIndicator color={chrome.white} size="large" />}
            </View>
          ) : (
          <View style={styles.middleRow} pointerEvents="box-none">
            <IconButton big onPress={() => send({ action: 'seekBy', delta: -prefs.skipSeconds })} label={`Back ${prefs.skipSeconds} seconds`}>
              <Icon name="arrow-undo" color={chrome.white} size={26} />
            </IconButton>
            <View>
              <IconButton huge onPress={() => send({ action: 'toggle' })} label={playing ? 'Pause' : 'Play'}>
                {playing ? <Icon name="pause" color={chrome.white} size={34} /> : <Icon name="play" color={chrome.white} size={34} />}
              </IconButton>
              {/* Loading shows under the button, not instead of it. */}
              {state?.buffering && <ActivityIndicator color={chrome.white} size="small" style={styles.buffering} />}
            </View>
            <IconButton big onPress={() => send({ action: 'seekBy', delta: prefs.skipSeconds })} label={`Forward ${prefs.skipSeconds} seconds`}>
              <Icon name="arrow-redo" color={chrome.white} size={26} />
            </IconButton>
          </View>
          )}

          <View style={styles.bottom} pointerEvents="box-none">
            <View style={styles.timeRow} pointerEvents="none">
              <Text style={styles.time}>{formatTimestamp(time)}</Text>
              <Text style={styles.time}>{formatTimestamp(duration)}</Text>
            </View>
            <SeekBar
              time={state?.time ?? 0}
              duration={duration}
              buffered={state?.buffered ?? 0}
              onScrub={(t) => {
                setScrubTime(t);
                if (t !== null) showControls();
              }}
              onSeek={(t) => send({ action: 'seek', time: t })}
            />
            <View style={styles.buttonsRow}>
              {DESKTOP && (
                <>
                  <IconButton onPress={() => send({ action: 'toggle' })} label={playing ? 'Pause' : 'Play'}>
                    {playing ? <Icon name="pause" color={chrome.white} size={22} /> : <Icon name="play" color={chrome.white} size={22} />}
                  </IconButton>
                  <IconButton onPress={() => send({ action: 'seekBy', delta: -prefs.skipSeconds })} label={`Back ${prefs.skipSeconds} seconds`}>
                    <SkipIcon back seconds={prefs.skipSeconds} />
                  </IconButton>
                  <IconButton onPress={() => send({ action: 'seekBy', delta: prefs.skipSeconds })} label={`Forward ${prefs.skipSeconds} seconds`}>
                    <SkipIcon seconds={prefs.skipSeconds} />
                  </IconButton>
                  <VolumeSlider
                    volume={state?.volume ?? 1}
                    muted={state?.muted ?? false}
                    onChange={(volume) => {
                      if (state?.muted && volume > 0) send({ action: 'setMuted', muted: false });
                      send({ action: 'setVolume', volume });
                    }}
                    onMute={() => send({ action: 'setMuted', muted: !state?.muted })}
                  />
                </>
              )}
              {(state?.tracks.length ?? 0) > 0 && (
                <IconButton onPress={() => openMenu('subtitles')} label="Subtitles">
                  <Icon name="logo-closed-captioning" color={state && state.track >= 0 ? t.c.accent : chrome.white} size={20} />
                </IconButton>
              )}
              <IconButton onPress={() => openMenu('root')} label="Player menu">
                <Icon name="settings-outline" color={chrome.white} size={20} />
              </IconButton>
              <IconButton
                onPress={() => {
                  setScreenLocked(true);
                  void Haptics.selectionAsync().catch(() => {});
                  showControls();
                }}
                label="Lock the screen"
              >
                <Icon name="lock-closed-outline" color={chrome.white} size={20} />
              </IconButton>
              <View style={{ flex: 1 }} />
              {onNext && (
                <Pressable onPress={onNext} style={styles.nextButton}>
                  <Icon name="play-skip-forward" color={chrome.white} size={16} />
                  <Text style={styles.nextText}>Next episode</Text>
                </Pressable>
              )}
              <IconButton onPress={() => onFullscreenChange(!fullscreen)} label="Fullscreen">
                {fullscreen ? <Icon name="contract" color={chrome.white} size={20} /> : <Icon name="expand" color={chrome.white} size={20} />}
              </IconButton>
            </View>
          </View>
        </View>
      )}

      {notice && (
        <View style={styles.notice} pointerEvents="none">
          <Text style={styles.noticeText}>{notice}</Text>
        </View>
      )}

      {/* Skip intro: a glass pill over the picture in an episode's first minutes. */}
      {!controls && introNow && !screenLocked && menu === null && settingsTab === null && (
        <View style={styles.skipIntroWrap} pointerEvents="box-none">
          <Pressable
            onPress={skipIntro}
            accessibilityRole="button"
            accessibilityLabel="Skip intro"
          >
            <Glass raised radius={t.radius.pill} style={styles.skipIntro}>
              <Text style={styles.skipIntroText}>Skip intro</Text>
              <Icon name="play-skip-forward" color={chrome.white} size={14} />
            </Glass>
          </Pressable>
        </View>
      )}

      <PlayerMenu
        open={menu !== null}
        page={menu ?? 'root'}
        onPage={setMenu}
        onClose={() => setMenu(null)}
        room={controls ? box.height : undefined}
        data={{
          rows: menuRows({ state, s: prefs, server: provider.name, sleep: sleep.mode }),
          servers: PROVIDERS.map((p, i) => ({ name: p.name, selected: i === providerIndex })),
          tracks: (state?.tracks ?? []).map((t, i) => ({
            label: t.label || t.language || `Track ${i + 1}`,
            language: t.label && t.language ? t.language : undefined,
            selected: state?.track === i,
          })),
          subtitlesOff: (state?.track ?? -1) === -1,
          qualities: state?.qualities ?? [],
          quality: state?.quality ?? 'auto',
          speeds: SPEEDS,
          rate: state?.rate ?? 1,
          fit: prefs.fit,
          boost: prefs.boost,
          sleep: sleep.mode,
          subtitleSize: prefs.subtitleSize,
          delay,
        }}
        actions={{
          pickServer: (i) => {
            setMenu(null);
            pickServer(i);
          },
          pickTrack: (i) => send({ action: 'setTrack', index: i }),
          pickQuality: (quality) => send({ action: 'setQuality', quality }),
          pickSpeed: (rate) => send({ action: 'setRate', rate }),
          setFit: (fit) => setPlayerSettings({ fit }),
          setBoost: (boost) => setPlayerSettings({ boost }),
          setSleep: (mode: SleepMode) => setSleep({ mode, startedAt: Date.now() }),
          setSubtitleSize: (subtitleSize) => setPlayerSettings({ subtitleSize }),
          setDelay: (seconds) => setDelay(Math.max(-10, Math.min(10, Math.round(seconds * 2) / 2))),
          openFile,
          openSettings: () => {
            setMenu(null);
            setSettingsTab('playback');
          },
        }}
      />

      <PlayerSettings
        open={settingsTab !== null}
        tab={settingsTab ?? 'playback'}
        onTab={setSettingsTab}
        onClose={() => setSettingsTab(null)}
        server={{
          servers: PROVIDERS.map((p, i) => ({ name: p.name, selected: i === providerIndex })),
          pickServer: (i) => {
            setSettingsTab(null);
            pickServer(i);
          },
          serverControls,
          setServerControls: (on) => {
            if (on !== serverControls) toggleServerControls();
          },
          canBoost: !!state?.ownVideo,
        }}
      />
    </View>
  );
});

/** A skip button's picture: the curved arrow with its seconds on it. */
function SkipIcon({ back, seconds }: { back?: boolean; seconds: number }) {
  const styles = useStyles();
  return (
    <View style={styles.skipIcon}>
      {/* The circular arrow turns clockwise; mirrored, it goes back. */}
      <View style={back ? { transform: [{ scaleX: -1 }] } : undefined}>
        <Icon name="reload" color={chrome.white} size={26} />
      </View>
      <Text style={styles.skipNumber}>{seconds}</Text>
    </View>
  );
}

function IconButton({ children, onPress, label, big, huge }: { children: React.ReactNode; onPress: () => void; label: string; big?: boolean; huge?: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const size = huge ? 72 : big ? 56 : 40;
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { width: size, height: size, borderRadius: size / 2 }, (big || huge) && styles.iconButtonBig, pressed && { opacity: 0.6 }]}
    >
      {children}
    </Pressable>
  );
}

export default PlayerView;

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    // raw-ok: the VLC button sits on the black player, like the player's own chrome
    vlc: { position: 'absolute', alignSelf: 'center', bottom: 96, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999, backgroundColor: chrome.white }, // raw-ok
    vlcText: { color: chrome.black, fontWeight: '700' }, // raw-ok
  root: { width: '100%', aspectRatio: 16 / 9, backgroundColor: chrome.black, overflow: 'hidden' },
  fullscreen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, aspectRatio: undefined, zIndex: 100 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  preTop: { position: 'absolute', top: t.space.sm, left: t.space.sm, right: t.space.sm, flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
  controls: { backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'space-between', padding: t.space.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
  title: { color: chrome.white, ...t.text.label },
  subtitle: { color: chrome.white70, ...t.text.caption, marginTop: 1 },
  middleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36 },
  bottom: { gap: 2 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: chrome.white90, ...t.text.caption, fontVariant: ['tabular-nums'] },
  buttonsRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  iconButtonBig: { backgroundColor: 'rgba(0,0,0,0.35)' },
  serverPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(0,0,0,0.6)', borderColor: chrome.white20, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 7, borderRadius: t.radius.pill },
  serverText: { color: chrome.white, ...t.text.meta },
  nextButton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: chrome.white20, paddingHorizontal: 12, paddingVertical: 8, borderRadius: t.radius.pill, marginRight: 4 },
  nextText: { color: chrome.white, ...t.text.meta },
  notice: { position: 'absolute', top: 56, alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.75)', borderColor: chrome.white20, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, borderRadius: t.radius.pill, maxWidth: '90%' },
  buffering: { position: 'absolute', top: 80, alignSelf: 'center' },
  thinTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: 'rgba(255,255,255,0.2)' },
  thinFill: { height: 2, backgroundColor: t.c.accent },
  unlockWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: t.space.xl },
  unlock: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.c.accent, paddingHorizontal: 16, height: 40, borderRadius: t.radius.pill },
  unlockText: { color: chrome.black, ...t.text.meta },
  noticeText: { color: chrome.white, ...t.text.caption, textAlign: 'center' },
  skipIcon: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' },
  skipNumber: { position: 'absolute', color: chrome.white, ...t.text.badge, fontVariant: ['tabular-nums'] },
  skipIntroWrap: { position: 'absolute', right: t.space.lg, bottom: 96 },
  skipIntro: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm, height: t.size.touch, paddingHorizontal: t.space.lg },
  skipIntroText: { color: chrome.white, ...t.text.label },
})
);
