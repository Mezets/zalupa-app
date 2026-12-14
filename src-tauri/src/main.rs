#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod phone;
mod youtube_account;
mod discord;
mod social;
mod session_store;
mod moments;
mod backup;
mod track_duplicates;
mod music_folders;

use lofty::prelude::*;
use serde::Serialize;
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Shortcut, ShortcutState};

static QUITTING: AtomicBool = AtomicBool::new(false);
static EXITING: AtomicBool = AtomicBool::new(false);

fn finish_exit(app: &tauri::AppHandle) {
    if EXITING.swap(true, Ordering::AcqRel) {
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        if window.destroy().is_ok() {
            return;
        }
    }
    app.exit(0);
}

fn request_exit(app: &tauri::AppHandle) {
    if QUITTING.swap(true, Ordering::AcqRel) {
        return;
    }
    let fallback = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(3));
        finish_exit(&fallback);
        // Window destruction is normally reported by the event loop.
        std::thread::sleep(Duration::from_secs(2));
        fallback.exit(0);
    });
    if app.emit("prepare-exit", ()).is_err() {
        finish_exit(app);
    }
}

/// Открывает http(s)-ссылку в браузере по умолчанию (для рекламных баннеров).
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !(url.starts_with("https://") || url.starts_with("http://")) || url.len() > 2000 || url.chars().any(|c| c.is_control() || c == ' ') {
        return Err("bad url".into());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32").args(["url.dll,FileProtocolHandler", &url]).spawn().map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    { std::process::Command::new("open").arg(&url).spawn().map_err(|e| e.to_string())?; }
    #[cfg(all(unix, not(target_os = "macos")))]
    { std::process::Command::new("xdg-open").arg(&url).spawn().map_err(|e| e.to_string())?; }
    Ok(())
}

#[tauri::command]
fn confirm_exit(app: tauri::AppHandle) {
    if QUITTING.load(Ordering::Acquire) {
        finish_exit(&app);
    }
}

fn show_main(app: &tauri::AppHandle) {
    if QUITTING.load(Ordering::Acquire) { return; }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

fn data_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(dir.join("music")).map_err(|e| e.to_string())?;
    Ok(dir)
}

/// Keeps picked audio in place. Only short-lived ZIP extractions need a permanent copy.
#[tauri::command]
fn import_tracks(app: tauri::AppHandle, paths: Vec<String>, known_paths: Vec<String>) -> Result<Vec<String>, String> {
    let data = data_dir(&app)?;
    let music = data.join("music");
    let staging = data.join("archive-staging");
    let mut out = Vec::new();
    let mut known = track_duplicates::FileIndex::new();
    for path in known_paths { known.add(PathBuf::from(path)); }
    for p in paths {
        let src = PathBuf::from(&p);
        if !src.is_absolute() || !src.is_file() || !music_folders::is_audio(&src) {
            out.push(String::new());
            continue;
        }
        if let Some(existing) = known.find(&src) {
            out.push(existing.to_string_lossy().to_string());
            continue;
        }
        if src.parent().and_then(std::path::Path::parent) != Some(staging.as_path()) {
            known.add(src);
            out.push(p);
            continue;
        }
        let name = match src.file_name() {
            Some(n) => n.to_string_lossy().to_string(),
            None => {
                out.push(String::new());
                continue;
            }
        };
        let mut dest = music.join(&name);
        let mut i = 1;
        while dest.exists() {
            let stem = src.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
            let ext = src.extension().map(|s| format!(".{}", s.to_string_lossy())).unwrap_or_default();
            dest = music.join(format!("{stem}_{i}{ext}"));
            i += 1;
        }
        if fs::copy(&src, &dest).is_ok() {
            out.push(dest.to_string_lossy().to_string());
            known.add(dest);
        } else {
            out.push(String::new());
        }
    }
    Ok(out)
}

// Archive entries are staged under a random app-owned directory, never at archive-supplied paths.
#[tauri::command]
fn stage_archive_audio(app: tauri::AppHandle, name: String, data: String) -> Result<String, String> {
    use base64::Engine;
    if data.len() > 135_000_000 { return Err("Archive entry too large".into()); }
    let leaf = std::path::Path::new(&name).file_name().and_then(|n| n.to_str()).ok_or("Invalid file name")?;
    if leaf != name || name.contains(['/', '\\', ':']) { return Err("Invalid file name".into()); }
    let ext = std::path::Path::new(leaf).extension().and_then(|n| n.to_str()).unwrap_or("").to_ascii_lowercase();
    if !["mp3","flac","wav","ogg","m4a","aac","opus"].contains(&ext.as_str()) { return Err("Unsupported audio".into()); }
    let bytes = base64::engine::general_purpose::STANDARD.decode(data).map_err(|e| e.to_string())?;
    if bytes.len() > 96 * 1024 * 1024 { return Err("Archive entry too large".into()); }
    let root = data_dir(&app)?.join("archive-staging"); fs::create_dir_all(&root).map_err(|e| e.to_string())?;
    let dir = tempfile::tempdir_in(root).map_err(|e| e.to_string())?;
    let path = dir.path().join(leaf); fs::write(&path, bytes).map_err(|e| e.to_string())?;
    let _ = dir.keep(); Ok(path.to_string_lossy().to_string())
}
#[tauri::command]
fn clear_archive_audio(app: tauri::AppHandle, paths: Vec<String>) -> Result<(), String> {
    let root = data_dir(&app)?.join("archive-staging");
    for path in paths { let p = PathBuf::from(path); if let Some(parent) = p.parent() { if parent.parent() == Some(root.as_path()) && parent.file_name().and_then(|x|x.to_str()).map(|x|x.starts_with(".tmp")).unwrap_or(false) { let _ = fs::remove_dir_all(parent); } } }
    Ok(())
}

