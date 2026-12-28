import { useFocusEffect, usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useEntry } from '@zenith/api/data/library';
import type { LibraryItem } from '@zenith/api/lib/types';
import { openTrailer } from '@/lib/openLink';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { openTitle } from '@/watch/nav';
import { chrome } from '@/watch/player/chrome';
import type { KeyAction } from '@/watch/player/controls';
import { lastServerIndex, rememberServer } from '@/watch/player/lastServer';
import { SERVERS } from '@/watch/player/servers';
import type { PlayerHandle } from '@/watch/player/types';
import { toggleWindowFullscreen } from '@/watch/player/usePlayerKeys';
import { useWatchSettings } from '@/watch/store/settings';
import { WatchSession } from '@/watch/WatchSession';
import { canTick } from '../library/episodes';
import { titleActions } from '../library/titleActions';
import { useEpisodeTick } from '../library/useEpisodeTick';
import { epName } from '../library/view';
import type { MenuItem } from '../menu/items';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Icon';
import { T } from '../parts/T';
import { web } from '../parts/web';
import { isDialog } from '../shell/pages';
import { useWindowState } from '../shell/windowControls';
import { useMinute } from '../tonight/useMinute';
import { bringBack, hasPip, onOtherPlaying, openPip, useAway } from '../windows/pip';
import { About } from './About';
import { Controls } from './Controls';
import { Dark } from './Dark';
import { Episodes, Queue, Similar } from './Dock';
import { setLightsOff, useLightsOff } from './lights';
import { endsLine, minutesLeft, stage } from './model';
import { useWatching } from './useWatching';

// Kept from one title to the next while the app is open.
let dockShown = true;

