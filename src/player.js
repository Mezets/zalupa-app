// Плеер: очередь, 3D-карусель, ВОЛНА, управление, мини-плеер, статистика прослушиваний.
const player = {
  source: "playlist",     // "playlist" | "wave"
  playlistId: "all",
  queue: [],              // массив id треков
  qi: -1,
  shuffle: false,
  repeat: 0,              // 0 выкл, 1 все, 2 один
  waveTags: new Set(),
  playing: false,
  startupPreview: false,
  recent: [],
  dirty: true,            // очередь поменялась -> карусель надо собрать заново
};

// Статистика по фактическому проигрыванию каждого аудиоканала.
let listeningSaveAt = 0;
engine.onListen = (id, dt, counted) => {
  const t = trackById(id); if (!t || t.provider === "stream") return;
  id=t.id; // Keep listening counters on the canonical record after a file move.
  state.stats.secs[id] = (state.stats.secs[id] || 0) + dt;
  if (window.ZmRecap) ZmRecap.record(state.stats, id, t.artist || "", dt, counted);
  if (counted) state.stats.plays[id] = (state.stats.plays[id] || 0) + 1;
  const now = performance.now();
  if (counted || now - listeningSaveAt > 20000) { listeningSaveAt = now; saveState(); }
};

function currentTrack() {
  return player.qi >= 0 ? trackById(player.queue[player.qi]) : null;
}

