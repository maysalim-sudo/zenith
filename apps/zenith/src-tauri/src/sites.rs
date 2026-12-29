//! Requests to a site behind Cloudflare, run inside that site's own window once its check has
//! passed (pass.rs keeps the window, hidden). Cloudflare accepts them there: it's the browser that
//! passed the check, with its own connection and cookies. The page hands each answer back with the
//! `site_answer` command (the only one those windows may call, capabilities/sites.json).

use std::{
    collections::HashMap,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
    time::{Duration, Instant},
};

use serde::Deserialize;
use tauri::{AppHandle, Manager, WebviewWindow};
use tokio::sync::oneshot;

use crate::net::{HttpRequest, HttpResponse};

#[derive(Default)]
pub struct Sites {
    hosts: Mutex<HashMap<String, String>>,
    pending: Mutex<HashMap<u64, oneshot::Sender<Result<HttpResponse, String>>>>,
    next: AtomicU64,
    /// One at a time per picture address, with when it last didn't open.
    gates: Mutex<HashMap<String, Gate>>,
}

type Gate = Arc<tokio::sync::Mutex<Option<Instant>>>;

#[derive(Deserialize)]
pub struct SiteAnswer {
    pub id: u64,
    pub answer: Option<HttpResponse>,
    pub error: Option<String>,
}

/// Whether a request to `host` can run in the window that is on `site_host`: the same address, with
/// or without www. Not its other addresses (MangaGG's pictures are on s2.mangagg.com): the browser
/// refuses to read those from the site's page. They're asked straight, or in a window of their own.
pub fn same_site(host: &str, site_host: &str) -> bool {
    let bare = |h: &str| h.strip_prefix("www.").unwrap_or(h).to_ascii_lowercase();
    bare(host) == bare(site_host)
}

/// Headers the page's fetch can't set (the browser sends its own); the Referer goes as `referrer`.
const BROWSER_OWN: [&str; 5] = ["user-agent", "referer", "host", "cookie", "content-length"];

/// The script that runs one request in the site's page and hands the answer back.
pub fn fetch_script(id: u64, req: &HttpRequest) -> String {
    let headers: HashMap<String, String> = req
        .headers
        .iter()
        .filter(|(k, _)| !BROWSER_OWN.contains(&k.to_ascii_lowercase().as_str()))
        .map(|(k, v)| (k.clone(), v.clone()))
        .collect();
    let referrer = req.headers.iter().find(|(k, _)| k.eq_ignore_ascii_case("referer")).map(|(_, v)| v.clone());
    let init = serde_json::json!({
        "method": req.method.clone().unwrap_or_else(|| "GET".into()),
        "headers": headers,
        "body": req.body,
        "credentials": "include",
        "referrer": referrer,
    });
    format!(
        r#"(async function () {{
  var send = function (m) {{ window.__TAURI_INTERNALS__.invoke('site_answer', {{ answer: m }}); }};
  try {{
    var init = {init}; if (!init.referrer) delete init.referrer; if (init.body == null) delete init.body;
    var r = await fetch({url}, init);
    var ct = r.headers.get('content-type') || '';
    var hs = {{}}; r.headers.forEach(function (v, k) {{ hs[k] = v; }});
    var body, b64 = false;
    if (!ct || /^text\/|json|xml|javascript|x-www-form-urlencoded/i.test(ct)) body = await r.text();
    else {{
      var buf = new Uint8Array(await r.arrayBuffer()), s = '';
      for (var i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      body = btoa(s); b64 = true;
    }}
    send({{ id: {id}, answer: {{ status: r.status, url: r.url, headers: hs, body: body, base64: b64 }} }});
  }} catch (e) {{
    send({{ id: {id}, error: String(e) }});
  }}
}})();"#,
        init = init,
        url = serde_json::to_string(&req.url).unwrap(),
        id = id
    )
}

impl Sites {
    /// From now on the requests to `host` run in this window. Gives back the one it replaces.
    pub fn register(&self, host: &str, label: &str) -> Option<String> {
        self.hosts.lock().unwrap().insert(host.to_string(), label.to_string()).filter(|old| old != label)
    }

