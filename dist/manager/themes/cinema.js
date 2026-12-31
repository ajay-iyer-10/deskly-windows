/* Cinema: one widget at a time, large, on a color of its own. */
(function (M) {
  "use strict";
  M.theme({
    id: "cinema",
    name: "Cinema",
    blurb: "One widget at a time, large and centre stage.",
    mount(app) {
      const top = M.el('<div class="top"><span class="brand"><img class="logo" src="shared/logo.svg" alt="">deskly</span><span class="right"><span class="tally"></span></span></div>');
      const title = M.el('<div class="title"><h1></h1><p></p></div>');
      const stage = M.el('<div class="stage"></div>');
      const acts = M.el('<div class="acts"></div>');
      const strip = M.el('<div class="strip"></div>');
      const drawer = M.el('<div class="drawer" hidden></div>');
      app.append(top, title, stage, acts, strip, drawer);
      top.querySelector(".right").append(M.gearButton("x1"));
      const ids = M.widgets().map(w => w.id);
      let at = 0;
      const idAt = (d) => ids[(at + d + ids.length) % ids.length];

      function go(i) {
        at = (i + ids.length) % ids.length;
        if (M.editingId()) M.open(idAt(0));
        else view.render();
      }

      function drawStage() {
        stage.textContent = "";
        for (const [d, cls, max] of [[-1, "side l", 0.8], [1, "side r", 0.8], [0, "mid", 1.7]]) {
          const slot = M.el(`<div class="slot ${cls}"><div class="box"></div></div>`);
          if (d) slot.addEventListener("click", () => go(at + d));
          stage.append(slot);
          M.mount(slot.firstElementChild, idAt(d), { max, sized: !d });
        }
        for (const [d, cls, label] of [[-1, "l", "Previous widget"], [1, "r", "Next widget"]]) {
          const b = M.el(`<button class="arrow ${cls}" data-f="${cls}" aria-label="${label}">${M.icon("back")}</button>`);
          b.addEventListener("click", () => go(at + d));
          stage.append(b);
        }
      }

      function keys(e) {
        if (document.querySelector("dialog[open]") || (e.target.closest && e.target.closest("input, select, .drawer"))) return;
        if (e.key === "ArrowLeft") go(at - 1);
        if (e.key === "ArrowRight") go(at + 1);
      }
      document.addEventListener("keydown", keys);

      const view = {
        render() {
          if (M.editingId()) at = ids.indexOf(M.editingId());
          const w = M.get(idAt(0));
          app.style.setProperty("--h", w.hue);
          title.querySelector("h1").textContent = w.name;
          title.querySelector("p").textContent = w.desc;
          top.querySelector(".tally").textContent = M.count() + " on your desktop";
          M.keepFocus(stage, drawStage);
          M.actions(acts, w.id, { button: "pill", main: "main", on: "on" });
          const tune = M.el(`<button class="pill" data-f="tune">${M.icon("sliders")}Customize</button>`);
          tune.addEventListener("click", () => M.open(w.id));
          acts.firstElementChild.after(tune);
          M.keepFocus(strip, () => {
            strip.textContent = "";
            ids.forEach((id, i) => {
              const x = M.get(id);
              const b = M.el(`<button class="thumb${x.on ? " on" : ""}${i === at ? " sel" : ""}" data-f="${id}" aria-label="${M.esc(x.name)}">${M.icon(id)}<span>${M.esc(x.name)}</span></button>`);
              b.addEventListener("click", () => go(i));
              strip.append(b);
            });
          });
          strip.children[at].scrollIntoView({ block: "nearest", inline: "nearest" });
        },
        editor(w, panel) {
          drawer.hidden = false;
          drawer.textContent = "";
          drawer.append(
            M.el(`<div class="dh"><span>Customize ${M.esc(w.name)}</span><button class="x1" aria-label="Close">${M.icon("close")}</button></div>`),
            M.el('<div class="body scroller"></div>'));
          drawer.querySelector(".x1").addEventListener("click", M.close);
          drawer.querySelector(".body").append(panel);
        },
        closeEditor() { drawer.hidden = true; drawer.textContent = ""; },
        destroy() { document.removeEventListener("keydown", keys); app.style.removeProperty("--h"); }
      };
      return view;
    }
  });
})(window.Manager);
