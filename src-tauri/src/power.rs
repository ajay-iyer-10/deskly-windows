// Whether this PC has a battery. The webview's Battery API can't say: without
// one it reports a full battery that is charging, the same as a plugged-in
// laptop at 100%.

use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

// SYSTEM_POWER_STATUS.BatteryFlag bit for "no system battery"
const NO_BATTERY: u8 = 128;
const UNKNOWN: u8 = 255;

// An unknown status counts as a battery, so a laptop never loses its reading.
fn flag_means_battery(flag: u8) -> bool {
    flag == UNKNOWN || flag & NO_BATTERY == 0
}

pub fn has_battery() -> bool {
    let mut status = SYSTEM_POWER_STATUS::default();
    // Windows only writes into the struct passed to it
    match unsafe { GetSystemPowerStatus(&mut status) } { // security-scan:ignore
        Ok(()) => flag_means_battery(status.BatteryFlag),
        Err(_) => true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_no_battery_flag_hides_it() {
        assert!(!flag_means_battery(128));
        for flag in [0, 1, 2, 4, 8, 9, UNKNOWN] {
            assert!(flag_means_battery(flag), "flag {flag}");
        }
    }
}
