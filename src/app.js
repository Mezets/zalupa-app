// Интерфейс: навигация, библиотека, плейлисты, загрузка с тегами, поиск, эквалайзер, профиль.
let currentView = "player";
let openedPlaylistId = null;
let cancelSearchRender=()=>{};
const collectionViews = ["collection","library","artists","playlists","likes"];
function collectionNav(name) { return [...collectionViews,"search","online"].includes(name) ? "collection" : name; }
function openCollectionSection(name) {
  if (name === "artists") ZmArtists.reset();
  if (name === "playlists") openedPlaylistId = null;
  showView(name);
  $("view-"+name).scrollTop=0;
}
function renderCollection() {
  const tracks=state.tracks, available=tracks.filter(t=>t.path&&!t.fileMissing), ids=available.map(t=>t.id);
  $("collectionTrackCount").textContent=tracks.length;
  const likes=state.playlists.find(p=>p.id===ZmLikes.ID);
  $("likesCount").textContent=(likes?.trackIds||[]).filter(id=>trackById(id)).length;
  $("collectionPlaylistCount").textContent=state.playlists.filter(p=>p.id!==ZmLikes.ID).length;
  const trackBox=$("collectionTracks"), playlistBox=$("collectionPlaylists"), artistBox=$("collectionArtists");
  const dailyTile=$("dailyHint");
  const likeBox=$("collectionLikes"),likedTracks=(likes?.trackIds||[]).map(trackById).filter(Boolean);
  for(const box of [trackBox,playlistBox,artistBox,likeBox]) box.replaceChildren();
  const empty=(box,label)=>{const el=document.createElement("p");el.className="collection-empty muted";el.textContent=label;box.append(el);};
  const cover=(parent,url,fallback)=>{const el=document.createElement("span");el.className="collection-cover";el.textContent=fallback;if(url)ZmListPerf.image(el,url);parent.append(el);};
  const text=(parent,label,cls)=>{const el=document.createElement("span");el.className=cls;el.textContent=label;el.dataset.i18nIgnore="";parent.append(el);return el;};
  for(const [list,box] of [[likedTracks,likeBox],[tracks,trackBox]])for(const t of list.slice(0,8)){
    const row=document.createElement("div");row.className="collection-track";row.dataset.id=t.id;
    cover(row,coverUrl(t),(t.title||"♪").charAt(0));
    const info=document.createElement("div");info.className="collection-track-info";
    const title=document.createElement("button");title.type="button";title.className="collection-track-title";title.textContent=t.title;title.dataset.i18nIgnore="";title.disabled=!t.path||t.fileMissing===true;
    const play=()=>{if(!t.path||t.fileMissing)return;player.source="playlist";player.playlistId=box===likeBox?ZmLikes.ID:"all";renderSourceBar();const queue=list.filter(x=>x.path&&!x.fileMissing).map(x=>x.id);startQueue(queue,queue.indexOf(t.id));};
    title.onclick=play;info.append(title);const artists=document.createElement("div");artists.className="collection-track-artist";artists.dataset.i18nIgnore="";artists.innerHTML=ZmArtists.links(t.artist,esc)+(t.fileMissing?" · Файл не найден":"");info.append(artists);row.append(info);
    const button=document.createElement("button");button.type="button";button.className="collection-play";button.textContent="▶";button.setAttribute("aria-label","Слушать");button.disabled=!t.path||t.fileMissing===true;button.onclick=play;row.append(button);box.append(row);
  }
  if(!likedTracks.length)empty(likeBox,"Здесь пока пусто");
  if(!tracks.length)empty(trackBox,"Здесь пока пусто");
  for(const p of state.playlists.filter(p=>p.id!==ZmLikes.ID).slice(0,6)){
    const b=document.createElement("button");b.type="button";b.className="collection-item";
    let art=p.cover; if(!art)for(const id of p.trackIds||[]){art=coverUrl(trackById(id));if(art)break;}
    cover(b,art,(p.name||"♪").charAt(0));text(b,p.name,"collection-item-title");const count=new Set(p.trackIds).size;text(b,count+" "+ZmI18n.plural(count,"трек","трека","треков"),"collection-item-meta");
    b.onclick=()=>{openedPlaylistId=p.id;showView("playlists");$("view-playlists").scrollTop=0;};playlistBox.append(b);
  }
  playlistBox.append(dailyTile);
  const summary=ZmArtists.preview(artistsEnv(),6);$("collectionArtistCount").textContent=summary.total;
  for(const a of summary.items){const b=document.createElement("button");b.type="button";b.className="collection-item collection-artist";cover(b,a.cover,a.name.charAt(0));text(b,a.name,"collection-item-title");text(b,a.tracks+" "+ZmI18n.plural(a.tracks,"трек","трека","треков"),"collection-item-meta");b.onclick=()=>goArtist(a.name);artistBox.append(b);}
  if(!summary.items.length)empty(artistBox,"Здесь пока пусто");
  const recMeta=new Map();
  const recPropose=t=>ZmRecommendations.proposeTags({...t,...(recMeta.get(t.id)?.path===t.path?recMeta.get(t.id).meta:{})},tagsFromGenre,tagsFromLanguage);
  ZmRecommendations.render($("localRecommendations"),{
    tracks:()=>state.tracks.filter(t=>t.path&&!t.fileMissing),plays:id=>state.stats.plays[id],liked:likes?.trackIds||[],
    play:ids=>{if(window.ZmTogether?.isGuest())return;player.source="playlist";renderSourceBar();startQueue(ids);showView("player");},
    propose:recPropose,
    prepare:async t=>{if(!recMeta.has(t.id)){const [m]=await readMetas([t.path]);recMeta.set(t.id,{path:t.path,meta:{genre:m?.genre||t.genre||"",language:m?.language||t.language||""}});}return recPropose(t);},
    apply:rows=>{for(const r of rows){const t=trackById(r.id);if(t?.path){const current=recPropose(t);Object.assign(t,ZmRecommendations.applyTags(t,r.extra.filter(x=>current.includes(x))));const m=recMeta.get(t.id);if(m?.path===t.path)Object.assign(t,m.meta);}}saveState();renderSourceBar();renderNowPlaying();renderCollection();}
  });
}


function showView(name) {
  window.ZmOnline?.onView(name,currentView);
  $("searchYoutubeSubmit").hidden=name!=="online";
  $("searchInput").placeholder=name==="online"?"Поиск в YouTube: треки, клипы, жанры…":"Поиск треков, артистов, тегов…";
  if(name!=="player")window.ZmLyrics?.close();
  if(currentView === "artists" && name !== "artists") window.ZmArtists?.suspend();
  cancelSearchRender();
  currentView = name;
  document.body.classList.toggle("library-view", [...collectionViews,"search"].includes(name));
  document.body.classList.toggle("zm-browse", [...collectionViews,"search"].includes(name));
  window.ZmSeasons?.refresh();
  window.ZmMods?.emit("view", name);
  if (name !== "phone") clearInterval(phonePoll);
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-" + name));
  document.querySelectorAll(".nav").forEach((n) => n.classList.toggle("active", n.dataset.view === collectionNav(name)));
  if (name === "collection") renderCollection();
  if (name === "likes") renderLikes(true);
  if (name === "playlists" && !samePlaylistView()) renderPlaylists();
  if (name === "library" && !sameLibraryView()) renderLibrary();
  if (name !== "settings") clearInterval(backupPoll);
  if (name === "settings") {
    $("desktopTheme").value = state.theme;
    $("desktopTray").checked = state.settings.closeToTray !== false;
    showSettingsPanel($("view-settings"), sessionStorage.getItem("zm-restored") ? "about" : desktopSettingsPanel);
  }
  if (name === "player") layoutCarousel();
  if (name === "player") renderTrackLike();
  if (name === "stats") renderStats();
  if (name === "checkins") window.ZmRefreshSocial?.();
  if (name === "artists") ZmArtists.open(artistsEnv());
  if (name === "phone") renderPhone();
  updateMini();
}

function artistsEnv() {
  return {
    root: $("artistsRoot"),
    tracks: () => state.tracks.filter((t) => t.path&&!t.fileMissing),
    coverUrl,
    audioUrl: t => t.path&&!t.fileMissing ? urlFor(t) : null,
    plays: (id) => (state.stats.plays || {})[id] || 0,
    play: (ids, i) => { player.source = "playlist"; renderSourceBar(); startQueue(ids, i || 0); },
    esc,
  };
}

function goArtist(name) {
  if (!name || !window.ZmArtists) return;
  ZmArtists.go(name, artistsEnv());
  showView("artists");
}
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest(".alink");
  if (!a || !a.dataset.artist) return;
  e.preventDefault(); e.stopPropagation();
  goArtist(a.dataset.artist);
}, true);

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  window.ZmCoverTint.refreshTheme();
}

// ---------- Строка трека ----------
function trackRow(t, opts = {}) {
  const row = document.createElement("div");
  row.className = "track";
  row.dataset.id = t.id;
  row.innerHTML = `
    <div class="ico">${esc(t.title.charAt(0).toUpperCase())}</div>
    <div><div class="t" data-i18n-ignore>${esc(t.title)}${window.ZmOnline?.hasSourceTag?.(t)?'<span class="zm-youtube-mark" title="Тег YouTube" aria-label="Тег YouTube"></span>':''}</div><div class="a">${ZmArtists.links(t.artist,esc)}${t.fileMissing ? " · Файл не найден" : t.path ? "" : " · Аудио отсутствует"}${t.tags.length ? " · " + esc(t.tags.join(", ")) : ""}</div></div>
    <div class="actions"></div><span></span>`;
  const cu = coverUrl(t);
  if (cu) {
    const ico = row.querySelector(".ico");
    window.ZmListPerf.image(ico,cu);
  }
  const act = row.querySelector(".actions");
  const mk = (label, fn, icon) => {
    const b = document.createElement("button");
    b.className = "mini";
    if (opts.catalog) window.ZmLibraryUI.icon(b, icon, label);
    else b.textContent = label;
    b.onclick = (e) => { e.stopPropagation(); fn(); };
    act.appendChild(b);
  };
  mk("Теги и данные", () => openUploadDialog([{ ...t, tags: [...t.tags] }], { edit: true }), "edit");
  mk("Сбросить теги", () => resetLibraryTags([t.id]), "reset");
  mk("+ в плейлист", () => openAddTo(t.id), "playlist");
  if (opts.onRemove) mk(opts.removeLabel || "Убрать", opts.onRemove, "remove");
  if (opts.selectable) {
    row.classList.add("bulk-select"); row.classList.toggle("bulk-selected", libSelected.has(t.id));
    const cb = document.createElement("input"); cb.type="checkbox"; cb.className="bulk-check"; cb.checked=libSelected.has(t.id); cb.setAttribute("aria-label",t.title); cb.onclick=e=>e.stopPropagation(); cb.onchange=()=>toggleLibraryTrack(t.id,row,cb); row.prepend(cb);
    row.onclick=()=>{cb.checked=!cb.checked;toggleLibraryTrack(t.id,row,cb);}; return row;
  }
  row.onclick = () => {
    if (!t.path || t.fileMissing) return;
    player.source = "playlist";
    renderSourceBar();
    startQueue(opts.queue || [t.id], (opts.queue || [t.id]).indexOf(t.id));
  };
  return row;
}

