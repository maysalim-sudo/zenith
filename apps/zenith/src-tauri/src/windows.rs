//! Zenith's own windows: no system frame (the page draws the title bar), and the main one comes
//! back where it was. Places are in the screens' real pixels, so screens with different scaling
//! don't mix them up.

use serde::{Deserialize, Serialize};
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicU32, Ordering},
        Mutex,
    },
};
use tauri::{
    webview::{NewWindowResponse, PageLoadEvent},
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, Wry,
};

use crate::{player, HomeUrl};

/// The size on the first start, and the smallest one, before the screen's scaling.
const FIRST: (f64, f64) = (1440.0, 900.0);
pub const SMALLEST: (f64, f64) = (900.0, 560.0);
/// Half the title bar's height: this point of the window must be on a screen, or it can't be moved.
const GRIP: f64 = 22.0;

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Place {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub maximized: bool,
}

/// A screen without its taskbar.
#[derive(Clone, Copy, Debug)]
pub struct Screen {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub scale: f64,
}

impl Screen {
    fn has(&self, x: f64, y: f64) -> bool {
        x >= self.x && x < self.x + self.width && y >= self.y && y < self.y + self.height
    }
}

/// Where the window opens: where it was, if its title bar can still be reached there; else in the
/// middle of the first screen. Never smaller than the smallest size, never larger than the screen.
pub fn fit(place: Option<Place>, screens: &[Screen]) -> Place {
    let first = Screen { x: 0.0, y: 0.0, width: FIRST.0, height: FIRST.1, scale: 1.0 };
    let kept = place.and_then(|p| screens.iter().find(|s| s.has(p.x + p.width / 2.0, p.y + GRIP * s.scale)));
    let screen = kept.or(screens.first()).unwrap_or(&first);
    let (w, h) = place.map_or((FIRST.0 * screen.scale, FIRST.1 * screen.scale), |p| (p.width, p.height));
    let width = w.max(SMALLEST.0 * screen.scale).min(screen.width);
    let height = h.max(SMALLEST.1 * screen.scale).min(screen.height);
    let (x, y) = match (kept, place) {
        (Some(_), Some(p)) => (p.x, p.y),
        _ => (screen.x + (screen.width - width) / 2.0, screen.y + (screen.height - height) / 2.0),
    };
    Place { x: x.round(), y: y.round(), width: width.round(), height: height.round(), maximized: place.is_some_and(|p| p.maximized) }
}

/// What runs in every frame of Zenith's windows (src/player.rs).
pub struct FrameScript(pub String);

/// A window showing one of Zenith's own pages. `path` is the page ("index.html" for the start).
pub fn app_window<'a>(app: &'a AppHandle, label: &str, path: &str) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    let builder = WebviewWindowBuilder::new(app, label, WebviewUrl::App(path.trim_start_matches('/').into()));
    let page = path.to_string();
    #[cfg(target_os = "linux")]
    let builder = builder.user_agent(player::LINUX_USER_AGENT);
    // Windows asks about the main page only, before it goes: an ad that sends it elsewhere (2embed
    // has them) gets nowhere, and the video stays.
    #[cfg(windows)]
    let builder = builder.on_navigation(|url| player::is_own_page(url) || url.scheme() == "about");
    builder
        .title("Zenith")
        .decorations(false)
        .background_color(tauri::window::Color(7, 9, 10, 255))
        .initialization_script_for_all_frames(app.state::<FrameScript>().0.clone())
        .on_new_window(|_, _| NewWindowResponse::Deny)
        // A server page that sends Zenith's own page elsewhere: straight back. (Done on page
        // load, which is only the main page; a navigation guard would also stop the
        // player's frame from loading its server, as it sees frames too on Linux.)
        .on_page_load(move |webview, payload| {
            if payload.event() == PageLoadEvent::Started && !player::is_own_page(payload.url()) {
                if let Some(home) = webview.app_handle().try_state::<HomeUrl>() {
                    let own = if page == "index.html" { None } else { home.0.join(&page).ok() };
                    let _ = webview.navigate(own.unwrap_or_else(|| home.0.clone()));
                }
            }
        })
}

/// A page may only open these in a window of its own: a title, or (the small player) a video.
pub fn allowed(path: &str) -> bool {
    let (page, query) = path.split_once('?').unwrap_or((path, ""));
    let plain = |s: &str| s.chars().all(|c| c.is_ascii_alphanumeric() || "%._~-".contains(c));
    let id = |s: &str| !s.is_empty() && s.chars().all(|c| c.is_ascii_digit());
    let name = |s: &str| !s.is_empty() && plain(s) && !s.to_ascii_lowercase().replace("%2e", ".").chars().all(|c| c == '.');
    let known = match page.split('/').collect::<Vec<_>>()[..] {
        ["", "title" | "play", "tv" | "movie", n] => id(n),
        ["", "manga", "title", source, title] => name(source) && name(title),
        _ => false,
    };
    known && query.split(['&', '=']).all(plain)
}

static NEXT: AtomicU32 = AtomicU32::new(1);
const TITLE: (f64, f64) = (1180.0, 800.0);

