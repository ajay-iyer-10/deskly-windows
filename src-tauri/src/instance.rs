// One Deskly at a time. With auto-start it is already running in the tray when
// someone opens it from the Start menu; a second copy would duplicate every
// widget and fight over the state file. The later launch signals the running one
// (through a named event) to show its manager, then exits.

use windows::core::{w, PCWSTR};
use windows::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HANDLE, WAIT_OBJECT_0};
use windows::Win32::System::Threading::{CreateEventW, SetEvent, WaitForSingleObject, INFINITE};

// Separate names, so `npm run dev` works while the installed app is running.
const NAME: PCWSTR = if cfg!(debug_assertions) {
    w!("Local\\com.deskly.app.dev.show")
} else {
    w!("Local\\com.deskly.app.show")
};

pub struct Instance(HANDLE);

// A Win32 event handle may be used from any thread.
// SAFETY: the handle is only waited on, and never closed
unsafe impl Send for Instance {}

/// `Some` for the first copy. `None` if Deskly is already running, after asking
/// it to show its window (unless `quiet`). If Windows refuses to create the
/// event, carry on as the first copy rather than not starting at all.
pub fn claim(quiet: bool) -> Option<Instance> {
    // SAFETY: creates or opens our own auto-reset event
    unsafe {
        let Ok(event) = CreateEventW(None, false, false, NAME) else {
            return Some(Instance(HANDLE::default()));
        };
        if GetLastError() != ERROR_ALREADY_EXISTS {
            return Some(Instance(event));
        }
        if !quiet {
            let _ = SetEvent(event);
        }
        None
    }
}

impl Instance {
    /// Run `show` each time a later launch asks for the window.
    pub fn on_show_request(self, show: impl Fn() + Send + 'static) {
        if self.0.is_invalid() {
            return;
        }
        std::thread::spawn(move || {
            let this = self;
            // SAFETY: waits on the event this process owns
            while unsafe { WaitForSingleObject(this.0, INFINITE) } == WAIT_OBJECT_0 {
                show();
            }
        });
    }
}
