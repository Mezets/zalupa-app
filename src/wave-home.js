(() => {
  const skin = document.getElementById("interfaceSkin");
  function apply(value) {
    document.documentElement.dataset.skin = value === "glass" ? "glass" : "wave";
    skin.value = document.documentElement.dataset.skin;
  }
  apply(localStorage.getItem("zm_interface_skin"));
  skin.onchange = () => { apply(skin.value); localStorage.setItem("zm_interface_skin", skin.value); };
})();
window.renderStudioQueue = function (player, lookup, play) {
  const list = document.getElementById("studioTracks");
  const fragment = document.createDocumentFragment();
  for (let i = player.qi + 1; i < player.queue.length && fragment.childElementCount < 5; i++) {
    const id = player.queue[i];
    const track = lookup(id);
    if (!track) continue;
    const button = document.createElement("button");
    button.type = "button";
    const number = document.createElement("span");
    number.textContent = String(i + 1).padStart(2, "0");
    const title = document.createElement("strong");
    title.textContent = track.title;
    const artist = document.createElement("small");
    artist.textContent = track.artist || "";
    button.append(number, title, artist);
    button.onclick = () => { if (player.queue[i] === id) play(i); };
    fragment.append(button);
  }
  if (!fragment.childElementCount) {
    const empty = document.createElement("p");
    empty.textContent = "Очередь пуста";
    fragment.append(empty);
  }
  list.replaceChildren(fragment);
};

document.addEventListener("DOMContentLoaded", () => {
  const iconButtons = document.querySelectorAll("button.nav, button.tab, #trackActions button");
  for (const button of iconButtons) {
    const playIcon = () => {
      if (button.classList.contains("menu-icon-playing")) return;
      button.classList.add("menu-icon-playing");
      const animations = button.getAnimations({subtree:true})
        .filter(animation => animation.animationName?.startsWith("menuicon-"));
      // Leaving the button doesn't remove the class. Every animated part finishes first.
      Promise.allSettled(animations.map(animation => animation.finished))
        .then(() => button.classList.remove("menu-icon-playing"));
    };
    button.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") playIcon();
    });
    button.addEventListener("focus", () => {
      if (button.matches(":focus-visible")) playIcon();
    });
  }
  const panel = document.getElementById("trackActions");
  if (!panel) return;
  const actions = document.querySelectorAll(".track-more");
  for(const image of panel.querySelectorAll?.(".studio-menu-art") || []) image.addEventListener("error",()=>image.remove());
  const nativePopover = typeof panel.showPopover === "function";
  if (!nativePopover) panel.hidden = true;
  let anchor = null;
  const isOpen = () => nativePopover ? panel.matches(":popover-open") : !panel.hidden;
  function closeMenu() {
    if (!isOpen()) return;
    if (nativePopover) panel.hidePopover(); else panel.hidden = true;
    anchor?.setAttribute("aria-expanded", "false");
  }
  function updateMenuValues() {
    const state = window.ZmStudioMenuState?.();
    if (!state) return;
    const repeat = panel.querySelector('[data-menu-value="repeat"]');
    const speed = panel.querySelector('[data-menu-value="speed"]');
    if (repeat) {
      const mode = ["Выкл.", "Вся очередь", "Один трек"][state.repeat] || "Выкл.";
      repeat.textContent = window.ZmI18n?.t(mode) || mode;
      repeat.closest("button").dataset.repeatMode = ["off", "all", "one"][state.repeat] || "off";
      repeat.closest("button").setAttribute("aria-pressed", String(state.repeat > 0));
      repeat.dataset.enabled = String(state.repeat > 0);
    }
    if (speed) {
      const speedButton=speed.closest?.("button");if(speedButton)speedButton.disabled=!!window.ZmOnline?.isPlaying?.()&&!state.ready;
      speed.textContent = new Intl.NumberFormat(window.ZmI18n?.lang || "ru", {maximumFractionDigits:2}).format(state.speed) + "×";
      speed.dataset.enabled = String(state.speed !== 1);
    }
  }
  window.addEventListener("zm-lang", updateMenuValues);
  function positionMenu() {
    if (!anchor || !isOpen()) return;
    const bounds = anchor.getBoundingClientRect();
    const boundsPanel = panel.getBoundingClientRect();
    const width = panel.offsetWidth || boundsPanel.width, height = panel.offsetHeight || boundsPanel.height;
    const left = Math.max(8, Math.min(innerWidth - width - 8, bounds.right - width));
    const above = bounds.top - height - 8;
    const below = bounds.bottom + 8;
    const marginTop = document.documentElement?.dataset?.zmPlatform === "android" ? 28 : 8;
    const top = above >= marginTop ? above : below + height <= innerHeight - 8 ? below : Math.max(marginTop, innerHeight - height - 8);
    panel.style.left = left + "px";
    panel.style.top = top + "px";
  }
  for (const button of actions) {
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "trackActions");
    button.addEventListener("click", event => {
      event.stopPropagation();
      const same = anchor === button;
      if (isOpen() && same) { event.preventDefault(); closeMenu(); return; }
      if (isOpen()) closeMenu();
      event.preventDefault();
      anchor = button;
      panel.dataset.studio = String(!!button.closest("#view-player, #v-player"));
      const share = panel.querySelector('[data-action="share"]');
      if (share) share.disabled = !!document.getElementById("shareTrack")?.disabled;
      const online=!!window.ZmOnline?.isPlaying?.();
      panel.dataset.source=online?'youtube':'local';
      const speedButton=panel.querySelector('[data-action="speed"]');if(speedButton)speedButton.disabled=online&&!window.ZmOnline.menuState?.()?.ready;
      const playlistLabel=panel.querySelector('[data-action="playlist"] span');if(playlistLabel)playlistLabel.textContent=online?'Плейлисты YouTube':'Добавить в плейлист';
      updateMenuValues();
      const fav=panel.querySelector('[data-action="favorite"]');if(fav){const liked=!!window.ZmStudioMenuState?.().favorite;fav.setAttribute("aria-pressed",String(liked));fav.querySelector("span").textContent=liked?"Убрать из лайков":"В лайки";}
      if (nativePopover) panel.showPopover(); else panel.hidden = false;
      button.setAttribute("aria-expanded", "true");
      positionMenu();
    });
  }
  panel.addEventListener("toggle", () => { if (!isOpen()) anchor?.setAttribute("aria-expanded", "false"); });
  window.addEventListener("resize", positionMenu);
  document.addEventListener("click", event => { if (!nativePopover && isOpen() && !panel.contains(event.target) && !anchor?.contains(event.target)) closeMenu(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && isOpen()) { closeMenu(); anchor?.focus(); } });
  panel.onclick = event => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    if (action === "repeat" && window.ZmStudioMenuState) {
      window.ZmStudioActions?.(action);
      updateMenuValues();
      return;
    }
    closeMenu();
    if (action === "eq") anchor?.focus();
    window.ZmStudioActions?.(action);
  };
});

