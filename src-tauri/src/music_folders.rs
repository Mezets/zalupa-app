use crate::track_duplicates::FileIndex;
use serde::Serialize;
use std::{collections::HashSet, fs, path::{Path, PathBuf}};

pub fn is_audio(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| {
            ["mp3", "flac", "wav", "ogg", "m4a", "aac", "opus"]
                .iter()
                .any(|supported| ext.eq_ignore_ascii_case(supported))
        })
}

fn path_key(path: &Path) -> String {
    let path = path.to_string_lossy();
    if cfg!(windows) { path.replace('/', "\\").to_lowercase() } else { path.into_owned() }
}

fn directory_link(metadata: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // Avoid following junctions or other reparse points out of a source folder.
        metadata.file_attributes() & 0x400 != 0
    }
    #[cfg(not(windows))]
    {
        metadata.file_type().is_symlink()
    }
}

#[derive(Default, Serialize)]
pub struct FolderScan {
    files: Vec<String>,
    unavailable: Vec<String>,
    skipped: usize,
}

fn scan(folders: Vec<String>, known_paths: Vec<String>) -> FolderScan {
    let mut result = FolderScan::default();
    let mut seen_files = HashSet::new();
    let mut seen_folders = HashSet::new();
    let mut known = FileIndex::new();
    for path in known_paths {
        let path = PathBuf::from(path);
        seen_files.insert(path_key(&path));
        known.add(path);
    }
    for folder in folders {
        let root = PathBuf::from(&folder);
        if !root.is_absolute() || !root.is_dir() {
            result.unavailable.push(folder);
            continue;
        }
        let mut files = Vec::new();
        let mut pending = vec![root];
        while let Some(dir) = pending.pop() {
            if !seen_folders.insert(path_key(&dir)) { continue; }
            let entries = match fs::read_dir(&dir) {
                Ok(entries) => entries,
                Err(_) => {
                    if dir == Path::new(&folder) { result.unavailable.push(folder.clone()); }
                    else { result.skipped += 1; }
                    continue;
                }
            };
            for entry in entries {
                let Ok(entry) = entry else { result.skipped += 1; continue; };
                let path = entry.path();
                let Ok(kind) = entry.file_type() else { result.skipped += 1; continue; };
                if kind.is_dir() {
                    match fs::symlink_metadata(&path) {
                        Ok(meta) if !directory_link(&meta) => pending.push(path),
                        Ok(_) => {}
                        Err(_) => result.skipped += 1,
                    }
                } else if kind.is_file() && is_audio(&path) && seen_files.insert(path_key(&path)) {
                    files.push(path);
                }
            }
        }
        files.sort();
        for path in files {
            if known.find(&path).is_none() {
                result.files.push(path.to_string_lossy().into_owned());
                known.add(path);
            }
        }
    }
    result
}

#[tauri::command]
pub async fn scan_music_folders(folders: Vec<String>, known_paths: Vec<String>) -> Result<FolderScan, String> {
    tauri::async_runtime::spawn_blocking(move || scan(folders, known_paths))
        .await.map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scans_multiple_folders_recursively_without_copying_or_readding_files() {
        let dir = tempfile::tempdir().unwrap();
        let a = dir.path().join("first");
        let b = dir.path().join("second");
        let sub = a.join("sub");
        fs::create_dir_all(&sub).unwrap();
        fs::create_dir_all(&b).unwrap();
        let kept = a.join("known.mp3");
        let song = sub.join("song.FLAC");
        let other = b.join("other.opus");
        fs::write(&kept, b"known").unwrap();
        fs::write(&song, b"track one").unwrap();
        fs::write(&other, b"track two").unwrap();
        fs::write(b.join("copy.mp3"), b"known").unwrap();
        fs::write(a.join("notes.txt"), b"not music").unwrap();
        let missing = dir.path().join("offline");
        let string = |p: &Path| p.to_string_lossy().into_owned();
        let result = scan(
            [&a, &b, &sub, &missing].map(|p| string(p)).to_vec(),
            vec![string(&kept)],
        );
        assert_eq!(result.files, vec![string(&song), string(&other)]);
        assert_eq!(result.unavailable, vec![string(&missing)]);
        assert_eq!(fs::read(&song).unwrap(), b"track one");
        assert_eq!(fs::read_dir(&b).unwrap().count(), 2);
    }
}
