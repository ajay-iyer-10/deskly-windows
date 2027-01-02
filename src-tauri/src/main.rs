#![cfg_attr(all(not(debug_assertions), target_os = "windows"), windows_subsystem = "windows")]

mod audio;
mod autostart;
mod dock_area;
mod instance;
mod links;
mod logging;
mod media;
mod placement;
mod power;
mod sampler;
mod temps;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};

// ---------------------------------------------------------------------------
// Widget registry
// ---------------------------------------------------------------------------
// To add a widget: add an entry here, create dist/widgets/<id>.html, and
// register its name + settings schema in dist/shared/widget-registry.js.
// Everything else (window creation, saved position, settings, pinning,
// live updates) is generic. The id doubles as the window label, so it must be
// unique and must not be "main".

struct WidgetDef {
    id: &'static str,
    title: &'static str,
    url: &'static str,
    size: (f64, f64),     // initial size; the widget resizes itself to fit its content
    position: (f64, f64), // first-launch position (logical px), fitted to the screen
    // Docked to the top-center of the primary monitor, always on top: never
    // dragged, never pinned behind other windows, and re-centered after every
    // resize (the notch). `position` is ignored for these.
    top_center: bool,
}

const WIDGETS: &[WidgetDef] = &[
    WidgetDef {
        id: "clock",
        title: "Deskly Clock",
        url: "widgets/clock.html",
        size: (320.0, 200.0),
        position: (100.0, 100.0),
        top_center: false,
    },
    WidgetDef {
        id: "pomodoro",
        title: "Deskly Pomodoro",
        url: "widgets/pomodoro.html",
        size: (300.0, 260.0),
        position: (760.0, 100.0),
        top_center: false,
    },
    WidgetDef {
        id: "stopwatch",
        title: "Deskly Stopwatch",
        url: "widgets/stopwatch.html",
        size: (330.0, 300.0),
        position: (1860.0, 700.0),
        top_center: false,
    },
    WidgetDef {
        id: "countdown",
        title: "Deskly Countdown",
        url: "widgets/countdown.html",
        size: (340.0, 220.0),
        position: (420.0, 300.0),
        top_center: false,
    },
    WidgetDef {
        id: "system",
        title: "Deskly System",
        url: "widgets/system.html",
        size: (360.0, 320.0),
        position: (760.0, 420.0),
        top_center: false,
    },
    WidgetDef {
        id: "weather",
        title: "Deskly Weather",
        url: "widgets/weather.html",
        size: (420.0, 420.0),
        position: (100.0, 470.0),
        top_center: false,
    },
    WidgetDef {
        id: "calendar",
        title: "Deskly Calendar",
        url: "widgets/calendar.html",
        size: (380.0, 560.0),
        position: (480.0, 520.0),
        top_center: false,
    },
    WidgetDef {
        id: "sticky-notes",
        title: "Deskly Sticky Notes",
        url: "widgets/sticky-notes.html",
        size: (340.0, 400.0),
        position: (1140.0, 100.0),
        top_center: false,
    },
    WidgetDef {
        id: "todo",
        title: "Deskly To-Do",
        url: "widgets/todo.html",
        size: (340.0, 420.0),
        position: (1140.0, 540.0),
        top_center: false,
    },
    WidgetDef {
        id: "habits",
        title: "Deskly Habit Tracker",
        url: "widgets/habits.html",
        size: (470.0, 560.0),
        position: (1860.0, 100.0),
        top_center: false,
    },
    WidgetDef {
        id: "f1",
        title: "Deskly F1 Next Race",
        url: "widgets/f1.html",
        size: (360.0, 460.0),
        position: (1500.0, 100.0),
        top_center: false,
    },
    WidgetDef {
        id: "football",
        title: "Deskly Football Scores",
        url: "widgets/football.html",
        size: (370.0, 500.0),
        position: (1500.0, 600.0),
        top_center: false,
    },
    WidgetDef {
        id: "cricket",
        title: "Deskly Cricket Scores",
        url: "widgets/cricket.html",
        size: (370.0, 540.0),
        position: (420.0, 40.0),
        top_center: false,
    },
    WidgetDef {
        id: "notch",
        title: "Deskly Notch",
        url: "widgets/notch.html",
        size: (200.0, 40.0),
        position: (0.0, 0.0),
        top_center: true,
    },
];