const studioIconPaths = {
  "Хип-хоп": '<path d="M8 16 16 8m-9 8-2 2 2 2 2-2m4-11a4 4 0 1 1 6 6l-3 3-6-6z"/><path d="m14 7 3 3"/>',
  "РЭП": '<path d="M8 16 16 8m-9 8-2 2 2 2 2-2m4-11a4 4 0 1 1 6 6l-3 3-6-6z"/>',
  "Спокойный": '<path d="M3 9c4-5 6 5 10 0s6-3 8-1M3 15c4-5 6 5 10 0s6-3 8-1"/>',
  "Энергичный": '<path d="m14 2-9 12h7l-2 8 9-12h-7z"/>',
  "Весёлый": '<circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9h.01M15 9h.01"/>',
  "Грустный": '<path d="M12 3C8 8 5 12 5 15a7 7 0 0 0 14 0c0-3-3-7-7-12zM9 16q3-3 6 0"/>',
  "Дорога": '<path d="m8 3-4 18m12-18 4 18M12 3v3m0 4v4m0 4v3"/>',
  "Ночь": '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11zM17 3v4m-2-2h4"/>',
  "Сон": '<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11zM15 3h6l-6 6h6"/>',
  "Мечтательный": '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  "Мрачный": '<path d="M3 15a4 4 0 0 1 3-4 6 6 0 0 1 12-1 4 4 0 1 1 1 8H6a3 3 0 0 1-3-3zM11 18l-2 4m7-4-2 4"/>',
  "Романтичный": '<path d="M12 20 4 12C-2 5 8 1 12 8c4-7 14-3 8 4z"/>',
  "Фокус": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  "Спорт": '<path d="M3 10v4m3-7v10m12-10v10m3-7v4M6 12h12"/>',
  "Вечеринка": '<path d="m3 21 3-13 10 10zM15 3l-2 5m8-1-5 3m4 6 2 1M9 11l4 4"/>',
  "Рок": '<path d="M14 4 9 9l2 3-3 3-2-2a4 4 0 1 0 5 5l3-3 3 1 5-6-3-3-5 5-2-2 5-5z"/>',
  "Метал": '<path d="m3 4 9 5 9-5-3 14-6 3-6-3zM8 12l2 2m6-2-2 2"/>',
  "Поп": '<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z"/>',
  "Электроника": '<path d="M2 12h3l3-7 4 14 4-14 3 7h3"/>',
  "Джаз": '<path d="M16 3h4v3h-3l-2 10a5 5 0 0 1-10 0v-3h4v3a1 1 0 0 0 2 0zM14 9l3 1"/>',
  "Классика": '<path d="M4 4h16v16H4zM8 4v16m4-16v16m4-16v16M7 4v8m4-8v8m6-8v8"/>',
  "Лоу-фай": '<path d="M3 13v-2a9 9 0 0 1 18 0v2M3 13h4v7H3zM17 13h4v7h-4z"/>',
  "Инди": '<path d="M4 17 10 5l4 9 3-6 4 9zM3 21h18"/>',
  "Акустика": '<path d="M15 3 9 9a5 5 0 0 0-5 8 5 5 0 0 0 8-5l6-6zM8 14h.01"/>',
  "R&B": '<path d="M4 13c4-8 7 8 11 0s6-3 6-3M4 18c4-8 7 8 11 0"/>',
  "Фолк": '<path d="M3 19C3 8 10 5 21 3c-1 11-4 18-15 18M3 21 17 7"/>',
  "Регги": '<path d="M12 21V9M4 10q8-11 16 0M5 10q7-5 14 0M8 16h8"/>',
  "Кантри": '<path d="M3 15h18l-2 4H5zM7 15l2-9h6l2 9M9 10h6"/>',
  "Латино": '<path d="M6 3a4 4 0 0 1 4 4l-2 5-4-2-2-4zM7 12l-4 9m15-18a4 4 0 0 0-4 4l2 5 4-2 2-4zM17 12l4 9"/>',
  "Шансон": '<path d="M5 5h14v14H5zM9 5v14m6-14v14M3 8v8m18-8v8M10 9h4m-4 3h4m-4 3h4"/>',
  "Саундтрек": '<path d="M3 6h18v13H3zM3 6l3-3m3 3 3-3m3 3 3-3M3 10h18m-12 3 5 3-5 3z"/>',
  "Любимое": '<path d="M12 20 4 12C-2 5 8 1 12 8c4-7 14-3 8 4z"/>',
  "Незнакомое": '<path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  "Популярное": '<path d="M4 20v-6m5 6V9m5 11V5m5 15V2"/>',
  "Русский": '<path d="M3 5h18v14H3zM3 10h18m-18 4h18"/>',
  "Иностранный": '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  "Без слов": '<path d="M4 12h3l3-7 4 14 3-7h3M3 3l18 18"/>',
  "Настроить": '<path d="M3 6h18M6 12h12M9 18h6"/>',
  "Все": '<path d="M3 12c3-10 6 10 9 0s6-10 9 0"/>',
};
function studioIcon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${studioIconPaths[name] || '<path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>'}</svg>`;
}
function studioBadge(name, type, url) {
  const badge = document.createElement("span"); badge.className = "mix-avatar " + (type === "artist" ? "art" : "icon");
  if (type === "artist") {
    badge.textContent = (name || "?").trim().charAt(0).toUpperCase();
    if (url) { const image = document.createElement("img"); image.alt = ""; image.loading = "lazy"; image.onerror = () => image.remove(); image.src = url; badge.append(image); }
  } else {
    const image = window.ZmMusicIcons?.image(name);
    if (image) { badge.classList.add("custom-art"); image.onerror = () => { badge.classList.remove("custom-art"); badge.innerHTML = studioIcon(name); }; badge.append(image); }
    else badge.innerHTML = studioIcon(name);
  }
  return badge;
}
function studioMixButton(name, type, url, tone) {
  const b = document.createElement("button"); b.type = "button"; b.dataset.kind = type; b.style.setProperty("--tone", String(tone));
  const label = document.createElement("span"); label.className = "mix-label"; label.textContent = name; if(type === "artist") { label.setAttribute("data-i18n-ignore", ""); }
  const badge = studioBadge(name, type, url);
  if (type === "artist") {
    badge.classList.add("alink");badge.dataset.artist=name;badge.title="Открыть исполнителя";
    const text = document.createElement("span"); text.className = "mix-artist-text";
    const caption = document.createElement("span"); caption.className = "mix-artist-caption"; caption.textContent = "Артист";
    text.append(caption, label); b.append(badge, text);
  } else { b.append(badge, label); }
  b.setAttribute("aria-pressed", "false"); return b;
}
const studioHiddenFilters=new Set(["Любимое","Незнакомое","Популярное"]);
function studioArtistCover(name){
 if(!lastMixArgs)return null;
 const [tracks,,coverFor]=lastMixArgs,key=String(name).trim().toLowerCase();
 const matching=tracks.filter(t=>(window.ZmArtists?.artistNames(t.artist)||[t.artist]).some(a=>String(a).trim().toLowerCase()===key));
 return window.ZmArtists?.preferredAvatar(name,matching,coverFor)||matching.map(coverFor).find(Boolean)||null;
}
window.ZmStudioHeading=function(name,type="tag"){
 const h=document.getElementById("studioMixHeading"),artist=document.getElementById("npArtist");if(!h||!artist)return;
 h.replaceChildren();h.hidden=!name;artist.classList.remove("studio-mix-subtitle");
 if(name){
  const pill=document.createElement("div");pill.className="studio-mix-pill";
  const badge=studioBadge(name,type==="artist"?"artist":"tag",type==="artist"?studioArtistCover(name):null);
  if(type==="artist"){const link=document.createElement("button");link.type="button";link.className="alink studio-artist-cover-link";link.dataset.artist=name;link.setAttribute("aria-label","Открыть исполнителя: "+name);link.append(badge);pill.append(link);}else pill.append(badge);
  const text=document.createElement("span");text.className="studio-mix-pill-text";
  const kind=document.createElement("small");kind.textContent=type==="artist"?"Артист":type==="wave"?"Моя волна":"Подборка";
  const label=document.createElement("b");label.textContent=name;if(type==="artist")label.setAttribute("data-i18n-ignore", "");
  text.append(kind,label);pill.append(text);
  const clear=document.createElement("button");clear.type="button";clear.className="studio-mix-clear";clear.setAttribute("aria-label","Снять выбор");clear.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  clear.onclick=()=>window.dispatchEvent(new CustomEvent("zm-studio-clear",{detail:{type}}));pill.append(clear);h.append(pill);
 }
 const reel=document.getElementById("mixReel");if(reel){reel.dataset.selectedMix=name?type+":"+name:"";for(const item of reel.children)item.setAttribute("aria-pressed",String(!!name&&item.dataset.key===reel.dataset.selectedMix));}
};
// Rebase by whole, identical cycles; fractional position is preserved exactly.
function zmReelRebase(position, first, length) {
  if(!Number.isFinite(position)||!Number.isFinite(first)||!Number.isFinite(length)||length<=0)return position;
  const lower=first-length/2;
  return position-Math.floor((position-lower)/length)*length;
}
let lastMixArgs; let mixRefreshSeed=0;
function rotatedMix(list,n,seed){if(!list.length)return [];const offset=(seed*n)%list.length;return [...list.slice(offset),...list.slice(0,offset)].slice(0,n);}
window.addEventListener("zm-artist-avatar",()=>{if(lastMixArgs)window.updateMixReel(...lastMixArgs);const h=document.getElementById("studioMixHeading");const name=h?.querySelector(".studio-mix-pill-text b")?.textContent;if(name&&h.querySelector(".mix-avatar.art"))window.ZmStudioHeading(name,"artist");});
window.updateMixReel = function (tracks, play, coverFor = () => null) {
  lastMixArgs=[tracks,play,coverFor];
  const reel = document.getElementById("mixReel"); if (!reel) return;
  const groups = new Map();
  for (const track of tracks) {
    const artists = window.ZmArtists?.artistNames(track.artist) || [track.artist];
    for (const [type, names] of [["tag", track.tags || []], ["artist", artists]]) {
      for (const name of names) {
        if (!name) continue;
        const key = type + ":" + name; if (!groups.has(key)) groups.set(key, {key, type, name, ids:[], tracks:[], cover:null});
        const g = groups.get(key); g.ids.push(track.id); if(type==="artist")g.tracks.push(track); if (type === "artist" && !g.cover) g.cover = coverFor(track);
      }
    }
  }
  const ranked = [...groups.values()].sort((a,b) => b.ids.length - a.ids.length);
  const tags = rotatedMix(ranked.filter(g => g.type === "tag" && !studioHiddenFilters.has(g.name)),10,mixRefreshSeed), artists = rotatedMix(ranked.filter(g => g.type === "artist"),4,mixRefreshSeed);
  for(const g of artists){const chosen=window.ZmArtists?.preferredAvatar(g.name,g.tracks,coverFor);if(chosen)g.cover=chosen;}
  const options = tags.flatMap((tag,i) => [tag,artists[i]].filter(Boolean)).concat(artists.slice(tags.length));
  const signature = JSON.stringify([mixRefreshSeed,...options.map(g => [g.key,g.cover])]);
  reel.onclick = event => {
    const button = event.target.closest("button"); if (!button) return;
    if(button.dataset.kind === "refresh"){mixRefreshSeed++;reel.dataset.signature="";window.updateMixReel(...lastMixArgs);return;}
    if (button.dataset.kind === "config") { window.ZmStudioWave?.open(); return; }
    const mix = groups.get(button.dataset.key); if (!mix) return;

    for (const item of reel.children) item.setAttribute("aria-pressed", String(item.dataset.key === button.dataset.key)); play(mix.ids,mix);
  };
  if (reel.dataset.signature === signature) return;
  const savedReelPosition = reel._studioPosition?.();
  const layoutSeed=mixRefreshSeed;
  reel.dataset.signature = signature;
  const config = studioMixButton("Настроить", "config", null, 245); config.querySelector(".mix-label").textContent = "Настроить Мою волну";
  const tones={"Энергичный":22,"Весёлый":92,"Спокойный":184,"Грустный":213,"Романтичный":333,"Мрачный":269,"Мечтательный":295,"Спорт":102,"Русский":220};
  const nodes = options.map((g,i) => {const b = studioMixButton(g.name,g.type,g.cover,tones[g.name]??((i*71+12)%360)); b.dataset.key = g.key; return b;});
  const refresh=studioMixButton("Обновить колесо","refresh",null,260);
  config.dataset.key="config";refresh.dataset.key="refresh";
  const base=[config,...nodes,refresh], cycle=[...base];
  while(cycle.length<16)cycle.push(...base.map(n=>n.cloneNode(true)));
  reel._studioObserver?.disconnect();reel._studioStop?.();
  reel.replaceChildren(...cycle.map(n=>n.cloneNode(true)),...cycle,...cycle.map(n=>n.cloneNode(true)));
  if(document.documentElement.dataset.zmPlatform==="android")for(const img of reel.querySelectorAll("img"))img.loading="lazy";
  for(const item of reel.children)item.setAttribute("aria-pressed",String(!!reel.dataset.selectedMix&&item.dataset.key===reel.dataset.selectedMix));
  let length=0, vertical=true, frame=0, layout=[], half=1, curve=0, previousVisible=new Set(), mobileStep=0, mobileMaxScroll=0, settleTimer=0, fingerDown=false, initialPosition=savedReelPosition;
  const phone = reel.closest("#v-player") && document.documentElement.dataset.zmPlatform === "android";
  const pos=()=>vertical?reel.scrollTop:reel.scrollLeft;
  const move=value=>{if(vertical)reel.scrollTop=value;else reel.scrollLeft=value;};
  const paint=()=>{
    frame=0;if(!length)return;
    const middle=pos()+half, visible=new Set();
    // All geometry is measured on resize, not during scrolling. Only visible rows are updated.
    const mobile=phone&&!vertical;
    // Fixed-width Android cells allow an O(visible) pass, no geometry reads or CSS-variable inheritance per cell.
    const first=mobile&&mobileStep?Math.max(0,Math.floor((middle-half*1.35-layout[0].center)/mobileStep)):0;
    const last=mobile&&mobileStep?Math.min(layout.length,Math.ceil((middle+half*1.35-layout[0].center)/mobileStep)+1):layout.length;
    for(let i=first;i<last;i++){
      const {item,center}=layout[i];
      const d=Math.abs(center-middle)/half;if(d>1.3)continue;
      visible.add(item);const clamped=Math.min(d,1);
      const bend=phone&&!vertical ? Math.pow(clamped,1.8) : clamped*clamped;
      const offset=Math.round(curve*bend), scale=(1-.12*clamped).toFixed(3), opacity=(mobile?Math.max(.18,1-.52*d*d):Math.max(.12,1-.6*d*d)).toFixed(3);
      if(mobile){const tr=`translate3d(0,${offset}px,0) scale(${scale})`;if(item.style.transform!==tr)item.style.transform=tr;if(item.style.opacity!==opacity)item.style.opacity=opacity;}
      else{item.style.setProperty("--arc-offset",`${offset}px`);item.style.setProperty("--arc-scale",scale);item.style.setProperty("--arc-opacity",opacity);}
    }
    for(const item of previousVisible)if(!visible.has(item)){if(mobile)item.style.opacity=".18";else item.style.setProperty("--arc-opacity",".12");}
    previousVisible=visible;
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(paint);};
  // Fit artist names only during layout/font changes, never during scrolling.
  const fitDesktopArtists=()=>{
    if(!vertical || !reel.closest("#view-player"))return;
    const labels=[...reel.querySelectorAll('button[data-kind="artist"] .mix-label')];
    for(const label of labels)label.style.removeProperty("--mix-name-size");
    const canvas=document.createElement("canvas"), ctx=canvas.getContext("2d");
    if(!ctx)return;
    const sizes=labels.map(label=>{
      const style=getComputedStyle(label), base=parseFloat(style.fontSize), width=label.clientWidth;
      if(!width||!base)return base;
      ctx.font=`${style.fontWeight} ${base}px ${style.fontFamily}`;
      const textWidth=ctx.measureText(label.textContent).width;
      return Math.max(9,Math.min(base,Math.floor(base*(width-1)/Math.max(1,textWidth)*10)/10));
    });
    labels.forEach((label,i)=>{if(sizes[i])label.style.setProperty("--mix-name-size",`${sizes[i]}px`);});
  };
  const measure=()=>{
    if(!reel.clientWidth||!reel.clientHeight)return;
    const oldAxis=vertical,oldLength=length,oldPos=pos(),oldHalf=half,oldStep=mobileStep,oldStart=layout[0]?.center||0;
    vertical=getComputedStyle(reel).flexDirection==='column';
    half=Math.max(1,(vertical?reel.clientHeight:reel.clientWidth)/2);curve=vertical?Math.min(110,reel.clientWidth*.29):phone?Math.min(76,reel.clientWidth*.21,reel.clientHeight*.40):Math.min(46,reel.clientWidth*.12);
    const children=Array.from(reel.children), a=children[0], b=children[cycle.length];
    length=vertical?b.offsetTop-a.offsetTop:b.offsetLeft-a.offsetLeft;
    layout=children.map(item=>({item,center:vertical?item.offsetTop+item.offsetHeight/2:item.offsetLeft+item.offsetWidth/2}));
    mobileStep=layout.length>1?layout[1].center-layout[0].center:0;
    mobileMaxScroll=phone&&!vertical?Math.max(0,reel.scrollWidth-reel.clientWidth):0;
    if(length>0&&(!oldLength||oldAxis!==vertical)){
      if(phone&&!vertical){
        const found=initialPosition&&initialPosition.seed===mixRefreshSeed?layout.slice(cycle.length,cycle.length*2).find(row=>row.item.dataset.key===initialPosition.key):null;
        move((found||layout[cycle.length]).center-half+(found?initialPosition.fraction*mobileStep:0));
      }else move(length);
      initialPosition=null;
    }else if(length>0&&oldLength!==length){
      if(phone&&!vertical&&oldStep)move(layout[0].center+(oldPos+oldHalf-oldStart)*mobileStep/oldStep-half);
      else move(oldPos*length/oldLength);
    }else if(phone&&!vertical&&oldHalf!==half)move(oldPos+oldHalf-half);
    fitDesktopArtists();schedule();
  };
  const wrap=()=>{if(length<=0)return;const p=pos();const next=p<length*.5?p+length:p>=length*1.5?p-length:p;if(next!==p)move(next);schedule();};
  // Rebase to an identical copy after the native gesture and momentum finish, never during a drag.
  const mobileWrap=()=>{if(!length||fingerDown||vertical||!phone)return;const p=pos();const first=layout[cycle.length].center-half;const target=zmReelRebase(p,first,length);if(Math.abs(target-p)>.5&&target>=0&&target<=mobileMaxScroll){move(target);schedule();}};
  const settle=()=>{clearTimeout(settleTimer);settleTimer=0;mobileWrap();};
  const queueSettle=()=>{clearTimeout(settleTimer);if(!fingerDown)settleTimer=setTimeout(settle,160);};
  const startTouch=()=>{fingerDown=true;clearTimeout(settleTimer);};
  const endTouch=()=>{fingerDown=false;queueSettle();};
  if(phone){reel.addEventListener("touchstart",startTouch,{passive:true});reel.addEventListener("touchend",endTouch,{passive:true});reel.addEventListener("touchcancel",endTouch,{passive:true});reel.addEventListener("scrollend",settle,{passive:true});}
  reel.onscroll=()=>{if(length<=0)return;if(phone&&!vertical){schedule();queueSettle();}else wrap();};
  reel._studioPosition=()=>{if(!phone||vertical||!mobileStep||!layout.length)return null;const idx=Math.max(0,Math.min(layout.length-1,Math.round((pos()+half-layout[0].center)/mobileStep)));const row=layout[idx];return {key:row.item.dataset.key,seed:layoutSeed,fraction:(pos()+half-row.center)/mobileStep};};
  reel._studioStop=()=>{if(frame)cancelAnimationFrame(frame);clearTimeout(settleTimer);reel.removeEventListener("touchstart",startTouch);reel.removeEventListener("touchend",endTouch);reel.removeEventListener("touchcancel",endTouch);reel.removeEventListener("scrollend",settle);document.fonts?.removeEventListener("loadingdone",measure);};
  document.fonts?.addEventListener("loadingdone",measure);
  reel._studioObserver=new ResizeObserver(measure);reel._studioObserver.observe(reel);measure();
};
// Keep the modal in the top layer until its exit animation finishes.
function studioDialogMotion(d){
  if(d._studioCloseNow)return;
  const nativeClose=d.close.bind(d);let timer=0,downOutside=false;
  const outside=e=>{const r=d.getBoundingClientRect();return e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom);};
  d._studioCloseNow=(value)=>{clearTimeout(timer);d.classList.remove("studio-closing");if(d.open)nativeClose(value);};
  d.close=(value)=>{
    if(!d.open||d.classList.contains("studio-closing"))return;
    if(matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.matches(".lite,.no-motion")){d._studioCloseNow(value);return;}
    d.classList.add("studio-closing");timer=setTimeout(()=>d._studioCloseNow(value),160);
  };
  d.addEventListener("cancel",e=>{e.preventDefault();d.close();});
  d.addEventListener("pointerdown",e=>{downOutside=outside(e);});
  d.addEventListener("click",e=>{if(downOutside&&outside(e))d.close();downOutside=false;});
  d.addEventListener("close",()=>{clearTimeout(timer);d.classList.remove("studio-closing");});
}
window.ZmStudioWave = (() => {
  let context, panel, draft;
  const groups = [["Под настроение",["Энергичный","Весёлый","Спокойный","Грустный","Романтичный","Мрачный","Мечтательный"]],["Под занятие",["Фокус","Спорт","Ночь","Дорога","Вечеринка","Сон"]],["Язык",["Русский","Английский","Без слов","Иностранный"]]];
  function render() {
    const content = panel.querySelector(".wave-options"); content.replaceChildren();
    
    const known=groups.flatMap(g=>g[1]);
    for (const [heading,tags] of [...groups,["Жанры",context.allowed.filter(t=>!known.includes(t)&&!studioHiddenFilters.has(t))]]) {
      if(!tags.length)continue;
      const section = document.createElement("section"), h = document.createElement("h3"); h.textContent = heading; section.append(h);
      const grid = document.createElement("div"); grid.className = "wave-option-grid";
      tags.filter(t=>context.allowed.includes(t)).forEach((tag,i)=>{
        const b=studioMixButton(tag,"tag",null,(i*49+35)%360); b.setAttribute("aria-pressed",String(draft.has(tag)));
        b.onclick=()=>{const next=new Set([tag]);panel.close();context.apply(next);}; grid.append(b);
      }); section.append(grid); content.append(section);
    }
  }
  function open() {
    if (!context) return;
    if (!panel) {
      panel=document.createElement("dialog"); panel.id="studioWaveDialog";
      panel.innerHTML='<header><h2>Настроить Мою волну</h2><button class="wave-close" type="button" aria-label="Закрыть">×</button></header><div class="wave-options"></div>';
      document.body.append(panel); panel.querySelector(".wave-close").onclick=()=>panel.close();
      studioDialogMotion(panel);
    }
    draft=new Set([...context.selected].filter(t=>!studioHiddenFilters.has(t)).slice(0,1)); render(); if (!panel.open) panel.showModal();
  }
  return {set(allowed,selected,apply){context={allowed,selected,apply};},open};
})();

// Keep the native volume input for keyboard, accessibility and existing audio state.
document.addEventListener("DOMContentLoaded", () => {
  const volume = document.getElementById("vol");
  const arc = document.querySelector(".studio-volume-arc");
  if (!volume || !arc) return;
  const enabled = () => document.documentElement.dataset.skin === "wave";
  const adjust = event => {
    const r = arc.getBoundingClientRect();
    const angle = (Math.atan2(event.clientY - r.top - r.height / 2, event.clientX - r.left - r.width / 2) * 180 / Math.PI + 225 + 360) % 360;
    volume.value = String(Math.round(angle <= 270 ? angle / 270 * 100 : angle < 315 ? 100 : 0));
    volume.dispatchEvent(new Event("input", {bubbles:true}));
  };
  const control = volume.closest(".volume-control");
  let hideTimer;
  function showPercent() {
    control.classList.add("volume-adjusting");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(()=>control.classList.remove("volume-adjusting"),900);
  }
  control.addEventListener("wheel",e=>{
    if(!enabled() || !e.deltaY)return;
    e.preventDefault();
    volume.value=String(Math.max(0,Math.min(100,Number(volume.value)+(e.deltaY<0?5:-5))));
    volume.dispatchEvent(new Event("input",{bubbles:true}));
    showPercent();
  },{passive:false});
  let start=null,lastNonzero=Number(volume.value)||80;
  const mute=()=>{if(Number(volume.value)>0){lastNonzero=Number(volume.value);volume.value="0";}else volume.value=String(lastNonzero||80);volume.dispatchEvent(new Event("input",{bubbles:true}));};
  arc.addEventListener("pointerdown",e=>{if(!enabled()||e.button!==0)return;e.preventDefault();start={x:e.clientX,y:e.clientY,moved:false};arc.setPointerCapture(e.pointerId);});
  arc.addEventListener("pointermove",e=>{if(!start||!arc.hasPointerCapture(e.pointerId))return;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)start.moved=true;if(start.moved)adjust(e);});
  arc.addEventListener("pointerup",e=>{if(!start)return;if(!start.moved)mute();start=null;});
  arc.addEventListener("pointercancel",()=>start=null);
  volume.addEventListener("input",()=>{if(Number(volume.value)>0)lastNonzero=Number(volume.value);volume.parentElement.classList.toggle("muted-volume",Number(volume.value)===0);showPercent();});
  volume.addEventListener("input", () => volume.parentElement.style.setProperty("--volume-level",volume.value));
});

window.ZmStudioDialog = function(title, build) {
  const previous=document.getElementById("studioActionDialog");if(previous){previous._studioCloseNow?.();previous.remove();}
  const d=document.createElement("dialog");d.id="studioActionDialog";
  const header=document.createElement("header"),h=document.createElement("h2"),close=document.createElement("button");h.textContent=title;h.id="studioActionTitle";d.setAttribute("aria-labelledby",h.id);close.type="button";close.textContent="×";close.setAttribute("aria-label","Закрыть");close.onclick=()=>d.close();header.append(h,close);d.append(header);
  const body=document.createElement("div");body.className="studio-action-body";d.append(body);document.body.append(d);
  const button=(label,fn,raw=false)=>{const b=document.createElement("button");b.type="button";if(raw)b.setAttribute("data-i18n-ignore", "");b.textContent=label;b.onclick=fn;body.append(b);return b;};
  studioDialogMotion(d);build({d,body,button,heading:h});d.addEventListener("close",()=>d.remove());d.showModal();return d;
};

window.ZmStudioDaily=function(tile,mount){
 if(!tile||!mount)return;const dialog=document.createElement("dialog");dialog.id="studioDailyDialog";dialog.setAttribute("aria-label","Плейлисты дня");const close=document.createElement("button");close.type="button";close.className="studio-daily-close";close.textContent="×";close.setAttribute("aria-label","Закрыть");close.onclick=()=>dialog.close();document.body.append(dialog);studioDialogMotion(dialog);dialog.append(close,mount);mount.hidden=false;tile.setAttribute("aria-expanded","false");tile.onclick=()=>{if(!dialog.open){dialog.showModal();tile.setAttribute("aria-expanded","true");}};dialog.addEventListener("close",()=>tile.setAttribute("aria-expanded","false"));
};
window.ZmStudioFilter = function(pool, selected, plays, liked=[]) {
 const likes=new Set(liked);
 const character=["Любимое","Незнакомое","Популярное"], languages=["Русский","Английский","Иностранный","Без слов"];
 const activeCharacter=character.filter(t=>selected.includes(t)), activeLanguage=languages.filter(t=>selected.includes(t));
 const counts=pool.map(t=>Number(plays(t.id))||0).filter(n=>n>0).sort((a,b)=>b-a);
 const popular=counts[Math.floor((counts.length-1)*.25)]||Infinity;
 const tracks=pool.filter(t=>{const n=Number(plays(t.id))||0;return (!activeCharacter.length||activeCharacter.some(k=>k==="Любимое"?likes.has(t.id)||n>=2:k==="Незнакомое"?n===0&&!likes.has(t.id):n>=popular))&&(!activeLanguage.length||activeLanguage.some(k=>(t.tags||[]).includes(k)));});
 return {tracks,tags:selected.filter(t=>!character.includes(t)&&!languages.includes(t))};
};

// Bass transient envelope, independent of track loudness. No changes to the audible signal.
window.ZmStudioBeat = (()=>{
  let baseline=0, envelope=0, previous=0;
  const light=()=>document.querySelector(".studio-light");
  function reset(){baseline=envelope=previous=0;light()?.style.removeProperty("--studio-beat");}
  function sample(analyser,bins,sampleRate,dt){
    const hz=sampleRate/analyser.fftSize;
    let sum=0,count=0,peak=0;
    for(let i=1;i<bins.length&&i*hz<=190;i++){if(i*hz<32)continue;const v=bins[i]/255;sum+=v;count++;peak=Math.max(peak,v);}
    const bass=count?(.65*sum/count+.35*peak):0;
    const step=Math.min(100,Math.max(1,dt||32));
    const relative=Math.max(0,bass-baseline);
    const rise=Math.max(0,bass-previous);
    const target=Math.min(1,relative*4.8+rise*3.0+bass*.18);
    baseline+=(bass-baseline)*(1-Math.exp(-step/650));
    previous=bass;
    envelope+=(target-envelope)*(1-Math.exp(-step/(target>envelope?24:145)));
    const node=light();
    // During Android crossfade the bands are frozen; avoid style mutations of both layers.
    if(!node?.classList?.contains("mobile-palette-fading"))node?.style.setProperty("--studio-beat",envelope.toFixed(3));
    return envelope;
  }
  return {sample,reset};
})();

// Fit the two player labels once per text/width/font change, not per animation frame.
// A long unbroken word can never force the surrounding player grid wider.
function zmFitLabel(text,measure,width,base,min,maxLines=1){
 const value=String(text||"").trim(),words=value.split(/\s+/);
 const fits=size=>{
  if(!value)return true;
  if(maxLines===1)return measure(value,size)<=width;
  let lines=1,line="";
  for(const word of words){
   if(measure(word,size)>width)return false;
   const next=line?line+" "+word:word;
   if(line&&measure(next,size)>width){lines++;line=word;}else line=next;
   if(lines>maxLines)return false;
  }
  return true;
 };
 let lo=min,hi=Math.max(min,base);
 if(fits(hi))return hi;
 for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid;}
 return Math.max(min,Math.floor(lo*10)/10);
}
if(typeof document!=="undefined") document.addEventListener?.("DOMContentLoaded",()=>{
 const artist=document.getElementById("npArtist"),title=document.getElementById("npTitle");if(!artist||!title)return;
 const phone=document.documentElement.dataset.zmPlatform==="android";
 const view=document.getElementById(phone?"v-player":"view-player");
 const ctx=document.createElement("canvas").getContext("2d");if(!ctx||!view)return;
 const cache=new WeakMap();let frame=0;
 const fitOne=(el,base,min,lines,prop)=>{
  const style=getComputedStyle(el),width=el.clientWidth-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0)-4;
  if(width<=0)return;
  const value=el.textContent||"",spacing=parseFloat(style.letterSpacing)||0;
  const key=[value,width,base,min,lines,style.fontFamily,style.fontWeight,style.fontStyle,style.fontStretch].join("|");
  if(cache.get(el)===key)return;cache.set(el,key);
  const measure=(text,size)=>{ctx.font=`${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;return ctx.measureText(text).width+Math.max(0,spacing)*Math.max(0,text.length-1);};
  let size=zmFitLabel(value,measure,width,base,min,lines);
  // Desktop normally prefers a single line, but extremely long credits may use two.
  if(el===artist&&!phone&&size<=min&&measure(value,min)>width)size=zmFitLabel(value,measure,width,base,min,2);
  el.style.setProperty(prop,`${size}px`);
 };
 const fit=()=>{
  frame=0;if(document.documentElement.dataset.skin!=="wave"||!view.clientWidth)return;
  const w=view.clientWidth;
  const artistBase=phone?Math.min(54,Math.max(24,window.innerWidth*.12),Math.max(24,window.innerHeight*.085)):Math.min(58,Math.max(22,w*.05));
  fitOne(artist,artistBase,phone?14:22,phone?2:1,"--zm-fitted-artist");
  fitOne(title,phone?Math.min(16,Math.max(11,window.innerWidth*.038)):Math.min(19,Math.max(13,w*.021)),phone?11:12,1,"--zm-fitted-title");
 };
 const schedule=()=>{if(!frame)frame=requestAnimationFrame(fit);};
 const observer=new MutationObserver(schedule);
 for(const el of [artist,title])observer.observe(el,{childList:true,subtree:true,characterData:true});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:["data-skin"]});
 if(typeof ResizeObserver!=="undefined"){const resize=new ResizeObserver(schedule);for(const el of [view,artist,title])resize.observe(el);}
 window.addEventListener("resize",schedule);
 const fontsChanged=()=>{cache.delete(artist);cache.delete(title);schedule();};
 document.fonts?.addEventListener("loadingdone",fontsChanged);document.fonts?.ready.then(fontsChanged);
 schedule();
});