function shuffled(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Источники ----------
function sourceTrackIds() {
  if (player.playlistId === "all") return state.tracks.filter(t => t.path&&!t.fileMissing).map(t => t.id);
  const pl = state.playlists.find((p) => p.id === player.playlistId);
  return pl ? pl.trackIds.filter((id) => trackById(id)?.path&&!trackById(id)?.fileMissing) : [];
}

/** Local personalized wave; same ranking on both platforms. */
function buildWave() {
  const pool=state.tracks.filter(t=>t.path&&!t.fileMissing&&!ZmPlaybackRules.isSkit(t));
  const liked=state.playlists.find(p=>p.id===ZmLikes.ID)?.trackIds||[];
  const plays=id=>state.stats.plays[id];
  const filtered=window.ZmStudioFilter(pool,[...player.waveTags],plays,liked);
  return ZmRecommendations.wave(filtered.tracks,{selected:filtered.tags,plays,liked,recent:player.recent,previous:player.queue,current:player.queue[player.qi],profileTracks:pool});
}

function reshuffleNow() {
  if (player.source !== "playlist" || player.qi < 0 || !player.queue.length) return;
  if (player.shuffle) {
    const played = player.queue.slice(0, player.qi + 1);
    player.queue = [...played, ...shuffled([...new Set(player.queue.slice(player.qi + 1))].filter(id => !played.includes(id)))];
  } else {
    const original = [...new Set(player.baseQueue || sourceTrackIds())];
    const played = player.queue.slice(0, player.qi + 1);
    const rest = new Set(player.queue.slice(player.qi + 1));
    player.queue = [...played, ...original.filter(id => rest.has(id) && !played.includes(id)), ...[...rest].filter(id => !original.includes(id) && !played.includes(id))];
  }
  player.dirty = true;
  renderCarousel();
  renderNowPlaying();
}

// Выбираем обложку и трек, не запуская аудио до первого действия пользователя.
function selectStartupTrack() {
  const { queue, first } = window.ZmStartupQueue(sourceTrackIds(), state.settings.lastStartupTrack);
  player.queue = queue;
  player.baseQueue = queue.slice();
  if (player.shuffle && first !== null) player.queue = [first, ...shuffled(queue.slice(1))];
  player.qi = first === null ? -1 : 0;
  player.startupPreview = first !== null;
  player.dirty = true;
  if (first !== null) {
    state.settings.lastStartupTrack = first;
    saveState();
  }
}

function togglePlayer() {
  if(globalThis.ZmTogether?.isGuest())return;
  if (player.qi < 0) return setSource(player.source);
  if (player.startupPreview) return playIndex(player.qi);
  engine.toggle();
}

function startQueue(ids, startIndex = 0) {
  if(globalThis.ZmTogether?.isGuest())return;
  window.ZmOnline?.cancelMixedLocal?.();
  window.ZmStudioHeading?.(player.source === "wave" ? ([...player.waveTags].join(" · ") || null) : null,"wave");
  player.dirty = true;
  player.startupPreview = false;
  if (!ids.length) {
    engine.stop();
    player.queue = [];
    player.qi = -1;
    renderCarousel();
    renderNowPlaying();
    return;
  }
  const firstId = ids[startIndex];
  let q = [...new Set(ids.filter(id => trackById(id)?.path&&!trackById(id)?.fileMissing))];
  if (!q.length || !trackById(firstId)?.path || trackById(firstId)?.fileMissing) return;
  startIndex = q.indexOf(firstId);
  player.baseQueue = q.slice();
  if (player.shuffle && player.source === "playlist") {
    const first = q[startIndex];
    q = shuffled(q.filter((x) => x !== first));
    q.unshift(first);
    startIndex = 0;
  }
  player.queue = q;
  playIndex(startIndex);
}

function playIndex(i, fade = state.xfade > 0 ? 0.3 : 0, autoplay = true, roomSync = false) {
  if(globalThis.ZmTogether?.isGuest()&&!roomSync)return;
  if (i < 0 || i >= player.queue.length) return;
  const t = trackById(player.queue[i]);
  if (!t || !t.path || t.fileMissing) return false;
  player.qi = i;
  window.ZmOnline?.cancelMixedLocal?.();
  window.ZmOnline?.stop();
  if(window.ZmAudioProviders?.active === "stream" || t.provider === "stream"){engine.stop();fade=0;}
  window.ZmAudioProviders?.select(t);
  player.startupPreview = false;
  player.recent.push(t.id);
  if (player.recent.length > 12) player.recent.shift();
  const playback = engine.play(urlFor(t), fade, t.provider === "stream" ? null : t.id, autoplay);
  if (player.dirty) {
    player.dirty = false;
    renderCarousel();
  }
  renderNowPlaying();
  highlightPlaying();
  return playback;
}

function nextIndex(manual) {
  if(globalThis.ZmTogether?.isGuest())return -1;
  if (!player.queue.length) return -1;
  if (player.repeat === 2 && !manual) return player.qi;
  const n = player.qi + 1;
  if (n < player.queue.length) return n;
  if (player.source === "wave") {
    const q = buildWave();
    if (!q.length) return -1;
    player.queue = q;
    player.dirty = true;
    return 0;
  }
  return player.repeat === 1 || manual ? 0 : -1;
}

function next() {
  if(window.ZmOnline?.localStep?.(1))return;
  const n = nextIndex(true);
  if (n >= 0) playIndex(n);
}

function prev() {
  if(globalThis.ZmTogether?.isGuest())return;
  if (!player.queue.length) return;
  const el = engine.decks[engine.active] && engine.decks[engine.active].el;
  if (el && el.currentTime > 3) {
    engine.seek(0);
    return;
  }
  if(window.ZmOnline?.localStep?.(-1))return;
  playIndex(player.qi > 0 ? player.qi - 1 : player.queue.length - 1);
}

// Автопереход (бесшовный): вызывается движком за N секунд до конца
engine.canFade = () => !window.ZmOnline?.mixedLocal?.() && currentTrack()?.provider !== "stream" && player.repeat !== 2 && !globalThis.ZmTogether?.isGuest();
engine.onAdvance = (fade) => {
  const mixed=window.ZmOnline?.localStep?.(1,true);if(mixed)return mixed==="played";
  const n = nextIndex(false);
  if (n < 0) return false;
  playIndex(n, fade);
  return true;
};
let discordPending = false;
let discordSent = "null";
let discordNonce = 0;
let discordPausedAt = null;
let discordPauseTimer;
const discordCoverUrls = new Map();
let discordCoverPending, discordLastCover;
async function loadDiscordCover(track) {
  if (!window.ZmTogetherAccount?.signedIn() || !state.settings.discordCovers || !track?.cover || !window.ZmDiscordUploadCover ||
      discordCoverUrls.has(track.cover) || discordCoverPending) return;
  discordCoverPending = track.cover;
  let uploaded = false;
  try {
    const response = await fetch(coverUrl(track));
    if (!response.ok) return;
    const url = await window.ZmDiscordUploadCover(await response.blob());
    if (url) {
      discordCoverUrls.set(track.cover, url);
      uploaded = true;
    }
  } catch {
    // Keep the application icon while the cover service is unavailable.
  } finally {
    discordCoverPending = null;
    if (uploaded) void updateDiscordPresence();
  }
}
function discordActivity() {
  const settings = state.settings;
  const track = currentTrack();
  if (!settings.discordPresence || !track || track.provider === "stream") return null;
  const delay = (settings.discordPause || 0) * 1000;
  if (!player.playing && (discordPausedAt === null ||
      (!settings.discordKeep && Date.now() - discordPausedAt >= delay))) return null;

  const en = settings.discordLanguage === "en";
  const title = track.title || (en ? "Untitled" : "Без названия");
  const artist = track.artist || "";
  const full = [artist, title].filter(Boolean).join(" — ");
  const performer = settings.discordTitle === "track" ? "" : artist;
  const caption = player.playing ? performer :
    [performer, en ? "Paused" : "На паузе"].filter(Boolean).join(" · ");
  const appTitle = settings.discordTitle === "app";
  const activity = { type: settings.discordType === "playing" ? 0 : 2,
    status_display_type: appTitle ? 0 : 2, details: [...title].slice(0, 128).join(""),
    state: caption ? [...caption].slice(0, 128).join("") : undefined };
  const audio = engine.decks[engine.active]?.el;
  if (player.playing && audio && Number.isFinite(audio.duration) && audio.duration > 0) {
    const start = Math.round((Date.now() - audio.currentTime * 1000) / 1000);
    activity.timestamps = { start, end: start + Math.ceil(audio.duration) };
  }
  activity.assets = { large_image: "zalupamusic", large_text: "ZalupaMusic" };
  const publicCover = (window.ZmTogetherAccount?.signedIn() && settings.discordCovers && discordCoverUrls.get(track.cover)) || track.coverUrl;
  if (typeof publicCover === "string" && /^https:\/\//i.test(publicCover) && publicCover.length <= 300) {
    activity.assets = { large_image: publicCover, large_text: activity.details, small_image: "zalupamusic", small_text: "ZalupaMusic" };
  }
  if (settings.discordLink === "search") activity.buttons = [{
    label: en ? "Find track" : "Найти трек",
    url: "https://www.google.com/search?q=" + encodeURIComponent([...full].slice(0, 100).join(""))
  }];
  return activity;
}
async function updateDiscordPresence(refresh = false) {
  if (!TAURI) return;
  clearTimeout(discordPauseTimer);
  const settings = state.settings;
  if (settings.discordPresence && !player.playing && discordPausedAt !== null && !settings.discordKeep) {
    const remaining = (settings.discordPause || 0) * 1000 - (Date.now() - discordPausedAt);
    if (remaining > 0) discordPauseTimer = setTimeout(updateDiscordPresence, remaining);
  }
  if (discordPending) return;
  if (refresh || currentTrack()?.cover !== discordLastCover) {
    discordLastCover = currentTrack()?.cover;
    void loadDiscordCover(settings.discordPresence && player.playing ? currentTrack() : null);
  }
  const activity = discordActivity();
  const key = JSON.stringify(activity);
  if (key === discordSent && (!refresh || !activity)) return;
  discordPending = true;
  try {
    await TAURI.core.invoke("discord_presence", { activity, nonce: String(++discordNonce) });
    discordSent = key;
  } catch {
    discordSent = "null";
  } finally {
    discordPending = false;
    if (JSON.stringify(discordActivity()) !== key) void updateDiscordPresence();
  }
}
function syncPlayGlyph(button, playing) {
  if (!button) return;
  button.dataset.state = playing ? "pause" : "play";
  button.setAttribute("aria-label", playing ? "Пауза" : "Воспроизвести");
}

engine.onState = (playing) => {
  if(window.ZmOnline?.isPlaying())return;
  if (playing) discordPausedAt = null;
  else if (player.playing) discordPausedAt = Date.now();
  player.playing = playing;
  syncOrbPulse();
  void updateDiscordPresence();
  syncPlayGlyph($("btnPlay"), playing);
  syncPlayGlyph($("mPlay"), playing);
  $("mPlay").setAttribute("aria-label", playing ? "Пауза" : "Воспроизвести");
  document.body.classList.toggle("is-playing", playing);
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = playing ? "playing" : "paused";
};
engine.onStop = () => {
  if(window.ZmOnline?.isPlaying())return;
  discordPausedAt = null;
  player.playing = false;
  syncOrbPulse();
  void updateDiscordPresence();
  syncPlayGlyph($("btnPlay"), false);
  syncPlayGlyph($("mPlay"), false);
  $("mPlay").setAttribute("aria-label", "Воспроизвести");
  document.body.classList.remove("is-playing");
};

function setFill(input) {
  if (input.id === "seek" || input.id === "miniBar") {
    const surface = input.closest(".track-capsule, .miniplayer");
    surface?.style.setProperty("--played", (100 * input.value / input.max) + "%");
  }

  const pct = ((input.value - input.min) / (input.max - input.min)) * 100;
  const fill = pct + "%";
  if (input.style.getPropertyValue("--p") !== fill) input.style.setProperty("--p", fill);
}

let seeking = false, miniSeeking = false;
let lastSecShown = -1;
engine.onTime = (cur, dur) => {
  if(window.ZmOnline?.isPlaying())return;
  window.ZmLyrics?.time(cur);
  // обновляем интерфейс только когда меняется секунда (меньше работы для слабых ПК)
  const sec = Math.floor(cur);
  if (!miniSeeking) {
    const mini = $("miniBar");
    if (mini.disabled !== !dur) mini.disabled = !dur;
    const value = dur ? Math.round(1000 * cur / dur) : 0;
    if (Number(mini.value) !== value) { mini.value = value; setFill(mini); }
  }
  if (sec === lastSecShown && !seeking) return;
  lastSecShown = sec;
  const curText = fmtTime(cur), durText = fmtTime(dur);
  if ($("tCur").textContent !== curText) $("tCur").textContent = curText;
  if ($("tDur").textContent !== durText) $("tDur").textContent = durText;
  $("miniCur").textContent=curText; $("miniDur").textContent=durText;
  if (dur) {
    if (!seeking) {
      $("seek").value = Math.round((cur / dur) * 1000);
      setFill($("seek"));
    }

  }
};

// ---------- Визуализатор (под ползунком времени) ----------
let spectrum = new Uint8Array(0), pulseLast = 0, pulse = 0, pulseFrame = 0, appliedPulse = 0;
const pulseMotion = matchMedia("(prefers-reduced-motion: reduce)");
const pulseBackground = document.querySelector(".bg");
function orbPulseAllowed() {
  return player.playing && engine.analyser && !document.hidden && !pulseMotion.matches &&
    !document.body.classList.contains("lite") && !document.body.classList.contains("no-motion") &&
    (!document.body.classList.contains("zm-browse") || document.documentElement.dataset.skin === "wave");
}
function stopOrbPulse() {
  if (pulseFrame) cancelAnimationFrame(pulseFrame);
  pulseFrame = pulseLast = pulse = 0;
  if (appliedPulse) pulseBackground?.style.removeProperty("--music-pulse");
  appliedPulse = 0;
  window.ZmStudioBeat?.reset();
  window.ZmSeasons?.setMusicPulse(0);
}
function syncOrbPulse() {
  if (orbPulseAllowed()) { if (!pulseFrame) pulseFrame = requestAnimationFrame(drawOrbPulse); }
  else stopOrbPulse();
}
function drawOrbPulse(time) {
  pulseFrame = 0;
  if (!orbPulseAllowed()) { stopOrbPulse(); return; }
  pulseFrame = requestAnimationFrame(drawOrbPulse);
  if (time - pulseLast < 32) return; // cosmetic animation only, audio unaffected
  const dt = time - pulseLast;
  pulseLast = time;
  const analyser = engine.analyser;
  if (spectrum.length !== analyser.frequencyBinCount) spectrum = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(spectrum);
  if(document.documentElement.dataset.skin === "wave")window.ZmStudioBeat?.sample(analyser,spectrum,engine.ctx.sampleRate,dt);
  else window.ZmStudioBeat?.reset();
  const bins = Math.min(6, spectrum.length);
  let level = 0;
  for (let i = 0; i < bins; i++) level += spectrum[i];
  if (bins) level = Math.pow(level / (bins * 255), 1.6);
  pulse += (level - pulse) * (level > pulse ? .36 : .16);
  // Quantize and scope the inherited property to three background orbs, not the entire document.
  const next = Math.round(pulse * 24) / 24;
  if (next !== appliedPulse) {
    appliedPulse = next;
    pulseBackground?.style.setProperty("--music-pulse", String(next));
    window.ZmSeasons?.setMusicPulse(next);
  }
}
// ---------- 3D-карусель (рисуем только ближайшие обложки — так не лагает на больших плейлистах) ----------
const carEls = new Map(); // индекс в очереди -> элемент
const CAR_R = 4;

function renderCarousel() {
  $("carousel").innerHTML = "";
  carEls.clear();
  layoutCarousel();
}

function openCurrentAlbum() {
  const t = currentTrack();
  if (t && ZmArtists.goTrackAlbum(t,artistsEnv())) showView("artists");
}

function makeCover(i, t) {
  const el = document.createElement("div");
  el.className = "cover";
  const cu = coverUrl(t);
  if (cu) {
    el.style.background = `url("${cu}") center/cover`;
    el.innerHTML = `<span class="cap">${esc(t.title)}</span>`;
  } else {
    el.style.background = gradientFor(t.title);
    el.innerHTML = `<span class="glyph">${esc(t.title.charAt(0).toUpperCase())}</span><span class="cap">${esc(t.title)}</span>`;
  }
  el.setAttribute("role","button");el.tabIndex=0;el.setAttribute("aria-label",t.title||"Трек");
  el.onclick = () => (i === player.qi ? openCurrentAlbum() : playIndex(i));
  el.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();el.click();}};
  return el;
}

