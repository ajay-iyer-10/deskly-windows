/* Neon Vice: a sunset banner over a grid of switches, with the chosen widget beside it. */
(function (M) {
  "use strict";
  const PALM = "M-3 0C0-40 4-70 12-98L18-96C11-66 8-36 7 0ZM15-97C-5-118-30-112-44-92C-22-102-4-101 15-92ZM15-97C8-124-14-134-36-128C-12-124 2-112 11-94ZM15-97C28-122 52-126 68-112C46-114 30-106 19-92ZM15-97C38-106 58-96 66-74C48-90 32-93 16-90ZM15-97C16-118 26-134 44-140C30-126 24-112 20-95Z";
  const palm = (at) => `<path d="${PALM}" transform="${at}"/>`;
  const SKYLINE = `<svg viewBox="0 0 1000 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="vice-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe38a"/><stop offset="1" stop-color="#ff4f9e"/></linearGradient>
      <mask id="vice-stripes"><rect width="1000" height="190" fill="#fff"/><path d="M0 122h1000v3H0zM0 137h1000v5H0zM0 153h1000v7H0z"/></mask></defs>
    <circle cx="640" cy="128" r="78" fill="url(#vice-sun)" mask="url(#vice-stripes)"/>
    <g fill="#240b3f"><rect y="168" width="1000" height="22"/>${palm("translate(790 172) scale(1.15)")}${palm("translate(880 172) scale(.85)")}${palm("translate(470 172) scale(-.75 .75)")}</g></svg>`;
  const FILTERS = [["all", "All"], ["active", "On desktop"], ["Time", "Time"], ["Focus", "Focus"], ["Info", "Info"], ["Sport", "Sport"]];

  M.theme({
    id: "vice",
    name: "Neon Vice",
    blurb: "Sunset neon, palm trees and glowing switches.",
    mount(app) {
      const hero = M.el(`<div class="hero">${SKYLINE}
        <span class="brand"><img class="logo" src="shared/logo.svg" alt="">deskly</span>
        <div class="right"><span class="tally"></span></div><h1></h1></div>`);
      const main = M.el(`<div class="main">
        <div class="home scroller"><div class="tools"><input type="search" placeholder="Search widgets" aria-label="Search widgets"><span class="filters"></span></div><div class="tiles"></div></div>
        <aside class="side scroller"></aside></div>`);
      app.append(hero, main);
      hero.querySelector(".right").append(M.gearButton("round"));
      const filters = main.querySelector(".filters"), tiles = main.querySelector(".tiles"), side = main.querySelector(".side");
      const dark = window.matchMedia("(prefers-color-scheme: dark)");
      let filter = "all", query = "", sel = M.widgets()[0].id;
      main.querySelector("input").addEventListener("input", (e) => { query = e.target.value; view.render(); });

      function drawHero() {
        hero.querySelector(".tally").textContent = M.count() + " on your desktop";
        hero.querySelector("h1").textContent = dark.matches ? "Your desktop, after dark" : "Your desktop, in the sun";
      }

      function drawTiles() {
        M.keepFocus(filters, () => {
          filters.textContent = "";
          for (const [id, label] of FILTERS) {
            const b = M.el(`<button class="${id === filter ? "on" : ""}" data-f="${id}" aria-pressed="${id === filter}">${label}</button>`);
            b.addEventListener("click", () => { filter = id; view.render(); });
            filters.append(b);
          }
        });
        M.keepFocus(tiles, () => {
          tiles.textContent = "";
          const found = M.list(filter, query);
          if (!found.length) tiles.append(M.el('<div class="none">No widgets here.</div>'));
          for (const w of found) {
            const tile = M.el(`<div class="tile${w.id === sel ? " sel" : ""}">
              <button class="pick" data-f="${w.id}-pick" title="${M.esc(w.desc)}">${M.icon(w.id)}<b>${M.esc(w.name)}</b></button>
              <button class="sw${w.on ? " on" : ""}" role="switch" aria-checked="${w.on}" data-f="${w.id}-sw" aria-label="${M.esc(w.name)} on desktop"></button></div>`);
            tile.querySelector(".pick").addEventListener("click", () => M.open(w.id));
            tile.querySelector(".sw").addEventListener("click", () => M.toggle(w.id));
            tiles.append(tile);
          }
        });
      }

      // the side panel: a preview of the chosen widget, or Customize once opened
      function drawSide() {
        const w = M.get(sel);
        side.textContent = "";
        side.append(M.el(`<h2>${M.esc(w.name)}</h2>`), M.el('<div class="stage"><div class="box"></div></div>'), M.el(`<p>${M.esc(w.desc)}.</p>`), M.el('<div class="acts"></div>'));
        const edit = M.el(`<button class="act" data-f="customize">${M.icon("sliders")}Customize</button>`);
        edit.addEventListener("click", () => M.open(sel));
        M.actions(side.querySelector(".acts"), sel, { button: "act", main: "main", on: "on" });
        side.querySelector(".acts").append(edit);
        M.mount(side.querySelector(".box"), sel, { max: 1.4 });
      }

      const view = {
        render() {
          drawHero();
          drawTiles();
          if (M.editingId()) M.actions(side.querySelector(".acts"), M.editingId(), { button: "act", main: "main", on: "on" });
          else drawSide();
        },
        editor(w, panel) {
          sel = w.id;
          side.textContent = "";
          side.append(
            M.el(`<div class="bar"><button class="act back">${M.icon("back")}Done</button><h2>${M.esc(w.name)}</h2></div>`),
            M.el('<div class="stage"><div class="box"></div></div>'),
            M.el('<div class="acts"></div>'),
            panel);
          side.querySelector(".back").addEventListener("click", M.close);
          M.mount(side.querySelector(".box"), w.id, { max: 1.4, sized: true });
        },
        closeEditor() { side.textContent = ""; },
        destroy() { dark.removeEventListener("change", drawHero); }
      };
      dark.addEventListener("change", drawHero);
      return view;
    }
  });
})(window.Manager);
