/* Notch logic: settings and pure helpers (display mode, now-playing, battery,
   volume, notification queue). No DOM, no timers: tested in Node. */
(function (root) {
  "use strict";
  const C = root.WidgetCommon || (typeof require !== "undefined" ? require("./common.js") : null);

  // Width of the expanded panel. The idle pill and the pop-ups are sized in the page.
  const LAYOUT_WIDTH_REM = { compact: 19, standard: 24 };
  const MAX_NOTES = 10;

  // The notch is a black pill by nature, so it defaults to the dark theme at full opacity.
  const DEFAULTS = Object.assign({}, C.APPEARANCE_DEFAULTS, {
    theme: "dark",
    opacity: 100,
    layout: "standard",       // compact | standard (width of the expanded panel)
    showMusic: true,
    showBattery: true,
    showVolume: true,
    showNotifications: true,
    visualizer: true,         // animated bars in the idle pill while music plays
    popSeconds: 3,            // how long volume and notification pop-ups stay (1-10)
    lowBattery: 20,           // % at which the battery turns amber (5-50)
    autoHide: true,           // slide up out of the way when idle
    hideSeconds: 10           // how long it stays idle first (3-60)
  });

  function merge(saved) {
    const S = Object.assign(C.clone(DEFAULTS), saved && typeof saved === "object" ? saved : {});
    C.normalizeAppearance(S);
    if (!LAYOUT_WIDTH_REM[S.layout]) S.layout = DEFAULTS.layout;
    for (const k of ["showMusic", "showBattery", "showVolume", "showNotifications", "visualizer", "autoHide"]) S[k] = !!S[k];
    S.popSeconds = C.clamp(Math.round(C.num(Number(S.popSeconds), DEFAULTS.popSeconds)), 1, 10);
    S.lowBattery = C.clamp(Math.round(C.num(Number(S.lowBattery), DEFAULTS.lowBattery)), 5, 50);
    S.hideSeconds = C.clamp(Math.round(C.num(Number(S.hideSeconds), DEFAULTS.hideSeconds)), 3, 60);
    return S;
  }

  function settingsKey(S) {
    return JSON.stringify(S);
  }

  // ---------- what the notch shows ----------
  // ctx: { now, hover, volumeUntil, noteUntil, peekUntil } (times are epoch ms)
  // Priority: hovering > notification > volume > track change > idle pill.
  function computeMode(ctx, S) {
    if (ctx.hover) return "expanded";
    if (S.showNotifications && ctx.noteUntil > ctx.now) return "notification";
    if (S.showVolume && ctx.volumeUntil > ctx.now) return "volume";
    if (S.showMusic && ctx.peekUntil > ctx.now) return "peek";
    return "idle";
  }

  // Whether the idle pill has waited long enough to slide away (idleSince: epoch ms).
  const shouldTuck = (idleSince, now, S) => S.autoHide && now - idleSince >= S.hideSeconds * 1000;

  // ---------- now playing ----------
  const STATUSES = ["playing", "paused", "stopped"];

  // `raw` is what get_media_info returned (or anything, if that went wrong).
  function normalizeMedia(raw) {
    if (!raw || typeof raw !== "object") return null;
    const title = typeof raw.title === "string" ? raw.title.slice(0, 200) : "";
    const artist = typeof raw.artist === "string" ? raw.artist.slice(0, 200) : "";
    if (!title && !artist) return null;
    return {
      title: title || "Unknown title",
      artist,
      status: STATUSES.includes(raw.status) ? raw.status : "stopped",
      positionMs: Math.max(0, C.num(Number(raw.position_ms), 0)),
      durationMs: Math.max(0, C.num(Number(raw.duration_ms), 0)),
      artworkKey: typeof raw.artwork_key === "string" ? raw.artwork_key.slice(0, 500) : "",
      artwork: typeof raw.artwork === "string" && raw.artwork.startsWith("data:image/") ? raw.artwork : null
    };
  }

  // Playback position is only reported now and then, so extrapolate between polls.
  function mediaProgress(m, polledAt, now) {
    if (!m || !m.durationMs) return 0;
    const elapsed = m.status === "playing" ? Math.max(0, now - polledAt) : 0;
    return C.clamp((m.positionMs + elapsed) / m.durationMs, 0, 1);
  }

  function formatClock(ms) {
    const total = Math.max(0, Math.floor(C.num(Number(ms), 0) / 1000));
    const s = total % 60, m = Math.floor(total / 60) % 60, h = Math.floor(total / 3600);
    const ss = String(s).padStart(2, "0");
    return h ? h + ":" + String(m).padStart(2, "0") + ":" + ss : m + ":" + ss;
  }

  // A new track (not just pause/resume) pops the notch open briefly.
  function trackChanged(prev, next) {
    if (!next) return false;
    if (!prev) return next.status === "playing";
    return prev.title !== next.title || prev.artist !== next.artist;
  }

  // Decorative bars (there is no audio capture): smooth motion, still when not playing.
  function barHeights(count, t, playing) {
    const n = C.clamp(Math.round(C.num(Number(count), 4)), 1, 12);
    const out = [];
    for (let i = 0; i < n; i++) {
      if (!playing) { out.push(0.25); continue; }
      const a = Math.sin(t / 260 + i * 1.7), b = Math.sin(t / 410 + i * 0.9);
      out.push(0.3 + 0.7 * ((a + b + 2) / 4));
    }
    return out;
  }

  // ---------- battery ----------
  // `b` is what navigator.getBattery() gives (level 0-1, charging, times in seconds).
  function batteryInfo(b, S) {
    if (!b || typeof b !== "object" || !Number.isFinite(Number(b.level))) return null;
    const pct = C.clamp(Math.round(Number(b.level) * 100), 0, 100);
    const charging = !!b.charging;
    const secs = charging ? Number(b.chargingTime) : Number(b.dischargingTime);
    return {
      pct,
      charging,
      low: !charging && pct <= S.lowBattery,
      remaining: Number.isFinite(secs) && secs > 0 ? formatRemaining(secs) : ""
    };
  }

  function formatRemaining(secs) {
    const mins = Math.round(secs / 60);
    if (mins < 1) return "";
    const h = Math.floor(mins / 60), m = mins % 60;
    return h ? h + " h " + m + " min" : m + " min";
  }

  // ---------- volume ----------
  function volumeIcon(level, muted) {
    if (muted || level <= 0) return "mute";
    if (level < 34) return "low";
    if (level < 67) return "mid";
    return "high";
  }

  // The first reading only sets the baseline, so opening the notch doesn't pop the HUD.
  function volumeChanged(prev, next) {
    if (!prev || !next) return false;
    return prev.level !== next.level || prev.muted !== next.muted;
  }

  // ---------- notifications ----------
  // Other widgets send { source, title, body }; anything else is dropped.
  function cleanNote(raw, now) {
    if (!raw || typeof raw !== "object") return null;
    const title = typeof raw.title === "string" ? raw.title.trim().slice(0, 80) : "";
    if (!title) return null;
    return {
      id: String(now) + ":" + title,
      source: typeof raw.source === "string" ? raw.source.trim().slice(0, 30) : "",
      title,
      body: typeof raw.body === "string" ? raw.body.trim().slice(0, 140) : "",
      at: now
    };
  }

  // Returns a new queue; an identical notification within 5 s is a duplicate.
  function pushNote(queue, raw, now) {
    const note = cleanNote(raw, now);
    if (!note) return queue;
    const dup = queue.some(n => n.title === note.title && n.source === note.source && now - n.at < 5000);
    if (dup) return queue;
    return queue.concat(note).slice(-MAX_NOTES);
  }

  function shiftNote(queue) {
    return queue.slice(1);
  }

  root.NotchShared = {
    LAYOUT_WIDTH_REM, DEFAULTS, merge, settingsKey,
    computeMode, shouldTuck, normalizeMedia, mediaProgress, formatClock, trackChanged, barHeights,
    batteryInfo, formatRemaining, volumeIcon, volumeChanged,
    cleanNote, pushNote, shiftNote
  };
  if (typeof module !== "undefined") module.exports = root.NotchShared;
})(typeof window !== "undefined" ? window : globalThis);
