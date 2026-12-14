/* Артисты и альбомы. Общий модуль для ПК и телефона.
   env: { root, tracks(), coverUrl(t), plays(id), play(ids, startIndex), esc(s) } */
(function () {
  "use strict";
  const NOALBUM = "Синглы и прочее";
  let env = null, view = {mode: "grid", artist: null, album: null}, sort = "name", query = "";
  const colorCache = new Map();
  let cachedMap=null,cachedSignature=null,cachedTracks=null;
  const perf=()=>window.ZmListPerf;
  function clearRoot(root){perf().clear(root);}
  function cachedColor(k,c){if(colorCache.size>=512&&!colorCache.has(k))colorCache.delete(colorCache.keys().next().value);colorCache.set(k,c);}


  const hue = (str) => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360; return h; };
  const fallbackColor = (name) => "hsl(" + hue(name) + " 78% 58%)";
  const artistNames = (value) => {
    const names=String(value||"").split(/\s+(?:feat\.?|ft\.?|featuring|x)\s+|\s*[,;]\s*/i).map(n=>n.trim()).filter(Boolean);
    return [...new Map(names.map(n=>[n.toLowerCase(),n])).values()];
  };
  const mainArtist = a => artistNames(a)[0] || "Неизвестный артист";
  const links = (value,esc) => artistNames(value).map((name,i,names)=>`<span class="artist-link-unit"><button type="button" class="alink artist-link" data-i18n-ignore data-artist="${esc(name)}">${esc(name)}</button>${i<names.length-1?",":""}</span>`).join(" ");
  const pw = (n, a, b, c) => (window.ZmI18n ? window.ZmI18n.plural(n, a, b, c) : (n % 100 > 10 && n % 100 < 20 ? c : n % 10 === 1 ? a : n % 10 > 1 && n % 10 < 5 ? b : c));
  const plural = (n, a, b, c) => n + " " + pw(n, a, b, c);

  // Device-local preferences. Store track IDs for album choices, not temporary asset URLs.
  const avatarKey = name => "zm_artist_avatar:" + String(name).trim().toLowerCase();
  let remoteAvatars={};
  function avatarChoice(name) { try { const raw=localStorage.getItem(avatarKey(name));return raw===null?(remoteAvatars[avatarKey(name)]||null):JSON.parse(raw); } catch { return null; } }
  function exportAvatars(){const out={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith("zm_artist_avatar:")){try{out[k]=JSON.parse(localStorage.getItem(k));}catch{}}}return out;}
  function importAvatars(values){remoteAvatars=Object.fromEntries(Object.entries(values||{}).filter(([k,v])=>k.startsWith("zm_artist_avatar:")&&v&&(v.kind==="album"&&typeof v.id==="string"||v.kind==="image"&&typeof v.data==="string"&&v.data.length<1500000&&/^data:image\/(?:jpeg|png|webp);base64,/.test(v.data))));cachedMap=null;}

  function preferredAvatar(name, tracks, coverFor) {
    const choice = avatarChoice(name);
    if (choice?.kind === "image" && /^data:image\/(?:jpeg|png|webp);base64,/.test(choice.data)) return choice.data;
    if (choice?.kind === "album") {
      const track = tracks.find(t => String(t.id) === choice.id);
      if (track) return coverFor(track) || null;
    }
    return null;
  }
  function saveAvatar(name, choice) {
    if (choice) localStorage.setItem(avatarKey(name), JSON.stringify(choice));
    else localStorage.setItem(avatarKey(name), "null");
    cachedMap = null;
    window.dispatchEvent(new CustomEvent("zm-artist-avatar", {detail: {name}}));
  }
  async function avatarImage(file) {
    if (!file || !/^image\/(jpeg|png|webp|gif|bmp|avif)$/.test(file.type) || file.size > 15*1024*1024) throw Error("Выбери изображение до 15 МБ");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const size = Math.min(img.naturalWidth, img.naturalHeight);
      if (!size) throw Error("Не удалось прочитать изображение");
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = Math.min(384, size);
      canvas.getContext("2d").drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,canvas.width,canvas.height);
      return canvas.toDataURL("image/webp",.82);
    } finally { URL.revokeObjectURL(url); }
  }
  function openAvatarPicker(a) {
    window.ZmStudioDialog("Аватар артиста", ({d,body,button}) => {
      d.classList.add("ar-avatar-dialog");
      const note = document.createElement("p"); note.className="muted"; note.textContent="Выбери обложку альбома или загрузи свою картинку. Сохраняется на этом устройстве."; body.append(note);
      const status = document.createElement("p"); status.setAttribute("role","status"); status.className="ar-avatar-status";
      const commit = choice => { try { saveAvatar(a.name,choice); d.close(); render(); } catch { status.textContent="Не удалось сохранить аватар. Возможно, хранилище заполнено."; } };
      const input=document.createElement("input");input.type="file";input.accept="image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif";input.hidden=true;body.append(input);
      const upload=button("Загрузить свою картинку",()=>input.click());
      input.onchange=async()=>{if(!input.files.length)return;upload.disabled=true;status.textContent="Обработка изображения…";try{const data=await avatarImage(input.files[0]);if(d.open)commit({kind:"image",data});}catch(e){status.textContent=["Выбери изображение до 15 МБ","Не удалось прочитать изображение"].includes(e.message)?e.message:"Не удалось открыть изображение";}finally{upload.disabled=false;input.value="";}};
      button("Вернуть автоматическую аватарку",()=>commit(null));body.append(status);
      const grid=document.createElement("div");grid.className="ar-avatar-choices";body.append(grid);
      const current=avatarChoice(a.name);
      const seen=new Set();
      for(const al of a.list){
        const candidates=al.single?al.tracks:[al.tracks.find(t=>cover(t))].filter(Boolean);
        for(const t of candidates){const url=cover(t);if(!url||seen.has(url))continue;seen.add(url);
          const b=document.createElement("button");b.type="button";b.className="ar-avatar-choice";b.setAttribute("aria-pressed",String(current?.kind==="album"&&current.id===String(t.id)));
          const img=document.createElement("img");img.src=url;img.alt="";img.loading="lazy";const label=document.createElement("span");label.textContent=al.single?t.title:al.name;label.setAttribute("data-i18n-ignore", "");b.append(img,label);b.onclick=()=>commit({kind:"album",id:String(t.id)});grid.append(b);
        }
      }
      if(!grid.children.length){const empty=document.createElement("p");empty.textContent="Нет доступных обложек альбомов.";grid.append(empty);}
    });
  }

  function build() {
    const tracks=env.tracks();
    // Metadata can be edited in place; include it in the key, not only array length.
    const signature=JSON.stringify([env.coverRevision?.(),tracks.map(t=>[t.id,t.title,t.artist,t.album,t.track,t.year,t.cover])]);
    if(cachedMap && cachedSignature===signature && cachedTracks.length===tracks.length && cachedTracks.every((t,i)=>t===tracks[i])){
      for(const a of cachedMap.values())a.plays=a.tracks.reduce((n,t)=>n+env.plays(t.id),0);
      return cachedMap;
    }
    const map = new Map();
    for (const t of new Map(tracks.map(t => [t.id, t])).values()) {
      const names=artistNames(t.artist);
      for (const name of (names.length?names:[mainArtist(t.artist)])) {
      const key = name.toLowerCase();
      let a = map.get(key);
      if (!a) { a = {key, name, tracks: [], albums: new Map(), plays: 0}; map.set(key, a); }
      a.tracks.push(t);
      a.plays += env.plays(t.id);
      const an = (t.album || "").trim() || NOALBUM;
      let al = a.albums.get(an);
      if (!al) { al = {name: an, single: an === NOALBUM, tracks: [], year: 0}; a.albums.set(an, al); }
      al.tracks.push(t);
      if (t.year && (!al.year || t.year < al.year)) al.year = t.year;
      }
    }
    for (const a of map.values()) {
      for (const al of a.albums.values()) al.tracks.sort((x, y) => (x.track || 999) - (y.track || 999) || x.title.localeCompare(y.title));
      a.list = [...a.albums.values()].sort((x, y) => (x.single - y.single) || (y.year || 0) - (x.year || 0) || x.name.localeCompare(y.name));
      const covers=new Set();
      for(const t of a.tracks){const c=cover(t);if(c)covers.add(c);if(covers.size===3)break;}
      a.covers=[...covers];
      const selected=safeUrl(preferredAvatar(a.name,a.tracks,env.coverUrl));
      if(selected)a.covers=[selected,...a.covers.filter(c=>c!==selected)].slice(0,3);
      a.sortedTracks=a.tracks.slice().sort((x,y)=>x.title.localeCompare(y.title));
    }
    cachedMap=map;cachedSignature=signature;cachedTracks=tracks.slice();
    return map;
  }

  // Доминирующий цвет обложки; если холст «грязный» (asset-протокол) — цвет из имени
  function colorOf(url, name, cb) {
    const k = url || name;
    if (colorCache.has(k)) return cb(colorCache.get(k));
    const fb = fallbackColor(name);
    if (!url) { cachedColor(k, fb); return cb(fb); }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      let c = fb;
      try {
        const cv = document.createElement("canvas"); cv.width = cv.height = 8;
        const g = cv.getContext("2d"); g.drawImage(img, 0, 0, 8, 8);
        const d = g.getImageData(0, 0, 8, 8).data; let best = null, bs = -1, r = 0, gr = 0, b = 0;
        for (let i = 0; i < d.length; i += 4) {
          const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]), sat = (mx - mn) * (mx > 60 ? 1 : .3);
          if (sat > bs) { bs = sat; best = [d[i], d[i + 1], d[i + 2]]; }
          r += d[i]; gr += d[i + 1]; b += d[i + 2];
        }
        if (best) c = "rgb(" + best.join(",") + ")";
      } catch (e) {}
      cachedColor(k, c); cb(c);
    };
    img.onerror = () => { cachedColor(k, fb); cb(fb); };
    img.src = url;
  }

  const shuffleIds = (ids) => { const a = ids.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const playAll = (tracks, shuffle, from) => { let ids = tracks.map((t) => t.id); if (shuffle) { ids = shuffleIds(ids); from = 0; } env.play(ids, from || 0); };
  const safeUrl = (u) => (u ? String(u).replace(/'/g, "%27").replace(/"/g, "%22") : u);
  const cover = (t) => safeUrl(env.coverUrl(t));
  const albumCover = (al) => { for (const t of al.tracks) { const c = cover(t); if (c) return c; } return null; };

  function el(html, cls) { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = html; return d; }

  function tilt(node) {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame=null,point=null;
    node.addEventListener("pointermove", e=>{
      if(e.pointerType==="touch")return;
      point=[e.clientX,e.clientY];
      if(frame!==null)return;
      frame=requestAnimationFrame(()=>{
        frame=null;if(!point||!node.isConnected)return;
        const r=node.getBoundingClientRect();
        if(!r.width||!r.height)return;
        const x=(point[0]-r.left)/r.width-.5,y=(point[1]-r.top)/r.height-.5;
        node.style.setProperty("--rx",(-y*6).toFixed(2)+"deg");
        node.style.setProperty("--ry",(x*7).toFixed(2)+"deg");
        node.style.setProperty("--gx",((x+.5)*100).toFixed(0)+"%");
        node.style.setProperty("--gy",((y+.5)*100).toFixed(0)+"%");
      });
    });
    node.addEventListener("pointerleave",()=>{
      point=null;if(frame!==null){cancelAnimationFrame(frame);frame=null;}
      node.style.setProperty("--rx","0deg");node.style.setProperty("--ry","0deg");
    });
  }

  function artText(name) { const w = name.trim().split(/\s+/); return (w[0][0] + (w[1] ? w[1][0] : "")).toUpperCase(); }

  function renderGrid(map, preserveHead=false) {
    const root = env.root, e = env.esc;
    let arr = [...map.values()].filter((a) => !query || a.name.toLowerCase().includes(query));
    arr.sort(sort === "plays" ? (x, y) => y.plays - x.plays || x.name.localeCompare(y.name)
      : sort === "tracks" ? (x, y) => y.tracks.length - x.tracks.length || x.name.localeCompare(y.name)
      : (x, y) => x.name.localeCompare(y.name));
    if(preserveHead)lastRendered=null;
    let head=preserveHead?root.querySelector(".ar-controls"):null;
    if(!head){
    clearRoot(root);
    head = el(`<div class="ar-title"><h2>Артисты</h2><span class="ar-count">${plural(map.size, "артист", "артиста", "артистов")}</span></div>
      <div class="ar-tools"><input class="input ar-search" placeholder="Найти артиста…" value="${e(query)}">
      <div class="ar-sort">${[["name", "А–Я"], ["tracks", "По трекам"], ["plays", "По прослушиваниям"]].map(([k, l]) => `<button class="${sort === k ? "on" : ""}" data-s="${k}">${l}</button>`).join("")}</div></div>`, "ar-controls");
    root.appendChild(head);
    const input=head.querySelector(".ar-search");
    const delayed=perf().debounce(()=>{if(head.isConnected && view.mode==="grid")renderGrid(build(),true);});
    input.oninput=()=>{query=input.value.trim().toLowerCase();delayed();};
    head.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{sort=b.dataset.s;delayed.cancel();renderGrid(build(),true);});
    }else{
      for(const child of [...root.children])if(child!==head){perf().clear(child);child.remove();}
    }
    head.querySelectorAll("[data-s]").forEach(b=>b.classList.toggle("on",b.dataset.s===sort));
    if (!arr.length) { root.appendChild(el(map.size ? "Никого не нашли" : "Добавьте треки с тегами — здесь появятся артисты", "ar-empty")); return; }
    const grid = el("", "ar-grid");
    root.appendChild(grid);
    perf().fill(grid,arr,(a,i)=>{
      const card = document.createElement("button");
      card.className = "ar-card";
      card.style.setProperty("--i", Math.min(i, 24));
      const stack = a.covers.length
        ? a.covers.map((c, k) => `<span class="ar-pic p${k}"></span>`).reverse().join("")
        : `<span class="ar-pic p0 ar-letter" style="--h:${hue(a.name)}">${e(artText(a.name))}</span>`;
      card.innerHTML = `<span class="ar-glow"></span><span class="ar-stack">${stack}</span><span class="ar-glare"></span>
        <span class="ar-name" data-i18n-ignore>${e(a.name)}</span><span class="ar-meta">${plural(a.list.filter((x) => !x.single).length || 0, "альбом", "альбома", "альбомов")} · ${plural(a.tracks.length, "трек", "трека", "треков")}</span>`;
      card.style.setProperty("--c",colorCache.get(a.covers[0]||a.name)||fallbackColor(a.name));
      a.covers.forEach((url,k)=>{
        const pic=card.querySelector(".p"+k);
        const img=perf().image(pic,url);
        if(k===0&&img&&!colorCache.has(url)){
          // Sample only the image that actually loaded, never launch a second request.
          img.addEventListener("load",()=>{
            let c=fallbackColor(a.name);
            try{const cv=document.createElement("canvas");cv.width=cv.height=8;
              const g=cv.getContext("2d");g.drawImage(img,0,0,8,8);
              const d=g.getImageData(0,0,8,8).data;let best=-1;
              for(let i=0;i<d.length;i+=4){const hi=Math.max(d[i],d[i+1],d[i+2]),lo=Math.min(d[i],d[i+1],d[i+2]);const score=(hi-lo)*(hi>60?1:.3);
                if(score>best){best=score;c=`rgb(${d[i]},${d[i+1]},${d[i+2]})`;}}
            }catch{}
            cachedColor(url,c);if(card.isConnected)card.style.setProperty("--c",c);
          },{once:true});
        }
      });
      tilt(card);
      card.onclick = () => { view = {mode: "artist", artist: a.key, album: null}; render(); };
      return card;
    },{size:24});
  }

  // Read only audio metadata, not the whole decoded track. One probe at a time;
  // the currently playing audio element is never touched.
  const durationCache = new Map(), durationRows = new Map();
  let durationQueue = [], durationActive = null, durationObserver = null;
  const formatDuration = value => {
    if (!Number.isFinite(value) || value <= 0) return "—";
    const sec = Math.floor(value);
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  };
  function clearDurationJobs() {
    durationObserver?.disconnect(); durationRows.clear(); durationQueue = [];
    durationActive?.cancel();
  }
  function pumpDurations() {
    if (durationActive) return;
    while (durationQueue.length) {
      const job = durationQueue.shift();
      if (!job.node.isConnected || !job.node.getClientRects().length) continue;
      if (durationCache.has(job.key)) { job.node.textContent = formatDuration(durationCache.get(job.key)); continue; }
      const audio = new Audio(); audio.preload = "metadata";
      let timer;
      const finish = (value, cancel = false) => {
        if (durationActive?.audio !== audio) return;
        clearTimeout(timer); audio.onloadedmetadata = audio.onerror = null;
        audio.removeAttribute("src"); audio.load(); durationActive = null;
        if (Number.isFinite(value) && value > 0) {
          if (durationCache.size >= 2048) durationCache.delete(durationCache.keys().next().value);
          durationCache.set(job.key, value);
          if (job.node.isConnected) job.node.textContent = formatDuration(value);
        }
        if (!cancel) pumpDurations();
      };
      durationActive = {audio, cancel: () => finish(null, true)};
      audio.onloadedmetadata = () => finish(audio.duration);
      audio.onerror = () => finish(null);
      timer = setTimeout(() => finish(null), 8000);
      audio.src = job.url;
      return;
    }
  }
  function trackDuration(node, t) {
    const known = Number(t.duration);
    node.textContent = formatDuration(known);
    if (Number.isFinite(known) && known > 0) return;
    const url = env.audioUrl?.(t);
    if (!url) return;
    const key = JSON.stringify([t.id, url]);
    if (durationCache.has(key)) { node.textContent = formatDuration(durationCache.get(key)); return; }
    const job = {node, url, key};
    if (typeof IntersectionObserver !== "function") {
      // Let the row be inserted before starting a metadata probe.
      setTimeout(() => { if (node.isConnected) { durationQueue.push(job); pumpDurations(); } }, 0);
      return;
    }
    if (!durationObserver) durationObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        const pending = durationRows.get(entry.target);
        durationObserver.unobserve(entry.target); durationRows.delete(entry.target);
        if (pending) durationQueue.push(pending);
      }
      pumpDurations();
    }, {rootMargin:"80px"});
    durationRows.set(node, job); durationObserver.observe(node);
  }

  function fillTracks(box,tracks,withNum){
    const ids=tracks.map(t=>t.id),e=env.esc;
    perf().fill(box,tracks,(t,i)=>{
      const b=document.createElement("div");b.className="ar-trk"+(withNum?" ar-trk-album":"");
      const plays=env.plays(t.id);
      b.innerHTML=`<span class="ar-track-cover" aria-hidden="true">♪</span><span class="ar-track-text"><button type="button" class="tt ar-track-play" data-i18n-ignore>${e(t.title)}</button><small data-i18n-ignore>${links(t.artist,e)}</small></span><span class="pl">${plays?plays+" ▶":""}</span>${withNum?'<span class="ar-duration" aria-label="Длительность">—</span>':""}`;
      const art=env.coverUrl(t);if(art)perf().image(b.querySelector('.ar-track-cover'),art);
      if(withNum)trackDuration(b.querySelector('.ar-duration'),t);
      // Independent keyboard-accessible play and artist controls. Row click is play only outside artist links.
      b.onclick=event=>{if(!event.target.closest('.artist-link'))env.play(ids,i);};return b;
    });
  }

  function renderArtist(map) {
    const a = map.get(view.artist), root = env.root, e = env.esc;
    if (!a) { view = {mode: "grid"}; return render(); }
    clearRoot(root);
    const bg = a.covers[0];
    const albums = a.list.filter((x) => !x.single);
    const hero = el(`<div class="ar-hero-bg" ${bg ? `style="background-image:url('${bg}')"` : ""}></div><div class="ar-hero-fade"></div>
      <button class="ar-back">← Все артисты</button>
      <div class="ar-hero-body"><button type="button" class="ar-avatar" aria-label="Изменить аватар артиста">${bg ? `<span style="background-image:url('${bg}')"></span>` : `<span class="ar-letter" style="--h:${hue(a.name)}">${e(artText(a.name))}</span>`}<span class="ar-avatar-edit" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15 5l4 4M4 20l5-1L20 8l-4-4L5 15z"/></svg></span></button>
      <div><div class="ar-kicker">Артист</div><h1 class="ar-h1">${e(a.name)}</h1>
      <div class="ar-stats"><b>${a.tracks.length}</b> ${pw(a.tracks.length, "трек", "трека", "треков")}<i></i><b>${albums.length}</b> ${pw(albums.length, "альбом", "альбома", "альбомов")}${a.plays ? `<i></i><b>${a.plays}</b> ${pw(a.plays, "прослушивание", "прослушивания", "прослушиваний")}` : ""}</div>
      <div class="ar-actions"><button class="ar-play">▶ Слушать</button><button class="ar-shuf">⤮ Вперемешку</button></div></div></div>`, "ar-hero");
    root.appendChild(hero);
    colorOf(bg, a.name, (c) => hero.style.setProperty("--c", c));
    hero.querySelector(".ar-avatar").onclick = () => openAvatarPicker(a);
    hero.querySelector(".ar-back").onclick = () => { view = {mode: "grid"}; render(); };
    hero.querySelector(".ar-play").onclick = () => playAll(a.tracks, false);
    hero.querySelector(".ar-shuf").onclick = () => playAll(a.tracks, true);

    const top = [...a.tracks].sort((x, y) => env.plays(y.id) - env.plays(x.id)).filter((t) => env.plays(t.id) > 0).slice(0, 5);
    if (top.length) {
      const s=el(`<h3>Популярное</h3><div class="ar-list"></div>`,"ar-sec");
      root.appendChild(s);fillTracks(s.querySelector(".ar-list"),top,false);
    }
    if (a.list.length) {
      const s = el(`<h3>Альбомы и релизы</h3><div class="ar-shelf"></div>`, "ar-sec");
      const shelf = s.querySelector(".ar-shelf");
      root.appendChild(s);
      perf().fill(shelf,a.list,al=>{
        const c = albumCover(al), b = document.createElement("button");
        b.className = "ar-album";
        b.innerHTML = `<span class="ar-disc"><span class="ar-vinyl"></span><span class="ar-sleeve" style="--h:${hue(al.name+a.name)}">♪</span></span>
          <span class="ar-an" data-i18n-ignore>${e(al.name)}</span><span class="ar-am">${al.year ? al.year + " · " : ""}${plural(al.tracks.length, "трек", "трека", "треков")}</span>`;
        b.onclick = () => { view = {mode: "album", artist: a.key, album: al.name}; render(); };
        if(c)perf().image(b.querySelector(".ar-sleeve"),c);
        return b;
      },{size:16});
    }
    const all = a.sortedTracks;
    const s=el(`<h3>Все треки</h3><div class="ar-list"></div>`,"ar-sec");
    root.appendChild(s);fillTracks(s.querySelector(".ar-list"),all,false);
  }

  function renderAlbum(map) {
    const a = map.get(view.artist), al = a && a.albums.get(view.album), root = env.root, e = env.esc;
    if (!al) { view = {mode: "artist", artist: view.artist}; return render(); }
    clearRoot(root);
    const c = albumCover(al);
    const box = el(`<button class="ar-back ar-al-back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg><span>К артисту</span></button>
      <div class="ar-al-head"><div class="ar-al-cover"><span class="ar-vinyl big"></span><span class="ar-sleeve big" ${c ? `style="background-image:url('${c}')"` : `style="--h:${hue(al.name + a.name)}"`}>${c ? "" : "♪"}</span></div>
      <div><div class="ar-kicker">${al.single ? "Подборка" : "Альбом"}</div><h1 class="ar-h1">${e(al.name)}</h1>
      <div class="ar-stats"><button type="button" class="ar-al-artist" data-i18n-ignore>${e(a.name)}</button><i></i>${al.year ? al.year + "<i></i>" : ""}${plural(al.tracks.length, "трек", "трека", "треков")}</div>
      <div class="ar-actions"><button class="ar-play">▶ Слушать</button><button class="ar-shuf">⤮ Вперемешку</button></div></div></div>
      <div class="ar-list ar-al-list"></div>`, "ar-albumpage");
    box.style.setProperty("--c", "#777985");
    if(c){
      const glow=document.createElement("div");glow.className="ar-album-art-glow";glow.setAttribute("aria-hidden","true");
      glow.style.backgroundImage=`url("${c}")`;box.prepend(glow);
      const img=new Image();img.crossOrigin="anonymous";
      img.onload=()=>{try{const cv=document.createElement("canvas");cv.width=cv.height=32;const ctx=cv.getContext("2d");ctx.drawImage(img,0,0,32,32);const palette=window.ZmCoverTint?.extract?.(ctx.getImageData(0,0,32,32).data);if(palette&&box.isConnected){box.style.setProperty("--c",`rgb(${palette.primary.join(",")})`);box.style.setProperty("--album-secondary",`rgb(${palette.secondary.join(",")})`);}}catch{/* The cover image itself supplies the glow even without canvas access. */}};
      img.src=c;
    }
    root.appendChild(box);
    box.querySelector(".ar-back").onclick = () => { view = {mode: "artist", artist: a.key}; render(); };
    box.querySelector(".ar-al-artist").onclick = box.querySelector(".ar-back").onclick;
    box.querySelector(".ar-play").onclick = () => playAll(al.tracks, false);
    box.querySelector(".ar-shuf").onclick = () => playAll(al.tracks, true);
    fillTracks(box.querySelector(".ar-al-list"),al.tracks,true);
  }

  let lastRendered=null;
  function render(reuse=false) {
    if (!env || !env.root) return;
    const map=build();
    const key=JSON.stringify([view,sort,query,window.ZmI18n?.lang,[...map.values()].map(a=>a.plays)]);
    if(reuse&&lastRendered?.map===map&&lastRendered.key===key&&lastRendered.root===env.root&&env.root.firstChild)return;
    clearDurationJobs();
    lastRendered={map,key,root:env.root};
    (view.mode === "artist" ? renderArtist : view.mode === "album" ? renderAlbum : renderGrid)(map);
    try { env.root.scrollIntoView({block: "start"}); } catch (e) {}
  }

  // Переход на карточку артиста по имени (из строки трека, плеера и т.д.)
  window.ZmArtists = {
    links, artistNames, preferredAvatar, exportAvatars, importAvatars,
    preview(e, limit=6) {
      env=e; const map=build();
      const items=[...map.values()].sort((a,b)=>b.plays-a.plays||b.tracks.length-a.tracks.length||a.name.localeCompare(b.name)).slice(0,limit).map(a=>({name:a.name,cover:a.covers[0],tracks:a.tracks.length,plays:a.plays}));
      return {total:map.size,items};
    },
    go(name, e) {
      if (e) env = e;
      if (!env) return false;
      view = {mode: "artist", artist: String(name).trim().toLowerCase(), album: null};
      return true;
    },
    goAlbum(name, album, e) { if(e)env=e; if(!env || !album)return false; album=String(album).trim(); const key=String(name).trim().toLowerCase(); const a=build().get(key); if(!a?.albums.has(album))return false; view={mode:"album",artist:key,album}; return true; },
    goTrackAlbum(t, e) {
      if(!t)return false;
      return this.goAlbum(mainArtist(t.artist), String(t.album||"").trim()||NOALBUM, e);
    },
    open(e) { env = e; env.root.classList.add("zm-artists"); render(true); },
    refresh() { if (env) render(); },
    suspend() { clearDurationJobs(); lastRendered=null; },
    reset() { view = {mode: "grid"}; },
  };
})();