fn def_for(id: &str) -> Result<&'static WidgetDef, String> {
    WIDGETS
        .iter()
        .find(|d| d.id == id)
        .ok_or_else(|| format!("unknown widget: {id}"))
}

// ---------------------------------------------------------------------------
// Persisted state (one JSON file in the app config folder)
// ---------------------------------------------------------------------------
// Widget *settings* are stored as free-form JSON. The frontend owns each
// widget's schema (dist/shared/*.js), so adding a setting never needs a Rust
// change.

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
struct WidgetState {
    active: bool,
    pinned: bool, // stay behind other windows
    settings: Option<Value>,
    position: Option<(i32, i32)>,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
struct AppState {
    widgets: HashMap<String, WidgetState>,
    // Auto-start was switched on by default once; after that the user decides.
    autostart_initialized: bool,
    // The theme every widget uses unless it picks its own. Owned by the frontend.
    #[serde(skip_serializing_if = "Option::is_none")]
    widget_theme: Option<String>,

    // Legacy v1 fields (clock only). Read once, moved into widgets["clock"],
    // then never written back.
    #[serde(skip_serializing_if = "Option::is_none")]
    clock_active: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    clock_settings: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    clock_position: Option<(i32, i32)>,
}

impl AppState {
    fn migrate(&mut self) {
        if self.clock_active.is_none() && self.clock_settings.is_none() && self.clock_position.is_none() {
            return;
        }
        let clock = self.widgets.entry("clock".to_string()).or_default();
        if let Some(a) = self.clock_active.take() {
            clock.active = a;
        }
        if let Some(s) = self.clock_settings.take() {
            clock.settings = Some(s);
        }
        if let Some(p) = self.clock_position.take() {
            clock.position = Some(p);
        }
    }
}

// Several threads can write state (commands + the debounced position savers),
// so every read-modify-write goes through this lock.
static STATE_LOCK: Mutex<()> = Mutex::new(());

fn config_path(app: &tauri::AppHandle) -> PathBuf {
    let dir = app.path().app_config_dir().expect("no config dir");
    fs::create_dir_all(&dir).ok();
    dir.join("widgets_state.json")
}

fn load_state(path: &PathBuf) -> AppState {
    // no file yet = first run
    let text = match fs::read_to_string(path) {
        Ok(t) => t,
        Err(_) => return AppState::default(),
    };
    match serde_json::from_str::<AppState>(&text) {
        Ok(mut state) => {
            state.migrate();
            state
        }
        Err(e) => {
            // The file exists but can't be read. Keep a copy before the next save
            // replaces it, so user data (like calendar events) can be recovered.
            logging::error(&format!("state file unreadable ({e}); saved a copy as widgets_state.corrupt.json"));
            let _ = fs::copy(path, path.with_extension("corrupt.json"));
            AppState::default()
        }
    }
}

// Write to a temp file, then swap it in, so a crash mid-write can't leave a half-written state file.
fn write_atomic(path: &PathBuf, contents: &str) -> std::io::Result<()> {
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, contents)?;
    fs::rename(&tmp, path)
}

fn read_state(app: &tauri::AppHandle) -> AppState {
    let _guard = STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    load_state(&config_path(app))
}

fn update_state<R>(app: &tauri::AppHandle, f: impl FnOnce(&mut AppState) -> R) -> R {
    let _guard = STATE_LOCK.lock().unwrap_or_else(|e| e.into_inner());
    let path = config_path(app);
    let mut state = load_state(&path);
    let out = f(&mut state);
    if let Ok(json) = serde_json::to_string_pretty(&state) {
        if let Err(e) = write_atomic(&path, &json) {
            logging::error(&format!("failed to save state: {e}"));
        }
    }
    out
}

fn read_widget(app: &tauri::AppHandle, id: &str) -> WidgetState {
    read_state(app).widgets.get(id).cloned().unwrap_or_default()
}

fn update_widget<R>(app: &tauri::AppHandle, id: &str, f: impl FnOnce(&mut WidgetState) -> R) -> R {
    update_state(app, |s| f(s.widgets.entry(id.to_string()).or_default()))
}

fn merge_json(base: &mut Value, patch: &Value) {
    if !base.is_object() {
        *base = json!({});
    }
    if let (Some(b), Some(p)) = (base.as_object_mut(), patch.as_object()) {
        for (k, v) in p {
            b.insert(k.clone(), v.clone());
        }
    }
}

