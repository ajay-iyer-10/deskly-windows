/* Poster: loud and playful, with thick outlines and color blocks. */
(function (M) {
  "use strict";
  const TALL = { clock: 170, pomodoro: 170, stopwatch: 180, countdown: 170, system: 150, weather: 250, calendar: 250, "sticky-notes": 140, todo: 180, habits: 200, f1: 200, football: 170, cricket: 170, notch: 110 };

  M.theme({
    id: "poster",
    name: "Poster",
    blurb: "Loud and playful, with color blocks and stickers.",
    mount(app) {
      const home = M.el(`<div class="home scroller">
        <div class="banner"><h1><img class="logo" src="shared/logo.svg" alt="">Deskly</h1><span class="n"></span></div>
        <div class="tools"><input type="search" placeholder="Find a widget" aria-label="Search widgets"><span class="cats"></span></div>
        <div class="wall"></div></div>`);
      const edit = M.el('<div class="edit" hidden></div>');
      app.append(home, edit);
      home.querySelector(".tools").append(M.gearButton("chunk", "Settings"));
      const cats = home.querySelector(".cats"), wall = home.querySelector(".wall");
      let filter = "all", query = "";
      home.querySelector("input").addEventListener("input", (e) => { query = e.target.value; view.render(); });

      function drawHome() {
        home.querySelector(".n").textContent = M.count() + " on your desk!";
        M.keepFocus(cats, () => {
          cats.textContent = "";
          for (const [id, label] of [["all", "All"], ["active", "On desktop"], ["Time", "Time"], ["Focus", "Focus"], ["Info", "Info"], ["Sport", "Sport"]]) {
            const b = M.el(`<button class="chunk${id === filter ? " pick" : ""}" data-f="${id}">${label}</button>`);
            b.addEventListener("click", () => { filter = id; view.render(); });
            cats.append(b);
          }
        });
        M.keepFocus(wall, () => {
          wall.textContent = "";
          const found = M.list(filter, query);
          if (!found.length) wall.append(M.el('<div class="none">NOTHING HERE.</div>'));
          for (const w of found) {
            const post = M.el(`<div class="post" style="--col:${w.color}">${w.on ? '<span class="sticker">ON!</span>' : ""}
              <button class="art" style="height:${TALL[w.id] || 170}px" data-f="${w.id}-art" aria-label="Customize ${M.esc(w.name)}"><span class="box"></span></button>
              <div class="about"><b>${M.esc(w.name)}</b><span>${M.esc(w.desc)}</span><div class="btns"></div></div></div>`);
            const btns = post.querySelector(".btns");
            const btn = (key, html, cls, label, fn) => {
              const b = M.el(`<button class="chunk ${cls}" data-f="${w.id}-${key}" title="${M.esc(label)}" aria-label="${M.esc(label)}">${html}</button>`);
              b.addEventListener("click", fn);
              btns.append(b);
            };
            btn("add", w.on ? "Remove" : "Add +", w.on ? "" : "add", (w.on ? "Remove " : "Add ") + w.name, () => M.toggle(w.id));
            if (!w.docked) btn("pin", M.icon("pin"), "sq" + (w.pinned ? " pick" : ""), "Pin to desktop", () => M.pin(w.id));
            btn("tune", M.icon("sliders"), "sq", "Customize " + w.name, () => M.open(w.id));
            post.querySelector(".art").addEventListener("click", () => M.open(w.id));
            wall.append(post);
            M.mount(post.querySelector(".box"), w.id, { max: 1.2 });
          }
        });
      }

      const view = {
        render() {
          if (M.editingId()) M.actions(edit.querySelector(".btns"), M.editingId(), { button: "chunk", main: "add", on: "pick" });
          else drawHome();
        },
        editor(w, panel) {
          edit.hidden = false;
          edit.style.setProperty("--col", w.color);
          edit.textContent = "";
          edit.append(
            M.el(`<div class="show"><button class="chunk">${M.icon("back")} Back</button><div class="box"></div></div>`),
            M.el(`<div class="form scroller"><h2>${M.esc(w.name)}</h2><div class="btns"></div></div>`));
          edit.querySelector(".show .chunk").addEventListener("click", M.close);
          edit.querySelector(".form").append(panel);
          M.mount(edit.querySelector(".show .box"), w.id, { max: 2.1, sized: true });
        },
        closeEditor() { edit.hidden = true; edit.textContent = ""; }
      };
      return view;
    }
  });
})(window.Manager);
