/* Showroom: an editorial gallery, with a full-page Customize view. */
(function (M) {
  "use strict";
  const SPAN = { clock: "wide", weather: "tall", calendar: "tall", f1: "tall", notch: "wide" };
  const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const word = (n) => NUM[n] || String(n);

  M.theme({
    id: "showroom",
    name: "Showroom",
    blurb: "An elegant gallery with a full-page editor.",
    mount(app) {
      const home = M.el(`<div class="home scroller">
        <div class="mast"><span class="brand"><img class="logo" src="shared/logo.svg" alt="">deskly</span><div class="right"><label class="find">${M.icon("search")}<input type="search" placeholder="Search widgets" aria-label="Search widgets"></label></div></div>
        <h1 class="hero serif"></h1><div class="cats"></div><div class="wall"></div></div>`);
      const studio = M.el('<div class="studio" hidden></div>');
      app.append(home, studio);
      home.querySelector(".right").append(M.gearButton("round"));
      const cats = home.querySelector(".cats"), wall = home.querySelector(".wall");
      let filter = "all", query = "";
      home.querySelector("input").addEventListener("input", (e) => { query = e.target.value; view.render(); });

      function drawHome() {
        const n = M.count(), total = M.widgets().length;
        home.querySelector(".hero").innerHTML = `Your desktop has ${word(n)} widget${n === 1 ? "" : "s"}. <em>Room for ${word(total - n)} more.</em>`;   // security-scan:ignore  (number words only)
        M.keepFocus(cats, () => {
          cats.textContent = "";
          for (const [id, label] of [["all", "All"], ["active", "On desktop"], ["Time", "Time"], ["Focus", "Focus"], ["Info", "Info"], ["Sport", "Sport"]]) {
            const b = M.el(`<button class="${id === filter ? "on" : ""}" data-f="${id}">${label}</button>`);
            b.addEventListener("click", () => { filter = id; view.render(); });
            cats.append(b);
          }
        });
        M.keepFocus(wall, () => {
          wall.textContent = "";
          const found = M.list(filter, query);
          if (!found.length) wall.append(M.el('<div class="none">No widgets here.</div>'));
          for (const w of found) {
            const card = M.el(`<div class="piece ${SPAN[w.id] || ""}" style="--h:${w.hue}">
              <button class="mat" data-f="${w.id}-open" aria-label="Customize ${M.esc(w.name)}"><span class="box"></span></button>
              <div class="cap"><div class="t"><b class="serif">${M.esc(w.name)}</b><span title="${M.esc(w.desc)}">${M.esc(w.desc)}</span></div>
              <button class="round${w.on ? " on" : ""}" data-f="${w.id}-add" title="${w.on ? "Remove from desktop" : "Add to desktop"}" aria-label="${w.on ? "Remove" : "Add"} ${M.esc(w.name)}">${M.icon(w.on ? "check" : "plus")}</button></div></div>`);
            card.querySelector(".mat").addEventListener("click", () => M.open(w.id));
            card.querySelector(".t").addEventListener("click", () => M.open(w.id));
            card.querySelector(".round").addEventListener("click", () => M.toggle(w.id));
            wall.append(card);
            M.mount(card.querySelector(".box"), w.id, { max: 1.35 });
          }
        });
      }

      const view = {
        render() {
          if (M.editingId()) M.actions(studio.querySelector(".acts"), M.editingId(), { button: "act", main: "main", on: "on" });
          else drawHome();
        },
        editor(w, panel) {
          studio.hidden = false;
          studio.style.setProperty("--h", w.hue);
          studio.textContent = "";
          studio.append(
            M.el(`<div class="stage"><button class="back">${M.icon("back")} All widgets</button><div class="box"></div></div>`),
            M.el(`<div class="side scroller"><h2 class="serif">${M.esc(w.name)}</h2><p>${M.esc(w.desc)}. Changes apply as you make them.</p><div class="acts"></div></div>`));
          studio.querySelector(".back").addEventListener("click", M.close);
          studio.querySelector(".side").append(panel);
          M.mount(studio.querySelector(".stage .box"), w.id, { max: 2.2, sized: true });
        },
        closeEditor() { studio.hidden = true; studio.textContent = ""; }
      };
      return view;
    }
  });
})(window.Manager);