// "Reset to defaults" clears a widget's settings but keeps the listed keys, so
// user-created content (the calendar's events) is never wiped by a reset.
fn reset_settings(old: Option<Value>, keep: &[String]) -> Option<Value> {
    let mut kept = serde_json::Map::new();
    if let Some(Value::Object(o)) = old {
        for k in keep {
            if let Some(v) = o.get(k) {
                kept.insert(k.clone(), v.clone());
            }
        }
    }
    if kept.is_empty() {
        None
    } else {
        Some(Value::Object(kept))
    }
}

// ---------------------------------------------------------------------------
// Widget windows
// ---------------------------------------------------------------------------

#[derive(Serialize, Clone)]
struct WidgetInfo {
    active: bool,
    pinned: bool,
}

fn collect_states(app: &tauri::AppHandle) -> HashMap<String, WidgetInfo> {
    let state = read_state(app);
    WIDGETS
        .iter()
        .map(|d| {
            let w = state.widgets.get(d.id).cloned().unwrap_or_default();
            (d.id.to_string(), WidgetInfo { active: w.active, pinned: w.pinned })
        })
        .collect()
}

// Tell every window (e.g. the manager) that something changed, so its buttons
// stay in sync when a widget is closed from the widget itself.
fn emit_states(app: &tauri::AppHandle) {
    let _ = app.emit("widget-states", collect_states(app));
}

// A widget moved or changed size; the manager redraws its miniature desktop.
fn emit_layout(app: &tauri::AppHandle) {
    let _ = app.emit_to("main", "widget-layout", ());
}

// Don't restore a saved position that is off every connected monitor
// (e.g. an external display that has since been unplugged).
fn position_is_visible(win: &WebviewWindow, x: i32, y: i32) -> bool {
    match win.available_monitors() {
        Ok(monitors) if !monitors.is_empty() => monitors.iter().any(|m| {
            let p = m.position();
            let s = m.size();
            x >= p.x - 40
                && y >= p.y - 40
                && x < p.x + s.width as i32 - 60
                && y < p.y + s.height as i32 - 60
        }),
        _ => true,
    }
}

// Center a top-docked widget (the notch) on the primary monitor's top edge.
// Works in physical pixels so it is right at any display scaling.
// The docked widget's visible size and corner radius (logical px), as its page last reported it.
static DOCK_AREA: Mutex<Option<(f64, f64, f64)>> = Mutex::new(None);

fn dock_area() -> Option<(f64, f64, f64)> {
    *DOCK_AREA.lock().unwrap_or_else(|e| e.into_inner())
}

fn dock_top_center(win: &WebviewWindow) {
    let monitor = match win.primary_monitor() {
        Ok(Some(m)) => m,
        _ => return,
    };
    let width = match win.outer_size() {
        Ok(s) => s.width as i32,
        Err(_) => return,
    };
    let (mp, ms) = (monitor.position(), monitor.size());
    let x = mp.x + (ms.width as i32 - width) / 2;
    let _ = win.set_position(tauri::PhysicalPosition::new(x, mp.y));
}

// Put a widget the user hasn't placed at its first-launch position, moved as far
// as needed to fit the primary monitor's work area. `size` is in logical px.
fn auto_place(win: &WebviewWindow, def: &'static WidgetDef, size: (f64, f64)) {
    let monitor = match win.primary_monitor() {
        Ok(Some(m)) => m,
        _ => return,
    };
    let scale = monitor.scale_factor();
    let px = |v: f64| (v * scale).round();
    let (mp, area) = (monitor.position(), monitor.work_area());
    let (x, y) = placement::fit(
        (mp.x + px(def.position.0) as i32, mp.y + px(def.position.1) as i32),
        (px(size.0) as u32, px(size.1) as u32),
        (area.position.x, area.position.y),
        (area.size.width, area.size.height),
    );
    // recorded first, so the resulting Moved event isn't saved as the user's choice
    placement::remember(def.id, (x, y));
    let _ = win.set_position(tauri::PhysicalPosition::new(x, y));
}

