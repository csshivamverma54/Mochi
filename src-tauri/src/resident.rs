use tauri::{Manager, menu::{Menu,MenuItem}, tray::TrayIconBuilder};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_notification::NotificationExt;

pub fn restore(app:&tauri::AppHandle) {
    if let Some(w)=app.get_webview_window("main"){
        let _=w.show();
        let _=w.unminimize();
        let _=w.set_focus();
    }
}

pub fn install(app:&mut tauri::App)->Result<(),Box<dyn std::error::Error>>{
    let show=MenuItem::with_id(app,"restore","Show Mochi",true,None::<&str>)?;
    let hide=MenuItem::with_id(app,"hide","Hide to tray",true,None::<&str>)?;
    let quit=MenuItem::with_id(app,"quit","Quit Mochi",true,None::<&str>)?;
    let menu=Menu::with_items(app,&[&show,&hide,&quit])?;
    TrayIconBuilder::new().tooltip("Mochi").menu(&menu)
        .icon(app.default_window_icon().ok_or("Missing icon")?.clone())
        .on_menu_event(|app,event|match event.id.as_ref(){
            "restore"=>restore(app),
            "hide"=>if let Some(w)=app.get_webview_window("main"){let _=w.hide();},
            "quit"=>app.exit(0),
            _=>{}
        }).build(app)?;
    Ok(())
}

#[tauri::command]
pub fn startup(app:tauri::AppHandle, enabled:Option<bool>)->Result<bool,String>{
    let manager=app.autolaunch();
    if let Some(on)=enabled {
        let result=if on {manager.enable()} else {manager.disable()};
        result.map_err(|e|e.to_string())?;
    }
    manager.is_enabled().map_err(|e|e.to_string())
}

#[tauri::command]
pub fn remind(app:tauri::AppHandle)->Result<(),String>{
    app.notification().builder().title("Mochi").body("A reminder is due. Open Mochi to review your tasks.")
        .show().map_err(|e|e.to_string())
}