function posCover(el, off) {
  const a = Math.abs(off);
  el.classList.toggle("center", a === 0);
  if (a > 3) {
    el.style.opacity = 0;
    el.style.pointerEvents = "none";
    el.style.transform = `translateX(${Math.sign(off) * 520}px) translateZ(-420px) rotateY(${-Math.sign(off) * 60}deg)`;
    return;
  }
  el.style.opacity = a === 0 ? 1 : 0.85 - a * 0.18;
  el.style.pointerEvents = "auto";
  el.style.filter = a === 0 ? "none" : `brightness(${1 - a * 0.12})`;
  el.style.zIndex = 10 - a;
  el.style.transform = `translateX(${off * 150}px) translateZ(${-a * 130}px) rotateY(${-off * 38}deg) scale(${a === 0 ? 1.08 : 1})`;
}

function layoutCarousel() {
  const box = $("carousel");
  const c = Math.max(player.qi, 0);
  const lo = Math.max(0, c - CAR_R);
  const hi = Math.min(player.queue.length - 1, c + CAR_R);
  for (const [i, el] of carEls) {
    if (i < lo || i > hi) {
      el.remove();
      carEls.delete(i);
    }
  }
  for (let i = lo; i <= hi; i++) {
    let el = carEls.get(i);
    if (!el) {
      const t = trackById(player.queue[i]);
      if (!t) continue;
      el = makeCover(i, t);
      el.style.transition = "none"; // новая обложка появляется сразу на своём месте
      box.appendChild(el);
      carEls.set(i, el);
      posCover(el, i - c);
      void el.offsetWidth;
      el.style.transition = "";
      continue;
    }
    posCover(el, i - c);
  }
}

