//! A manga site's Cloudflare check on the desktop: the site opens in a window of its own (hidden
//! for the background pass, shown when the check needs a tick), with the same User-Agent as Read's
//! requests. Once Cloudflare's pass cookie (`cf_clearance`) is there, the window hides and stays:
//! the site's requests run in it (sites.rs; Cloudflare doesn't accept them from Rust's own
//! connection, even with the cookie). The cookies are copied into the jar too.

use std::{
    sync::atomic::{AtomicU32, Ordering},
    time::{Duration, Instant},
};

use serde::Deserialize;
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder};

use crate::{net::Net, sites::Sites};

static NEXT: AtomicU32 = AtomicU32::new(0);
const PASS_COOKIE: &str = "cf_clearance";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PassRequest {
    pub url: String,
    pub user_agent: String,
    pub title: String,
    pub visible: bool,
    /// Give up after this long (the hidden pass); none: until passed or the window is closed.
    pub timeout_ms: Option<u64>,
}

/// Whether the site's home page, asked from inside its window, is the site and not a check.
async fn site_answers(app: &AppHandle, window: &tauri::WebviewWindow, url: &Url) -> bool {
    let req = crate::net::HttpRequest { url: url.to_string(), method: None, headers: Default::default(), body: None };
    match app.state::<Sites>().fetch_in(window, &req, Duration::from_secs(5)).await {
        Ok(res) => res.status < 400 && res.headers.get("cf-mitigated").map_or(true, |m| m != "challenge"),
        Err(_) => false,
    }
}

/// The cookie line for the request jar, from a cookie the pass window got.
pub fn jar_line(name: &str, value: &str, domain: Option<&str>, path: Option<&str>) -> String {
    let mut line = format!("{name}={value}; Path={}", path.unwrap_or("/"));
    if let Some(d) = domain {
        line.push_str(&format!("; Domain={}", d.trim_start_matches('.')));
    }
    line
}

pub async fn pass_site(app: AppHandle, req: PassRequest) -> Result<bool, String> {
    let url: Url = req.url.parse().map_err(|e: url::ParseError| e.to_string())?;
    let label = format!("pass-{}", NEXT.fetch_add(1, Ordering::Relaxed));
    let window = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(url.clone()))
        .title(&req.title)
        .inner_size(960.0, 720.0)
        .user_agent(&req.user_agent)
        .visible(req.visible)
        .skip_taskbar(!req.visible)
        .build()
        .map_err(|e| e.to_string())?;
    #[cfg(debug_assertions)]
    eprintln!("[pass] {} {} visible={}", label, url, req.visible);
    let started = Instant::now();
    let limit = req.timeout_ms.map(Duration::from_millis);
    loop {
        tokio::time::sleep(Duration::from_millis(1000)).await;
        // Closed by hand: not passed.
        if app.get_webview_window(&label).is_none() {
            return Ok(false);
        }
        let (w, u) = (window.clone(), url.clone());
        // Read off the async runtime (WebView2 can deadlock otherwise).
        let cookies = tauri::async_runtime::spawn_blocking(move || w.cookies_for_url(u))
            .await
            .map_err(|e| e.to_string())?
            .unwrap_or_default();
        #[cfg(debug_assertions)]
        eprintln!("[pass] {} cookies: {:?}", label, cookies.iter().map(|c| c.name().to_string()).collect::<Vec<_>>());
        // Passed: Cloudflare's cookie is there, or the site answers a request run in its window
        // (some sites open in the window without ever setting the cookie).
        let answers = !cookies.iter().any(|c| c.name() == PASS_COOKIE) && started.elapsed() >= Duration::from_secs(3) && site_answers(&app, &window, &url).await;
        if answers || cookies.iter().any(|c| c.name() == PASS_COOKIE) {
            let net = app.state::<Net>();
            for c in &cookies {
                net.jar.add_cookie_str(&jar_line(c.name(), c.value(), c.domain(), c.path()), &url);
            }
            // The window stays, hidden: the site's requests run in it from now on (sites.rs).
            let _ = window.hide();
            if let Some(host) = url.host_str() {
                app.state::<Sites>().register(host, &label);
            }
            return Ok(true);
        }
        if limit.is_some_and(|l| started.elapsed() > l) {
            let _ = window.close();
            return Ok(false);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::jar_line;

    #[test]
    fn cookie_lines_keep_domain_and_path() {
        assert_eq!(jar_line("cf_clearance", "abc", Some(".site.test"), Some("/")), "cf_clearance=abc; Path=/; Domain=site.test");
        assert_eq!(jar_line("x", "1", None, None), "x=1; Path=/");
    }
}
