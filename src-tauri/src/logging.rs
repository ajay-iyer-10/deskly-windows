// The release build has no console, so errors are also written to deskly.log in
// the app config folder. Rust and every window (through `log_error`) use this.
// Nothing is sent anywhere.

use std::collections::HashMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{SystemTime, UNIX_EPOCH};

const FILE: &str = "deskly.log";
const MAX_BYTES: u64 = 256 * 1024; // then the file becomes deskly.log.old
const MAX_CHARS: usize = 2000;
const REPEAT_SECS: u64 = 3600; // a polling error would otherwise fill the file
const MAX_REMEMBERED: usize = 200;

struct Log {
    path: PathBuf,
    written: HashMap<String, u64>, // message -> when it was last written
}

static LOG: OnceLock<Mutex<Log>> = OnceLock::new();

impl Log {
    fn new(dir: &Path) -> Log {
        let _ = fs::create_dir_all(dir);
        Log { path: dir.join(FILE), written: HashMap::new() }
    }

    fn write(&mut self, level: &str, message: &str, now: u64) {
        let line = clean(message);
        let key = format!("{level} {line}");
        if self.written.get(&key).is_some_and(|&at| now.saturating_sub(at) < REPEAT_SECS) {
            return;
        }
        if self.written.len() >= MAX_REMEMBERED {
            self.written.clear();
        }
        self.written.insert(key, now);

        if fs::metadata(&self.path).is_ok_and(|m| m.len() >= MAX_BYTES) {
            let _ = fs::rename(&self.path, self.path.with_extension("log.old"));
        }
        // a log that can't be written must never take the app down
        if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(&self.path) {
            let _ = writeln!(file, "{} {level} {line}", timestamp(now));
        }
    }
}

// One entry per line, and no entry large enough to push the others out.
fn clean(message: &str) -> String {
    message.trim().replace("\r\n", " | ").replace(['\n', '\r'], " | ").chars().take(MAX_CHARS).collect()
}

// "2026-12-13 09:05:07Z" (UTC) from seconds since 1970.
fn timestamp(secs: u64) -> String {
    let (days, time) = (secs / 86_400, secs % 86_400);
    // days to calendar date, counting years from March so leap days fall last
    let z = days + 719_468;
    let era = z / 146_097;
    let doe = z % 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + u64::from(month <= 2);
    format!("{year:04}-{month:02}-{day:02} {:02}:{:02}:{:02}Z", time / 3600, time / 60 % 60, time % 60)
}

fn record(level: &str, message: &str) {
    eprintln!("[deskly] {message}"); // visible under `npm run dev`
    let Some(log) = LOG.get() else { return }; // not initialised in tests
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs());
    log.lock().unwrap_or_else(|e| e.into_inner()).write(level, message, now);
}

pub fn error(message: &str) {
    record("ERROR", message);
}

pub fn info(message: &str) {
    record("INFO", message);
}

// Call first thing in main(), so a crash during startup is recorded too. The
// folder is the same one Tauri's app_config_dir() gives.
pub fn init(identifier: &str) {
    let Some(appdata) = std::env::var_os("APPDATA") else { return };
    let _ = LOG.set(Mutex::new(Log::new(&Path::new(&appdata).join(identifier))));

    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |panic| {
        error(&format!("crash: {panic}"));
        default_hook(panic);
    }));
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("deskly-log-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn formats_utc_timestamps() {
        assert_eq!(timestamp(0), "1970-01-01 00:00:00Z");
        assert_eq!(timestamp(951_782_400), "2000-02-29 00:00:00Z");
        assert_eq!(timestamp(1_767_225_599), "2025-12-31 23:59:59Z");
    }

    #[test]
    fn writes_one_line_per_entry_and_skips_repeats() {
        let dir = temp_dir("repeat");
        let mut log = Log::new(&dir);
        log.write("ERROR", "bad\r\nthing\nhappened", 0);
        log.write("ERROR", "bad\r\nthing\nhappened", REPEAT_SECS - 1);
        log.write("ERROR", "bad\r\nthing\nhappened", REPEAT_SECS);
        let text = fs::read_to_string(dir.join(FILE)).unwrap();
        assert_eq!(text.lines().count(), 2);
        assert!(text.starts_with("1970-01-01 00:00:00Z ERROR bad | thing | happened"));
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn long_messages_are_cut_and_a_full_file_is_rotated() {
        let dir = temp_dir("rotate");
        let mut log = Log::new(&dir);
        assert_eq!(clean(&"é".repeat(MAX_CHARS + 10)).chars().count(), MAX_CHARS);
        fs::write(dir.join(FILE), vec![b'x'; MAX_BYTES as usize]).unwrap();
        log.write("ERROR", "after", 0);
        assert_eq!(fs::metadata(dir.join("deskly.log.old")).unwrap().len(), MAX_BYTES);
        assert_eq!(fs::read_to_string(dir.join(FILE)).unwrap().lines().count(), 1);
        let _ = fs::remove_dir_all(dir);
    }
}