function fillList(box, tracks, optsFor, emptyText = "Здесь пока пусто") {
  window.ZmListPerf.clear(box);
  if (!tracks.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = emptyText;
    box.append(empty);
    return;
  }
  const ids = tracks.map((t) => t.id);
  window.ZmListPerf.fill(box, tracks, (t, i) => {
    const row = trackRow(t, { queue: ids, ...(optsFor ? optsFor(t) : {}) });
    row.style.setProperty("--i", i);
    row.classList.toggle("playing", currentTrack()?.id === t.id);
    return row;
  },{clearFirst:false});
}

function highlightPlaying() {
  const cur = currentTrack();
  document.querySelectorAll(".track.playing").forEach(r=>r.classList.remove("playing"));
  if(cur) document.querySelectorAll('.track[data-id="'+CSS.escape(cur.id)+'"]').forEach(r=>r.classList.add("playing"));
}

// ---------- Библиотека ----------
let libSelectMode=false, libSelected=new Set(), libraryDeleting=false;
const lt=(i,n)=>window.ZmLibText(i,n);
const libraryCatalog = window.ZmLibraryUI.catalogControls(renderLibrary);
function renderBulkBar(){
  const paint = (id, icon, label) => window.ZmLibraryUI.icon($(id), icon, label);
  const b=$("libSelect"); paint("libSelect", libSelectMode ? "clear" : "select", libSelectMode?lt(5):lt(3)); b.setAttribute("aria-pressed",String(libSelectMode));
  for(const [id,i] of [["libSelectAll",4],["libClear",5],["libDeleteSelected",6]]) {$(id).classList.toggle("hidden",!libSelectMode);$(id).textContent=lt(i);}
  paint("libAdd", "upload", "+ Загрузить треки");
  paint("libResetTags", "reset", "Сбросить все теги");
  paint("libDeleteAll", "remove", lt(7));
  $("libResetSelectedTags").classList.toggle("hidden",!libSelectMode);$("libResetSelectedTags").disabled=!libSelected.size||libAutoBusy;$("libResetTags").disabled=libAutoBusy||!state.tracks.length;
  $("libDeleteSelected").disabled=!libSelected.size||libraryDeleting;$("libDeleteAll").disabled=!state.tracks.length||libraryDeleting;$("libSelectedCount").textContent=libSelectMode?lt(8,libSelected.size):"";
}
function toggleLibraryTrack(id,row,cb){if(cb.checked)libSelected.add(id);else libSelected.delete(id);row.classList.toggle("bulk-selected",cb.checked);renderBulkBar();}
let librarySnapshot=null, playlistSnapshot=null;
function sameLibraryView(){return librarySnapshot?.tracks===state.tracks && librarySnapshot.length===state.tracks.length;}
function samePlaylistView(){return playlistSnapshot?.playlists===state.playlists && playlistSnapshot.count===state.playlists.length && playlistSnapshot.tracks===state.tracks && playlistSnapshot.length===state.tracks.length && playlistSnapshot.opened===openedPlaylistId;}
function renderLibrary() {
  if(currentView==="collection")renderCollection();
  librarySnapshot={tracks:state.tracks,length:state.tracks.length};
  libSelected=new Set([...libSelected].filter(id=>trackById(id)));renderBulkBar();
  const tracks = libraryCatalog.update(state.tracks);
  fillList($("libTracks"), tracks, (t) => ({
    catalog: true,
    selectable: libSelectMode,
    removeLabel: "Удалить",
    onRemove: () => deleteTrack(t.id),
  }), libraryCatalog.active() ? "Нет треков по выбранным фильтрам" : undefined);
}

// Music folders are saved sources. Library entries point to the original audio.
function musicPathKey(path) {
  return String(path || "").replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase();
}

function initMusicFolders() {
  if (!TAURI) return;
  const panel = $("musicFoldersPanel"), list = $("musicFoldersList"), status = $("musicFoldersStatus");
  const add = $("musicFoldersAdd"), refresh = $("musicFoldersRefresh");
  let busy = false;
  const tr = text => window.ZmI18n?.t(text) || text;

  function renderFolders() {
    add.disabled = busy;
    refresh.disabled = busy || !state.settings.musicFolders.length;
    list.replaceChildren(...state.settings.musicFolders.map(folder => {
      const row = document.createElement("li");
      const path = document.createElement("span");
      path.textContent = folder;
      path.dataset.i18nIgnore = "";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn";
      remove.textContent = "Убрать из списка папок";
      remove.setAttribute("aria-label", `${tr("Убрать из списка папок")} · ${folder}`);
      remove.disabled = busy;
      remove.onclick = () => {
        state.settings.musicFolders = state.settings.musicFolders.filter(path => path !== folder);
        saveState();
        renderFolders();
        refresh.disabled ? add.focus() : refresh.focus();
        status.textContent = "Папка убрана из списка. Треки остались в библиотеке.";
      };
      row.append(path, remove);
      return row;
    }));
  }

  async function updateFolders(pick = false) {
    if (busy) return;
    busy = true;
    renderFolders();
    try {
      if (pick) {
        const selected = await TAURI.dialog.open({directory:true, multiple:true});
        if (!selected) return;
        const paths = Array.isArray(selected) ? selected : [selected];
        const folders = new Map(state.settings.musicFolders.map(path => [musicPathKey(path), path]));
        for (const path of paths) {
          if (typeof path === "string" && !folders.has(musicPathKey(path))) folders.set(musicPathKey(path), path);
        }
        state.settings.musicFolders = [...folders.values()];
        saveState();
        renderFolders();
      }
      if (!state.settings.musicFolders.length) return;
      status.textContent = "Ищем аудиофайлы…";
      const {files, unavailable, skipped} = await TAURI.core.invoke("scan_music_folders", {
        folders: state.settings.musicFolders,
        knownPaths: state.tracks.map(track => track.path).filter(Boolean),
      });
      const pending = [];
      for (let start = 0; start < files.length; start += 64) {
        status.textContent = `${tr("Читаем данные треков…")} ${Math.min(start + 64,files.length)} / ${files.length}`;
        const batch = files.slice(start, start + 64);
        const metas = await readMetas(batch);
        batch.forEach((path, index) => {
          const meta = metas[index] || {};
          const guess = draftFromName(path.split(/[\\/]/).pop());
          const title = meta.title || guess.title || "Без названия";
          pending.push({
            id:uid(), path, title, artist:meta.artist || guess.artist, cover:meta.cover || null,
            album:meta.album || "", year:meta.year || null, track:meta.track || null, coverChecked:true,
            tags:mergeTags(tagsFromGenre(meta.genre,title),tagsFromLanguage(meta,title)),
          });
        });
      }
      const info = await reconcileLocalFiles(pending,(done,total)=>{
        status.textContent=`${tr("Проверяем файлы и дубликаты…")} ${done} / ${total}`;
      });
      if(info?.changed) refreshLocalLibraryAfterRepair(info);
      const feedback = info?.added ? `${tr("Добавлено треков")} · ${info.added}` : tr("Новых треков нет.");
      status.textContent = [feedback,
        info?.relinked ? `Восстановлено путей · ${info.relinked}` : "",
        info?.merged ? `Объединено записей · ${info.merged}` : "",
        info?.inferred ? `По имени и тегам · ${info.inferred}` : "",
        info?.missing ? `Файл не найден · ${info.missing}. Добавьте папку с музыкой.` : "",
        unavailable.length ? `${tr("Недоступные папки")} · ${unavailable.join(", ")}` : "",
        skipped ? `${tr("Пропущено недоступных файлов или папок")} · ${skipped}` : "",
      ].filter(Boolean).join("  ");
    } catch (error) {
      status.textContent = `${tr("Не удалось обновить папки.")} ${error.message || error}`;
    } finally {
      busy = false;
      renderFolders();
    }
  }
  panel.hidden = false;
  add.onclick = () => updateFolders(true);
  refresh.onclick = () => updateFolders();
  renderFolders();
}

function refreshLocalLibraryAfterRepair(info) {
  if(!info?.changed)return;
  const resolve=id=>state.trackAliases?.[id]||id;
  const oldId=player.queue[player.qi], currentId=resolve(oldId);
  const before=info.initial.find(t=>t.id===oldId);
  const current=trackById(currentId);
  const usable=id=>{const t=trackById(id);return !!t?.path&&!t.fileMissing;};
  const remap=ids=>[...new Set((ids||[]).map(resolve).filter(usable))];
  player.queue=remap(player.queue);
  player.baseQueue=remap(player.baseQueue);
  player.recent=remap(player.recent);
  player.qi=player.queue.indexOf(currentId);
  if(player.qi<0&&!window.ZmOnline?.isPlaying()&&!window.ZmOnline?.mixedLocal?.()) {
    // Do not autoplay a replacement when the old file is unavailable.
    engine.stop();
    player.queue=player.queue.length?player.queue:sourceTrackIds();
    player.qi=player.queue.length?0:-1;
    player.startupPreview=player.qi>=0;
  }else if(before&&current&&before.path!==current.path&&!window.ZmOnline?.isPlaying()&&!window.ZmOnline?.mixedLocal?.()){
    const deck=engine.decks[engine.active], active=deck?.el;
    if(!active||active.paused||active.error||resolve(deck.trackId)!==currentId){engine.stop();player.startupPreview=true;}
  }
  libSelected=new Set([...libSelected].map(resolve).filter(id=>state.tracks.some(t=>t.id===id)));
  player.dirty=true;
  renderLibrary();
  if(currentView==="playlists")renderPlaylists();
  if(currentView==="likes")renderLikes(true);
  if(currentView==="search"&&$("searchInput").value.trim())renderSearchResults();
  if(currentView==="artists")window.ZmArtists?.refresh();
  renderSourceBar();renderCarousel();renderNowPlaying();
}

