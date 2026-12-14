import {widgetProgress, widgetQueue, parseWidgetCommand, parseWidgetOnlineAction} from "./widget-state.mjs";
// ZalupaMusic для Android: библиотека синхронизируется с ПК, треки скачиваются на телефон и играют офлайн.
import { Capacitor, CapacitorHttp, registerPlugin } from "@capacitor/core";
import { shareFilename } from "./share-filename.js";

const SOCIAL_ENDPOINT = ZM_SOCIAL_ENDPOINT || "https://zalupamusic-admin.zalupamusic.workers.dev/api";
window.ZmSocialRequest = async payload => {
  const options = {disableRedirects:true, connectTimeout:15000, readTimeout:30000};
  const endpoint = new URL(SOCIAL_ENDPOINT);
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) throw Error("Некорректный HTTPS-адрес ленты.");
  // Нативный Android может возвращать разные тексты ошибок сети в зависимости от версии ОС.
  let response;
  try {
    response = await CapacitorHttp.post({...options, url:endpoint.href,
      headers:{"Content-Type":"application/json"}, data:payload});
  } catch { throw Error("Общая лента недоступна"); }
  if ([302, 303].includes(response.status)) {
    const location = Object.entries(response.headers).find(([name]) => name.toLowerCase() === "location")?.[1];
    const redirect = new URL(location || SOCIAL_ENDPOINT);
    if (redirect.origin !== "https://script.googleusercontent.com" || redirect.username || redirect.password) {
      throw Error("Реестр вернул неожиданный адрес.");
    }
    try { response = await CapacitorHttp.get({...options, url:redirect.href}); }
    catch { throw Error("Общая лента недоступна"); }
  }
  if (response.status !== 200) throw Error("Общая лента недоступна.");
  return typeof response.data === "string" ? JSON.parse(response.data) : response.data;
};

