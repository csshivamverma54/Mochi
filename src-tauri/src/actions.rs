use std::{fs,io::{Read,Write},path::{Path,PathBuf},sync::Mutex};

#[derive(Default)]
pub struct Workspace(Mutex<Option<PathBuf>>);
type ResultText = Result<String,String>;

#[tauri::command]
pub async fn choose_folder(state: tauri::State<'_,Workspace>, revoke: bool) -> ResultText {
    *state.0.lock().map_err(|_| "Busy")? = None;
    if revoke { return Ok(String::new()); }
    let folder = rfd::AsyncFileDialog::new().set_title("Allow Mochi to work in this folder until disconnected").pick_folder().await.ok_or("Cancelled")?;
    let root = folder.path().canonicalize().map_err(|_| "Folder unavailable")?;
    if root.parent().is_none() || !root.is_dir() { return Err("Choose a project subfolder".into()); }
    let name = root.display().to_string();
    *state.0.lock().map_err(|_| "Busy")? = Some(root);
    Ok(name)
}

fn valid(part:&str)->bool {
    let stem=part.split('.').next().unwrap_or("").trim().to_ascii_uppercase();
    !stem.is_empty() && part.len()<=100 && part.trim()==part && !part.ends_with('.')
        && part.bytes().all(|b| b.is_ascii_alphanumeric() || b" ._-".contains(&b))
        && !matches!(stem.as_str(),"CON"|"NUL"|"PRN"|"AUX")
        && !(stem.len()==4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && stem.as_bytes()[3].is_ascii_digit())
}

fn plain(path:&Path,dir:bool)->bool {
    let Ok(m)=fs::symlink_metadata(path) else {return false};
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if m.file_attributes() & 0x400 != 0 {return false}
    }
    !m.is_symlink() && if dir {m.is_dir()} else {m.is_file()}
}

fn resolve(root:&Path,name:&str,dir:bool)->Result<PathBuf,String>{
    if !plain(root,true) || root.canonicalize().ok().as_deref()!=Some(root) {return Err("Reconnect folder".into())}
    if dir && name.is_empty(){return Ok(root.to_owned())}
    let mut path=root.to_owned();
    let parts:Vec<_>=name.split('/').collect();
    if parts.len()>6 || !parts.iter().all(|s|valid(s)){return Err("Use simple relative names separated by /".into())}
    for (i,part) in parts.iter().enumerate(){
        path.push(part);
        if i+1<parts.len() && !plain(&path,true){return Err("Invalid parent folder".into())}
    }
    if !dir && !matches!(path.extension().and_then(|x|x.to_str()),Some("txt"|"md"|"csv"|"log")){
        return Err("Use .txt, .md, .csv or .log".into())
    }
    Ok(path)
}

fn read_doc(path:&Path)->ResultText{
    if !plain(path,false){return Err("Choose an existing regular document".into())}
    let mut text=String::new();
    fs::File::open(path).and_then(|f|f.take(65537).read_to_string(&mut text)).map_err(|_|"Cannot read UTF-8 document")?;
    if text.len()>65536 || text.contains('\0'){return Err("Only UTF-8 text up to 64 KiB".into())}
    Ok(text)
}

fn files(root:&Path,op:&str,name:&str,body:&str,original:&str)->ResultText{
    let path=resolve(root,name,matches!(op,"list"|"folder"))?;
    match op {
        "list" if plain(&path,true)=>{
            let mut names:Vec<_>=fs::read_dir(path).map_err(|_|"Cannot list folder")?.flatten()
                .filter_map(|entry|{
                    let n=entry.file_name().into_string().ok()?;
                    if !valid(&n){return None}
                    if plain(&entry.path(),true){Some(format!("{n}/"))}
                    else if plain(&entry.path(),false){Some(n)}else{None}
                }).take(200).collect();
            names.sort();
            Ok(names.join("\n"))
        }
        "read"=>read_doc(&path),
        "folder" if !name.is_empty()=>fs::create_dir(path).map(|_|"Created folder".into()).map_err(|_|"Cannot create folder".into()),
        "create"|"edit" if body.len()<=65536 && !body.contains('\0')=>{
            let parent=path.parent().ok_or("Invalid path")?;
            let mut temp=tempfile::NamedTempFile::new_in(parent).map_err(|_|"Cannot create temporary file")?;
            temp.write_all(body.as_bytes()).and_then(|_|temp.as_file().sync_all()).map_err(|_|"Write failed")?;
            if op=="create"{
                temp.persist_noclobber(&path).map_err(|_|"Cannot create. Check permissions or choose a new name")?;
                Ok("Created document".into())
            }else{
                if read_doc(&path)?!=original {return Err("Document changed. Reload before editing.".into())}
                let mut backup=tempfile::Builder::new().prefix("mochi-backup-").suffix(".txt").tempfile_in(parent).map_err(|_|"Backup failed")?;
                backup.write_all(original.as_bytes()).and_then(|_|backup.as_file().sync_all()).map_err(|_|"Backup failed")?;
                let (_,saved)=backup.keep().map_err(|_|"Backup failed")?;
                if read_doc(&path)?!=original {return Err("Document changed. Reload.".into())}
                temp.persist(path).map_err(|_|"Replacement failed")?;
                Ok(format!("Saved. Original backed up at {}",saved.display()))
            }
        }
        _=>Err("Invalid file operation or size".into())
    }
}

#[tauri::command]
pub async fn desktop_action(state:tauri::State<'_,Workspace>, op:String, target:String, body:String, original:String)->ResultText{
    match op.as_str(){
        "app"=>{
            #[cfg(windows)]
            {
                let exe=match target.as_str(){"Calculator"=>"calc.exe","Notepad"=>"notepad.exe",_=>return Err("App denied".into())};
                let path=PathBuf::from(std::env::var_os("SystemRoot").ok_or("Windows folder missing")?).join("System32").join(exe);
                std::process::Command::new(path).spawn().map_err(|_|"Could not launch")?;
                Ok("Launch requested".into())
            }
            #[cfg(not(windows))]
            Err("Windows only".into())
        }
        "web"=>{
            let u=url::Url::parse(&target).map_err(|_|"Invalid address")?;
            if u.scheme()!="https" || u.host_str().is_none() || !u.username().is_empty() || u.password().is_some(){return Err("HTTPS only, without credentials".into())}
            webbrowser::open(u.as_str()).map_err(|_|"Browser unavailable")?;
            Ok("Requested browser".into())
        }
        _=>{
            let guard=state.0.lock().map_err(|_|"Busy")?;
            files(guard.as_deref().ok_or("Connect a project folder first")?,&op,&target,&body,&original)
        }
    }
}

#[test]
fn document_safety(){
    let tmp=tempfile::tempdir().unwrap();
    let root=tmp.path().canonicalize().unwrap();
    let run=|op,name,body,old|files(&root,op,name,body,old);
    for bad in ["../bad.txt","C:/a.txt","CON.txt","x.exe","a:b.txt","/a.txt",".env"]{assert!(run("create",bad,"","").is_err());}
    run("folder","docs","","").unwrap();
    let n="docs/plan.md";
    run("create",n,"v1","").unwrap();
    assert!(run("create",n,"v2","").is_err());
    assert!(run("edit",n,"v2","stale").is_err());
    run("edit",n,"v2","v1").unwrap();
    assert_eq!(run("read",n,"","").unwrap(),"v2");
    assert!(run("list","docs","","").unwrap().contains("mochi-backup-"));
}