// ---------- Подпись «сейчас играет» + мини-плеер ----------
let miniShownId = null;

function updateMini() {
  if(window.ZmOnline?.isPlaying())return;
  const t = currentTrack();
  const show = !!t && currentView !== "player" && (currentView !== "online" || t.provider === "stream");
  $("miniPlayer").classList.toggle("hidden", !show);
  if (!t || t.id === miniShownId) return;
  miniShownId = t.id;
  $("miniTitle").textContent = t.title;
  $("miniArtist").innerHTML = ZmArtists.links(t.artist,esc); $("miniArtist").removeAttribute("data-artist"); $("miniArtist").classList.remove("alink");
  const cu = coverUrl(t);
  const cv = $("miniCover");
  if (cu) {
    cv.style.background = `url("${cu}") center/cover`;
    cv.textContent = "";
  } else {
    cv.style.background = "";
    cv.textContent = t.title.charAt(0).toUpperCase();
  }
}

let npShownId = null;
function renderNowPlaying() {
  if(window.ZmOnline?.isPlaying())return;
  window.updateMixReel?.(state.tracks.filter(t => t.path&&!t.fileMissing), (ids,mix) => { player.source = "playlist"; renderSourceBar(); startQueue(ids); window.ZmStudioHeading?.(mix.name,mix.type); }, coverUrl);
  window.renderStudioQueue?.(player, trackById, playIndex);
  void updateDiscordPresence();
  const t = currentTrack();
  renderTrackLike(t);
  window.ZmCoverTint.update(coverUrl(t));
  window.ZmLyrics?.track(t?.id||null,t?{title:t.title,artist:t.artist,cover:coverUrl(t)}:{});
  $("npTitle").toggleAttribute("data-i18n-ignore", !!t);
  $("npTitle").textContent = t ? t.title : "Ничего не играет";
  if(t) $("npArtist").innerHTML=ZmArtists.links(t.artist,esc); else $("npArtist").textContent="Добавь треки в Библиотеке"; $("npArtist").removeAttribute("data-artist"); $("npArtist").classList.remove("alink");
  $("npTags").innerHTML = t && t.provider !== "stream" ? (t.tags || []).map((x) => `<button type="button" class="tag np-tag" data-track-tag="${esc(x)}">${window.ZmMusicIcons?.markup(x)||""}${esc(x)}</button>`).join("")+'<button type="button" class="tag np-tag zm-add-tag" data-add-track-tag aria-label="Добавить теги" title="Добавить теги">+</button>' : "";
  const nid = t ? t.id : "";
  if (nid !== npShownId) {
    npShownId = nid;
    if (t) window.ZmSeasons?.trackChanged();
    const now = document.querySelector(".now");
    now.classList.remove("swap");
    void now.offsetWidth;
    now.classList.add("swap");
  }
  layoutCarousel();
  miniShownId = null;
  updateMini();

  // название в системном медиа-оверлее Windows
  if (t && "mediaSession" in navigator) {
    try {
      const cu = coverUrl(t);
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        artist: t.artist,
        artwork: cu ? [{ src: cu }] : [],
      });
    } catch (e) { /* не критично */ }
  }
}

