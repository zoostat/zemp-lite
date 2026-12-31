//! The file store the host gives the engine: the engine's own store in memory, with a note
//! of every file a run writes (Zemp Lite 0.2.2, step 2b).
//!
//! A script's `export` and `save` write under the project's folder (Engine and Project
//! Specification, section 2). In the browser the project's folder is the browser's own
//! storage, which only the interface writes; the engine works on a copy in the worker's
//! memory. So that what a run wrote reaches the project, this store passes every call to the
//! engine's and remembers which paths were written since the run began; the run's outcome
//! names them, and the interface reads each and writes it into the project. A file the
//! interface puts in is not a file a run wrote, and is not noted.
//!
//! It also forgets: a file or a folder the reader renamed, moved or deleted in the project
//! (step 8b) must be gone from the engine's copy too, or a script that still names it would
//! run here and nowhere else. Until Zeff 0.11.0 the engine's store removed a folder and no
//! single file, and a file forgotten was kept in a list of those that were gone; from that
//! engine its store removes one file, and this one asks it to (release 0.5, step 3).

use std::collections::BTreeSet;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use zeff_engine::fs::{Copies, FileInfo, FileSystem, MemoryFileSystem};

/// The engine's store in memory, noting what is written through it.
#[derive(Debug)]
pub struct Recording {
    inner: MemoryFileSystem,
    written: Mutex<BTreeSet<PathBuf>>,
    /// The files removed through it since the run began (release 0.5, step 24): the engine
    /// lets go what an earlier run printed when a whole run of the same script replaces it.
    removed: Mutex<BTreeSet<PathBuf>>,
}

impl Recording {
    /// An empty store.
    pub fn new() -> Self {
        Recording {
            inner: MemoryFileSystem::new(),
            written: Mutex::default(),
            removed: Mutex::default(),
        }
    }

    /// The path the store keeps a file under, with `.` and `..` resolved.
    fn kept(&self, path: &Path) -> PathBuf {
        self.inner
            .canonicalize(path)
            .unwrap_or_else(|_| path.to_path_buf())
    }

    /// Forget a file, or a folder with all it holds. Whether there was one to forget.
    pub fn forget(&self, path: &Path) -> bool {
        if self.inner.is_dir(path) {
            return self.inner.remove_dir_all(path).is_ok();
        }
        self.inner.remove_file(path).is_ok()
    }

    /// Put a file in, as the interface does with the files of the project: not noted.
    pub fn add_file(&self, path: impl AsRef<Path>, contents: impl AsRef<[u8]>) {
        self.inner.add_file(path.as_ref(), contents);
    }

    /// Fix the clock `today()` and `now()` read, as microseconds since 1970-01-01 00:00:00:
    /// the store of the examples of Help has the clock of the engine's own examples.
    pub fn set_clock(&self, micros: i64) {
        self.inner.set_clock(micros);
    }

    /// Read the time from `source` whenever it is asked for, in the same count: a clock that
    /// runs, as the device's does. The store of a reader's project has the device's (release
    /// 0.5, step 5); where the source has no answer, the fixed clock is read, if one is set.
    /// The times of the files are never the source's (the engine's own store keeps them so).
    pub fn read_clock_from(&self, source: fn() -> Option<i64>) {
        self.inner.read_clock_from(source);
    }

    /// A run begins: nothing is written yet.
    pub fn begin(&self) {
        if let Ok(mut written) = self.written.lock() {
            written.clear();
        }
        if let Ok(mut removed) = self.removed.lock() {
            removed.clear();
        }
    }

    /// The files removed since the last run began that are still gone, in the order of
    /// their paths.
    pub fn removed(&self) -> Vec<PathBuf> {
        self.removed
            .lock()
            .map(|removed| {
                removed
                    .iter()
                    .filter(|path| !self.is_file(path))
                    .cloned()
                    .collect()
            })
            .unwrap_or_default()
    }

    /// The files written since the last run began that are still there, in the order of
    /// their paths.
    pub fn written(&self) -> Vec<PathBuf> {
        self.written
            .lock()
            .map(|written| {
                written
                    .iter()
                    .filter(|path| self.is_file(path))
                    .cloned()
                    .collect()
            })
            .unwrap_or_default()
    }
}

impl Default for Recording {
    fn default() -> Self {
        Recording::new()
    }
}

impl FileSystem for Recording {
    fn read(&self, path: &Path) -> io::Result<Vec<u8>> {
        self.inner.read(path)
    }

    fn metadata(&self, path: &Path) -> io::Result<FileInfo> {
        self.inner.metadata(path)
    }

    fn read_to_string(&self, path: &Path) -> io::Result<String> {
        self.inner.read_to_string(path)
    }

    fn list(&self, dir: &Path) -> io::Result<Vec<String>> {
        self.inner.list(dir)
    }

    fn is_file(&self, path: &Path) -> bool {
        self.inner.is_file(path)
    }

    fn is_dir(&self, path: &Path) -> bool {
        self.inner.is_dir(path)
    }

    fn canonicalize(&self, path: &Path) -> io::Result<PathBuf> {
        self.inner.canonicalize(path)
    }

    fn create_dir(&self, path: &Path) -> io::Result<()> {
        self.inner.create_dir(path)
    }

    fn write(&self, path: &Path, bytes: &[u8]) -> io::Result<()> {
        self.inner.write(path, bytes)?;
        // Noted by the path the store itself keeps the file under, with `.` and `..` resolved.
        let kept = self.kept(path);
        if let Ok(mut written) = self.written.lock() {
            written.insert(kept);
        }
        Ok(())
    }

    fn remove_dir_all(&self, path: &Path) -> io::Result<()> {
        self.inner.remove_dir_all(path)
    }

    fn remove_file(&self, path: &Path) -> io::Result<()> {
        let kept = self.kept(path);
        self.inner.remove_file(path)?;
        if let Ok(mut removed) = self.removed.lock() {
            removed.insert(kept);
        }
        Ok(())
    }

    fn copies(&self) -> Copies {
        self.inner.copies()
    }

    fn now(&self) -> Option<i64> {
        self.inner.now()
    }
}