async function deleteTrack(id) { return deleteTracks([id]); }
async function deleteTracks(ids) {
  if(libraryDeleting)return;
  const chosen=new Set(ids.filter(id=>trackById(id)));if(!chosen.size)return;
  libraryDeleting=true;renderBulkBar();
  try {
    const title=chosen.size===1?trackById([...chosen][0]).title:"";
    if(!await window.ZmDialogs.ask("message",{title:lt(0),text:(title?`«${title}»\n\n`:"")+lt(1,chosen.size),ok:lt(2),danger:true}))return;
    const current=currentTrack()?.id;const removedCurrent=chosen.has(current);
    if(removedCurrent){engine.stop();player.startupPreview=false;}
    state.tracks=window.ZmRemoveIds(state.tracks,chosen);
    state.playlists.forEach(p=>p.trackIds=p.trackIds.filter(id=>!chosen.has(id)));
    player.queue=player.queue.filter(id=>!chosen.has(id));player.baseQueue=(player.baseQueue||[]).filter(id=>!chosen.has(id));
    player.recent=player.recent.filter(id=>!chosen.has(id));player.qi=removedCurrent?-1:player.queue.indexOf(current);player.dirty=true;
    libSelected.clear();saveState();renderLibrary();renderPlaylists();renderSourceBar();renderCarousel();renderNowPlaying();
    if(currentView==="search")renderSearchResults();
  } finally {libraryDeleting=false;renderBulkBar();}
}

async function resetLibraryTags(ids){if(libAutoBusy)return;const selected=ids.map(trackById).filter(Boolean);if(!selected.length)return;if(!await ZmDialogs.ask("message",{title:"Сбросить теги",text:`Удалить теги у ${selected.length} треков? Аудиофайлы останутся.`,ok:"Сбросить"}))return;for(const t of selected){t.tags=[];t.auto=[];}saveState();renderLibrary();renderNowPlaying();renderSourceBar();}

// ---------- Плейлисты ----------
function renderPlaylists() {
  if(currentView==="collection")renderCollection();
  if(currentView==="likes")renderLikes();
  playlistSnapshot={playlists:state.playlists,count:state.playlists.length,tracks:state.tracks,length:state.tracks.length,opened:openedPlaylistId};
  const grid = $("playlistGrid");
  const detail = $("playlistDetail");
  if (openedPlaylistId===ZmLikes.ID){openedPlaylistId=null;showView("likes");return;}
  if (openedPlaylistId) {
    const pl = state.playlists.find((p) => p.id === openedPlaylistId);
    if (!pl) { openedPlaylistId = null; return renderPlaylists(); }
    grid.classList.add("hidden");
    $("newPlaylistBtn").classList.add("hidden");
    detail.classList.remove("hidden");
    const isLikes=pl.id===ZmLikes.ID;
    $("plTitle").textContent = isLikes ? ZmLikes.NAME : pl.name;

    $("plDelete").classList.toggle("hidden",isLikes);
    const preview = $("plCoverPreview");
    preview.classList.toggle("hidden", !pl.cover);
    $("plCoverRemove").classList.toggle("hidden", !pl.cover);
    if (pl.cover) preview.src = pl.cover;
    else preview.removeAttribute("src");
    const tracks = [...new Set(pl.trackIds)].map(trackById).filter(Boolean);
    fillList($("plTracks"), tracks, (t) => ({
      onRemove: () => { pl.trackIds = pl.trackIds.filter((x) => x !== t.id); saveState(); renderPlaylists(); },
    }));
    return;
  }
  detail.classList.add("hidden");
  grid.classList.remove("hidden");
  $("newPlaylistBtn").classList.remove("hidden");
  window.ZmListPerf.clear(grid);
  const regularPlaylists=state.playlists.filter(p=>p.id!==ZmLikes.ID);
  if (!regularPlaylists.length) grid.innerHTML = `<div class="empty">Создай первый плейлист</div>`;
  window.ZmListPerf.fill(grid,regularPlaylists,(p,i)=>{
    const c = document.createElement("div");
    c.className = "glass plcard";
    c.style.setProperty("--i", i);
    c.innerHTML = `<div class="big">${esc(p.name.charAt(0).toUpperCase())}</div><b>${esc(p.name)}</b><span class="muted">${new Set(p.trackIds).size} треков</span>`;
    if (p.cover) {
      const cover = document.createElement("img");
      cover.className = "playlist-cover";
      cover.alt = "";
      cover.loading = "lazy"; cover.decoding="async";
      cover.src = p.cover;
      c.querySelector(".big").replaceWith(cover);
    }
    c.onclick = () => {
      $("plCoverStatus").textContent = "";
      openedPlaylistId = p.id;
      renderPlaylists();
    };
    return c;
  },{size:24,clearFirst:false});
}

function likedTrackList(){return [...new Set(state.playlists.find(p=>p.id===ZmLikes.ID)?.trackIds||[])].map(trackById).filter(Boolean);}
let likesRenderKey=null;
function renderLikes(force=false){const tracks=likedTrackList();const key=JSON.stringify(tracks.map(t=>[t.id,t.title,t.artist,t.tags,t.path,t.cover,t.album,t.year,t.track]));if(!force&&key===likesRenderKey)return;likesRenderKey=key;$("likesPlay").disabled=!tracks.some(t=>t.path&&!t.fileMissing);fillList($("likesTracks"),tracks,t=>({catalog:true,removeLabel:"Убрать из лайков",onRemove:()=>{void changeDesktopLikes([t.id],false);}}));}
function initPlaylists() {
  $("openLikes").onclick=()=>openCollectionSection("likes");
  $("likesPlay").onclick=()=>{const ids=likedTrackList().filter(t=>t.path&&!t.fileMissing).map(t=>t.id);if(ids.length){player.source="playlist";player.playlistId=ZmLikes.ID;renderSourceBar();startQueue(ids);}};
  ZmLikes.bindImport($("likesImportFile"),$("likesImportBtn"),()=>state.tracks.filter(t=>t.path),()=>state.playlists.find(p=>p.id===ZmLikes.ID)?.trackIds||[],ids=>{return changeDesktopLikes(ids,true);});
  const coverFile = $("plCoverFile");
  const coverChoose = $("plCoverChoose");
  coverChoose.onclick = () => coverFile.click();
  coverFile.onchange = async () => {
    const pl = state.playlists.find(item => item.id === openedPlaylistId);
    const file = coverFile.files[0];
    coverFile.value = "";
    if (!pl || !file) return;
    coverChoose.disabled = true;
    $("plCoverStatus").textContent = "";
    try {
      const cover = await resizeImage(file, 384);
      if (!state.playlists.includes(pl)) return;
      pl.cover = cover;
      saveState();
      if (openedPlaylistId === pl.id) $("plCoverStatus").textContent = "Обложка сохранена";
      renderPlaylists();
    } catch (error) {
      if (openedPlaylistId === pl.id) $("plCoverStatus").textContent = "Не удалось открыть изображение";
    } finally {
      coverChoose.disabled = false;
    }
  };
  $("plCoverRemove").onclick = () => {
    const pl = state.playlists.find(item => item.id === openedPlaylistId);
    if (!pl) return;
    delete pl.cover;
    saveState();
    $("plCoverStatus").textContent = "Обложка удалена";
    renderPlaylists();
  };
  $("newPlaylistBtn").onclick = () => { $("plName").value = ""; $("plDlg").classList.remove("hidden"); $("plName").focus(); };
  $("plDlgCancel").onclick = () => $("plDlg").classList.add("hidden");
  $("plDlgOk").onclick = () => {
    const name = $("plName").value.trim();
    if (!name) return;
    state.playlists.push({ id: uid(), name, trackIds: [] });
    saveState();
    $("plDlg").classList.add("hidden");
    renderPlaylists();
    renderSourceBar();
  };
  $("plBack").onclick = () => { const likes=openedPlaylistId===ZmLikes.ID; openedPlaylistId = null; if(likes)showView("collection");else renderPlaylists(); };
  $("plAdd").onclick = () => startUpload(openedPlaylistId);
  $("plPick").onclick = () => openPick(openedPlaylistId);
  $("pickCancel").onclick = () => $("pickDlg").classList.add("hidden");
  for(const [id,cancel] of [["plDlg","plDlgCancel"],["pickDlg","pickCancel"]]){$(id).addEventListener("click",e=>{if(e.target===$(id))$(cancel).click();});}
  $("pickQ").oninput = window.ZmListPerf.debounce(renderPick);
  $("plPlay").onclick = () => {
    const pl = state.playlists.find((p) => p.id === openedPlaylistId);
    if (!pl) return;
    player.playlistId = pl.id;
    player.source = "playlist";
    renderSourceBar();
    startQueue(sourceTrackIds());
    showView("player");
  };
  $("plDelete").onclick = async () => {
    const pl = state.playlists.find((p) => p.id === openedPlaylistId);
    if (!pl || pl.id===ZmLikes.ID || !await window.ZmDialogs.ask("message",{title:lt(9),text:pl.name+"\n"+lt(10),ok:lt(2),danger:true})) return;
    state.playlists = state.playlists.filter((p) => p.id !== pl.id);
    openedPlaylistId = null;
    saveState();
    renderPlaylists();
    renderSourceBar();
  };
  $("libAdd").onclick = () => startUpload(null);
  $("libSelect").onclick=()=>{libSelectMode=!libSelectMode;libSelected.clear();renderLibrary();};
  $("libSelectAll").onclick=()=>{for(const t of libraryCatalog.filter(state.tracks))libSelected.add(t.id);renderLibrary();};
  $("libClear").onclick=()=>{libSelected.clear();renderLibrary();};
  $("libResetTags").onclick=()=>resetLibraryTags(state.tracks.map(t=>t.id));
  $("libResetSelectedTags").onclick=()=>resetLibraryTags([...libSelected]);
  $("libDeleteSelected").onclick=()=>deleteTracks([...libSelected]);
  $("libDeleteAll").onclick=()=>deleteTracks(state.tracks.map(t=>t.id));
}

