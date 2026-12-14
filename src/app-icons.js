(() => {
  const choices = {default:"Стандартный", snow:"Снег",
    summer:"Лето", autumn:"Осень", halloween:"Хэллоуин", rain:"Дождь", newyear:"Новый год", miami:"Майами"};
  const panel = document.getElementById("appIcons");
  let selected = localStorage.getItem("zm_app_icon");
  if (!Object.prototype.hasOwnProperty.call(choices, selected)) selected = "default";
  const buttons = new Map();
  const note = document.createElement("small");
  note.setAttribute("role", "status");
  const nativeIcons = () => window.ZmPlayerPlugin && window.ZmPlayerPlugin.setAppIcon ? window.ZmPlayerPlugin : null;
  const artPath = name => "brand-icons/" + (document.documentElement.dataset.zmPlatform === "android" ? "splash-" : "") + name + ".png";
  function show() {
    window.ZmStudioSplash?.setBrand(selected);
    const favicon=document.getElementById("zmFavicon");if(favicon)favicon.href="brand-icons/favicon-"+selected+".png";
    for (const icon of document.querySelectorAll(".app-icon-live")) icon.src = artPath(selected);
    for (const [name, button] of buttons) button.setAttribute("aria-pressed", String(name === selected));
  }
  for (const [name, label] of Object.entries(choices)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn";
    const icon = document.createElement("img");
    icon.src = artPath(name);
    icon.alt = "";
    const caption = document.createElement("span");
    caption.className = "app-icon-caption"; caption.textContent = label;
    button.append(icon, caption);
    button.onclick = () => {
      selected = name; localStorage.setItem("zm_app_icon", name); show();
      const native = nativeIcons();
      if (!native) return;
      note.textContent = "Меняем значок на рабочем столе…";
      native.setAppIcon({name}).then(() => {
        note.textContent = "Готово. Значок на рабочем столе обновится за несколько секунд. Если нет, перезапусти лаунчер.";
      }).catch(() => { note.textContent = "Не удалось сменить значок на рабочем столе."; });
    };
    buttons.set(name, button);
    panel.append(button);
  }
  panel.append(note);
  show();
  // на телефоне настоящее состояние хранит система: подхватываем его при запуске
  addEventListener("load", () => {
    const native = nativeIcons();
    if (!native || !native.getAppIcon) return;
    native.getAppIcon().then(async ({name}) => {
      if (name === "light" || name === "dark") {
        await native.setAppIcon({name:"default"});
        name = "default";
      }
      if (Object.prototype.hasOwnProperty.call(choices, name) && name !== selected) {
        selected = name; localStorage.setItem("zm_app_icon", name); show();
      }
    }).catch(() => {});
  });
})();
