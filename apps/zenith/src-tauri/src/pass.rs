//! A manga site's Cloudflare check on the desktop: the site opens in a window of its own (hidden
//! for the background pass, shown when the check needs a tick), with the same User-Agent as Read's
//! requests. Once the site itself answers in that window, the window hides and stays:
//! the site's requests run in it (sites.rs; Cloudflare doesn't accept them from Rust's own
//! connection, even with the cookie). The cookies are copied into the jar too.

use std::{
    sync::atomic::{AtomicU32, Ordering},
    time::{Duration, Instant},
};

use serde::Deserialize;
use tauri::{AppHandle, Manager, Url, WebviewUrl, WebviewWindowBuilder};

use crate::{
    net::{HttpRequest, HttpResponse, Net},
    sites::Sites,
};

static NEXT: AtomicU32 = AtomicU32::new(0);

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

/// Whether this answer is the site itself and not its check.
fn is_the_site(res: &HttpResponse) -> bool {
    res.status < 400 && !res.is_check()
}

/// Whether the site's home page, asked from inside its window, is the site and not a check.
async fn site_answers(app: &AppHandle, window: &tauri::WebviewWindow, url: &Url) -> bool {
    let req = HttpRequest { url: url.to_string(), method: None, headers: Default::default(), body: None };
    match app.state::<Sites>().fetch_in(window, &req, Duration::from_secs(5)).await {
        Ok(res) => is_the_site(&res),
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
        // Passed: the site answers a request run in its window. Cloudflare's cookie alone says
        // nothing: one from a pass that has run out is still there, and hiding the window for it
        // took the box away before it could be ticked (Ravenscans).
        if started.elapsed() >= Duration::from_secs(2) && site_answers(&app, &window, &url).await {
            let net = app.state::<Net>();
            for c in &cookies {
                net.jar.add_cookie_str(&jar_line(c.name(), c.value(), c.domain(), c.path()), &url);
            }
            // The window stays, hidden: the site's requests run in it from now on (sites.rs).
            let _ = window.hide();
            if let Some(host) = url.host_str() {
                if let Some(old) = app.state::<Sites>().register(host, &label).and_then(|l| app.get_webview_window(&l)) {
                    let _ = old.close();
                }
            }
            return Ok(true);
        }
        if limit.is_some_and(|l| started.elapsed() > l) {
            let _ = window.close();
            return Ok(false);
        }
    }
}

/// How long a picture address may take to open by itself, and how long one that didn't is left alone.
const PICTURE_WAIT_MS: u64 = 15_000;
const PICTURE_REST: Duration = Duration::from_secs(60);

/// The hidden window for an address that has a site's pictures and asks for a check of its own
/// (MangaGG's s2.mangagg.com): one window however many pictures wait for it. None when it doesn't
/// open by itself; that address isn't tried again for a minute.
pub async fn picture_window(app: &AppHandle, req: &HttpRequest, host: &str) -> Option<tauri::WebviewWindow> {
    let sites = app.state::<Sites>();
    let gate = sites.gate(host);
    let mut failed = gate.lock().await;
    if let Some(w) = sites.window_for(app, host) {
        return Some(w);
    }
    if failed.is_some_and(|at| at.elapsed() < PICTURE_REST) {
        return None;
    }
    let pass = PassRequest {
        url: req.url.clone(),
        user_agent: req.header("user-agent").unwrap_or_default().to_string(),
        title: host.to_string(),
        visible: false,
        timeout_ms: Some(PICTURE_WAIT_MS),
    };
    let opened = pass_site(app.clone(), pass).await.unwrap_or(false);
    *failed = (!opened).then(Instant::now);
    sites.window_for(app, host).filter(|_| opened)
}

#[cfg(test)]
mod tests {
    use super::{is_the_site, jar_line, HttpResponse};

    #[test]
    fn a_check_is_not_the_site() {
        let answer = |status, mitigated: Option<&str>| HttpResponse {
            status,
            url: "https://site.test/".into(),
            headers: mitigated.map(|m| ("cf-mitigated".to_string(), m.to_string())).into_iter().collect(),
            body: String::new(),
            base64: false,
        };
        assert!(is_the_site(&answer(200, None)));
        assert!(!is_the_site(&answer(403, Some("challenge"))));
        assert!(!is_the_site(&answer(200, Some("challenge"))));
        assert!(!is_the_site(&answer(503, None)));
    }

    #[test]
    fn cookie_lines_keep_domain_and_path() {
        assert_eq!(jar_line("cf_clearance", "abc", Some(".site.test"), Some("/")), "cf_clearance=abc; Path=/; Domain=site.test");
        assert_eq!(jar_line("x", "1", None, None), "x=1; Path=/");
    }
}