function renderSourceBar() {
  renderTrackLike();
  const liked=state.playlists.find(p=>p.id===ZmLikes.ID);if(liked)liked.name=ZmLikes.NAME;
  const sel = $("srcPlaylistSelect");
  sel.innerHTML =
    `<option value="all">Вся библиотека</option>` +
    state.playlists.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  sel.value = state.playlists.some((p) => p.id === player.playlistId) ? player.playlistId : "all";
  player.playlistId = sel.value;

  $("waveMoods").innerHTML = MOOD_TAGS.map(m => `<button type="button" class="tag ${player.waveTags.has(m) ? "sel" : ""}" data-m="${m}">${window.ZmMusicIcons?.markup(m)||""}${m}</button>`).join("");
  window.ZmStudioWave?.set([...new Set([...ALL_TAGS,"Любимое","Незнакомое","Популярное",...state.tracks.flatMap(t=>t.tags||[])])], player.waveTags, tags => { const before=player.waveTags;player.waveTags=new Set(tags);if(!buildWave().length){player.waveTags=before;window.ZmStudioDialog("Нет треков по этим фильтрам",({d,button})=>button("Закрыть",()=>d.close()));return;}setSource("wave"); });
  $("srcPlaylist").classList.toggle("active", player.source === "playlist");
  $("srcWave").classList.toggle("active", player.source === "wave");
  $("srcPlaylistSelect").classList.toggle("hidden", player.source === "wave");
  $("waveMoods").classList.toggle("hidden", player.source !== "wave");
}

function setSource(src) { if(globalThis.ZmTogether?.isGuest())return; window.ZmStudioHeading?.(src === "wave" ? ([...player.waveTags].join(" · ") || null) : null,"wave");
  player.source = src;
  renderSourceBar();
  if (src === "wave") startQueue(buildWave());
  else startQueue(sourceTrackIds());
}