fn open_widget_window(app: &tauri::AppHandle, def: &'static WidgetDef) {
    if app.get_webview_window(def.id).is_some() {
        return;
    }
    let saved = read_widget(app, def.id);

    // Starts hidden: the widget measures itself, calls resize_widget, and that
    // command shows the window. Avoids a flash at the wrong size.
    let result = WebviewWindowBuilder::new(app, def.id, WebviewUrl::App(def.url.into()))
        .title(def.title)
        .inner_size(def.size.0, def.size.1)
        .position(def.position.0, def.position.1)
        .visible(false)
        .decorations(false)
        .transparent(true)
        .always_on_top(def.top_center || !saved.pinned)
        .always_on_bottom(!def.top_center && saved.pinned)
        .resizable(false)
        .skip_taskbar(true)
        .shadow(false)
        .build();

    match result {
        Ok(win) => {
            placement::forget(def.id);
            let restore = saved.position.filter(|&(x, y)| position_is_visible(&win, x, y));
            if def.top_center {
                dock_top_center(&win);
            } else if let Some((x, y)) = restore {
                let _ = win.set_position(tauri::PhysicalPosition::new(x, y));
            } else {
                auto_place(&win, def, def.size);
            }

            // Remember where the widget was dropped (saved 400ms after the last move).
            let generation = Arc::new(AtomicU64::new(0));
            let app_for_events = app.clone();
            let id = def.id;
            win.on_window_event(move |event| {
                if let WindowEvent::Moved(pos) = event {
                    let (x, y) = (pos.x, pos.y);
                    let mine = generation.fetch_add(1, Ordering::SeqCst) + 1;
                    let generation = generation.clone();
                    let app = app_for_events.clone();
                    std::thread::spawn(move || {
                        std::thread::sleep(Duration::from_millis(400));
                        // automatic placement isn't saved; only where the user put it
                        if generation.load(Ordering::SeqCst) == mine && !placement::is_auto_placed(id, (x, y)) {
                            placement::forget(id);
                            update_widget(&app, id, |w| w.position = Some((x, y)));
                        }
                        if generation.load(Ordering::SeqCst) == mine {
                            emit_layout(&app);
                        }
                    });
                }
            });

            // Safety net: if the page never reports its size, show anyway.
            let fallback = win.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_secs(2));
                let _ = fallback.show();
            });
        }
        Err(e) => logging::error(&format!("failed to create {} window: {e}", def.id)),
    }
}

fn close_widget_window(app: &tauri::AppHandle, id: &str) {
    if let Some(w) = app.get_webview_window(id) {
        let _ = w.close();
    }
}

// ---------------------------------------------------------------------------
// Commands (called from the manager window and from the widgets themselves)
// ---------------------------------------------------------------------------
// These are `async` on purpose. On Windows, creating a window from a
// synchronous command deadlocks (sync commands run on the main thread, and
// window creation waits on that same thread).

#[tauri::command]
async fn get_widget_states(app: tauri::AppHandle) -> HashMap<String, WidgetInfo> {
    collect_states(&app)
}

#[tauri::command]
async fn set_widget_active(app: tauri::AppHandle, id: String, active: bool) -> Result<(), String> {
    let def = def_for(&id)?;
    if active {
        open_widget_window(&app, def);
    } else {
        close_widget_window(&app, def.id);
    }
    update_widget(&app, def.id, |w| w.active = active);
    emit_states(&app);
    Ok(())
}

// "Pin to desktop": keep the widget behind every other window instead of on top.
#[tauri::command]
async fn set_widget_pinned(app: tauri::AppHandle, id: String, pinned: bool) -> Result<(), String> {
    let def = def_for(&id)?;
    if def.top_center {
        return Ok(()); // the notch always stays on top
    }
    update_widget(&app, def.id, |w| w.pinned = pinned);
    if let Some(win) = app.get_webview_window(def.id) {
        // clear one flag before setting the other so they never fight
        if pinned {
            let _ = win.set_always_on_top(false);
            let _ = win.set_always_on_bottom(true);
        } else {
            let _ = win.set_always_on_bottom(false);
            let _ = win.set_always_on_top(true);
        }
    }
    emit_states(&app);
    Ok(())
}

