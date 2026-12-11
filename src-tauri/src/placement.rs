// Keeps widgets the user hasn't placed yet inside the screen's work area (the
// screen minus the taskbar). First-launch positions are fixed numbers, which can
// fall outside a small or scaled display.
//
// A widget stays "auto-placed" until the user drags it: it is re-fitted whenever
// its size changes, and its position isn't saved, so it is worked out again on
// the next launch (the screen or scaling may have changed). Everything is in
// physical pixels and free of Tauri types.

use std::collections::BTreeMap;
use std::sync::{Mutex, MutexGuard};

// Windows may report a position a pixel or two off the one that was set.
const TOLERANCE: i32 = 2;

// widget id -> where it was last put automatically
static AUTO_PLACED: Mutex<BTreeMap<&'static str, (i32, i32)>> = Mutex::new(BTreeMap::new());

fn auto_placed() -> MutexGuard<'static, BTreeMap<&'static str, (i32, i32)>> {
    AUTO_PLACED.lock().unwrap_or_else(|e| e.into_inner())
}

/// Move `pos` as little as possible so a window of `size` lies inside the area.
/// A window bigger than the area is aligned to its top/left edge, which keeps the
/// part the user needs in order to drag it.
pub fn fit(pos: (i32, i32), size: (u32, u32), area_pos: (i32, i32), area_size: (u32, u32)) -> (i32, i32) {
    let axis = |pos: i32, size: u32, start: i32, length: u32| {
        let last = start + (length as i32 - size as i32).max(0);
        pos.clamp(start, last)
    };
    (
        axis(pos.0, size.0, area_pos.0, area_size.0),
        axis(pos.1, size.1, area_pos.1, area_size.1),
    )
}

/// Top-left position that puts a window of `size` in the middle of the area.
pub fn center(size: (u32, u32), area_pos: (i32, i32), area_size: (u32, u32)) -> (i32, i32) {
    let middle = (
        area_pos.0 + (area_size.0 as i32 - size.0 as i32) / 2,
        area_pos.1 + (area_size.1 as i32 - size.1 as i32) / 2,
    );
    fit(middle, size, area_pos, area_size)
}

pub fn remember(id: &'static str, pos: (i32, i32)) {
    auto_placed().insert(id, pos);
}

pub fn forget(id: &str) {
    auto_placed().remove(id);
}

/// True while `current` is still where the widget was put automatically,
/// i.e. the user hasn't dragged it.
pub fn is_auto_placed(id: &str, current: (i32, i32)) -> bool {
    auto_placed()
        .get(id)
        .is_some_and(|&(x, y)| (x - current.0).abs() <= TOLERANCE && (y - current.1).abs() <= TOLERANCE)
}

#[cfg(test)]
mod tests {
    use super::*;

    // 1920×1080 at 150% with a 48px (logical) taskbar
    const AREA: (u32, u32) = (1920, 1008);

    #[test]
    fn position_that_already_fits_is_unchanged() {
        assert_eq!(fit((150, 150), (480, 300), (0, 0), AREA), (150, 150));
    }

    #[test]
    fn off_screen_position_is_pulled_inside() {
        // the F1 widget's default (1500, 100) at 150%
        assert_eq!(fit((2250, 150), (540, 690), (0, 0), AREA), (1380, 150));
        // the calendar's default (480, 520) at 150%: cut off at the bottom
        assert_eq!(fit((720, 780), (570, 840), (0, 0), AREA), (720, 168));
    }

    #[test]
    fn work_area_offset_is_respected() {
        // taskbar on the left/top
        assert_eq!(fit((0, 0), (300, 200), (72, 40), (1848, 1040)), (72, 40));
        // monitor to the left of the primary
        assert_eq!(fit((-2500, 100), (300, 200), (-1920, 0), AREA), (-1920, 100));
    }

    #[test]
    fn oversized_window_keeps_its_top_left_visible() {
        assert_eq!(fit((300, 300), (2400, 1200), (0, 0), AREA), (0, 0));
    }

    #[test]
    fn center_uses_the_work_area() {
        assert_eq!(center((480, 300), (0, 0), AREA), (720, 354));
        assert_eq!(center((300, 200), (-1920, 40), (1920, 1040)), (-1110, 460));
        assert_eq!(center((2400, 1200), (0, 0), AREA), (0, 0));
    }

    #[test]
    fn auto_placed_ends_when_the_widget_is_moved() {
        remember("test-widget", (100, 200));
        assert!(is_auto_placed("test-widget", (100, 200)));
        assert!(is_auto_placed("test-widget", (101, 198)));
        assert!(!is_auto_placed("test-widget", (140, 200)));
        forget("test-widget");
        assert!(!is_auto_placed("test-widget", (100, 200)));
    }
}