function updateVolumeControl() {
  const volume = $("vol");
  setFill(volume);
  volume.closest(".volume-control")?.style.setProperty("--volume-level", volume.value);
  $("mVolume").value = volume.value;
  $("miniVolumeValue").value=volume.value+"%";
  setFill($("mVolume"));
  $("volValue").value = volume.value + "%";
}

function initPlayerControls() {
  $("btnLike").onclick = e => { e.stopPropagation(); toggleCurrentLike(); };
  for (const {el} of engine.decks) {
    for (const event of ["loadedmetadata", "seeked"]) el.addEventListener(event, () => {
      if (engine.decks[engine.active].el === el) void updateDiscordPresence();
    });
  }
  const discord = $("discordPresence");
  discord.disabled = !TAURI;
  discord.checked = Boolean(state.settings.discordPresence);
  discord.onchange = () => {
    state.settings.discordPresence = discord.checked;
    saveState();
    void updateDiscordPresence();
  };
  const fields = { discordType: "listening", discordTitle: "artist-track", discordLanguage: "ru",
    discordLink: "off", discordPause: 0, discordKeep: false, discordCovers: false };
  for (const [id, fallback] of Object.entries(fields)) {
    const input = $(id);
    const value = state.settings[id] ?? fallback;
    const checkbox = typeof fallback === "boolean";
    if (checkbox) input.checked = value;
    else input.value = value;
    input.onchange = () => {
      if (!input.reportValidity()) return;
      state.settings[id] = checkbox ? input.checked : typeof fallback === "number" ? Number(input.value) : input.value;
      saveState();
      void updateDiscordPresence();
    };
  }
  window.addEventListener("zm-social-profile",()=>{if(!window.ZmTogetherAccount?.signedIn())discordCoverUrls.clear();void updateDiscordPresence();});
  if (TAURI) setInterval(() => void updateDiscordPresence(true), 20000);
  $("btnPlay").onclick = togglePlayer;
  $("btnNext").onclick = next;
  $("btnPrev").onclick = prev;
  $("mPlay").onclick = () => $("btnPlay").click();
  $("mNext").onclick = next;
  $("mPrev").onclick = prev;
  const syncMiniModes = () => {
    $("mShuffle").setAttribute("aria-pressed", String(player.shuffle));
    $("mRepeat").setAttribute("aria-pressed", String(player.repeat > 0));
    $("mRepeat").dataset.mode = ["off","all","one"][player.repeat];
  };
  $("mShuffle").onclick = () => $("btnShuffle").click();
  $("mRepeat").onclick = () => $("btnRepeat").click();
  syncMiniModes();
  $("mVolume").closest(".mvolume").addEventListener("wheel",e=>{if(!e.deltaY)return;e.preventDefault();$("mVolume").value=String(Math.max(0,Math.min(100,Number($("mVolume").value)+(e.deltaY<0?5:-5))));$("mVolume").dispatchEvent(new Event("input"));},{passive:false});
  let miniVolumeTimer; const showMiniVolume=()=>{const input=$("mVolume"),label=input.closest(".mvolume"),output=$("miniVolumeValue");const r=input.getBoundingClientRect(), l=label.getBoundingClientRect();const thumb=16;output.style.left=(r.left-l.left+thumb/2+(r.width-thumb)*Number(input.value)/100)+"px";label.classList.add("volume-adjusting");clearTimeout(miniVolumeTimer);miniVolumeTimer=setTimeout(()=>label.classList.remove("volume-adjusting"),900);};
  $("mVolume").addEventListener("pointerenter",showMiniVolume);
  $("mVolume").oninput = () => {
    showMiniVolume();
    $("vol").value = $("mVolume").value;
    $("vol").dispatchEvent(new Event("input"));
  };
  $("miniBar").onpointerdown = () => { miniSeeking = true; };
  for (const event of ["pointerup", "pointercancel", "blur"]) window.addEventListener(event, () => { miniSeeking = false; });
  $("miniBar").oninput = event => {
    setFill(event.target);
    engine.seek(Number(event.target.value) / 1000);
  };
  $("miniInfo").onclick = $("miniCover").onclick = () => showView("player");
  $("btnShuffle").onclick = () => {
    player.shuffle = !player.shuffle;
    state.settings.shuffle = player.shuffle;
    saveState();
    reshuffleNow();
    $("btnShuffle").classList.toggle("on", player.shuffle);
    syncMiniModes();
  };
  $("btnRepeat").onclick = () => {
    player.repeat = (player.repeat + 1) % 3;
    state.settings.repeat = player.repeat;
    saveState();
    $("btnRepeat").classList.toggle("on", player.repeat > 0);
    $("btnRepeat").dataset.mode = player.repeat === 2 ? "one" : player.repeat === 1 ? "all" : "off";
    syncMiniModes();
  };
  updateVolumeControl();
  syncOrbPulse();
  document.addEventListener("visibilitychange", syncOrbPulse);
  pulseMotion.addEventListener?.("change", syncOrbPulse);
  new MutationObserver(syncOrbPulse).observe(document.body,{attributes:true,attributeFilter:["class"]});
  $("vol").oninput = (e) => {
    if(window.ZmOnline?.isPlaying())return;
    updateVolumeControl();
    state.volume = Number(e.target.value);
    engine.setVolume(state.volume / 100);
    saveState();
  };
  const seek = $("seek");
  seek.onmousedown = () => (seeking = true);
  seek.onmouseup = () => (seeking = false);
  seek.oninput = (e) => {
    setFill(e.target);
    engine.seek(Number(e.target.value) / 1000);
  };

  $("srcPlaylist").onclick = () => setSource("playlist");
  $("srcWave").onclick = () => setSource("wave");
  $("srcPlaylistSelect").onchange = (e) => {
    player.playlistId = e.target.value;
    setSource("playlist");
  };
  $("waveMoods").onclick = (e) => {
    const m = e.target.dataset && e.target.dataset.m;
    if (!m) return;
    player.waveTags.has(m) ? player.waveTags.delete(m) : player.waveTags.add(m);
    renderSourceBar();
    startQueue(buildWave());
  };

  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || document.querySelector("dialog[open],.overlay:not(.hidden)") || document.activeElement?.isContentEditable || /INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement?.tagName || "")) return;
    if(window.ZmOnline?.isPlaying()){if(["Space","MediaPlayPause"].includes(e.code)){e.preventDefault();window.ZmOnline.toggle?.();}else if(["ArrowRight","MediaTrackNext"].includes(e.code)){e.preventDefault();window.ZmOnline.step(1);}else if(["ArrowLeft","MediaTrackPrevious"].includes(e.code)){e.preventDefault();window.ZmOnline.step(-1);}return;}
    if (e.code === "Space") { e.preventDefault(); $("btnPlay").click(); }
    if (e.code === "ArrowRight") next();
    if (e.code === "ArrowLeft") prev();
    // на случай, если системные медиа-клавиши дошли до самого окна
    if (e.code === "MediaPlayPause") $("btnPlay").click();
    if (e.code === "MediaTrackNext") next();
    if (e.code === "MediaTrackPrevious") prev();
  });
}