import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Network } from "@capacitor/network";
import { LocalNotifications } from "@capacitor/local-notifications";
// собственный нативный плагин (android-app/native): уведомление-плеер, экран блокировки, фоновая служба
const ZmPlayer = registerPlugin("ZmPlayer");
window.ZmYoutubeNative = registerPlugin("ZmYoutube");
window.ZmPlayerPlugin = ZmPlayer; // нужен app-icons.js для смены значка на рабочем столе

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MOODS = ["Грустный", "Весёлый", "Спокойный", "Энергичный", "Романтичный", "Мрачный", "Мечтательный", "Фокус", "Спорт", "Ночь", "Дорога", "Вечеринка", "Сон"];

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
};
const jget = (k, d) => { try { const v = store.get(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const jset = (k, v) => store.set(k, JSON.stringify(v));

const DIR = Directory.Data;
// Нативная загрузка на некоторых телефонах не резолвит "localhost" — всегда используем 127.0.0.1
const normUrl = (u) => String(u || "").replace(/\/\/localhost\b/i, "//127.0.0.1");
let SERVER = normUrl(store.get("zm_server") || "");
let K = store.get("zm_k") || "";
let libRaw = store.get("zm_lib") || "";
let lib = jget("zm_lib", null);
let phonePlaylists = jget("zm_phone_playlists", []);
const remoteLikedIds=()=>lib?.playlists?.find(p=>p.id==="zm-favorites")?.trackIds||[];
// The previous version stored the entire PC list on the first local edit.
let phoneLikeChanges=jget("zm_phone_like_changes",null);
function availablePlaylists(){const map=new Map((lib?.playlists||[]).map(p=>[p.id,p]));for(const p of phonePlaylists){if(p.id===ZmLikes.ID)continue;const remote=map.get(p.id);map.set(p.id,remote?{...remote,trackIds:[...new Set([...remote.trackIds,...p.trackIds])]}:p);}const remote=map.get(ZmLikes.ID);const changes=phoneLikeChanges??ZmLikes.migrateChanges(remoteLikedIds(),phonePlaylists.find(p=>p.id===ZmLikes.ID)?.trackIds);map.set(ZmLikes.ID,{...remote,id:ZmLikes.ID,name:ZmLikes.NAME,trackIds:ZmLikes.mergeRemote(remoteLikedIds(),changes)});return [...map.values()];}
function initializeLikeChanges(){if(phoneLikeChanges!==null)return;const next=ZmLikes.migrateChanges(remoteLikedIds(),phonePlaylists.find(p=>p.id===ZmLikes.ID)?.trackIds);try{localStorage.setItem("zm_phone_like_changes",JSON.stringify(next));phoneLikeChanges=next;}catch(e){console.error("likes migration failed",e);}}
function changeMobileLikes(ids, liked){initializeLikeChanges();let next=phoneLikeChanges??ZmLikes.migrateChanges(remoteLikedIds(),phonePlaylists.find(p=>p.id===ZmLikes.ID)?.trackIds);for(const id of [...ids].reverse())next=ZmLikes.setChange(next,id,liked);try{localStorage.setItem("zm_phone_like_changes",JSON.stringify(next));}catch(e){console.error("likes save failed",e);toast("Не удалось сохранить лайки");return false;}phoneLikeChanges=next;renderSource();if(curView==="collection")renderCollection();else if(curView==="playlists")renderPlaylists();else if(curView==="likes")renderLikes();return true;}

let dl = jget("zm_dl", {});                 // id -> { ext, size, cover }  (что реально скачано на телефон)
const settings = Object.assign({ auto: true, wifiOnly: true, cleanup: false }, jget("zm_set", {}));
let connected = false;
let musicBase = "", coverBase = "";
let own = jget("zm_own", []);               // треки, добавленные прямо на телефон (кнопка «+ Добавить файлы»)
const saveOwn = () => jset("zm_own", own);
let localEdits=jget("zm_local_track_edits",{});
function saveLocalEdits(){jset("zm_local_track_edits",localEdits);reindex();renderAll();}
let byId = new Map(), indexedAll=[], libraryRevision=0, lastReelKey=null;
const allTracks = () => indexedAll;
const reindex = () => { byId = new Map([...((lib && lib.tracks) || []), ...own].map(t => [t.id,localEdits[t.id]?{...t,...localEdits[t.id]}:t])); indexedAll=[...byId.values()]; libraryRevision++; };
reindex();
const trackById = (id) => byId.get(id) || window.ZmAudioProviders?.lookup(id);
const allIds = () => allTracks().map((t) => t.id);
let coverRevision=0;
const saveDl = () => {coverRevision++;jset("zm_dl", dl);};
const saveSettings = () => jset("zm_set", settings);
const preferences = Object.assign({ notifications: true, background: true, motion: true, blur: true }, jget("zm_preferences", {}));

const remote = (p) => `${SERVER}${p}?k=${encodeURIComponent(K)}`;
function localMedia(t) { const d = dl[t.id]; return d && musicBase ? Capacitor.convertFileSrc(`${musicBase}/${t.id}.${d.ext}`) : null; }
function localCover(t) { const d = dl[t.id]; return d && d.cover && coverBase ? Capacitor.convertFileSrc(`${coverBase}/${t.id}.jpg`) : null; }
const coverSrc = (t) => t ? (localCover(t) || (connected && t.cover ? remote(`/cover/${t.id}`) : null)) : null;
const localMediaSrc = t => localMedia(t) || (connected ? remote(`/media/${t.id}`) : null);
const mediaSrc = t => window.ZmAudioProviders ? window.ZmAudioProviders.resolve(t,localMediaSrc) : localMediaSrc(t);

const IC = {
  artist: '<svg class="st" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20c.8-4 3.7-6 7.5-6s6.7 2 7.5 6"/></svg>',
  chat: '<svg class="st" viewBox="0 0 24 24"><path d="M4 5.5h16v10.5H9.5L5.5 20v-4H4z"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4.2" height="14" rx="1.3"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.3"/></svg>',
  like: '<svg viewBox="0 0 24 24"><path d="M12 20 4 12C-1 6 7 1 12 7c5-6 13-1 8 5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  prev: '<svg viewBox="0 0 24 24"><rect x="4.5" y="5" width="2.6" height="14" rx="1.1"/><path d="M19.5 5.6v12.8a.7.7 0 0 1-1.1.6L9 12.6a.7.7 0 0 1 0-1.2L18.4 5a.7.7 0 0 1 1.1.6z"/></svg>',
  next: '<svg viewBox="0 0 24 24"><rect x="16.9" y="5" width="2.6" height="14" rx="1.1"/><path d="M4.5 5.6v12.8a.7.7 0 0 0 1.1.6L15 12.6a.7.7 0 0 0 0-1.2L5.6 5a.7.7 0 0 0-1.1.6z"/></svg>',
  shuffle: '<svg class="st" viewBox="0 0 24 24"><path d="M3 7h3.5c2 0 3.2 1 4.3 2.7l2.4 3.6c1.1 1.7 2.3 2.7 4.3 2.7H21M3 17h3.5c2 0 3.2-1 4.3-2.7M13.2 8.7c1.1-1.7 2.3-2.7 4.3-2.7H21M18.5 3.5 21 6l-2.5 2.5M18.5 12.5 21 15l-2.5 2.5"/></svg>',
  repeat: '<svg class="st" viewBox="0 0 24 24"><path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M17 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4M7 21l-3-3 3-3"/></svg>',
  down: '<svg class="st" viewBox="0 0 24 24"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
  check: '<svg class="st" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  eq: '<svg class="st" viewBox="0 0 24 24"><path d="M5 4v16M12 4v16M19 4v16"/><circle cx="5" cy="14" r="2.3" fill="currentColor"/><circle cx="12" cy="8" r="2.3" fill="currentColor"/><circle cx="19" cy="15" r="2.3" fill="currentColor"/></svg>',
  refresh: '<svg class="st" viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
  theme: '<svg class="st" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg>',
  note: '<svg class="st" viewBox="0 0 24 24"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
  list: '<svg class="st" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h10"/></svg>',
  grid: '<svg class="st" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg>',
  sync: '<svg class="st" viewBox="0 0 24 24"><path d="M7 4v13M3.5 8 7 4l3.5 4M17 20V7M13.5 16 17 20l3.5-4"/></svg>',
};

// ---------- утилиты ----------
function fmt(s) { if (!isFinite(s)) return "0:00"; s = Math.floor(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
function fmtBytes(n) { if (n >= 1073741824) return (n / 1073741824).toFixed(1) + " ГБ"; if (n >= 1048576) return Math.round(n / 1048576) + " МБ"; return Math.round(n / 1024) + " КБ"; }
function hashStr(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
function gradientFor(title) { const h = hashStr(title); return `linear-gradient(${h % 360}deg, hsl(0 0% ${18 + (h % 40)}%), hsl(0 0% ${55 + ((h >> 3) % 35)}%))`; }
function setFill(input) {
  if (input.id === "seek" || input.id === "miniBar") {
    const surface = input.closest(".track-capsule, .miniplayer");
    surface?.style.setProperty("--played", (100 * input.value / input.max) + "%");
  }
 input.style.setProperty("--p", ((input.value - input.min) / (input.max - input.min)) * 100 + "%"); }
let toastT;
function toast(m) { const el = $("toast"); el.textContent = m; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 3000); }
async function fetchT(url, ms) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { cache: "no-store", redirect: "error", signal: c.signal }); } finally { clearTimeout(t); }
}
function applyTheme() {
  let t = store.get("zm_theme");
  if (!t) t = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  window.ZmCoverTint.refreshTheme();
}

// ---------- плеер: состояние ----------
const P = { source: "playlist", plId: "all", tags: new Set(), queue: [], qi: -1, shuffle: false, repeat: 0, recent: [], dirty: true };
let A = $("audio");
const audioDecks = [A, document.createElement("audio")];
audioDecks.forEach(el => { el.crossOrigin = "anonymous"; el.preload = "auto"; el.playsInline = true; });
// Android keeps its own statistics; never uploads them implicitly.
const localListening = jget("zm_local_listening", {plays:{},secs:{}});
let localStatsSavedAt = 0;
const saveLocalListening = () => jset("zm_local_listening", localListening);
const reportLocalListening = (id, seconds, counted) => {
  if (!trackById(id) || trackById(id).provider === "stream") return;
  localListening.secs[id] = (localListening.secs[id] || 0) + seconds;
  if (counted) localListening.plays[id] = (localListening.plays[id] || 0) + 1;
  const now = performance.now();
  if (counted || now - localStatsSavedAt > 20000) { localStatsSavedAt = now; saveLocalListening(); }
};
const listeningDecks = new Map(audioDecks.map(el => [el, window.ZmPlaybackRules.attach(el, reportLocalListening)]));
for (const el of audioDecks) for (const event of ["pause","ended"]) el.addEventListener(event,saveLocalListening);
window.addEventListener("pagehide",saveLocalListening);

let fadeGeneration = 0, fadeBusy = false, fadeTail = null, fadeTimer = null;
const deckGains = new Map();
function gainAt(el, value, duration=0) {
  const g=deckGains.get(el); if (!g || !actx) return;
  window.ZmAudioLab.ramp(g,value,actx.currentTime,duration);
}
function cancelFade() {
  ++fadeGeneration; fadeBusy=false; clearTimeout(fadeTimer); fadeTail=null;
  for(const el of audioDecks){gainAt(el,el===A?1:0);if(el!==A)el.pause();}
}
function onActiveAudio(event, fn) { for(const el of audioDecks)el.addEventListener(event,e=>{if(el===A)fn(e);}); }
async function maybeCrossfade() {
  if(globalThis.ZmOnline?.mixedLocal?.() || globalThis.ZmTogether?.isGuest() || cur()?.provider === "stream")return;
  const seconds=Math.max(0,Math.min(12,Number(settings.crossfade)||0));
  if(!seconds||fadeBusy||fadeTail||seeking||A.paused||!Number.isFinite(A.duration)||P.repeat===2)return;
  const remain=A.duration-A.currentTime, duration=Math.min(seconds,A.duration/3);
  if(remain>duration||remain<.15)return;
  const i=P.qi+1<P.queue.length?P.qi+1:(P.repeat===1&&P.source!=="wave"?0:-1);
  const t=i>=0?trackById(P.queue[i]):null, src=t&&mediaSrc(t);
  if(!src||t.id===cur()?.id)return;
  ensureAudioGraph();if(!actx||deckGains.size!==2)return;
  const old=A, incoming=audioDecks.find(el=>el!==old), gen=++fadeGeneration;
  fadeBusy=true;gainAt(incoming,0);listeningDecks.get(incoming).stop();incoming.src=src;listeningDecks.get(incoming).start(t.id);
  try { await incoming.play(); }
  catch { if(gen===fadeGeneration){fadeBusy=false;incoming.pause();}return; }
  if(gen!==fadeGeneration||A!==old||old.paused||old.ended||P.repeat===2||P.queue[i]!==t.id){if(incoming!==A)incoming.pause();if(gen===fadeGeneration)fadeBusy=false;return;}
  const overlap=Math.max(.05,Math.min(duration,old.duration-old.currentTime));
  A=incoming;fadeBusy=false;fadeTail=old;P.qi=i;startupPicked=true;P.recent.push(t.id);if(P.recent.length>12)P.recent.shift();store.set("zm_last",t.id);srcKind=localMedia(t)?"local":"remote";
  gainAt(old,0,overlap);gainAt(A,1,overlap);lastSec=-1;
  fadeTimer=setTimeout(()=>{if(gen===fadeGeneration&&old!==A){old.pause();fadeTail=null;}},overlap*1000+80);
  if(P.dirty){P.dirty=false;renderCarousel();}renderNow();markPlaying();syncPlay(true);startOrbPulse();
}
let startupPicked = false;
let srcKind = "";
let curView = "player";
let openedPl = null;
let onlyLocal = false;
const cur = () => (P.qi >= 0 ? trackById(P.queue[P.qi]) : null);

// ---------- связь с ПК ----------
function setConn(on) {
  connected = on;
  const track = cur();
  window.ZmCoverTint.update(coverSrc(track), track?.cover || "");
  updateShareButton();
  $("dot").classList.toggle("on", on);
  document.body.classList.toggle("offline", !on);
  renderSyncUI();
}

// Повторяем подключение только к адресу, указанному владельцем ПК.
// Не рассылаем секретный ключ другим устройствам в локальной сети.
function validPcHost(host) {
  if (host === "localhost" || host === "127.0.0.1") return true;
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false;
  const [a,b,c,d] = host.split(".").map(Number);
  return [a,b,c,d].every(n => n >= 0 && n <= 255) &&
    (a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31));
}

// Ссылки из QR и ручного ввода проходят одну проверку, прежде чем отправить ключ в сеть.
function parsePhoneLink(raw) {
  raw = String(raw || "").trim();
  if (!raw || raw.length > 256) return null;
  try {
    const deep = raw.startsWith("zalupamusic://");
    const u = new URL(deep || /^https?:\/\//i.test(raw) ? raw : "http://" + raw);
    if (u.username || u.password || u.hash) return null;
    let host, port;
    const keys = [...u.searchParams.keys()];
    if (deep) {
      if (u.protocol !== "zalupamusic:" || u.hostname !== "sync" || u.port || (u.pathname && u.pathname !== "/")) return null;
      if (keys.length !== 3 || !["host", "port", "k"].every(k => u.searchParams.getAll(k).length === 1)) return null;
      host = u.searchParams.get("host"); port = u.searchParams.get("port");
      if (!host || host === "localhost" || host === "127.0.0.1" || !host.split(".").every(n => String(Number(n)) === n)) return null;
    } else {
      if (u.protocol !== "http:" || u.pathname !== "/" || keys.length !== 1 || keys[0] !== "k") return null;
      host = u.hostname; port = u.port || "7878";
    }
    const k = u.searchParams.get("k");
    if (!validPcHost(host) || !/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535 || !/^[a-f0-9]{32}$/i.test(k || "")) return null;
    return { server: `http://${host === "localhost" ? "127.0.0.1" : host}:${Number(port)}`, key: k };
  } catch (e) { return null; }
}

async function loadLibrary(manual) {
  if (!SERVER || !K) { setConn(false); return false; }
  if (manual) $("syncTop").classList.add("spin");
  try {
    const r = await fetchT(remote("/api/library"), 6000);
    if (r.status === 401) { setConn(false); if (manual) toast("Ключ устарел. Скопируй новую ссылку с ПК"); return false; }
    if (r.status === 403) { setConn(false); if (manual) toast("Доступ запрещён. Проверь локальную сеть"); return false; }
    if (!r.ok) throw new Error("http " + r.status);
    const txt = await r.text();
    const changed = txt !== libRaw;
    if (changed || !lib) {
      const nextLib=JSON.parse(txt);
      initializeLikeChanges();
      lib = nextLib;libRaw=txt;
      window.ZmArtists?.importAvatars(lib.artistAvatars);
      store.set("zm_lib", txt);
      reindex();
    }
    setConn(true);
    if (changed || !startupPicked) onLibrary();
    maybeFirstSync();
    return true;
  } catch (e) {
    setConn(false);
    if (manual) toast("Нет связи. Проверь Wi-Fi, адрес и разрешение в брандмауэре ПК");
    return false;
  } finally {
    $("syncTop").classList.remove("spin");
  }
}

// A lightweight authenticated heartbeat keeps the PC connection status accurate.
let heartbeatBusy = false;
async function phoneHeartbeat() {
  if (heartbeatBusy || connectingPhone || !SERVER || !K || (document.hidden && !sync.running)) return;
  if (!parsePhoneLink(`${SERVER}/?k=${encodeURIComponent(K)}`)) return;
  heartbeatBusy = true;
  const server = SERVER, key = K;
  try {
    const r = await fetchT(remote("/api/ping") + `&sync=${sync.running ? 1 : 0}&total=${sync.total}&done=${sync.done}&failed=${sync.failed}`, 5000);
    if (SERVER !== server || K !== key) return;
    if (!r.ok) { setConn(false); return; }
    if (!connected) await loadLibrary(false);
  } catch { if (SERVER === server && K === key) setConn(false); }
  finally { heartbeatBusy = false; }
}

function onLibrary() {
  if (!P.queue.length || P.queue.every((id) => !trackById(id)) || (!startupPicked && P.qi < 0)) {
    const {queue, first} = window.ZmStartupQueue(allIds(), store.get("zm_last_startup"), id => {
      const t = trackById(id);
      return !!t && (!!localMedia(t) || (connected && !t.missing));
    });
    P.queue = queue;
    P.baseQueue = queue.slice();
    P.qi = -1;
    P.dirty = true;
    if (first !== null) {
      if (P.shuffle) P.queue = [first, ...shuffled(queue.slice(1))];
      store.set("zm_last_startup", first);
      playIndex(0, false);
    }
  }
  renderAll();
}

// ---------- подключение по USB (ПК сам кладёт ключ через adb) ----------
let adbAuto = false, adbBusy = false;
async function readAdbLink() {
  if (adbBusy) return;
  adbBusy = true;
  try {
    const r = await Filesystem.readFile({ path: "zm_connect.json", directory: Directory.External, encoding: Encoding.UTF8 });
    const cfg = JSON.parse(typeof r.data === "string" ? r.data : await r.data.text());
    if (!cfg || !cfg.server || !cfg.k || String(cfg.t) === store.get("zm_adb_t")) return;
    store.set("zm_adb_t", String(cfg.t));
    SERVER = normUrl(cfg.server); K = cfg.k;
    store.set("zm_server", SERVER); store.set("zm_k", K);
    adbAuto = !!cfg.autoSync;
    toast("Подключено к ПК по USB");
    await loadLibrary(true);
  } catch (e) { /* файла нет — телефон не подключали по кабелю */ }
  finally { adbBusy = false; }
}

// ---------- загрузка треков на телефон ----------
let syncErrs = [];
const sync = { running: false, cancel: false, done: 0, failed: 0, total: 0, bytesDone: 0, bytesTotal: 0, cur: 0 };
const missing = () => allTracks().filter((t) => !t.missing && (!dl[t.id] || (t.size && dl[t.id].size !== t.size)));

// Папки music/ и covers/ надо создать заранее: нативная downloadFile сама их не создаёт (ошибка ENOENT).
async function ensureDirs() {
  for (const d of ["music", "covers"]) {
    try { await Filesystem.mkdir({ path: d, directory: DIR, recursive: true }); } catch (e) { /* уже есть */ }
  }
}
function toB64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
// Запасной путь: качаем потоком через fetch и дописываем файл кусками (не держим весь трек в памяти).
async function streamDownload(url, path, track) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error("ПК ответил " + r.status);
  const TH = 786432; // кратно 3, чтобы base64 кусков склеивался без искажений
  let buf = new Uint8Array(0), first = true, got = 0;
  const write = async (bytes) => {
    const data = toB64(bytes);
    if (first) { first = false; await Filesystem.writeFile({ path, directory: DIR, data, recursive: true }); }
    else await Filesystem.appendFile({ path, directory: DIR, data });
  };
  const push = (chunk) => { const n = new Uint8Array(buf.length + chunk.length); n.set(buf); n.set(chunk, buf.length); buf = n; };
  const reader = r.body && r.body.getReader ? r.body.getReader() : null;
  if (!reader) { await write(new Uint8Array(await r.arrayBuffer())); return; }
  for (;;) {
    const { done, value } = await reader.read();
    if (value) { push(value); got += value.length; if (track) { sync.cur = got; if (sync.running) updateProgress(); } }
    while (buf.length >= TH) { await write(buf.subarray(0, TH)); buf = buf.slice(TH); }
    if (done) break;
  }
  if (buf.length || first) await write(buf);
}

async function downloadOne(t) {
  const ext = String(t.ext || "mp3").replace(/[^a-z0-9]/gi, "") || "mp3";
  if (t.missing) throw new Error("файла нет на ПК (удалён или перемещён)");
  const path = `music/${t.id}.${ext}`;
  const url = remote(`/media/${t.id}`);
  const errs = [];
  let ok = false;
  for (let attempt = 0; attempt < 3 && !ok; attempt++) {
    sync.cur = 0;
    try {
      if (attempt === 0) {
        await ensureDirs();
        await Filesystem.downloadFile({ url, path, directory: DIR, recursive: true, progress: true });
      } else {
        try { await Filesystem.deleteFile({ path, directory: DIR }); } catch (e2) { /* нет файла */ }
        await ensureDirs();
        await streamDownload(url, path, true);
      }
      let size = 0;
      try { size = (await Filesystem.stat({ path, directory: DIR })).size || 0; } catch (e) { /* stat не критичен */ }
      if (t.size && size && Math.abs(size - t.size) > 1024) throw new Error(`размер ${size} вместо ${t.size}`);
      ok = true;
    } catch (e) {
      errs.push((e && (e.message || e.errorMessage)) || String(e));
      try { await Filesystem.deleteFile({ path, directory: DIR }); } catch (e2) { /* ignore */ }
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    }
  }
  if (!ok) throw new Error(errs.join(" | "));
  let cover = false;
  if (t.cover) {
    const cpath = `covers/${t.id}.jpg`;
    try { await Filesystem.downloadFile({ url: remote(`/cover/${t.id}`), path: cpath, directory: DIR, recursive: true }); cover = true; }
    catch (e) {
      try { await streamDownload(remote(`/cover/${t.id}`), cpath, false); cover = true; } catch (e2) { /* без обложки */ }
    }
  }
  dl[t.id] = { ext, size: t.size || 0, cover };
  saveDl();
  if (cur()?.id === t.id) window.ZmCoverTint.update(coverSrc(t), t.cover || "");
}

async function runSync(list) {
  if (sync.running || mDeleting) { toast("Синхронизация или удаление уже идёт"); return; }
  if (!connected) { toast("Нет связи с ПК"); return; }
  list = [...new Map((list || missing()).map(t => [t.id, t])).values()];
  if (!list.length) { toast("Всё уже скачано"); return; }
  Object.assign(sync, { running: true, cancel: false, done: 0, failed: 0, total: list.length, bytesDone: 0, bytesTotal: list.reduce((s, t) => s + (t.size || 0), 0), cur: 0 });
  renderSyncUI();
  void phoneHeartbeat();
  let failed = 0;
  const errs = [];
  const syncServer = SERVER, syncKey = K;
  for (const t of list) {
    if (sync.cancel || SERVER !== syncServer || K !== syncKey) { sync.cancel = true; break; }
    try { await downloadOne(t); } catch (e) {
      failed++; sync.failed = failed;
      errs.push(`${t.artist ? t.artist + " — " : ""}${t.title}: ${(e && (e.message || e.errorMessage)) || e}`);
      try { const r = await fetchT(`${SERVER}/manifest.webmanifest`, 3000); if (!r.ok) throw new Error(); } catch (e2) { toast("Связь с ПК потеряна"); setConn(false); sync.done++; break; }
    }
    sync.done++;
    sync.bytesDone += t.size || 0;
    sync.cur = 0;
    updateProgress();
    refreshRow(t.id);
    if (sync.done === sync.total || sync.done % 5 === 0) void phoneHeartbeat();
  }
  if (!sync.cancel && connected && sync.done === sync.total && !failed && settings.cleanup) await cleanup();
  const cancelled = sync.cancel || !connected;
  sync.running = false;
  void phoneHeartbeat();
  syncErrs = errs;
  renderSyncUI();
  if(curView === "library") renderLibrary();
  if(curView === "collection") renderCollection();
  if(curView === "playlists") renderPlaylists();
  if(curView === "likes") renderLikes();
  if(curView === "artists") ZmArtists.open(artistsEnv());
  renderMobileBulk();
  toast(cancelled ? "Синхронизация остановлена" : failed ? `Не скачалось: ${failed}. Подробности во вкладке «Синхр.»` : "Синхронизация завершена");
}

async function deleteLocal(id) {
  const d = dl[id];
  if (!d) return;
  try { await Filesystem.deleteFile({ path: `music/${id}.${d.ext}`, directory: DIR }); } catch (e) { /* уже нет */ }
  if (d.cover) { try { await Filesystem.deleteFile({ path: `covers/${id}.jpg`, directory: DIR }); } catch (e) { /* ignore */ } }
  delete dl[id];
  saveDl();
  const track = cur();
  if (track?.id === id) window.ZmCoverTint.update(coverSrc(track), track.cover || "");
  if (own.some((o) => o.id === id)) { own = own.filter((o) => o.id !== id); saveOwn(); reindex(); }
}
async function cleanup() {
  for (const id of Object.keys(dl)) if (!trackById(id)) await deleteLocal(id);
}

let firstSyncPending = false;
async function maybeFirstSync() {
  if (sync.running || firstSyncPending) return;
  const miss = missing();
  if (!miss.length) return;
  if (adbAuto) { adbAuto = false; store.set("zm_asked", "1"); runSync(miss); return; }
  if (!store.get("zm_asked")) {
    firstSyncPending = true;
    const syncServer = SERVER, syncKey = K;
    const gb = (miss.reduce((s, t) => s + (t.size || 0), 0) / 1073741824).toFixed(1);
    let accepted = false;
    try { accepted = await window.ZmDialogs.ask("download", {count:miss.length, size:gb}); }
    finally { firstSyncPending = false; }
    if (SERVER !== syncServer || K !== syncKey) return;
    store.set("zm_asked", "1");
    if (accepted) runSync(missing());
    else { settings.auto = false; saveSettings(); renderSyncUI(); }
    return;
  }
  if (!settings.auto) return;
  let st = null;
  try { st = await Network.getStatus(); } catch (e) { /* ignore */ }
  if (settings.wifiOnly && st && st.connectionType !== "wifi") return;
  runSync(miss);
}

// ---------- рендер ----------
function renderAll() {
  renderSource(); renderCarousel(); renderNow();
  if(curView === "library") renderLibrary();
  if(curView === "playlists") renderPlaylists();
  if(curView === "likes") renderLikes();
  if(curView === "collection") renderCollection();
  if(curView === "artists") ZmArtists.open(artistsEnv());
  renderSyncUI(); renderMobileBulk();
}

function thumbStyle(t) { const c = coverSrc(t); return c ? `style="background-image:url('${c}')"` : ""; }
function dlIcon(t) { return dl[t.id] ? IC.check : IC.down; }
let mSelecting=false, mSelected=new Set(), mDeleting=false;
const ml=(i,n)=>window.ZmLibText(i,n);
function renderMobileBulk(){
  mSelected=new Set([...mSelected].filter(id=>dl[id]));
  const paint = (id, icon, label) => window.ZmLibraryUI.icon($(id), icon, label);
  paint("fAdd", "upload", "+ Добавить файлы");
  paint("mDeleteAll", "remove", ml(14));
  paint("mResetTags", "reset", "Сбросить все теги");
  paint("mSelect", mSelecting ? "clear" : "select", ml(mSelecting?5:3));$("mSelect").setAttribute("aria-pressed",String(mSelecting));
  $("mSelectAll").classList.toggle("hidden",!mSelecting);$("mSelectAll").textContent=ml(4);
  $("mDeleteSelected").classList.toggle("hidden",!mSelecting);$("mDeleteSelected").textContent=ml(6);
  $("mResetSelectedTags").classList.toggle("hidden",!mSelecting);$("mResetSelectedTags").disabled=!mSelected.size;$("mResetTags").disabled=!allTracks().length;
  $("mDeleteSelected").disabled=mDeleting||sync.running||!mSelected.size;$("mDeleteAll").disabled=mDeleting||sync.running||!Object.keys(dl).length;
  $("mSelectedCount").textContent=mSelecting?ml(8,mSelected.size):"";
}
async function removeDownloads(ids,kind="message"){
  if(mDeleting||sync.running)return;
  const chosen=[...new Set(ids)].filter(id=>dl[id]);if(!chosen.length)return;
  mDeleting=true;renderMobileBulk();
  try{
    const accepted=kind==="track"?await window.ZmDialogs.ask("track",{name:trackById(chosen[0])?.title||""}):kind==="wipe"?await window.ZmDialogs.ask("wipe"):await window.ZmDialogs.ask("message",{title:ml(12),text:ml(13,chosen.length),ok:ml(2),danger:true});
    if(!accepted||sync.running)return;
    settings.auto=false;saveSettings();
    if(chosen.includes(cur()?.id)){cancelFade();A.pause();A.removeAttribute("src");A.load();P.qi=-1;P.queue=[];}
    for(const id of chosen)await deleteLocal(id);
    mSelected.clear();renderAll();
  }finally{mDeleting=false;renderMobileBulk();}
}
function row(t, ids, selectable=false) {
  const el = document.createElement("div");
  el.className = "row" + (dl[t.id] ? " local" : "");
  el.dataset.id = t.id;
  el.innerHTML = `<div class="thumb">${esc((t.title || "?").charAt(0).toUpperCase())}</div>
    <div class="info"><b data-i18n-ignore>${esc(t.title)}${window.ZmOnline?.hasSourceTag?.(t)?'<span class="zm-youtube-mark" title="Тег YouTube" aria-label="Тег YouTube"></span>':''}</b><span>${ZmArtists.links(t.artist,esc)}${t.tags && t.tags.length ? " · " + esc(t.tags.slice(0, 3).join(", ")) : ""}</span></div>
    <button class="dlb ${dl[t.id] ? "on" : ""}" aria-label="Скачать">${dlIcon(t)}</button>`;
  window.ZmListPerf.image(el.querySelector(".thumb"),coverSrc(t));
  el.onclick = () => { P.source = "playlist"; renderSource(); startQueue(ids, ids.indexOf(t.id)); };
  if(selectable&&!mSelecting){const edit=document.createElement("button");edit.type="button";edit.className="chip track-meta-edit";window.ZmLibraryUI.icon(edit,"edit","Редактировать данные трека");edit.onclick=e=>{e.stopPropagation();editMobileTrack(t);};el.insertBefore(edit,el.querySelector(".dlb"));}
  if(selectable&&mSelecting){
    el.classList.add("bulk-select");el.classList.toggle("bulk-selected",mSelected.has(t.id));
    const cb=document.createElement("input");cb.type="checkbox";cb.className="bulk-check";cb.checked=mSelected.has(t.id);cb.disabled=!dl[t.id];cb.setAttribute("aria-label",t.title);el.prepend(cb);
    const change=()=>{if(cb.checked)mSelected.add(t.id);else mSelected.delete(t.id);el.classList.toggle("bulk-selected",cb.checked);renderMobileBulk();};
    cb.onclick=e=>e.stopPropagation();cb.onchange=change;el.onclick=()=>{if(!cb.disabled){cb.checked=!cb.checked;change();}};
  }
  el.querySelector(".dlb").onclick = async (e) => {
    e.stopPropagation();
    if (dl[t.id]) {
      await removeDownloads([t.id],"track");
    } else runSync([t]);
  };
  return el;
}
function editMobileTrack(t){ZmStudioDialog("Данные трека",({d,body,button})=>{const fields={};for(const [key,label] of [["title","Название трека"],["artist","Исполнитель"],["album","Альбом"],["year","Год"],["track","Номер трека"]]){const l=document.createElement("label"),input=document.createElement("input");l.textContent=label;input.value=t[key]??"";input.type=key==="year"||key==="track"?"number":"text";l.append(input);body.append(l);fields[key]=input;}button("Сохранить",()=>{const values=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value.trim()]));values.title=values.title||t.title;values.artist=values.artist||t.artist;values.year=Number(values.year)||null;values.track=Number(values.track)||null;localEdits[t.id]={...localEdits[t.id],...values};d.close();saveLocalEdits();});button("Сбросить теги",()=>{d.close();void resetMobileTags([t.id]);});});}
async function resetMobileTags(ids){if(!ids.length)return;if(!await ZmDialogs.ask("message",{title:"Сбросить теги",text:`Удалить теги у ${ids.length} треков на этом устройстве?`,ok:"Сбросить"}))return;for(const id of ids)localEdits[id]={...localEdits[id],tags:[]};saveLocalEdits();}
function refreshRow(id) {
  const t = trackById(id);
  document.querySelectorAll(`.row[data-id="${CSS.escape(id)}"]`).forEach((r) => {
    r.classList.toggle("local", !!dl[id]);
    const b = r.querySelector(".dlb");
    if (b && t) { b.innerHTML = dlIcon(t); b.classList.toggle("on", !!dl[id]); }
  });
}
function fill(box, tracks, selectable=false, emptyText=lib ? "Здесь пока пусто" : "Подключись к ПК во вкладке «Синхр.»") {
  window.ZmListPerf.clear(box);
  if (!tracks.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = emptyText;
    box.append(empty);
    return;
  }
  const ids = tracks.map((t) => t.id);
  window.ZmListPerf.fill(box,tracks,t=>{
    const el=row(t,ids,selectable);
    el.classList.toggle("playing",cur()?.id===t.id);
    return el;
  },{clearFirst:false});
}
let markedId;
function markPlaying(rebuilt = false) {
  const id = cur()?.id;
  if (!rebuilt && id === markedId) return;
  for (const row of document.querySelectorAll(".row.playing")) row.classList.remove("playing");
  if (id) for (const row of document.querySelectorAll('.row[data-id="' + CSS.escape(id) + '"]')) row.classList.add("playing");
  markedId = id;
}
let activeTrackTag = null;
function clearTrackTag() { activeTrackTag = null; $("mobileTagHead").hidden = true; }
function openTrackTag(tag) {
  activeTrackTag = tag; $("mobileTagTitle").textContent = tag; $("mobileTagHead").hidden = false;
  $("q").value = ""; onlyLocal = false; $("fAll").classList.add("active"); $("fLocal").classList.remove("active");
  mSelected.clear(); show("library"); $("v-library").scrollTop=0;
}
function matchingTracks() {
  const q = $("q").value.trim().toLowerCase();
  let tracks = allTracks();
  if (onlyLocal) tracks = tracks.filter((t) => dl[t.id]);
  if (activeTrackTag !== null) tracks = window.ZmPlaybackRules.byTag(tracks, activeTrackTag);
  return q ? window.ZmSearch(tracks, q) : tracks;
}
const libraryCatalog = window.ZmLibraryUI.catalogControls(renderLibrary);
function filteredTracks() { return libraryCatalog.filter(matchingTracks()); }
function renderLibrary() {
  const tracks = libraryCatalog.update(matchingTracks());
  fill($("libList"), tracks, true, libraryCatalog.active() ? "Нет треков по выбранным фильтрам" : undefined);
  renderMobileBulk();
}
function playlistCard(p) {
  const uniqueIds = [...new Set(p.trackIds)];
  const have = uniqueIds.filter(id=>dl[id]).length;
  const c=document.createElement("button"); c.type="button"; c.className="plcard";
  c.innerHTML=`<div class="big">${esc((p.name||"?").charAt(0).toUpperCase())}</div><b data-i18n-ignore>${esc(p.name)}</b><span class="muted">${have}/${uniqueIds.length} ${esc(trPhone("на телефоне"))}</span>`;
  if(typeof p.cover==="string" && p.cover.startsWith("data:image/jpeg;base64,")){
    const image=document.createElement("img");image.className="playlist-cover";image.alt="";image.loading="lazy";image.decoding="async";image.src=p.cover;c.querySelector(".big").replaceWith(image);
  }
  c.onclick=()=>{openedPl=p.id;if(curView!=="playlists")show("playlists");else renderPlaylists();};
  return c;
}
function renderCollection(){
  const tracks=allTracks().filter(t=>dl[t.id]), ids=tracks.map(t=>t.id), pls=availablePlaylists();
  $("collectionTrackCount").textContent=String(tracks.length);
  $("collectionPlaylistCount").textContent=String(pls.filter(p=>p.id!==ZmLikes.ID).length);
  $("likesCount").textContent=String((pls.find(p=>p.id===ZmLikes.ID)?.trackIds||[]).filter(id=>trackById(id)).length);
  const lb=$("collectionLikes"),liked=likedTracks(),tb=$("collectionTracks"), pb=$("collectionPlaylists"), ab=$("collectionArtists"), dailyTile=$("dailyHint");
  for(const box of [tb,pb,ab,lb])window.ZmListPerf.clear(box);
  for(const t of liked.slice(0,8)){const el=row(t,liked.map(t=>t.id));el.classList.toggle("playing",cur()?.id===t.id);lb.append(el);}
  for(const t of tracks.slice(0,8)){const el=row(t,ids);el.classList.toggle("playing",cur()?.id===t.id);tb.appendChild(el);}
  for(const p of pls.filter(p=>p.id!==ZmLikes.ID).slice(0,6))pb.appendChild(playlistCard(p));pb.append(dailyTile);
  const artists=ZmArtists.preview(artistsEnv(),6);
  $("collectionArtistCount").textContent=String(artists.total);
  for(const a of artists.items){const el=document.createElement("button");el.type="button";el.className="collection-artist";
    el.innerHTML=`<span class="collection-portrait">${esc((a.name||"?").charAt(0).toUpperCase())}</span><b data-i18n-ignore>${esc(a.name)}</b><span class="muted">${a.tracks}</span>`;
    window.ZmListPerf.image(el.querySelector(".collection-portrait"),a.cover);el.onclick=()=>goArtist(a.name);ab.appendChild(el);}
  for(const box of [tb,pb,ab,lb])if(!box.childElementCount){const empty=document.createElement("div");empty.className="empty";empty.textContent=trPhone("Здесь пока пусто");box.appendChild(empty);}
  ZmRecommendations.render($("localRecommendations"),{
    tracks:()=>allTracks().filter(t=>dl[t.id]||connected&&!t.missing),plays:id=>localListening.plays[id],liked:pls.find(p=>p.id===ZmLikes.ID)?.trackIds||[],
    play:ids=>{if(window.ZmTogether?.isGuest())return;P.source="playlist";renderSource();startQueue(ids);show("player");},
    propose:t=>ZmRecommendations.proposeTags(t,tagsFromGenre,tagsFromLanguage),
    apply:rows=>{for(const r of rows){const t=trackById(r.id);if(t){const current=ZmRecommendations.proposeTags(t,tagsFromGenre,tagsFromLanguage);localEdits[t.id]={...localEdits[t.id],...ZmRecommendations.applyTags(t,r.extra.filter(x=>current.includes(x)))};}}saveLocalEdits();}
  });
}
function likedTracks(){return [...new Set(availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds||[])].map(trackById).filter(Boolean);}
function renderLikes(){const tracks=likedTracks(),ids=tracks.map(t=>t.id),box=$("likesTracks");$("likesPlay").disabled=!tracks.some(t=>dl[t.id]||connected&&!t.missing);ZmListPerf.clear(box);if(!tracks.length){const empty=document.createElement("div");empty.className="empty";empty.textContent="Здесь пока пусто";box.append(empty);return;}ZmListPerf.fill(box,tracks,t=>{const el=row(t,ids);el.classList.toggle("playing",cur()?.id===t.id);const edit=document.createElement("button");edit.type="button";edit.className="chip track-meta-edit";window.ZmLibraryUI.icon(edit,"edit","Редактировать данные трека");edit.onclick=e=>{e.stopPropagation();editMobileTrack(t);};el.insertBefore(edit,el.querySelector(".dlb"));const b=document.createElement("button");b.type="button";b.className="chip zm-unlike";b.textContent="♥";b.setAttribute("aria-label",ZmI18n.t("Убрать из лайков"));b.onclick=e=>{e.stopPropagation();changeMobileLikes([t.id],false);};el.insertBefore(b,el.querySelector(".dlb"));return el;},{clearFirst:false});}
function renderMobileLike(){if(window.ZmOnline?.isPlaying())return;const t=cur(),liked=!!t&&!!availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds.includes(t.id);for(const id of ["bLike","mLike"]){const b=$(id);if(!b)continue;b.disabled=!t||t.provider==="stream";b.classList.toggle("on",liked);b.setAttribute("aria-pressed",String(liked));b.setAttribute("aria-label",trPhone(liked?"Убрать из лайков":"В лайки"));}}
function renderPlaylists() {
  const pls = availablePlaylists();
  if(openedPl===ZmLikes.ID){openedPl=null;show("likes");return;}
  if (openedPl && !pls.find((p) => p.id === openedPl)) openedPl = null;
  if (openedPl) {
    const pl = pls.find((p) => p.id === openedPl);
    $("plGrid").classList.add("hidden");
    $("plDetail").classList.remove("hidden");
    const isLikes=pl.id===ZmLikes.ID;
    $("plTitle").textContent = isLikes?ZmLikes.NAME:pl.name;

    const tracks=[...new Set(pl.trackIds)].map(trackById).filter(Boolean);
    if(isLikes){const ids=tracks.map(t=>t.id),box=$("plList");ZmListPerf.clear(box);
      if(!tracks.length){const empty=document.createElement("div");empty.className="empty";empty.textContent="Здесь пока пусто";box.append(empty);}
      ZmListPerf.fill(box,tracks,t=>{const el=row(t,ids);el.classList.toggle("playing",cur()?.id===t.id);const b=document.createElement("button");b.type="button";b.className="chip zm-unlike";b.textContent="♥";b.setAttribute("aria-label",ZmI18n.t("Убрать из лайков"));b.onclick=e=>{e.stopPropagation();changeMobileLikes([t.id],false);};el.insertBefore(b,el.querySelector(".dlb"));return el;},{clearFirst:false});
    }else fill($("plList"),tracks);
    return;
  }
  $("plDetail").classList.add("hidden");
  $("plGrid").classList.remove("hidden");
  window.ZmListPerf.clear($("plGrid"));
  const regularPlaylists=pls.filter(p=>p.id!==ZmLikes.ID);
  if(!regularPlaylists.length)$("plGrid").innerHTML = `<div class="empty" style="grid-column:1/-1">Плейлистов пока нет. Создай их в приложении на ПК</div>`;
  window.ZmListPerf.fill($("plGrid"),regularPlaylists,playlistCard,{size:24,clearFirst:false});
}

