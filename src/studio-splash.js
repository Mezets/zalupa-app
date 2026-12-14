(() => {
  const icons = new Set(["default", "snow", "summer", "autumn", "halloween", "rain", "newyear", "miami"]);
  const startedAt = Date.now();
  const docPlatform = () => document.documentElement?.dataset?.zmPlatform;
  function setBrand(name) {
    const splash = document.getElementById("splash");
    if (!splash) return;
    const brand = icons.has(name) ? name : "default";
    splash.dataset.brand = brand;
    const icon = splash.querySelector(".sp-mark img");
    const mobile = docPlatform() === "android";
    const url = "brand-icons/" + (mobile ? "splash-" : "") + brand + ".png";
    if (icon && icon.getAttribute("src") !== url) icon.setAttribute("src", url);
    splash.style.setProperty("--splash-logo", 'url("' + url + '")');
  }
  window.ZmStudioSplash = {setBrand, minimumDelay: (now = Date.now()) => Math.max(0, 2000 - (now - startedAt))};
  let brand;
  try { brand = localStorage.getItem("zm_app_icon"); } catch (_) {}
  setBrand(brand);
})();