/// Removes a copied track file from disk.
#[tauri::command]
fn delete_track_file(path: String) -> Result<(), String> {
    fs::remove_file(path).map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct Meta {
    title: Option<String>,
    artist: Option<String>,
    genre: Option<String>,
    language: Option<String>,
    lyrics: Option<String>,
    album: Option<String>,
    year: Option<u32>,
    track: Option<u32>,
    cover: Option<String>,
}

fn read_one(covers: &PathBuf, path: &str) -> Meta {
    let mut meta = Meta { title: None, artist: None, genre: None, language: None, lyrics: None, album: None, year: None, track: None, cover: None };
    let Ok(tagged) = lofty::read_from_path(path) else { return meta };
    let Some(tag) = tagged.primary_tag().or_else(|| tagged.first_tag()) else { return meta };

    meta.title = tag.title().map(|s| s.to_string()).filter(|s| !s.trim().is_empty());
    meta.artist = tag.artist().map(|s| s.to_string()).filter(|s| !s.trim().is_empty());
    meta.album = tag.album().map(|s| s.to_string()).filter(|s| !s.trim().is_empty());
    meta.year = tag.year();
    meta.track = tag.track();
    meta.genre = tag.genre().map(|s| s.to_string()).filter(|s| !s.trim().is_empty());
    // Read local metadata only; lyrics are used transiently for language classification.
    meta.language = tag.get_string(&lofty::tag::ItemKey::Language).map(str::to_owned);
    meta.lyrics = tag.get_string(&lofty::tag::ItemKey::Lyrics).map(|s| s.chars().take(12000).collect());

    if let Some(pic) = tag.pictures().first() {
        let data = pic.data();
        let mut h = DefaultHasher::new();
        data.hash(&mut h);
        // Сжимаем до миниатюры 400x400: огромные обложки сильно грузят память и дают лаги на слабых ПК
        let file = covers.join(format!("t{:x}.jpg", h.finish()));
        if file.exists() {
            meta.cover = Some(file.to_string_lossy().to_string());
        } else if let Ok(img) = image::load_from_memory(data) {
            let thumb = img.thumbnail(400, 400).to_rgb8();
            if thumb.save(&file).is_ok() {
                meta.cover = Some(file.to_string_lossy().to_string());
            }
        }
    }
    meta
}

/// Reads embedded tags (title, artist, cover art) from audio files.
/// Covers are saved to the app's `covers` folder; the cover path is returned.
#[tauri::command]
async fn read_metas(app: tauri::AppHandle, paths: Vec<String>) -> Result<Vec<Meta>, String> {
    let covers = data_dir(&app)?.join("covers");
    fs::create_dir_all(&covers).map_err(|e| e.to_string())?;
    Ok(paths.iter().map(|p| read_one(&covers, p)).collect())
}

/// Loads the saved app state (JSON string) or an empty string on first run.
#[tauri::command]
fn load_state(app: tauri::AppHandle) -> Result<String, String> {
    let f = data_dir(&app)?.join("state.json");
    let _guard = moments::LOCK.lock().map_err(|e| e.to_string())?;
    if f.exists() {
        fs::read_to_string(f).map_err(|e| e.to_string())
    } else {
        Ok(String::new())
    }
}

/// Saves the app state (JSON string).
#[tauri::command]
fn save_state(app: tauri::AppHandle, json: String) -> Result<(), String> {
    let f = data_dir(&app)?.join("state.json");
    let _guard = moments::LOCK.lock().map_err(|e| e.to_string())?;
    let mut incoming: serde_json::Value = serde_json::from_str(&json).map_err(|e| e.to_string())?;
    let current = moments::read(f.parent().ok_or("Нет папки данных")?)?;
    for key in ["profile", "checkins"] {
        if let Some(value) = current.get(key) { incoming[key] = value.clone(); }
    }
    // Keep server-side check-in snapshots while updating references to merged tracks.
    let aliases = incoming["trackAliases"].clone();
    if let Some(entries) = incoming["checkins"].as_array_mut() {
        for entry in entries {
            if let Some(id) = entry["trackId"].as_str() {
                if let Some(replacement) = aliases.get(id).and_then(|v| v.as_str()) {
                    entry["trackId"] = serde_json::json!(replacement);
                }
            }
        }
    }
    moments::write(&f, incoming.to_string().as_bytes())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        // Системные медиа-клавиши (в т.ч. Fn+F8/F9/F7 на ноутбуках) работают, даже когда окно свёрнуто в трей
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() != ShortcutState::Pressed {
                        return;
                    }
                    let id = match shortcut.key {
                        Code::MediaPlayPause => "play",
                        Code::MediaTrackNext => "next",
                        Code::MediaTrackPrevious => "prev",
                        Code::MediaStop => "stop",
                        _ => return,
                    };
                    let _ = app.emit("tray-action", id.to_string());
                })
                .build(),
        )
        .setup(|app| {
            #[cfg(windows)]
            if let Some(window) = app.get_webview_window("main") {
                if let (Ok(Some(monitor)), Ok(size)) = (window.current_monitor(), window.outer_size()) {
                    let area = monitor.work_area();
                    let width = size.width.min(area.size.width * 94 / 100);
                    let height = size.height.min(area.size.height * 94 / 100);
                    if (width, height) != (size.width, size.height) {
                        let _ = window.set_size(tauri::PhysicalSize::new(width, height));
                        let _ = window.set_position(tauri::PhysicalPosition::new(
                            area.position.x + (area.size.width - width) as i32 / 2,
                            area.position.y + (area.size.height - height) as i32 / 2,
                        ));
                    }
                }
            }
            for code in [Code::MediaPlayPause, Code::MediaTrackNext, Code::MediaTrackPrevious, Code::MediaStop] {
                // если клавишу уже занял другой плеер — просто пропускаем
                let _ = app.global_shortcut().register(Shortcut::new(None, code));
            }
            // Explorer may start the EXE with dist as its working directory.
            // Long-lived helper processes should not inherit that directory.
            #[cfg(windows)]
            if let Ok(dir) = data_dir(app.handle()) {
                let _ = std::env::set_current_dir(dir);
            }
            // Сервер для телефона (библиотека, аудио, обложки по Wi-Fi)
            match data_dir(app.handle()).and_then(phone::start) {
                Ok(info) => {
                    app.manage(info);
                }
                Err(e) => eprintln!("phone server not started: {e}"),
            }

            let show = MenuItem::with_id(app, "show", "Открыть ZalupaMusic", true, None::<&str>)?;
            let play = MenuItem::with_id(app, "play", "Играть / пауза", true, None::<&str>)?;
            let next = MenuItem::with_id(app, "next", "Следующий трек", true, None::<&str>)?;
            let prev = MenuItem::with_id(app, "prev", "Предыдущий трек", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Выход", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &play, &next, &prev, &quit])?;

            let mut tray = TrayIconBuilder::new()
                .tooltip("ZalupaMusic")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main(app),
                    "quit" => request_exit(app),
                    id => {
                        let _ = app.emit("tray-action", id.to_string());
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            // Крестик сворачивает в трей, музыка продолжает играть. Полный выход: меню трея -> «Выход».
            if window.label() != "main" { return; }
            if matches!(event, tauri::WindowEvent::Destroyed) && QUITTING.load(Ordering::Acquire) {
                window.app_handle().exit(0);
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let close_to_tray = data_dir(window.app_handle()).and_then(|dir| moments::read(&dir))
                    .ok().and_then(|state| state["settings"]["closeToTray"].as_bool()).unwrap_or(true);
                if close_to_tray {
                    let _ = window.hide();
                } else {
                    request_exit(window.app_handle());
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            social::social_request,
            session_store::secure_session_read, session_store::secure_session_write,
            discord::discord_presence,
            confirm_exit,
            open_url,
            youtube_account::yt_account_connect, youtube_account::yt_account_configure, youtube_account::yt_account_restore, youtube_account::yt_account_data, youtube_account::yt_account_disconnect,
            import_tracks, stage_archive_audio, clear_archive_audio, music_folders::scan_music_folders,
            track_duplicates::scan_duplicate_tracks, track_duplicates::inspect_track_files,
            delete_track_file,
            read_metas,
            phone::get_phone_link,
            phone::share_phone_appearance,
            phone::set_phone_wifi,
            phone::reset_phone_token,
            phone::phone_status,
            phone::adb_status,
            phone::adb_wifi,
            phone::adb_link,
            phone::adb_install,
            moments::checkin_profile,
            moments::checkin_media,
            backup::backup_sizes,
            backup::create_backup,
            backup::restore_backup,
            load_state,
            save_state
        ])
        .run(tauri::generate_context!())
        .expect("error while running ZalupaMusic");
}
