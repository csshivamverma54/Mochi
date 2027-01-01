#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod resident;
mod actions;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| resident::restore(app)))
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .setup(resident::install)
        .manage(actions::Workspace::default())
        .invoke_handler(tauri::generate_handler![resident::startup, resident::remind, memories, actions::choose_folder, actions::desktop_action])
        .run(tauri::generate_context!())
        .expect("Mochi desktop failed to start");
}

use tauri::Manager;

#[tauri::command]
fn memories(app: tauri::AppHandle, operation: String, items: Vec<String>) -> Result<Vec<String>, String> {
    if items.len() > 64 || items.iter().any(|s| s.trim().is_empty() || s.encode_utf16().count() > 160) {
        return Err("Invalid memory".into());
    }
    let dir = app.path().app_data_dir().map_err(|_| "App folder unavailable")?;
    std::fs::create_dir_all(&dir).map_err(|_| "Storage unavailable")?;
    let mut db = rusqlite::Connection::open(dir.join("memory.sqlite3")).map_err(|_| "Open failed")?;
    update(&mut db, &operation, items).map_err(|_| "Memory transaction failed".into())
}

fn update(db: &mut rusqlite::Connection, op: &str, items: Vec<String>) -> rusqlite::Result<Vec<String>> {
    let tx = db.transaction()?;
    tx.execute_batch("CREATE TABLE IF NOT EXISTS facts(body TEXT UNIQUE NOT NULL);
                      CREATE TABLE IF NOT EXISTS migrations(id INTEGER PRIMARY KEY);")?;
    let migrate = op == "load" && tx.execute("INSERT OR IGNORE INTO migrations VALUES(1)", [])? == 1;
    if migrate || op == "add" {
        for item in items {
            tx.execute("INSERT OR IGNORE INTO facts VALUES(?1)", [item])?;
        }
    } else if op == "delete" {
        for item in items {
            tx.execute("DELETE FROM facts WHERE body=?1", [item])?;
        }
    }
    let rows = tx.prepare("SELECT body FROM facts ORDER BY rowid")?
        .query_map([], |r| r.get::<_,String>(0))?.collect::<rusqlite::Result<Vec<_>>>()?;
    if rows.len() > 64 { return Err(rusqlite::Error::InvalidQuery); }
    tx.commit()?;
    Ok(rows)
}

#[test]
fn migration_does_not_restore_deleted_items() {
    let mut db = rusqlite::Connection::open_in_memory().unwrap();
    let old = vec!["I like SQL".to_string()];
    assert_eq!(update(&mut db, "load", old.clone()).unwrap(), old);
    update(&mut db, "delete", old.clone()).unwrap();
    assert!(update(&mut db, "load", old).unwrap().is_empty());
}