let pickSel = new Set(), pickPl = null;
function openPick(plId) {
  const pl = state.playlists.find((p) => p.id === plId);
  if (!pl) return;
  pickPl = pl;
  pickSel = new Set();
  $("pickQ").value = "";
  $("pickDlg").classList.remove("hidden");
  renderPick();
  $("pickOk").onclick = () => {
    pickSel.forEach((id) => { if (!pl.trackIds.includes(id)) pl.trackIds.push(id); });
    saveState();
    $("pickDlg").classList.add("hidden");
    renderPlaylists();
    renderSourceBar();
  };
}
function renderPick() {
  const q = $("pickQ").value.trim().toLowerCase();
  const box = $("pickList");
  window.ZmListPerf.clear(box);
  const existing=new Set(pickPl.trackIds);
  const list = state.tracks.filter((t) => !existing.has(t.id) && (!q || (t.title + " " + t.artist + " " + t.tags.join(" ")).toLowerCase().includes(q)));
  if (!list.length) box.innerHTML = `<div class="empty">${state.tracks.length ? "Нет подходящих треков (или все уже в плейлисте)" : "Библиотека пуста"}</div>`;
  window.ZmListPerf.fill(box,list,(t)=>{
    const l = document.createElement("label");
    l.className = "pickrow";
    l.innerHTML = `<input type="checkbox" ${pickSel.has(t.id) ? "checked" : ""}><span><b>${esc(t.title)}</b><i>${esc(t.artist || "")}</i></span>`;
    l.querySelector("input").onchange = (e) => { e.target.checked ? pickSel.add(t.id) : pickSel.delete(t.id); $("pickCount").textContent = pickSel.size ? `Выбрано: ${pickSel.size}` : ""; };
    return l;
  },{clearFirst:false});
  $("pickCount").textContent = pickSel.size ? `Выбрано: ${pickSel.size}` : "";
}

function openAddTo(trackId) {
  const t=trackById(trackId);if(!t)return;
  return ZmStudioPlaylistPicker("Добавить в плейлист",state.playlists.filter(p=>p.id!==ZmLikes.ID),t,trackById,coverUrl,p=>{
    if(!p.trackIds.includes(t.id))p.trackIds.push(t.id);
    saveState();renderSourceBar();if(currentView==="collection")renderCollection();else if(currentView==="playlists")renderPlaylists();
  },name=>{const p={id:uid(),name,trackIds:[]};state.playlists.push(p);return p;});
}

// ---------- Загрузка треков с тегами ----------
let uploadDrafts = [];
let uploadMeta = {};
let uploadItems = [];
let uploadRun = 0;

function paintDraft(i) {
  const d = uploadDrafts[i], it = uploadItems[i];
  if (!it) return;
  it.querySelectorAll(".tag").forEach((tg) => {const selected=d.tags.includes(tg.dataset.t);tg.classList.toggle("sel",selected);tg.setAttribute("aria-pressed",String(selected));});
}

async function autoTagDrafts() {
  const run = ++uploadRun;
  const btn = $("uploadAuto");
  btn.disabled = true;
  setAnalysisRef(state.tracks.map((t) => t.feat));
  for (let i = 0; i < uploadDrafts.length; i++) {
    if (run !== uploadRun) return;
    btn.textContent = `Анализ ${i + 1}/${uploadDrafts.length}…`;
    const d = uploadDrafts[i];
    const f = await analyzeTrack(srcUrl(d.src || d.path));
    if (run !== uploadRun) return;
    d.feat = f || d.feat || null;
    let ai=null; if(window.ZmVocalAI?.enabled())try{ai=await ZmVocalAI.analyze(srcUrl(d.src||d.path),m=>btn.textContent=m);}catch(e){console.warn("ИИ-автотеги",e);}
    if(run!==uploadRun)return;
    const sug = mergeTags(tagsFromFeatures(f), tagsFromGenre(d.genre, d.title), ZmVocalAI.languageTags(tagsFromLanguage(d, d.title),ai));
    const oldAuto=d.auto||[];
    if(ai?.tag && !uploadMeta.edit && !d.manualLanguage){d.tags=(d.tags||[]).filter(x=>!ZmVocalCore.LANGS.includes(x));}
    const filtered=d.manualLanguage?sug.filter(x=>!ZmVocalCore.LANGS.includes(x)):sug;
    d.auto = mergeTags(oldAuto.filter(x=>d.tags.includes(x)), filtered.filter(x=>!d.tags.includes(x)));
    d.tags = [...new Set([...d.tags, ...filtered])];
    paintDraft(i);
  }
  btn.disabled = false;
  btn.textContent = "Авто-теги";
}

async function startUpload(playlistId, selectedFiles, onImported) {
  let files = selectedFiles || await pickAudioFiles();
  if (!files.length) return;
  const staged=[], expanded=[];
  try { for(const f of files){if(!/\.zip$/i.test(f.name)){expanded.push(f);continue;}
    const response=await fetch(srcUrl(f.src));if(!response.ok)throw Error("ZIP: "+response.status);
    const blob=await response.blob();const entries=await ZmMusicArchive.extract(new File([blob],f.name));
    for(const entry of entries){let src;if(TAURI){const data=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(String(reader.result).split(",")[1]);reader.onerror=fail;reader.readAsDataURL(entry);});src=await TAURI.core.invoke("stage_archive_audio",{name:entry.name,data});staged.push(src);}else src=URL.createObjectURL(entry);expanded.push({src,name:entry.name,lyricsText:entry.lyricsText});}
  }}catch(e){if(staged.length)await TAURI.core.invoke("clear_archive_audio",{paths:staged}).catch(console.error);await ZmDialogs.ask("message",{title:"Ошибка ZIP",text:String(e.message||e),notice:true});return;}
  files=expanded;if(!files.length){await ZmDialogs.ask("message",{title:"В архиве нет аудиофайлов",notice:true});return;}
  const metas = await readMetas(files.map((f) => f.src));
  openUploadDialog(
    files.map((f, i) => {
      const guess = draftFromName(f.name);
      const m = metas[i] || {};
      return { src: f.src, title: m.title || guess.title, artist: m.artist || guess.artist, cover: m.cover || null, album: m.album || "", year: m.year || null, track: m.track || null, genre: m.genre || "", language: m.language || "", lyrics: f.lyricsText || m.lyrics || "", sidecar: f.lyricsText || "", tags: mergeTags(tagsFromGenre(m.genre, m.title || guess.title), tagsFromLanguage({...m,lyrics:f.lyricsText||m.lyrics}, m.title || guess.title)) };
    }),
    { playlistId, onImported, staged }
  );
}

function openUploadDialog(drafts, meta) {
  uploadDrafts = drafts;
  uploadMeta = meta || {};
  uploadItems = [];
  uploadRun++;
  $("uploadAuto").disabled = false;
  $("uploadAuto").textContent = "Авто-теги";
  const box = $("uploadList");
  box.innerHTML = "";
  drafts.forEach((d, idx) => {
    const item = document.createElement("div");
    item.className = "upitem";
    let tagsHtml = "";
    for (const [group, tags] of Object.entries(TAG_GROUPS)) {
      tagsHtml += `<div class="muted" style="font-size:11px;margin:6px 0 4px">${group}</div><div class="tagpick">` +
        tags.map((x) => `<button type="button" class="tag ${d.tags.includes(x) ? "sel" : ""}" aria-pressed="${d.tags.includes(x)}" data-t="${x}">${window.ZmMusicIcons?.markup(x)||""}${x}</button>`).join("") + `</div>`;
    }
    item.innerHTML = `
      <div class="meta">
        <label class="track-meta-field"><span>Название трека</span><input class="input" data-f="title" aria-label="Название" value="${esc(d.title)}" placeholder="Название"></label>
        <label class="track-meta-field"><span>Исполнитель</span><input class="input" data-f="artist" aria-label="Артист" value="${esc(d.artist)}" placeholder="Артист"></label>
        <label class="track-meta-field"><span>Альбом</span><input class="input" data-f="album" aria-label="Альбом" value="${esc(d.album||"")}" placeholder="Альбом"></label>
        <label class="track-meta-field"><span>Год</span><input class="input" data-f="year" aria-label="Год" type="number" min="1" max="9999" value="${esc(d.year||"")}" placeholder="Год"></label>
        <label class="track-meta-field"><span>Номер трека</span><input class="input" data-f="track" aria-label="Номер трека" type="number" min="1" value="${esc(d.track||"")}" placeholder="Номер трека"></label>
      </div>${tagsHtml}`;
    const custom=document.createElement("input");custom.className="input custom-track-tags";custom.placeholder="Другие теги через запятую";custom.setAttribute("aria-label",custom.placeholder);custom.maxLength=300;custom.value=(d.tags||[]).filter(x=>!ALL_TAGS.includes(x)).join(", ");custom.oninput=()=>{d.tags=[...new Set([...d.tags.filter(x=>ALL_TAGS.includes(x)),...custom.value.split(",").map(x=>x.trim()).filter(Boolean)])];};item.append(custom);
    item.querySelectorAll("[data-f]").forEach((inp) => (inp.oninput = () => (d[inp.dataset.f] = inp.value)));
    item.querySelectorAll(".tag").forEach((tg) => {
      tg.onclick = () => {
        const v = tg.dataset.t;
        if(ZmVocalCore.LANGS.includes(v))d.manualLanguage=true;
        d.auto=(d.auto||[]).filter(x=>x!==v);
        d.tags = d.tags.includes(v) ? d.tags.filter((x) => x !== v) : [...d.tags, v];
        tg.classList.toggle("sel",d.tags.includes(v));tg.setAttribute("aria-pressed",String(d.tags.includes(v)));
      };
    });
    box.appendChild(item);
    uploadItems.push(item);
  });
  $("uploadOk").textContent = uploadMeta.edit ? "Сохранить" : "Добавить";
  $("uploadDlg").classList.remove("hidden");
  if (!uploadMeta.edit) autoTagDrafts(); // новые треки размечаем автоматически
}

