// The visible part of a docked window (the notch).
//
// Its window keeps one size, so it never moves while the pill animates; moving
// and repainting a window don't happen in the same frame, which flickers. A
// window region cuts it down to the pill, and clicks outside it go through.

use tauri::WebviewWindow;
use windows::Win32::Foundation::HWND;
use windows::Win32::Graphics::Gdi::{CreateRectRgn, DeleteObject, SetWindowRgn};

// (left, top, right, bottom) in physical px: `area` centered at the top of a
// client area `inner_width` wide that starts `offset` into the window.
fn region_rect(inner_width: i32, offset: (i32, i32), area: (f64, f64), scale: f64) -> (i32, i32, i32, i32) {
    let width = ((area.0 * scale).ceil() as i32).min(inner_width);
    let height = (area.1 * scale).ceil() as i32;
    let left = offset.0 + (inner_width - width) / 2;
    (left, offset.1, left + width, offset.1 + height)
}

/// Clips the window to `area` (logical px). Returns the clipped rectangle.
pub fn apply(win: &WebviewWindow, area: (f64, f64)) -> Option<(i32, i32, i32, i32)> {
    let (inner, outer) = (win.inner_position().ok()?, win.outer_position().ok()?);
    let rect = region_rect(
        win.inner_size().ok()?.width as i32,
        (inner.x - outer.x, inner.y - outer.y),
        area,
        win.scale_factor().ok()?,
    );
    let hwnd = HWND(win.hwnd().ok()?.0 as _);
    // Windows owns the region once SetWindowRgn succeeds, so it is only freed on failure
    unsafe { // security-scan:ignore reviewed: plain GDI calls on our own window
        let region = CreateRectRgn(rect.0, rect.1, rect.2, rect.3);
        if SetWindowRgn(hwnd, Some(region), true) == 0 {
            let _ = DeleteObject(region.into());
            return None;
        }
    }
    Some(rect)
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
