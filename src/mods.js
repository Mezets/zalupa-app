/* Моды ZalupaMusic: тема (CSS), скрипт и своя заставка в одном файле .zmmod.json.
   Формат и API — в mods/README.md. Встроенные моды приходят из mod-builtin.js (ZM_BUILTIN_MODS). */
(function () {
  "use strict";
  const KEY = "zm_mods";
  const ID_RE = /^[a-z0-9][a-z0-9_-]{1,39}$/;
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* нет хранилища */ } };
  const handlers = {};
  const errors = {};
  const splashDefs = {};          // id -> {render}
  let splashResolve = null;
  let splashPromise = null;
  let splashCleanup = null;

  function readAll() {
    let list = [];
    try { list = JSON.parse(lsGet(KEY) || "[]"); } catch (e) { list = []; }
    if (!Array.isArray(list)) list = [];
    // встроенные моды: добавляем отсутствующие (выключенными), у имеющихся обновляем код
    for (const b of window.ZM_BUILTIN_MODS || []) {
      const i = list.findIndex((m) => m.id === b.id);
      if (i < 0) list.push(Object.assign({}, b, {builtin: true, enabled: false}));
      else list[i] = Object.assign({}, b, {builtin: true, enabled: !!list[i].enabled});
    }
    return list;
  }
  function writeAll(list) { lsSet(KEY, JSON.stringify(list)); }

  function api(mod, out) {
    const store = (k) => "zm_mod_" + mod.id + "_" + k;
    return {
      id: mod.id, version: mod.version || "",
      css(text) { const s = document.createElement("style"); s.dataset.mod = mod.id; s.textContent = String(text); document.head.appendChild(s); return s; },
      splash(def) { if (def && typeof def.render === "function") out.splash = def; },
      on(evt, cb) { (handlers[evt] = handlers[evt] || []).push({id: mod.id, cb}); },
      toast(msg) { try { window.toast ? window.toast(String(msg)) : console.log("[mod " + mod.id + "]", msg); } catch (e) { /* ignore */ } },
      storage: { get: (k) => lsGet(store(k)), set: (k, v) => lsSet(store(k), String(v)) },
    };
  }

  function emit(evt, data) {
    for (const h of handlers[evt] || []) { try { h.cb(data); } catch (e) { console.error("[mod " + h.id + "] " + evt, e); } }
  }

  function applyMod(mod) {
    const out = {};
    try {
      document.querySelectorAll('style[data-mod="' + mod.id + '"]').forEach((n) => n.remove());
      document.body.classList.add("mod-" + mod.id);
      if (mod.css) api(mod, out).css(mod.css);
      if (mod.js) new Function("zm", mod.js)(api(mod, out));
      delete errors[mod.id];
    } catch (e) {
      errors[mod.id] = String(e && e.message || e);
      console.error("[mod " + mod.id + "]", e);
    }
    if (out.splash) splashDefs[mod.id] = out.splash;
    return out;
  }
  function unapply(id) {
    document.querySelectorAll('style[data-mod="' + id + '"]').forEach((n) => n.remove());
    document.body.classList.remove("mod-" + id);
    for (const k of Object.keys(handlers)) handlers[k] = handlers[k].filter((h) => h.id !== id);
    delete splashDefs[id];
  }

  // ---------- заставка ----------
  function runSplash() {
    const el = document.getElementById("splash");
    const id = Object.keys(splashDefs)[0];
    if (!el || !id) return;
    const stage = el.querySelector(".sp-stage");
    el.classList.add("mod-splash");
    el.querySelectorAll(".sp-glow,.sp-wave,.sp-stage,.sp-ver").forEach((n) => (n.style.display = "none"));
    const host = document.createElement("div");
    host.className = "mod-splash-host";
    host.style.cssText = "position:absolute;inset:0";
    el.appendChild(host);
    splashPromise = new Promise((res) => (splashResolve = res));
    const finish = () => { if (splashResolve) { splashResolve(); splashResolve = null; } };
    const guard = setTimeout(finish, 15000);
    try {
      splashCleanup = splashDefs[id].render(host, () => { clearTimeout(guard); finish(); }) || null;
    } catch (e) {
      console.error("[mod " + id + "] splash", e);
      errors[id] = "Заставка: " + (e && e.message || e);
      el.classList.remove("mod-splash");
      el.querySelectorAll(".sp-glow,.sp-wave,.sp-stage,.sp-ver").forEach((n) => (n.style.display = ""));
      host.remove(); clearTimeout(guard); finish();
    }
  }
  /** Заставка приложения закончилась? (Promise или null, если мод-заставки нет) */
  function splashDone() { return splashPromise || Promise.resolve(); }
  function previewSplash(mod) {
    const out = {};
    if (!mod.js) return false;
    try { new Function("zm", mod.js)(api(mod, out)); } catch (e) { return false; }
    if (!out.splash) return false;
    const ov = document.createElement("div");
    ov.style.cssText = "position:fixed;inset:0;z-index:500;background:#000;cursor:pointer";
    const host = document.createElement("div");
    host.style.cssText = "position:absolute;inset:0";
    ov.appendChild(host);
    const hint = document.createElement("div");
    hint.textContent = "Нажми, чтобы закрыть";
    hint.style.cssText = "position:absolute;left:0;right:0;bottom:18px;text-align:center;font:12px sans-serif;color:#fff6;pointer-events:none";
    ov.appendChild(hint);
    document.body.appendChild(ov);
    let cleanup = null, closed = false;
    const close = () => { if (closed) return; closed = true; try { cleanup && cleanup(); } catch (e) { /* ignore */ } ov.remove(); };
    ov.onclick = close;
    try { cleanup = out.splash.render(host, () => setTimeout(close, 400)); } catch (e) { close(); return false; }
    return true;
  }

  // ---------- установка / управление ----------
  function validate(o) {
    if (!o || typeof o !== "object") throw new Error("Это не файл мода.");
    if (!ID_RE.test(String(o.id || ""))) throw new Error("У мода нет корректного id (латиница, цифры, - и _; 2–40 символов).");
    if (!o.name) throw new Error("У мода нет названия.");
    if (!o.css && !o.js) throw new Error("В моде нет ни стилей, ни скрипта.");
    for (const k of ["css", "js"]) if (o[k] != null && typeof o[k] !== "string") throw new Error("Поле " + k + " должно быть строкой.");
    if ((o.css || "").length + (o.js || "").length > 2.5e6) throw new Error("Мод слишком большой.");
  }
  function install(o, enable) {
    validate(o);
    const list = readAll();
    const mod = {id: o.id, name: String(o.name).slice(0, 60), version: String(o.version || "1.0.0").slice(0, 20), author: String(o.author || "").slice(0, 60), description: String(o.description || "").slice(0, 300), css: o.css || "", js: o.js || "", enabled: !!enable};
    const i = list.findIndex((m) => m.id === mod.id);
    if (i >= 0) { if (list[i].builtin) throw new Error("Встроенный мод с таким id уже есть."); unapply(mod.id); list[i] = mod; } else list.push(mod);
    writeAll(list);
    if (mod.enabled) applyMod(mod);
    return mod;
  }
  function setEnabled(id, on) {
    const list = readAll(), m = list.find((x) => x.id === id);
    if (!m) return;
    m.enabled = !!on;
    writeAll(list);
    if (on) applyMod(m); else unapply(id);
  }
  function remove(id) {
    unapply(id);
    writeAll(readAll().filter((m) => m.id !== id || m.builtin));
  }
  async function importFile(file) {
    if (file.size > 3e6) throw new Error("Файл слишком большой.");
    let o;
    try { o = JSON.parse(await file.text()); } catch (e) { throw new Error("Не удалось прочитать файл: это не JSON."); }
    validate(o);
    return o;
  }

  // ---------- интерфейс в настройках ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  function mountPanel(box) {
    if (!box) return;
    const render = () => {
      const list = readAll();
      box.innerHTML = '<h3>Моды</h3><p class="muted">Мод — файл <code>.zmmod.json</code> с кодом. Устанавливай только доверенные моды.</p>' +
        '<div class="mods-list">' + list.map((m) => '<div class="mod-card' + (m.enabled ? " on" : "") + '" data-id="' + esc(m.id) + '"><div class="mod-info"><b>' + esc(m.name) + '</b><span class="muted">v' + esc(m.version) + (m.author ? " · " + esc(m.author) : "") + (m.builtin ? " · встроенный" : "") + "</span>" + (m.description ? "<p>" + esc(m.description) + "</p>" : "") + (errors[m.id] ? '<p class="mod-err">Ошибка: ' + esc(errors[m.id]) + "</p>" : "") + '</div><div class="mod-actions">' +
        (m.js && /splash\s*\(/.test(m.js) ? '<button type="button" class="btn mod-prev">Заставка</button>' : "") +
        (m.builtin ? "" : '<button type="button" class="btn ghost mod-del">Удалить</button>') +
        '<label class="mod-sw zm-toggle-control"><input type="checkbox" role="switch" aria-label="Включить мод ' + esc(m.name) + '"' + (m.enabled ? " checked" : "") + '><i class="zm-toggle-track" aria-hidden="true"></i></label></div></div>').join("") + "</div>" +
        '<div class="mods-foot"><button type="button" class="btn primary mod-import">Установить мод из файла</button><input type="file" class="mod-file" accept=".json,.zmmod,application/json" hidden><span class="muted mod-msg"></span></div>';
      const msg = box.querySelector(".mod-msg");
      box.querySelectorAll(".mod-card").forEach((c) => {
        const id = c.dataset.id;
        c.querySelector('input[type="checkbox"]').onchange = async (e) => { const on=e.target.checked; const mod=readAll().find(m=>m.id===id); if(on && !mod?.builtin && mod?.js && !await window.ZmDialogs.ask("installMod",{name:mod.name})){render();return;} setEnabled(id,on); render(); msgAfter(on ? "Включено. Заставка и тема применятся полностью после перезапуска." : "Выключено."); };
        const prev = c.querySelector(".mod-prev"); if (prev) prev.onclick = () => previewSplash(readAll().find((m) => m.id === id));
        const del = c.querySelector(".mod-del"); if (del) del.onclick = async () => { if (await window.ZmDialogs.ask("removeMod", {name:id})) { remove(id); render(); } };
      });
      const file = box.querySelector(".mod-file");
      box.querySelector(".mod-import").onclick = () => file.click();
      file.onchange = async () => {
        const f = file.files && file.files[0]; file.value = "";
        if (!f) return;
        try {
          const o = await importFile(f);
          if (!await window.ZmDialogs.ask("installMod", {name:o.name})) return;
          install(o, true); render(); msgAfter("Мод «" + o.name + "» установлен и включён.");
        } catch (e) { msgAfter(e.message || "Не удалось установить мод."); }
      };
      function msgAfter(t) { const m = box.querySelector(".mod-msg"); if (m) m.textContent = t; }
      void msg;
    };
    render();
  }

  function boot() {
    for (const m of readAll()) if (m.enabled) applyMod(m);
    runSplash();
    const mount = () => mountPanel(document.querySelector('[data-settings-panel="mods"]'));
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
  }

  window.ZmMods = {list: readAll, install, setEnabled, remove, importFile, validate, emit, splashDone, previewSplash, mountPanel};
  boot();
})();