/// The address a window shows, as `allowed` takes it.
fn shows(w: &WebviewWindow, path: &str) -> bool {
    w.url().is_ok_and(|u| u.path() == path.split('?').next().unwrap_or(path))
}

/// Opens a title in a window of its own; one that's open already comes to the front.
pub fn open_title(app: &AppHandle, path: &str) -> Result<(), String> {
    if !allowed(path) || path.starts_with("/play/") {
        return Err("Only a title opens in its own window.".into());
    }
    if let Some((_, open)) = app.webview_windows().into_iter().find(|(label, w)| label.starts_with("title-") && shows(w, path)) {
        let _ = open.unminimize();
        return open.set_focus().map_err(|e| e.to_string());
    }
    let n = NEXT.fetch_add(1, Ordering::Relaxed);
    let build = || -> tauri::Result<()> {
        let window = app_window(app, &format!("title-{n}"), path).inner_size(TITLE.0, TITLE.1).min_inner_size(SMALLEST.0, SMALLEST.1).center().visible(false).build()?;
        #[cfg(target_os = "linux")]
        player::open_frames(&window);
        // Not exactly over the one before.
        let step = (f64::from(n % 6) * 28.0 * window.scale_factor()?) as i32;
        let at = window.outer_position()?;
        window.set_position(PhysicalPosition::new(at.x + step, at.y + step))?;
        window.show()?;
        window.set_focus()
    };
    build().map_err(|e| e.to_string())
}

/// The small player's size, its smallest, and how far it stays from the screen's corner.
const PLAYER: (f64, f64) = (480.0, 270.0);
const PLAYER_SMALLEST: (f64, f64) = (320.0, 180.0);
const CORNER: f64 = 24.0;

/// Bottom right on this screen, clear of the taskbar.
pub fn corner(s: &Screen) -> Place {
    let (width, height) = (PLAYER.0 * s.scale, PLAYER.1 * s.scale);
    Place { x: (s.x + s.width - width - CORNER * s.scale).round(), y: (s.y + s.height - height - CORNER * s.scale).round(), width, height, maximized: false }
}

/// Plays a video in a small window over everything else. There's one: another video takes its place.
pub fn open_player(app: &AppHandle, from: &WebviewWindow, path: &str) -> Result<(), String> {
    if !allowed(path) || !path.starts_with("/play/") {
        return Err("Only a video plays in the small window.".into());
    }
    if let Some(open) = app.get_webview_window("player") {
        let home = app.state::<HomeUrl>().0.join(path).map_err(|e| e.to_string())?;
        return open.navigate(home).map_err(|e| e.to_string());
    }
    let build = || -> tauri::Result<()> {
        let window = app_window(app, "player", path)
            .title("Zenith player")
            .inner_size(PLAYER.0, PLAYER.1)
            .min_inner_size(PLAYER_SMALLEST.0, PLAYER_SMALLEST.1)
            .maximizable(false)
            .always_on_top(true)
            .visible(false)
            .build()?;
        #[cfg(target_os = "linux")]
        player::open_frames(&window);
        if let Some(m) = from.current_monitor()?.or(app.primary_monitor()?) {
            let place = corner(&screen_of(&m));
            window.set_position(PhysicalPosition::new(place.x, place.y))?;
            window.set_size(PhysicalSize::new(place.width, place.height))?;
        }
        let app = app.clone();
        // However it closes, the window it came from hears it.
        window.on_window_event(move |e| {
            if let WindowEvent::Destroyed = e {
                let _ = app.emit("zenith:pip", serde_json::json!({ "state": "closed", "path": "", "seconds": 0 }));
            }
        });
        window.show()
    };
    build().map_err(|e| e.to_string())
}

pub fn close_player(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("player") {
        let _ = w.destroy();
    }
}

/// The main window's last place while it was neither maximised, minimised nor full screen.
struct LastPlace(Mutex<Place>);

fn place_file(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("window.json"))
}

fn screens(app: &AppHandle) -> Vec<Screen> {
    let primary = app.primary_monitor().ok().flatten().map(|m| *m.position());
    let mut all = app.available_monitors().unwrap_or_default();
    all.sort_by_key(|m| Some(*m.position()) != primary);
    all.iter()
        .map(screen_of)
        .collect()
}

fn screen_of(m: &tauri::Monitor) -> Screen {
    let area = m.work_area();
    Screen { x: area.position.x.into(), y: area.position.y.into(), width: area.size.width.into(), height: area.size.height.into(), scale: m.scale_factor() }
}