window.ZmQueueDialog=function(ids,active,lookup,cover,play){return ZmStudioDialog("Очередь",({d,body,button})=>{d.classList.add("studio-queue-dialog");body.classList.add("studio-queue-list");if(!ids.length)button("Очередь пуста",()=>d.close());ids.forEach((id,i)=>{const t=lookup(id);if(!t)return;const b=button("",()=>{d.close();play(i);},true);b.className="studio-queue-row";if(i===active){b.classList.add("current");b.setAttribute("aria-current","true");}const art=document.createElement("span");art.className="studio-queue-cover";art.textContent="♪";const url=cover(t);if(url){const img=document.createElement("img");img.alt="";img.loading="lazy";img.src=url;img.onerror=()=>img.remove();art.append(img);}const text=document.createElement("span");text.className="studio-queue-text";const title=document.createElement("b"),artist=document.createElement("small");title.textContent=t.title;artist.textContent=t.artist;text.append(title,artist);b.append(art,text);if(i===active){const mark=document.createElement("span");mark.textContent="▶";mark.className="studio-queue-playing";b.append(mark);}});requestAnimationFrame(()=>{const row=body.querySelector(".current");if(row&&row.offsetTop+row.offsetHeight>body.scrollTop+body.clientHeight)body.scrollTop=Math.max(0,row.offsetTop-body.clientHeight/2);});});};

