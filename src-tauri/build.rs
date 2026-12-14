fn main() {
    println!("cargo:rerun-if-env-changed=ZM_YOUTUBE_DESKTOP_CLIENT_ID");
    println!("cargo:rerun-if-env-changed=ZM_YOUTUBE_DESKTOP_CLIENT_SECRET");
    tauri_build::build()
}