/** Watching: the picture, what's in the show beside it, and what it's about under it. */
export function WatchScreen() {
  const t = useTheme();
  const w = useWatching();
  const { type, id, season, episode, fromTonight, current, show, details, about, rest, next, go, playItem } = w;
  const { data: entry } = useEntry(type, id);
  const ticks = useEpisodeTick(type === 'tv' ? entry : null, id);
  const { player: prefs } = useWatchSettings();

  const pane = usePane();
  const { fullscreen } = useWindowState();
  const [dock, setDock] = useState(dockShown);
  const [theater, setTheater] = useState(false);
  const lights = useLightsOff();
  const size = stage({ width: pane.width - 1, height: pane.height - 1, dock, theater, full: fullscreen });
  const hideDock = (on: boolean) => {
    dockShown = !on;
    setDock(!on);
  };

  const player = useRef<PlayerHandle>(null);
  const [info, setInfo] = useState({ server: lastServerIndex(), servers: SERVERS.map((s) => s.name), serverControls: false });

  // The video went to the small window: nothing plays here until something else is picked.
  const small = useAway();
  const [sent, setSent] = useState<string | null>(null);
  const away = !!small && sent === current;

  // Only one thing plays: another page on top ends this one, and coming back goes on at the same second.
  const [here, setHere] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setHere(true);
      return () => setHere(false);
    }, [])
  );
  const over = isDialog(usePathname());
  const open = (here || over) && !away;
  const [kept, setKept] = useState<{ id: string; time: number } | null>(null);
  useEffect(() => {
    const time = w.seconds();
    if (!open && time) setKept({ id: current, time });
  }, [open, current]); // eslint-disable-line react-hooks/exhaustive-deps
  // Another window plays: this one waits.
  useEffect(() => onOtherPlaying(() => player.current?.command({ action: 'pause' })), []);

  const toSmall = async () => {
    if (!hasPip) return;
    if (fullscreen) await toggleWindowFullscreen();
    const spot = w.spot();
    if (spot.seconds !== undefined) setKept({ id: current, time: spot.seconds });
    setSent(current);
    openPip(spot);
  };
  useEffect(() => {
    if (over) player.current?.command({ action: 'pause' });
  }, [over]);
  useEffect(() => {
    if (!here) setLightsOff(false);
    return () => setLightsOff(false);
  }, [here]);
  const at = kept?.id === current ? kept.time : w.asked;

  const now = useMinute();
  const left = w.far && minutesLeft(w.far);
  const ends = left === null ? null : endsLine({ now, left, after: fromTonight && prefs.autoplayNext ? rest.reduce((n, i) => n + i.minutes, 0) : 0 });

  const tickable = show ? canTick({ season: season!, episode: episode! }, show.lastAired) : false;
  const watched = type === 'movie' ? !!entry?.isWatched : !!ticks.at && season! > 0 && (ticks.at.season > season! || (ticks.at.season === season && ticks.at.episode >= episode!));
  const mark =
    type === 'tv'
      ? tickable
        ? () => ticks.tick({ season: season!, episode: episode! }, !watched)
        : null
      : details
        ? () => void titleActions.markFilm(id, entry, !watched)
        : null;

  const lightsOff = () => setLightsOff(!lights);
  const onKey = (action: KeyAction): boolean => {
    switch (action) {
      case 'theater':
        if (!fullscreen) setTheater(!theater);
        return true;
      case 'lights':
        if (!fullscreen) lightsOff();
        return true;
      case 'pip':
        void toSmall();
        return true;
      case 'watched':
        mark?.();
        return true;
      case 'close':
        // One step out at a time.
        if (fullscreen) void toggleWindowFullscreen();
        else if (lights) setLightsOff(false);
        else if (theater) setTheater(false);
        return true;
      default:
        return false;
    }
  };

  const pickServer = (i: number) => {
    if (open && player.current) return player.current.pickServer(i);
    rememberServer(i);
    setInfo((x) => ({ ...x, server: i }));
  };
  const more = (): MenuItem[] => [
    { id: 'start', label: 'Play from the beginning', icon: 'rotate-cw' },
    { id: 'reload', label: 'Load the video again', icon: 'refresh-cw' },
    ...(hasPip ? [{ id: 'small', label: 'Play in a small window', icon: 'picture-in-picture-2' as const, keys: 'P' }] : []),
    { id: 'own', label: 'The server’s own controls', icon: 'sliders-horizontal', checked: info.serverControls },
    ...(details?.trailerKey ? [{ id: 'trailer', label: 'Trailer', icon: 'film' as const, line: true }] : []),
    { id: 'title', label: type === 'tv' ? 'Open the show’s page' : 'Open the film’s page', icon: 'rectangle-horizontal', line: !details?.trailerKey },
    { id: 'copy', label: 'Copy link', icon: 'share-2' },
  ];
  const onMore = (what: string) => {
    if (what === 'start') player.current?.command({ action: 'seek', time: 0 });
    else if (what === 'reload') player.current?.reload();
    else if (what === 'small') void toSmall();
    else if (what === 'own') player.current?.toggleServerControls();
    else if (what === 'trailer') openTrailer(details!.trailerKey!);
    else if (what === 'title') openTitle(type, id, type === 'tv' ? { season: season! } : undefined);
    else if (what === 'copy') void titleActions.copyLink([{ mediaType: type, tmdbId: id }]);
  };
  const title = type === 'tv' ? [epName({ season: season!, episode: episode! }), about?.name].filter(Boolean).join(' · ') : (details?.title ?? '');

  return (
    <View
      style={[styles.page, { backgroundColor: t.c.surface1 }]}
      {...web({
        // A click never leaves the keys on a button: Space goes on pausing.
        onMouseDown: (e: MouseEvent) => !(e.target as HTMLElement).closest('input,textarea') && e.preventDefault(),
      })}
    >
      <View style={styles.main}>
        <View style={[styles.stage, { height: size.height }]}>
          <View style={{ width: size.width, height: size.height }}>
            {open ? (
              <WatchSession
                type={type}
                id={id}
                season={season}
                episode={episode}
                from={at}
                autoplay
                fullscreen={fullscreen}
                onFullscreenChange={() => void toggleWindowFullscreen()}
                onEpisode={(s, e) => go({ type, id, season: s, episode: e })}
                next={next}
                onInfo={setInfo}
                onState={w.heard}
                onKey={onKey}
                playerRef={player}
                controls={(c) => (
                  <Controls
                    {...c}
                    title={fullscreen && type === 'tv' && details ? `${details.title} · ${title}` : title}
                    nextLabel={next?.label ?? null}
                    theater={theater}
                    onTheater={() => setTheater(!theater)}
                    onPip={hasPip ? () => void toSmall() : undefined}
                    onFullscreen={() => void toggleWindowFullscreen()}
                    onMenu={(where) => openMenu(more(), where, onMore, 250)}
                  />
                )}
              />
            ) : away ? (
              <View style={styles.away}>
                <Icon name="picture-in-picture-2" size={28} color={desk.onArtText} />
                <T s="t14" w="600" c={desk.onInk}>
                  Playing in a small window
                </T>
                <Button kind="main" label="Bring it back" onPress={bringBack} />
              </View>
            ) : null}
          </View>
        </View>
        {fullscreen ? null : (
          <View style={styles.fill}>
            <About
              details={details}
              at={type === 'tv' ? { season: season!, episode: episode! } : null}
              episode={about}
              watched={watched}
              onWatched={mark}
              server={info.server}
              servers={info.servers}
              onServer={pickServer}
              onLights={lightsOff}
              more={more}
              onMore={onMore}
              width={pane.width - size.dock}
            />
            {!dock && !theater ? <Button iconOnly icon="panel-right" label={type === 'tv' ? 'Show the episodes' : 'Show the column'} style={styles.showDock} onPress={() => hideDock(false)} /> : null}
            <Dark />
          </View>
        )}
      </View>
      {size.dock ? (
        <View style={[styles.dock, { width: size.dock }]}>
          {show ? (
            <Episodes
              show={show}
              entry={entry as LibraryItem | null}
              at={{ season: season!, episode: episode! }}
              playing={{ line: away ? 'In the small window' : left === null ? 'Playing' : `Playing, ${left} min left`, share: w.far ? w.far.time / w.far.duration : 0 }}
              ticks={ticks}
              onPlay={(e) => go({ type, id, ...e })}
              onHide={() => hideDock(true)}
            />
          ) : details && type === 'movie' ? (
            <Similar items={details.recommendations} onHide={() => hideDock(true)} />
          ) : (
            <View style={styles.fill} />
          )}
          <Queue items={rest} on={fromTonight} ends={away ? null : ends} onPlay={playItem} />
          <Dark />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, minWidth: 0 },
  fill: { flex: 1 },
  stage: { alignItems: 'center', backgroundColor: chrome.black },
  away: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 14 },
  dock: { borderLeftWidth: 1, borderColor: desk.line },
  showDock: { position: 'absolute', right: 24, bottom: 16 },
});
