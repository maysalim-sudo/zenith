//! Linux: a stream the player found, played in VLC. WebKitGTK (Tauri's engine on Linux) won't start
//! these servers' streams inside Zenith's player frame, so the stream's address goes to VLC, with
//! the page it came from as Referer and the same User-Agent Zenith's window uses.

use std::process::{Command, Stdio};

use serde::Deserialize;

use crate::player::LINUX_USER_AGENT;

#[derive(Deserialize)]
pub struct VlcRequest {
    pub url: String,
    pub referer: String,
    pub title: String,
}

fn web_address(s: &str) -> bool {
    s.len() <= 4096 && (s.starts_with("https://") || s.starts_with("http://")) && !s.chars().any(char::is_whitespace)
}

/// VLC's arguments: options first, then `--` so the address can never be read as an option.
pub fn vlc_args(req: &VlcRequest) -> Result<Vec<String>, String> {
    if !web_address(&req.url) || !web_address(&req.referer) {
        return Err("not a web address".into());
    }
    let title: String = req.title.chars().filter(|c| !c.is_control()).take(200).collect();
    Ok(vec![
        format!("--http-referrer={}", req.referer),
        format!("--http-user-agent={}", LINUX_USER_AGENT),
        format!("--meta-title={title}"),
        "--".into(),
        req.url.clone(),
    ])
}

pub fn available() -> bool {
    cfg!(target_os = "linux")
        && Command::new("vlc").arg("--version").stdout(Stdio::null()).stderr(Stdio::null()).status().map(|s| s.success()).unwrap_or(false)
}

pub fn open(req: VlcRequest) -> Result<(), String> {
    let args = vlc_args(&req)?;
    Command::new("vlc")
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("VLC couldn't start: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn req(url: &str, referer: &str) -> VlcRequest {
        VlcRequest { url: url.into(), referer: referer.into(), title: "Severance · S01E01".into() }
    }

    #[test]
    fn the_address_comes_last_after_the_options() {
        let args = vlc_args(&req("https://cdn.test/a.m3u8", "https://vidlink.pro/tv/1/1/1")).unwrap();
        assert_eq!(args.last().unwrap(), "https://cdn.test/a.m3u8");
        assert_eq!(args[args.len() - 2], "--");
        assert!(args.contains(&"--http-referrer=https://vidlink.pro/tv/1/1/1".to_string()));
    }

    #[test]
    fn anything_but_a_web_address_is_refused() {
        assert!(vlc_args(&req("--extraintf=lua", "https://x.test/")).is_err());
        assert!(vlc_args(&req("file:///etc/passwd", "https://x.test/")).is_err());
        assert!(vlc_args(&req("https://cdn.test/a b.m3u8", "https://x.test/")).is_err());
        assert!(vlc_args(&req("https://cdn.test/a.m3u8", "javascript:x")).is_err());
    }
}