// Bring a lost widget back: the middle of the screen the manager is on. It is
// unpinned too, or other windows could still hide it.
#[tauri::command]
async fn reset_widget_position(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let def = def_for(&id)?;
    if def.top_center {
        return Ok(()); // the notch is always docked
    }
    let win = app.get_webview_window(def.id).ok_or("widget is not on the desktop")?;
    let monitor = app
        .get_webview_window("main")
        .and_then(|m| m.current_monitor().ok().flatten())
        .or_else(|| win.primary_monitor().ok().flatten())
        .ok_or("no monitor found")?;

    // the widget may be coming from a screen with different scaling
    let size = win.outer_size().map_err(|e| e.to_string())?;
    let scale = monitor.scale_factor() / win.scale_factor().map_err(|e| e.to_string())?;
    let px = |v: u32| (f64::from(v) * scale).round() as u32;
    let area = monitor.work_area();
    let (x, y) = placement::center(
        (px(size.width), px(size.height)),
        (area.position.x, area.position.y),
        (area.size.width, area.size.height),
    );

    placement::forget(def.id);
    let _ = win.show();
    win.set_position(tauri::PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    update_widget(&app, def.id, |w| w.position = Some((x, y)));
    set_widget_pinned(app, id, false).await // also puts it on top
}

#[tauri::command]
async fn get_widget_settings(app: tauri::AppHandle, id: String) -> Result<Value, String> {
    let def = def_for(&id)?;
    Ok(read_widget(&app, def.id).settings.unwrap_or_else(|| json!({})))
}

#[tauri::command]
async fn get_widget_theme(app: tauri::AppHandle) -> Option<String> {
    update_state(&app, |s| s.widget_theme.clone())
}

#[tauri::command]
async fn set_widget_theme(app: tauri::AppHandle, theme: String) {
    update_state(&app, |s| s.widget_theme = Some(theme.clone()));
    let _ = app.emit("widget-theme", theme);
}

// Merge a partial change into the saved settings, then tell every window.
#[tauri::command]
async fn patch_widget_settings(app: tauri::AppHandle, id: String, patch: Value) -> Result<Value, String> {
    let def = def_for(&id)?;
    let merged = update_widget(&app, def.id, |w| {
        let mut cur = w.settings.take().unwrap_or_else(|| json!({}));
        merge_json(&mut cur, &patch);
        w.settings = Some(cur.clone());
        cur
    });
    let _ = app.emit(
        "widget-settings",
        json!({ "id": def.id, "settings": merged.clone(), "reset": false }),
    );
    Ok(merged)
}

#[tauri::command]
async fn reset_widget_settings(app: tauri::AppHandle, id: String, keep: Option<Vec<String>>) -> Result<Value, String> {
    let def = def_for(&id)?;
    let keep = keep.unwrap_or_default();
    let remaining = update_widget(&app, def.id, |w| {
        w.settings = reset_settings(w.settings.take(), &keep);
        w.settings.clone().unwrap_or_else(|| json!({}))
    });
    let _ = app.emit(
        "widget-settings",
        json!({ "id": def.id, "settings": remaining.clone(), "reset": true }),
    );
    Ok(remaining)
}

// Called by a widget whenever its content size changes.
/// Keeps a docked widget above every other window.
#[tauri::command]
async fn raise_dock(app: tauri::AppHandle, id: String) -> Result<(), String> {
    let def = def_for(&id)?;
    if let Some(w) = app.get_webview_window(def.id).filter(|_| def.top_center) {
        dock_area::raise(&w);
    }
    Ok(())
}

/// How much of a docked widget's window is visible and clickable.
#[tauri::command]
async fn set_dock_area(app: tauri::AppHandle, id: String, width: f64, height: f64, radius: f64) -> Result<(), String> {
    let def = def_for(&id)?;
    if !def.top_center {
        return Err(format!("{id} is not a docked widget"));
    }
    // no lower limit on the height: the hidden notch is a sliver a few px high
    let area = (width.clamp(20.0, 3000.0), height.clamp(2.0, 3000.0), radius.clamp(0.0, 200.0));
    *DOCK_AREA.lock().unwrap_or_else(|e| e.into_inner()) = Some(area);
    if let Some(w) = app.get_webview_window(def.id) {
        dock_area::apply(&w, area);
        emit_layout(&app);
    }
    Ok(())
}

#[tauri::command]
async fn resize_widget(app: tauri::AppHandle, id: String, width: f64, height: f64) -> Result<(), String> {
    let def = def_for(&id)?;
    if let Some(w) = app.get_webview_window(def.id) {
        let width = width.clamp(60.0, 3000.0);
        let height = height.clamp(40.0, 3000.0);
        // checked before resizing: has the user moved it since it was auto-placed?
        let refit = w.outer_position().is_ok_and(|p| placement::is_auto_placed(def.id, (p.x, p.y)));
        let _ = w.set_size(tauri::LogicalSize::new(width, height));
        if def.top_center {
            dock_top_center(&w); // growing/shrinking must keep it centered
            if let Some(area) = dock_area() {
                dock_area::apply(&w, area); // the region is relative to the window's size
            }
        } else if refit {
            auto_place(&w, def, (width, height)); // the real size may not fit where it was
        }
        let _ = w.show();
        emit_layout(&app);
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// The manager's miniature desktop
// ---------------------------------------------------------------------------
// Everything is in physical pixels, as Windows reports it.

#[derive(Serialize)]
struct Rect {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[derive(Serialize)]
struct PlacedWidget {
    id: &'static str,
    x: i32,
    y: i32,
    width: u32,
    height: u32,
}

#[derive(Serialize)]
struct Layout {
    area: Rect, // work area of the screen the manager is on
    widgets: Vec<PlacedWidget>,
}

#[tauri::command]
async fn get_widget_layout(app: tauri::AppHandle) -> Result<Layout, String> {
    let main = app.get_webview_window("main").ok_or("no manager window")?;
    let monitor = main
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| main.primary_monitor().ok().flatten())
        .ok_or("no monitor found")?;
    let area = monitor.work_area();
    let widgets = WIDGETS
        .iter()
        .filter_map(|d| {
            let win = app.get_webview_window(d.id)?;
            let (p, s) = (win.outer_position().ok()?, win.outer_size().ok()?);
            // a docked window is bigger than what it shows: report the visible part
            if let Some((l, t, r, b)) = dock_area().filter(|_| d.top_center).and_then(|a| dock_area::apply(&win, a)) {
                return Some(PlacedWidget { id: d.id, x: p.x + l, y: p.y + t, width: (r - l) as u32, height: (b - t) as u32 });
            }
            Some(PlacedWidget { id: d.id, x: p.x, y: p.y, width: s.width, height: s.height })
        })
        .collect();
    Ok(Layout {
        area: Rect { x: area.position.x, y: area.position.y, width: area.size.width, height: area.size.height },
        widgets,
    })
}

// A widget dragged in the miniature. It is kept inside the screen it lands on.
#[tauri::command]
async fn move_widget(app: tauri::AppHandle, id: String, x: i32, y: i32) -> Result<(), String> {
    let def = def_for(&id)?;
    if def.top_center {
        return Ok(()); // the notch is always docked
    }
    let win = app.get_webview_window(def.id).ok_or("widget is not on the desktop")?;
    let size = win.outer_size().map_err(|e| e.to_string())?;
    let monitor = app
        .get_webview_window("main")
        .and_then(|m| m.current_monitor().ok().flatten())
        .or_else(|| win.primary_monitor().ok().flatten())
        .ok_or("no monitor found")?;
    let area = monitor.work_area();
    let (x, y) = placement::fit(
        (x, y),
        (size.width, size.height),
        (area.position.x, area.position.y),
        (area.size.width, area.size.height),
    );

    placement::forget(def.id);
    win.set_position(tauri::PhysicalPosition::new(x, y)).map_err(|e| e.to_string())?;
    update_widget(&app, def.id, |w| w.position = Some((x, y)));
    emit_layout(&app);
    Ok(())
}

// Live CPU / RAM / temperature numbers for the System widget. The sampler
// keeps its own state, so each call reports usage since the previous call.
#[tauri::command]
async fn get_system_stats(
    sampler: tauri::State<'_, sampler::Sampler>,
    lhm_port: Option<u16>,
) -> Result<sampler::SystemStats, String> {
    Ok(sampler.sample(lhm_port.unwrap_or(sampler::DEFAULT_LHM_PORT)))
}

// ---------------------------------------------------------------------------
// Notch: now-playing, media keys, system volume and whether there is a battery
// ---------------------------------------------------------------------------
// The Windows media/audio APIs block, so they run on the blocking pool and the
// commands stay `async`.

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|e| format!("task failed: {e}"))?
}

// `have_art` is the artwork key the page already holds; see media::MediaInfo.
#[tauri::command]
async fn get_media_info(have_art: Option<String>) -> Result<Option<media::MediaInfo>, String> {
    blocking(move || media::read_current(have_art.as_deref())).await
}

#[tauri::command]
async fn media_control(action: String) -> Result<(), String> {
    blocking(move || media::control(&action)).await
}

#[tauri::command]
async fn has_battery() -> bool {
    power::has_battery()
}

#[tauri::command]
async fn get_volume() -> Result<audio::VolumeInfo, String> {
    blocking(audio::get).await
}

#[tauri::command]
async fn set_volume(level: f64) -> Result<(), String> {
    blocking(move || audio::set_level(level)).await
}

#[tauri::command]
async fn set_muted(muted: bool) -> Result<(), String> {
    blocking(move || audio::set_muted(muted)).await
}

// ---------------------------------------------------------------------------
// Start with Windows
// ---------------------------------------------------------------------------
// Only release builds register themselves: a dev build can't run without the
// dev server, and must not take over the installed app's startup entry.

#[derive(Serialize)]
struct AutostartInfo {
    available: bool,
    enabled: bool,
}

fn autostart_info() -> AutostartInfo {
    AutostartInfo { available: !cfg!(debug_assertions), enabled: autostart::is_enabled() }
}

fn init_autostart(app: &tauri::AppHandle) {
    if cfg!(debug_assertions) {
        return;
    }
    let result = if read_state(app).autostart_initialized {
        autostart::refresh_path()
    } else {
        autostart::set_enabled(true).map(|()| update_state(app, |s| s.autostart_initialized = true))
    };
    if let Err(e) = result {
        logging::error(&format!("start with Windows: {e}"));
    }
}

#[tauri::command]
async fn get_autostart() -> AutostartInfo {
    autostart_info()
}

#[tauri::command]
async fn set_autostart(enabled: bool) -> Result<AutostartInfo, String> {
    if cfg!(debug_assertions) {
        return Err("auto-start is only available in the installed app".into());
    }
    autostart::set_enabled(enabled)?;
    Ok(autostart_info())
}

#[tauri::command]
async fn open_releases_page() -> Result<(), String> {
    blocking(links::open_releases).await
}

// An error from a page: the release build has no console for them to show in.
#[tauri::command]
async fn log_error(window: tauri::WebviewWindow, message: String) {
    logging::error(&format!("{}: {message}", window.label()));
}

// The manager opens wide; shrink and re-centre it on screens too small for that.
fn fit_manager(app: &tauri::AppHandle) {
    let Some(win) = app.get_webview_window("main") else { return };
    let Ok(Some(monitor)) = win.current_monitor() else { return };
    let (Ok(outer), Ok(inner)) = (win.outer_size(), win.inner_size()) else { return };
    let area = monitor.work_area().size;
    if outer.width <= area.width && outer.height <= area.height {
        return;
    }
    // set_size takes the inner size, so leave room for the title bar and borders
    let width = inner.width.min(area.width.saturating_sub(outer.width - inner.width));
    let height = inner.height.min(area.height.saturating_sub(outer.height - inner.height));
    let _ = win.set_size(tauri::PhysicalSize::new(width, height));
    let _ = win.center();
}

fn show_manager(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn main() {
    logging::init("com.deskly.app"); // the identifier in tauri.conf.json

    // launched by Windows at sign-in: stay in the tray
    let at_startup = std::env::args().any(|a| a == autostart::FLAG);
    let Some(instance) = instance::claim(at_startup) else {
        return; // already running
    };
    logging::info(concat!("Deskly ", env!("CARGO_PKG_VERSION"), " started"));

    tauri::Builder::default()
        .setup(move |app| {
            let handle = app.handle().clone();
            app.manage(sampler::Sampler::new());

            // restore whichever widgets were active last time the app ran
            let state = read_state(&handle);
            for def in WIDGETS {
                if state.widgets.get(def.id).map(|w| w.active).unwrap_or(false) {
                    open_widget_window(&handle, def);
                }
            }

            init_autostart(&handle);

            // the manager window starts hidden (tauri.conf.json)
            fit_manager(&handle);
            if !at_startup {
                show_manager(&handle);
            }
            let for_requests = handle.clone();
            instance.on_show_request(move || show_manager(&for_requests));

            // --- system tray ---
            let show = MenuItem::with_id(app, "show", "Show Deskly", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;

            TrayIconBuilder::new()
                .tooltip("Deskly")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_manager(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            // closing the manager window just hides it (widgets keep running);
            // actually quitting happens via the tray menu's Quit
            if let Some(main_win) = app.get_webview_window("main") {
                let main_win_clone = main_win.clone();
                main_win.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        let _ = main_win_clone.hide();
                    }
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_widget_states,
            set_widget_active,
            set_widget_pinned,
            reset_widget_position,
            get_widget_layout,
            move_widget,
            open_releases_page,
            get_widget_settings,
            get_widget_theme,
            set_widget_theme,
            patch_widget_settings,
            reset_widget_settings,
            resize_widget,
            set_dock_area,
            raise_dock,
            get_system_stats,
            has_battery,
            get_media_info,
            media_control,
            get_volume,
            set_volume,
            set_muted,
            get_autostart,
            set_autostart,
            log_error
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_file(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("deskly-test-{}-{name}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        dir.join("widgets_state.json")
    }

    #[test]
    fn widget_ids_are_unique_and_pages_exist() {
        let dist = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../dist");
        let mut seen = std::collections::HashSet::new();
        for d in WIDGETS {
            assert!(d.id != "main", "\"main\" is the manager window's label");
            assert!(seen.insert(d.id), "duplicate widget id {}", d.id);
            assert!(dist.join(d.url).is_file(), "missing page {}", d.url);
        }
    }

    #[test]
    fn merge_json_is_shallow() {
        let mut base = json!({ "a": 1, "nested": { "x": 1, "y": 2 } });
        merge_json(&mut base, &json!({ "b": 2, "nested": { "x": 9 } }));
        assert_eq!(base, json!({ "a": 1, "b": 2, "nested": { "x": 9 } }));

        let mut not_object = json!("oops");
        merge_json(&mut not_object, &json!({ "a": 1 }));
        assert_eq!(not_object, json!({ "a": 1 }));
    }

    #[test]
    fn reset_keeps_only_listed_keys() {
        let old = Some(json!({ "theme": "dark", "events": [1, 2] }));
        assert_eq!(reset_settings(old.clone(), &["events".into()]), Some(json!({ "events": [1, 2] })));
        assert_eq!(reset_settings(old, &[]), None);
        assert_eq!(reset_settings(None, &["events".into()]), None);
    }

    #[test]
    fn migrates_legacy_clock_fields() {
        let mut s: AppState = serde_json::from_value(json!({
            "clock_active": true, "clock_settings": { "hour12": true }, "clock_position": [10, 20]
        }))
        .unwrap();
        s.migrate();
        let clock = &s.widgets["clock"];
        assert!(clock.active);
        assert_eq!(clock.settings, Some(json!({ "hour12": true })));
        assert_eq!(clock.position, Some((10, 20)));
        let out = serde_json::to_value(&s).unwrap();
        assert!(out.get("clock_active").is_none(), "legacy fields are never written back");
    }

    #[test]
    fn missing_file_is_a_fresh_start() {
        let path = temp_file("missing");
        let _ = fs::remove_file(&path);
        assert!(load_state(&path).widgets.is_empty());
    }

    #[test]
    fn corrupt_file_is_kept_aside() {
        let path = temp_file("corrupt");
        fs::write(&path, "{ not json").unwrap();
        assert!(load_state(&path).widgets.is_empty());
        let backup = path.with_extension("corrupt.json");
        assert_eq!(fs::read_to_string(&backup).unwrap(), "{ not json");
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn atomic_write_round_trips() {
        let path = temp_file("roundtrip");
        let mut s = AppState::default();
        s.widgets.insert(
            "calendar".into(),
            WidgetState {
                active: true,
                pinned: true,
                settings: Some(json!({ "events": [] })),
                position: Some((-5, 7)),
            },
        );
        write_atomic(&path, &serde_json::to_string_pretty(&s).unwrap()).unwrap();
        assert!(!path.with_extension("json.tmp").exists());
        let back = load_state(&path);
        let w = &back.widgets["calendar"];
        assert!(w.active && w.pinned);
        assert_eq!(w.position, Some((-5, 7)));
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }

    #[test]
    fn unknown_fields_and_widgets_are_tolerated() {
        let path = temp_file("tolerant");
        fs::write(&path, r#"{ "widgets": { "retired": { "active": true, "extra": 1 } }, "future": true }"#).unwrap();
        assert!(load_state(&path).widgets["retired"].active);
        let _ = fs::remove_dir_all(path.parent().unwrap());
    }
}