// Playlist picker: existing covers, then a separate create step inside the same modal.
window.ZmStudioPlaylistPicker=function(title,playlists,track,lookup,coverFor,add,create){
 return ZmStudioDialog(title,({d,body,button,heading})=>{
  const coverForList=p=>{if(p.cover)return p.cover;for(const id of p.trackIds||[]){const t=lookup(id);const url=t&&coverFor(t);if(url)return url;}return null;};
  const showList=()=>{
   heading.textContent=title;body.replaceChildren();body.classList.add("studio-playlist-list");
   d.classList.add("studio-playlist-dialog");
   for(const p of playlists.filter(p=>p.id!==window.ZmLikes?.ID)){const b=button("",()=>{add(p);d.close();},true);b.className="studio-playlist-row";const art=document.createElement("span");art.className="studio-queue-cover";art.textContent="♪";const url=coverForList(p);if(url){const img=document.createElement("img");img.alt="";img.src=url;img.loading="lazy";img.onerror=()=>img.remove();art.append(img);}const label=document.createElement("span");label.textContent=p.name;b.append(art,label);if(p.trackIds?.includes(track.id)){const check=document.createElement("span");check.className="studio-playlist-check";check.textContent="✓";b.append(check);}}
   button("Создать плейлист",showCreate);
  };
  const showCreate=()=>{
   heading.textContent="Создать плейлист";body.replaceChildren();
   const field=document.createElement("label"),input=document.createElement("input");field.textContent="Название нового плейлиста";input.type="text";input.maxLength=120;input.placeholder="Название";field.append(input);body.append(field);
   button("Назад",showList);
   const submit=button("Создать и добавить",()=>{const name=input.value.trim();if(!name){input.focus();return;}add(create(name));d.close();});submit.disabled=true;input.addEventListener("input",()=>submit.disabled=!input.value.trim());input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!submit.disabled){e.preventDefault();submit.click();}});input.focus();
  };
  showList();
 });
};
