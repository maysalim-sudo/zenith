fn main() {
    // Zenith's own commands, with permissions to grant them per window (capabilities/*.json).
    let manifest = tauri_build::AppManifest::new().commands(&["http_request", "pass_site", "site_answer", "player_token", "vlc_available", "open_in_vlc"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).expect("tauri build");
}
