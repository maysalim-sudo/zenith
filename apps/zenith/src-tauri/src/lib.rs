//! Zenith for Windows and Linux: Zenith's own screens (Expo's web build) in a Tauri window.

mod net;
mod pass;
mod sites;

use net::{HttpRequest, HttpResponse, Net};
use sites::{SiteAnswer, Sites};
use tauri::{AppHandle, State};

/// Every web request of the page: through the site's own window when it's behind a passed
/// Cloudflare check, else straight from Rust.
#[tauri::command]
async fn http_request(app: AppHandle, net: State<'_, Net>, sites: State<'_, Sites>, req: HttpRequest) -> Result<HttpResponse, String> {
    let host = url::Url::parse(&req.url).ok().and_then(|u| u.host_str().map(str::to_string));
    if let Some(window) = host.and_then(|h| sites.window_for(&app, &h)) {
        return sites.fetch_in(&window, &req, std::time::Duration::from_secs(30)).await;
    }
    net::request(&net, req).await
}

/// A site window's answer to a request run in it (the only command those windows may call).
#[tauri::command]
fn site_answer(sites: State<'_, Sites>, answer: SiteAnswer) {
    sites.answer(answer);
}

#[tauri::command]
async fn pass_site(app: AppHandle, req: pass::PassRequest) -> Result<bool, String> {
    pass::pass_site(app, req).await
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            // Development only: ZENITH_DEV_PATH=/find opens the window on that page (for checks).
            #[cfg(debug_assertions)]
            if let (Ok(path), Some(window)) = (std::env::var("ZENITH_DEV_PATH"), tauri::Manager::get_webview_window(app, "main")) {
                let mut url = window.url()?;
                let (path, query) = path.split_once('?').unwrap_or((path.as_str(), ""));
                url.set_path(path);
                url.set_query(if query.is_empty() { None } else { Some(query) });
                window.navigate(url)?;
            }
            // Development only: ZENITH_DEV_EVAL=file.js runs that script in the page after
            // ZENITH_DEV_EVAL_AFTER seconds (default 20), for checks that need a click.
            #[cfg(debug_assertions)]
            if let (Ok(file), Some(window)) = (std::env::var("ZENITH_DEV_EVAL"), tauri::Manager::get_webview_window(app, "main")) {
                let after: u64 = std::env::var("ZENITH_DEV_EVAL_AFTER").ok().and_then(|s| s.parse().ok()).unwrap_or(20);
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(after));
                    if let Ok(js) = std::fs::read_to_string(&file) {
                        let _ = window.eval(&js);
                    }
                });
            }
            #[cfg(not(debug_assertions))]
            let _ = app;
            Ok(())
        })
        .manage(Net::new())
        .manage(Sites::default())
        .invoke_handler(tauri::generate_handler![http_request, pass_site, site_answer])
        .run(tauri::generate_context!())
        .expect("Zenith couldn't start");
}
