/* Deck: a hardware control panel. Each widget is a module with a screen and a switch. */
(function (M) {
  "use strict";
  const pad = (n) => String(n).padStart(2, "0");

  function rocker(w) {
    const b = M.el(`<button class="rock mono${w.on ? " on" : ""}" role="switch" aria-checked="${w.on}" data-f="${w.id}-rock" aria-label="${M.esc(w.name)} on desktop"><span>Off</span><span>On</span></button>`);
    b.addEventListener("click", () => M.toggle(w.id));
    return b;
  }
  function key(name, label, on, f, fn, text) {
    const b = M.el(`<button class="key${on ? " on" : ""}" data-f="${f}" title="${M.esc(label)}" aria-label="${M.esc(label)}">${M.icon(name)}${text ? `<span class="mono">${text}</span>` : ""}</button>`);
    b.addEventListener("click", fn);
    return b;
  }

  M.theme({
    id: "deck",
    name: "Deck",
    blurb: "A control panel with switches and status lights.",
    mount(app) {
      const head = M.el('<div class="head"><span class="brand"><img class="logo" src="shared/logo.svg" alt="">deskly</span><div class="lcd mono"><span class="lcd-t"></span><span class="leds"></span></div></div>');
      const bar = M.el('<div class="bar2"><input type="search" placeholder="SEARCH" aria-label="Search widgets"><span class="keys"></span></div>');
      const rack = M.el('<div class="rack scroller"></div>');
      const tune = M.el('<div class="tune" hidden></div>');
      app.append(head, bar, rack, tune);
      head.append(M.gearButton("key"));
      let filter = "all", query = "";
      bar.querySelector("input").addEventListener("input", (e) => { query = e.target.value; view.render(); });

      function drawRack() {
        head.querySelector(".lcd-t").textContent = `${pad(M.count())}/${pad(M.widgets().length)} on desktop`;
        const leds = head.querySelector(".leds");
        leds.textContent = "";
        for (const w of M.widgets()) leds.append(M.el(`<i class="${w.on ? "on" : ""}"></i>`));
        const keys = bar.querySelector(".keys");
        M.keepFocus(keys, () => {
          keys.textContent = "";
          for (const [id, label] of [["all", "All"], ["active", "On"], ["Time", "Time"], ["Focus", "Focus"], ["Info", "Info"], ["Sport", "Sport"]]) {
            const b = M.el(`<button class="key mono${id === filter ? " on" : ""}" data-f="${id}">${label}</button>`);
            b.addEventListener("click", () => { filter = id; view.render(); });
            keys.append(b);
          }
        });
        M.keepFocus(rack, () => {
          rack.textContent = "";
          const found = M.list(filter, query);
          if (!found.length) rack.append(M.el('<div class="none mono">No modules found</div>'));
          const all = M.widgets().map(w => w.id);
          for (const w of found) {
            const m = M.el(`<div class="mod${w.on ? " on" : ""}">
              <div class="cap mono"><span>${pad(all.indexOf(w.id) + 1)} · ${w.group}</span><span class="led"></span></div>
              <button class="screen" data-f="${w.id}-screen" aria-label="Customize ${M.esc(w.name)}" title="${M.esc(w.desc)}"><span class="box"></span></button>
              <h2>${M.esc(w.name)}</h2><div class="ctl"></div></div>`);
            const ctl = m.querySelector(".ctl");
            ctl.append(rocker(w), M.el('<span class="grow"></span>'));
            if (!w.docked) ctl.append(key("pin", "Pin to desktop", w.pinned, w.id + "-pin", () => M.pin(w.id)));
            ctl.append(key("sliders", "Customize " + w.name, false, w.id + "-tune", () => M.open(w.id)));
            m.querySelector(".screen").addEventListener("click", () => M.open(w.id));
            rack.append(m);
            M.mount(m.querySelector(".box"), w.id, { max: 1 });
          }
        });
      }

      function drawTune(id) {
        const w = M.get(id), top = tune.querySelector(".top-row"), acts = tune.querySelector(".acts");
        M.keepFocus(top, () => {
          top.textContent = "";
          const back = M.el(`<button class="key mono" data-f="back">${M.icon("back")} Rack</button>`);
          back.addEventListener("click", M.close);
          top.append(back, M.el(`<b class="name">${M.esc(w.name)}</b>`), rocker(w));
        });
        M.keepFocus(acts, () => {
          acts.textContent = "";
          if (!w.docked) acts.append(key("pin", "Pin to desktop", w.pinned, "pin", () => M.pin(id), w.pinned ? "Pinned" : "Pin"));
          if (!w.docked && w.on) acts.append(key("recenter", "Reset position", false, "recenter", () => M.recenter(id), "Reset position"));
        });
      }

      const view = {
        render() {
          if (M.editingId()) drawTune(M.editingId());
          else drawRack();
        },
        editor(w, panel) {
          tune.hidden = false;
          tune.textContent = "";
          tune.append(
            M.el('<div class="monitor"><div class="row top-row"></div><div class="screen"><div class="box"></div></div><div class="row acts"></div></div>'),
            M.el('<div class="board scroller"></div>'));
          tune.querySelector(".board").append(panel);
          M.mount(tune.querySelector(".box"), w.id, { max: 2.2, sized: true });
        },
        closeEditor() { tune.hidden = true; tune.textContent = ""; }
      };
      return view;
    }
  });
})(window.Manager);
