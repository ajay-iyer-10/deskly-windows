/* The manager's engine: widget state, settings, previews, the Customize panel and
   the choice of theme. Themes (manager/themes/*.js) only lay things out.

   A theme registers with Manager.theme({ id, name, blurb, mount(app) }) and
   mount() returns a view:
     render()            redraw from the current state
     editor(w, panel)    show Customize for widget `w`, placing `panel`
     closeEditor()       hide it again
     destroy()           optional: remove listeners added outside `app`           */
(function (root) {
  "use strict";
  const REGISTRY = root.WidgetRegistry;
  const MG = root.ManagerShared;
  const { invoke } = root.__TAURI__.core;
  const { listen } = root.__TAURI__.event;
  const app = document.getElementById("app");
  const darkQuery = root.matchMedia("(prefers-color-scheme: dark)");
  const THEME_KEY = "deskly.managerTheme";
  const C = root.WidgetCommon;

  const themes = {};
  let view = null, activeTheme = null;
  let states = {};          // id -> { active, pinned }
  const saved = {};         // id -> merged settings, for the previews
  let editing = null;       // { id, panel }

  const esc = (s) => root.WidgetCommon.escapeHtml(s);
  function el(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();   // security-scan:ignore  (markup is the manager's own; dynamic text goes through esc)
    return t.content.firstElementChild;
  }

  // ============================================================
  // icons
  // ============================================================
  const PATHS = {
    back: "M15 6l-6 6 6 6", close: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", check: "M5 12.5l4.5 4.5L19 7",
    pin: "M9 4h6l-1 6 3 3H7l3-3zM12 13v7", search: "M11 5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M20 20l-4.5-4.5",
    recenter: "M12 3v4M12 17v4M3 12h4M17 12h4M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8",
    sliders: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4", grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    gear: "M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1",
    clock: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8v4l3 2", pomodoro: "M12 6a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M12 6V3M9 3h6M12 13.5l3-3",
    system: "M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4",
    weather: "M8 18a4 4 0 0 1 0-8a5.5 5.5 0 0 1 10.5 1.5A3.3 3.3 0 0 1 17.5 18z", calendar: "M5 6h14v14H5zM5 10h14M9 3v4M15 3v4",
    countdown: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9",
    "sticky-notes": "M5 5h14v9l-5 5H5zM14 19v-5h5", todo: "M4 7l2 2 3-4M4 17l2 2 3-4M12 7h8M12 17h8",
    stopwatch: "M12 6a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M10 3h4M12 3v3M12 13.5V9.5M18 7l1.5-1.5",
    habits: "M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM4 16h4v4H4zM14 17l2 2 4-5",
    f1: "M5 21V4M5 4h13l-2.5 4L18 12H5", football: "M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 8.5l3.3 2.4-1.3 3.9h-4l-1.3-3.9z",
    cricket: "M14 4l6 6-8.5 8.5-6-6zM8.5 15.5L4 20M17 17a2 2 0 1 0 .01 0", notch: "M4 5h16M8 5v2a3 3 0 0 0 3 3h2a3 3 0 0 0 3-3V5"
  };
  const icon = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name] || PATHS.grid}"/></svg>`;

  // ============================================================
  // widgets
  // ============================================================
  function get(id) {
    const def = REGISTRY.find(d => d.id === id);
    if (!def) return null;
    const st = states[id] || {};
    return Object.assign({ id, def, name: def.name, desc: def.description, docked: !!def.docked,
      on: !!st.active, pinned: !!st.pinned }, MG.meta(id));
  }
  const widgets = () => REGISTRY.map(d => get(d.id));
  const list = (filter, query) => MG.filterWidgets(REGISTRY, states, filter, query).map(d => get(d.id));
  const count = () => widgets().filter(w => w.on).length;
  const settings = (id) => saved[id] || REGISTRY.find(d => d.id === id).merge({});

  // ============================================================
  // previews: drawn at one size, then zoomed to fit their box
  // ============================================================
  function preview(id) {
    const S = settings(id);
    const node = document.getElementById("p-" + id).content.firstElementChild.cloneNode(true);
    const look = MG.previewLook(S, darkQuery.matches);
    if (MG.compactLayout(S)) node.classList.add("compact");
    node.classList.add("sk-" + look.skin);
    if (S.theme !== "custom") node.classList.add("sk-own");     // the theme may paint its own background
    node.style.setProperty("--h", MG.meta(id).hue);
    node.style.setProperty("--pc", MG.meta(id).color);
    node.style.fontFamily = look.font;
    if (!node.classList.contains("pill")) node.style.setProperty("--wr", look.radius + "px");
    const vars = { wbg: look.bg, wfg: look.fg, wac: look.accent, wacfg: look.accentFg, walpha: look.alpha, wfw: look.weight };
    if (!node.classList.contains("note")) {       // sticky notes keep their paper color
      for (const [k, v] of Object.entries(vars)) node.style.setProperty("--" + k, v);
    }
    return node;
  }

  function fit(box) {
    const node = box.firstElementChild;
    if (!node || !box.clientWidth) return;
    node.style.zoom = 1;
    node.style.zoom = MG.previewZoom(
      { width: box.clientWidth, height: box.clientHeight },
      { width: node.offsetWidth, height: node.offsetHeight },
      Number(box.dataset.max || 1.5),
      box.dataset.sized ? settings(box.dataset.w).scale : 0);
  }
  const watcher = new ResizeObserver(entries => entries.forEach(e => fit(e.target)));

  // Put a live preview in `box`. opts: max zoom; sized = follow the Size setting.
  function mount(box, id, opts) {
    const o = opts || {};
    box.dataset.w = id;
    if (o.max) box.dataset.max = o.max;
    if (o.sized) box.dataset.sized = "1"; else delete box.dataset.sized;
    box.replaceChildren(preview(id));
    watcher.observe(box);
    fit(box);
  }

  function repaint(id) {
    for (const box of app.querySelectorAll(`[data-w="${id}"]`)) {
      if (box.dataset.real) { if (view.repaintReal) view.repaintReal(box, id); }
      else mount(box, id, { sized: !!box.dataset.sized });
    }
  }

  // ============================================================
  // actions
  // ============================================================
  async function call(command, args, failed) {
    try { return await invoke(command, args); }
    catch (err) { console.error("Deskly: " + failed + ":", err); return undefined; }
  }

  async function refreshStates() {
    const next = await call("get_widget_states", undefined, "failed to load widget states");
    if (next) states = next;
    render();
  }
  async function setActive(id, active) { await call("set_widget_active", { id, active }, "failed to toggle widget"); await refreshStates(); }
  async function setPinned(id, pinned) { await call("set_widget_pinned", { id, pinned }, "failed to pin widget"); await refreshStates(); }
  async function recenter(id) { await call("reset_widget_position", { id }, "failed to reset the widget position"); await refreshStates(); }
  const toggle = (id) => setActive(id, !get(id).on);
  const pin = (id) => { const w = get(id); if (!w.docked) return setPinned(id, !w.pinned); };

  // rebuilding a list drops keyboard focus, so put it back by data-key
  function keepFocus(container, rebuild) {
    const active = document.activeElement;
    const key = active && container.contains(active) ? active.dataset.f : null;
    rebuild();
    if (key) {
      const next = [...container.querySelectorAll("[data-f]")].find(b => b.dataset.f === key);
      if (next) next.focus({ preventScroll: true });
    }
  }

  // Add/remove, pin and reset-position buttons for the Customize screens.
  // cls: { button, main (not on the desktop yet), on (pinned) }
  function actions(container, id, cls) {
    const w = get(id);
    keepFocus(container, () => {
      container.textContent = "";
      const add = (key, html, extra, fn) => {
        const b = el(`<button class="${cls.button} ${extra || ""}" data-f="${key}">${html}</button>`);
        b.addEventListener("click", fn);
        container.append(b);
      };
      add("toggle", w.on ? "Remove from desktop" : "Add to desktop", w.on ? "" : cls.main, () => toggle(id));
      if (!w.docked) add("pin", icon("pin") + (w.pinned ? "Pinned" : "Pin to desktop"), w.pinned ? cls.on : "", () => pin(id));
      if (!w.docked && w.on) add("recenter", icon("recenter") + "Reset position", "", () => recenter(id));
    });
  }

  // ============================================================
  // Customize
  // ============================================================
  function settingsChanged(def, S) {
    saved[def.id] = S;
    repaint(def.id);
    if (view.settingsChanged) view.settingsChanged(def.id);
  }

  function open(id) {
    const w = get(id);
    if (!w) return;
    const panel = root.SettingsPanel.create(w.def, settings(id), settingsChanged);
    editing = { id, panel };
    app.classList.add("editing");
    view.editor(w, panel.el);
    render();
  }

  function close() {
    if (!editing) return;
    editing = null;
    app.classList.remove("editing");
    view.closeEditor();
    render();
  }

  function render() { if (view) view.render(); }

  // ============================================================
  // themes and app settings
  // ============================================================
  const theme = (def) => { themes[def.id] = def; };

  function setTheme(id) {
    const next = themes[MG.themeId(id)];
    if (view && view.destroy) view.destroy();
    watcher.disconnect();
    editing = null;
    app.className = "app t-" + next.id;
    app.textContent = "";
    activeTheme = next.id;
    view = next.mount(app);
    view.render();
    localStorage.setItem(THEME_KEY, next.id);
  }

  const dialog = document.getElementById("appSettings");
  const startup = dialog.querySelector("#startup");
  const startupNote = dialog.querySelector("#startupNote");

  function showStartup(info) {
    startup.checked = info.enabled;
    startup.disabled = !info.available;
    startupNote.textContent = info.available ? "Opens quietly in the tray when you sign in" : "Available in the installed app";
  }
  async function refreshStartup() {
    const info = await call("get_autostart", undefined, "failed to read the startup setting");
    if (info) showStartup(info);
  }
  startup.addEventListener("change", async () => {
    try { showStartup(await invoke("set_autostart", { enabled: startup.checked })); }
    catch (err) {
      console.error("Deskly: failed to change the startup setting:", err);
      await refreshStartup();
      startupNote.textContent = "Couldn't change this setting";
    }
  });

  function themeChoices() {
    const box = dialog.querySelector("#themes");
    keepFocus(box, () => {
      box.textContent = "";
      for (const id of MG.THEMES) {
        const t = themes[id];
        const b = el(`<button class="theme-choice${id === activeTheme ? " on" : ""}" data-f="${id}" aria-pressed="${id === activeTheme}"><b>${esc(t.name)}</b><span>${esc(t.blurb)}</span></button>`);
        b.addEventListener("click", () => { if (id !== activeTheme) { setTheme(id); themeChoices(); } });
        box.append(b);
      }
    });
  }

  // the theme of the widgets themselves (a widget can override it in Customize)
  function widgetThemeChoices() {
    const box = dialog.querySelector("#widgetThemes");
    const chosen = C.getAllSkin();
    keepFocus(box, () => {
      box.textContent = "";
      for (const id of C.SKIN_IDS) {
        const t = C.SKINS[id];
        const b = el(`<button class="theme-choice${id === chosen ? " on" : ""}" data-f="${id}" aria-pressed="${id === chosen}"><b>${esc(t.label)}</b><span>${esc(t.blurb)}</span></button>`);
        b.addEventListener("click", () => {
          if (id === C.getAllSkin()) return;
          useWidgetTheme(id);
          call("set_widget_theme", { theme: id }, "failed to change the widget theme");
        });
        box.append(b);
      }
    });
  }

  function useWidgetTheme(id) {
    C.setAllSkin(id);
    REGISTRY.forEach(d => repaint(d.id));
    render();
    if (dialog.open) widgetThemeChoices();
  }

  function appSettings() {
    themeChoices();
    widgetThemeChoices();
    refreshStartup();
    dialog.showModal();
  }
  dialog.querySelector("#releases").addEventListener("click", () => call("open_releases_page", undefined, "failed to open the releases page"));
  dialog.querySelector("#closeSettings").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });   // click outside

  // the button every theme shows somewhere to reach the dialog
  function gearButton(cls, label) {
    const b = el(`<button class="${cls}" title="Deskly settings and themes" aria-label="Deskly settings and themes">${icon("gear")}${label ? "<span>" + esc(label) + "</span>" : ""}</button>`);
    b.addEventListener("click", appSettings);
    return b;
  }

  // ============================================================
  // boot
  // ============================================================
  async function start() {
    let chosen = null;
    try { chosen = localStorage.getItem(THEME_KEY); } catch (err) { console.error("Deskly: failed to read the theme:", err); }

    // load everything first, so the theme never draws (or edits) default settings
    states = await call("get_widget_states", undefined, "failed to load widget states") || {};
    C.setAllSkin(await call("get_widget_theme", undefined, "failed to load the widget theme"));
    await Promise.all(REGISTRY.map(async (def) => {
      const raw = await call("get_widget_settings", { id: def.id }, "failed to load settings");
      saved[def.id] = def.merge(raw || {});
    }));
    setTheme(chosen);

    // a widget was closed/pinned from somewhere else (e.g. right-click on the widget)
    listen("widget-states", (e) => { states = e.payload || {}; render(); });

    // settings changed from the widget itself (e.g. the clock's 12h/24h switch)
    listen("widget-settings", (e) => {
      const p = e.payload;
      const def = p && REGISTRY.find(d => d.id === p.id);
      if (!def) return;
      const next = def.merge(p.settings);
      if (editing && editing.id === def.id) {
        if (!editing.panel.refresh(next)) return;
      }
      saved[def.id] = next;
      repaint(def.id);
    });

    listen("widget-theme", (e) => { if (e.payload !== C.getAllSkin()) useWidgetTheme(e.payload); });

    // "Auto" themed previews follow Windows
    darkQuery.addEventListener("change", render);
    // start-up can also be switched off in Task Manager while Deskly is running
    root.addEventListener("focus", refreshStartup);

    const version = root.__TAURI__.app && root.__TAURI__.app.getVersion;
    if (version) version().then(v => { dialog.querySelector("#version").textContent = "Deskly v" + v; }).catch(() => {});
  }

  root.Manager = {
    theme, start, setTheme, open, close, render, appSettings, gearButton,
    el, esc, icon, get, widgets, list, count, settings, preview, mount,
    toggle, setActive, pin, recenter, actions, keepFocus, invoke, listen,
    editingId: () => editing && editing.id
  };
})(window);