function updateProgress() {
  const pct = sync.total ? (sync.done / sync.total) * 100 : 0;
  const fraction = String(Math.max(0, Math.min(1, pct / 100)));
  for (const id of ["syncBar", "bannerBar"]) {
    const style = $(id).style;
    if (style.getPropertyValue("--zm-sync-fraction") !== fraction) style.setProperty("--zm-sync-fraction", fraction);
  }
  const txt = `Скачано ${Math.max(0, sync.done - sync.failed)} из ${sync.total} · осталось ${Math.max(0, sync.total - sync.done)}${sync.failed ? " · ошибок: " + sync.failed : ""}`;
  for (const id of ["syncText", "bannerText"]) {
    const el = $(id);
    if (el.textContent !== txt) el.textContent = txt;
  }
}
function renderSyncUI() {
  $("srvStatus").textContent = !SERVER ? "Не подключено" : connected ? `Подключено · ${SERVER.replace("http://", "")}` : "Нет связи с ПК (треки с телефона играют)";
  $("srvStatus").className = "status" + (connected ? " ok" : "");
  const tr = allTracks();
  const have = tr.filter((t) => dl[t.id]).length;
  const bytes = Object.values(dl).reduce((s, d) => s + (d.size || 0), 0);
  $("syncInfo").textContent = lib ? `На телефоне: ${have} из ${tr.length} треков · ${fmtBytes(bytes)}` : "Библиотека ещё не загружена";
  const miss = missing().length;
  $("syncGo").disabled = sync.running || !connected || (!!lib && !miss);
  $("syncGo").textContent = !lib || miss ? `Синхронизировать${miss ? " (" + miss + ")" : ""}` : "Всё синхронизировано";
  $("flow").classList.toggle("on", connected);
  $("flow").classList.toggle("run", connected && sync.running);
  $("syncCancel").classList.toggle("hidden", !sync.running);
  $("syncBox").classList.toggle("hidden", !sync.running);
  $("syncBanner").classList.toggle("hidden", !sync.running);
  $("syncErr").classList.toggle("hidden", !syncErrs.length || sync.running);
  $("syncErrList").textContent = syncErrs.join("\n");
  $("tAuto").checked = settings.auto;
  $("tWifi").checked = settings.wifiOnly;
  $("tClean").checked = settings.cleanup;
  if (sync.running) updateProgress();
}

