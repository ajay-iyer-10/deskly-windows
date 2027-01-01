/* The Customize panel, built from a widget's schema in widget-registry.js.
   Shared by every manager theme: a theme only decides where the panel goes.
   SettingsPanel.create(def, S, onChange) -> { el, refresh(S), sync() } */
(function (root_) {
  "use strict";
  const CS = window.ClockShared;          // used by the cities editor
  const WX = window.WeatherShared;        // used by the place search
  const FB = window.FootballShared;       // used by the team and league search
  const CK = window.CricketShared;        // used by the team and series picker
  const MG = window.ManagerShared;
  const { invoke } = window.__TAURI__.core;
  const esc = (s) => window.WidgetCommon.escapeHtml(s);
  const zones = CS.allTimeZones();

  // one panel at a time; these point at the one on screen
  let root = null, current = null, onChange = () => {};
  let lastLocalPatch = 0;

  function elFrom(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  const SWATCHES = ["#00e58c", "#4da3ff", "#b18cff", "#ff7a66", "#ffc14d"];

  function labelHtml(f) {
    return `<span class="lbl">${esc(f.label)}${f.sub ? `<span class="sub">${esc(f.sub)}</span>` : ""}</span>`;
  }

  function fieldEl(f) {
    switch (f.type) {
      case "seg":
        return elFrom(`<div class="field">${labelHtml(f)}<div class="seg" data-key="${f.key}">${
          f.options.map((o, i) => `<button data-i="${i}">${esc(o.label)}</button>`).join("")}</div></div>`);
      case "toggle":
        return elFrom(`<div class="field">${labelHtml(f)}<input type="checkbox" data-key="${f.key}" /></div>`);
      case "select":
        return elFrom(`<div class="field">${labelHtml(f)}<select data-key="${f.key}">${
          f.options.map((o, i) => `<option value="${i}">${esc(o.label)}</option>`).join("")}</select></div>`);
      case "range":
        return elFrom(`<div class="field">${labelHtml(f)}<div class="range"><input type="range" data-key="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}" /><span class="val" data-val="${f.key}"></span></div></div>`);
      case "text":
        return elFrom(`<div class="field">${labelHtml(f)}<input type="text" data-key="${f.key}" placeholder="${esc(f.placeholder || "")}" /></div>`);
      case "datetime":
        return elFrom(`<div class="field">${labelHtml(f)}<input type="datetime-local" data-key="${f.key}" max="9999-12-31T23:59" /></div>`);
      case "note":
        return elFrom(`<div class="msg info">${esc(f.text)}</div>`);
      case "football-favs":
        return elFrom(`<div>
          <div class="field"><span class="lbl">Favourite teams<span class="sub" data-fav-count="favTeams">None yet</span></span></div>
          <div data-fav-list="favTeams"></div>
          <div class="add-row">
            <input type="text" data-fav-input="favTeams" placeholder="Search a team, e.g. Arsenal or India" />
            <button data-fav-search="favTeams">Search</button>
          </div>
          <div data-fav-results="favTeams" style="margin-top:8px"></div>
          <div class="field"><span class="lbl">Favourite leagues<span class="sub" data-fav-count="favLeagues">None yet</span></span></div>
          <div data-fav-list="favLeagues"></div>
          <div class="add-row">
            <input type="text" data-fav-input="favLeagues" placeholder="Filter leagues, e.g. Champions" />
          </div>
          <div data-fav-results="favLeagues" style="margin-top:8px"></div>
          <div class="msg info" data-fav-msg>Team search needs an internet connection. Favourites go to the top of the widget and trigger Notch alerts.</div></div>`);
      case "cricket-favs":
        return elFrom(`<div>
          <div class="field"><span class="lbl">Favourite teams<span class="sub" data-ck-count="favTeams">None yet</span></span></div>
          <div data-ck-list="favTeams"></div>
          <div class="add-row">
            <input type="text" data-ck-input="favTeams" placeholder="Search a team, e.g. India or Mumbai" />
            <button data-ck-search>Search</button>
          </div>
          <div data-ck-results="favTeams" style="margin-top:8px"></div>
          <div class="field"><span class="lbl">Favourite series<span class="sub" data-ck-count="favSeries">None yet</span></span></div>
          <div data-ck-list="favSeries"></div>
          <div class="add-row">
            <input type="text" data-ck-input="favSeries" placeholder="Filter series being played, e.g. Ashes" />
          </div>
          <div data-ck-results="favSeries" style="margin-top:8px"></div>
          <div class="msg info" data-ck-msg>Favourites go to the top of the widget and trigger Notch alerts. Searching and the current series list need an internet connection.</div></div>`);
      case "color":
        return elFrom(`<div class="field">${labelHtml(f)}<div class="colors">${
          f.allowAuto ? `<button class="auto" data-auto="${f.key}">Auto</button>` : ""}${
          SWATCHES.map(c => `<button class="swatch" data-swatch="${f.key}" data-color="${c}" style="background:${c}" title="${c}" aria-label="Color ${c}"></button>`).join("")
          }<input type="color" data-key="${f.key}" title="Pick any color" /></div></div>`);
      case "colorpair":
        return elFrom(`<div class="field">${labelHtml(f)}<div class="colors">${
          f.keys.map((k, i) => `<span>${esc(f.names[i])}</span><input type="color" data-key="${k}" />`).join("")}</div></div>`);
      case "place":
        return elFrom(`<div>
          <div class="field"><span class="lbl">Current location<span class="sub" data-place-current>Not set</span></span>
            <button data-place-clear>Clear</button></div>
          <div class="add-row">
            <input type="text" data-place-input placeholder="Search a city, e.g. Tokyo" />
            <button data-place-search>Search</button>
          </div>
          <div data-place-results style="margin-top:8px"></div>
          <div class="msg info" data-place-msg>Weather data by Open-Meteo.com. Deskly sends it only the coordinates of the place you pick. No account or API key.</div></div>`);
      case "events-admin":
        return elFrom(`<div>
          <div class="field"><span class="lbl">Saved events<span class="sub" data-ev-count>0 events</span></span>
            <button data-ev-clear>Delete all events…</button></div>
          <div class="msg info">Add and edit events on the widget itself. "Reset to defaults" never deletes your events.</div></div>`);
      case "cities":
        return elFrom(`<div>
          <div class="field"><span class="lbl">Your location label<span class="sub">Blank uses your time zone's city</span></span>
            <input type="text" data-key="${f.labelKey}" placeholder="e.g. Thane" /></div>
          <div data-cities-list></div>
          <div class="add-row">
            <input type="text" data-cities-input list="tzlist" placeholder="Add a city, e.g. Tokyo or Europe/Paris" />
            <datalist id="tzlist">${zones.map(z => `<option value="${esc(z)}"></option>`).join("")}</datalist>
            <button data-cities-add>Add</button>
          </div>
          <div class="msg" data-cities-msg></div></div>`);
    }
    return elFrom("<div></div>");
  }

  function buildPanel() {
    const body = root.querySelector(".panel-body");
    body.textContent = "";
    const groups = MG.settingsGroups(current.def.schema);
    for (const name of ["widget", "look"]) {
      const pane = elFrom(`<div data-tab="${name}"></div>`);
      for (const sec of groups[name]) {
        const s = elFrom(`<section><h2>${esc(sec.title)}</h2></section>`);
        for (const f of sec.fields) {
          const el = fieldEl(f);
          if (f.key) current.fields.set(f.key, f);
          (f.keys || []).forEach(k => current.fields.set(k, f));
          if (f.labelKey) current.fields.set(f.labelKey, { type: "text" });
          if (f.showIf) current.shows.push({ el, field: f });
          if (f.type === "cities") wireCities(el, f);
          if (f.type === "place") wirePlace(el, f);
          if (f.type === "football-favs") wireFavs(el);
          if (f.type === "cricket-favs") wireCricketFavs(el);
          if (f.type === "events-admin") wireEventsAdmin(el);
          s.appendChild(el);
        }
        if (sec.dimIf) current.dims.push({ el: s, section: sec });
        pane.appendChild(s);
      }
      body.appendChild(pane);
    }
  }

  // ---- send changes (coalesced to one call per animation frame) ----
  let pending = {}, flushQueued = false;
  function patch(obj) {
    Object.assign(current.S, obj);
    Object.assign(pending, obj);
    lastLocalPatch = performance.now();
    if (!flushQueued) {
      flushQueued = true;
      const id = current.def.id;
      requestAnimationFrame(() => {
        flushQueued = false;
        const p = pending; pending = {};
        invoke("patch_widget_settings", { id, patch: p }).catch(console.error);
      });
    }
    refreshDerived();
    onChange(current.def);
  }

  function onClick(e) {
    if (!current) return;
    const auto = e.target.closest("[data-auto]");
    if (auto) { patch({ [auto.dataset.auto]: "auto" }); refreshUI(); return; }
    const swatch = e.target.closest("[data-swatch]");
    if (swatch) { patch({ [swatch.dataset.swatch]: swatch.dataset.color }); refreshUI(); return; }
    const b = e.target.closest(".seg[data-key] button");
    if (!b) return;
    const key = b.parentElement.dataset.key;
    const f = current.fields.get(key);
    patch({ [key]: f.options[Number(b.dataset.i)].v });
    refreshUI();
  }

  function onControl(e) {
    if (!current) return;
    const el = e.target;
    const key = el.dataset && el.dataset.key;
    if (!key || el.closest(".seg")) return;
    const f = current.fields.get(key);
    if (!f) return;
    if (el.type === "checkbox") patch({ [key]: el.checked });
    else if (el.type === "range") patch({ [key]: Number(el.value) });
    else if (el.tagName === "SELECT") patch({ [key]: f.options[Number(el.value)].v });
    else patch({ [key]: el.value });
    if (el.type === "color") refreshDerived();   // moves the Auto / swatch highlight
  }

  // ---- reflect state in the controls ----
  function accentHex(S) {
    const t = C_resolve(S);
    return "#" + t.accent.split(" ").map(n => Number(n).toString(16).padStart(2, "0")).join("");
  }
  const C_resolve = (S) => window.WidgetCommon.resolveTheme(S, false);

  function refreshDerived() {
    const S = current.S;
    for (const { el, field } of current.shows) el.hidden = !field.showIf(S);
    for (const { el, section } of current.dims) el.style.opacity = section.dimIf(S) ? 0.55 : 1;
    for (const v of root.querySelectorAll("[data-val]")) {
      const f = current.fields.get(v.dataset.val);
      v.textContent = S[v.dataset.val] + (f.unit || "");
    }
    for (const b of root.querySelectorAll("[data-auto]")) b.classList.toggle("on", S[b.dataset.auto] === "auto");
    for (const b of root.querySelectorAll("[data-swatch]")) b.classList.toggle("on", String(S[b.dataset.swatch]).toLowerCase() === b.dataset.color);
  }

  function refreshUI() {
    const S = current.S;
    for (const el of root.querySelectorAll("[data-key]")) {
      const key = el.dataset.key, f = current.fields.get(key);
      if (!f) continue;
      if (el.classList.contains("seg")) {
        f.options.forEach((o, i) => el.children[i].classList.toggle("on", String(o.v) === String(S[key])));
      } else if (el.type === "checkbox") el.checked = !!S[key];
      else if (el.type === "color") el.value = S[key] === "auto" ? accentHex(S) : S[key];
      else if (el.tagName === "SELECT") el.value = String(Math.max(0, f.options.findIndex(o => String(o.v) === String(S[key]))));
      else el.value = S[key] == null ? "" : S[key];
    }
    refreshDerived();
    renderCities();
    renderPlace();
    renderFavs();
    renderCricketFavs();
    renderEventsAdmin();
  }

  // ============================================================
  // cities editor (clock only)
  // ============================================================
  function wireCities(root) {
    const input = root.querySelector("[data-cities-input]");
    const add = () => {
      const found = CS.resolveCity(input.value, zones);
      if (!found) return setCityMsg("Couldn't find that city. Try a time zone like Asia/Tokyo.");
      if (current.S.cities.some(c => c.tz === found.tz && c.name === found.name)) return setCityMsg("Already in the list.");
      patch({ cities: current.S.cities.concat([found]) });
      input.value = "";
      renderCities();
    };
    root.querySelector("[data-cities-add]").addEventListener("click", add);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") add(); });
  }

  function setCityMsg(text, info) {
    const m = root.querySelector("[data-cities-msg]");
    if (!m) return;
    m.textContent = text;
    m.className = "msg" + (info ? " info" : "");
  }

  function renderCities() {
    const list = root.querySelector("[data-cities-list]");
    if (!list) return;
    const S = current.S;
    list.innerHTML = "";
    S.cities.forEach((c, i) => {
      const row = document.createElement("div");
      row.className = "city-item";
      const label = c.tz === "local" ? esc(CS.displayName(c, S)) + "<small>your location</small>" : `${esc(c.name)}<small>${esc(c.tz)}</small>`;
      row.innerHTML = `<span>${label}</span><span class="btns">
        <button data-act="up" ${i === 0 ? "disabled" : ""}>↑</button>
        <button data-act="down" ${i === S.cities.length - 1 ? "disabled" : ""}>↓</button>
        <button data-act="del">✕</button></span>`;
      row.querySelector(".btns").addEventListener("click", (e) => {
        const act = e.target.dataset.act;
        if (!act) return;
        const next = S.cities.slice();
        if (act === "del") next.splice(i, 1);
        if (act === "up" && i > 0) [next[i - 1], next[i]] = [next[i], next[i - 1]];
        if (act === "down" && i < next.length - 1) [next[i + 1], next[i]] = [next[i], next[i + 1]];
        patch({ cities: next });
        renderCities();
      });
      list.appendChild(row);
    });
    const full = S.cities.length >= CS.MAX_CITIES;
    root.querySelector("[data-cities-add]").disabled = full;
    root.querySelector("[data-cities-input]").disabled = full;
    setCityMsg(full ? `Maximum of ${CS.MAX_CITIES} cities` : "", true);
  }


  // ============================================================
  // place search (weather only): Open-Meteo geocoding
  // ============================================================
  let placeResults = [];

  function setPlaceMsg(text, isError) {
    const m = root.querySelector("[data-place-msg]");
    if (!m) return;
    m.textContent = text;
    m.className = "msg" + (isError ? "" : " info");
  }

  function renderPlace() {
    const cur = root.querySelector("[data-place-current]");
    if (!cur) return;
    cur.textContent = current.S.location ? WX.placeLabel(current.S.location) : "Not set";
    const list = root.querySelector("[data-place-results]");
    list.innerHTML = "";
    placeResults.forEach((p, i) => {
      const row = document.createElement("div");
      row.className = "city-item";
      row.innerHTML = `<span>${esc(p.name)}<small>${esc([p.admin1, p.country].filter(Boolean).join(", "))}</small></span><span class="btns"><button data-use="${i}">Use</button></span>`;
      list.appendChild(row);
    });
  }

  function wirePlace(root) {
    const input = root.querySelector("[data-place-input]");
    const search = async () => {
      const q = input.value.trim();
      if (q.length < 2) return setPlaceMsg("Type at least 2 letters.", true);
      setPlaceMsg("Searching…");
      try {
        const res = await fetch(WX.buildGeoUrl(q));
        placeResults = WX.parseGeo(await res.json());
        renderPlace();
        setPlaceMsg(placeResults.length ? "Pick the right one:" : "No matches. Try just the city name.", !placeResults.length);
      } catch (e) {
        setPlaceMsg("Couldn't search (" + (e && e.message ? e.message : e) + "). Check your connection.", true);
      }
    };
    root.querySelector("[data-place-search]").addEventListener("click", search);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") search(); });
    root.addEventListener("click", (e) => {
      const use = e.target.closest("[data-use]");
      if (use) {
        patch({ location: placeResults[Number(use.dataset.use)] });
        placeResults = []; input.value = "";
        renderPlace(); setPlaceMsg("Location set. The widget will load it in a moment.");
      } else if (e.target.closest("[data-place-clear]")) {
        patch({ location: null }); placeResults = []; renderPlace(); setPlaceMsg("");
      }
    });
  }


  // ============================================================
  // favourite teams and leagues (football only): ESPN team search, built-in league list
  // ============================================================
  const FAV_LISTS = [{ key: "favTeams" }, { key: "favLeagues" }];
  let teamResults = [];

  function setFavMsg(text, isError) {
    const m = root.querySelector("[data-fav-msg]");
    if (!m) return;
    m.textContent = text;
    m.className = "msg" + (isError ? "" : " info");
  }

  // the leagues matching what was typed (nothing typed: the first few)
  function leagueMatches(box) {
    const q = box.querySelector('[data-fav-input="favLeagues"]').value.trim().toLowerCase();
    return FB.LEAGUES.filter(l => !q || l.name.toLowerCase().includes(q) || l.slug.includes(q)).slice(0, 8);
  }

  function renderFavs() {
    const marker = root.querySelector("[data-fav-msg]");
    if (!marker) return;
    const box = marker.parentElement;
    for (const l of FAV_LISTS) {
      const chosen = current.S[l.key] || [];
      box.querySelector(`[data-fav-count="${l.key}"]`).textContent = chosen.length ? chosen.length + " of " + FB.MAX_FAVS : "None yet";
      const list = box.querySelector(`[data-fav-list="${l.key}"]`);
      list.innerHTML = "";
      chosen.forEach((c, i) => {
        const row = document.createElement("div");
        row.className = "city-item";
        row.innerHTML = `<span>${esc(c.name)}</span><span class="btns"><button data-fav-del="${l.key}" data-i="${i}">✕</button></span>`;
        list.appendChild(row);
      });
    }
    const rows = {
      favTeams: teamResults.map(r => ({ name: r.name, sub: r.leagueName || r.league, has: (current.S.favTeams || []).some(c => c.id === r.id) })),
      favLeagues: leagueMatches(box).map(r => ({ name: r.name, sub: "", has: (current.S.favLeagues || []).some(c => c.slug === r.slug) }))
    };
    for (const l of FAV_LISTS) {
      const full = (current.S[l.key] || []).length >= FB.MAX_FAVS;
      const out = box.querySelector(`[data-fav-results="${l.key}"]`);
      out.innerHTML = "";
      rows[l.key].forEach((r, i) => {
        const row = document.createElement("div");
        row.className = "city-item";
        row.innerHTML = `<span>${esc(r.name)}<small>${esc(r.sub)}</small></span><span class="btns"><button data-fav-add="${l.key}" data-i="${i}" ${r.has || full ? "disabled" : ""}>${r.has ? "Added" : "Add"}</button></span>`;
        out.appendChild(row);
      });
    }
  }

  function wireFavs(root) {
    const searchTeams = async () => {
      const q = FB.searchQuery(root.querySelector('[data-fav-input="favTeams"]').value);
      if (q.length < 3) return setFavMsg("Type at least 3 letters.", true);
      setFavMsg("Searching…");
      try {
        const res = await fetch(FB.teamSearchUrl(q));
        teamResults = FB.parseTeamSearch(await res.json());
        renderFavs();
        setFavMsg(teamResults.length ? "Pick the right one:" : "No teams found. Try a shorter name.", !teamResults.length);
      } catch (e) {
        setFavMsg("Couldn't search (" + (e && e.message ? e.message : e) + "). Check your connection.", true);
      }
    };
    root.querySelector("[data-fav-search]").addEventListener("click", searchTeams);
    root.querySelector('[data-fav-input="favTeams"]').addEventListener("keydown", (e) => { if (e.key === "Enter") searchTeams(); });
    root.querySelector('[data-fav-input="favLeagues"]').addEventListener("input", renderFavs);
    root.addEventListener("click", (e) => {
      const add = e.target.closest("[data-fav-add]"), del = e.target.closest("[data-fav-del]");
      if (add) {
        const key = add.dataset.favAdd, i = Number(add.dataset.i), chosen = current.S[key] || [];
        if (chosen.length >= FB.MAX_FAVS) return;
        if (key === "favTeams") {
          const r = teamResults[i];
          if (r && !chosen.some(c => c.id === r.id)) patch({ favTeams: chosen.concat([{ id: r.id, name: r.name, league: r.league }]) });
        } else {
          const r = leagueMatches(root)[i];
          if (r && !chosen.some(c => c.slug === r.slug)) patch({ favLeagues: chosen.concat([{ slug: r.slug, name: r.name }]) });
        }
        renderFavs();
      } else if (del) {
        const key = del.dataset.favDel, next = (current.S[key] || []).slice();
        next.splice(Number(del.dataset.i), 1);
        patch({ [key]: next });
        renderFavs();
      }
    });
  }

  // ============================================================
  // favourite teams and series (cricket only). Built-in picks work without a request;
  // ESPN's team search and its list of current series add to them.
  // ============================================================
  const CK_LISTS = ["favTeams", "favSeries"];
  let ckFound = [], ckCurrent = [];

  function setCkMsg(text, isError) {
    const m = root.querySelector("[data-ck-msg]");
    if (!m) return;
    m.textContent = text;
    m.className = "msg" + (isError ? "" : " info");
  }

  // what can be added to a list, given what has been typed
  function ckOptions(box, key) {
    const q = box.querySelector(`[data-ck-input="${key}"]`).value;
    const teams = key === "favTeams";
    const extra = teams ? ckFound : CK.filterByName(ckCurrent, q, 500);
    const builtIn = CK.filterByName(teams ? CK.TEAMS : CK.SERIES, q, teams ? 6 : 3);
    const seen = new Set();
    return (teams ? extra.concat(builtIn) : builtIn.concat(extra))
      .filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, 8);
  }

  function renderCricketFavs() {
    const marker = root.querySelector("[data-ck-msg]");
    if (!marker) return;
    const box = marker.parentElement;
    for (const key of CK_LISTS) {
      const chosen = current.S[key] || [];
      box.querySelector(`[data-ck-count="${key}"]`).textContent = chosen.length ? chosen.length + " of " + CK.MAX_FAVS : "None yet";
      const list = box.querySelector(`[data-ck-list="${key}"]`);
      list.textContent = "";
      chosen.forEach((c, i) => list.appendChild(ckRow(c.name, "✕", "ckDel", key, i, false)));
      const out = box.querySelector(`[data-ck-results="${key}"]`);
      out.textContent = "";
      ckOptions(box, key).forEach((r, i) => {
        const has = chosen.some(c => c.id === r.id);
        out.appendChild(ckRow(r.name, has ? "Added" : "Add", "ckAdd", key, i, has || chosen.length >= CK.MAX_FAVS));
      });
    }
  }

  function ckRow(name, label, action, key, i, disabled) {
    const row = document.createElement("div");
    row.className = "city-item";
    const text = document.createElement("span");
    text.textContent = name;
    const btns = document.createElement("span");
    btns.className = "btns";
    const b = document.createElement("button");
    b.textContent = label;
    b.dataset[action] = key;
    b.dataset.i = i;
    b.disabled = disabled;
    btns.appendChild(b);
    row.append(text, btns);
    return row;
  }

  function wireCricketFavs(root) {
    const input = root.querySelector('[data-ck-input="favTeams"]');
    const search = async () => {
      const q = CK.searchQuery(input.value);
      if (q.length < 3) return setCkMsg("Type at least 3 letters.", true);
      setCkMsg("Searching…");
      // the search fails now and then, so ask up to three times
      for (let attempt = 1; ; attempt++) {
        try {
          const res = await fetch(CK.teamSearchUrl(q));
          ckFound = CK.parseTeamSearch(await res.json());
          renderCricketFavs();
          return setCkMsg(ckFound.length ? "Pick the right one:" : "No teams found. Try a shorter name.", !ckFound.length);
        } catch (e) {
          if (attempt === 3) return setCkMsg("ESPN's team search isn't answering. The built-in teams still work; try again in a minute.", true);
          await new Promise((done) => setTimeout(done, 800));
        }
      }
    };
    root.querySelector("[data-ck-search]").addEventListener("click", search);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") search(); });
    input.addEventListener("input", () => { ckFound = []; renderCricketFavs(); });
    root.querySelector('[data-ck-input="favSeries"]').addEventListener("input", renderCricketFavs);
    root.addEventListener("click", (e) => {
      const add = e.target.closest("[data-ck-add]"), del = e.target.closest("[data-ck-del]");
      if (add) {
        const key = add.dataset.ckAdd, chosen = current.S[key] || [];
        const r = ckOptions(root, key)[Number(add.dataset.i)];
        if (!r || chosen.length >= CK.MAX_FAVS || chosen.some(c => c.id === r.id)) return;
        patch({ [key]: chosen.concat([{ id: r.id, name: r.name }]) });
        renderCricketFavs();
      } else if (del) {
        const key = del.dataset.ckDel, next = (current.S[key] || []).slice();
        next.splice(Number(del.dataset.i), 1);
        patch({ [key]: next });
        renderCricketFavs();
      }
    });
    ckFound = [];
    fetch(CK.seriesListUrl())
      .then((res) => res.json())
      .then((json) => { ckCurrent = CK.parseSeriesList(json); renderCricketFavs(); })
      .catch(() => setCkMsg("Couldn't load the current series. The built-in leagues still work.", true));
  }

  // ============================================================
  // saved events admin (calendar only)
  // ============================================================
  let evClearTimer = null;

  function renderEventsAdmin() {
    const c = root.querySelector("[data-ev-count]");
    if (!c) return;
    const n = (current.S.events || []).length;
    c.textContent = n === 1 ? "1 event" : n + " events";
    const btn = root.querySelector("[data-ev-clear]");
    btn.disabled = n === 0;
    btn.textContent = "Delete all events…";
  }

  function wireEventsAdmin(root) {
    const btn = root.querySelector("[data-ev-clear]");
    btn.addEventListener("click", () => {
      if (btn.dataset.armed !== "1") {          // first click arms it, second click confirms
        btn.dataset.armed = "1"; btn.textContent = "Click again to delete all";
        clearTimeout(evClearTimer);
        evClearTimer = setTimeout(() => { btn.dataset.armed = "0"; renderEventsAdmin(); }, 4000);
        return;
      }
      btn.dataset.armed = "0"; clearTimeout(evClearTimer);
      patch({ events: [], eventsRev: "manager-" + Date.now() });
      renderEventsAdmin();
    });
  }

  // ============================================================
  // tabs, reset and the public interface
  // ============================================================
  function showTab(name) {
    for (const b of root.querySelectorAll(".panel-tabs button")) b.classList.toggle("on", b.dataset.tab === name);
    for (const el of root.querySelector(".panel-body").children) el.hidden = el.dataset.tab !== name;
  }

  async function reset() {
    const target = current;
    lastLocalPatch = performance.now();
    const kept = target.def.preserve || [];
    await invoke("reset_widget_settings", { id: target.def.id, keep: kept });
    const keptValues = {};
    for (const k of kept) if (target.S[k] !== undefined) keptValues[k] = target.S[k];
    target.S = target.def.merge(keptValues);
    onChange(target.def, target.S);
    if (current === target) refreshUI();
  }

  function create(def, S, changed) {
    const el = elFrom(`<div class="panel">
      <div class="panel-tabs seg"><button data-tab="widget">Widget</button><button data-tab="look">Appearance</button></div>
      <div class="panel-body"></div>
      <button class="panel-reset">Reset to defaults</button>
    </div>`);
    root = el;
    current = { def, S, fields: new Map(), shows: [], dims: [] };
    onChange = (d, next) => changed(d, next || current.S);
    placeResults = []; teamResults = [];
    buildPanel();
    refreshUI();
    showTab("widget");

    const body = el.querySelector(".panel-body");
    body.addEventListener("click", onClick);
    body.addEventListener("input", onControl);
    body.addEventListener("change", onControl);
    el.querySelector(".panel-tabs").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) showTab(b.dataset.tab);
    });
    el.querySelector(".panel-reset").addEventListener("click", () => reset().catch(console.error));

    return {
      el,
      // settings changed somewhere else (e.g. on the widget itself)
      refresh(next) {
        if (root !== el || performance.now() - lastLocalPatch < 400) return false;   // our own echo
        current.S = next;
        refreshUI();
        return true;
      }
    };
  }

  root_.SettingsPanel = { create };
})(window);
