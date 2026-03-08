// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Debug, Serialize, Deserialize, Clone)]
struct Note {
    id: String,
    folder_id: String,
    title: String,
    content: String,
    background_color: String,
    #[serde(default)]
    position: i64,
    created_at: String,
    updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
struct Folder {
    id: String,
    name: String,
    view_mode: String, // "grid" or "list"
    #[serde(default)]
    position: i64,
    created_at: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct AppData {
    folders: Vec<Folder>,
    notes: Vec<Note>,
}

fn get_data_path(app_handle: tauri::AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Failed to get app data directory")?;
    
    fs::create_dir_all(&app_data_dir).map_err(|e| e.to_string())?;
    
    Ok(app_data_dir.join("notes_data.json"))
}

fn load_data(app_handle: tauri::AppHandle) -> Result<AppData, String> {
    let data_path = get_data_path(app_handle)?;
    
    if !data_path.exists() {
        return Ok(AppData {
            folders: vec![],
            notes: vec![],
        });
    }
    
    let content = fs::read_to_string(&data_path).map_err(|e| e.to_string())?;
    serde_json::from_str(&content).map_err(|e| e.to_string())
}

fn save_data(app_handle: tauri::AppHandle, data: &AppData) -> Result<(), String> {
    let data_path = get_data_path(app_handle)?;
    let json = serde_json::to_string_pretty(data).map_err(|e| e.to_string())?;
    fs::write(&data_path, json).map_err(|e| e.to_string())
}

fn get_note_images_dir(app_handle: tauri::AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app_handle
        .path_resolver()
        .app_data_dir()
        .ok_or("Failed to get app data directory")?;
    let images_dir = app_data_dir.join("note_images");
    fs::create_dir_all(&images_dir).map_err(|e| e.to_string())?;
    Ok(images_dir)
}

#[tauri::command]
fn get_all_data(app_handle: tauri::AppHandle) -> Result<AppData, String> {
    load_data(app_handle)
}

#[tauri::command]
fn create_folder(app_handle: tauri::AppHandle, folder: Folder) -> Result<Folder, String> {
    let mut data = load_data(app_handle.clone())?;
    data.folders.push(folder.clone());
    save_data(app_handle, &data)?;
    Ok(folder)
}

#[tauri::command]
fn update_folder(app_handle: tauri::AppHandle, folder: Folder) -> Result<Folder, String> {
    let mut data = load_data(app_handle.clone())?;
    
    if let Some(pos) = data.folders.iter().position(|f| f.id == folder.id) {
        data.folders[pos] = folder.clone();
        save_data(app_handle, &data)?;
        Ok(folder)
    } else {
        Err("Folder not found".to_string())
    }
}

#[tauri::command]
fn delete_folder(app_handle: tauri::AppHandle, folder_id: String) -> Result<(), String> {
    let mut data = load_data(app_handle.clone())?;
    
    data.folders.retain(|f| f.id != folder_id);
    data.notes.retain(|n| n.folder_id != folder_id);
    
    save_data(app_handle, &data)?;
    Ok(())
}

#[tauri::command]
fn create_note(app_handle: tauri::AppHandle, note: Note) -> Result<Note, String> {
    let mut data = load_data(app_handle.clone())?;
    data.notes.push(note.clone());
    save_data(app_handle, &data)?;
    Ok(note)
}

#[tauri::command]
fn update_note(app_handle: tauri::AppHandle, note: Note) -> Result<Note, String> {
    let mut data = load_data(app_handle.clone())?;
    
    if let Some(pos) = data.notes.iter().position(|n| n.id == note.id) {
        data.notes[pos] = note.clone();
        save_data(app_handle, &data)?;
        Ok(note)
    } else {
        Err("Note not found".to_string())
    }
}

#[tauri::command]
fn delete_note(app_handle: tauri::AppHandle, note_id: String) -> Result<(), String> {
    let mut data = load_data(app_handle.clone())?;
    
    data.notes.retain(|n| n.id != note_id);
    
    save_data(app_handle, &data)?;
    Ok(())
}

#[tauri::command]
fn save_note_image(app_handle: tauri::AppHandle, source_path: String) -> Result<String, String> {
    const MAX_IMAGE_SIZE_BYTES: u64 = 10 * 1024 * 1024;
    let source = PathBuf::from(source_path);
    if !source.exists() {
        return Err("Selected image file does not exist".to_string());
    }

    let metadata = fs::metadata(&source).map_err(|e| e.to_string())?;
    if metadata.len() > MAX_IMAGE_SIZE_BYTES {
        return Err("Image is too large. Maximum size is 10 MB.".to_string());
    }

    let ext = source
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .ok_or("Invalid image file extension")?;

    let allowed = ["png", "jpg", "jpeg", "gif", "webp", "bmp"];
    if !allowed.contains(&ext.as_str()) {
        return Err("Unsupported image format. Use png/jpg/jpeg/gif/webp/bmp.".to_string());
    }

    let millis = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_millis();

    let file_name = format!("img_{}.{}", millis, ext);
    let dest_dir = get_note_images_dir(app_handle)?;
    let dest_path = dest_dir.join(file_name);

    fs::copy(&source, &dest_path).map_err(|e| e.to_string())?;
    Ok(dest_path
        .to_str()
        .map(|s| s.to_string())
        .ok_or("Failed to build destination image path")?)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            get_all_data,
            create_folder,
            update_folder,
            delete_folder,
            create_note,
            update_note,
            delete_note,
            save_note_image
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