function initUpload() {
  $("uploadCancel").onclick = () => { uploadRun++; if(TAURI&&uploadMeta.staged?.length)void TAURI.core.invoke("clear_archive_audio",{paths:uploadMeta.staged}).catch(console.error); $("uploadDlg").classList.add("hidden"); };
  $("uploadDlg").addEventListener("click",e=>{if(e.target===$("uploadDlg")&&!$("uploadCancel").disabled)$("uploadCancel").click();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!$("uploadDlg").classList.contains("hidden")&&!$("uploadCancel").disabled){e.preventDefault();$("uploadCancel").click();}});
  $("uploadAuto").onclick = autoTagDrafts;
  $("libAuto").onclick = () => autoTagLibrary(false);
  $("libAutoAll").onclick = () => autoTagLibrary(true);
  $("libAutoPause").onclick = () => {
    libAutoPaused = true;
    $("libAutoPause").disabled = true;
  };
  $("libAutoResume").onclick = () => autoTagLibrary(state.settings.libraryAutoJob?.all, true);
  syncAutoTagButtons();
  $("uploadOk").onclick = async () => {
    if ($("uploadOk").disabled) return;
    $("uploadOk").disabled = true;
    $("uploadCancel").disabled = true;
    try {
    uploadRun++;
    if (uploadMeta.edit) {
      uploadDrafts.forEach((d) => {
        const t = trackById(d.id);
        if (t) { t.title = d.title.trim() || t.title; t.artist = d.artist.trim() || t.artist; t.tags = d.tags;t.excludedTags=(t.excludedTags||[]).filter(x=>!d.tags.includes(x)); t.album=String(d.album||"").trim(); t.year=Number(d.year)||null; t.track=Number(d.track)||null; t.auto=(t.auto||[]).filter(x=>t.tags.includes(x)); }
      });
    } else {
      const paths = await importFiles(uploadDrafts.map((d) => d.src));
      if (uploadMeta.onImported && !paths[0]) throw Error("Не удалось сохранить трек.");
      let lyricsFailed=0;
      uploadDrafts.forEach((d, i) => {
        if (!paths[i]) return;
        let t = state.tracks.find(track => track.path === paths[i]);
        if (!t) {
        t = { id: uid(), path: paths[i], title: d.title.trim() || "Без названия", artist: d.artist.trim() || "Неизвестный артист", tags: d.tags, cover: d.cover || null, album: d.album || "", year: Number(d.year) || null, track: Number(d.track) || null, genre: d.genre || "", language: d.language || "", feat: d.feat || null, auto: d.auto || [], coverChecked: true };
        state.tracks.push(t);
        }
        if(d.sidecar&&!window.ZmLyrics?.saveImported(t.id,d.sidecar))lyricsFailed++;
        if (uploadMeta.playlistId) {
          const pl = state.playlists.find((p) => p.id === uploadMeta.playlistId);
          if (pl && !pl.trackIds.includes(t.id)) pl.trackIds.push(t.id);
        }
      });
      if(TAURI){
        try{const repaired=await reconcileLocalFiles();if(repaired?.changed)refreshLocalLibraryAfterRepair(repaired);}
        catch(error){console.error("file identity refresh failed",error);}
      }
      if(lyricsFailed)await ZmDialogs.ask("message",{title:"Тексты песен",text:"Не удалось сохранить текстов: "+lyricsFailed+". Аудио импортировано.",notice:true});
    }
    if (uploadMeta.onImported) {
      const notify = uploadMeta.onImported;
      await flushState();
      void notify();
    } else saveState();
    if(TAURI&&uploadMeta.staged?.length)await TAURI.core.invoke("clear_archive_audio",{paths:uploadMeta.staged}).catch(console.error);
    if(uploadMeta.edit)state.tracks=state.tracks.slice();
    $("uploadDlg").classList.add("hidden");
    renderLibrary();
    renderPlaylists();
    renderCarousel();
    renderNowPlaying();
    if (currentView === "player" && player.qi < 0 && player.source === "playlist") {
      player.queue = sourceTrackIds();
      renderCarousel();
    }
    } catch (error) {
      console.error("import failed", error);
      await window.ZmDialogs.ask("message",{title:lt(11),text:String(error.message || error),notice:true});
    } finally {
      $("uploadOk").disabled = false;
      $("uploadCancel").disabled = false;
    }
  };

}

// ---------- Авто-теги для уже загруженных треков ----------
let libAutoBusy = false;
let libAutoPaused = false;
function syncAutoTagButtons() {
  for (const id of ["libAuto", "libAutoAll"]) $(id).disabled = libAutoBusy;
  $("libAutoPause").hidden = !libAutoBusy;
  $("libAutoPause").disabled = libAutoPaused;
  $("libAutoResume").hidden = libAutoBusy || !state.settings.libraryAutoJob;
}
async function autoTagLibrary(all, resume = false) {
  if (libAutoBusy) return;
  const status = $("libAutoStatus");
  const previousJob = state.settings.libraryAutoJob;
  if (resume && !previousJob) return;
  const todo = resume
    ? previousJob.ids.slice(previousJob.index).map(trackById).filter(t => t?.path)
    : state.tracks.filter(t => t.path && (all || !t.tags?.length));
  if (!todo.length) {
    if (resume) { delete state.settings.libraryAutoJob; saveState(); syncAutoTagButtons(); }
    status.textContent = all ? "Нет треков с аудиофайлами." : "Нет треков без тегов с доступным аудио.";
    return;
  }

  libAutoBusy = true;
  libAutoPaused = false;
  const job = {all:!!all, ids:todo.map(t => t.id), index:0};
  state.settings.libraryAutoJob = job;
  syncAutoTagButtons();
  saveState();
  let updated = 0;
  let failed = 0;
  try {
    const metas = await readMetas(todo.map(t => t.path));
    // 1) измеряем звук (признаки сохраняются в треке: повторная разметка идёт без повторного декодирования)
    for (const [i, track] of todo.entries()) {
      if (libAutoPaused) break;
      if (i > 0 && i % 25 === 0) saveState();
      status.textContent = "Анализ " + (i + 1) + " из " + todo.length + "…";
      const path = track.path;
      if (track.feat && track.feat.v >= 2) continue;   // звук уже измерен новым алгоритмом
      const features = await analyzeTrack(srcUrl(path));
      if (trackById(track.id) !== track || track.path !== path) continue;
      if (!features) { failed++; continue; }
      track.feat = features;
    }
    // 2) сравниваем треки между собой и ставим теги
    setAnalysisRef(state.tracks.map(t => t.feat));
    for (; job.index < todo.length && !libAutoPaused; job.index++) {
      const i = job.index, track = todo[i];
      if (i > 0 && i % 25 === 0) saveState();
      if (trackById(track.id) !== track) continue;
      const previous = track.tags || [];
      const own = previous.filter(tag => !(track.auto || []).includes(tag));  // теги, поставленные вручную, не трогаем
      let ai=null;if(window.ZmVocalAI?.enabled())try{ai=await ZmVocalAI.analyze(srcUrl(track.path),m=>status.textContent=`ИИ ${i+1}/${todo.length} · ${m}`);}catch(e){console.warn("ИИ-автотеги",e);failed++;}
      if(trackById(track.id)!==track)continue;
      const langTags=own.some(x=>ZmVocalCore.LANGS.includes(x))?[]:ZmVocalAI.languageTags(tagsFromLanguage({...metas[i],lyrics:window.ZmLyrics?.readImported(track.id)||metas[i]?.lyrics||""}, track.title),ai);
      const suggestions = mergeTags(tagsFromFeatures(track.feat), tagsFromGenre(metas[i]?.genre, track.title), langTags).filter(tag=>!(track.excludedTags||[]).includes(tag));
      const base = all ? own : previous;
      if (all && !metas[i]?.genre && !track.feat && !suggestions.length) continue;
      const next = [...new Set([...base, ...suggestions])];
      const oldAuto = track.auto || [];
      track.auto = suggestions.filter(tag => !base.includes(tag));
      if (next.length === previous.length && next.every(tag => previous.includes(tag)) && JSON.stringify(oldAuto) === JSON.stringify(track.auto)) continue;
      track.tags = next;
      updated++;
      if (updated % 25 === 0) saveState();
    }
    if (job.index === todo.length) {
      delete state.settings.libraryAutoJob;
      status.textContent = "Готово. Новые теги у треков: " + updated +
        (failed ? ". Не удалось проанализировать аудио: " + failed + "." : ".");
    } else status.textContent = "Анализ на паузе.";
  } catch (error) {
    console.error(error);
    status.textContent = "Анализ прерван. Обновлено треков: " + updated + ".";
  } finally {
    libAutoBusy = false;
    syncAutoTagButtons();
    saveState();
    if (updated) {
      renderLibrary();
      renderNowPlaying();
    }
  }
}

// ---------- Поиск ----------
function openTagResults(tag) {
  $("searchInput").value = "";
  showView("search");
  document.querySelectorAll(".nav").forEach(n => n.classList.toggle("active", n.dataset.view === "collection"));
  $("searchResultsTitle").hidden = true;
  $("tagResultsHead").hidden = false;
  $("tagResultsTitle").textContent = tag;
  const tracks = ZmPlaybackRules.byTag(state.tracks, tag);
  fillList($("searchResults"), tracks, t => ({catalog:true,removeLabel:lt(2),onRemove:()=>{deleteTrack(t.id).then(()=>{if(currentView==="search"&&!$("tagResultsHead").hidden)openTagResults(tag);});}}));
  $("view-search").scrollTop = 0;
}
function renderSearchResults() {
    $("tagResultsHead").hidden = true;
    $("searchResultsTitle").hidden = false;
    const q = $("searchInput").value.trim().toLowerCase();
    if (!q) { if(currentView === "search") { fillList($("searchResults"),[],()=>({}),"Введите название, артиста или тег"); } return; }
    if(currentView!=="search")showView("search");
    const res = window.ZmSearch(state.tracks.filter(t=>t.path), q);
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "view-search"));
    currentView = "search";
    document.body.classList.add("library-view","zm-browse");
    window.ZmSeasons?.refresh();
    updateMini();
    fillList($("searchResults"), res,t=>({removeLabel:lt(2),onRemove:()=>deleteTrack(t.id),catalog:true}));
}
function initSearch(){
  $("npTags").addEventListener("click", e => {if(e.target.closest("[data-add-track-tag]")){const t=currentTrack();if(t)openUploadDialog([{...t,tags:[...(t.tags||[])]}],{edit:true});return;}const b=e.target.closest("[data-track-tag]"); if(b){const before=player.waveTags;player.waveTags=new Set([b.dataset.trackTag]);if(buildWave().length){setSource("wave");}else{player.waveTags=before;window.ZmStudioDialog("Нет треков по этим фильтрам",({d,button})=>button("Закрыть",()=>d.close()));}}});
  $("tagResultsBack").onclick=()=>showView("player");
  const input=$("searchInput"); const delayed=window.ZmListPerf.debounce(()=>{if(currentView!=="online"&&input.value.trim())renderSearchResults();});
  input.oninput=()=>{if(currentView==="online"){delayed.cancel();$("onlineQuery").value=input.value;return;}if(!input.value.trim()){delayed.cancel();renderSearchResults();}else delayed();};
  input.addEventListener("focus",()=>{if(currentView!=="online"&&currentView!=="search"){showView("search");renderSearchResults();}});
  $("searchYoutubeSubmit").onclick=()=>window.ZmOnline?.submitQuery?.(input.value);
  input.addEventListener("keydown",e=>{if(e.key==="Enter"&&currentView==="online"){e.preventDefault();window.ZmOnline?.submitQuery?.(input.value);}});
  document.querySelectorAll("[data-search-source]").forEach(b=>b.onclick=()=>{delayed.cancel();if(b.dataset.searchSource==="youtube"){if(currentView!=="online"){ $("onlineQuery").value=input.value.trim().slice(0,180);showView("online");window.ZmOnline?.submitQuery?.($("onlineQuery").value); }}else{if(currentView==="online")input.value=$("onlineQuery").value;showView("search");renderSearchResults();}});
  $("onlineQuery").addEventListener("input",()=>{if(currentView==="online")input.value=$("onlineQuery").value;});
  cancelSearchRender=delayed.cancel;
}

