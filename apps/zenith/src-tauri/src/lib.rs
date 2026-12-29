//! Zenith for Windows and Linux: Zenith's own screens (Expo's web build) in a Tauri window.

mod links;
mod net;
mod pass;
mod player;
mod sites;
mod stream;
mod update;
mod vlc;
mod windows;

use net::{HttpRequest, HttpResponse, Net};
use player::PlayerToken;
use sites::{SiteAnswer, Sites};
use tauri::{Manager, Url};

/// Zenith's own start page, where the main window goes back to if a server page sends it away.
pub(crate) struct HomeUrl(pub(crate) Url);
use tauri::{AppHandle, State};

/// Every web request of the page: through the site's own window when it's behind a passed
/// Cloudflare check, else straight from Rust. A picture whose address asks for a check of its own
/// gets a window of its own.
#[tauri::command]
async fn http_request(app: AppHandle, net: State<'_, Net>, sites: State<'_, Sites>, req: HttpRequest) -> Result<HttpResponse, String> {
    let host = url::Url::parse(&req.url).ok().and_then(|u| u.host_str().map(str::to_string));
    let picture = req.wants_picture();
    let wait = std::time::Duration::from_secs(if picture { net::PICTURE_SECS } else { 30 });
    let answer = match host.as_deref().and_then(|h| sites.window_for(&app, h)) {
        Some(window) => {
            let answer = sites.fetch_in(&window, &req, wait).await?;
            if picture && answer.is_check() {
                sites.drop_window(&window);
            }
            answer
        }
        None => net::request(&net, req.clone()).await?,
    };
    if let (true, true, Some(host)) = (picture, answer.is_check(), host) {
        if let Some(window) = pass::picture_window(&app, &req, &host).await {
            return sites.fetch_in(&window, &req, wait).await;
        }
    }
    Ok(answer)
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

/// Linux: whether a found stream can be played in VLC (installed, on Linux).
#[tauri::command]
async fn vlc_available() -> bool {
    tauri::async_runtime::spawn_blocking(vlc::available).await.unwrap_or(false)
}

/// Linux: plays a found stream in VLC.
#[tauri::command]
fn open_in_vlc(req: vlc::VlcRequest) -> Result<(), String> {
    vlc::open(req)
}

/// A trailer, Trakt's code page, the privacy policy: in the person's own browser.
#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    links::open(&url)
}

/// A title in a window of its own. (Async: on Windows a window made in a plain command hangs.)
#[tauri::command]
async fn open_window(app: AppHandle, path: String) -> Result<(), String> {
    windows::open_title(&app, &path)
}

/// The video in the small window over everything else.
#[tauri::command]
async fn open_player(app: AppHandle, window: tauri::WebviewWindow, path: String) -> Result<(), String> {
    windows::open_player(&app, &window, &path)
}

#[tauri::command]
async fn close_player(app: AppHandle) {
    windows::close_player(&app);
}

/// Whether there is a newer Zenith (src/update.rs).
#[tauri::command]
async fn update_check(app: AppHandle, updates: State<'_, update::Updates>) -> Result<update::Checked, String> {
    update::check(&app, &updates).await
}

#[tauri::command]
async fn update_load(updates: State<'_, update::Updates>, part: tauri::ipc::Channel<Option<f64>>) -> Result<update::Ready, String> {
    update::load(&updates, part).await
}

#[tauri::command]
async fn update_install(app: AppHandle, updates: State<'_, update::Updates>) -> Result<(), String> {
    update::install(&app, updates)
}

/// The token the page's player and frame.js share (src/watch/player/PlayerSurface.web.tsx).
#[tauri::command]
fn player_token(token: State<'_, PlayerToken>) -> String {
    token.0.clone()
}

pub fn run() {
    let builder = tauri::Builder::default();
    // Opened a second time: the one that runs comes to the front. (Two at once would also get in
    // each other's way when one installs an update.) Development copies may run side by side.
    #[cfg(not(debug_assertions))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| windows::come_back(app)));
    builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(update::Updates::default())
        .setup(|app| {
            #[allow(unused_mut)]
            let mut frame_script = tauri::Manager::state::<PlayerToken>(app).frame_script();
            // Development only: ZENITH_DEV_FRAME_DEBUG=1 makes every frame report its errors upward.
            #[cfg(debug_assertions)]
            if std::env::var("ZENITH_DEV_FRAME_DEBUG").is_ok() {
                frame_script.push_str(r#";(function(){if(window===window.top)return;var up=function(k,v){try{window.top.postMessage({zdbg:1,k:k,v:String(v).slice(0,160),h:location.host},'*')}catch(e){}};up('frame','secure='+window.isSecureContext+' subtle='+!!(window.crypto&&crypto.subtle)+' MSE='+(typeof MediaSource));window.addEventListener('error',function(e){up('error',e.message)});window.addEventListener('unhandledrejection',function(e){up('reject',e.reason&&e.reason.message||e.reason)});var ce=console.error;console.error=function(){up('console',Array.prototype.join.call(arguments,' '));return ce.apply(console,arguments)};var tries=0;setInterval(function(){var vs=document.querySelectorAll('video');for(var i=0;i<vs.length;i++){var v=vs[i];var b=v.buffered.length?v.buffered.end(v.buffered.length-1).toFixed(1):'-';up('video','rs='+v.readyState+' ns='+v.networkState+' paused='+v.paused+' t='+v.currentTime.toFixed(1)+' d='+(v.duration||0).toFixed(0)+' buf='+b+' err='+(v.error?v.error.code+':'+v.error.message:'-')+' muted='+v.muted+' src='+String(v.currentSrc).slice(0,40));if(v.duration>300&&v.paused&&tries<2){tries++;v.muted=true;v.play().then(function(){up('play','ok')},function(e){up('play','refused '+e.name+': '+e.message)})}}},5000);})();"#);
            }
            // Development only: ZENITH_DEV_FRAME_SCRIPT=file.js adds that script to every frame.
            #[cfg(debug_assertions)]
            if let Some(extra) = std::env::var("ZENITH_DEV_FRAME_SCRIPT").ok().and_then(|f| std::fs::read_to_string(f).ok()) {
                frame_script.push_str(";\n");
                frame_script.push_str(&extra);
            }
            app.manage(windows::FrameScript(frame_script));
            windows::open_main(app.handle())?;
            #[cfg(target_os = "linux")]
            if let Some(main) = tauri::Manager::get_webview_window(app, "main") {
                player::open_frames(&main);
            }
            let home = tauri::Manager::get_webview_window(app, "main").map(|w| w.url()).transpose()?;
            if let Some(home) = home {
                tauri::Manager::manage(app, HomeUrl(home));
            }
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
        .manage(PlayerToken::new())
        .manage(Net::new())
        .manage(stream::StreamClient::new())
        // Zenith's own player asks for a found stream's pieces here (src/stream.rs).
        .register_asynchronous_uri_scheme_protocol("zstream", |ctx, request, responder| {
            let client = ctx.app_handle().state::<stream::StreamClient>().0.clone();
            tauri::async_runtime::spawn(async move {
                responder.respond(stream::handle(client, request).await);
            });
        })
        .manage(Sites::default())
        .invoke_handler(tauri::generate_handler![http_request, pass_site, site_answer, player_token, vlc_available, open_in_vlc, open_link, open_window, open_player, close_player, update_check, update_load, update_install])
        .build(tauri::generate_context!())
        .expect("Zenith couldn't start")
        .run(|app, event| {
            if let tauri::RunEvent::Exit = event {
                update::closing(app);
            }
        });
}