// ---------- источник: плейлист / ВОЛНА ----------
function renderSource() {
  renderMobileLike();
  const pls = availablePlaylists();
  const sel = $("plSelect");
  sel.innerHTML = `<option value="all">Вся библиотека</option>` + pls.map((p) => `<option data-i18n-ignore value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
  sel.value = pls.some((p) => p.id === P.plId) ? P.plId : "all";
  P.plId = sel.value;
  $("moods").innerHTML = MOODS.map((m) => `<span class="tag ${P.tags.has(m) ? "sel" : ""}" data-m="${m}">${window.ZmMusicIcons?.markup(m)||""}${m}</span>`).join("");
  window.ZmStudioWave?.set([...new Set([...MOODS,"Любимое","Незнакомое","Популярное","Русский","Английский","Иностранный","Без слов","Рок","Поп","Хип-хоп","РЭП","Электроника","Джаз","Классика","Лоу-фай","Метал","Инди","R&B","Фолк","Акустика","Регги","Кантри","Латино","Шансон","Саундтрек",...allTracks().flatMap(t=>t.tags||[])])], P.tags, tags => {const before=P.tags;P.tags=new Set(tags);if(!buildWave().length){P.tags=before;toast("Нет треков по этим фильтрам");return;}setSource("wave"); });
  $("srcPl").classList.toggle("active", P.source === "playlist");
  $("srcWave").classList.toggle("active", P.source === "wave");
  sel.classList.toggle("hidden", P.source === "wave");
  $("moods").classList.toggle("hidden", P.source !== "wave");
}
function sourceIds() {
  if (P.plId === "all") return allIds();
  const pl = availablePlaylists().find((p) => p.id === P.plId);
  return pl ? pl.trackIds.filter((id) => trackById(id)) : [];
}
function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function buildWave() {
  const pool=allTracks().filter(t=>(dl[t.id]||connected&&!t.missing)&&!window.ZmPlaybackRules.isSkit(t));
  const liked=availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds||[];
  const plays=id=>localListening.plays[id];
  const filtered=window.ZmStudioFilter(pool,[...P.tags],plays,liked);
  return ZmRecommendations.wave(filtered.tracks,{selected:filtered.tags,plays,liked,recent:P.recent,previous:P.queue,current:P.queue[P.qi],profileTracks:pool});
}

function setSource(src) { if(globalThis.ZmTogether?.isGuest())return; window.ZmStudioHeading?.(src === "wave" ? ([...P.tags].join(" · ") || null) : null,"wave"); P.source = src; renderSource(); startQueue(src === "wave" ? buildWave() : sourceIds()); }

// ---------- очередь и воспроизведение ----------
function reshuffleNow() {
  if (P.source !== "playlist" || P.qi < 0 || !P.queue.length) return;
  if (P.shuffle) {
    const played = P.queue.slice(0, P.qi + 1);
    P.queue = [...played, ...shuffled([...new Set(P.queue.slice(P.qi + 1))].filter(id => !played.includes(id)))];
  } else {
    const original = [...new Set(P.baseQueue || sourceIds())];
    const played = P.queue.slice(0, P.qi + 1);
    const rest = new Set(P.queue.slice(P.qi + 1));
    P.queue = [...played, ...original.filter(id => rest.has(id) && !played.includes(id)), ...[...rest].filter(id => !original.includes(id) && !played.includes(id))];
  }
  P.dirty = true;
  renderCarousel();
  renderNow();
}

function startQueue(ids, start = 0) {
  if(globalThis.ZmTogether?.isGuest())return;
  window.ZmOnline?.cancelMixedLocal?.();
  window.ZmStudioHeading?.(P.source === "wave" ? ([...P.tags].join(" · ") || null) : null,"wave");
  P.dirty = true;
  if (!ids.length) { cancelFade(); A.pause(); listeningDecks.get(A).stop(); A.removeAttribute("src"); A.load(); P.queue = []; P.qi = -1; renderCarousel(); renderNow(); return; }
  const firstId = ids[start];
  let q = [...new Set(ids)];
  start = Math.max(0, q.indexOf(firstId));
  P.baseQueue = q.slice();
  if (P.shuffle && P.source === "playlist") {
    const first = q[start];
    q = shuffled(q.filter((x) => x !== first));
    q.unshift(first);
    start = 0;
  }
  P.queue = q;
  playIndex(start, true, 1);
}
function playIndex(i, autoplay = true, skip = 0, tries = 0, roomSync = false) {
  if(globalThis.ZmTogether?.isGuest()&&!roomSync)return;
  if (i < 0 || i >= P.queue.length) return;
  const t = trackById(P.queue[i]);
  if (!t) return;
  const src = mediaSrc(t);
  if (!src) {
    // трек не скачан и ПК недоступен — пробуем следующий доступный
    if (skip && tries < P.queue.length) return playIndex((i + skip + P.queue.length) % P.queue.length, autoplay, skip, tries + 1);
    toast("Трек не скачан, а связи с ПК нет");
    return;
  }
  window.ZmOnline?.cancelMixedLocal?.();
  window.ZmOnline?.stop();
  window.ZmAudioProviders?.select(t);
  cancelFade();
  P.qi = i;
  startupPicked = true;
  P.recent.push(t.id);
  if (P.recent.length > 12) P.recent.shift();
  if(t.provider !== "stream")store.set("zm_last", t.id);
  srcKind = t.provider === "stream" ? "stream" : localMedia(t) ? "local" : "remote";
  listeningDecks.get(A).stop();
  A.src = src;
  if(t.provider !== "stream")listeningDecks.get(A).start(t.id);
  if (autoplay) A.play().then(()=>{if(cur()?.id===t.id&&t.provider==="stream"&&!window.ZmOnline?.isPlaying()){window.ZmAudioProviders.report("Аудиопоток запущен");if(curView==="online"||curView==="settings")show("player");}}).catch(() => {if(cur()?.id===t.id&&t.provider==="stream"&&!window.ZmOnline?.isPlaying())window.ZmAudioProviders.report("Не удалось запустить поток. Проверьте ссылку, формат и CORS.");}); else A.load();
  if (P.dirty) { P.dirty = false; renderCarousel(); }
  renderNow(skip);
  markPlaying();
}
function nextIndex(manual) {
  if(globalThis.ZmTogether?.isGuest())return -1;
  if (!P.queue.length) return -1;
  if (P.repeat === 2 && !manual) return P.qi;
  const n = P.qi + 1;
  if (n < P.queue.length) return n;
  if (P.source === "wave") { const q = buildWave(); if (!q.length) return -1; P.queue = q; P.dirty = true; return 0; }
  return P.repeat === 1 || manual ? 0 : -1;
}
function next() { if(window.ZmOnline?.localStep?.(1))return; const n = nextIndex(true); if (n >= 0) playIndex(n, true, 1); }
function prev(forceTrack = false) {
  if(globalThis.ZmTogether?.isGuest())return;
  if (!P.queue.length) return;
  if (forceTrack !== true && A.currentTime > 3) { A.currentTime = 0; return; }
  if(window.ZmOnline?.localStep?.(-1))return;
  playIndex(P.qi > 0 ? P.qi - 1 : P.queue.length - 1, true, -1);
}
// Only swipe on the track area, not on playback controls or vertical scrolling.
let miniSwipeClickSuppressedUntil = 0;
function bindMiniSwipe(element, onPrevious, onNext) {
  let gesture = null;
  element.addEventListener("pointerdown", e => {
    if (e.isPrimary === false || e.button !== 0) return;
    miniSwipeClickSuppressedUntil = 0;
    gesture = null;
    if (e.target.closest("button,input,select,textarea,a,[role=button]")) return;
    if (!e.target.closest("#miniTrack,#miniInfo,#miniCover")) return;
    gesture = {id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  element.addEventListener("pointermove", e => {
    if (gesture?.id !== e.pointerId) return;
    const dx = Math.abs(e.clientX - gesture.x), dy = Math.abs(e.clientY - gesture.y);
    if (dy > 22 && dy > dx) gesture = null;
  });
  element.addEventListener("pointercancel", () => { gesture = null; });
  element.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") gesture = null; });
  element.addEventListener("pointerup", e => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y;
    gesture = null;
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    miniSwipeClickSuppressedUntil = performance.now() + 550;
    if (dx < 0) onNext(); else onPrevious();
  });
  element.addEventListener("click", e => {
    if (e.detail !== 0 && performance.now() < miniSwipeClickSuppressedUntil && !e.target.closest("button")) {
      e.preventDefault(); e.stopImmediatePropagation(); miniSwipeClickSuppressedUntil = 0;
    }
  }, true);
}
function toggle() {
  if(globalThis.ZmTogether?.isGuest())return;
  if (!A.src) { setSource(P.source); return; }
  if (A.paused) A.play().catch(() => {}); else A.pause();
}

// ---------- 3D-карусель (рисуем только ближайшие обложки) ----------
const carEls = new Map();
function renderCarousel() { $("carousel").innerHTML = ""; carEls.clear(); layoutCarousel(); }
function openCurrentAlbum() {
  const t = cur();
  if (t && ZmArtists.goTrackAlbum(t,artistsEnv())) show("artists");
}
function syncCoverEl(el, i, t) {
  const c = coverSrc(t) || "";
  if (el.dataset.trackId !== String(t.id) || el.dataset.coverSrc !== c) {
    if (c) {
      el.style.background = `url("${c}") center/cover`;
      el.innerHTML = `<span class="cap" data-i18n-ignore>${esc(t.title)}</span>`;
    } else {
      el.style.background = gradientFor(t.title || "?");
      el.innerHTML = `<span class="glyph">${esc((t.title || "?").charAt(0).toUpperCase())}</span><span class="cap" data-i18n-ignore>${esc(t.title)}</span>`;
    }
  }
  el.dataset.trackId = String(t.id);
  el.dataset.queueIndex = String(i);
  el.dataset.coverSrc = c;
  el.setAttribute("role", "button");
  el.tabIndex = 0;
  el.setAttribute("aria-label", t.title || "Трек");
  el.onclick = () => (i === P.qi ? openCurrentAlbum() : playIndex(i));
  el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } };
}
function makeCover(i, t) {
  const el = document.createElement("div");
  el.className = "cover";
  syncCoverEl(el, i, t);
  return el;
}
function posCover(el, off, cs) {
  const a = Math.abs(off), far = a >= 2;
  const geometry = `${off}:${cs}`;
  if (el.dataset.geometry === geometry) return;
  el.dataset.geometry = geometry;
  el.classList.toggle("center", a === 0);
  el.style.opacity = a === 0 ? 1 : (a === 1 ? .76 : .36);
  el.style.pointerEvents = far ? "none" : "auto";
  el.style.filter = "none";
  el.style.zIndex = String(20 - Math.min(a, 4));
  const stride = cs * .93 + 12;
  const scale = a === 0 ? 1 : (a === 1 ? .86 : .7);
  el.style.transform = `translateX(${off * stride}px) scale(${scale})`;
}
function layoutCarousel(direction = 0) {
  const box = $("carousel"), cs = box.offsetWidth || 200;
  const n = P.queue.length, c = P.qi;
  const step = Math.sign(direction);
  const old = new Map(carEls), used = new Set();
  carEls.clear();
  if (!n || c < 0) {
    for (const el of old.values()) el.remove();
    return;
  }
  const offsets = n <= 1 ? [0] : (n === 2 ? [-1, 0, 1] : [-2, -1, 0, 1, 2]);
  const pool = [...old.values()];
  for (const off of offsets) {
    const i = (c + off % n + n) % n;
    const t = trackById(P.queue[i]);
    if (!t) continue;
    let el = [old.get(off + step), old.get(off), ...pool].find(node => node && !used.has(node));
    if (!el) {
      el = makeCover(i, t);
      box.appendChild(el);
    } else if (!el.isConnected) {
      box.appendChild(el);
    }
    syncCoverEl(el, i, t);
    used.add(el);
    carEls.set(off, el);
    posCover(el, off, cs);
  }
  for (const el of old.values()) if (!used.has(el)) el.remove();
}
(function swipe() {
  const w = document.querySelector(".carousel-wrap"), box=$("carousel");
  let g=null, suppressUntil=0, frame=0, dragX=0;
  const reset=()=>{cancelAnimationFrame(frame);frame=0;g=null;box.classList.remove("cover-dragging");box.style.removeProperty("--cover-drag");};
  w.addEventListener("pointerdown", e=>{
    if(e.isPrimary===false || e.button!==0)return;
    suppressUntil=0;
    g={id:e.pointerId,x:e.clientX,y:e.clientY,horizontal:false};
  });
  w.addEventListener("pointermove",e=>{
    if(g?.id!==e.pointerId)return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.horizontal && Math.abs(dy)>12 && Math.abs(dy)>Math.abs(dx)){reset();return;}
    if(!g.horizontal && Math.abs(dx)>10 && Math.abs(dx)>Math.abs(dy)*1.25){g.horizontal=true;w.setPointerCapture?.(e.pointerId);box.classList.add("cover-dragging");}
    if(g.horizontal){dragX=Math.max(-180,Math.min(180,dx));if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(g?.horizontal)box.style.setProperty("--cover-drag",`${dragX}px`);});}
  });
  w.addEventListener("pointerup", e=>{
    if(g?.id!==e.pointerId)return;
    const dx=e.clientX-g.x,dy=e.clientY-g.y,drag=g.horizontal;
    reset();
    if(drag){suppressUntil=performance.now()+400;if(Math.abs(dx)>=42 && Math.abs(dx)>Math.abs(dy)*1.25)dx<0?next():prev(true);}
  });
  w.addEventListener("pointercancel",reset);w.addEventListener("lostpointercapture",e=>{if(e.target===w)reset();});
  w.addEventListener("click",e=>{if(performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
  new ResizeObserver(() => layoutCarousel()).observe(box);
})();

// ---------- подписи, мини-плеер, шторка уведомлений ----------
let miniId = null, nowId = null;
function updateMini() {
  if(window.ZmOnline?.isPlaying())return;
  const t = cur();
  const visible = !!(t && curView !== "player");
  $("mini").classList.toggle("hidden", !visible);
  document.body.classList.toggle("mini-visible", visible);
  if (!t || t.id === miniId) return;
  miniId = t.id;
  $("miniTitle").textContent = t.title;
  $("miniArtist").innerHTML = ZmArtists.links(t.artist,esc); $("miniArtist").removeAttribute("data-artist"); $("miniArtist").classList.remove("alink");
  const c = coverSrc(t), cv = $("miniCover");
  cv.style.backgroundImage = c ? `url('${c}')` : "";
  cv.textContent = c ? "" : (t.title || "?").charAt(0).toUpperCase();
}
// всплывающие искорки на фоне (только пока играет музыка)
function initSparks() {
  const box = $("sparks");
  if (!box) return;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement("i");
    s.style.cssText = `left:${6 + Math.random() * 88}%;--d:${9 + Math.random() * 10}s;--dl:${-Math.random() * 14}s;--sz:${2 + Math.random() * 3}px;--dx:${(Math.random() - 0.5) * 60}px`;
    box.appendChild(s);
  }
}
let sharingTrack = false;
function updateShareButton() {
  const t = cur();
  $("shareTrack").disabled = sharingTrack || !t || t.provider === "stream" || (!dl[t.id] && (!connected || t.missing));
}
function renderNow(carouselDirection = 0) {
  if(window.ZmOnline?.isPlaying())return;
  // Grouping the whole library on each song change was unnecessary on mobile.
  const reelKey = JSON.stringify([libraryRevision,coverRevision,connected,coverBase,SERVER]);
  if (lastReelKey !== reelKey && window.updateMixReel) {
    lastReelKey = reelKey;
    window.updateMixReel(allTracks().filter(t => connected || dl[t.id]), (ids,mix) => { P.source = "playlist"; renderSource(); startQueue(ids); window.ZmStudioHeading?.(mix.name,mix.type); }, coverSrc);
  }
  const qKey=JSON.stringify([P.qi,P.queue]);if(renderNow.queueKey!==qKey){renderNow.queueKey=qKey;window.renderStudioQueue?.(P, trackById, playIndex);}
  const t = cur();
  renderMobileLike();
  window.ZmCoverTint.update(coverSrc(t), t?.cover || "");
  window.ZmLyrics?.track(t?.id||null,t?{title:t.title,artist:t.artist,cover:coverSrc(t)}:{});
  updateShareButton();
  $("npTitle").toggleAttribute("data-i18n-ignore", !!t);
  $("npTitle").textContent = t ? t.title : "Ничего не играет";
  if(t) $("npArtist").innerHTML=ZmArtists.links(t.artist,esc); else $("npArtist").textContent="Выбери трек в библиотеке"; $("npArtist").removeAttribute("data-artist"); $("npArtist").classList.remove("alink");
  $("npTags").innerHTML = t && t.provider !== "stream" ? (t.tags||[]).map((x) => `<button type="button" class="tag np-tag" data-track-tag="${esc(x)}">${window.ZmMusicIcons?.markup(x)||""}${esc(x)}</button>`).join("")+'<button type="button" class="tag np-tag zm-add-tag" data-add-track-tag aria-label="Добавить теги">+</button>' : "";
  const nid = t ? t.id : "";
  if (nid !== nowId) {
    nowId = nid;
    lastSec=-1; $("seek").value=0;setFill($("seek"));$("tCur").textContent="0:00";$("tDur").textContent="0:00";
    if (t) window.ZmSeasons.trackChanged();
    const n = document.querySelector(".now");
    n.classList.add("swap");
  }
  layoutCarousel(carouselDirection);
  miniId = null;
  updateMini();
  if (t && nid !== renderNow.nativeId){renderNow.nativeId=nid;pushMetadata(t);}
  window.ZmScheduleWidgetRefresh?.();
}

// ---------- уведомление-плеер (нативная служба ZmPlayer) ----------
let metaFor = null;
const nowState = () => ({ playing: !A.paused, position: A.currentTime || 0, duration: isFinite(A.duration) ? A.duration : 0 });
function pushState() { if (!preferences.notifications) return; try { ZmPlayer.update(nowState()).catch(() => {}); } catch (e) { /* нет плагина (браузер) */ } }
async function blobB64(url) {
  const blob = await (await fetch(url)).blob();
  return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(blob); });
}
async function pushMetadata(t) {
  if (!preferences.notifications) return;
  metaFor = t.id;
  try { await ZmPlayer.update({ title: t.title || "", artist: t.artist || "", artwork: "", ...nowState() }); } catch (e) { return; }
  try {
    const url = localCover(t) || (connected && t.cover ? remote(`/cover/${t.id}`) : null);
    if (!url) return;
    const b64 = await blobB64(url);
    if (preferences.notifications && metaFor === t.id) await ZmPlayer.update({ artwork: b64 });
  } catch (e) { /* без обложки */ }
}
function initMediaSession() {
  try {
    ZmPlayer.addListener("action", (e) => {
      if(e?.action==="widget:pending"){void drainWidgetCommands();return;}
      if(typeof e?.action==="string"&&e.action.startsWith("widget:")){handleWidgetCommand(e.action);return;}
      if(globalThis.ZmTogether?.isGuest())return;
      if(window.ZmOnline?.isPlaying()){if(e?.action==="next")window.ZmOnline.step(1);else if(e?.action==="prev")window.ZmOnline.step(-1);return;}
      switch (e && e.action) {
        case "play": A.play().catch(() => {}); break;
        case "pause": A.pause(); break;
        case "next": next(); break;
        case "prev": prev(); break;
        case "seekto": if (e.position != null) { A.currentTime = e.position; pushState(); } break;
        default: break;
      }
    });
  } catch (e) { /* нет плагина */ }
  onActiveAudio("seeked", pushState);
  onActiveAudio("durationchange", pushState);
  onActiveAudio("loadedmetadata", pushState);
}
async function openBatterySettings() {
  try {
    const result = await ZmPlayer.batteryExempt();
    if (result?.screen === "app") toast(trPhone("Открой раздел батареи в настройках приложения."));
    else if (result?.screen === "system") toast(trPhone("Найди настройки батареи в настройках Android."));
    else toast(trPhone("Найди ZalupaMusic в настройках оптимизации батареи."));
  } catch (e) { toast(trPhone("Не удалось открыть настройки батареи Android.")); }
  finally { setTimeout(checkBattery, 1500); }
}
async function checkBattery() {
  try {
    const r = await ZmPlayer.batteryStatus();
    $("battBtn").classList.toggle("hidden", !!r.unrestricted);
  } catch (e) { $("battBtn").classList.add("hidden"); }
}

// ---------- эквалайзер (Web Audio) ----------
const EQ_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_PRESETS = {
  "Плоский": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "Бас": [6, 5, 4, 2, 0, 0, 0, 0, 0, 0], "Вокал": [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1],
  "Высокие": [0, 0, 0, 0, 0, 1, 3, 4, 5, 6], "Рок": [4, 3, 1, -1, -2, 0, 2, 3, 4, 4], "Поп": [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2],
  "Электроника": [5, 4, 1, 0, -2, 1, 0, 2, 4, 5],
};
const eq = Object.assign({ preset: "Плоский", gains: new Array(10).fill(0) }, jget("zm_eq", {}));
let actx = null, eqFilters = [], orbAnalyser, eqPre;
let orbBins = new Uint8Array(0);
const orbMotion = matchMedia("(prefers-reduced-motion: reduce)");
let orbFrame = 0, orbLast = 0, orbPulse = 0;
const orbBackground = document.querySelector(".bg");
function updateOrbPulse(time) {
  orbFrame = 0;
  if (A.paused || document.hidden || (document.body.classList.contains("zm-browse") && document.documentElement.dataset.skin !== "wave") || !preferences.motion || orbMotion.matches || !orbAnalyser) {
    orbPulse = 0;
    window.ZmStudioBeat?.reset();
    orbBackground.style.removeProperty("--music-pulse");
    window.ZmSeasons?.setMusicPulse(0);
    return;
  }
  orbFrame = requestAnimationFrame(updateOrbPulse);
  if (time - orbLast < 66) return;
  const dt = time-orbLast; orbLast = time;
  if(orbBins.length!==orbAnalyser.frequencyBinCount)orbBins=new Uint8Array(orbAnalyser.frequencyBinCount);
  orbAnalyser.getByteFrequencyData(orbBins);
  if(document.documentElement.dataset.skin === "wave" && curView === "player")window.ZmStudioBeat?.sample(orbAnalyser,orbBins,actx.sampleRate,dt);
  else window.ZmStudioBeat?.reset();
  const bass = (orbBins[1] + orbBins[2] + orbBins[3]) / 765;
  const level = Math.pow(bass, 1.6);
  orbPulse += (level - orbPulse) * (level > orbPulse ? .45 : .22);
  orbBackground.style.setProperty("--music-pulse", orbPulse.toFixed(3));
  window.ZmSeasons?.setMusicPulse(orbPulse);
}
function startOrbPulse() {
  if (!orbFrame && !A.paused && (!document.body.classList.contains("zm-browse") || document.documentElement.dataset.skin === "wave")) orbFrame = requestAnimationFrame(updateOrbPulse);
}
function ensureAudioGraph() {
  if (actx) { if (actx.state === "suspended") actx.resume().catch(() => {}); return; }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    actx = new Ctx();
    eqPre = actx.createGain();
    for (const el of audioDecks) { const g=actx.createGain();g.gain.value=el===A?1:0;actx.createMediaElementSource(el).connect(g);g.connect(eqPre);deckGains.set(el,g.gain); }
    let prevNode = eqPre;
    eqFilters = EQ_FREQS.map((f, i) => {
      const bq = actx.createBiquadFilter();
      bq.type = i === 0 ? "lowshelf" : i === EQ_FREQS.length - 1 ? "highshelf" : "peaking";
      bq.frequency.value = f; bq.Q.value = 1.1; bq.gain.value = window.ZmAudioLab.effectiveGains(eq.gains,window.ZmAudioLab.eqEnabled())[i];
      prevNode.connect(bq); prevNode = bq;
      return bq;
    });
    // лимитер на выходе: подъём полос не даёт хрипа и клиппинга
    const limiter = actx.createDynamicsCompressor();
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = .002; limiter.release.value = .12;
    prevNode.connect(limiter);
    orbAnalyser = actx.createAnalyser();
    orbAnalyser.fftSize = 2048;
    orbAnalyser.smoothingTimeConstant = .12;
    limiter.connect(orbAnalyser);
    orbAnalyser.connect(actx.destination);
    applyEq();
    if (actx.state === "suspended") actx.resume().catch(() => {});
  } catch (e) { actx = null; toast("Эквалайзер недоступен на этом устройстве"); }
}
function applyEq() {
  const gains=window.ZmAudioLab.effectiveGains(eq.gains,window.ZmAudioLab.eqEnabled());
  if(actx){eqFilters.forEach((f,i)=>f.gain.setTargetAtTime(gains[i],actx.currentTime,.03));if(eqPre)eqPre.gain.setTargetAtTime(window.ZmAudioLab.preamp(gains),actx.currentTime,.03);}
  jset("zm_eq", eq);
}
function renderEq() {
  $("eqPreset").innerHTML = ["Свой", ...Object.keys(EQ_PRESETS)].map((p) => `<option value="${esc(p)}"${p === eq.preset ? " selected" : ""}>${esc(p)}</option>`).join("");
  $("eqBands").innerHTML = EQ_FREQS.map((f, i) => `<div class="band"><span class="gv" id="gv${i}">${eq.gains[i] > 0 ? "+" : ""}${eq.gains[i]}</span><input type="range" min="-12" max="12" step="0.5" value="${eq.gains[i]}" data-i="${i}" orient="vertical" aria-label="${f} Гц"><span class="fq">${f >= 1000 ? f / 1000 + "k" : f}</span></div>`).join("");
  $("eqBands").querySelectorAll("input").forEach((inp) => {
    setFill(inp);
    inp.oninput = () => {
      const i = +inp.dataset.i;
      eq.gains[i] = +inp.value; eq.preset = "Свой";
      $("gv" + i).textContent = (inp.value > 0 ? "+" : "") + inp.value;
      $("eqPreset").value = "Свой";
      setFill(inp); ensureAudioGraph(); applyEq();
    };
  });
}
function initEq() {
  const x=$("mXfade"), update=()=>{$("mXfadeValue").textContent=String(settings.crossfade||0);setFill(x);};
  x.value=Math.max(0,Math.min(12,Number(settings.crossfade)||0));update();
  x.oninput=()=>{settings.crossfade=Number(x.value);if(!settings.crossfade)cancelFade();saveSettings();update();};
  const sheet=$("eqSheet"),lab=window.ZmAudioLab.mount(sheet.querySelector(".sheet-box"),{getAnalyser:()=>orbAnalyser,isPlaying:()=>!A.paused,isOpen:()=>sheet.classList.contains("open"),onEQ:applyEq});
  $("eqBtn").onclick = () => { renderEq(); sheet.classList.add("open"); ensureAudioGraph(); lab.start(); };
  new MutationObserver(()=>{if(!sheet.classList.contains("open"))lab.stop();}).observe(sheet,{attributes:true,attributeFilter:["class"]});
  $("eqClose").onclick = () => $("eqSheet").classList.remove("open");
  $("eqSheet").addEventListener("click", (e) => { if (e.target.id === "eqSheet") $("eqSheet").classList.remove("open"); });
  $("eqPreset").onchange = (e) => {
    const n = e.target.value;
    if (EQ_PRESETS[n]) { eq.gains = EQ_PRESETS[n].slice(); eq.preset = n; ensureAudioGraph(); applyEq(); renderEq(); }
  };
  $("eqReset").onclick = () => { eq.gains = new Array(10).fill(0); eq.preset = "Плоский"; applyEq(); renderEq(); };
  onActiveAudio("play", () => { ensureAudioGraph(); startOrbPulse(); });
  document.addEventListener("visibilitychange", startOrbPulse);
  orbMotion.addEventListener("change", startOrbPulse);
}

// ---------- уведомление плеера в шторке ----------
async function notifState() {
  try { return (await LocalNotifications.checkPermissions()).display; } catch (e) { return "unknown"; }
}
async function askNotif(manual) {
  let st = await notifState();
  if (st === "prompt" || st === "prompt-with-rationale") {
    try { st = (await LocalNotifications.requestPermissions()).display; } catch (e) { /* ignore */ }
  }
  if (manual) toast(st === "granted" ? "Уведомления включены" : "Разреши уведомления в настройках Android: Приложения → ZalupaMusic → Уведомления");
  $("notifBtn").classList.toggle("hidden", st === "granted");
}

// ---------- события аудио ----------
let seeking = false, lastSec = -1;
onActiveAudio("play", () => syncPlay(true));
onActiveAudio("pause", () => { cancelFade(); syncPlay(false); });
onActiveAudio("seeking", cancelFade);
onActiveAudio("loadedmetadata",()=>{if(window.ZmOnline?.isPlaying())return;lastSec=-1;$("tDur").textContent=fmt(A.duration);if(!seeking&&Number.isFinite(A.duration)&&A.duration>0){$("seek").value=String(Math.round(A.currentTime/A.duration*1000));setFill($("seek"));}});
onActiveAudio("ended", () => { const mixed=window.ZmOnline?.localStep?.(1,true);if(mixed){if(mixed==="end")syncPlay(false);return;} const n = nextIndex(false); if (n >= 0) playIndex(n, true, 1); else syncPlay(false); });
onActiveAudio("error", () => {
  cancelFade();
  const t = cur();
  if (!t || !A.src) return;
  // локальный файл не открылся — пробуем стримить с ПК
  if (srcKind === "local" && connected && !globalThis.ZmTogether?.isGuest()) {
    srcKind = "remote";
    const pos = A.currentTime;
    A.src = remote(`/media/${t.id}`);
    A.currentTime = pos || 0;
    A.play().catch(() => {});
  } else { if(srcKind === "stream")window.ZmAudioProviders.report("Ошибка аудиопотока: проверьте ссылку, формат и CORS."); toast("Не удалось воспроизвести трек"); }
});
onActiveAudio("timeupdate", () => {
  if(window.ZmOnline?.isPlaying())return;
  window.ZmLyrics?.time(A.currentTime);
  void maybeCrossfade();
  const sec = Math.floor(A.currentTime);
  if (sec === lastSec && !seeking) return;
  lastSec = sec;
  const d = A.duration;
  if (!seeking) $("tCur").textContent = fmt(A.currentTime);
  $("tDur").textContent = fmt(d);
  $("miniCur").textContent=fmt(A.currentTime); $("miniDur").textContent=fmt(d);
  if (d && isFinite(d)) {
    if (!seeking) { $("seek").value = Math.round((A.currentTime / d) * 1000); setFill($("seek")); }
    $("mini").style.setProperty("--played", (100 * A.currentTime / d) + "%");
    $("miniBar").style.width = (A.currentTime / d) * 100 + "%";
  }
});
function syncPlay(p) {
  if(window.ZmOnline?.isPlaying())return;
  document.body.classList.toggle("playing", p);
  $("bPlay").innerHTML = p ? IC.pause : IC.play;
  $("mPlay").innerHTML = p ? IC.pause : IC.play;
  pushState();
}

// ---------- добавление своих файлов прямо на телефон ----------
function parseName(name) {
  const base = name.replace(/\.[^.]+$/, "").replace(/_/g, " ").trim();
  const m = base.match(/^(.+?)\s[-–—]\s(.+)$/);
  return m ? { artist: m[1].trim(), title: m[2].trim() } : { artist: "", title: base };
}
window.ZmMusicImport = importFiles;
async function importFiles(files) {
  if (!files.length) return;
  const expanded=[];for(const f of files){try{if(/\.zip$/i.test(f.name))expanded.push(...await window.ZmMusicArchive.extract(f));else if(window.ZmMusicArchive.AUDIO.test(f.name))expanded.push(f);}catch(e){toast("ZIP: "+e.message);}}files=expanded;if(!files.length)return;
  await ensureDirs();
  let ok = 0, lyricsFailed = 0;
  for (let n = 0; n < files.length; n++) {
    const f = files[n];
    toast(`Добавляю ${n + 1} из ${files.length}…`);
    const ext = (f.name.split(".").pop() || "mp3").toLowerCase().replace(/[^a-z0-9]/g, "") || "mp3";
    const id = "f_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const path = `music/${id}.${ext}`;
    try {
      const CH = 786432; // кратно 3 — base64 кусков склеивается без искажений
      let off = 0, first = true;
      do {
        const data = toB64(new Uint8Array(await f.slice(off, off + CH).arrayBuffer()));
        if (first) { first = false; await Filesystem.writeFile({ path, directory: DIR, data, recursive: true }); }
        else await Filesystem.appendFile({ path, directory: DIR, data });
        off += CH;
      } while (off < f.size);
      const { artist, title } = parseName(f.name);
      own.push({ id, title, artist, tags: [...new Set([...tagsFromGenre("",title),...tagsFromLanguage({lyrics:f.lyricsText||""},title)])], ext, size: f.size, cover: false, web: "file" });
      dl[id] = { ext, size: f.size, cover: false };
      if(f.lyricsText&&!window.ZmLyrics?.saveImported(id,f.lyricsText))lyricsFailed++;
      ok++;
    } catch (e) {
      try { await Filesystem.deleteFile({ path, directory: DIR }); } catch (e2) { /* ignore */ }
      toast(`Не добавилось «${f.name}»: ${(e && (e.message || e.errorMessage)) || e}`);
    }
  }
  saveOwn(); saveDl(); reindex(); onLibrary();
  if (ok) toast(`Добавлено треков: ${ok}${lyricsFailed?` · Не сохранено текстов: ${lyricsFailed}`:""}`);
  return ok;
}
let mobileAiBusy=false;
async function mobileAiAnalyze(){
  if(mobileAiBusy)return;const status=$("mAiStatus"),btn=$("mAiAnalyze");
  if(!window.ZmVocalAI?.enabled()){status.textContent="Сначала включите и загрузите модели в настройках ИИ-автотегов.";return;}
  const todo=allTracks().filter(t=>localMedia(t));mobileAiBusy=true;btn.disabled=true;let done=0,errors=0;
  try{for(const [i,t] of todo.entries()){try{const ai=await window.ZmVocalAI.analyze(localMedia(t),m=>status.textContent=`${i+1}/${todo.length} · ${m}`);if(!ai)continue;const current=trackById(t.id);if(!current)continue;const previous=current.tags||[];const oldAuto=current.auto||[];const ownTags=previous.filter(x=>!oldAuto.includes(x));if(ownTags.some(x=>window.ZmVocalCore.LANGS.includes(x)))continue;const proposed=window.ZmVocalCore.merge(tagsFromLanguage({lyrics:window.ZmLyrics?.readImported(t.id)||""},current.title),ai);const accepted=proposed.filter(tag=>!(current.excludedTags||[]).includes(tag));const tags=[...new Set([...previous.filter(x=>!window.ZmVocalCore.LANGS.includes(x)),...accepted])];localEdits[t.id]={...localEdits[t.id],tags,auto:[...oldAuto.filter(x=>!window.ZmVocalCore.LANGS.includes(x)),...accepted]};jset("zm_local_track_edits",localEdits);done++;}catch(e){errors++;console.warn(e);}}}finally{mobileAiBusy=false;btn.disabled=false;saveLocalEdits();status.textContent=`ИИ: обновлено ${done}, ошибки ${errors}.`;}
}
function initImport() {
  $("mAiAnalyze").onclick=mobileAiAnalyze;
  $("fAdd").onclick = () => $("fileIn").click();
  $("fileIn").onchange = (e) => { const fl = Array.from(e.target.files || []); e.target.value = ""; importFiles(fl); };
}

// ---------- плейлисты дня ----------
let dailyCtl = null;
function initDaily() {
  dailyCtl = ZmDaily.mount($("dailyMount"), {
    plays:id=>localListening.plays[id],likes:()=>availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds||[],
    tracks: () => allTracks().filter((t) => connected || dl[t.id]).map((t) => ({ id: t.id, title: t.title, artist: t.artist, tags: t.tags || [] })),
    play: (ids) => { document.getElementById("studioDailyDialog")?.close(); P.source = "playlist"; renderSource(); startQueue(ids, 0); show("player"); },
    store,
  });
}

function artistsEnv() {
  return {
    root: $("artistsRoot"),
    tracks: () => allTracks().filter((t) => connected || dl[t.id]),
    coverUrl: coverSrc,
    audioUrl: t => t.missing && !localMedia(t) ? null : mediaSrc(t),
    coverRevision:()=>[connected,SERVER,K,coverBase,Object.keys(dl).length,coverRevision],
    plays: (id) => localListening.plays[id] || 0,
    play: (ids, i) => { P.source = "playlist"; renderSource(); startQueue(ids, i || 0); show("player"); },
    esc: (x) => String(x).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])),
  };
}
function goArtist(name) {
  if (!name || !window.ZmArtists) return;
  ZmArtists.go(name, artistsEnv());
  show("artists");
}
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest(".alink");
  if (!a || !a.dataset.artist) return;
  if (a.closest("#mini") && e.detail !== 0 && performance.now() < miniSwipeClickSuppressedUntil) {
    e.preventDefault(); e.stopImmediatePropagation(); miniSwipeClickSuppressedUntil = 0; return;
  }
  e.preventDefault(); e.stopPropagation();
  goArtist(a.dataset.artist);
}, true);
window.addEventListener("zm-lang", () => { if (curView === "artists") ZmArtists.refresh(); if(curView === "collection")renderCollection(); if(curView === "playlists")renderPlaylists(); });

// ---------- навигация ----------
function show(v) {
  window.ZmOnline?.onView(v,curView);
  if(v!=="player")window.ZmLyrics?.close();
  if(curView === "artists" && v !== "artists") window.ZmArtists?.suspend();
  curView = v;
  const libraryView=["collection","library","artists","playlists","likes"].includes(v);
  document.body.classList.toggle("zm-browse",libraryView);
  document.body.classList.toggle("library-view",libraryView);
  window.ZmSeasons?.refresh();
  document.querySelectorAll(".view").forEach((s) => s.classList.toggle("active", s.id === "v-" + v));
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.v === (libraryView || v==="online" ? "collection" : v)));
  if (v === "player") {layoutCarousel();startOrbPulse();}
  else startOrbPulse();
  if (v === "collection") renderCollection();
  if (v === "library") renderLibrary();
  if (v === "playlists") renderPlaylists();
  if (v === "likes") renderLikes();
  if (v === "sync") renderSyncUI();
  if (v === "artists") ZmArtists.open(artistsEnv());
  if (v === "profile") window.ZmRefreshSocial?.();
  updateMini();
}

const trPhone = s => window.ZmI18n?.t(s) || s;
let pendingPhoneLink = null, readingPhoneLink = false, connectingPhone = false;
async function readPhoneLink() {
  if (readingPhoneLink || document.hidden) return;
  readingPhoneLink = true;
  try {
    const result = await ZmPlayer.consumeSyncLink();
    if (!result?.url) return;
    acceptPhoneLink(result.url);
  } catch (e) { /* старый APK не поддерживает deep link */ }
  finally { readingPhoneLink = false; }
}
function acceptPhoneLink(url) {
    const parsed = parsePhoneLink(url);
    if (!parsed) { toast(trPhone("Неверная ссылка ZalupaMusic")); return; }
    pendingPhoneLink = parsed;
    $("srvInput").value = "";
    $("srvPending").hidden = false;
    $("srvCancelLink").hidden = false;
    $("srvPending").textContent = trPhone("Получена ссылка на компьютер:") + " " + parsed.server.replace("http://", "");
    show("sync");
}
function clearPendingPhoneLink() {
  pendingPhoneLink = null;
  $("srvPending").hidden = true;
  $("srvCancelLink").hidden = true;
  $("srvPending").textContent = "";
}
async function connectFromInput() {
  if (connectingPhone) return;
  const raw = $("srvInput").value.trim();
  if (!raw && !pendingPhoneLink) { toast(trPhone("Вставь ссылку с ПК")); return; }
  const next = raw ? parsePhoneLink(raw) : pendingPhoneLink;
  if (!next) { toast(trPhone("Неверная ссылка ZalupaMusic")); return; }
  if (sync.running) { toast(trPhone("Синхронизация уже идёт")); return; }
  connectingPhone = true;
  $("srvConnect").disabled = true;
  try {
    if (!await window.ZmDialogs.ask("connect", {address:next.server.replace("http://", "")})) return;
    if (sync.running) { toast(trPhone("Синхронизация уже идёт")); return; }
    SERVER = next.server; K = next.key;
    store.set("zm_server", SERVER); store.set("zm_k", K);
    clearPendingPhoneLink();
    $("srvInput").value = "";
    if (await loadLibrary(true)) toast(trPhone("Подключено"));
  } finally { connectingPhone = false; $("srvConnect").disabled = false; }
}

function initPreferences() {
  function apply() {
    document.body.classList.toggle("no-motion", !preferences.motion);
    window.ZmSeasons?.refresh();
    startOrbPulse();
    document.body.classList.toggle("no-blur", !preferences.blur);
  }
  for (const [id, key] of Object.entries({
    settingNotifications: "notifications", settingBackground: "background",
    settingMotion: "motion", settingBlur: "blur"
  })) {
    $(id).checked = preferences[key];
    $(id).onchange = (event) => {
      preferences[key] = event.target.checked;
      jset("zm_preferences", preferences);
      apply();
      if (key === "notifications") {
        if (!preferences.notifications) ZmPlayer.stop().catch(() => {});
        else if (cur()) { void askNotif(true); void pushMetadata(cur()); }
      }
    };
  }
  const buttons = $("v-settings").querySelectorAll("[data-settings]");
  const panels = $("v-settings").querySelectorAll("[data-settings-panel]");
  function select(active) {
    for (const button of buttons) button.setAttribute("aria-pressed", button.dataset.settings === active);
    for (const panel of panels) panel.hidden = panel.dataset.settingsPanel !== active;
  }
  for (const button of buttons) button.onclick = () => select(button.dataset.settings);
  select("permissions");
  $("settingTheme").value = document.documentElement.dataset.theme;
  $("settingTheme").onchange = (event) => { store.set("zm_theme", event.target.value); applyTheme(); };
  $("settingPermission").onclick = () => askNotif(true);
  $("settingBattery").onclick = openBatterySettings;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !preferences.background) A.pause();
  });
  apply();
}

async function init() {
  applyTheme();
  await ensureDirs();
  try {
    musicBase = (await Filesystem.getUri({ path: "music", directory: DIR })).uri;
    coverBase = (await Filesystem.getUri({ path: "covers", directory: DIR })).uri;
  } catch (e) { /* без локальных файлов */ }
  try { Filesystem.addListener("progress", (p) => { sync.cur = p.bytes || 0; if (sync.running) updateProgress(); }); } catch (e) { /* ignore */ }

  document.querySelectorAll(".tab").forEach((t) => (t.onclick = () => show(t.dataset.v)));
  document.querySelectorAll("[data-mobile-open]").forEach(b=>b.onclick=()=>{
    const v=b.dataset.mobileOpen;
    if(v==="library" || v==="collection")clearTrackTag();
    if(v==="library"){onlyLocal=true;$("fAll").classList.remove("active");$("fLocal").classList.add("active");}
    if(v==="artists")ZmArtists.reset();
    if(v==="playlists")openedPl=null;
    show(v);
  });
  $("themeBtn").onclick = () => show(curView === "settings" ? "player" : "settings");
  initPreferences();
  const season = $("phoneSeason");
  const seasonal = {settings:{season:store.get("zm_season") || "off"}};
  window.ZmSeasons.init(seasonal, () => store.set("zm_season", seasonal.settings.season), { compact: true });
  season.value = seasonal.settings.season;
  season.onchange = () => window.ZmSeasons.set(season.value);

  $("syncTop").onclick = () => loadLibrary(true);
  $("bPlay").onclick = toggle; $("mPlay").onclick = toggle;
  $("bNext").onclick = next; $("mNext").onclick = next;
  $("bPrev").onclick = prev; $("mPrev").onclick = () => prev(true);
  bindMiniSwipe($("mini"), () => window.ZmOnline?.isPlaying()?window.ZmOnline.step(-1):prev(true), () => window.ZmOnline?.isPlaying()?window.ZmOnline.step(1):next());
  $("miniTrack").onclick = $("miniInfo").onclick = $("miniCover").onclick = () => show("player");
  $("bShuffle").onclick = () => {
    P.shuffle = !P.shuffle;
    $("bShuffle").classList.toggle("on", P.shuffle);$("bShuffle").setAttribute("aria-pressed",String(P.shuffle));
    jset("zm_shuffle", P.shuffle);
    reshuffleNow();
  };
  const renderRepeat = () => {
    const b = $("bRepeat");
    const label = ["Повтор выключен", "Повтор всей очереди", "Повтор одного трека"][P.repeat];
    b.classList.toggle("on", P.repeat > 0); b.setAttribute("aria-pressed", String(P.repeat > 0));
    b.setAttribute("aria-label", label);
    b.innerHTML = IC.repeat + (P.repeat === 2 ? '<b class="one">1</b>' : "");
  };
  $("bRepeat").onclick = () => { P.repeat = (P.repeat + 1) % 3; jset("zm_repeat", P.repeat); renderRepeat(); };
  const seek = $("seek");
  const capsule=seek.closest(".track-capsule");
  let seekPointer=null;
  const seekDuration=()=>window.ZmOnline?.isPlaying()?window.ZmOnline.duration?.()||0:A.duration;
  const validDuration=()=>Number.isFinite(seekDuration())&&seekDuration()>0;
  const previewSeek=e=>{
    if(!validDuration())return;
    const r=capsule.getBoundingClientRect();
    seek.value=String(Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width)))*1000));
    setFill(seek);$("tCur").textContent=fmt(Number(seek.value)/1000*seekDuration());
  };
  seek.addEventListener("pointerdown",e=>{
    if(globalThis.ZmTogether?.isGuest()){e.preventDefault();return;}
    if(e.button!==0||e.isPrimary===false)return;
    if(document.documentElement.dataset.skin!=="wave"){seeking=true;return;}
    if(!validDuration())return;
    e.preventDefault();seekPointer=e.pointerId;seeking=true;cancelFade();capsule.classList.add("scrubbing");
    seek.setPointerCapture(e.pointerId);previewSeek(e);
  });
  seek.addEventListener("pointermove",e=>{if(seekPointer===e.pointerId)previewSeek(e);});
  const finishSeek=(e,commit)=>{
    if(seekPointer!==null && seekPointer!==e.pointerId)return;
    if(seekPointer!==null){
      if(commit&&validDuration()){previewSeek(e);if(window.ZmOnline?.isPlaying())window.ZmOnline.seekFraction?.(Number(seek.value)/1000);else A.currentTime=Number(seek.value)/1000*A.duration;}
      else if(validDuration()&&!window.ZmOnline?.isPlaying()){seek.value=String(Math.round(A.currentTime/A.duration*1000));setFill(seek);$("tCur").textContent=fmt(A.currentTime);}
      seekPointer=null;capsule.classList.remove("scrubbing");lastSec=-1;
    }
    seeking=false;
  };
  seek.addEventListener("pointerup",e=>finishSeek(e,true));
  seek.addEventListener("pointercancel",e=>finishSeek(e,false));
  seek.addEventListener("lostpointercapture",e=>finishSeek(e,false));
  seek.addEventListener("input",e=>{if(globalThis.ZmTogether?.isGuest()||seekPointer!==null)return;setFill(e.target);if(validDuration())A.currentTime=Number(e.target.value)/1000*A.duration;});
  setFill(seek);
  $("srcPl").onclick = () => setSource("playlist");
  $("srcWave").onclick = () => setSource("wave");
  $("plSelect").onchange = (e) => { P.plId = e.target.value; setSource("playlist"); };
  $("moods").onclick = (e) => {
    const m = e.target.dataset && e.target.dataset.m;
    if (!m) return;
    P.tags.has(m) ? P.tags.delete(m) : P.tags.add(m);
    renderSource();
    startQueue(buildWave());
  };
  $("npTags").addEventListener("click",e=>{if(e.target.closest("[data-add-track-tag]")){const t=cur();if(!t)return;ZmStudioDialog("Теги для треков",({d,body,button})=>{d.classList.add("zm-tag-dialog");const selected=new Set(t.tags||[]),groups=window.ZmPlaybackRules.tagGroups,known=new Set(Object.values(groups).flat());for(const [group,tags] of Object.entries(groups)){const label=document.createElement("h3");label.textContent=group;body.append(label);const grid=document.createElement("div");grid.className="tagpick";for(const tag of tags){const b=document.createElement("button");b.type="button";b.className="tag";b.innerHTML=(window.ZmMusicIcons?.markup(tag)||"")+esc(tag);const draw=()=>{b.classList.toggle("sel",selected.has(tag));b.setAttribute("aria-pressed",String(selected.has(tag)));};draw();b.onclick=()=>{if(selected.has(tag))selected.delete(tag);else selected.add(tag);draw();};grid.append(b);}body.append(grid);}const input=document.createElement("input");input.placeholder="Другие теги через запятую";input.value=[...selected].filter(x=>!known.has(x)).join(", ");input.maxLength=300;body.append(input);button("Сохранить",()=>{const tags=[...new Set([...Array.from(selected).filter(x=>known.has(x)),...input.value.split(",").map(x=>x.trim()).filter(Boolean)])];localEdits[t.id]={...localEdits[t.id],tags,excludedTags:(t.excludedTags||[]).filter(x=>!tags.includes(x))};d.close();saveLocalEdits();});button("Отмена",()=>d.close());});return;}const b=e.target.closest("[data-track-tag]");if(b){const before=P.tags;P.tags=new Set([b.dataset.trackTag]);if(buildWave().length)setSource("wave");else{P.tags=before;toast("Нет треков по этим фильтрам");}}});
  $("mobileTagBack").onclick=()=>{clearTrackTag();show("player");};
  $("mobileTagClear").onclick=()=>{clearTrackTag();renderLibrary();};
  $("q").oninput = window.ZmListPerf.debounce(renderLibrary);
  document.querySelectorAll("[data-search-source]").forEach(b=>b.onclick=()=>{if(b.dataset.searchSource==="youtube"){if(curView!=="online"){ $("onlineQuery").value=$("q").value.trim().slice(0,180);show("online");window.ZmOnline?.submitQuery?.($("onlineQuery").value); }}else{if(curView==="online"){$("q").value=$("onlineQuery").value;clearTrackTag();}onlyLocal=true;$("fAll").classList.remove("active");$("fLocal").classList.add("active");show("library"); }});
  $("mSelect").onclick=()=>{mSelecting=!mSelecting;mSelected.clear();renderLibrary();};
  $("mSelectAll").onclick=()=>{for(const t of filteredTracks())if(dl[t.id])mSelected.add(t.id);renderLibrary();};
  $("mResetTags").onclick=()=>resetMobileTags(allIds());$("mResetSelectedTags").onclick=()=>resetMobileTags([...mSelected]);
  $("mDeleteSelected").onclick=()=>removeDownloads([...mSelected]);
  $("fAll").onclick = () => { onlyLocal = false; $("fAll").classList.add("active"); $("fLocal").classList.remove("active"); renderLibrary(); };
  $("fLocal").onclick = () => { onlyLocal = true; $("fLocal").classList.add("active"); $("fAll").classList.remove("active"); renderLibrary(); };
  $("openLikes").onclick=()=>{show("likes");$("v-likes").scrollTop=0;};
  $("bLike").onclick=e=>{e.stopPropagation();toggleMobileLike();};
  $("mLike").onclick=e=>{e.stopPropagation();toggleMobileLike();};
  $("likesPlay").onclick=()=>{P.plId=ZmLikes.ID;P.source="playlist";renderSource();startQueue(sourceIds());show("player");};
  ZmLikes.bindImport($("likesImportFile"),$("likesImportBtn"),allTracks,()=>availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds||[],ids=>changeMobileLikes(ids,true));
  $("plBack").onclick = () => { const likes=openedPl===ZmLikes.ID;openedPl = null;if(likes)show("collection");else renderPlaylists(); };
  $("plPlay").onclick = () => {
    if (!openedPl) return;
    P.plId = openedPl; P.source = "playlist";
    renderSource(); startQueue(sourceIds()); show("player");
  };
  $("plDl").onclick = () => {
    const pl = availablePlaylists().find((p) => p.id === openedPl);
    if (!pl) return;
    const list = pl.trackIds.map(trackById).filter((t) => t && !t.missing && (!dl[t.id] || (t.size && dl[t.id].size !== t.size)));
    if (!list.length) { toast("Весь плейлист уже на телефоне"); return; }
    runSync(list);
  };

  // синхронизация и настройки
  $("srvConnect").onclick = connectFromInput;
  $("srvInput").addEventListener("input", clearPendingPhoneLink);
  $("srvCancelLink").onclick = clearPendingPhoneLink;
  $("scanQr").onclick = async () => {
    try {
      // Resolve the active palette on BODY, including custom palettes and theme mods.
      const theme = getComputedStyle(document.body);
      const ctx = document.createElement("canvas").getContext("2d", {willReadFrequently:true});
      const hexColor = (name, fallback) => {
        if (!ctx) return fallback;
        ctx.clearRect(0,0,1,1);
        ctx.fillStyle = fallback;
        const value = theme.getPropertyValue(name).trim();
        if (value) ctx.fillStyle = value;
        ctx.fillRect(0,0,1,1);
        return "#" + Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3), n=>n.toString(16).padStart(2,"0")).join("");
      };
      const result = await ZmPlayer.scanSyncQr({accent:hexColor("--accent", "#e4e4e9"), background:hexColor("--bg", "#101016"), prompt: trPhone("Наведите камеру на QR-код"), ZM_CLOSE:trPhone("Закрыть"), ZM_GALLERY:trPhone("QR из изображения"), ZM_FOCUS:trPhone("Автоматическое сканирование"), ZM_FLASH:trPhone("Фонарик"), ZM_BAD_QR:trPhone("QR-код не найден")});
      if (result?.url) acceptPhoneLink(result.url);
      else $("srvInput").focus();
    } catch { $("srvInput").focus(); }
  };
  $("srvPaste").onclick = async () => { try { $("srvInput").value = await navigator.clipboard.readText(); } catch (e) { toast("Не удалось прочитать буфер. Вставь вручную"); } };
  $("srvFind").onclick = () => { if (!SERVER) { toast("Сначала вставь ссылку с ПК"); return; } void loadLibrary(true); };
  $("receiveAppearance").onclick=async()=>{
    const trigger=$("receiveAppearance"), note=$("receiveAppearanceStatus");
    if(!connected || !SERVER || !K){ note.textContent="Сначала подключитесь к ПК.";return; }
    if(!$("receiveTheme").checked && !$("receiveFont").checked && !$("receiveMods").checked && !$("receiveAudio").checked){note.textContent="Выберите данные для передачи.";return;}
    const selected={theme:$("receiveTheme").checked,font:$("receiveFont").checked,mods:$("receiveMods").checked,audio:$("receiveAudio").checked};
    const origin=SERVER, key=K; trigger.disabled=true; note.textContent="";
    try {
      const tr=s=>window.ZmI18n?.t?.(s)||s;
      if(!await window.ZmDialogs.ask("message",{title:tr("Синхронизация оформления"),text:tr("Заменить выбранные настройки оформления и звука? Новые моды будут установлены выключенными. Существующие моды не заменяются. Используйте только доверенное подключение."),ok:tr("Получить с ПК")}))return;
      if(SERVER!==origin||K!==key||!connected)throw Error("Связь с ПК потеряна");
      const response=await fetchT(remote("/api/appearance"),10000);
      if(!response.ok)throw Error(tr("Подготовьте новый пакет на ПК."));
      const size=Number(response.headers.get("content-length")); if(!Number.isFinite(size)||size>24*1024*1024)throw Error("Invalid size");
      const raw=await response.text(); if(raw.length>24*1024*1024)throw Error("Invalid size");
      const p=JSON.parse(raw); if(p.version!==1||SERVER!==origin||K!==key)throw Error("Invalid packet");
      const applied=[];let skipped=0;
      if(selected.theme && ["dark","light"].includes(p.theme)){
        store.set("zm_theme",p.theme);applyTheme();$("settingTheme").value=p.theme;
        if(typeof p.palette==="string" && (p.palette===""||/^#[0-9a-f]{6}$/i.test(p.palette)||window.ZmPersonalize?.PALETTES.some(x=>x.id===p.palette))){if(p.palette)localStorage.setItem("zm_palette",p.palette);else localStorage.removeItem("zm_palette");}
        if(typeof p.tint==="boolean")localStorage.setItem("zm_tint",p.tint?"1":"0");window.ZmPersonalize?.refreshPalette();
        if(typeof p.season==="string" && Array.from($("phoneSeason").options).some(x=>x.value===p.season)){ $("phoneSeason").value=p.season;window.ZmSeasons.set(p.season); }
        applied.push(tr("Тема и цветовая гамма"));
      }
      if(selected.font && p.font){try{await window.ZmCustomFontSync.importRecord(p.font);applied.push(tr("Кастомный шрифт"));}catch{skipped++;}}
      if(selected.mods && Array.isArray(p.mods)){
        if(p.mods.length>100)throw Error("Too many mods");
        const ids=new Set(window.ZmMods.list().map(m=>m.id));
        for(const m of p.mods){try{window.ZmMods.validate(m);if(ids.has(m.id)){skipped++;continue;}window.ZmMods.install(m,false);if(!window.ZmMods.list().some(item=>item.id===m.id&&!item.enabled))throw Error("Storage full");ids.add(m.id);applied.push(String(m.name).slice(0,60));}catch{skipped++;}}
      }
      if(selected.audio && p.audio!==undefined){
        const audio=window.ZmAudioLab.importSettings(p.audio);
        if(audio){cancelFade();eq.gains=audio.gains;eq.preset="Свой";settings.crossfade=audio.seconds;applyEq();saveSettings();
          const x=$("mXfade");x.value=String(audio.seconds);$("mXfadeValue").textContent=String(audio.seconds);setFill(x);renderEq();applied.push(tr("Настройки звука (EQ и кроссфейд)"));}
        else skipped++;
      }
      if(selected.mods)window.ZmMods?.mountPanel(document.querySelector('[data-settings-panel="mods"]'));
      note.textContent=tr("Передача завершена.")+" "+applied.join(", ")+(skipped?" · "+tr("Пропущено")+": "+skipped:"");
      if(!applied.length&&!skipped) note.textContent=tr("Нет данных для передачи.");
    }catch(e){note.textContent=String(e?.message||e);}finally{trigger.disabled=false;}
  };
  $("syncGo").onclick = () => runSync();
  $("syncCancel").onclick = () => { sync.cancel = true; };
  $("tAuto").onchange = (e) => { settings.auto = e.target.checked; saveSettings(); };
  $("tWifi").onchange = (e) => { settings.wifiOnly = e.target.checked; saveSettings(); };
  $("tClean").onchange = (e) => { settings.cleanup = e.target.checked; saveSettings(); };
  $("wipeBtn").onclick = $("mDeleteAll").onclick = () => removeDownloads(Object.keys(dl),"wipe");

  $("bPlay").innerHTML = IC.play; $("mPlay").innerHTML = IC.play;
  $("bLike").innerHTML = IC.like; $("mLike").innerHTML = IC.like;
  $("bPrev").innerHTML = IC.prev; $("mPrev").innerHTML = IC.prev; $("bNext").innerHTML = IC.next; $("mNext").innerHTML = IC.next;
  $("bShuffle").innerHTML = IC.shuffle;
  P.repeat = [0,1,2].includes(jget("zm_repeat",0)) ? jget("zm_repeat",0) : 0; renderRepeat();
  P.shuffle = jget("zm_shuffle", false) === true;
  $("bShuffle").classList.toggle("on", P.shuffle);$("bShuffle").setAttribute("aria-pressed",String(P.shuffle));
  $("eqBtn").innerHTML = IC.eq; $("syncTop").innerHTML = IC.refresh;
  $("plDl").innerHTML = IC.down; $("plPlay").innerHTML = IC.play;
  $("tiPlayer").innerHTML = IC.note; $("tiLib").innerHTML = IC.list; $("tiSync").innerHTML = IC.sync; $("tiProfile").innerHTML = IC.chat;
  initSparks();
  initMediaSession();
  initImport();
  initDaily();
  window.ZmStudioDaily($("dailyHint"), $("dailyMount"));

  $("battBtn").onclick = openBatterySettings;
  checkBattery();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkBattery(); });
  $("shareTrack").onclick = async () => {
    const track = cur();
    if (!track || sharingTrack || track.provider === "stream") return;
    sharingTrack = true;
    updateShareButton();
    const local = dl[track.id];
    const ext = String(local?.ext || track.ext || "mp3").replace(/[^a-z0-9]/gi, "") || "mp3";
    const folder = "share-" + Date.now() + "-" + Math.random().toString(36).slice(2,10);
    const path = folder + "/" + shareFilename(track,ext);
    try {
      await Filesystem.mkdir({path:folder,directory:Directory.Cache,recursive:true});
      if (local) {
        await Filesystem.copy({ from: "music/" + track.id + "." + ext, to: path, directory: DIR, toDirectory: Directory.Cache });
      } else {
        await Filesystem.downloadFile({ url: remote("/media/" + track.id), path, directory: Directory.Cache });
      }
      const file = await Filesystem.getUri({ path, directory: Directory.Cache });
      await Share.share({ files: [file.uri] });
    } catch {
      toast("Не удалось отправить аудиофайл");
    } finally {
      sharingTrack = false;
      updateShareButton();
    }
  };
  initEq();
  $("notifBtn").onclick = () => askNotif(true);
  onActiveAudio("play", () => { if (preferences.notifications && !store.get("zm_np")) { store.set("zm_np", "1"); askNotif(false); } }, { once: true });
  notifState().then((st) => $("notifBtn").classList.toggle("hidden", st === "granted"));
  window.addEventListener("resize", layoutCarousel);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { void readPhoneLink(); loadLibrary(false); } });
  try { Network.addListener("networkStatusChange", (s) => { if (s.connected) loadLibrary(false); else setConn(false); }); } catch (e) { /* ignore */ }

  setConn(false);
  onLibrary();
  if (!SERVER) show("sync");
  readAdbLink().then(() => { if (!connected) loadLibrary(false); });
  setInterval(() => { if (!document.hidden) readAdbLink(); }, 3000);
  await readPhoneLink();
  setInterval(() => { if (!document.hidden) void readPhoneLink(); }, 1000);
  setInterval(() => { void phoneHeartbeat(); }, 8000);
}

function hideSplash() {
  const el = document.getElementById("splash");
  if (!el) return;
  const custom = el.classList.contains("mod-splash");
  const go = () => {
    el.classList.add("hide");
    const finish = () => { el.remove(); if (window.ZmMods) ZmMods.emit("ready"); };
    if (!custom && window.matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    else setTimeout(finish, custom ? 900 : 260);
  };
  if (custom && window.ZmMods) ZmMods.splashDone().then(go); else go();
}

init().then(startWidgetBridge).finally(hideSplash);



let studioSpeed=1;
function toggleMobileLike(){const t=cur();if(!t||t.provider==="stream")return;const adding=!availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds.includes(t.id);if(changeMobileLikes([t.id],adding)&&adding)ZmLikes.flash();window.ZmScheduleWidgetRefresh?.();}
window.ZmStudioMenuState=()=>window.ZmOnline?.menuState?.()||({repeat:P.repeat,speed:studioSpeed,favorite:!!availablePlaylists().find(p=>p.id==="zm-favorites")?.trackIds.includes(cur()?.id)});
window.ZmStudioActions=action=>{
 if(window.ZmOnline?.isPlaying())return window.ZmOnline.menuAction?.(action);
 const t=cur();
 if(t?.provider === "stream" && ["checkin","playlist","favorite","album","together","lyrics","share"].includes(action))return;
 if(action==="checkin")return window.ZmStartCheckin?.(t?.id, () => show("profile"));
 if(action==="repeat"){P.repeat=(P.repeat+1)%3;jset("zm_repeat",P.repeat);$("bRepeat").classList.toggle("on",P.repeat>0);$("bRepeat").setAttribute("aria-pressed",String(P.repeat>0));$("bRepeat").innerHTML=IC.repeat+(P.repeat===2?'<b class="one">1</b>':"");return;}
 if(action==="eq"){renderEq();$("eqSheet").classList.add("open");ensureAudioGraph();return;}
 if(action==="lyrics"){show("player");window.ZmLyrics?.bind({artist:goArtist,read:()=>({time:A.currentTime,duration:A.duration,playing:!A.paused}),toggle:()=>$("bPlay").click(),seek:t=>{if(!globalThis.ZmTogether?.isGuest()&&Number.isFinite(A.duration)&&A.duration>0){cancelFade();A.currentTime=Math.max(0,Math.min(A.duration,t));}}});window.ZmLyrics?.open();return;}
 if(action==="together")return window.ZmTogether?.open();
 if(globalThis.ZmTogether?.isGuest()&&["speed","repeat","source","queue"].includes(action))return window.ZmTogether.open();
 if(action==="share"){$("shareTrack").click();return;}
 if(action==="queue")return window.ZmOnline?.mixedLocal?.()?window.ZmOnline.openQueue():ZmQueueDialog(P.queue,P.qi,trackById,coverSrc,playIndex);
 if(action==="speed")return ZmStudioDialog("Скорость воспроизведения",({d,button})=>{[.5,.75,1,1.25,1.5,1.75,2].forEach(rate=>button((studioSpeed===rate?"✓ ":"")+rate+"×",()=>{studioSpeed=rate;audioDecks.forEach(el=>el.playbackRate=rate);d.close();}));});
 if(action==="source")return ZmStudioDialog("Источник",({d,button})=>{button("Вся библиотека",()=>{d.close();P.plId="all";setSource("playlist");});availablePlaylists().forEach(p=>button(p.name,()=>{d.close();P.plId=p.id;setSource("playlist");}));button("Настроить Мою волну",()=>{d.close();ZmStudioWave.open();});});
 if(!t)return toast("Нет текущего трека");
 if(action==="favorite")return toggleMobileLike();
 if(action==="album"){const name=ZmArtists.artistNames(t.artist)[0];if(ZmArtists.goAlbum(name,t.album,artistsEnv()))show("artists");else toast("У трека не указан альбом");return;}
 if(action==="playlist")return ZmStudioPlaylistPicker("Добавить в плейлист · на телефоне",availablePlaylists().filter(p=>p.id!==ZmLikes.ID),t,trackById,coverSrc,p=>{let local=phonePlaylists.find(x=>x.id===p.id);if(!local){local={...p,trackIds:[]};phonePlaylists.push(local);}if(!local.trackIds.includes(t.id))local.trackIds.push(t.id);jset("zm_phone_playlists",phonePlaylists);renderSource();if(curView==="collection")renderCollection();toast("Добавлено на телефоне");},name=>({id:"local-"+Date.now(),name,trackIds:[]}));
};

window.addEventListener("zm-studio-clear",event=>{P.tags.clear();if(event.detail?.type==="wave"){setSource("wave");}else{P.plId="all";setSource("playlist");}});

// Private listening room: use only files already downloaded to this device.
window.ZmTogether.configure({
  openAccount:()=>{show("profile");window.ZmSocialProfile?.();},
  tracks:()=>allTracks().filter(t=>localMedia(t)),
  unlock:()=>ensureAudioGraph(),
  pause:()=>{cancelFade();A.pause();},
  snapshot(){const t=cur();if(t?.provider==="stream")return {track:null,playing:false,position:0,rate:1};return {track:window.ZmTogetherCore.descriptor(t,A.duration),playing:!!t&&!A.paused&&!A.ended,position:t&&A.src?A.currentTime||0:0,rate:A.playbackRate||1};},
  async follow(t,s,target,valid){
    if(!valid())return;
    if(cur()?.id!==t.id||!A.src||srcKind!=="local"){P.source="playlist";P.plId="all";P.queue=[t.id];P.baseQueue=[t.id];P.dirty=true;playIndex(0,false,0,0,true);}
    const el=A;if(el.readyState<1)await new Promise((resolve,reject)=>{let timer;const clean=()=>{clearTimeout(timer);el.removeEventListener('loadedmetadata',ok);el.removeEventListener('error',bad);};const ok=()=>{clean();resolve();};const bad=()=>{clean();reject(new Error('Аудиофайл не открылся'));};el.addEventListener('loadedmetadata',ok);el.addEventListener('error',bad);timer=setTimeout(bad,8000);});
    if(!valid()||A!==el)return;
    if(s.track.duration&&Math.abs(el.duration-s.track.duration)>2)throw new Error('Длительность локального файла отличается');
    el.playbackRate=s.rate;const pos=target();if(Math.abs(el.currentTime-pos)>.65)el.currentTime=Math.min(pos,el.duration);
    if(s.playing&&pos<el.duration-.15){if(el.paused)await el.play();}else el.pause();if(!valid())el.pause();
  },
  restore(){audioDecks.forEach(el=>el.playbackRate=studioSpeed);const t=cur();if(t){const q=allTracks().filter(x=>localMedia(x)).map(x=>x.id);const i=q.indexOf(t.id);if(i>=0){P.queue=q;P.baseQueue=q.slice();P.qi=i;P.source="playlist";P.plId="all";P.dirty=false;renderCarousel();renderNow();}}}
});


$("npTags").addEventListener("contextmenu",e=>{const b=e.target.closest("[data-track-tag]"),t=cur();if(!b||!t)return;e.preventDefault();if(document.getElementById("studioActionDialog")?.open)return;const tag=b.dataset.trackTag;ZmStudioDialog("Тег: "+tag,({d,button})=>button("Удалить тег",()=>{localEdits[t.id]={...localEdits[t.id],tags:(t.tags||[]).filter(x=>x!==tag),auto:(t.auto||[]).filter(x=>x!==tag),excludedTags:[...new Set([...(t.excludedTags||[]),tag])]};d.close();saveLocalEdits();}));});
window.ZmCheckinTracks=allTracks;
window.ZmSaveCheckin=async blob=>{const data=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(',')[1]);f.onerror=no;f.readAsDataURL(blob);});try{await ZmPlayer.saveCheckinPhoto({data});toast("Фото сохранено в галерею");return;}catch(e){if(!/Android 10|not implemented|unimplemented/i.test(String(e.message||e)))throw e;}const file=await Filesystem.writeFile({path:"checkin-"+Date.now()+".jpg",data,directory:Directory.Cache});await Share.share({files:[file.uri]});};


document.addEventListener("DOMContentLoaded",()=>window.ZmArtists?.importAvatars(lib?.artistAvatars));

window.ZmRepairInstrumental=async()=>{if(mobileAiBusy)return;const [title,text,ok,result]=ZmVocalCore.resetLabels(window.ZmI18n?.lang);if(!await ZmDialogs.ask("message",{title,text,kind:"warning",ok}))return;let n=0;for(const t of allTracks()){const next=ZmVocalCore.resetLanguageTags(t);if(next.tags.length===(t.tags||[]).length&&next.auto.length===(t.auto||[]).length)continue;localEdits[t.id]={...localEdits[t.id],...next};n++;}saveLocalEdits();$("zmAiStatus").textContent=result+n;};

(()=>{const box=$("npTags");let timer=0,origin=null,until=0;const clear=()=>{clearTimeout(timer);timer=0;origin=null;};box.addEventListener("pointerdown",e=>{clear();const b=e.target.closest("[data-track-tag]");if(!b||e.pointerType!=="touch")return;origin={x:e.clientX,y:e.clientY};timer=setTimeout(()=>{until=performance.now()+700;timer=0;origin=null;b.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true}));},550);});box.addEventListener("pointermove",e=>{if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>10)clear();});for(const name of ["pointerup","pointercancel","pointerleave"])box.addEventListener(name,clear);box.addEventListener("click",e=>{if(performance.now()<until){e.preventDefault();e.stopImmediatePropagation();}},true);})();

if(window.ZmOnline)window.ZmOnline.paintMobilePlay=p=>{$("bPlay").innerHTML=p?IC.pause:IC.play;$("mPlay").innerHTML=p?IC.pause:IC.play;};
window.ZmOnline?.configure(()=>{cancelFade();for(const el of audioDecks)el.pause();},name=>show(name),()=>renderNow(),row=>window.ZmMusicCatalogue.localArtworkMatch(row,allTracks(),localCover),{tracks:allTracks,existing:()=>availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds||[],add:ids=>changeMobileLikes(ids,true),play:id=>{const t=trackById(id);if(!t||!mediaSrc(t)||window.ZmTogether?.isActive?.()||window.ZmTogether?.isGuest?.())return false;P.source="playlist";startQueue([id]);show("player");return true;},cover:localCover,
  canPlay:id=>{const t=trackById(id);return !!t&&t.provider!=="stream"&&!!mediaSrc(t);},
  modes:()=>({repeat:P.repeat,shuffle:P.shuffle}),
  playQueued(id,autoplay,modes){const t=trackById(id);if(!t||!mediaSrc(t))return false;P.source="playlist";P.queue=[id];P.baseQueue=[id];P.dirty=true;P.repeat=modes.repeat;P.shuffle=modes.shuffle;
    $("bShuffle").classList.toggle("on",P.shuffle);$("bShuffle").setAttribute("aria-pressed",String(P.shuffle));
    $("bRepeat").classList.toggle("on",P.repeat>0);$("bRepeat").setAttribute("aria-pressed",String(P.repeat>0));$("bRepeat").innerHTML=IC.repeat+(P.repeat===2?'<b class="one">1</b>':"");
    playIndex(0,autoplay);return true;
  }});
for(const el of audioDecks)el.addEventListener("play",()=>window.ZmOnline?.stop());

if(window.ZmAudioProviders)window.ZmAudioProviders.playStream=t=>{
  if(!t||window.ZmTogether?.isActive?.()||window.ZmTogether?.isGuest?.())return;
  window.ZmOnline?.stop();cancelFade();for(const el of audioDecks)el.pause();
  P.source="playlist";P.queue=[t.id];P.baseQueue=[t.id];P.dirty=true;
  playIndex(0,true);
};

// ---------- Native home-screen widgets (separate from notification permission) ----------
let widgetReady = false, widgetBusy = false, widgetReadBusy = false;
let widgetRevision = 0, widgetSignature = "", widgetPresent = false, widgetCheckedAt = 0;
const widgetEpoch=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
let widgetPublishAgain=false, widgetForceAgain=false, widgetCommandBusy=false, widgetCommandAgain=false, widgetRefreshTimer=0;
function scheduleWidgetRefresh(){
  if(!widgetReady||widgetRefreshTimer)return;
  widgetRefreshTimer=setTimeout(()=>{widgetRefreshTimer=0;void publishWidgets();},100);
}
window.ZmScheduleWidgetRefresh=scheduleWidgetRefresh;
async function drainWidgetCommands(){
  if(!widgetReady)return;
  if(widgetCommandBusy){widgetCommandAgain=true;return;}
  widgetCommandBusy=true;
  try{
    const result=await ZmPlayer.drainWidgetCommands();
    for(const action of (Array.isArray(result?.commands)?result.commands.slice(0,12):[]))handleWidgetCommand(action);
  }catch(e){/* optional native bridge */}
  finally{
    widgetCommandBusy=false;
    if(widgetCommandAgain){widgetCommandAgain=false;void drainWidgetCommands();}
  }
}
const widgetArtCache = new Map();
const widgetText = value => String(value || "").slice(0, 256);
function handleWidgetCommand(value) {
  if (!widgetReady) return;
  const t = cur();
  const action = parseWidgetCommand(value,t?.id,window.ZmOnline?.isPlaying()||globalThis.ZmTogether?.isGuest());
  if (!action) { void publishWidgets(true); return; }
  if (action === "toggle") toggle();
  else if (action === "play") { if (A.paused) void A.play().catch(()=>{}); }
  else if (action === "pause") A.pause();
  else if (action === "prev") prev();
  else if (action === "next") next();
  else if (action === "like" && t.provider !== "stream") toggleMobileLike();
  scheduleWidgetRefresh();
}
async function consumeWidgetAction() {
  if (!widgetReady || widgetReadBusy || document.hidden) return;
  widgetReadBusy = true;
  try {
    const {action} = await ZmPlayer.consumeWidgetAction();
    if (!action) return;
    if (action === "player") show("player");
    else if(action === "resume") {
      show("player");
      if(!window.ZmOnline?.isPlaying()&&!globalThis.ZmTogether?.isGuest()&&A.paused){
        if(cur()&&mediaSrc(cur()))toggle();
        else if(buildWave().length)setSource("wave");
        else toast("Нет доступных треков");
      }
    } else if(action.startsWith("online:")){
      show("player");
      const online=window.ZmOnline,videoId=online?.roomSnapshot?.()?.track?.videoId;
      const cmd=parseWidgetOnlineAction(action,videoId,document.hidden||globalThis.ZmTogether?.isGuest());
      if(cmd&&online?.isPlaying()&&online.menuState?.()?.ready){
        if(cmd==="toggle")online.toggle?.();
        else if(cmd==="prev")online.step?.(-1);
        else if(cmd==="next")online.step?.(1);
        else if(cmd==="like")online.menuAction?.("favorite");
      }
    }
    else if (action === "favorites") show("likes");
    else if (action === "playlists") show("playlists");
    else if (action === "eq" || action === "more") {
      show("player");
      if(action === "eq" && !window.ZmOnline?.isPlaying())window.ZmStudioActions?.("eq");
      if(action === "more")document.getElementById?.("trackActions")?.showPopover?.();
    }
    else if (action === "wave" || action === "waveShuffle") {
      show("player");
      if (globalThis.ZmTogether?.isGuest()) return;
      if (action === "wave" && !window.ZmOnline?.isPlaying()&&P.source==="wave"&&cur()&&mediaSrc(cur())){if(A.paused)toggle();return;}
      if (!buildWave().length) { toast("Нет доступных треков для волны"); return; }
      setSource("wave");
    } else if (action === "queue" || action.startsWith("queue:")) {
      show("player");
      const id = action.startsWith("queue:") ? action.slice(6) : "";
      const i = id ? P.queue.indexOf(id) : -1;
      const target = i>=0 ? trackById(id) : null;
      if (target && i>=0 && !window.ZmOnline?.isPlaying() && !window.ZmOnline?.mixedLocal?.() &&
          !globalThis.ZmTogether?.isGuest() && mediaSrc(target)) playIndex(i);
      else window.ZmStudioActions?.("queue");
    }
    void publishWidgets(true);
  } catch(e) { /* Native plugin not present in the browser preview. */ }
  finally { widgetReadBusy = false; }
}
window.ZmConsumeWidgetAction = consumeWidgetAction;

function widgetArtwork(url) {
  if (!url) return "";
  const old = widgetArtCache.get(url);
  if (old && (old.value||old.pending||Date.now()-old.at<30000)) return old.value || "";
  const entry={value:"",pending:true,at:Date.now()};
  widgetArtCache.set(url,entry);
  // Only the artwork that is already available to the app; no audio or video extraction.
  void (async()=>{
    try {
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),6000);
      let response;
      try{response=await fetch(url,{signal:controller.signal});}finally{clearTimeout(timer);}
      if (!response.ok) return;
      const blob=await response.blob();
      if (blob.size>8_000_000) return;
      const bitmap=await createImageBitmap(blob);
      try {
        const canvas=document.createElement("canvas");canvas.width=canvas.height=144;
        const c=canvas.getContext("2d"),side=Math.min(bitmap.width,bitmap.height);
        if (!c||side<1)return;
        c.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,144,144);
        entry.value=canvas.toDataURL("image/jpeg",.76);
      } finally {bitmap.close();}
    } catch(e) { /* Original app logo is the truthful fallback. */ }
    finally {entry.pending=false;entry.at=Date.now();if(entry.value)scheduleWidgetRefresh();}
  })();
  if (widgetArtCache.size>32) widgetArtCache.delete(widgetArtCache.keys().next().value);
  return "";
}
function widgetRow(t) {
  return {id:String(t.id),title:widgetText(t.title),artist:widgetText(t.artist),artwork:widgetArtwork(coverSrc(t))};
}
async function publishWidgets(force=false) {
  if (!widgetReady) return;
  if(widgetBusy){widgetPublishAgain=true;widgetForceAgain=widgetForceAgain||force;return;}
  widgetBusy=true;
  try {
    if(force||Date.now()-widgetCheckedAt>15000) {
      widgetCheckedAt=Date.now();
      widgetPresent=!!(await ZmPlayer.widgetsPresent()).present;
      if(!widgetPresent)widgetSignature="";
    }
    if(!widgetPresent)return;
    const online=!!window.ZmOnline?.isPlaying(), guest=!!globalThis.ZmTogether?.isGuest();
    const t=cur(), mixed=!!window.ZmOnline?.mixedLocal?.();
    let data;
    if(online){
      const o=window.ZmOnline?.roomSnapshot?.(),track=o?.track;
      const id=typeof track?.videoId==="string"?track.videoId:"";
      data={id:id?"youtube:"+id:"",title:widgetText(track?.title||"YouTube"),artist:widgetText(track?.artist||"Открыть в приложении"),
        artwork:/^[A-Za-z0-9_-]{11}$/.test(id)?widgetArtwork("https://i.ytimg.com/vi/"+id+"/hqdefault.jpg"):"",
        playing:!!o?.playing,online:true,guest,liked:false,likeAvailable:false,wave:false,
        progress:widgetProgress(o?.position,track?.duration),queue:[]};
    } else {
      const row=t?widgetRow(t):{id:"",title:"",artist:"",artwork:""};
      const likes=availablePlaylists().find(p=>p.id===ZmLikes.ID)?.trackIds||[];
      const upcoming=mixed?[]:widgetQueue(P.queue,P.qi,trackById,x=>!!mediaSrc(x),Number.MAX_SAFE_INTEGER);
      data={...row,playing:!!t&&!A.paused,online:false,guest,liked:!!t&&likes.includes(t.id),
        likeAvailable:!!t&&t.provider!=="stream",wave:!!t&&P.source==="wave"&&!mixed,
        progress:widgetProgress(A.currentTime,A.duration),
        queue:upcoming.slice(0,5).map(widgetRow),queueRemaining:Math.max(0,upcoming.length-5)};
    }
    const signature=JSON.stringify(data);
    if(!force&&signature===widgetSignature)return;
    await ZmPlayer.widgetState({...data,revision:widgetEpoch+":"+(++widgetRevision)});
    widgetSignature=signature;
  } catch(e) { /* Native widget bridge is optional in browser preview. */ }
  finally {
    widgetBusy=false;
    if(widgetPublishAgain){const again=widgetForceAgain;widgetPublishAgain=widgetForceAgain=false;void publishWidgets(again);}
  }
}
function startWidgetBridge() {
  widgetReady=true;
  void consumeWidgetAction();
  void publishWidgets(true);
  // Playback snapshots at most every five seconds; no FFT / perpetual launcher animation.
  setInterval(()=>void publishWidgets(),5000);
  // Retry pending navigation after the activity really becomes visible, and drain commands
  // even when a Capacitor event has arrived while the WebView was suspended.
  setInterval(()=>{if(!document.hidden)void consumeWidgetAction();if(widgetPresent)void drainWidgetCommands();},1500);
  window.addEventListener("focus",()=>{void consumeWidgetAction();void drainWidgetCommands();});
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden){void consumeWidgetAction();void drainWidgetCommands();void publishWidgets(true);}
  });
  for (const el of audioDecks) for(const event of ["play","pause","ended","loadedmetadata","seeked"])
    el.addEventListener(event,()=>void publishWidgets());
}