// ---------- Эквалайзер ----------
const EQ_LABELS = ["31", "62", "125", "250", "500", "1k", "2k", "4k", "8k", "16k"];

function buildBands(box) {
  box.innerHTML = "";
  EQ_LABELS.forEach((l, i) => {
    const b = document.createElement("div");
    b.className = "band";
    b.innerHTML = `<span class="db" data-eqi="${i}">${state.eq.gains[i]} дБ</span>
      <input type="range" min="-12" max="12" step="0.5" value="${state.eq.gains[i]}" data-eqi="${i}" aria-label="${l.replace("k", "000")} Гц"><span class="eq-frequency">${l}</span>`;
    b.querySelector("input").oninput = (e) => setEqBand(i, Number(e.target.value));
    box.appendChild(b);
  });
}

function paintEQ() {
  document.querySelectorAll("input[data-eqi]").forEach((inp) => (inp.value = state.eq.gains[inp.dataset.eqi]));
  document.querySelectorAll("span.db[data-eqi]").forEach((sp) => (sp.textContent = state.eq.gains[sp.dataset.eqi] + " дБ"));
  const p = state.eq.preset in EQ_PRESETS ? state.eq.preset : "Свой";
  $("eqPreset").value = p;
}

function setEqBand(i, v) {
  state.eq.gains[i] = v;
  state.eq.preset = "Свой";
  engine.setBand(i, v);
  paintEQ();
  saveState();
}

function applyPreset(name) {
  const g = EQ_PRESETS[name];
  if (!g) return;
  state.eq = { preset: name, gains: g.slice() };
  engine.setGains(state.eq.gains);
  paintEQ();
  saveState();
}

function openEqualizer() {
  if (document.querySelector(".eq-dialog[open]")) return;
  window.ZmStudioDialog("Эквалайзер", ({d,body}) => {
    d.classList.add("eq-dialog");
    body.append($("eqTemplate").content.cloneNode(true));
    const preset = $("eqPreset");
    preset.append(...["Свой", ...Object.keys(EQ_PRESETS)].map(name => new Option(name,name)));
    preset.onchange = event => applyPreset(event.target.value);
    $("eqReset").onclick = () => applyPreset("Плоский");
    $("xfade").value = state.xfade;
    $("xfVal").textContent = state.xfade;
    $("xfade").oninput = event => {
      state.xfade = Number(event.target.value);
      engine.xfade = state.xfade;
      $("xfVal").textContent = state.xfade;
      saveState();
    };
    buildBands($("eqBands"));
    paintEQ();
    const lab=window.ZmAudioLab.mount(body,{getAnalyser:()=>engine.analyser,isPlaying:()=>!!engine.decks[engine.active]&&!engine.decks[engine.active].el.paused,isOpen:()=>d.open,onEQ:()=>engine.setGains(state.eq.gains)});
    requestAnimationFrame(()=>lab.start());d.addEventListener("close",()=>lab.destroy(),{once:true});
  });
}

// ---------- Профиль ----------
function renderMiniProfile() {
  const profile = window.ZmSocialIdentity;
  const name = $("miniName"), avatar = $("miniAvatar"), button = $("miniProfile");
  if (profile) {
    name.dataset.i18nIgnore = "";
    name.textContent = profile.nickname || profile.login;
    avatar.src = profile.avatar || "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><rect width="128" height="128" fill="#555"/><text x="64" y="78" text-anchor="middle" font-size="52" fill="white">${esc(name.textContent.charAt(0).toUpperCase())}</text></svg>`);
    button.setAttribute("aria-label", "Профиль");
  } else {
    delete name.dataset.i18nIgnore;
    name.textContent = "Войти";
    avatar.src = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#555"/><circle cx="64" cy="46" r="23" fill="#ccc"/><path d="M23 110a41 41 0 0 1 82 0" fill="#ccc"/></svg>');
    button.setAttribute("aria-label", "Войти");
  }
  window.ZmI18n?.refresh();
}

function initProfile() {
  $("miniProfile").onclick = () => { showView("checkins"); window.ZmSocialProfile?.(); };
  $("perfSel").value = state.perf || "auto";
  $("perfSel").onchange = (e) => {
    state.perf = e.target.value;
    if (state.perf === "auto") { state.autoLite = undefined; measureFps(); }
    applyPerf();
    saveState();
  };
  const season = $("seasonSelect");
  season.value = state.settings.season || "off";
  if (!season.value) season.value = "off";
  season.onchange = () => {
    window.ZmSeasons?.set(season.value);
  };
  const weather = $("weatherEffect");
  if (weather) {
    weather.value = state.settings.weatherEffect || "off";
    weather.onchange = (event) => {
      state.settings.weatherEffect = event.target.value;
      window.ZmSeasons?.refresh();
      saveState();
    };
  }
  $("desktopTheme").onchange = (event) => {
    state.theme = event.target.value;
    applyTheme();
    saveState();
  };
  $("desktopTray").onchange = (event) => {
    state.settings.closeToTray = event.target.checked;
    flushState().catch(error => console.error("save failed", error));
  };
}

// ---------- Подписка и плейлисты дня ----------
// TODO(owner): вставить новый /exec URL после развёртывания Apps Script
const lsStore = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
let dailyCtl = null;
function initDaily() {
  dailyCtl = ZmDaily.mount($("dailyMount"), {
    plays:id=>state.stats.plays[id],likes:()=>state.playlists.find(p=>p.id===ZmLikes.ID)?.trackIds||[],
    tracks: () => state.tracks.filter((t) => t.path).map((t) => ({ id: t.id, title: t.title, artist: t.artist, tags: t.tags || [] })),
    play: (ids) => { document.getElementById("studioDailyDialog")?.close(); player.source = "playlist"; renderSourceBar(); startQueue(ids, 0); },
    save: (name, ids) => { state.playlists.push({ id: uid(), name, trackIds: ids }); saveState(); renderSourceBar(); if(currentView==="collection")renderCollection(); },
    store: lsStore,
  });
}

// ---------- Статистика ----------
function fmtDur(sec) {
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  if (h) return `${h} ч ${m} мин`;
  if (m) return `${m} мин`;
  return `${sec} с`;
}

function plural(n, a, b, c) {
  const m = n % 100, d = n % 10;
  if (m > 10 && m < 20) return c;
  if (d === 1) return a;
  if (d >= 2 && d <= 4) return b;
  return c;
}

function recapEnv() {
  return { stats: () => state.stats, tracks: () => state.tracks, coverUrl, save: saveState, onOpenStats: () => showView("stats") };
}

function renderStats() {
  const st = state.stats;
  ZmRecap.mountCard($("recapMount"), recapEnv());
  const arts = Object.create(null);
  let totalSec = 0, totalPlays = 0;
  const heard = [];
  state.tracks.forEach((t) => {
    const p = st.plays[t.id] || 0, sec = st.secs[t.id] || 0;
    if (!p && !sec) return;
    heard.push({ t, p, sec });
    totalSec += sec;
    totalPlays += p;
    for(const name of ZmArtists.artistNames(t.artist)){const key=name.toLocaleLowerCase();const a=arts[key]||(arts[key]={name,p:0,sec:0});a.p+=p;a.sec+=sec;}
  });
  const box = $("statsBody");
  if (!heard.length) {
    box.innerHTML = `<div class="glass card empty">Пока пусто. Послушай музыку — здесь появятся любимые артисты и треки.</div>`;
    return;
  }
  const topArtists = Object.values(arts).sort((x, y) => y.p - x.p || y.sec - x.sec).slice(0, 8);
  const topTracks = heard.sort((x, y) => y.p - x.p || y.sec - x.sec).slice(0, 5);
  const maxA = Math.max(1, topArtists[0]?.p || 0), maxT = Math.max(1, topTracks[0].p);

  const artRows = topArtists.map((a, i) => `
    <div class="srow" style="--i:${i}">
      <span class="rank">${i + 1}</span>
      <div class="sinfo"><b>${ZmArtists.links(a.name,esc)}</b>
        <div class="sbar"><i style="width:${Math.max(4, (a.p / maxA) * 100)}%"></i></div></div>
      <span class="muted smeta">${a.p} ${plural(a.p, "раз", "раза", "раз")} · ${fmtDur(a.sec)}</span>
    </div>`).join("");

  const trRows = topTracks.map((x, i) => {
    const cu = coverUrl(x.t);
    const ico = cu ? `style="background:url('${cu}') center/cover"` : "";
    return `
    <div class="srow" style="--i:${i}">
      <span class="rank">${i + 1}</span>
      <div class="sico" ${ico}>${cu ? "" : esc(x.t.title.charAt(0).toUpperCase())}</div>
      <div class="sinfo"><button class="stat-track-link" data-stat-track="${esc(x.t.id)}" data-i18n-ignore>${esc(x.t.title)}</button><span class="muted">${ZmArtists.links(x.t.artist,esc)}</span>
        <div class="sbar"><i style="width:${Math.max(4, (x.p / maxT) * 100)}%"></i></div></div>
      <span class="muted smeta">${x.p} ${plural(x.p, "раз", "раза", "раз")}</span>
    </div>`;
  }).join("");

  box.innerHTML = `
    <div class="stat-cards">
      <div class="glass card"><div class="muted">Время прослушивания</div><div class="bignum">${fmtDur(totalSec)}</div></div>
      <div class="glass card"><div class="muted">Прослушиваний</div><div class="bignum">${totalPlays}</div></div>
      <div class="glass card"><div class="muted">Треков в библиотеке</div><div class="bignum">${state.tracks.length}</div></div>
    </div>
    <div class="stat-cols">
      <div class="glass card"><h3>Топ артистов</h3>${artRows}</div>
      <div class="glass card"><h3>Любимые треки</h3>${trRows}</div>
    </div>`;
  box.querySelectorAll("[data-stat-track]").forEach(b=>b.onclick=()=>{const t=trackById(b.dataset.statTrack);if(!t?.path)return;player.source="playlist";renderSourceBar();startQueue([t.id]);showView("player");});
}