    pub fn gate(&self, host: &str) -> Gate {
        self.gates.lock().unwrap().entry(host.to_string()).or_default().clone()
    }

    /// This window's pass has run out: it's closed, unless a newer one already took its place.
    pub fn drop_window(&self, window: &WebviewWindow) {
        let mut hosts = self.hosts.lock().unwrap();
        let had = hosts.len();
        hosts.retain(|_, label| label != window.label());
        if hosts.len() < had {
            let _ = window.close();
        }
    }

    /// The open window of the site `host` belongs to, if it passed its check.
    pub fn window_for(&self, app: &AppHandle, host: &str) -> Option<WebviewWindow> {
        let mut hosts = self.hosts.lock().unwrap();
        let (site, label) = hosts.iter().find(|(h, _)| same_site(host, h)).map(|(h, l)| (h.clone(), l.clone()))?;
        match app.get_webview_window(&label) {
            Some(w) => Some(w),
            None => {
                hosts.remove(&site);
                None
            }
        }
    }

    pub async fn fetch_in(&self, window: &WebviewWindow, req: &HttpRequest, wait: Duration) -> Result<HttpResponse, String> {
        let id = self.next.fetch_add(1, Ordering::Relaxed);
        let (tx, rx) = oneshot::channel();
        self.pending.lock().unwrap().insert(id, tx);
        if let Err(e) = window.eval(fetch_script(id, req)) {
            self.pending.lock().unwrap().remove(&id);
            return Err(e.to_string());
        }
        match tokio::time::timeout(wait, rx).await {
            Ok(Ok(result)) => result,
            _ => {
                self.pending.lock().unwrap().remove(&id);
                Err("the site's window didn't answer".into())
            }
        }
    }

    pub fn answer(&self, a: SiteAnswer) {
        if let Some(tx) = self.pending.lock().unwrap().remove(&a.id) {
            let _ = tx.send(match (a.answer, a.error) {
                (Some(answer), _) => Ok(answer),
                (None, e) => Err(e.unwrap_or_else(|| "no answer".into())),
            });
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn with_or_without_www_is_the_same_site() {
        assert!(same_site("www.site.test", "site.test"));
        assert!(same_site("site.test", "www.site.test"));
        assert!(same_site("site.test", "site.test"));
        assert!(!same_site("othersite.test", "site.test"));
        assert!(!same_site("cdn.other.test", "site.test"));
    }

    #[test]
    fn a_sites_pictures_on_another_address_stay_out_of_its_window() {
        assert!(!same_site("s2.site.test", "site.test"));
        assert!(!same_site("s2.site.test", "www.site.test"));
        assert!(!same_site("site.test", "s2.site.test"));
    }

    #[test]
    fn a_new_window_for_a_site_replaces_the_old_one() {
        let sites = Sites::default();
        assert_eq!(sites.register("site.test", "pass-1"), None);
        assert_eq!(sites.register("site.test", "pass-1"), None);
        assert_eq!(sites.register("site.test", "pass-2"), Some("pass-1".into()));
    }

    #[test]
    fn the_page_fetch_leaves_out_headers_the_browser_sets_itself() {
        let req = HttpRequest {
            url: "https://site.test/a".into(),
            method: Some("POST".into()),
            headers: [("User-Agent", "UA"), ("Referer", "https://site.test/"), ("X-Requested-With", "XMLHttpRequest")]
                .into_iter()
                .map(|(k, v)| (k.to_string(), v.to_string()))
                .collect(),
            body: Some("action=x".into()),
        };
        let js = fetch_script(7, &req);
        assert!(js.contains("\"X-Requested-With\":\"XMLHttpRequest\""));
        assert!(!js.contains("\"User-Agent\""));
        assert!(js.contains("\"referrer\":\"https://site.test/\""));
        assert!(js.contains("id: 7"));
        assert!(js.contains("\"https://site.test/a\""));
    }
}
