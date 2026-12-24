// Atlas Cognita as a desktop app: a window showing the game's pages (bundled
// from dist/, see tools/build_app.py), plus the two things the local server
// (tools/serve.py) does for the browser version: append answers to the log
// and read it back. The log is clicks.jsonl in the app's data folder
// (Windows: %APPDATA%\com.atlas-cognita.game\), one JSON line per event,
// the same format serve.py writes. src/store.js calls these.

// No console window behind the app in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::{self, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::Manager;

struct Log {
    path: PathBuf,
    lock: Mutex<()>, // a write never interleaves with another, or shows half done to a read
}

fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

/// Append events to the log, one compact JSON line each, in one write.
#[tauri::command]
fn log_append(log: tauri::State<Log>, events: Vec<serde_json::Value>) -> Result<usize, String> {
    let mut text = String::new();
    for e in &events {
        text.push_str(&serde_json::to_string(e).map_err(err)?);
        text.push('\n');
    }
    let _held = log.lock.lock().map_err(err)?;
    if let Some(dir) = log.path.parent() {
        fs::create_dir_all(dir).map_err(err)?;
    }
    let mut f = OpenOptions::new().create(true).append(true).open(&log.path).map_err(err)?;
    f.write_all(text.as_bytes()).map_err(err)?;
    f.sync_all().map_err(err)?;
    Ok(events.len())
}

/// The whole log as text ("" before the first answer).
#[tauri::command]
fn log_read(log: tauri::State<Log>) -> Result<String, String> {
    let _held = log.lock.lock().map_err(err)?;
    match fs::read(&log.path) {
        Ok(bytes) => Ok(String::from_utf8_lossy(&bytes).into_owned()),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(String::new()),
        Err(e) => Err(err(e)),
    }
}

/// Save an exported file into the Downloads folder, beside any earlier one
/// ("name (2).csv"), and give its path. Only the game's own export names.
#[tauri::command]
fn export_save(app: tauri::AppHandle, name: String, text: String) -> Result<String, String> {
    let (stem, ext) = name.rsplit_once('.').ok_or("no file type")?;
    let plain = stem.chars().all(|c| c.is_ascii_alphanumeric() || c == '-');
    if stem.is_empty() || !plain || !(ext == "csv" || ext == "jsonl") {
        return Err("not an export name".into());
    }
    let dir = app.path().download_dir().map_err(err)?;
    for n in 1..1000 {
        let file = if n == 1 { name.clone() } else { format!("{stem} ({n}).{ext}") };
        let path = dir.join(file);
        match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut f) => {
                f.write_all(text.as_bytes()).map_err(err)?;
                return Ok(path.display().to_string());
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(err(e)),
        }
    }
    Err("too many exports with this name".into())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let dir = app.path().app_data_dir()?;
            app.manage(Log { path: dir.join("clicks.jsonl"), lock: Mutex::new(()) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![log_append, log_read, export_save])
        .run(tauri::generate_context!())
        .expect("Atlas Cognita could not start");
}