/// Opens the main window where it was last time, and remembers its place when it closes.
pub fn open_main(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    let saved = place_file(app).and_then(|f| std::fs::read_to_string(f).ok()).and_then(|s| serde_json::from_str(&s).ok());
    let place = fit(saved, &screens(app));
    app.manage(LastPlace(Mutex::new(place)));
    // Hidden until it's in place, so it never jumps.
    let window = app_window(app, "main", "index.html").inner_size(FIRST.0, FIRST.1).min_inner_size(SMALLEST.0, SMALLEST.1).visible(false).build()?;
    window.set_position(PhysicalPosition::new(place.x, place.y))?;
    window.set_size(PhysicalSize::new(place.width, place.height))?;
    if place.maximized {
        window.maximize()?;
    }
    window.show()?;
    let w = window.clone();
    window.on_window_event(move |event| match event {
        WindowEvent::Moved(_) | WindowEvent::Resized(_) => note_place(&w),
        WindowEvent::CloseRequested { .. } => save_place(&w),
        // The other windows (also the hidden ones of the manga sites) go with it.
        WindowEvent::Destroyed => w.app_handle().exit(0),
        _ => {}
    });
    Ok(window)
}

/// Zenith was opened again while it runs: its window comes to the front.
#[cfg_attr(debug_assertions, allow(dead_code))]
pub fn come_back(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn note_place(w: &WebviewWindow) {
    if w.is_maximized().unwrap_or(true) || w.is_minimized().unwrap_or(true) || w.is_fullscreen().unwrap_or(true) {
        return;
    }
    if let (Ok(at), Ok(size)) = (w.outer_position(), w.inner_size()) {
        if size.width > 0 {
            *w.state::<LastPlace>().0.lock().unwrap() = Place { x: at.x.into(), y: at.y.into(), width: size.width.into(), height: size.height.into(), maximized: false };
        }
    }
}

fn save_place(w: &WebviewWindow) {
    let mut place = *w.state::<LastPlace>().0.lock().unwrap();
    place.maximized = w.is_maximized().unwrap_or(false);
    if let Some(file) = place_file(w.app_handle()) {
        let _ = file.parent().map(std::fs::create_dir_all);
        let _ = serde_json::to_string(&place).map(|s| std::fs::write(file, s));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const DESK: Screen = Screen { x: 0.0, y: 0.0, width: 1920.0, height: 1040.0, scale: 1.0 };
    fn at(x: f64, y: f64, width: f64, height: f64) -> Place {
        Place { x, y, width, height, maximized: false }
    }

    #[test]
    fn the_first_start_is_centred() {
        assert_eq!(fit(None, &[DESK]), at(240.0, 70.0, 1440.0, 900.0));
    }

    #[test]
    fn a_small_screen_gets_a_smaller_window() {
        let small = Screen { width: 1280.0, height: 680.0, ..DESK };
        assert_eq!(fit(None, &[small]), at(0.0, 0.0, 1280.0, 680.0));
    }

    #[test]
    fn it_comes_back_where_it_was() {
        let place = Place { maximized: true, ..at(-1500.0, 80.0, 1100.0, 700.0) };
        let left = Screen { x: -1920.0, ..DESK };
        assert_eq!(fit(Some(place), &[DESK, left]), place);
    }

    #[test]
    fn a_place_on_a_missing_screen_comes_back() {
        assert_eq!(fit(Some(at(3000.0, 100.0, 1200.0, 800.0)), &[DESK]), at(360.0, 120.0, 1200.0, 800.0));
    }

    #[test]
    fn a_title_bar_above_the_screen_comes_back() {
        assert_eq!(fit(Some(at(100.0, -400.0, 1200.0, 800.0)), &[DESK]).y, 120.0);
    }

    #[test]
    fn never_smaller_than_the_smallest() {
        let p = fit(Some(at(10.0, 10.0, 200.0, 100.0)), &[DESK]);
        assert_eq!((p.width, p.height), SMALLEST);
    }

    #[test]
    fn sizes_follow_the_screens_scaling() {
        let sharp = Screen { x: 0.0, y: 0.0, width: 2880.0, height: 1720.0, scale: 1.5 };
        assert_eq!(fit(None, &[sharp]), at(360.0, 185.0, 2160.0, 1350.0));
    }

    #[test]
    fn only_a_title_or_a_video_opens_in_a_window() {
        for yes in ["/title/tv/1", "/title/movie/550?season=2", "/manga/title/a/b", "/manga/title/mangadex/https%3A%2F%2Fmangadex.org%2Ftitle%2Fa", "/play/tv/95396?season=2&episode=7&at=1334&pip=1"] {
            assert!(allowed(yes), "{yes}");
        }
        for no in ["/", "", "https://x", "//x", "/title/../settings", "/title/tv/..", "/manga/title/a/%2e%2E", "/title/tv/", "/title/tv/1x", "/title/tv/1/2", "/title/tv/1#a", "/title/tv/1?to=https://x", "/settings", "\\\\x", "/title/book/1"] {
            assert!(!allowed(no), "{no}");
        }
    }

    #[test]
    fn the_small_player_stands_in_the_corner_clear_of_the_taskbar() {
        assert_eq!(corner(&DESK), at(1416.0, 746.0, 480.0, 270.0));
        let sharp = Screen { x: 1920.0, y: 0.0, width: 2880.0, height: 1720.0, scale: 1.5 };
        assert_eq!(corner(&sharp), at(4044.0, 1279.0, 720.0, 405.0));
    }

    #[test]
    fn no_screen_found_still_gives_a_window() {
        assert_eq!(fit(None, &[]), at(0.0, 0.0, 1440.0, 900.0));
    }
}
