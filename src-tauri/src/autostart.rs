// "Start with Windows": a value under the current user's Run key, which Windows
// executes at sign-in. No admin rights and no extra dependency needed.
//
// Task Manager (and Settings > Startup) switch an entry off without removing it,
// by flagging it under StartupApproved, so both places are read.

use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{ERROR_FILE_NOT_FOUND, ERROR_SUCCESS, WIN32_ERROR};
use windows::Win32::System::Registry::{
    RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_ROUTINE_FLAGS, REG_SZ,
    RRF_RT_REG_BINARY, RRF_RT_REG_SZ,
};

/// Passed by the startup entry, so a launch at sign-in stays in the tray.
pub const FLAG: &str = "--autostart";

const RUN_KEY: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
const APPROVED_KEY: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run");
const VALUE: PCWSTR = w!("Deskly");

fn command_line(exe: &str) -> String {
    format!("\"{exe}\" {FLAG}")
}

// StartupApproved data: the first byte is even when enabled, odd when disabled.
fn switched_off(approved: &[u8]) -> bool {
    approved.first().is_some_and(|b| b & 1 == 1)
}

fn this_command() -> Result<String, String> {
    let exe = std::env::current_exe().map_err(|e| format!("can't find the Deskly program: {e}"))?;
    Ok(command_line(&exe.to_string_lossy()))
}

fn check(result: WIN32_ERROR) -> Result<(), String> {
    result.ok().map_err(|e| format!("couldn't change the startup setting: {e}"))
}

// None when the value is missing or of another type.
fn read(key: PCWSTR, kind: REG_ROUTINE_FLAGS) -> Option<Vec<u8>> {
    let mut buf = vec![0u8; 2048];
    let mut len = buf.len() as u32;
    // SAFETY: reads one value into a buffer whose size is passed along
    let result = unsafe {
        RegGetValueW(HKEY_CURRENT_USER, key, VALUE, kind, None, Some(buf.as_mut_ptr().cast()), Some(&mut len))
    };
    (result == ERROR_SUCCESS).then(|| {
        buf.truncate(len as usize);
        buf
    })
}

fn delete(key: PCWSTR) -> Result<(), String> {
    // SAFETY: removes only Deskly's own value
    let result = unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, key, VALUE) };
    if result == ERROR_FILE_NOT_FOUND {
        return Ok(());
    }
    check(result)
}

fn registered_command() -> Option<String> {
    let bytes = read(RUN_KEY, RRF_RT_REG_SZ)?;
    let wide: Vec<u16> = bytes.chunks_exact(2).map(|c| u16::from_le_bytes([c[0], c[1]])).collect();
    Some(String::from_utf16_lossy(&wide).trim_end_matches('\0').to_string())
}

fn write_command(command: &str) -> Result<(), String> {
    let wide: Vec<u16> = command.encode_utf16().chain(Some(0)).collect();
    let bytes = (wide.len() * 2) as u32;
    // SAFETY: writes a NUL-terminated string with its exact byte length
    check(unsafe {
        RegSetKeyValueW(HKEY_CURRENT_USER, RUN_KEY, VALUE, REG_SZ.0, Some(wide.as_ptr().cast()), bytes)
    })
}

pub fn is_enabled() -> bool {
    let off = read(APPROVED_KEY, RRF_RT_REG_BINARY).is_some_and(|d| switched_off(&d));
    registered_command().is_some() && !off
}

pub fn set_enabled(enabled: bool) -> Result<(), String> {
    if enabled {
        write_command(&this_command()?)?;
        delete(APPROVED_KEY) // forget an earlier "Disabled" from Task Manager
    } else {
        delete(RUN_KEY)
    }
}

/// Point an existing entry at this program again after it was moved or
/// reinstalled elsewhere. Leaves Task Manager's on/off choice alone.
pub fn refresh_path() -> Result<(), String> {
    let wanted = this_command()?;
    match registered_command() {
        Some(current) if current != wanted => write_command(&wanted),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn command_quotes_the_path_and_adds_the_flag() {
        assert_eq!(
            command_line(r"C:\Program Files\Deskly\deskly.exe"),
            r#""C:\Program Files\Deskly\deskly.exe" --autostart"#
        );
    }

    #[test]
    fn task_manager_disable_is_detected() {
        assert!(!switched_off(&[]));
        assert!(!switched_off(&[2, 0, 0, 0]));
        assert!(!switched_off(&[6, 0, 0, 0]));
        assert!(switched_off(&[3, 0, 0, 0]));
    }
}
