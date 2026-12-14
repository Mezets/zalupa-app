//! Match actual files, not names/tags. Never delete or rewrite audio here.
use std::{collections::HashMap, fs::{self, File}, io::{self, Read}, path::{Path, PathBuf}};

fn file_size(path: &Path) -> Option<u64> {
    let m = fs::metadata(path).ok()?;
    (m.is_file() && m.len() > 0).then_some(m.len())
}

fn same_bytes(a: &Path, b: &Path, size: u64) -> io::Result<bool> {
    let (mut a, mut b) = (File::open(a)?, File::open(b)?);
    let (mut x, mut y) = ([0u8; 32768], [0u8; 32768]);
    let mut remaining = size;
    while remaining > 0 {
        let n = remaining.min(x.len() as u64) as usize;
        a.read_exact(&mut x[..n])?;
        b.read_exact(&mut y[..n])?;
        if x[..n] != y[..n] { return Ok(false); }
        remaining -= n as u64;
    }
    Ok(a.read(&mut x[..1])? == 0 && b.read(&mut y[..1])? == 0)
}

pub struct FileIndex(HashMap<u64, Vec<PathBuf>>);
impl FileIndex {
    pub fn new() -> Self { Self(HashMap::new()) }
    pub fn add(&mut self, path: PathBuf) {
        if let Some(size) = file_size(&path) {
            self.0.entry(size).or_default().push(path);
        }
    }
    pub fn find(&self, path: &Path) -> Option<&PathBuf> {
        let size = file_size(path)?;
        self.0.get(&size)?.iter().find(|old| {
            old.as_path() == path || same_bytes(old, path, size).unwrap_or(false)
        })
    }
}

fn duplicate_indices(paths: Vec<String>) -> Vec<usize> {
    let mut index = FileIndex::new();
    let mut first: HashMap<PathBuf, usize> = HashMap::new();
    paths.into_iter().enumerate().map(|(i, path)| {
        let path = PathBuf::from(path);
        if let Some(old) = index.find(&path) {
            return first[old];
        }
        first.insert(path.clone(), i);
        index.add(path);
        i
    }).collect()
}

#[tauri::command]
pub async fn scan_duplicate_tracks(paths: Vec<String>) -> Result<Vec<usize>, String> {
    tauri::async_runtime::spawn_blocking(move || duplicate_indices(paths))
        .await.map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn matches_bytes_but_not_other_versions_or_missing_files() {
        let dir = tempfile::tempdir().unwrap();
        let files = ["song.mp3", "song_1.mp3", "other.mp3", "missing.mp3"].map(|n| dir.path().join(n));
        fs::write(&files[0], b"1234").unwrap();
        fs::write(&files[1], b"1234").unwrap();
        fs::write(&files[2], b"1235").unwrap();
        let paths = [0, 1, 2, 3, 3].map(|i| files[i].to_string_lossy().into_owned()).to_vec();
        assert_eq!(duplicate_indices(paths), vec![0, 0, 2, 3, 4]);
        let mut ix = FileIndex::new();
        ix.add(files[0].clone());
        assert_eq!(ix.find(&files[1]), Some(&files[0]));
        assert_eq!(ix.find(&files[2]), None);
    }
}

// A persistent identity survives a file move. A timestamp/size cache avoids
// reading the entire library again on every startup; missing files retain their
// previous identity in the saved library, not in this transient result.
#[derive(Clone, serde::Deserialize, serde::Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct FileIdentity {
    size: u64,
    stamp: String,
    sha256: String,
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InspectRequest {
    path: String,
    identity: Option<FileIdentity>,
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InspectResult {
    path: String,
    status: &'static str,
    identity: Option<FileIdentity>,
}

fn file_stamp(meta: &fs::Metadata) -> String {
    meta.modified().ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|t| t.as_nanos().to_string()).unwrap_or_default()
}

fn inspect_file(request: InspectRequest) -> InspectResult {
    use sha2::{Digest, Sha256};
    let mut result = InspectResult { path: request.path, status: "unknown", identity: None };
    let path = Path::new(&result.path);
    if !path.is_absolute() { return result; }
    let meta = match fs::metadata(path) {
        Ok(m) => m,
        Err(e) if e.kind() == io::ErrorKind::NotFound => {
            result.status = "missing";
            return result;
        }
        Err(_) => return result,
    };
    if !meta.is_file() || meta.len() == 0 { return result; }
    let size = meta.len();
    let stamp = file_stamp(&meta);
    let Ok(mut file) = File::open(path) else { return result; };
    if let Some(old) = request.identity {
        if !stamp.is_empty() && old.size == size && old.stamp == stamp &&
            old.sha256.len() == 64 && old.sha256.bytes().all(|c| c.is_ascii_hexdigit()) {
            result.status = "available";
            result.identity = Some(old);
            return result;
        }
    }
    let mut hash = Sha256::new();
    let mut buf = [0u8; 65536];
    let mut read = 0u64;
    loop {
        let n = match file.read(&mut buf) { Ok(n) => n, Err(_) => return result };
        if n == 0 { break; }
        hash.update(&buf[..n]);
        read += n as u64;
    }
    let Ok(after) = fs::metadata(path) else { return result; };
    if read != size || after.len() != size || file_stamp(&after) != stamp { return result; }
    result.status = "available";
    result.identity = Some(FileIdentity { size, stamp, sha256: format!("{:x}", hash.finalize()) });
    result
}

#[tauri::command]
pub async fn inspect_track_files(requests: Vec<InspectRequest>) -> Result<Vec<InspectResult>, String> {
    tauri::async_runtime::spawn_blocking(move || requests.into_iter().map(inspect_file).collect())
        .await.map_err(|e| e.to_string())
}

#[cfg(test)]
mod identity_tests {
    use super::*;
    #[test]
    fn identity_survives_rename_and_distinguishes_different_contents() {
        let dir = tempfile::tempdir().unwrap();
        let old = dir.path().join("old.mp3");
        let new = dir.path().join("new.mp3");
        let other = dir.path().join("other.mp3");
        fs::write(&old, b"music").unwrap();
        fs::write(&other, b"other").unwrap();
        let req = |p: &Path| InspectRequest { path: p.to_string_lossy().into_owned(), identity: None };
        let first = inspect_file(req(&old));
        assert_eq!(first.status, "available");
        fs::rename(&old, &new).unwrap();
        assert_eq!(inspect_file(req(&old)).status, "missing");
        let moved = inspect_file(req(&new)).identity.unwrap();
        assert_eq!(first.identity.unwrap().sha256, moved.sha256);
        assert_ne!(inspect_file(req(&other)).identity.unwrap().sha256, moved.sha256);
    }
}
