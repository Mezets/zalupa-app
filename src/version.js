/* Единственное место, где указана версия интерфейса. Меняй здесь и в package.json / tauri.conf.json / Cargo.toml. */
window.ZM_VERSION = "0.6.10";
(function () {
  const fill = () => document.querySelectorAll("[data-zm-version]").forEach((n) => (n.textContent = "v" + window.ZM_VERSION));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill); else fill();
})();
