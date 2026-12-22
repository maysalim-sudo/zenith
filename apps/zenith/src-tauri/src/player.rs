//! The player on the desktop: Zenith's in-frame script (src/watch/player/frame.js, the phone's
//! own, as scripts/frame.mjs builds it: frame.generated.js) goes into every frame of the main window with this session's token, server pop-ups are
//! refused, and Zenith's page can't be sent elsewhere by a server's page.

use std::hash::{BuildHasher, Hasher};

use tauri::Url;

const FRAME_JS: &str = include_str!("../../src/watch/player/frame.generated.js");

/// The token frames and the page's player check on every message (fresh each launch).
pub struct PlayerToken(pub String);

impl PlayerToken {
    pub fn new() -> Self {
        let token = (0..2)
            .map(|i| {
                let mut h = std::collections::hash_map::RandomState::new().build_hasher();
                h.write_u64(i);
                format!("{:016x}", h.finish())
            })
            .collect();
        PlayerToken(token)
    }

    pub fn frame_script(&self) -> String {
        FRAME_JS.replace("__ZP_TOKEN__", &self.0)
    }
}

/// What Zenith's window says it is on Linux. WebKitGTK calls itself Safari, so the servers' players
/// hand their stream straight to the video element (Safari plays HLS itself); WebKitGTK doesn't, and
/// the video loads forever. As Chrome on Linux, the players use hls.js (Media Source), which it does.
pub const LINUX_USER_AGENT: &str = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/// Linux: lets the servers' frames keep cookies and storage like any browser tab, and start video
/// when Zenith's own Play is pressed. WebKitGTK refuses
/// cookies to frames from other sites and limits their storage (tracking prevention); the servers'
/// players run in such frames and need them to fetch the stream. The phone's player allows them too.
#[cfg(target_os = "linux")]
pub fn open_frames(window: &tauri::WebviewWindow) {
    let _ = window.with_webview(|webview| {
        use webkit2gtk::{CookieAcceptPolicy, CookieManagerExt, SettingsExt, WebViewExt, WebsiteDataManagerExt};
        // Zenith's Play button is in Zenith's page, not in the server's frame: without this, WebKit
        // won't start a video with sound on it (the phone's player turns the same rule off).
        if let Some(settings) = WebViewExt::settings(&webview.inner()) {
            settings.set_media_playback_requires_user_gesture(false);
        }
        if let Some(data) = webview.inner().website_data_manager() {
            data.set_itp_enabled(false);
            if let Some(cookies) = data.cookie_manager() {
                cookies.set_accept_policy(CookieAcceptPolicy::Always);
            }
        }
    });
}

/// Where Zenith's own page may go: its own files (and the dev server while developing).
pub fn is_own_page(url: &Url) -> bool {
    url.scheme() == "tauri"
        || url.host_str() == Some("tauri.localhost")
        || (cfg!(debug_assertions) && url.host_str() == Some("localhost"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_frame_script_carries_the_token() {
        let t = PlayerToken::new();
        assert_eq!(t.0.len(), 32);
        assert!(t.frame_script().contains(&t.0));
        assert!(!t.frame_script().contains("__ZP_TOKEN__"));
        assert_ne!(PlayerToken::new().0, t.0);
    }

    #[test]
    fn only_zenith_itself_is_a_place_for_the_main_page() {
        assert!(is_own_page(&"tauri://localhost/index.html".parse().unwrap()));
        assert!(is_own_page(&"http://tauri.localhost/watch".parse().unwrap()));
        assert!(!is_own_page(&"https://ads.example/landing".parse().unwrap()));
    }
}
