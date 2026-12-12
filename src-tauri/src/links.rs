// The one web page the manager links to. The address is fixed here: the frontend
// can ask for it to be opened, but can't choose what gets opened.

use windows::core::{w, PCWSTR};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

/// Open the GitHub releases page in the default browser.
pub fn open_releases() -> Result<(), String> {
    // SAFETY: every argument is a static, null-terminated string or null.
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            w!("https://github.com/ajay-iyer-10/deskly-windows/releases"),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };
    // by its old contract, ShellExecute reports success with a value above 32
    if result.0 as usize > 32 {
        Ok(())
    } else {
        Err("couldn't open the releases page".into())
    }
}
