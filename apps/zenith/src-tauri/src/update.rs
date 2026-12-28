//! Zenith's updates. The page says when to look, download and install (src/update); this keeps the
//! downloaded installer until Zenith closes. Only one signed with Zenith's own key is taken.

use std::sync::{
    atomic::{AtomicBool, Ordering},
    Mutex,
};

use serde::Serialize;
use tauri::{ipc::Channel, utils::config::BundleType, AppHandle, Manager, State};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

/// How long the question "is there a newer one" may take; the download itself may take its time.
const PATIENCE: std::time::Duration = std::time::Duration::from_secs(30);

#[derive(Default)]
pub struct Updates {
    found: Mutex<Option<Update>>,
    /// The newest one that is here in full.
    ready: Mutex<Option<(Update, Vec<u8>)>>,
    loading: AtomicBool,
    /// Zenith closes to come back as the new version.
    restart: AtomicBool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Ready {
    on_close: bool,
}

#[derive(Serialize)]
pub struct Found {
    version: String,
    notes: Option<String>,
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Checked {
    /// A development copy.
    Off,
    None,
    Found { found: Found, ready: Option<Ready> },
}

/// Whether an update installs by itself as Zenith closes. A .deb asks for the password, and nobody
/// expects that from a window they just closed.
fn on_close() -> bool {
    !matches!(tauri::utils::platform::bundle_type(), Some(BundleType::Deb | BundleType::Rpm))
}

pub async fn check(app: &AppHandle, updates: &Updates) -> Result<Checked, String> {
    if cfg!(debug_assertions) {
        return Ok(Checked::Off);
    }
    let updater = app.updater().map_err(|e| e.to_string())?;
    let found = match tokio::time::timeout(PATIENCE, updater.check()).await {
        Err(_) => return Err("The answer took too long".into()),
        Ok(Ok(found)) => found,
        // There is a newer version, but not for this kind of computer.
        Ok(Err(Error::TargetNotFound(_) | Error::TargetsNotFound(_))) => None,
        Ok(Err(e)) => return Err(e.to_string()),
    };
    let Some(update) = found else { return Ok(Checked::None) };
    let here = updates.ready.lock().unwrap().as_ref().is_some_and(|(u, _)| u.version == update.version);
    let found = Found { version: update.version.clone(), notes: update.body.clone() };
    *updates.found.lock().unwrap() = Some(update);
    Ok(Checked::Found { found, ready: here.then(|| Ready { on_close: on_close() }) })
}

/// Downloads what `check` found. `part` gets how much is here: 0 to 1, or null if nobody knows.
pub async fn load(updates: &Updates, part: Channel<Option<f64>>) -> Result<Ready, String> {
    let update = updates.found.lock().unwrap().clone().ok_or("There is no update to download")?;
    if updates.loading.swap(true, Ordering::SeqCst) {
        return Err("It is being downloaded already".into());
    }
    let (mut here, mut said) = (0u64, -1i64);
    let bytes = update
        .download(
            |chunk, size| {
                here += chunk as u64;
                let now = size.filter(|s| *s > 0).map(|s| here as f64 / s as f64);
                // Whole per cents are enough.
                let percent = now.map_or(0, |n| (n * 100.0) as i64);
                if percent != said {
                    said = percent;
                    let _ = part.send(now);
                }
            },
            || {},
        )
        .await;
    updates.loading.store(false, Ordering::SeqCst);
    *updates.ready.lock().unwrap() = Some((update, bytes.map_err(|e| e.to_string())?));
    Ok(Ready { on_close: on_close() })
}

/// Installs it now, and Zenith comes back.
pub fn install(app: &AppHandle, updates: State<'_, Updates>) -> Result<(), String> {
    if updates.ready.lock().unwrap().is_none() {
        return Err("There is no update to install".into());
    }
    // Windows: the installer needs Zenith closed, so it runs as Zenith's last act (`closing`).
    #[cfg(windows)]
    updates.restart.store(true, Ordering::SeqCst);
    // Linux: the file is replaced while Zenith runs; if that fails, Zenith is still there to say so.
    #[cfg(not(windows))]
    {
        let held = updates.ready.lock().unwrap().take();
        if let Some((update, bytes)) = held {
            if let Err(e) = update.install(&bytes) {
                *updates.ready.lock().unwrap() = Some((update, bytes));
                return Err(e.to_string());
            }
        }
        app.request_restart();
        return Ok(());
    }
    #[cfg(windows)]
    {
        app.exit(0);
        Ok(())
    }
}

/// Zenith is closing: a downloaded update goes in now, unseen.
pub fn closing(app: &AppHandle) {
    let updates = app.state::<Updates>();
    let restart = updates.restart.load(Ordering::SeqCst);
    let held = updates.ready.lock().unwrap().take();
    if let Some((update, bytes)) = held.filter(|_| restart || on_close()) {
        // On Windows this ends Zenith itself, unless the installer couldn't start.
        let _ = update.restart_after_install(restart).install(bytes);
        if restart {
            tauri::process::restart(&app.env());
        }
    }
}
