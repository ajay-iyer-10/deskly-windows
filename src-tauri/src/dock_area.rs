// The visible part of a docked window (the notch).
//
// Its window keeps one size, so it never moves while the pill animates; moving
// and repainting a window don't happen in the same frame, which flickers. A
// window region cuts it down to the pill, and clicks outside it go through.

use tauri::WebviewWindow;
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Gdi::{CreateRoundRectRgn, DeleteObject, SetWindowRgn};
use windows::Win32::UI::WindowsAndMessaging::{SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE};

// (left, top, right, bottom) in physical px: `area` centered at the top of a
// client area `inner_width` wide that starts `offset` into the window.
fn region_rect(inner_width: i32, offset: (i32, i32), area: (f64, f64), scale: f64) -> (i32, i32, i32, i32) {
    let width = ((area.0 * scale).ceil() as i32).min(inner_width);
    let height = (area.1 * scale).ceil() as i32;
    let left = offset.0 + (inner_width - width) / 2;
    (left, offset.1, left + width, offset.1 + height)
}

/// Clips the window to `area` (width, height, bottom corner radius; logical px),
/// the shape of the pill. Returns the clipped rectangle.
pub fn apply(win: &WebviewWindow, area: (f64, f64, f64)) -> Option<(i32, i32, i32, i32)> {
    let (inner, outer) = (win.inner_position().ok()?, win.outer_position().ok()?);
    let scale = win.scale_factor().ok()?;
    let rect = region_rect(
        win.inner_size().ok()?.width as i32,
        (inner.x - outer.x, inner.y - outer.y),
        (area.0, area.1),
        scale,
    );
    let hwnd = HWND(win.hwnd().ok()?.0 as _);
    let radius = (area.2.min(area.1) * scale).round() as i32;
    // Windows owns the region once SetWindowRgn succeeds, so it is only freed on failure
    unsafe { // security-scan:ignore reviewed: plain GDI calls on our own window
        // starting `radius` above the window leaves the top corners square
        let region = CreateRoundRectRgn(rect.0, rect.1 - radius, rect.2 + 1, rect.3 + 1, radius * 2, radius * 2);
        if SetWindowRgn(hwnd, Some(region), true) == 0 {
            let _ = DeleteObject(region.into());
            return None;
        }
    }
    Some(rect)
}

/// Puts the window above other always-on-top windows, without taking the focus.
pub fn raise(win: &WebviewWindow) {
    let Ok(raw) = win.hwnd() else { return };
    let flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
    // security-scan:ignore reviewed: plain window-order call on our own window
    let _ = unsafe { SetWindowPos(HWND(raw.0 as _), Some(HWND_TOPMOST), 0, 0, 0, 0, flags) }; // security-scan:ignore
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_region_is_centered_at_the_top() {
        assert_eq!(region_rect(360, (0, 0), (200.0, 40.0), 1.0), (80, 0, 280, 40));
    }

    #[test]
    fn it_follows_screen_scaling_and_the_window_frame() {
        assert_eq!(region_rect(540, (1, 2), (200.0, 40.0), 1.5), (121, 2, 421, 62));
    }

    #[test]
    fn it_is_never_wider_than_the_window() {
        assert_eq!(region_rect(100, (0, 0), (200.0, 40.0), 1.0), (0, 0, 100, 40));
    }
}
