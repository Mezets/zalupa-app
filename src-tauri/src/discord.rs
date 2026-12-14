#[cfg(windows)]
mod ipc {
    use serde_json::{json, Value};
    use std::fs::{File, OpenOptions};
    use std::io::{self, Read, Write};
    use std::os::windows::io::{AsRawHandle, RawHandle};
    use std::sync::Mutex;

    const CLIENT_ID: &str = "1571071656795840522";
    static PIPE: Mutex<Option<File>> = Mutex::new(None);

    fn send(pipe: &mut File, opcode: u32, value: Value) -> io::Result<()> {
        let payload = serde_json::to_vec(&value)?;
        let mut frame = Vec::with_capacity(8 + payload.len());
        frame.extend_from_slice(&opcode.to_le_bytes());
        frame.extend_from_slice(&(payload.len() as u32).to_le_bytes());
        frame.extend_from_slice(&payload);
        pipe.write_all(&frame)
    }

    fn connect() -> io::Result<File> {
        for index in 0..10 {
            let path = format!(r"\\.\pipe\discord-ipc-{index}");
            if let Ok(mut pipe) = OpenOptions::new().read(true).write(true).open(path) {
                send(&mut pipe, 0, json!({"v": 1, "client_id": CLIENT_ID}))?;
                return Ok(pipe);
            }
        }
        Err(io::Error::new(
            io::ErrorKind::NotFound,
            "Discord is not running",
        ))
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn PeekNamedPipe(
            handle: RawHandle,
            buffer: *mut u8,
            size: u32,
            read: *mut u32,
            available: *mut u32,
            remaining: *mut u32,
        ) -> i32;
    }

    fn drain(pipe: &mut File) -> io::Result<()> {
        let mut available = 0;
        let null = std::ptr::null_mut();
        // Only read bytes that Discord has already sent.
        if unsafe {
            PeekNamedPipe(
                pipe.as_raw_handle(),
                null,
                0,
                null.cast(),
                &mut available,
                null.cast(),
            )
        } == 0
        {
            return Err(io::Error::last_os_error());
        }
        let mut buffer = [0; 4096];
        while available > 0 {
            let bytes = available.min(buffer.len() as u32);
            pipe.read_exact(&mut buffer[..bytes as usize])?;
            available -= bytes;
        }
        Ok(())
    }

    pub fn update(activity: Option<Value>, nonce: &str) -> io::Result<()> {
        let mut connection = PIPE
            .lock()
            .map_err(|_| io::Error::other("Discord IPC unavailable"))?;
        if activity.is_none() && connection.is_none() {
            return Ok(());
        }
        if connection.is_none() {
            *connection = Some(connect()?);
        }
        let pipe = connection.as_mut().unwrap();
        let result = drain(pipe).and_then(|_| {
            send(
                pipe,
                1,
                json!({
                    "cmd": "SET_ACTIVITY",
                    "args": {"pid": std::process::id(), "activity": activity},
                    "nonce": nonce,
                }),
            )
        });
        if result.is_err() {
            *connection = None;
        }
        result
    }
}

#[tauri::command]
pub async fn discord_presence(
    activity: Option<serde_json::Value>,
    nonce: String,
) -> Result<(), String> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || ipc::update(activity, &nonce))
            .await
            .map_err(|error| error.to_string())?
            .map_err(|error| error.to_string())
    }
    #[cfg(not(windows))]
    {
        let _ = (activity, nonce);
        Err("Discord presence is available on Windows".into())
    }
}
