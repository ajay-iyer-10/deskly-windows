/* Desktop: the window is a miniature of your screen. Widgets sit where they really
   are and can be dragged; the dock adds them; a panel beside it customizes them. */
(function (M, MG) {
  "use strict";
  M.theme({
    id: "desktop",
    name: "Desktop",
    blurb: "A miniature of your screen. Drag widgets where you want them.",
    mount(app) {
      app.append(...["hills", "top", "canvas", "tip", "dock", "insp", "lib"].map(k => M.el({
        hills: '<svg class="hills" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true"><path d="M0 150 C180 60 320 210 520 140 S860 60 1000 130 V300 H0Z" fill="#7f8fd0" opacity=".28"/><path d="M0 230 C220 150 420 280 640 210 S900 180 1000 220 V300 H0Z" fill="#39427e" opacity=".26"/></svg>',
        top: '<div class="top"><span class="chip glass brand"><img class="logo" src="shared/logo.svg" alt=""><span class="word">Deskly</span></span><span class="chip glass"><span class="dot"></span><span class="n"></span></span><span class="grow"></span></div>',
        canvas: '<div class="canvas"><div class="hint"></div></div>',
        tip: '<div class="tip glass" hidden></div>',
        dock: '<div class="dock glass"></div>',
        insp: '<div class="insp glass" hidden></div>',
        lib: '<div class="lib scroller" hidden></div>'
      }[k])));
      const q = (s) => app.querySelector(s);
      const canvas = q(".canvas"), dock = q(".dock"), insp = q(".insp"), lib = q(".lib"), tip = q(".tip"), top = q(".top");

      const libBtn = M.el(`<button class="chip btn">${M.icon("grid")}<span>All widgets</span></button>`);
      libBtn.addEventListener("click", openLibrary);
      top.append(libBtn, M.gearButton("chip btn"));

      let layout = null, dragging = false, fetchTimer = null, query = "";

      // ---------- the miniature ----------
      function fetchLayout() {
        clearTimeout(fetchTimer);
        fetchTimer = setTimeout(async () => {
          try { layout = await M.invoke("get_widget_layout"); }
          catch (err) { console.error("Deskly: failed to read the desktop layout:", err); return; }
          draw();
        }, 120);
      }

      function draw() {
        if (dragging) return;
        canvas.querySelectorAll(".placed").forEach(n => n.remove());
        const hint = q(".hint");
        hint.textContent = M.count() ? "Drag a widget to move it on your screen · click to customize" : "Your desktop is empty. Pick a widget from the dock below.";
        if (!layout || !canvas.clientWidth) return;
        const map = MG.screenMap(layout.area, canvas.clientWidth, canvas.clientHeight);
        let elsewhere = 0;
        for (const win of layout.widgets) {
          const w = M.get(win.id);
          if (!w || !w.on) continue;
          if (!MG.onScreen(layout.area, win)) { elsewhere++; continue; }
          const box = M.el(`<div class="placed${M.editingId() === w.id ? " sel" : ""}${w.docked ? " docked" : ""}" tabindex="0" data-f="${w.id}" aria-label="${M.esc(w.name)}"></div>`);
          const node = M.preview(w.id);
          const real = M.el(`<div data-w="${w.id}" data-real="1"></div>`);
          real.append(node);
          box.append(real);
          if (w.pinned) box.append(M.el(`<span class="flag" title="Pinned">${M.icon("pin")}</span>`));
          const at = map.toCanvas(win.x, win.y);
          box.style.left = at.x + "px";
          box.style.top = at.y + "px";
          canvas.append(box);
          node.style.zoom = Math.max(0.12, win.width * map.k / node.offsetWidth);
          drag(box, w, map);
        }
        if (elsewhere) hint.textContent = elsewhere + (elsewhere === 1 ? " widget is" : " widgets are") + " on another screen";
      }

      function drag(box, w, map) {
        box.addEventListener("keydown", (e) => { if (e.key === "Enter") M.open(w.id); });
        box.addEventListener("pointerdown", (e) => {
          if (e.button !== 0) return;
          const sx = e.clientX, sy = e.clientY, left = parseFloat(box.style.left), topPx = parseFloat(box.style.top);
          let moved = false;
          box.setPointerCapture(e.pointerId);
          const move = (m) => {
            if (w.docked || (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 5)) return;
            moved = dragging = true;
            box.style.left = Math.min(canvas.clientWidth - 20, Math.max(0, left + m.clientX - sx)) + "px";
            box.style.top = Math.min(canvas.clientHeight - 20, Math.max(0, topPx + m.clientY - sy)) + "px";
          };
          const up = async () => {
            box.removeEventListener("pointermove", move);
            box.removeEventListener("pointerup", up);
            box.removeEventListener("pointercancel", up);
            dragging = false;
            if (!moved) return M.open(w.id);
            const to = map.toScreen(parseFloat(box.style.left), parseFloat(box.style.top));
            try { await M.invoke("move_widget", { id: w.id, x: to.x, y: to.y }); }
            catch (err) { console.error("Deskly: failed to move the widget:", err); }
            fetchLayout();
          };
          box.addEventListener("pointermove", move);
          box.addEventListener("pointerup", up);
          box.addEventListener("pointercancel", up);
        });
      }

      // ---------- dock ----------
      function drawDock() {
        M.keepFocus(dock, () => {
          dock.textContent = "";
          for (const w of M.widgets()) {
            const b = M.el(`<button class="${w.on ? "on" : ""}${M.editingId() === w.id ? " sel" : ""}" data-f="${w.id}" aria-label="${M.esc((w.on ? "Customize " : "Add ") + w.name)}">${M.icon(w.id)}</button>`);
            b.addEventListener("click", async () => {
              tip.hidden = true;
              if (!M.get(w.id).on) await M.setActive(w.id, true);
              M.open(w.id);
            });
            b.addEventListener("mouseenter", () => { tip.textContent = M.get(w.id).on ? w.name : "Add " + w.name; tip.hidden = false; });
            b.addEventListener("mouseleave", () => { tip.hidden = true; });
            dock.append(b);
          }
        });
      }

      // ---------- all widgets ----------
      function openLibrary() {
        lib.hidden = false;
        lib.textContent = "";
        lib.append(
          M.el(`<div class="lh"><input type="search" placeholder="Search widgets" aria-label="Search widgets"><button class="ib" aria-label="Close">${M.icon("close")}</button></div>`),
          M.el('<div class="shelf"></div>'));
        const input = lib.querySelector("input");
        input.value = query;
        input.addEventListener("input", () => { query = input.value; drawShelf(); });
        lib.querySelector(".ib").addEventListener("click", () => { lib.hidden = true; });
        drawShelf();
        input.focus();
      }

      function drawShelf() {
        const shelf = lib.querySelector(".shelf");
        M.keepFocus(shelf, () => {
          shelf.textContent = "";
          const found = M.list("all", query);
          if (!found.length) shelf.append(M.el('<div class="none">No widgets match that search.</div>'));
          for (const w of found) {
            const it = M.el(`<div class="it"><button class="box" aria-label="Customize ${M.esc(w.name)}"></button><div class="l"><b>${M.esc(w.name)}</b><button class="add${w.on ? " on" : ""}" data-f="${w.id}">${w.on ? "Remove" : "Add"}</button></div></div>`);
            it.querySelector(".add").addEventListener("click", () => M.toggle(w.id));
            it.querySelector(".box").addEventListener("click", () => M.open(w.id));
            shelf.append(it);
            M.mount(it.querySelector(".box"), w.id, { max: 1 });
          }
        });
      }

      // ---------- inspector ----------
      function headerButtons() {
        const id = M.editingId();
        if (!id) return;
        const w = M.get(id), head = insp.querySelector(".ih-btns");
        M.keepFocus(head, () => {
          head.textContent = "";
          const add = (key, name, label, on, fn) => {
            const b = M.el(`<button class="ib${on ? " on" : ""}" data-f="${key}" title="${label}" aria-label="${label}">${M.icon(name)}</button>`);
            b.addEventListener("click", fn);
            head.append(b);
          };
          if (!w.docked && w.on) {
            add("pin", "pin", "Pin to desktop", w.pinned, () => M.pin(id));
            add("recenter", "recenter", "Reset position", false, () => M.recenter(id));
          }
          add("close", "close", "Close", false, M.close);
        });
        const rm = insp.querySelector(".rm");
        rm.textContent = w.on ? "Remove from desktop" : "Add to desktop";
      }

      const sizes = new ResizeObserver(() => draw());
      sizes.observe(canvas);
      const unlisten = M.listen("widget-layout", fetchLayout);

      return {
        render() {
          q(".n").textContent = M.count() + " on your desktop";
          drawDock();
          if (!lib.hidden) drawShelf();
          headerButtons();
          draw();
          fetchLayout();
        },
        editor(w, panel) {
          lib.hidden = true;
          tip.hidden = true;
          insp.hidden = false;
          insp.textContent = "";
          insp.append(
            M.el(`<div class="ih">${M.icon(w.id)}<b>${M.esc(w.name)}</b><span class="ih-btns"></span></div>`),
            M.el('<div class="ibody scroller"><div class="mini"></div></div>'));
          const rm = M.el('<button class="rm"></button>');
          rm.addEventListener("click", () => M.toggle(w.id));
          insp.querySelector(".ibody").append(panel, rm);
          M.mount(insp.querySelector(".mini"), w.id, { max: 1 });
        },
        closeEditor() { insp.hidden = true; insp.textContent = ""; },
        repaintReal: () => draw(),
        settingsChanged: () => fetchLayout(),      // the widget's window may have changed size
        destroy() {
          clearTimeout(fetchTimer);
          sizes.disconnect();
          unlisten.then(off => off && off());
        }
      };
    }
  });
})(window.Manager, window.ManagerShared);