let studioSpeed=1;
function renderTrackLike(track = currentTrack()) {
  if(window.ZmOnline?.isPlaying())return;
  const button = $("btnLike");
  const liked = !!track && !!state.playlists.find(p => p.id === ZmLikes.ID)?.trackIds.includes(track.id);
  button.disabled = !track || track.provider === "stream";
  button.setAttribute("aria-pressed", String(liked));
  const label = liked ? "Убрать из лайков" : "В лайки";
  button.setAttribute("aria-label", window.ZmI18n?.t(label) || label);
}
let likeMutation=Promise.resolve();
function refreshLikesUI(){renderSourceBar();if(currentView==="collection")renderCollection();else if(currentView==="playlists")renderPlaylists();else if(currentView==="likes")renderLikes(true);}
function changeDesktopLikes(ids, desired, flash=false){
  const run=async()=>{
    const previous=state.playlists.find(p=>p.id===ZmLikes.ID);const before=[...(previous?.trackIds||[])];
    const adding=desired??!before.includes(ids[0]);
    for(const id of [...ids].reverse())ZmLikes.setLiked(state.playlists,id,adding);
    try{if(suspendSaves)throw Error("Сохранение временно недоступно");await flushState();}catch(error){
      const p=state.playlists.find(p=>p.id===ZmLikes.ID);if(p){p.trackIds=before;}
      refreshLikesUI();console.error("likes save failed",error);void ZmDialogs.ask("message",{title:"Не удалось сохранить лайки",text:String(error.message||error),notice:true});return false;
    }
    refreshLikesUI();if(adding&&flash)ZmLikes.flash();return true;
  };
  const result=likeMutation.then(run,run);likeMutation=result.catch(console.error);return result;
}
function toggleCurrentLike(){const t=currentTrack();if(t && t.provider !== "stream")return changeDesktopLikes([t.id],undefined,true);}

