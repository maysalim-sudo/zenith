//! The player on the desktop: Zenith's in-frame script (src/watch/player/frame.js, the phone's
//! own) goes into every frame of the main window with this session's token, server pop-ups are
//! refused, and Zenith's page can't be sent elsewhere by a server's page.

use std::hash::{BuildHasher, Hasher};

use tauri::Url;

const FRAME_JS: &str = include_str!("../../src/watch/player/frame.js");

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
