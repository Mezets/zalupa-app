// DPAPI binds the encrypted session to the current Windows user. No plaintext fallback.
#[cfg(target_os = "windows")]
mod windows {
    use std::{ffi::c_void, ptr, slice};
    #[repr(C)]
    struct Blob { size: u32, data: *mut u8 }
    #[link(name="crypt32")]
    extern "system" {
        fn CryptProtectData(input:*const Blob, description:*const u16, entropy:*const Blob, reserved:*mut c_void, prompt:*mut c_void, flags:u32, output:*mut Blob)->i32;
        fn CryptUnprotectData(input:*const Blob, description:*mut *mut u16, entropy:*const Blob, reserved:*mut c_void, prompt:*mut c_void, flags:u32, output:*mut Blob)->i32;
    }
    #[link(name="kernel32")]
    extern "system" { fn LocalFree(handle:*mut c_void)->*mut c_void; }
    pub fn transform(input:&[u8], encrypt:bool)->Result<Vec<u8>,String> {
        if input.len()>65536 { return Err("Session too large".into()); }
        let source=Blob{size:input.len() as u32,data:input.as_ptr() as *mut u8};
        let mut output=Blob{size:0,data:ptr::null_mut()};
        unsafe {
            let ok=if encrypt { CryptProtectData(&source,ptr::null(),ptr::null(),ptr::null_mut(),ptr::null_mut(),1,&mut output) }
            else { CryptUnprotectData(&source,ptr::null_mut(),ptr::null(),ptr::null_mut(),ptr::null_mut(),1,&mut output) };
            if ok==0 || output.data.is_null() { return Err("DPAPI unavailable".into()); }
            let result=slice::from_raw_parts(output.data,output.size as usize).to_vec();
            // Clear native output before freeing it.
            for i in 0..output.size as usize { ptr::write_volatile(output.data.add(i),0); }
            LocalFree(output.data.cast());
            Ok(result)
        }
    }
}
#[cfg(target_os = "windows")]
fn path(app:&tauri::AppHandle)->Result<std::path::PathBuf,String>{
    use tauri::Manager;
    let dir=app.path().app_data_dir().map_err(|e|e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e|e.to_string())?;
    Ok(dir.join("social-session.dpapi"))
}
#[tauri::command]
pub fn secure_session_read(app:tauri::AppHandle)->Result<Option<String>,String>{
    #[cfg(target_os="windows")]
    {
        let path=path(&app)?;
        let data=match std::fs::read(path) { Ok(v)=>v, Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(None), Err(e)=>return Err(e.to_string()) };
        let plain=windows::transform(&data,false)?;
        return String::from_utf8(plain).map(Some).map_err(|_|"Invalid session".into());
    }
    #[cfg(not(target_os="windows"))] { let _=app; Ok(None) }
}
#[tauri::command]
pub fn secure_session_write(app:tauri::AppHandle,value:Option<String>)->Result<(),String>{
    #[cfg(target_os="windows")]
    {
        let path=path(&app)?;
        if let Some(value)=value {
            let bytes=windows::transform(value.as_bytes(),true)?;
            let mut file=tempfile::NamedTempFile::new_in(path.parent().ok_or("Invalid path")?).map_err(|e|e.to_string())?;
            use std::io::Write;
            file.write_all(&bytes).map_err(|e|e.to_string())?;
            file.persist(path).map_err(|e|e.to_string())?;
            return Ok(());
        }
        return match std::fs::remove_file(path) {Ok(())=>Ok(()),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(()),Err(e)=>Err(e.to_string())};
    }
    #[cfg(not(target_os="windows"))] { let _=(app,value); Ok(()) }
}

// Separate native-only credential store for Google authorization. No bridge command.
pub(crate) fn youtube_session_read(app:&tauri::AppHandle)->Result<Option<String>,String>{
 #[cfg(target_os="windows")] { let p=path(app)?.with_file_name("youtube-session.dpapi");let bytes=match std::fs::read(p){Ok(b)=>b,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(None),Err(_)=>return Err("Не удалось прочитать сохранённый вход".into())};return String::from_utf8(windows::transform(&bytes,false)?).map(Some).map_err(|_|"Некорректный сохранённый вход".into()); }
 #[cfg(not(target_os="windows"))] {let _=app;Ok(None)}
}
pub(crate) fn youtube_session_write(app:&tauri::AppHandle,value:Option<&str>)->Result<(),String>{
 #[cfg(target_os="windows")] {let p=path(app)?.with_file_name("youtube-session.dpapi");if let Some(value)=value{use std::io::Write;let bytes=windows::transform(value.as_bytes(),true)?;let mut f=tempfile::NamedTempFile::new_in(p.parent().ok_or("Invalid path")?).map_err(|_|"Не удалось сохранить вход")?;f.write_all(&bytes).map_err(|_|"Не удалось сохранить вход")?;f.persist(p).map_err(|_|"Не удалось сохранить вход")?;return Ok(());}return match std::fs::remove_file(p){Ok(())=>Ok(()),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(()),Err(_)=>Err("Не удалось удалить сохранённый вход".into())};}
 #[cfg(not(target_os="windows"))] {let _=(app,value);Err("Защищённое хранилище недоступно".into())}
}

// OAuth client configuration is not an account session. Keep it across logout and upgrades.
// This native-only file is compatible with scripts/oauth-config.ps1 (DPAPI CurrentUser).
pub(crate) fn youtube_client_read(app:&tauri::AppHandle)->Result<Option<String>,String>{
 #[cfg(target_os="windows")] { let p=path(app)?.with_file_name("youtube-oauth-client.dpapi");let bytes=match std::fs::read(p){Ok(b)=>b,Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(None),Err(_)=>return Err("Не удалось прочитать конфигурацию Google".into())};return String::from_utf8(windows::transform(&bytes,false)?).map(Some).map_err(|_|"Некорректная конфигурация Google".into()); }
 #[cfg(not(target_os="windows"))] {let _=app;Ok(None)}
}
pub(crate) fn youtube_client_write(app:&tauri::AppHandle,value:&str)->Result<(),String>{
 #[cfg(target_os="windows")] {let p=path(app)?.with_file_name("youtube-oauth-client.dpapi");use std::io::Write;let bytes=windows::transform(value.as_bytes(),true)?;let mut f=tempfile::NamedTempFile::new_in(p.parent().ok_or("Invalid path")?).map_err(|_|"Не удалось сохранить конфигурацию Google")?;f.write_all(&bytes).map_err(|_|"Не удалось сохранить конфигурацию Google")?;f.persist(p).map_err(|_|"Не удалось сохранить конфигурацию Google")?;Ok(())}
 #[cfg(not(target_os="windows"))] {let _=(app,value);Ok(())}
}