window.ZmStudioMenuState=()=>window.ZmOnline?.menuState?.()||({repeat:player.repeat,speed:studioSpeed,favorite:!!state.playlists.find(p=>p.id==="zm-favorites")?.trackIds.includes(currentTrack()?.id)});
window.ZmStudioActions = action => {
  if(window.ZmOnline?.isPlaying())return window.ZmOnline.menuAction?.(action);
  if(action==="together" && currentTrack()?.provider !== "stream")return window.ZmTogether?.open();
  if(globalThis.ZmTogether?.isGuest()&&["speed","repeat","source","queue"].includes(action))return window.ZmTogether.open();
  const t=currentTrack();
  if(t?.provider === "stream" && ["checkin","playlist","favorite","album","together","lyrics"].includes(action))return;
  if(action==="checkin")return window.ZmStartCheckin?.(t?.id, () => showView("checkins"));
  if(action==="repeat"){ player.repeat=(player.repeat+1)%3;state.settings.repeat=player.repeat;saveState();$("btnRepeat").classList.toggle("on",player.repeat>0);$("btnRepeat").dataset.mode=["off","all","one"][player.repeat];$("mRepeat").setAttribute("aria-pressed",String(player.repeat>0));$("mRepeat").dataset.mode=["off","all","one"][player.repeat];return; }
  if(action==="eq")return openEqualizer();
  if(action==="lyrics"){showView("player");window.ZmLyrics?.bind({artist:goArtist,read:()=>{const el=engine.decks[engine.active]?.el;return {time:el?.currentTime||0,duration:el?.duration||0,playing:!!el&&!el.paused};},toggle:()=>$("btnPlay").click(),seek:t=>{const d=engine.decks[engine.active]?.el?.duration;if(Number.isFinite(d)&&d>0)engine.seek(Math.min(1,t/d));}});window.ZmLyrics?.open();return;}
  if(action==="queue")return window.ZmOnline?.mixedLocal?.()?window.ZmOnline.openQueue():ZmQueueDialog(player.queue,player.qi,trackById,coverUrl,playIndex);
  if(action==="speed")return ZmStudioDialog("Скорость воспроизведения",({d,button})=>{[.5,.75,1,1.25,1.5,1.75,2].forEach(rate=>button((studioSpeed===rate?"✓ ":"")+rate+"×",()=>{studioSpeed=rate;engine.playbackRate=rate;engine.decks.forEach(({el})=>el.playbackRate=rate);d.close();}));});
  if(action==="source")return ZmStudioDialog("Источник",({d,button})=>{button("Вся библиотека",()=>{d.close();player.playlistId="all";setSource("playlist");});state.playlists.forEach(p=>button(p.name,()=>{d.close();player.playlistId=p.id;setSource("playlist");}));button("Настроить Мою волну",()=>{d.close();ZmStudioWave.open();});});
  if(!t)return ZmStudioDialog("Нет текущего трека",({d,button})=>button("Закрыть",()=>d.close()));
  if(action==="favorite")return toggleCurrentLike();
  if(action==="album"){const name=ZmArtists.artistNames(t.artist)[0];if(ZmArtists.goAlbum(name,t.album,artistsEnv()))showView("artists");else ZmStudioDialog("Альбом не указан",({d,button})=>button("Перейти к артисту",()=>{d.close();goArtist(name);}));return;}
  if(action==="playlist")return openAddTo(t.id);
};

window.addEventListener("zm-studio-clear",event=>{player.waveTags.clear();if(event.detail?.type==="wave"){setSource("wave");}else{player.playlistId="all";setSource("playlist");}});

window.ZmOnline?.configure(()=>engine.stop(),name=>showView(name),()=>renderNowPlaying(),row=>window.ZmMusicCatalogue.localArtworkMatch(row,state.tracks,coverUrl),{tracks:()=>state.tracks,existing:()=>state.playlists.find(p=>p.id===ZmLikes.ID)?.trackIds||[],add:ids=>changeDesktopLikes(ids,true),play:id=>{if(!trackById(id)?.path||trackById(id)?.fileMissing||window.ZmTogether?.isActive?.()||window.ZmTogether?.isGuest?.())return false;player.source="playlist";startQueue([id]);showView("player");return true;},cover:coverUrl,
  canPlay:id=>{const t=trackById(id);return !!t?.path&&!t.fileMissing&&t.provider!=="stream";},
  modes:()=>({repeat:player.repeat,shuffle:player.shuffle}),
  playQueued(id,autoplay,modes){if(!trackById(id)?.path||trackById(id)?.fileMissing)return false;player.source="playlist";player.queue=[id];player.baseQueue=[id];player.dirty=true;
    player.repeat=modes.repeat;player.shuffle=modes.shuffle;
    for(const k of ["btnShuffle","mShuffle"]){$(k).classList.toggle("on",player.shuffle);$(k).setAttribute("aria-pressed",String(player.shuffle));}
    for(const k of ["btnRepeat","mRepeat"]){$(k).classList.toggle("on",player.repeat>0);$(k).setAttribute("aria-pressed",String(player.repeat>0));$(k).dataset.mode=["off","all","one"][player.repeat];}
    playIndex(0,0,autoplay);return true;
  }});

// Session stream uses the same queue, decks, EQ and native controls.
if(window.ZmAudioProviders)window.ZmAudioProviders.playStream=async t=>{
  if(!t||window.ZmTogether?.isActive?.()||window.ZmTogether?.isGuest?.())return;
  window.ZmOnline?.stop();engine.stop();
  for(const d of engine.decks){d.el.removeAttribute("src");d.el.load();}
  player.source="playlist";player.queue=[t.id];player.baseQueue=[t.id];player.dirty=true;
  const started=await playIndex(0,0);
  if(currentTrack()?.id!==t.id||window.ZmOnline?.isPlaying())return;
  if(started && !engine.decks[engine.active]?.el.paused){window.ZmAudioProviders.report("Аудиопоток запущен");if(currentView==="online"||currentView==="settings")showView("player");}
  else window.ZmAudioProviders.report("Не удалось запустить поток. Проверьте ссылку, формат и CORS.");
};
