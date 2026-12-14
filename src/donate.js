/* Кнопка «Купить автору кофе». Открывает ссылку из app-config.js во внешнем браузере. */
(function () {
  "use strict";
  function open(url) {
    try { if (window.__TAURI__ && window.__TAURI__.core) return window.__TAURI__.core.invoke("open_url", {url}); } catch (e) {}
    window.open(url, "_blank", "noopener");
  }
  window.ZmOpen = open;
  function mount(box) {
    const D = window.ZM_DONATE || {};
    if (!box || !D.url) return;
    const compact = box.classList.contains("donate-mini");
    box.innerHTML = compact
      ? '<button type="button" class="btn donate-btn">☕ ' + (D.label || "Кофе автору") + "</button>"
      : '<p class="muted">Приложение бесплатное и без рекламы. Если оно тебе нравится, можешь поддержать автора.</p><button type="button" class="btn primary donate-btn">☕ ' + (D.label || "Купить автору кофе") + "</button>";
    box.querySelector("button").onclick = () => open(D.url);
  }
  const init = () => document.querySelectorAll(".donate-box, .donate-mini").forEach(mount);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