// ---------- Телефон: QR, ссылка, USB, статус ----------
let phonePoll = null, wifiPhoneConnected = false;

async function updatePhoneStatus() {
  if (currentView !== "phone") { clearInterval(phonePoll); return; }
  const flow = $("flow"), txt = $("phoneState");
  if (!flow || !txt) return;
  try {
    const st = await TAURI.core.invoke("phone_status");
    if (currentView !== "phone" || txt !== $("phoneState")) return;
    wifiPhoneConnected = st.wifiAgoMs != null && st.wifiAgoMs < 25000;
    const seen = wifiPhoneConnected || (st.lastAgoMs != null && st.lastAgoMs < 20000);
    const progress = st.progress;
    const run = !!progress?.running;
    flow.classList.toggle("on", seen);
    flow.classList.toggle("run", run);
    txt.className = "phone-status" + (seen ? " ok" : "");
    txt.textContent = run ? "Телефон синхронизируется…" : wifiPhoneConnected ? "Телефон подключён по Wi-Fi" : seen ? "Телефон подключён" : "Ждём телефон…";
    const bar = $("phoneSyncProgress");
    bar.hidden = !progress || !progress.total;
    if (progress?.total) {
      $("phoneSyncCount").textContent = `Скачано ${progress.done - progress.failed} из ${progress.total} · осталось ${progress.remaining}${progress.failed ? " · ошибок: " + progress.failed : ""}`;
      $("phoneSyncBar").max = Math.max(1, progress.total);
      $("phoneSyncBar").value = progress.done;
    }
    const adbState = $("adbState");
    if (wifiPhoneConnected && adbState && !adbBusy) { adbState.textContent = "Wi-Fi подключён · USB не требуется"; adbState.className = "adb-state ok"; $("adbHint").hidden = true; $("adbDevs").replaceChildren(); }
  } catch (e) { /* сервер недоступен */ }
}

let adbPoll = null, adbBusy = false;
const adbLinked = new Map(); // serial -> true, чтобы не дёргать телефон повторно
async function pollAdb() {
  if (currentView !== "phone") { clearInterval(adbPoll); return; }
  const st = $("adbState"), devs = $("adbDevs");
  if (!st || !devs || adbBusy) return;
  if (wifiPhoneConnected) { st.textContent = "Wi-Fi подключён · USB не требуется"; st.className = "adb-state ok"; devs.innerHTML = ""; $("adbHint").hidden = true; return; }
  $("adbHint").hidden = false;
  try {
    const r = await TAURI.core.invoke("adb_status");
    if (wifiPhoneConnected || currentView !== "phone" || st !== $("adbState")) return;
    if (!r.adb) {
      st.textContent = "adb не найден";
      st.className = "adb-state";
      $("adbHint").innerHTML = "Для подключения по кабелю нужен <b>adb</b>. Скачай <b>ZalupaMusic-ADB.zip</b> из релиза на GitHub, распакуй и запусти <b>install-adb.bat</b>. Потом перезапусти приложение.";
      devs.innerHTML = "";
      return;
    }
    const list = r.devices;
    const ready = list.filter((d) => d.state === "device");
    for (const k of [...adbLinked.keys()]) if (!ready.some((d) => d.serial === k)) adbLinked.delete(k);
    if (!list.length) { st.textContent = "ADB-устройства не найдены. Для Wi-Fi через QR отладка не нужна."; st.className = "adb-state"; devs.innerHTML = ""; return; }
    devs.innerHTML = "";
    list.forEach((d) => {
      const el = document.createElement("div");
      el.className = "adb-dev";
      const label = d.state === "unauthorized" ? "разреши отладку на экране телефона" : d.state !== "device" ? d.state : d.installed ? (adbLinked.has(d.serial) ? "подключён ✓" : "готов") : "приложение не установлено";
      el.innerHTML = `<b>${esc(d.model)}</b><span class="muted small">${esc(label)}</span>`;
      if (d.state === "device") {
        const b = document.createElement("button");
        b.className = "btn" + (d.installed ? "" : " primary");
        b.textContent = d.installed ? "Отправить на телефон" : "Установить приложение";
        b.onclick = () => adbDo(d, true);
        el.appendChild(b);
      }
      devs.appendChild(el);
    });
    const d0 = ready[0];
    if (!d0) { st.textContent = "Разреши отладку на телефоне"; st.className = "adb-state"; return; }
    st.className = "adb-state ok";
    st.textContent = adbLinked.has(d0.serial) ? `${d0.model}: подключён через ADB` : `Найден ${d0.model}`;
    if (!adbLinked.has(d0.serial)) adbDo(d0, false);
  } catch (e) { /* ignore */ }
}
async function adbDo(d, manual) {
  if (adbBusy) return;
  adbBusy = true;
  const st = $("adbState");
  try {
    if (!d.installed) {
      if (!manual) { st.textContent = `${d.model}: приложение не установлено`; return; }
      st.textContent = "Устанавливаю приложение…";
      await TAURI.core.invoke("adb_install", { serial: d.serial });
    }
    st.textContent = "Подключаю телефон…";
    await TAURI.core.invoke("adb_link", { serial: d.serial });
    adbLinked.set(d.serial, true);
    st.textContent = `${d.model}: подключён по USB, треки перекидываются…`;
  } catch (e) {
    st.className = "adb-state";
    st.textContent = String(e);
    adbLinked.set(d.serial, true); // не долбим повторно при ошибке; кнопка «Отправить» повторит
  } finally { adbBusy = false; }
}

function bindCopy(btnId, inputId) {
  $(btnId).onclick = async () => {
    try { await navigator.clipboard.writeText($(inputId).value); $(btnId).textContent = "Скопировано ✓"; }
    catch (e) { $(inputId).select(); }
  };
}

async function renderPhoneWifi() {
  const section = $("phoneWifi");
  const address = $("phoneWifiAddress"), link = $("phoneWifiLink"), qr = $("phoneWifiQr");
  const status = $("phoneWifiStatus"), toggle = $("phoneWifiToggle"), refresh = $("phoneWifiRefresh");
  const copy = $("phoneWifiCopy");
  let enabled = false, busy = false;
  async function load(change) {
    if (busy) return;
    busy = true;
    toggle.disabled = refresh.disabled = address.disabled = copy.disabled = true;
    link.value = ""; qr.removeAttribute("src"); qr.hidden = true;
    status.textContent = "Проверяю локальную сеть…";
    try {
      if (change !== undefined) await TAURI.core.invoke("set_phone_wifi", { enabled: change, ip: address.value || null });
      const data = await TAURI.core.invoke("get_phone_link");
      if (!section.isConnected) return;
      enabled = data.enabled;
      address.replaceChildren(...data.addrs.map(item => new Option(item.name + " · " + item.ip, item.ip)));
      if (data.ip) address.value = data.ip;
      address.hidden = !data.addrs.length;
      toggle.textContent = enabled ? "Отключить Wi-Fi" : "Включить Wi-Fi";
      if (enabled) {
        link.value = data.url;
        qr.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(data.svg);
        qr.hidden = false; copy.disabled = false;
        copy.textContent = "Копировать ссылку";
        status.textContent = `Сервер запущен: ${data.ip}:${data.port}. Если телефон не подключается, проверь общую сеть и разрешение ZalupaMusic в брандмауэре Windows для частных сетей.`;
      } else {
        status.textContent = data.addrs.length ? "Wi-Fi выключен." : "Нет частного IPv4-адреса. Подключи ПК к локальной сети.";
      }
      toggle.disabled = !data.addrs.length && !enabled;
    } catch (error) {
      if (section.isConnected) { status.textContent = "Ошибка Wi-Fi: " + error; toggle.disabled = false; }
    } finally { busy = false; refresh.disabled = address.disabled = false; }
  }
  address.onchange = () => { if (enabled) void load(true); };
  toggle.onclick = () => load(!enabled);
  refresh.onclick = () => load();
  bindCopy("phoneWifiCopy", "phoneWifiLink");
  await load();
}

