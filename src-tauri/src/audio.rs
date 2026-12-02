// System output volume for the Notch widget, through Windows Core Audio.
//
// All `unsafe` is confined to `with_endpoint`: COM calls on the default
// playback device. The conversion helpers are pure and unit-tested.

use serde::Serialize;
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

#[derive(Serialize, Debug, PartialEq)]
pub struct VolumeInfo {
    /// 0-100
    pub level: u8,
    pub muted: bool,
}

pub fn scalar_to_percent(v: f32) -> u8 {
    if v.is_nan() {
        return 0;
    }
    (v.clamp(0.0, 1.0) * 100.0).round() as u8
}

pub fn percent_to_scalar(p: f64) -> f32 {
    if p.is_nan() {
        return 0.0;
    }
    (p.clamp(0.0, 100.0) / 100.0) as f32
}

// Runs `f` against the default playback device's volume control. COM has to be
// initialised on each thread that uses it; calling it again is harmless.
fn with_endpoint<R>(f: impl FnOnce(&IAudioEndpointVolume) -> windows::core::Result<R>) -> Result<R, String> {
    // security-scan:ignore reviewed: COM calls into Windows Core Audio, no raw pointers escape this function
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let run = || -> windows::core::Result<R> {
            let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia)?;
            let endpoint: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None)?;
            f(&endpoint)
        };
        run().map_err(|e| format!("audio unavailable: {e}"))
    }
}

pub fn get() -> Result<VolumeInfo, String> {
    with_endpoint(|v| {
        // security-scan:ignore reviewed: plain getters on a live COM interface
        let (scalar, muted) = unsafe { (v.GetMasterVolumeLevelScalar()?, v.GetMute()?) };
        Ok(VolumeInfo { level: scalar_to_percent(scalar), muted: muted.as_bool() })
    })
}

pub fn set_level(percent: f64) -> Result<(), String> {
    with_endpoint(|v| {
        // security-scan:ignore reviewed: setter on a live COM interface, null event context is allowed
        unsafe { v.SetMasterVolumeLevelScalar(percent_to_scalar(percent), std::ptr::null()) }
    })
}

pub fn set_muted(muted: bool) -> Result<(), String> {
    with_endpoint(|v| {
        // security-scan:ignore reviewed: setter on a live COM interface, null event context is allowed
        unsafe { v.SetMute(muted, std::ptr::null()) }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scalar_rounds_and_clamps() {
        assert_eq!(scalar_to_percent(0.0), 0);
        assert_eq!(scalar_to_percent(0.505), 51);
        assert_eq!(scalar_to_percent(1.0), 100);
        assert_eq!(scalar_to_percent(7.0), 100);
        assert_eq!(scalar_to_percent(-1.0), 0);
        assert_eq!(scalar_to_percent(f32::NAN), 0);
    }

    #[test]
    fn percent_clamps_to_unit_range() {
        assert_eq!(percent_to_scalar(50.0), 0.5);
        assert_eq!(percent_to_scalar(250.0), 1.0);
        assert_eq!(percent_to_scalar(-3.0), 0.0);
        assert_eq!(percent_to_scalar(f64::NAN), 0.0);
    }
}
