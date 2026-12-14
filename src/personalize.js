/* Персонализация: цветовые гаммы (акцент + тонировка интерфейса) и своё название приложения.
   Работает поверх любых тем и сезонных тем. Настройки хранятся на устройстве. */
(function () {
  "use strict";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };

  // ---------- цветовые гаммы ----------
  const PALETTES = [
    {id: "rose", name: "Роза", c: "#ff5c9a"}, {id: "red", name: "Алый", c: "#ff4d4d"},
    {id: "sunset", name: "Закат", c: "#ff8a3d"}, {id: "amber", name: "Янтарь", c: "#ffc247"},
    {id: "lime", name: "Лайм", c: "#a3e635"}, {id: "mint", name: "Мята", c: "#34d399"},
    {id: "cyan", name: "Бирюза", c: "#22d3ee"}, {id: "sky", name: "Небо", c: "#4f8cff"},
    {id: "indigo", name: "Индиго", c: "#7c6cff"}, {id: "violet", name: "Фиолет", c: "#b266ff"},
    {id: "orchid", name: "Орхидея", c: "#e879f9"}, {id: "graphite", name: "Графит", c: "#c9ced8"},
  ];
  function hexToRgb(h) { h = h.replace("#", ""); if (h.length === 3) h = h.split("").map((x) => x + x).join(""); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
    if (mx !== mn) { const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }
  const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  let styleEl = null;
  function applyPalette() {
    const v = ls.get("zm_palette");
    const tint = ls.get("zm_tint") !== "0";
    if (!styleEl) { styleEl = document.createElement("style"); styleEl.id = "zmPaletteStyle"; document.head.appendChild(styleEl); }
    const p = PALETTES.find((x) => x.id === v);
    const hex = p ? p.c : /^#[0-9a-f]{6}$/i.test(v || "") ? v : null;
    if (!hex) { styleEl.textContent = ""; document.body.removeAttribute("data-palette"); document.body.removeAttribute("data-tint"); return; }
    const rgb = hexToRgb(hex), [h, s] = rgbToHsl(...rgb);
    const fg = lum(rgb) > 0.58 ? "#14141a" : "#ffffff";
    const sat = Math.max(18, Math.min(60, s));
    let css = "body[data-palette][data-palette]{--accent:" + hex + ";--accent-fg:" + fg + ";--glow:" + hex + "99;--border:hsla(" + h + "," + Math.round(sat * 0.8) + "%,72%,.24)}";
    if (tint) {
      css += 'html[data-theme="dark"] body[data-tint][data-tint], html:not([data-theme]) body[data-tint][data-tint]{--bg:hsl(' + h + " " + Math.round(sat * .55) + "% 6%);--glass:hsla(" + h + "," + Math.round(sat * .7) + "%,70%,.08);--glass-strong:hsla(" + h + "," + Math.round(sat * .8) + "%,70%,.15);--glass-solid:hsla(" + h + "," + Math.round(sat * .5) + "%,10%,.95);--bar:hsla(" + h + "," + Math.round(sat * .5) + "%,8%,.82)}";
      css += 'html[data-theme="light"] body[data-tint][data-tint]{--bg:hsl(' + h + " " + Math.round(sat * .6) + "% 94%);--glass:hsla(" + h + ",60%,100%,.6);--glass-strong:hsla(" + h + ",70%,100%,.8);--glass-solid:hsla(" + h + ",50%,98%,.96)}";
    }
    styleEl.textContent = css;
    document.body.setAttribute("data-palette", p ? p.id : "custom");
    if (tint) document.body.setAttribute("data-tint", "1"); else document.body.removeAttribute("data-tint");
  }
  function mountPalette(box) {
    const cur = ls.get("zm_palette") || "";
    const isCustom = /^#[0-9a-f]{6}$/i.test(cur);
    box.innerHTML = '<h3 class="zm-settings-heading">Цветовая гамма</h3><div class="pal-grid">' +
      '<button type="button" class="pal-sw pal-def' + (!cur ? " on" : "") + '" data-p=""><span></span><i>Авто</i></button>' +
      PALETTES.map((p) => '<button type="button" class="pal-sw' + (cur === p.id ? " on" : "") + '" data-p="' + p.id + '" style="--c:' + p.c + '"><span></span><i>' + p.name + "</i></button>").join("") +
      '<button type="button" class="pal-sw pal-custom' + (isCustom ? " on" : "") + '" aria-expanded="false"><span style="--c:' + (isCustom ? cur : "#888") + '"></span><i>Свой</i></button></div>' +
      '<form class="pal-editor" hidden><label>HEX <input class="input" required maxlength="7" pattern="#?[0-9A-Fa-f]{6}" spellcheck="false" placeholder="#FF5C9A"></label><button class="btn" type="submit">OK</button></form>' +
      '<label class="pal-tint zm-toggle-row"><span class="zm-toggle-text">Подкрашивать интерфейс в цвет гаммы</span><span class="zm-toggle-control"><input type="checkbox" role="switch"' + (ls.get("zm_tint") !== "0" ? " checked" : "") + '><span class="zm-toggle-track" aria-hidden="true"></span></span></label>';
    box.querySelectorAll(".pal-sw").forEach(b=>b.setAttribute("aria-pressed",String(b.classList.contains("on"))));
    box.querySelectorAll("button[data-p]").forEach((b) => (b.onclick = () => { if (b.dataset.p) ls.set("zm_palette", b.dataset.p); else ls.del("zm_palette"); applyPalette(); mountPalette(box); }));
    const editor = box.querySelector(".pal-editor");
    const field = editor.querySelector("input");
    const custom = box.querySelector(".pal-custom");
    const channels = document.createElement("div");
    channels.className = "pal-channels";
    const sliders = ["R", "G", "B"].map(channel => {
      const row = document.createElement("label");
      const slider = document.createElement("input");
      slider.type = "range"; slider.max = "255";
      row.append(channel, slider); channels.append(row);
      return slider;
    });
    editor.prepend(channels);
    function preview() {
      const hex = field.value.replace(/^#/, "");
      if (!/^[0-9a-f]{6}$/i.test(hex)) return;
      sliders.forEach((slider, i) => { slider.value = parseInt(hex.slice(i*2, i*2+2),16); });
      channels.style.borderColor = "#" + hex;
    }
    field.oninput = preview;
    for (const slider of sliders) slider.oninput = () => {
      field.value = "#" + sliders.map(s => Number(s.value).toString(16).padStart(2,"0")).join("");
      preview();
    };
    field.value = isCustom ? cur : "#ff5c9a";
    preview();
    custom.onclick = () => {
      editor.hidden = !editor.hidden;
      custom.setAttribute("aria-expanded", String(!editor.hidden));
      if (!editor.hidden) { field.focus(); field.select(); }
    };
    editor.onsubmit = event => {
      event.preventDefault();
      const hex = field.value.replace(/^#/, "");
      if (!/^[0-9a-f]{6}$/i.test(hex)) return;
      ls.set("zm_palette", "#" + hex);
      applyPalette();
      mountPalette(box);
      box.querySelector(".pal-custom").focus();
    };
    box.querySelector(".pal-tint input").onchange = (e) => { ls.set("zm_tint", e.target.checked ? "1" : "0"); applyPalette(); };
  }

  // ---------- название приложения ----------
  const DEFAULT_NAME = "ZalupaMusic";
  const orig = new Map();
  function name() { return (ls.get("zm_appname") || "").trim().slice(0, 24) || DEFAULT_NAME; }
  function letters(n) { return Array.from(n).map((c, i) => '<u style="--i:' + i + '">' + esc(c === " " ? " " : c) + "</u>").join(""); }
  function applyName() {
    const n = name(), custom = n !== DEFAULT_NAME;
    document.title = n;
    document.querySelectorAll(".window-name, [data-appname]").forEach((el) => { if (!orig.has(el)) orig.set(el, el.textContent); el.textContent = custom ? n : orig.get(el); });
    document.querySelectorAll(".logo").forEach((h) => {
      if (!orig.has(h)) orig.set(h, h.innerHTML);
      if (!custom) {
        const liveIcon = h.querySelector("img.app-icon-live");
        h.innerHTML = orig.get(h);
        const placeholder = h.querySelector("img.app-icon-live");
        if (liveIcon && placeholder) placeholder.replaceWith(liveIcon);
        return;
      }
      const img = h.querySelector("img"); const word = h.querySelector(".brand-word"); h.textContent = ""; if (img) h.appendChild(img); if (word) { word.textContent = n; h.appendChild(word); } else h.appendChild(document.createTextNode(n));
    });
    const sp = document.querySelector(".sp-word");
    if (sp) {
      if (!orig.has(sp)) orig.set(sp, sp.innerHTML);
      sp.setAttribute("aria-label", n);
      sp.innerHTML = custom ? "<b>" + letters(n) + "</b>" : orig.get(sp);
    }
    try { const w = window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow(); if (w && w.setTitle) w.setTitle(n).catch(() => {}); } catch (e) {}
    try { if (window.ZmPlayerPlugin && window.ZmPlayerPlugin.setAppName) window.ZmPlayerPlugin.setAppName({name: n}).catch(() => {}); } catch (e) {}
  }
  function mountName(box) {
    const n = ls.get("zm_appname") || "";
    box.innerHTML = '<h3 class="zm-settings-heading pn-title">Название приложения</h3><div class="pn-row"><input class="input" maxlength="24" placeholder="' + DEFAULT_NAME + '" value="' + esc(n) + '"><button type="button" class="btn pn-reset">Сбросить</button></div>';
    const input = box.querySelector("input");
    input.oninput = () => { const v = input.value.trim(); if (v) ls.set("zm_appname", v); else ls.del("zm_appname"); applyName(); };
    box.querySelector(".pn-reset").onclick = () => { ls.del("zm_appname"); input.value = ""; applyName(); };
  }

  function init() {
    applyPalette(); applyName();
    document.querySelectorAll(".palette-box").forEach(mountPalette);
    document.querySelectorAll(".brand-box").forEach(mountName);
  }
  window.ZmPersonalize = {applyPalette, applyName, name, PALETTES, refreshPalette(){applyPalette();document.querySelectorAll(".palette-box").forEach(mountPalette);}};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