async function renderPhone() {
  const box = $("phoneBody");
  if (!TAURI) {
    box.innerHTML = `<div class="glass card empty">Доступно только в установленном приложении.</div>`;
    return;
  }
  box.innerHTML = `
    <section id="phoneWifi" class="glass card phone-wifi">
      <div>
        <h3>Подключение по Wi-Fi</h3>
        <p class="muted">Подключи ПК и телефон к одной доверенной сети. Отсканируй QR и открой ZalupaMusic. Если камера не открывает приложение, скопируй ссылку в раздел синхронизации Android.</p>
        <select id="phoneWifiAddress" class="select" aria-label="Сетевой адрес ПК" hidden></select>
        <div class="phone-wifi-actions">
          <button id="phoneWifiToggle" class="btn primary" disabled>Включить Wi-Fi</button>
          <button id="phoneWifiRefresh" class="btn">Обновить адреса</button>
        </div>
        <div class="phone-wifi-actions">
          <input id="phoneWifiLink" class="input" aria-label="Wi-Fi-ссылка для телефона" readonly>
          <button id="phoneWifiCopy" class="btn" disabled>Копировать ссылку</button>
        </div>
        <p id="phoneWifiStatus" class="muted" role="status"></p>
      </div>
      <img id="phoneWifiQr" width="148" height="148" alt="QR-код подключения по Wi-Fi" hidden>
    </section>
    <section class="glass card phone-appearance">
      <h3>Синхронизация оформления</h3>
      <p class="muted">Пакет доступен 5 минут. Только доверенная сеть или USB.</p>
      <label class="zm-toggle-row"><span class="zm-toggle-text">Тема и цветовая гамма</span><span class="zm-toggle-control"><input type="checkbox" role="switch" id="shareTheme" checked><span class="zm-toggle-track" aria-hidden="true"></span></span></label>
      <label class="zm-toggle-row"><span class="zm-toggle-text">Кастомный шрифт</span><span class="zm-toggle-control"><input type="checkbox" role="switch" id="shareFont" checked><span class="zm-toggle-track" aria-hidden="true"></span></span></label>
      <label class="zm-toggle-row"><span class="zm-toggle-text">Моды</span><span class="zm-toggle-control"><input type="checkbox" role="switch" id="shareMods"><span class="zm-toggle-track" aria-hidden="true"></span></span></label>
      <label class="zm-toggle-row"><span class="zm-toggle-text">Настройки звука (EQ и кроссфейд)</span><span class="zm-toggle-control"><input type="checkbox" role="switch" id="shareAudio"><span class="zm-toggle-track" aria-hidden="true"></span></span></label>
      <button id="shareAppearance" class="btn primary">Подготовить оформление</button>
      <p id="shareAppearanceStatus" class="muted" role="status"></p>
    </section>
    <div class="glass card adb-card">
      <div class="adb-main">
        <div class="flow" id="flow"><div class="node"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg></div><div class="lane"><i></i><i></i><i></i><i></i><i></i></div><div class="node phone"><svg viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg></div></div>
        <div id="phoneState" class="phone-status">Ждём телефон…</div>
        <div id="phoneSyncProgress" class="phone-sync-progress" hidden><progress id="phoneSyncBar" max="1" value="0"></progress><p id="phoneSyncCount" class="muted" aria-live="polite"></p></div>
        <div id="adbState" class="adb-state">Ищу телефон…</div>
        <div id="adbDevs" class="adb-devs"></div>
        <p class="muted small" id="adbHint">Включи на телефоне «Отладку по USB» (Настройки → О телефоне → 7 раз «Номер сборки» → Для разработчиков) и подключи кабель. </p>
      </div>
    </div>`;
  $("shareAppearance").onclick=async()=>{
    const trigger=$("shareAppearance"), status=$("shareAppearanceStatus"); trigger.disabled=true; status.textContent="";
    try {
      const payload={version:1};
      if($("shareTheme").checked){ payload.theme=state.theme;payload.palette=localStorage.getItem("zm_palette")||"";payload.tint=localStorage.getItem("zm_tint")!=="0";payload.season=state.settings?.season||"off"; }
      if($("shareFont").checked){const font=await window.ZmCustomFontSync.exportRecord();if(font)payload.font=font;}
      if($("shareMods").checked){payload.mods=(window.ZmMods?.list()||[]).filter(m=>!m.builtin).map(({id,name,version,author,description,css,js})=>({id,name,version,author,description,css,js}));}
      if($("shareAudio").checked){const audio=window.ZmAudioLab.exportSettings(state.eq.gains,state.xfade);if(!audio)throw Error("Некорректные настройки звука.");payload.audio=audio;}
      if(Object.keys(payload).length===1)throw Error("Нет данных для передачи.");
      await TAURI.core.invoke("share_phone_appearance",{payload:JSON.stringify(payload)});
      status.textContent="Пакет готов. Нажмите «Получить с ПК» на телефоне.";
    } catch(e){status.textContent=String(e?.message||e);} finally{trigger.disabled=false;}
  };
  wifiPhoneConnected = false;
  void renderPhoneWifi();
  clearInterval(phonePoll);
  updatePhoneStatus();
  pollAdb();
  phonePoll = setInterval(updatePhoneStatus, 1500);
  clearInterval(adbPoll);
  adbPoll = setInterval(pollAdb, 2500);
}

// ---------- Производительность ----------
function applyPerf() {
  const lite = state.perf === "lite" || ((state.perf || "auto") === "auto" && state.autoLite === true);
  document.body.classList.toggle("lite", lite);
  window.ZmSeasons?.refresh();
}

function measureFps() {
  let frames = 0;
  const t0 = performance.now();
  const step = () => {
    frames++;
    if (performance.now() - t0 < 1500) return requestAnimationFrame(step);
    const fps = frames / ((performance.now() - t0) / 1000);
    state.autoLite = fps < 42;
    saveState();
    applyPerf();
  };
  requestAnimationFrame(step);
}

// ---------- Старт ----------
function initWindowBar() {
  const appWindow = TAURI?.window?.getCurrentWindow();
  if (!appWindow) return;
  const actions = {
    windowMinimize: () => appWindow.minimize(),
    windowMaximize: () => appWindow.toggleMaximize(),
    windowClose: () => appWindow.close(),
  };
  for (const [id, action] of Object.entries(actions)) {
    $(id).onclick = () => action().catch(error => console.error(error));
  }
  $("windowBar").hidden = false;
  document.body.classList.add("custom-window");
}

async function boot() {
  initWindowBar();
  await loadState();
  window.ZmGetListeningStats = () => window.ZmListeningSnapshot(state.tracks, state.stats);
  window.dispatchEvent(new Event("zm-listening-ready"));
  if (sessionStorage.getItem("zm-restored")) showView("settings");
  applyTheme();
  window.ZmSeasons?.init(state, saveState);
  applyPerf();
  engine.xfade = state.xfade;
  engine.setVolume(state.volume / 100);
  engine.setGains(state.eq.gains);
  $("vol").value = state.volume;

  document.querySelectorAll(".nav").forEach((n) => (n.onclick = () => { $("searchInput").value = ""; showView(n.dataset.view); }));
  document.querySelectorAll("[data-collection-open]").forEach(b=>b.onclick=()=>openCollectionSection(b.dataset.collectionOpen));

  initProfile();
  initDaily();
  window.ZmStudioDaily($("dailyHint"), $("dailyMount"));
  initPlaylists();
  initUpload();
  initMusicFolders();
  initSearch();
  $("btnEq").onclick = openEqualizer;
  initPlayerControls();
  player.shuffle = state.settings.shuffle === true;
  player.repeat = [1, 2].includes(state.settings.repeat) ? state.settings.repeat : 0;
  $("btnShuffle").classList.toggle("on", player.shuffle);
  $("btnRepeat").classList.toggle("on", player.repeat > 0);
  $("btnRepeat").dataset.mode = player.repeat === 2 ? "one" : player.repeat === 1 ? "all" : "off";

  // Обложки теперь сжимаются до миниатюр (меньше памяти и лагов) — пересканируем один раз
  if (state.coverV !== 2) {
    state.tracks.forEach((t) => (t.coverChecked = false));
    state.coverV = 2;
  }
  if (state.perf === undefined) state.perf = "auto";
  if (state.perf === "auto" && state.autoLite === undefined) setTimeout(measureFps, 2500);

  // Для уже добавленных треков один раз подтягиваем обложки из файлов
  const unchecked = state.tracks.filter((t) => !t.coverChecked || t.album === undefined);
  if (TAURI && unchecked.length) {
    readMetas(unchecked.map((t) => t.path)).then((metas) => {
      unchecked.forEach((t, i) => {
        t.coverChecked = true;
        if (metas[i] && metas[i].cover) t.cover = metas[i].cover;
        if (metas[i]) { t.album = metas[i].album || t.album || ""; t.year = metas[i].year || t.year || null; t.track = metas[i].track || t.track || null; }
      });
      saveState();
      renderCarousel();
      renderLibrary();
      window.ZmCoverTint.update(coverUrl(currentTrack()));
    });
  }

  // Команды из меню трея
  if (TAURI && TAURI.event) {
    TAURI.event.listen("prepare-exit", async () => {
      try {
        engine.stop();
        await flushState();
      } finally {
        await TAURI.core.invoke("confirm_exit");
      }
    });
    let lastAct = 0;
    TAURI.event.listen("tray-action", (e) => {
      const now = Date.now();
      if (now - lastAct < 300) return; // защита от двойного срабатывания
      lastAct = now;
      if (e.payload === "play") $("btnPlay").click();
      if (e.payload === "next") next();
      if (e.payload === "prev") prev();
      if (e.payload === "stop") engine.stop();
    });
  }

  renderMiniProfile();
  renderSourceBar();
  selectStartupTrack();
  renderCarousel();
  renderNowPlaying();
  renderLibrary();
  // Initial migration is asynchronous so thousands of files do not block the UI.
  if(TAURI&&state.tracks.length)void reconcileLocalFiles([], (done,total)=>{
    $("musicFoldersStatus").textContent=`Проверяем файлы и дубликаты… ${done} / ${total}`;
  }).then(info=>{
    if(info?.changed)refreshLocalLibraryAfterRepair(info);
    $("musicFoldersStatus").textContent=[info?.relinked?`Восстановлено путей · ${info.relinked}`:"",info?.merged?`Объединено записей · ${info.merged}`:"",info?.missing?`Файл не найден · ${info.missing}. Добавьте папку с музыкой.`:""].filter(Boolean).join("  ");
  }).catch(error=>{console.error("file identity refresh failed",error);$("musicFoldersStatus").textContent="Не удалось проверить файлы. Обновите папки вручную.";});
}

// ---------- Заставка ----------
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
  if (custom && window.ZmMods) ZmMods.splashDone().then(go);
  else if (!custom && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const delay = window.ZmStudioSplash?.minimumDelay() || 0;
    if (delay > 0) setTimeout(go, delay); else go();
  } else go();
}

ZmRecap.startWatcher(recapEnv());
window.addEventListener("zm-lang", () => { if (currentView === "artists") ZmArtists.refresh(); if (currentView === "collection") renderCollection(); });
window.addEventListener("zm-social-profile", renderMiniProfile);

boot().finally(hideSplash);


window.addEventListener("zm-artist-avatar",()=>saveState());
document.getElementById("npTags").addEventListener("contextmenu",e=>{const b=e.target.closest("[data-track-tag]"),t=currentTrack();if(!b||!t)return;e.preventDefault();const tag=b.dataset.trackTag;ZmStudioDialog("Тег: "+tag,({d,button})=>button("Удалить тег",()=>{t.tags=(t.tags||[]).filter(x=>x!==tag);t.auto=(t.auto||[]).filter(x=>x!==tag);t.excludedTags=[...new Set([...(t.excludedTags||[]),tag])];saveState();renderNowPlaying();d.close();}));});
window.ZmCheckinTracks=()=>state.tracks;


window.ZmRepairInstrumental=async()=>{if(libAutoBusy)return;const [title,text,ok,result]=ZmVocalCore.resetLabels(window.ZmI18n?.lang);if(!await ZmDialogs.ask("message",{title,text,kind:"warning",ok}))return;let n=0;for(const t of state.tracks){const next=ZmVocalCore.resetLanguageTags(t);if(next.tags.length===(t.tags||[]).length&&next.auto.length===(t.auto||[]).length)continue;Object.assign(t,next);n++;}saveState();renderNowPlaying();if(currentView==="library")renderLibrary();$("zmAiStatus").textContent=result+n;};
