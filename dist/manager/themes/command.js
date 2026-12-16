/* Command: a keyboard-first list, with the selected widget beside it. */
(function (M) {
  "use strict";
  M.theme({
    id: "command",
    name: "Command",
    blurb: "A fast, keyboard-first list.",
    mount(app) {
      const cmd = M.el(`<div class="cmd"><img class="logo" src="shared/logo.svg" alt="">${M.icon("search")}<input type="search" placeholder="Search widgets" aria-label="Search widgets"><span class="tally"></span></div>`);
      const main = M.el('<div class="main"><div class="list scroller"></div><div class="detail"></div></div>');
      const hints = M.el('<div class="hints"><span><kbd>↑↓</kbd> choose</span><span><kbd>Enter</kbd> add or remove</span><span><kbd>Ctrl P</kbd> pin</span><span><kbd>Esc</kbd> back</span></div>');
      app.append(cmd, main, hints);
      cmd.append(M.gearButton("gear"));
      const listEl = main.querySelector(".list"), detail = main.querySelector(".detail"), input = cmd.querySelector("input");
      let query = "", sel = M.widgets()[0].id;

      const shown = () => {
        const found = M.list("all", query);
        return found.filter(w => w.on).concat(found.filter(w => !w.on));
      };

      function choose(id, open) {
        sel = id;
        if (open) app.classList.add("open");   // narrow window: the widget opens over the list
        M.open(id);
      }

      function drawList() {
        M.keepFocus(listEl, () => {
          listEl.textContent = "";
          const items = shown();
          if (!items.length) {
            const none = M.el('<div class="none"></div>');
            none.textContent = "Nothing matches “" + query + "”";
            listEl.append(none);
          }
          let group;
          for (const w of items) {
            const g = w.on ? "On your desktop" : "Available";
            if (g !== group) listEl.append(M.el(`<div class="grp">${group = g}</div>`));
            const it = M.el(`<button class="item${w.on ? " on" : ""}${w.id === sel ? " sel" : ""}" data-f="${w.id}"><span class="ico">${M.icon(w.id)}</span><b>${M.esc(w.name)}<small>${M.esc(w.desc)}</small></b><span class="state">${w.pinned ? M.icon("pin") : ""}<i></i></span></button>`);
            it.addEventListener("click", () => choose(w.id, true));
            it.addEventListener("dblclick", () => M.toggle(w.id));
            listEl.append(it);
          }
        });
        const on = listEl.querySelector(".sel");
        if (on) on.scrollIntoView({ block: "nearest" });
      }

      input.addEventListener("input", () => {
        query = input.value;
        const items = shown();
        if (items.length && !items.some(w => w.id === sel)) choose(items[0].id, false);
        else drawList();
      });

      function keys(e) {
        if (document.querySelector("dialog[open]")) return;
        if (e.key === "Escape") { app.classList.remove("open"); return; }
        if (e.ctrlKey && e.key.toLowerCase() === "p") { e.preventDefault(); M.pin(sel); return; }
        if (e.target.closest && e.target.closest(".detail, .cmd button")) return;   // the panel keeps its own keys
        const items = shown(), i = items.findIndex(w => w.id === sel);
        if ((e.key === "ArrowDown" || e.key === "ArrowUp") && items.length) {
          e.preventDefault();
          choose(items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].id, false);
        } else if (e.key === "Enter" && i >= 0) {
          e.preventDefault();
          M.toggle(sel);
        }
      }
      document.addEventListener("keydown", keys);
      queueMicrotask(() => { M.open(sel); input.focus(); });

      return {
        render() {
          cmd.querySelector(".tally").textContent = M.count() + " on desktop";
          drawList();
          if (M.editingId()) M.actions(detail.querySelector(".acts"), M.editingId(), { button: "btn", main: "main-act", on: "on" });
        },
        editor(w, panel) {
          sel = w.id;
          detail.textContent = "";
          detail.append(
            M.el('<div class="view"><div class="box"></div></div>'),
            M.el(`<div class="dh"><button class="btn closer" aria-label="Back to the list">${M.icon("back")}</button><h2>${M.esc(w.name)}</h2><span class="acts"></span></div>`),
            M.el('<div class="dbody scroller"></div>'));
          detail.querySelector(".closer").addEventListener("click", () => app.classList.remove("open"));
          detail.querySelector(".dbody").append(panel);
          M.mount(detail.querySelector(".view .box"), w.id, { max: 1.5, sized: true });
        },
        closeEditor() { detail.textContent = ""; },
        destroy() { document.removeEventListener("keydown", keys); }
      };
    }
  });
})(window.Manager);
