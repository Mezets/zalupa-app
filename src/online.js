/* Online provider: public YouTube Data API + isolated, visible native embed.
   No remote scripts run in the privileged application window. */
(function(root){
  'use strict';
  const catalogueApi=typeof module==='object'&&module.exports?require('./music-catalogue.js'):root.ZmMusicCatalogue;
  if(!catalogueApi)throw Error('Music catalogue module not loaded');
  const {validId,catalogueRows,isRelease,musicSearchURL,durationLabel,parseProfile,hasSourceTag,RESULT_LIMIT,mergePage}=catalogueApi;
  const expired=e=>/(?:^|\b)YouTube API:\s*401\b/.test(String(e?.message||e));
  const apiDisabled=e=>/YouTube API:\s*403\b.*(?:API не включён|accessNotConfigured|SERVICE_DISABLED)/i.test(String(e?.message||e));
  function embedURL(ids,origin='',showControls=true){
    const q=[...new Set(ids.filter(validId))].slice(0,20);
    if(!q.length)throw Error('Empty queue');
    const u=new URL('https://www.youtube.com/embed/'+q[0]);
    u.searchParams.set('autoplay','0');u.searchParams.set('controls',showControls?'1':'0');u.searchParams.set('playsinline','1');u.searchParams.set('rel','0');
    if(/^https?:\/\/[^/]+$/.test(origin)){u.searchParams.set('enablejsapi','1');u.searchParams.set('origin',origin);}
    if(q.length>1)u.searchParams.set('playlist',q.slice(1).join(','));
    return u.href;
  }
  function nextIndex(queue,index,delta,shuffle=false,random=Math.random){if(!queue.length||index<0||index>=queue.length)return -1;if(shuffle&&queue.length>1){const n=Math.min(queue.length-2,Math.max(0,Math.floor(random()*(queue.length-1))));return n>=index?n+1:n;}const n=index+delta;return n>=0&&n<queue.length?n:-1;}
  const bounded=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(min,n)):null;
  function localQueueEntry(t){if(!t||typeof t.id!=='string'||!t.id||t.provider==='stream')return null;return {id:'local:'+t.id,localId:t.id,provider:'local',title:String(t.title||'Трек'),channel:String(t.artist||'Локальная музыка'),duration:t.duration};}
  function queueCandidates(rows,index,delta,{shuffle=false,repeat=0,automatic=false,random=Math.random}={}){
    if(index<0||index>=rows.length||![1,-1].includes(delta))return [];
    if(automatic&&repeat===2)return [index];
    const rest=[];for(let i=index+delta;i>=0&&i<rows.length;i+=delta)rest.push(i);
    if(repeat===1){for(let i=delta>0?0:rows.length-1;i!==index;i+=delta)rest.push(i);if(rows.length===1)rest.push(index);}
    if(shuffle&&delta>0){const choices=rows.map((_,i)=>i).filter(i=>i!==index);for(let i=choices.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(random()*(i+1))));[choices[i],choices[j]]=[choices[j],choices[i]];}return choices.length?choices:repeat===1?[index]:[];}
    return rest;
  }
  if(typeof module==='object'&&module.exports){module.exports={...catalogueApi,nextIndex,bounded,apiDisabled,embedURL,expired,localQueueEntry,queueCandidates};return;}
  let navigationSerial=0;
  let pauseLocal=()=>{}, navigateTo=null, restoreLocalLayout=()=>{}, localArtwork=()=>null, localLikes=null, frame=null, generation=0, pending=null, disposeControls=()=>{}, syncPlacement=()=>{};
  const byId=id=>document.getElementById(id);
  const playerView=()=>byId('view-player')||byId('v-player');
  const isPlaying=()=>!!frame;
  const stop=(keepWave=false)=>{if(!keepWave)root.ZmOnline?.cancelWave?.();disposeControls();disposeControls=()=>{};frame?.remove();frame=null;root.ZmAudioProviders?.stopVideo();const host=byId('onlineVideo');if(host){host.hidden=true;host.replaceChildren();}const slot=byId('onlineVideoSlot');if(slot){slot.hidden=true;slot.replaceChildren();}document.body.classList.remove('zm-youtube-docked','zm-youtube-corner');syncPlacement=()=>{};const pv=playerView();if(pv?.classList.contains('zm-youtube-playing')){pv.classList.remove('zm-youtube-playing');pv.style.removeProperty('--online-reel-space');document.body.classList.remove('zm-youtube-playing');requestAnimationFrame(()=>{if(!isPlaying())restoreLocalLayout();});}};
  function leave(keepPlayback=false){root.ZmOnline?.cancelQueued?.();if(!keepPlayback)stop();generation++;if(pending){pending.abort();const status=byId('onlineStatus');if(status)status.textContent='Поиск остановлен.';}pending=null;const b=byId('onlineSearchButton');if(b)b.disabled=false;const m=byId('onlineMore');if(m)m.disabled=false;root.ZmOnline?.syncButtons?.();}
  root.ZmOnline={hasSourceTag,configure(fn,nav,layout,artwork,likes){pauseLocal=fn;navigateTo=nav||null;restoreLocalLayout=layout||(()=>{});localArtwork=artwork||(()=>null);localLikes=likes||null;},isPlaying,stop,leave,onView(next,previous){if(previous==='online'&&next!=='online')leave(true);if(next!==previous)navigationSerial++;if(next==='online')root.ZmOnline.enter?.();if(isPlaying()){syncPlacement(next);requestAnimationFrame(()=>syncPlacement());}}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',()=>leave(false));window.addEventListener('blur',()=>{if(document.hidden)stop();});
  document.addEventListener('DOMContentLoaded',()=>{
    const view=byId('view-online')||byId('v-online');if(!view)return;
    const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
    // Inline, fixed SVG paths: no external assets, no HTML from track metadata.
    const iconPaths={play:'M8 5l12 7-12 7z',queue:'M3 6h13M3 11h13M3 16h8M18 13v8M14 17h8',heart:'M20.8 8.6c0 4.1-8.8 9.5-8.8 9.5S3.2 12.7 3.2 8.6a4.5 4.5 0 0 1 8.8-1 4.5 4.5 0 0 1 8.8 1z',video:'M4 5h16v14H4zM10 9l5 3-5 3z',note:'M9 18V5l11-2v13M9 18c0 2-6 3-6 0s6-4 6 0M20 16c0 2-6 3-6 0s6-4 6 0',disc:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',artist:'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21v-2a8 8 0 0 1 16 0v2',external:'M13 4h7v7M20 4l-9 9M10 4H4v16h16v-6',filter:'M4 7h16M7 12h10M10 17h4',device:'M3 4h18v13H3zM8 21h8M12 17v4'};
    function addIcon(button,key,iconOnly=false){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');path.setAttribute('d',iconPaths[key]);svg.append(path);if(iconOnly){const label=button.textContent;button.setAttribute('aria-label',label);button.title=label;button.replaceChildren(svg);button.classList.add('online-icon-button');}else button.prepend(svg);button.classList.add('online-has-icon');return button;}
    function durationCell(t){const time=el('span',durationLabel(t.duration)||'','online-duration');return time;}
    addIcon(view.querySelector('.zm-source-local'),'device');
    let results=[],queue=[],nextToken='',lastQuery='',overviewMode=true,overviewArtist=null,overviewSerial=0;
    const catalogue=catalogueApi.createYouTubeDataProvider(args=>readData(args));
    const discovery=catalogueApi.createDiscoveryProvider(async(args,current)=>{
      try{return await readData(args);}catch(e){if(!/Слишком частые запросы каталога/.test(String(e?.message||e)))throw e;}
      // Retry the rate-limit rejection once, without issuing a stale request.
      await new Promise(resolve=>setTimeout(resolve,3250));
      return current()?readData(args):null;
    });
    let discoveryMode='videos',discoveryResults=[],discoveryQuery='',discoverySerial=0,discoveryBusy=false,discoveryPage=null,discoveryStack=[];
    const status=byId('onlineStatus'),host=byId('onlineVideo'),list=byId('onlineResults'),ql=byId('onlineQueue'),more=byId('onlineMore');
    // Move the empty host only once, before creating any iframe. Reparenting a live iframe reloads it.
    const slot=el('div','','online-video-slot');slot.id='onlineVideoSlot';slot.hidden=true;host.before(slot);document.body.append(host);
    const tell=s=>{status.textContent=s;status.classList.toggle('online-error',/YouTube API:|не удалось/i.test(s));};
    let mixedLocal=false, launchingLocal=false, hadGuestQueue=false;
    const roomActive=()=>root.ZmTogether?.isGuest?.()||(root.ZmTogether?.isActive?.()&&!root.ZmTogether?.canPlayOnline?.());
    function open(index,keepView=false,autoStart=false){
      const t=queue[index];if(!t||roomActive())return false;
      if(t.provider==='local'){
        if(!localLikes?.canPlay?.(t.localId)||!localLikes?.playQueued)return false;
        cancelWave();stop();selectedId=t.id;mixedLocal=true;launchingLocal=true;
        let ok=false;try{ok=localLikes.playQueued(t.localId,autoStart,{shuffle,repeat})===true;}finally{launchingLocal=false;if(!ok)mixedLocal=false;}
        if(ok){if(!keepView)navigateTo?.('player');renderQueue();}return ok;
      }
      if(!accountConnected||!validId(t.id)||document.hidden)return false;
      const previous=frame;openTrack(t,keepView,autoStart);return !!frame&&frame!==previous;
    }
    let selectedId=null, shuffle=false, repeat=0, catalogueMode='all', wave=null, advanceSerial=0;
    function cancelMixedLocal(){if(!launchingLocal&&mixedLocal){mixedLocal=false;selectedId=null;renderQueue();}}
    function mixedStep(delta,automatic=false,autoStart=true){
      if(roomActive()){cancelMixedLocal();return false;}
      if(mixedLocal){const modes=localLikes?.modes?.();if(modes){shuffle=!!modes.shuffle;repeat=modes.repeat||0;}}
      const indices=queueCandidates(queue,queuePosition(),delta,{shuffle,repeat,automatic});
      for(const i of indices)if(open(i,true,autoStart))return true;
      return false;
    }
    root.ZmOnline.mixedLocal=()=>mixedLocal;
    root.ZmOnline.cancelMixedLocal=cancelMixedLocal;
    root.ZmOnline.localStep=(delta,automatic=false)=>mixedLocal?(mixedStep(delta,automatic,true)?'played':'end'):null;
    function addLocal(t){
      const row=localQueueEntry(t);if(!row||!localLikes?.canPlay?.(row.localId)||roomActive())return false;
      if(queue.some(x=>x.id===row.id))return true;
      if(queue.length>=20){tell('В обычной очереди максимум 20 треков.');return false;}
      cancelWave();queue.push(row);renderQueue();return true;
    }
    function chooseLocal(){
      if(!root.ZmStudioDialog||roomActive())return;
      root.ZmStudioDialog('Добавить локальный трек',({d,body})=>{
        const search=el('input');search.type='search';search.placeholder='Название или исполнитель';search.setAttribute('aria-label','Поиск локальных треков');
        const rows=el('div','','studio-queue-list');body.append(search,rows);
        const draw=()=>{rows.replaceChildren();const q=search.value.trim().toLowerCase();const found=(localLikes?.tracks?.()||[]).filter(t=>t.provider!=='stream'&&localLikes?.canPlay?.(t.id)&&[t.title,t.artist].join(' ').toLowerCase().includes(q)).slice(0,60);for(const t of found){const b=el('button',[t.title,t.artist].filter(Boolean).join(' · '),'btn');b.type='button';b.onclick=()=>{if(addLocal(t))d.close();};rows.append(b);}if(!found.length)rows.append(el('p','Нет доступных локальных треков.','online-note'));};search.oninput=draw;draw();
      });
    }
    function queueDialog(){if(root.ZmTogether?.isGuest?.())return root.ZmStudioDialog?.('Очередь ведущего',({body})=>{body.append(el('p','Управляет ведущий.','online-note'));for(const t of queue){const row=el('div','','studio-queue-row');const info=el('span','','studio-queue-text');info.append(el('b',t.title),el('small',t.channel));row.append(info);row.classList.toggle('current',t.id===selectedId);body.append(row);}});root.ZmQueueDialog?.(queue.map(t=>t.id),queuePosition(),id=>{const t=queue.find(x=>x.id===id);return t&&{...t,artist:t.channel+(t.provider==='local'?' · Локально':' · YouTube')};},t=>{if(t.provider!=='local')return t.thumbnail;const local=(localLikes?.tracks?.()||[]).find(x=>x.id===t.localId);return local?localLikes?.cover?.(local):null;},i=>open(i,false,true));}
    root.ZmOnline.openQueue=queueDialog;

    const smartKey='zm-smart-wave-enabled',historyKey='zm-smart-wave-recent';
    let smartEnabled=false,smartHistory=[];
    try{smartEnabled=localStorage.getItem(smartKey)==='1';if(smartEnabled)smartHistory=catalogueApi.recentWaveHistory(JSON.parse(localStorage.getItem(historyKey)||'[]'));else localStorage.removeItem(historyKey);}catch{}
    function saveWaveHistory(){
      smartHistory=smartEnabled?catalogueApi.recentWaveHistory(smartHistory):[];
      try{if(smartEnabled)localStorage.setItem(historyKey,JSON.stringify(smartHistory));else localStorage.removeItem(historyKey);}catch{}
    }
    saveWaveHistory();
    function setSmart(enabled){smartEnabled=enabled;if(!enabled){if(wave)wave.smart=false;smartHistory=[];saveWaveHistory();paintWave();}try{localStorage.setItem(smartKey,enabled?'1':'0');}catch{}}
    function recordWavePlay(track){if(!smartEnabled||!wave?.smart||!catalogueApi.waveRows([track]).length)return;smartHistory.push({id:track.id,at:Date.now()});saveWaveHistory();}
    function tasteSnapshot(){try{return catalogueApi.waveTaste(localLikes?.tracks(),localLikes?.existing(),accountKind==='likes'?accountRows:[]);}catch{return new Set();}}
    const orderWave=(rows,w)=>w.smart?catalogueApi.diversifyWaveRows(catalogueApi.rankWaveRows(rows,w.taste,smartHistory),smartHistory):rows;
    const waveNote=el('p','','online-note');waveNote.hidden=true;waveNote.setAttribute('role','status');ql.before(waveNote);
    function cancelWave(){wave=null;advanceSerial++;waveNote.hidden=true;}
    function endSession(){if(mixedLocal)pauseLocal();mixedLocal=false;stop();queue=[];selectedId=null;shuffle=false;repeat=0;delete view.dataset.onlinePlaying;for(const row of view.querySelectorAll('.online-current'))row.classList.remove('online-current');renderQueue();}
    root.ZmOnline.endSession=endSession;root.ZmOnline.leaveRoom=()=>{if(hadGuestQueue){hadGuestQueue=false;endSession();}else renderQueue();};
    root.ZmOnline.cancelWave=cancelWave;
    // One fixed artwork policy and standard video controls as fallback.
    function syncArtworkPreference(){document.body.classList.toggle('zm-youtube-artwork-bg',isPlaying());}

    function sourceMark(){const mark=el('span','','zm-youtube-mark');mark.setAttribute('aria-label','YouTube');return mark;}
    function queuePosition(){return queue.findIndex(t=>t.id===selectedId);}
    root.ZmOnline.step=delta=>{if(!isPlaying()||root.ZmTogether?.isGuest?.())return;const playing=document.body.classList.contains('zm-youtube-running');if(delta>0&&wave)void advanceWave(playing);else{advanceSerial++;if(queue.some(t=>t.provider==='local'))mixedStep(delta,false,playing);else open(nextIndex(queue,queuePosition(),delta,shuffle&&delta>0),true,playing);}};
    const controls=()=>{const pv=playerView(),find=(a,b)=>byId(a)||byId(b);return {pv,play:find('btnPlay','bPlay'),prev:find('btnPrev','bPrev'),next:find('btnNext','bNext'),shuffle:find('btnShuffle','bShuffle'),repeat:find('btnRepeat','bRepeat'),like:find('btnLike','bLike'),seek:byId('seek'),vol:byId('vol'),title:byId('npTitle'),artist:byId('npArtist'),tags:byId('npTags'),cur:byId('tCur'),dur:byId('tDur')};};
    function syncTransport(){if(!isPlaying())return;const c=controls(),i=queuePosition();if(root.ZmTogether?.isGuest?.()){for(const b of [c.prev,c.next,byId('mPrev'),byId('mNext')].filter(Boolean))b.disabled=true;return;}if(queue.some(t=>t.provider==='local')){for(const b of [c.prev,byId('mPrev')].filter(Boolean))b.disabled=!queueCandidates(queue,i,-1,{repeat}).length;for(const b of [c.next,byId('mNext')].filter(Boolean))b.disabled=!queueCandidates(queue,i,1,{shuffle,repeat}).length;return;}for(const b of [c.prev,byId('mPrev')].filter(Boolean))b.disabled=i<=0;for(const b of [c.next,byId('mNext')].filter(Boolean))b.disabled=i<0||(wave?i>=queue.length-1&&(!wave.session.hasMore()||!!wave.error)&&!wave.loading:((!shuffle&&i>=queue.length-1)||queue.length<2));}
    function openTrack(track,keepView=false,autoStart=false,roomSync=false){
      const pv=playerView();
      if(!accountConnected||(!roomSync&&!isPlaying()&&!mixedLocal&&!view.classList.contains('active')&&!pv?.classList.contains('active'))||document.hidden||!validId(track?.id)||!pv||!navigateTo)return;
      if(roomActive()&&!(roomSync&&root.ZmTogether?.isGuest?.())){tell('Сначала завершите совместное прослушивание.');return;}
      mixedLocal=false;pauseLocal();stop(true);if(!keepView&&!pv.classList.contains('active'))navigateTo('player');if(!keepView&&!pv.classList.contains('active'))return;
      const c=controls(),capsule=c.seek.closest('.track-capsule'),volume=c.vol?.closest('.volume-control'),volValue=byId('volValue');
      const mini=byId('miniPlayer')||byId('mini'),m={play:byId('mPlay'),prev:byId('mPrev'),next:byId('mNext'),shuffle:byId('mShuffle'),repeat:byId('mRepeat'),like:byId('mLike'),seek:byId('miniBar'),vol:byId('mVolume'),title:byId('miniTitle'),artist:byId('miniArtist'),cover:byId('miniCover'),cur:byId('miniCur'),dur:byId('miniDur'),volValue:byId('miniVolumeValue')};
      const saved=[mini,...Object.values(m),c.play,c.prev,c.next,c.shuffle,c.repeat,c.like,c.seek,c.vol,c.title,c.artist,c.tags,c.cur,c.dur,capsule,volume,volValue].filter(Boolean).map(n=>({n,attrs:Array.from(n.attributes,a=>[a.name,a.value]),children:[...n.childNodes],value:n.value,onclick:n.onclick,oninput:n.oninput}));
      function restore(){for(const {n,attrs,children,value,onclick,oninput} of saved){for(const a of [...n.attributes])n.removeAttribute(a.name);for(const [k,v] of attrs)n.setAttribute(k,v);if([c.title,c.artist,c.tags,c.cur,c.dur,volValue,m.title,m.artist,m.cover,m.cur,m.dur,m.play].includes(n))n.replaceChildren(...children);if(value!==undefined)n.value=value;n.onclick=onclick;n.oninput=oninput;}}
      selectedId=track.id;view.dataset.onlinePlaying=selectedId;for(const row of view.querySelectorAll('[data-video-id]'))row.classList.toggle('online-current',row.dataset.videoId===selectedId);host.hidden=false;slot.hidden=false;pv.classList.add('zm-youtube-playing');document.body.classList.add('zm-youtube-playing');
      const f=document.createElement('iframe');f.title='YouTube: '+track.title;f.referrerPolicy='strict-origin-when-cross-origin';f.allow='autoplay; encrypted-media; fullscreen';f.allowFullscreen=true;f.src=embedURL([track.id],location.origin,true);
      const artworkUrl=`https://i.ytimg.com/vi/${track.id}/hqdefault.jpg`;
      // One video surface, integrated into the existing player/media slot or native mini bar.
      // Fixed positioning follows reserved layout slots without reparenting a live iframe.
      const media=el('div','','online-media');media.append(f);host.replaceChildren(media);frame=f;root.ZmAudioProviders?.selectVideo();
      const chip=el('div','','online-session-chip studio-mix-pill');chip.append(sourceMark());const chipText=el('span','','studio-mix-pill-text');chipText.append(el('small','Источник'),el('b',wave?'Волна YouTube':'YouTube'));chip.append(chipText);const close=el('button','','studio-mix-clear');close.type='button';close.setAttribute('aria-label','Завершить YouTube');close.title='Завершить YouTube';close.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';close.onclick=()=>{if(root.ZmTogether?.isGuest?.())root.ZmTogether.leave();else endSession();};chip.append(close);slot.before(chip);
      const miniSlot=el('div','','online-mini-slot');miniSlot.setAttribute('aria-hidden','true');mini?.append(miniSlot);
      if(m.title){m.title.textContent=track.title||track.id;m.title.append(sourceMark());m.title.setAttribute('data-i18n-ignore','');}
      if(m.artist){m.artist.textContent=(track.channel||'YouTube').replace(/\s+-\s+Topic$/i,'');m.artist.setAttribute('data-i18n-ignore','');}
      if(m.cover){m.cover.textContent='';m.cover.style.background=`url("${artworkUrl}") center/cover`;}
      const coverKey=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();void openRelease(track,f);}};
      if(m.cover&&catalogueApi.waveRows([track]).length&&isRelease(track)&&track.duration){m.cover.setAttribute('role','button');m.cover.setAttribute('tabindex','0');m.cover.setAttribute('aria-label','Найти релиз трека в каталоге');m.cover.title='Найти релиз трека в каталоге';m.cover.onclick=e=>{e.stopPropagation();void openRelease(track,f);};m.cover.addEventListener('keydown',coverKey);}
      let placementRaf=0,placementMain=true;
      const place=()=>{if(frame!==f)return;const target=placementMain?slot:miniSlot;const r=target.getBoundingClientRect();if(r.width<199||r.height<199)return;if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1){stop();return;}Object.assign(host.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});resumeWhenVisible();};
      const schedulePlace=()=>{if(!placementRaf)placementRaf=requestAnimationFrame(()=>{placementRaf=0;place();});};
      syncPlacement=(next)=>{if(frame!==f)return;placementMain=next?next==='player':pv.classList.contains('active');if(mini){mini.classList.toggle('hidden',placementMain);mini.classList.toggle('online-mini-active',!placementMain);if(mini.id==='mini')document.body.classList.toggle('mini-visible',!placementMain);}host.classList.add('online-integrated');host.classList.toggle('online-in-mini',!placementMain);document.body.classList.toggle('zm-youtube-mini',!placementMain);schedulePlace();};
      const placementObserver=typeof ResizeObserver==='function'?new ResizeObserver(schedulePlace):null;placementObserver?.observe(slot);if(mini)placementObserver?.observe(mini);placementObserver?.observe(miniSlot);root.addEventListener('resize',schedulePlace);document.addEventListener('scroll',schedulePlace,true);syncPlacement();
      const light=document.querySelector('body > .studio-light');const art=el('div','','online-art-backdrop');art.setAttribute('aria-hidden','true');art.style.backgroundImage=`url("${artworkUrl}")`;
      if(light)light.append(art);
      root.ZmCoverTint?.onlineArtwork(null,track.id);syncArtworkPreference();
      // Fetch only a bounded public JPEG via the native bridge: no cookies/tokens, no audio/video bytes.
      // Browser-only fallback still displays the cover, and samples it if CORS permits.
      void (async()=>{let url=artworkUrl;try{const data=await native('data',{kind:'artwork',query:track.id});if(typeof data?.artwork==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data.artwork)&&data.artwork.length<1500000)url=data.artwork;}catch{}if(frame!==f)return;if(url!==artworkUrl){art.style.backgroundImage=`url("${url}")`;}root.ZmCoverTint?.onlineArtwork(url,track.id);})();
      c.title.setAttribute('data-i18n-ignore','');c.title.textContent=track.title||track.id;c.title.append(sourceMark());c.artist.textContent=(track.channel||'YouTube').replace(/\s+-\s+Topic$/i,'');c.artist.setAttribute('data-i18n-ignore','');c.tags.replaceChildren(el('span','YouTube','tag'));if(track.categoryId==='10')c.tags.append(el('span','Музыка','tag'));for(const tag of catalogueApi.videoTags(track.videoTags)){const n=el('span',tag,'tag');n.title='Тег автора видео YouTube';n.setAttribute('data-i18n-ignore','');c.tags.append(n);}let liked=null, ratingBusy=false, ratingUnknown=true;
      const hearts=[c.like,m.like].filter(Boolean);
      function paintLike(){
        const label=!canRate?'Понравившиеся видео YouTube':liked===null?'Проверить и поставить лайк YouTube':liked?'Убрать лайк YouTube':'Поставить лайк YouTube';
        for(const b of hearts){b.disabled=ratingBusy||exportBusy;b.classList.toggle('on',liked===true);b.setAttribute('aria-pressed',String(liked===true));b.setAttribute('aria-label',label);b.title=canRate?label:label+' · Для изменения лайков подключите Google заново с разрешением на оценки';}
      }
      async function changeLike(interactive=false){
        if(!canRate){if(interactive)showLibrary('likes');return;}
        if(ratingBusy||exportBusy||frame!==f)return;
        ratingBusy=true;ratingOperations++;paintLike();
        const id=track.id,previous=ratingWrites.get(id);
        try{
          if(previous)await previous.catch(()=>{});
          if(frame!==f)return;
          if(ratingUnknown){
            const data=await native('data',{kind:'rating',query:id});
            if(frame!==f)return;
            const rating=data?.items?.find(item=>item.videoId===id)?.rating;
            if(!['like','none','dislike'].includes(rating))throw Error('YouTube не вернул оценку для этого видео.');
            liked=rating==='like';ratingUnknown=false;
          }
          if(interactive&&frame===f){
            const next=!liked,write=native('data',{kind:'rate',query:id,rating:next?'like':'none'});
            ratingWrites.set(id,write);
            try{await write;if(frame!==f)return;liked=next;libraryLoaded=false;if(accountKind==='likes'&&library.open){requestedLibrary='likes';flushQuery();}}
            finally{if(ratingWrites.get(id)===write)ratingWrites.delete(id);}
          }
        }catch(e){
          if(frame!==f)return;
          ratingUnknown=true;
          if(expired(e)){clearAccount();accountButtons();navigateTo('online');accountTell('Сеанс Google истёк. Подключите аккаунт заново.');}
          else if(interactive){root.ZmStudioDialog?.('Лайк YouTube',({d,body,button})=>{body.append(el('p',String(e?.message||e)));button('Закрыть',()=>d.close());});}
        }finally{ratingOperations--;if(frame===f){ratingBusy=false;paintLike();}}
      }
      refreshActiveRating=()=>{ratingUnknown=true;paintLike();if(canRate)void changeLike();};paintLike();if(canRate)void changeLike();
      c.shuffle.classList.toggle('on',shuffle);c.shuffle.setAttribute('aria-pressed',String(shuffle));c.repeat.classList.toggle('on',repeat>0);c.repeat.dataset.mode=['off','all','one'][repeat];c.repeat.setAttribute('aria-pressed',String(repeat>0));c.seek.disabled=c.play.disabled=true;if(c.vol)c.vol.disabled=true;syncTransport();
      let ready=false,state=-1,duration=0,ended=false,started=false,tries=0,timer=null,speed=1,position=0,positionAt=0,roomError='',lastRoomCommand=0;
      const origin='https://www.youtube.com';const send=(event,func,args=[])=>{if(frame!==f)return;f.contentWindow?.postMessage(JSON.stringify(event==='command'?{event,func,args}:{event,id:'zm-player'}),origin);};
      const command=(func,args=[])=>{if(ready)send('command',func,args);};
      const fmt=n=>`${Math.floor(n/60)}:${String(Math.floor(n%60)).padStart(2,'0')}`;
      const paintSeek=(t,d)=>{const fraction=d?Math.min(1,t/d):0;c.seek.value=String(Math.round(fraction*1000));capsule.style.setProperty('--played',`${fraction*100}%`);c.seek.style.setProperty('--p',`${fraction*100}%`);c.cur.textContent=fmt(t);c.dur.textContent=fmt(d);if(m.cur)m.cur.textContent=fmt(t);if(m.dur)m.dur.textContent=fmt(d);if(m.seek){if(m.seek.tagName==='INPUT'){m.seek.value=String(Math.round(fraction*1000));m.seek.style.setProperty('--p',`${fraction*100}%`);}else m.seek.style.width=`${fraction*100}%`;}mini?.style.setProperty('--played',`${fraction*100}%`);};
      const paintVolume=v=>{if(!c.vol)return;c.vol.value=String(Math.round(v));c.vol.style.setProperty('--p',v+'%');volume?.style.setProperty('--volume-level',String(v));volume?.classList.toggle('muted-volume',v===0);if(volValue)volValue.value=Math.round(v)+'%';if(m.vol){m.vol.value=String(Math.round(v));m.vol.style.setProperty('--p',v+'%');}if(m.volValue)m.volValue.value=Math.round(v)+'%';};
      // Same native buttons and SVGs; only switch their source. Android already has its own icon strings.
      const paintPlay=p=>{for(const b of [c.play,m.play].filter(Boolean)){b.dataset.state=p?'pause':'play';b.setAttribute('aria-label',p?'Пауза':'Воспроизвести');}if(c.play.id==='bPlay')root.ZmOnline.paintMobilePlay?.(p);};
      const listen=()=>{if(frame!==f||ready){clearInterval(timer);return;}if(tries++>=120){clearInterval(timer);c.play.title='Управление недоступно. Используйте кнопки видео YouTube.';return;}send('listening');};
      const receive=e=>{if(frame!==f||e.origin!==origin||e.source!==f.contentWindow)return;let msg;try{msg=typeof e.data==='string'?JSON.parse(e.data):e.data;}catch{return;}if(msg?.event==='onError'){const code=Number(msg.info??msg.data);roomError='Видео YouTube недоступно'+(Number.isFinite(code)?' ('+code+')':'');resumeNext=false;return;}if(!msg||!['infoDelivery','initialDelivery'].includes(msg.event)||!msg.info||typeof msg.info!=='object')return;const x=msg.info,d=bounded(x.duration,0,86400),t=bounded(x.currentTime,0,86400),v=bounded(x.volume,0,100);if(d===null&&t===null&&v===null&&typeof x.playerState!=='number')return;ready=true;clearInterval(timer);c.play.removeAttribute('title');for(const b of [c.play,m.play,c.vol,m.vol].filter(Boolean))b.disabled=b.hasAttribute('data-room-locked');if(d!==null)duration=d;c.seek.disabled=!duration||c.seek.hasAttribute('data-room-locked');if(m.seek?.tagName==='INPUT')m.seek.disabled=!duration||m.seek.hasAttribute('data-room-locked');if(t!==null){position=t;positionAt=Date.now();}if(typeof x.playbackRate==='number'&&Number.isFinite(x.playbackRate)&&x.playbackRate>=.5&&x.playbackRate<=2)speed=x.playbackRate;if(t!==null&&!capsule.classList.contains('scrubbing')&&!c.seek.matches(':active')&&!m.seek?.matches(':active'))paintSeek(t,duration);if(v!==null&&!c.vol?.matches(':active')&&!m.vol?.matches(':active'))paintVolume(v);if([-1,0,1,2,3,5].includes(x.playerState)){state=x.playerState;document.body.classList.toggle('zm-youtube-running',state===1);paintPlay(state===1);if(state===1){ended=false;if(!started)recordWavePlay(track);started=true;if(wave&&queue.length-queuePosition()<=4)void refillWave();}if(state===0&&started&&!ended&&!root.ZmTogether?.isGuest?.()){ended=true;if(repeat===2){command('seekTo',[0,true]);command('playVideo');}else if(wave)void advanceWave(true,true);else if(queue.some(t=>t.provider==='local'))mixedStep(1,true,true);else{let n=nextIndex(queue,queuePosition(),1,shuffle);if(n<0&&repeat===1&&queue.length)n=0;if(n>=0)open(n,true,true);}}}resumeWhenVisible();};
      const toggle=()=>{if(root.ZmTogether?.isGuest?.())return;advanceSerial++;resumeNext=false;command(state===1||state===3?'pauseVideo':'playVideo');};
      // Subsequent queue tracks may start only after the new visible iframe reports readiness.
      let resumeNext=autoStart;
      function resumeWhenVisible(){if(!resumeNext||!ready||frame!==f||document.hidden)return;const r=f.getBoundingClientRect();if(r.width<199||r.height<199||r.top<0||r.left<0||r.bottom>innerHeight+1||r.right>innerWidth+1)return;resumeNext=false;if(state!==1&&state!==3)command('playVideo');}
      const paintModes=()=>{for(const b of [c.shuffle,m.shuffle].filter(Boolean)){b.classList.toggle('on',shuffle);b.setAttribute('aria-pressed',String(shuffle));}for(const b of [c.repeat,m.repeat].filter(Boolean)){b.classList.toggle('on',repeat>0);b.dataset.mode=['off','all','one'][repeat];b.setAttribute('aria-pressed',String(repeat>0));}};const changeRepeat=()=>{repeat=(repeat+1)%3;paintModes();syncTransport();};paintModes();for(const b of [m.play,m.vol,m.seek].filter(Boolean))if(b.tagName!=='I')b.disabled=true;
      root.ZmOnline.toggle=toggle;root.ZmOnline.duration=()=>duration;root.ZmOnline.seekFraction=(fraction,commit=true)=>{if(root.ZmTogether?.isGuest?.()||!ready||!duration)return;const t=Math.max(0,Math.min(1,fraction))*duration;paintSeek(t,duration);if(commit)command('seekTo',[t,true]);};root.ZmOnline.menuState=()=>({repeat,speed,favorite:liked===true,ready});
      const positionNow=()=>Math.min(duration||86400,Math.max(0,position+(state===1&&positionAt?Math.min(2,Math.max(0,(Date.now()-positionAt)/1000))*speed:0)));
      root.ZmOnline.roomSnapshot=()=>frame!==f?null:roomError?{track:null,playing:false,position:0,rate:1}:{track:{provider:'youtube',videoId:track.id,title:String(track.title||track.id).slice(0,512),artist:String(track.channel||'YouTube').slice(0,512),album:'',duration},playing:state===1,position:positionNow(),rate:speed,queue:queue.filter(t=>validId(t.id)&&t.provider!=='local').map(t=>({videoId:t.id,title:String(t.title||t.id).slice(0,512),artist:String(t.channel||'YouTube').slice(0,512)})).slice(0,100)};
      root.ZmOnline.roomApply=(s,target)=>{if(frame!==f||!root.ZmTogether?.isGuest?.()||s.track.videoId!==track.id)return false;if(roomError)throw Error(roomError);if(!ready)return false;
        if(Date.now()-lastRoomCommand>=1000){lastRoomCommand=Date.now();if(Math.abs(speed-s.rate)>.001)command('setPlaybackRate',[s.rate]);
        if(Math.abs(positionNow()-target)>1.25)command('seekTo',[target,true]);}
        if(s.playing){resumeNext=state!==1&&state!==3;resumeWhenVisible();}else{resumeNext=false;if(state===1||state===3)command('pauseVideo');}return true;
      };
      root.ZmOnline.menuAction=action=>{if(action==='together')return root.ZmTogether?.open();if(root.ZmTogether?.isGuest?.()&&!['onlineResults','queue'].includes(action))return;if(action==='repeat')changeRepeat();else if(action==='playlist')showLibrary('playlists');else if(action==='favorite')void changeLike(true);else if(action==='onlineResults') {navigateTo('online');}else if(action==='queue')queueDialog();else if(action==='speed'&&ready)root.ZmStudioDialog?.('Скорость воспроизведения',({d,button})=>{for(const r of [.5,.75,1,1.25,1.5,2])button((r===speed?'✓ ':'')+r+'×',()=>{speed=r;command('setPlaybackRate',[r]);d.close();});});};
      const click=e=>{const b=e.target.closest('button');if(!b)return;if(root.ZmTogether?.isGuest?.()&&[c.play,m.play,c.prev,m.prev,c.next,m.next,c.shuffle,m.shuffle,c.repeat,m.repeat].includes(b)){e.preventDefault();e.stopImmediatePropagation();return;}const fn=[c.play,m.play].includes(b)?toggle:[c.prev,m.prev].includes(b)?()=>root.ZmOnline.step(-1):[c.next,m.next].includes(b)?()=>root.ZmOnline.step(1):[c.shuffle,m.shuffle].includes(b)?()=>{shuffle=!shuffle;paintModes();syncTransport();}:[c.repeat,m.repeat].includes(b)?changeRepeat:[c.like,m.like].includes(b)?()=>void changeLike(true):null;if(fn){e.preventDefault();e.stopImmediatePropagation();if(!b.disabled)fn();}};
      const input=e=>{if(e.target===c.seek||e.target===m.seek){e.stopImmediatePropagation();if(root.ZmTogether?.isGuest?.()||!ready||!duration)return;const t=Number(e.target.value)/1000*duration;paintSeek(t,duration);command('seekTo',[t,true]);}else if(e.target===c.vol||e.target===m.vol){e.stopImmediatePropagation();if(!ready)return;paintVolume(Number(e.target.value));command('setVolume',[Number(e.target.value)]);}};
      pv.addEventListener('click',click,true);pv.addEventListener('input',input,true);for(const b of [m.play,m.prev,m.next,m.shuffle,m.repeat,m.like].filter(Boolean))b.onclick=click;for(const b of [m.seek,m.vol].filter(Boolean))if(b.tagName==='INPUT')b.oninput=input;
      root.addEventListener('message',receive);f.addEventListener('load',()=>{if(frame!==f||ready)return;tries=0;clearInterval(timer);timer=setInterval(listen,500);listen();});timer=setInterval(listen,500);paintSeek(0,0);paintPlay(false);if(c.vol)paintVolume(Number(c.vol.value));
      disposeControls=()=>{m.cover?.removeEventListener('keydown',coverKey);refreshActiveRating=()=>{};placementObserver?.disconnect();cancelAnimationFrame(placementRaf);root.removeEventListener('resize',schedulePlace);document.removeEventListener('scroll',schedulePlace,true);host.classList.remove('online-integrated','online-in-mini');miniSlot.remove();chip.remove();document.body.classList.remove('zm-youtube-mini');host.removeAttribute('style');art.remove();document.body.classList.remove('zm-youtube-artwork-bg','zm-youtube-running');root.ZmCoverTint?.endOnline();clearInterval(timer);root.removeEventListener('message',receive);pv.removeEventListener('click',click,true);pv.removeEventListener('input',input,true);root.ZmOnline.roomSnapshot=null;root.ZmOnline.roomApply=null;root.ZmOnline.menuState=null;root.ZmOnline.menuAction=null;root.ZmOnline.toggle=null;root.ZmOnline.duration=null;root.ZmOnline.seekFraction=null;restore();if(c.play.id==='bPlay')root.ZmOnline.paintMobilePlay?.(false);const menu=byId('trackActions');if(menu?.matches(':popover-open'))menu.hidePopover();};
      tell('');if(!keepView)slot.scrollIntoView({block:'nearest',behavior:'instant'});syncPlacement();schedulePlace();
    }
    function renderQueue(){ql.replaceChildren();queue.forEach((t,i)=>{const row=el('div','','online-queue-row'),play=el('button',`${i+1}. ${t.title}${t.provider==='local'?' · Локально':''}`,'btn'),remove=el('button','×','btn');row.classList.toggle('online-current',t.id===selectedId&&(isPlaying()||mixedLocal));play.type=remove.type='button';play.disabled=!!root.ZmTogether?.isGuest?.();remove.hidden=!!root.ZmTogether?.isGuest?.();play.onclick=()=>open(i,false,true);remove.setAttribute('aria-label','Удалить из очереди');remove.onclick=()=>{if(t.id===selectedId){if(mixedLocal){mixedLocal=false;pauseLocal();}if(isPlaying())stop();selectedId=null;}queue.splice(i,1);renderQueue();};row.append(play,remove);ql.append(row);});byId('onlinePlayAll').disabled=!queue.length||!!root.ZmTogether?.isGuest?.();byId('onlineClear').disabled=!!root.ZmTogether?.isGuest?.();byId('onlineQueueSection').hidden=!queue.length;byId('onlineQueueCount').textContent=String(queue.length);paintWave();syncTransport();}
    function add(t){if(!accountConnected||root.ZmTogether?.isGuest?.())return false;if(!queue.some(x=>x.id===t.id)){if(queue.length>=20){tell('В обычной очереди максимум 20 видео.');return false;}cancelWave();queue.push(t);renderQueue();}return true;}
    function paintWave(){
      waveNote.hidden=!wave;if(!wave)return;
      waveNote.textContent=`Волна${wave.smart?' по вкусам':''} · ${queue.length} из ${catalogueApi.WAVE_LIMIT} треков`+(wave.loading?' · Загрузка продолжения…':wave.error?' · Не удалось загрузить продолжение: '+wave.error:wave.session.hasMore()?' · Продолжение доступно':' · Источник исчерпан или достигнут лимит');
    }
    async function refillWave(){
      const w=wave;if(!w||!accountConnected||document.hidden||!isPlaying()||apiBlocked)return;
      if(w.loading)return w.loading;
      if(w.error||!w.session.hasMore())return;
      const current=()=>wave===w&&accountConnected&&!document.hidden;
      w.loading=(async()=>{
        try{
          // Empty and duplicate-only pages are skipped, within the session's page budget.
          while(current()&&w.session.hasMore()){
            const page=w.session.takePage();if(!page)break;
            const data=await (w.source.kind==='search'?catalogue.search({query:w.source.query,page,isCurrent:current}):catalogue.library({kind:w.source.kind,playlist:w.source.playlist,page,isCurrent:current}));
            if(!data||!current())return;
            const extra=w.session.acceptPage(w.source.kind==='search'?catalogueRows(data.rows,w.source.mode):data.rows,data.nextPageToken);
            if(extra.length){const boundary=queuePosition()+1;queue.push(...extra);if(w.smart&&boundary>0)queue.splice(boundary,queue.length-boundary,...orderWave(queue.slice(boundary),w));renderQueue();break;}
          }
        }catch(e){if(current()){if(expired(e)){clearAccount();accountButtons();accountTell('Сеанс Google истёк. Подключите аккаунт заново.');}else w.error=String(e?.message||e);}}
        finally{if(wave===w){w.loading=null;paintWave();syncTransport();}}
      })();paintWave();syncTransport();return w.loading;
    }
    async function advanceWave(autoStart,atEnd=false){
      const w=wave,original=frame,serial=++advanceSerial;if(!w||!original)return;
      if(queuePosition()>=queue.length-1&&!w.error)await refillWave();
      if(wave!==w||frame!==original||serial!==advanceSerial||document.hidden)return;
      let n=catalogueApi.waveNextIndex(queue,queuePosition(),shuffle);
      if(n<0&&atEnd&&repeat===1&&queue.length)n=0;
      if(n>=0){renderQueue();open(n,true,autoStart);}
      else syncTransport();
    }
    function startWave(rows,source){
      if(!accountConnected||accountBusy||pending||!view.classList.contains('active')||document.hidden)return;
      if(roomActive()){tell('Сначала завершите совместное прослушивание.');return;}
      const session=catalogueApi.createWave(rows,source.page);if(!session.initial.length)return;
      cancelWave();saveWaveHistory();wave={session,source,loading:null,error:'',smart:smartEnabled,taste:smartEnabled?tasteSnapshot():new Set()};queue=orderWave(session.initial.slice(),wave);shuffle=false;repeat=0;renderQueue();open(0,false,true);if(!isPlaying())cancelWave();tell('');
    }
    function importLikes(){
      if(!localLikes||!accountConnected||accountKind!=='likes'||accountBusy)return;
      const rows=accountRows.slice(),g=accountGeneration;
      const plan=()=>catalogueApi.matchOnlineLikes(rows,localLikes.tracks(),localLikes.existing());
      const result=plan();
      root.ZmStudioDialog?.('Перенос лайков YouTube',({d,body,button})=>{
        body.append(el('p',`Совпадений: ${result.matched.length} · Уже в лайках: ${result.already} · Не найдено: ${result.missing.length} · Неоднозначно: ${result.ambiguous.length}`),el('p','Только загруженные видео с каналов Topic, точное совпадение названия и артиста. Лайки Google не изменяются.'));
        for(const row of result.matched.slice(0,12))body.append(el('p',row.title));if(result.matched.length>12)body.append(el('p','И ещё '+(result.matched.length-12)+' совпадений.'));
        if(result.matched.length)button('Добавить '+result.matched.length,async()=>{if(!accountConnected||g!==accountGeneration||accountKind!=='likes'){d.close();return;}const selected=new Set(result.matched.map(x=>x.id)),ids=plan().matched.filter(x=>selected.has(x.id)).map(x=>x.id);if(ids.length&&await localLikes.add(ids)!==false)accountTell('Добавлено в локальные лайки: '+ids.length);d.close();});
        button('Закрыть',()=>d.close());
      });
    }
    function exportMatches(){return localLikes?catalogueApi.matchLocalLikes(results,localLikes.tracks(),localLikes.existing()):[];}
    function exportLikes(){
      if(!accountConnected||!canRate||!localLikes||accountBusy||pending||exportBusy||!view.classList.contains('active'))return;
      const candidates=exportMatches(),g=generation,session=accountGeneration;
      root.ZmStudioDialog?.('Локальные лайки → YouTube',({d,body,button})=>{
        body.append(el('p','Выбери трек для лайка в YouTube. Совпадения по названию и артисту могут быть неточными. Локальные лайки и дизлайки не меняются.'));
        if(!candidates.length)body.append(el('p','Нет однозначных совпадений. Найди нужный локальный любимый трек через поиск YouTube.'));
        for(const candidate of candidates.slice(0,20)){
          const video=candidate.video, label=video.channel.replace(/\s+-\s+Topic$/i,'')+' · '+video.title;
          button('Поставить лайк: '+label,async()=>{
            if(exportBusy||accountBusy||pending||!accountConnected||!canRate||g!==generation||session!==accountGeneration||!view.classList.contains('active')||!exportMatches().some(x=>x.video.id===video.id&&x.localId===candidate.localId)){d.close();return;}
            if(ratingOperations){tell('Дождитесь загрузки текущего лайка и повторите.');d.close();return;}
            d.close();exportBusy=true;accountBusy=true;accountButtons();refreshActiveRating();
            try{const result=await catalogueApi.addConfirmedLike(args=>native('data',args),video.id,()=>accountConnected&&canRate&&g===generation&&session===accountGeneration&&view.classList.contains('active')&&exportMatches().some(x=>x.video.id===video.id&&x.localId===candidate.localId));
              if(result==='added'){libraryLoaded=false;if(accountKind==='likes'&&library.open)requestedLibrary='likes';tell('Лайк YouTube добавлен: '+video.title);}
              else if(result==='already')tell('Уже есть лайк YouTube: '+video.title);
              else if(result==='dislike')tell('В YouTube уже стоит дизлайк. Он сохранён.');
              else tell('Перенос отменён.');
            }catch(e){if(expired(e)){clearAccount();accountTell('Сеанс Google истёк. Подключите аккаунт заново.');}else tell('Не удалось перенести лайк: '+String(e?.message||e));}
            finally{exportBusy=false;accountBusy=false;accountButtons();refreshActiveRating();flushQuery();}
          },true);
        }
        if(candidates.length>20)body.append(el('p','Первые 20 совпадений. Уточни поисковый запрос для остальных.'));
        button('Закрыть',()=>d.close());
      });
    }
    const exportButton=el('button','Локальные лайки → YouTube','btn online-wave-start');exportButton.type='button';exportButton.hidden=true;exportButton.onclick=exportLikes;list.before(exportButton);
    const waveButton=el('button','▶ Волна из результатов','btn online-wave-start');waveButton.type='button';waveButton.hidden=true;waveButton.title='Волна до 100 треков с продолжением исходного поиска';waveButton.onclick=()=>startWave(catalogueRows(results,catalogueMode),{kind:'search',query:lastQuery,mode:catalogueMode,page:nextToken});list.before(waveButton);
    function resultRow(t){const row=el('article','','online-result glass'),img=el('img'),info=el('div','','online-info'),title=el('strong',t.title),channel=el('small',[(isRelease(t)?t.channel.replace(/\s+-\s+Topic$/i,''):t.channel),isRelease(t)?'Topic · релиз':''].filter(Boolean).join(' · ')),actions=el('div','','online-actions'),play=el('button','▶ Играть','btn'),plus=el('button','+ В очередь','btn');row.dataset.videoId=t.id;row.classList.toggle('online-current',isPlaying()&&t.id===selectedId);img.src=t.thumbnail;img.alt='';img.loading='lazy';info.append(title,channel);play.type=plus.type='button';play.onclick=()=>{if(add(t))open(queue.findIndex(x=>x.id===t.id),false,true);};img.onclick=info.onclick=play.onclick;plus.onclick=()=>add(t);actions.append(addIcon(play,'play',true),addIcon(plus,'queue',true));row.append(img,info,durationCell(t),actions);return row;}
    function renderResults(){
      list.replaceChildren();const rows=catalogueRows(results,catalogueMode);exportButton.hidden=!canRate||!localLikes||!results.length;waveButton.hidden=!catalogueApi.waveRows(rows).length;
      const grouped=overviewMode&&catalogueMode==='all'&&lastQuery;
      if(grouped){
        const {matches,replay,remaining}=catalogueApi.searchOverview(rows,overviewArtist,smartEnabled?smartHistory:[]);
        if(overviewArtist){
          const hero=el('section','','online-search-hero zm-panel'),profile=el('div','','online-search-profile'),art=el('span','♪','online-search-avatar'),info=el('div','','online-info'),label=el('small','Исполнитель · iTunes'),title=el('strong',overviewArtist.title),details=el('button','Релизы','btn');
          details.type='button';details.onclick=()=>{const artist=overviewArtist;setDiscoveryMode('artists',false);openDiscoveryPage(artist,false);};const buttons=el('div','','online-search-artist-actions');buttons.append(details);info.append(title,label,buttons);profile.append(art,info);hero.append(profile);
          const artistName=overviewArtist.title,norm=s=>String(s||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');const localTracks=(localLikes?.tracks?.()||[]).filter(t=>norm(t.artist)===norm(artistName));const cover=t=>localArtwork({...t,kind:'track'});const avatar=root.ZmArtists?.preferredAvatar?.(artistName,localTracks,cover);const localCover=localTracks.map(cover).find(Boolean);const videoCover=matches.find(t=>t.thumbnail)?.thumbnail;const images=[{url:avatar,label:'Фото исполнителя из локальной библиотеки'},{url:localCover,label:'Обложка локального релиза'},{url:videoCover,label:'Превью музыкального видео'}].filter((x,i,a)=>typeof x.url==='string'&&x.url&&a.findIndex(y=>y.url===x.url)===i);function nextImage(){const candidate=images.shift();if(!candidate){art.textContent='♪';art.title='Изображение недоступно';return;}const img=el('img');img.alt=candidate.label;art.title=candidate.label;img.onerror=()=>{if(art.contains(img))nextImage();};img.src=candidate.url;art.replaceChildren(img);}nextImage();
          const channel=matches.find(t=>catalogueApi.channelIdValid(t.channelId));
          if(channel&&!avatar&&!localCover){const serial=overviewSerial;void native('data',{kind:'channel',query:channel.channelId}).then(data=>{if(serial!==overviewSerial||!art.isConnected||!accountConnected||!view.classList.contains('active'))return;const url=catalogueApi.channelAvatar(data,channel.channelId,artistName);if(!url)return;const img=el('img');img.alt='Изображение канала YouTube';img.onerror=()=>{};img.onload=()=>{if(serial!==overviewSerial||!art.isConnected||!accountConnected||!view.classList.contains('active'))return;art.title=img.alt;art.replaceChildren(img);};img.src=url;}).catch(()=>{});}
          if(matches.length){const mix=el('button','Микс','btn');mix.type='button';mix.title='Волна из найденных музыкальных видео исполнителя';mix.onclick=()=>startWave(matches,{kind:'search',query:lastQuery,mode:'all',page:''});buttons.append(addIcon(mix,'play'));const picks=el('div','','online-search-picks');picks.append(el('h3','Треки исполнителя'));matches.forEach(t=>picks.append(resultRow(t)));hero.append(picks);}
          list.append(hero);
        }
        if(replay.length){list.append(el('h3','Послушать ещё раз','online-search-section-title'));replay.forEach(t=>list.append(resultRow(t)));}
        if(remaining.length){if(!overviewArtist&&!replay.length){const first=remaining.slice(0,3);list.append(el('h3','Первые результаты','online-search-section-title'));first.forEach(t=>list.append(resultRow(t)));if(remaining.length>3){list.append(el('h3','Ещё результаты','online-search-section-title'));remaining.slice(3).forEach(t=>list.append(resultRow(t)));}}else{list.append(el('h3','Ещё результаты','online-search-section-title'));remaining.forEach(t=>list.append(resultRow(t)));}}
      }else rows.forEach(t=>list.append(resultRow(t)));
      more.hidden=!nextToken;byId('onlineResultSection').hidden=discoveryMode!=='videos'||(!results.length&&!nextToken&&!(overviewMode&&overviewArtist));const empty=byId('onlineFilterEmpty');empty.hidden=discoveryMode!=='videos'||!(results.length&&!rows.length);syncLibraryLayout();
    }
    async function findOverviewArtist(query){
      const serial=++overviewSerial;overviewArtist=null;
      const current=()=>serial===overviewSerial&&lastQuery===query&&overviewMode&&discoveryMode==='videos'&&!libraryMode&&accountConnected&&view.classList.contains('active');
      try{const data=await discovery.search({query,type:'artists',isCurrent:current});if(!data||!current())return;const norm=x=>String(x||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');overviewArtist=data.rows.find(x=>norm(x.title)===norm(query))||null;if(overviewArtist){renderResults();if(!results.length)tell('');}}catch{} // Optional metadata must not block video search.
    }
    let canRate=false,exportBusy=false,ratingOperations=0,refreshActiveRating=()=>{};const ratingWrites=new Map();
    let libraryMode=false;
    let accountConnected=false,accountBusy=false,accountGeneration=0,accountKind='playlists',accountPlaylist='',accountPage='',accountRows=[];
    const accountStatus=byId('onlineAccountStatus'),accountList=byId('onlineAccountResults'),accountMore=byId('onlineAccountMore');
    const accountActions=el('div','','online-actions');const accountWave=el('button','▶ Волна из списка','btn'),importButton=el('button','Перенести в локальные лайки','btn');accountWave.type=importButton.type='button';accountWave.hidden=importButton.hidden=true;accountWave.onclick=()=>{if(!accountBusy&&accountKind!=='playlists')startWave(accountRows,{kind:accountKind,playlist:accountPlaylist,page:accountPage});};importButton.onclick=importLikes;accountActions.append(accountWave,importButton);accountList.before(accountActions);
    const mobile=document.documentElement.dataset.zmPlatform==='android';
    let restoreAttempted=false, requestedQuery=null, inFlightQuery=null, apiBlocked=false, libraryLoaded=false, retryLibrary=null, requestedLibrary=null, profileSerial=0;
    const issue=byId('onlineApiIssue'), retry=byId('onlineRetry'), library=byId('onlineAccount');
    function showLibrary(kind){if(!accountConnected)return;requestedQuery=null;filterMenu.open=false;overviewSerial++; if(!view.classList.contains('active')){navigateTo('online');}libraryMode=true;requestedLibrary=kind;library.open=true;view.querySelector('.online-profile-menu').open=false;syncLibraryLayout();flushQuery();}
    byId('onlineOpenPlaylists').onclick=()=>showLibrary('playlists');byId('onlineOpenLikes').onclick=()=>showLibrary('likes');
    function blockApi(e){if(!apiDisabled(e))return false;apiBlocked=true;issue.hidden=false;byId('onlineApiMessage').textContent='403 · API недоступен для проекта. Проверьте YouTube Data API v3 в Google Cloud.';accountTell('');tell('');return true;}
    function clearIssue(){apiBlocked=false;issue.hidden=true;retryLibrary=null;}
    byId('onlineHelpToggle').onclick=()=>{const help=byId('onlineHelp');help.hidden=!help.hidden;help.open=!help.hidden;view.querySelector('.online-profile-menu').open=false;if(!help.hidden)help.scrollIntoView({block:'nearest'});};
    function identity(profile){const box=byId('onlineIdentity'),img=byId('onlineAvatar');box.hidden=!accountConnected;byId('onlineName').textContent=profile?.name||'Google';img.hidden=!profile?.avatar;byId('onlineAvatarFallback').hidden=!!profile?.avatar;if(profile?.avatar)img.src=profile.avatar;else img.removeAttribute('src');}
    byId('onlineAvatar').addEventListener('error',()=>{byId('onlineAvatar').hidden=true;byId('onlineAvatarFallback').hidden=false;});
    const gate=byId('onlineGate'),authed=byId('onlineAuthed'),rememberChoice=byId('onlineRemember');
    try{rememberChoice.checked=localStorage.getItem('zm-online-remember')==='1';}catch{}
    byId('onlineAllowRating').onchange=()=>{byId('onlineRatingNotice').hidden=!byId('onlineAllowRating').checked;};byId('onlineAllowRating').onchange();
    rememberChoice.onchange=()=>{try{localStorage.setItem('zm-online-remember',rememberChoice.checked?'1':'0');}catch{}};
    function updateAuthVisibility(){gate.hidden=accountConnected;authed.hidden=!accountConnected;view.classList.toggle('online-locked',!accountConnected);byId('onlineQueueSection').hidden=!queue.length;const slot=byId(accountConnected?'onlineLibraryStatus':'onlineGateStatus');if(accountStatus.parentNode!==slot)slot.append(accountStatus);}
    function native(action,args={}){
      if(mobile){if(root.ZmYoutubeNative)return root.ZmYoutubeNative[action](args);return Promise.reject('Нативный модуль Google недоступен. Установите актуальный APK.');}
      if(root.__TAURI__?.core?.invoke)return root.__TAURI__.core.invoke('yt_account_'+action,args);
      return Promise.reject('Нужна установленная версия приложения.');
    }
    // Read-only API calls have a frontend deadline as well as native HTTP timeouts.
    // Never retry a write through this helper: the native request may finish later.
    async function readData(args){
      let timer;
      try{return await Promise.race([native('data',args),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Не удалось получить ответ YouTube вовремя. Повторите поиск.')),45000);})]);}
      finally{clearTimeout(timer);}
    }
    function accountButtons(){const configure=document.getElementById('onlineConfigureGoogle');if(configure)configure.disabled=accountBusy||accountConnected;exportButton.disabled=accountBusy||!!pending;accountWave.disabled=importButton.disabled=waveButton.disabled=accountBusy||!!pending;retry.disabled=accountBusy||!!pending;byId('onlineConnect').disabled=accountBusy||accountConnected;byId('onlineDisconnect').disabled=accountBusy||!accountConnected;byId('onlineAccountLibrary').hidden=!accountConnected;byId('onlineConnect').hidden=accountConnected;byId('onlineDisconnect').hidden=!accountConnected;byId('onlineIdentity').hidden=!accountConnected;for(const id of ['onlinePlaylists','onlineLikes','onlineAccountMore'])byId(id).disabled=accountBusy;updateAuthVisibility();}
    // Native connect selects a Desktop JSON on first use. Manual recovery is
    // only offered after a failed Windows sign-in, never as a settings tab.
    const configButton=!mobile?el('button','Настроить Google','btn'):null;
    if(configButton){configButton.type='button';configButton.id='onlineConfigureGoogle';configButton.hidden=true;gate.append(configButton);configButton.onclick=async()=>{if(accountBusy||accountConnected)return;accountBusy=true;accountButtons();try{await native('configure');configButton.hidden=true;accountTell('Google настроен. Войдите снова.');}catch(e){accountTell(String(e?.message||e));}finally{accountBusy=false;accountButtons();}};}
    root.ZmOnline.syncButtons=accountButtons;
    function accountTell(text){accountStatus.textContent=text;accountStatus.classList.toggle('online-error',/YouTube API:|не удалось|истёк|отклонил/i.test(text));}
    function clearAccount(){profileSerial++;if(mixedLocal){mixedLocal=false;pauseLocal();}libraryMode=false;smartHistory=[];saveWaveHistory();resetDiscovery();requestedLibrary=null;clearIssue();libraryLoaded=false;library.open=false;byId('onlineHelp').hidden=true;byId('onlineHelp').open=false;requestedQuery=null;view.querySelector('.online-profile-menu').open=false;accountGeneration++;generation++;pending?.abort();pending=null;byId('onlineSearchButton').disabled=more.disabled=false;stop();accountConnected=false;canRate=false;ratingWrites.clear();updateAuthVisibility();identity(null);accountRows=[];accountPage='';accountList.replaceChildren();accountWave.hidden=importButton.hidden=true;accountMore.hidden=true;results=[];queue=[];byId('onlineQuery').value='';tell('');nextToken='';lastQuery='';renderResults();renderQueue();}
    async function afterConnect(result){
      if(result?.connected!==true)throw Error("Google не подтвердил вход. Повторите попытку.");
      accountConnected=true;if(configButton)configButton.hidden=true;canRate=result.canRate===true;updateAuthVisibility();identity(null);
      accountTell(result?.remembered===false&&byId('onlineRemember').checked?'Вход выполнен. Не удалось сохранить вход.':'Вход выполнен.');
      // Authentication is complete. A channel/avatar request is optional and must
      // not hold the search or playlist lock while it is waiting for the network.
      void refreshProfile({background:true});
    }
    async function refreshProfile({background=false}={}){
      const serial=++profileSerial;
      const current=()=>serial===profileSerial&&accountConnected;
      const idle=()=>!pending&&requestedQuery===null&&!libraryMode&&!lastQuery&&!discoveryBusy;
      try{
        const data=await readData({kind:'profile'});if(!current())return false;
        identity(parseProfile(data));
        if(!background){clearIssue();accountTell('');}
        else if(idle()&&!apiBlocked&&accountStatus.textContent==='Вход выполнен.')accountTell('');
        return true;
      }catch(e){
        if(!current())return false;
        if(expired(e)){clearAccount();accountButtons();accountTell('Сеанс Google истёк. Подключите аккаунт заново.');}
        else if(!background||idle()){if(!blockApi(e))accountTell(String(e?.message||e));}
        return false;
      }
    }
    async function retryApi(){
      if(accountBusy||pending||!accountConnected||!apiBlocked)return;
      const task=retryLibrary;accountBusy=true;accountButtons();
      try{if(!await refreshProfile()){if(accountConnected){apiBlocked=true;issue.hidden=false;retryLibrary=task;}return;}}
      finally{accountBusy=false;accountButtons();}
      if(requestedQuery!==null){flushQuery();return;}
      if(task&&library.open)await loadAccount(...task);else if(library.open&&!libraryLoaded)await loadAccount('playlists');
    }
    retry.onclick=retryApi;
    library.addEventListener('toggle',()=>{if(libraryMode&&library.open&&accountConnected&&!libraryLoaded&&!apiBlocked&&!accountBusy&&!pending&&!requestedLibrary)void loadAccount('playlists');});
    async function connect(){
      if(accountBusy||accountConnected)return;restoreAttempted=true;
      const remember=rememberChoice.checked, allowRating=byId('onlineAllowRating')?.checked===true;
      accountBusy=true;accountButtons();stop();accountTell('Подтвердите доступ в окне Google…');
      try{await afterConnect(await native('connect',mobile?{remember,allowRating}:{clientId:'',clientSecret:'',remember,allowRating,brand:(()=>{try{return localStorage.getItem('zm_app_icon')||'default';}catch{return 'default';}})()}));}
      catch(e){const msg=String(e?.message||e);accountTell(msg);if(configButton)configButton.hidden=false;}
      finally{accountBusy=false;accountButtons();}
      if(accountConnected&&!apiBlocked){if(library.open&&!libraryLoaded&&requestedQuery===null)await loadAccount('playlists');flushQuery();}
    }
    async function restore(){
      if(restoreAttempted||accountBusy||accountConnected)return;restoreAttempted=true;
      accountBusy=true;accountButtons();
      try{const result=await native('restore');if(result?.connected)await afterConnect(result);}
      catch(e){accountTell(String(e?.message||e));}
      finally{accountBusy=false;accountButtons();}
      if(accountConnected&&!apiBlocked){if(library.open&&!libraryLoaded&&requestedQuery===null)await loadAccount('playlists');flushQuery();}
    }
    root.ZmOnline.followRoom=async(s,target,valid)=>{
      if(!root.ZmTogether?.isGuest?.()||!valid()||s.track?.provider!=='youtube'||!validId(s.track.videoId))return;
      if(!accountConnected)await restore();if(!valid())return;
      if(!accountConnected)throw Error('Подключите Google в онлайн-библиотеке.');
      if(document.hidden)throw Error('Откройте видимый плеер YouTube.');
      hadGuestQueue=true;const current={id:s.track.videoId,title:s.track.title,channel:s.track.artist,duration:s.track.duration,thumbnail:`https://i.ytimg.com/vi/${s.track.videoId}/hqdefault.jpg`};
      const nextQueue=[];for(const item of Array.isArray(s.queue)?s.queue.slice(0,100):[]){if(!validId(item?.videoId)||nextQueue.some(t=>t.id===item.videoId))continue;nextQueue.push(item.videoId===current.id?current:{id:item.videoId,title:String(item.title||item.videoId).slice(0,512),channel:String(item.artist||'YouTube').slice(0,512),thumbnail:`https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`});}if(!nextQueue.some(t=>t.id===current.id))nextQueue.unshift(current);
      if(!frame||selectedId!==current.id){cancelWave();queue=nextQueue;openTrack(current,false,false,true);renderQueue();}else if(JSON.stringify(queue)!==JSON.stringify(nextQueue)){queue=nextQueue;renderQueue();}
      const f=frame;if(!f)throw Error('Видео недоступно.');
      for(let i=0;i<32&&valid()&&frame===f;i++){
        if(root.ZmOnline.roomApply?.(s,target()))return;
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      if(valid())throw Error('YouTube не подтвердил готовность.');
    };
    root.ZmOnline.enter=restore;root.ZmOnline.cancelQueued=()=>{requestedQuery=null;requestedLibrary=null;discoverySerial++;if(discoveryBusy&&discoveryPage){const old=discoveryStack.pop();discoveryPage=old?.page||null;discoveryResults=old?.rows||[];}discoveryBusy=false;discoveryStatus.textContent='';renderDiscovery();};
    async function disconnect(){if(accountBusy||!accountConnected)return;accountBusy=true;clearAccount();accountButtons();try{await native('disconnect');accountTell('Google отключён. Данные сеанса удалены.');}catch(e){accountTell(String(e?.message||e));}finally{accountBusy=false;accountButtons();}}
    function renderAccount(){accountList.replaceChildren();accountWave.hidden=accountKind==='playlists'||!catalogueApi.waveRows(accountRows).length;importButton.hidden=accountKind!=='likes'||!accountRows.length||!localLikes;for(const t of accountRows){const row=el('div','','online-account-row'),title=el('strong',t.title),actions=el('div','','online-actions');row.append(title,actions);if(accountKind!=='playlists'){const info=el('div','','online-info');const cover=el('img');cover.src=t.thumbnail;cover.alt='';cover.loading='lazy';info.append(title,el('small',t.channel||''));row.classList.add('online-library-video');row.dataset.videoId=t.id;row.classList.toggle('online-current',isPlaying()&&t.id===selectedId);row.replaceChildren(cover,info,durationCell(t),actions);}if(accountKind==='playlists'){const b=el('button',`Открыть · ${t.count}`,'btn');b.type='button';b.onclick=()=>loadAccount('items',t.id);actions.append(b);}else{const p=el('button','▶ Играть','btn'),a=el('button','+ В очередь','btn');p.type=a.type='button';p.onclick=()=>{if(add(t))open(queue.findIndex(x=>x.id===t.id),false,true);};a.onclick=()=>add(t);actions.append(addIcon(p,'play',true),addIcon(a,'queue',true));}accountList.append(row);}accountMore.hidden=!accountPage;}
    async function loadAccount(kind,playlist='',append=false){if(!accountConnected||accountBusy||pending)return;if(apiBlocked){retryLibrary=[kind,playlist,append];return;}accountBusy=true;accountButtons();const g=++accountGeneration;if(!append){accountRows=[];accountPage='';accountKind=kind;accountPlaylist=playlist;renderAccount();}accountTell('Загрузка…');for(const id of ['onlinePlaylists','onlineOpenPlaylists'])byId(id).setAttribute('aria-pressed',String(kind==='playlists'||kind==='items'));for(const id of ['onlineLikes','onlineOpenLikes'])byId(id).setAttribute('aria-pressed',String(kind==='likes'));try{let data=await catalogue.library({kind,playlist,page:append?accountPage:'',isCurrent:()=>g===accountGeneration&&accountConnected});if(!data||g!==accountGeneration||!accountConnected)return;if(kind==='likes'){let pages=0;const seen=new Set();data.rows=catalogueApi.musicLikes(data.rows);while(!data.rows.length&&data.nextPageToken&&pages++<2&&!seen.has(data.nextPageToken)){seen.add(data.nextPageToken);data=await catalogue.library({kind,page:data.nextPageToken,isCurrent:()=>g===accountGeneration&&accountConnected});if(!data||g!==accountGeneration||!accountConnected)return;data.rows=catalogueApi.musicLikes(data.rows);}}libraryLoaded=true;accountKind=kind;accountPlaylist=playlist;accountRows=mergePage(accountRows,data.rows,append);accountPage=accountRows.length<RESULT_LIMIT?data.nextPageToken:'';renderAccount();accountTell(accountRows.length?(accountRows.length===RESULT_LIMIT?'Достигнут предел отображения.':''):kind==='likes'?'На загруженных страницах нет музыкальных лайков.':'Нет доступных результатов.');}catch(e){if(g===accountGeneration){if(expired(e)){clearAccount();accountTell('Сеанс Google истёк. Подключите аккаунт заново.');}else if(blockApi(e)){retryLibrary=[kind,playlist,append];}else accountTell(String(e?.message||e));}}finally{accountBusy=false;accountButtons();flushQuery();}}
    byId('onlineConnect').onclick=connect;byId('onlineDisconnect').onclick=disconnect;byId('onlinePlaylists').onclick=()=>loadAccount('playlists');byId('onlineLikes').onclick=()=>loadAccount('likes');accountMore.onclick=()=>loadAccount(accountKind,accountPlaylist,true);accountButtons();
    function flushQuery(){if(requestedLibrary&&accountConnected&&!accountBusy&&!pending&&view.classList.contains('active')){const kind=requestedLibrary;requestedLibrary=null;void loadAccount(kind);return;}if(requestedQuery!==null&&accountConnected&&!apiBlocked&&!accountBusy&&!pending&&view.classList.contains('active')){const q=requestedQuery;requestedQuery=null;byId('onlineQuery').value=q;void search();}}
    root.ZmOnline.submitQuery=value=>{const q=String(value||'').trim().slice(0,180);if(!q)return;filterMenu.open=false;emptyHint.hidden=true;if(libraryMode){libraryMode=false;library.open=false;requestedLibrary=null;overviewMode=true;catalogueMode='all';for(const [key,b] of filterButtons)b.setAttribute('aria-pressed',String(key==='all'));setDiscoveryMode('videos',false);}byId('onlineQuery').value=q;syncLibraryLayout();if(discoveryMode!=='videos'){void searchDiscovery(q);return;}if(pending&&q===inFlightQuery){requestedQuery=null;return;}requestedQuery=q;if(accountConnected&&!apiBlocked){if(accountStatus.textContent==='Вход выполнен.')accountTell('');tell(accountBusy||pending?'Поиск в очереди…':'Поиск…');}flushQuery();};
    async function search(append=false){
      if(pending||accountBusy||!accountConnected||apiBlocked)return;
      if(append&&!nextToken)return;
      const query=append?lastQuery:byId('onlineQuery').value.trim();
      if([...query].length>180){tell('Запрос не должен превышать 180 символов.');return;}
      if(!query){tell('Введите запрос.');return;}
      if(!append){if(accountStatus.textContent==='Вход выполнен.')accountTell('');overviewSerial++;overviewArtist=null;results=[];nextToken='';lastQuery=query;renderResults();}pending=new AbortController();inFlightQuery=query;retry.disabled=true;const g=++generation,usedPage=append?nextToken:'';
      byId('onlineSearchButton').disabled=more.disabled=true;tell('Поиск…');
      try{
        const data=await catalogue.search({query,page:usedPage,isCurrent:()=>g===generation&&accountConnected});if(!data||g!==generation)return;
        results=mergePage(results,data.rows,append);lastQuery=query;nextToken=results.length<RESULT_LIMIT?data.nextPageToken:'';
        renderResults();if(!append&&overviewMode)void findOverviewArtist(query);tell(results.length?`Результатов: ${results.length}${results.length===RESULT_LIMIT?' · уточните запрос для других результатов':''}`:'Ничего не найдено.');
      }catch(e){if(g===generation){if(expired(e)){clearAccount();accountButtons();accountTell('Сеанс Google истёк. Подключите аккаунт заново.');}else if(blockApi(e)){if(requestedQuery===null)requestedQuery=query;}else tell(String(e?.message||e));}}
      finally{if(g===generation){pending=null;inFlightQuery=null;retry.disabled=accountBusy;byId('onlineSearchButton').disabled=more.disabled=false;flushQuery();}}
    }
    const suggestions=el('div','','zm-online-suggestions online-genre-grid');suggestions.setAttribute('aria-label','Жанры');
    // Genre shortcuts removed from the filter menu; genres can be typed in the normal search.
    suggestions.hidden=true;
    byId('onlineForm').after(suggestions);
    const filters=el('div','','zm-online-suggestions online-catalogue-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Тип музыкальных видео');
    const filterButtons=[];for(const [mode,label] of [['all','Все'],['releases','Релизы (Topic)'],['other','Другие видео']]){const b=el('button',label,'btn');b.type='button';b.setAttribute('aria-pressed',String(mode===catalogueMode));b.onclick=()=>{catalogueMode=mode;for(const [key,btn] of filterButtons)btn.setAttribute('aria-pressed',String(key===mode));renderResults();};filterButtons.push([mode,b]);filters.append(b);}
    const music=el('button','Открыть YouTube Music','btn online-external-link');music.type='button';music.title='Открыть оригинальный каталог в браузере или приложении YouTube Music';music.onclick=async()=>{filterMenu.open=false;const q=((byId('searchInput')||byId('q'))?.value||byId('onlineQuery').value||lastQuery).trim();try{if(mobile)await native('openMusic',{query:q.slice(0,180)});else if(root.__TAURI__?.core?.invoke)await root.__TAURI__.core.invoke('open_url',{url:musicSearchURL(q)});else throw Error('Нужна установленная версия приложения.');}catch(e){tell(String(e?.message||e));}};addIcon(music,'external');filters.append(music);const filterMenu=el('details','','online-filter-menu');const filterSummary=el('summary','Фильтры','btn');addIcon(filterSummary,'filter');filterMenu.append(filterSummary,filters);const genreFilters=el('div','','online-genre-filters');suggestions.before(genreFilters);genreFilters.append(suggestions,filterMenu);
    const smartLabel=el('label','','online-smart-wave'),smartToggle=el('input');smartToggle.type='checkbox';smartToggle.id='onlineSmartWave';smartToggle.checked=smartEnabled;smartToggle.onchange=()=>setSmart(smartToggle.checked);smartToggle.setAttribute('role','switch');const smartControl=el('span','','zm-toggle-control');const smartTrack=el('span','','zm-toggle-track');smartTrack.setAttribute('aria-hidden','true');smartControl.append(smartToggle,smartTrack);smartLabel.append(smartControl,el('span','Волна по моим вкусам'));smartLabel.title='Для новых волн: любимые артисты локальной библиотеки и недавние треки на этом устройстве. История до 7 дней; отключение очищает её.';const smartHint=el('small','История за 7 дней. При отключении очищается.','online-note');const smartOptions=el('div','','online-smart-options');smartOptions.append(smartLabel,smartHint);const toolbar=el('div','','online-toolbar zm-panel');toolbar.append(smartOptions,view.querySelector('.online-library-links'));genreFilters.after(toolbar);addIcon(byId('onlineOpenPlaylists'),'queue');addIcon(byId('onlineOpenLikes'),'heart');
    // One search field; catalogue metadata and video results remain separate.
    const discoveryBar=el('div','','zm-online-suggestions online-discovery-tabs');discoveryBar.setAttribute('role','group');discoveryBar.setAttribute('aria-label','Раздел музыкального поиска');
    const discoveryPanel=el('div','','online-discovery-panel');discoveryPanel.hidden=true;
    const discoveryHint=el('p','Каталог iTunes · поиск воспроизведения в YouTube.','online-note');
    const discoveryStatus=el('p','','online-note');discoveryStatus.setAttribute('role','status');
    const discoveryList=el('div','','online-discovery-list'),discoveryHeading=el('div','','online-discovery-heading');discoveryPanel.append(discoveryHint,discoveryHeading,discoveryStatus,discoveryList);
    const videoSection=byId('onlineResultSection'),genreBar=suggestions;
    const discoveryButtons=[];const overviewButton=el('button','Все','btn');overviewButton.type='button';overviewButton.setAttribute('aria-label','Все результаты');overviewButton.onclick=()=>{overviewMode=true;catalogueMode='all';for(const [key,b] of filterButtons)b.setAttribute('aria-pressed',String(key==='all'));setDiscoveryMode('videos',false);const q=byId('onlineQuery').value.trim();if(q)root.ZmOnline.submitQuery(q);};discoveryBar.append(overviewButton);
    for(const [key,label] of [['videos','Клипы'],['tracks','Треки'],['albums','Альбомы'],['artists','Исполнители']]){const b=el('button',label,'btn');b.type='button';b.onclick=()=>{overviewMode=false;if(key==='videos'){catalogueMode='other';for(const [mode,btn] of filterButtons)btn.setAttribute('aria-pressed',String(mode===catalogueMode));}setDiscoveryMode(key,true);if(key==='videos'){const q=byId('onlineQuery').value.trim();if(q)root.ZmOnline.submitQuery(q);else renderResults();}};discoveryButtons.push([key,b]);addIcon(b,{videos:'video',tracks:'note',albums:'disc',artists:'artist'}[key]);discoveryBar.append(b);}
    byId('onlineForm').after(discoveryBar);toolbar.after(discoveryPanel);
    function updateDiscoveryButtons(){for(const [key,b] of discoveryButtons)b.setAttribute('aria-pressed',String(key===discoveryMode));discoveryBar.setAttribute('aria-busy',String(discoveryBusy));}
    function resetDiscovery(){filterMenu.open=false;overviewMode=true;overviewArtist=null;overviewSerial++;catalogueMode='all';discoveryPage=null;discoveryStack=[];discoverySerial++;discoveryBusy=false;discoveryResults=[];discoveryQuery='';discoveryMode='videos';renderDiscovery();}
    function renderDiscovery(){const metadata=discoveryMode!=='videos';discoveryPanel.hidden=!metadata;genreFilters.hidden=metadata;filterMenu.hidden=metadata;filters.hidden=metadata;smartOptions.hidden=metadata;genreBar.hidden=true;videoSection.hidden=metadata||(!results.length&&!nextToken&&!(overviewMode&&overviewArtist));const empty=byId('onlineFilterEmpty');if(empty)empty.hidden=metadata||!(results.length&&!catalogueRows(results,catalogueMode).length);updateDiscoveryButtons();syncLibraryLayout();discoveryList.replaceChildren();discoveryHeading.replaceChildren();if(!metadata)return;
      if(discoveryPage){const back=el('button','‹ Назад','btn');back.type='button';back.onclick=()=>{discoverySerial++;discoveryBusy=false;const old=discoveryStack.pop();discoveryPage=old?.page||null;discoveryResults=old?.rows||[];discoveryStatus.textContent='';renderDiscovery();};const label=el('strong',discoveryPage.title);discoveryHeading.append(back,label);if(discoveryPage.header){const h=discoveryPage.header;const meta=el('small',[h.artist,h.year,h.genre].filter(Boolean).join(' · '),'online-note online-release-meta');if(meta.textContent)discoveryHeading.append(meta);const url=localArtwork(h);if(url){const art=el('img','','online-release-art');art.alt='Обложка из локальной библиотеки';art.src=url;art.onerror=()=>art.remove();discoveryHeading.insertBefore(art,label);}}if(discoveryPage.header?.kind==='album'&&discoveryResults.length){const play=el('button','Играть релиз','btn');play.type='button';play.disabled=albumBusy;play.onclick=()=>void playAlbum();discoveryHeading.append(addIcon(play,'play'));}if(discoveryPage.retry){const retry=el('button','Повторить','btn');retry.type='button';retry.onclick=discoveryPage.retry;discoveryHeading.append(retry);}}
      for(const row of discoveryResults){const card=el('article','','online-discovery-row zm-panel'),info=el('div','','online-info'),title=el('strong',row.title),desc=el('small',[row.artist,row.album,row.year,row.genre,durationLabel(row.duration)].filter(Boolean).join(' · ')),action=el('button','Найти в YouTube','btn');title.title=row.title;desc.title=desc.textContent;action.type='button';action.onclick=()=>{overviewMode=true;catalogueMode='all';for(const [key,b] of filterButtons)b.setAttribute('aria-pressed',String(key==='all'));setDiscoveryMode('videos',false);byId('onlineQuery').value=row.youtubeQuery;const global=byId('searchInput')||byId('q');if(global)global.value=row.youtubeQuery;root.ZmOnline.submitQuery(row.youtubeQuery);};info.append(title,desc);
        if(row.kind!=='artist'){const art=el('span','♪','online-discovery-art');art.setAttribute('aria-hidden','true');let url=null;try{url=localArtwork(row);}catch{}if(url){const img=el('img');img.alt='';img.src=url;img.onerror=()=>{art.replaceChildren('♪');art.removeAttribute('title');};art.title='Обложка из локальной библиотеки';art.replaceChildren(img);}if(row.kind==='album'||(row.kind==='track'&&row.albumId&&row.album)){art.setAttribute('role','button');art.setAttribute('tabindex','0');art.removeAttribute('aria-hidden');art.setAttribute('aria-label','Открыть релиз');art.title='Открыть релиз';const openAlbum=()=>openDiscoveryPage(row.kind==='album'?row:{...row,id:`itunes:${row.albumId}`,kind:'album',title:row.album},false);art.onclick=openAlbum;art.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openAlbum();}};}card.append(art);}
        card.append(info,action);
        if(row.kind==='album'||row.kind==='artist'){const details=el('button',row.kind==='album'?'Треклист':'Релизы','btn');details.type='button';details.onclick=()=>openDiscoveryPage(row,false);card.append(details);}
        if(row.genre||row.artist||row.kind==='artist'){const related=el('button','Похожее','btn');related.type='button';related.title='Поиск песен по жанру или исполнителю';related.onclick=()=>openDiscoveryPage(row,true);card.append(related);}
        if(row.genre){const artists=el('button','Артисты жанра','btn');artists.type='button';artists.title='Исполнители с найденными песнями того же жанра (iTunes)';artists.onclick=()=>openDiscoveryPage(row,'artists');card.append(artists);}
        discoveryList.append(card);}
    }
    let releaseBusy=false,albumBusy=false;
    async function playAlbum(){
      const page=discoveryPage,tracks=discoveryResults.slice();if(albumBusy||!accountConnected||!page?.header||page.header.kind!=='album'||!tracks.length||roomActive())return;
      const serial=discoverySerial,session=accountGeneration,current=()=>serial===discoverySerial&&session===accountGeneration&&page===discoveryPage&&view.classList.contains('active')&&accountConnected;
      albumBusy=true;renderDiscovery();discoveryStatus.textContent='Ищем доступные версии треков в YouTube…';
      const start=matched=>{if(!current()||!matched.length||roomActive())return;cancelWave();queue=matched.slice();shuffle=false;repeat=0;renderQueue();open(0,false,true);};
      try{const q=[page.header.artist,page.header.title].filter(Boolean).join(' ').slice(0,180);const data=await catalogue.search({query:q,isCurrent:current});if(!data||!current())return;
        const {matched,missing}=catalogueApi.albumVideoMatches(tracks,[...results,...data.rows]);
        discoveryStatus.textContent=`Найдено однозначных совпадений: ${matched.length} из ${tracks.length}.`;
        if(!missing.length&&matched.length){start(matched);return;}
        if(matched.length){root.ZmStudioDialog?.('Найдены не все треки',({d,body,button})=>{body.append(el('p',`Совпало ${matched.length} из ${tracks.length} треков. Остальные не найдены однозначно.`));button('Играть найденные',()=>{d.close();start(matched);});button('Отмена',()=>d.close());});}
      }catch(e){if(current())discoveryStatus.textContent=String(e?.message||e);}
      finally{albumBusy=false;if(view.classList.contains('active')&&discoveryMode!=='videos')renderDiscovery();}
    }
    async function openRelease(track,original){
      if(releaseBusy||!accountConnected||frame!==original)return;releaseBusy=true;
      const nav=navigationSerial,current=()=>accountConnected&&frame===original&&navigationSerial===nav;
      try{const query=[track.channel.replace(/\s+-\s+Topic$/i,''),track.title].join(' ').slice(0,180);
        const data=await discovery.search({query,type:'tracks',isCurrent:current});if(!data||!current())return;
        const album=catalogueApi.resolveRelease(track,data.rows);
        navigateTo('online');if(!accountConnected||frame!==original)return;
        if(album){setDiscoveryMode('albums',false);await openDiscoveryPage(album,false);}
        else{setDiscoveryMode('tracks',false);byId('onlineQuery').value=query;const global=byId('searchInput')||byId('q');if(global)global.value=query;discoveryResults=data.rows;discoveryStatus.textContent='Однозначный релиз не найден. Выберите запись из каталога iTunes.';renderDiscovery();}
      }catch(e){if(current())root.ZmStudioDialog?.('Релиз трека',({d,body,button})=>{body.append(el('p',String(e?.message||e)));button('Закрыть',()=>d.close());});}
      finally{releaseBusy=false;}
    }
    async function openDiscoveryPage(row,related,retry=false){
      if(!accountConnected||discoveryMode==='videos'||!view.classList.contains('active'))return;
      if(!retry)discoveryStack.push({page:discoveryPage,rows:discoveryResults});
      const serial=++discoverySerial;discoveryBusy=true;discoveryResults=[];discoveryPage={title:related==='artists'?'Артисты жанра: '+row.genre:related?'Похожее по жанру / артисту: '+row.title:row.title};discoveryStatus.textContent='Загрузка…';renderDiscovery();
      const current=()=>serial===discoverySerial&&accountConnected&&view.classList.contains('active');
      try{const data=await (related==='artists'?discovery.genreArtists({row,isCurrent:current}):related?discovery.related({row,isCurrent:current}):discovery.details({row,isCurrent:current}));if(!data||!current())return;discoveryResults=data.rows;discoveryPage.header=data.header||null;discoveryStatus.textContent=related==='artists'?'Исполнители из найденных песен жанра «'+data.query+'» · не персональные рекомендации.':related?'Подборка по запросу «'+data.query+'» · не персональные рекомендации.':discoveryResults.length?'Доступные записи (до 100)':'Нет доступных записей.';if(!discoveryResults.length&&related)discoveryStatus.textContent+=' Нет результатов.';}
      catch(e){if(current()){discoveryStatus.textContent=String(e?.message||e);discoveryPage.retry=()=>openDiscoveryPage(row,related,true);}}
      finally{if(current()){discoveryBusy=false;renderDiscovery();}}
    }
    function setDiscoveryMode(mode,run){filterMenu.open=false;overviewSerial++;overviewArtist=null;if(!['videos','tracks','albums','artists'].includes(mode))return;libraryMode=false;library.open=false;requestedLibrary=null;discoveryPage=null;discoveryStack=[];discoverySerial++;discoveryBusy=false;discoveryMode=mode;discoveryResults=[];discoveryQuery='';discoveryStatus.textContent='';renderDiscovery();if(run&&mode!=='videos'){const q=byId('onlineQuery').value.trim();if(q)void searchDiscovery(q);}}
    async function searchDiscovery(q){if(discoveryMode==='videos'||!accountConnected||!view.classList.contains('active'))return;if(discoveryBusy&&q===discoveryQuery&&!discoveryPage)return;discoveryPage=null;discoveryStack=[];const serial=++discoverySerial,type=discoveryMode;discoveryBusy=true;discoveryQuery=q;discoveryResults=[];discoveryStatus.textContent='Поиск…';renderDiscovery();const current=()=>serial===discoverySerial&&type===discoveryMode&&accountConnected&&view.classList.contains('active');try{const data=await discovery.search({query:q,type,isCurrent:current});if(!data||!current())return;discoveryResults=data.rows;discoveryStatus.textContent=discoveryResults.length?'':'Ничего не найдено.';}catch(e){if(current())discoveryStatus.textContent=String(e?.message||e);}finally{if(current()){discoveryBusy=false;renderDiscovery();}}}
    // 0.5.8: one content surface, shared compact navigation and actions.
    const libraryLinks=view.querySelector('.online-library-links');
    const navRow=el('div','','online-nav-row');discoveryBar.before(navRow);navRow.append(libraryLinks,toolbar);
    const waveActions=el('div','','online-wave-actions');waveActions.append(waveButton,accountWave);toolbar.prepend(waveActions);
    waveButton.setAttribute('aria-label','▶ Волна из результатов');waveButton.textContent='Моя волна';addIcon(waveButton,'play');
    accountWave.setAttribute('aria-label','▶ Волна из списка');accountWave.textContent='Моя волна';addIcon(accountWave,'play');
    filterSummary.setAttribute('aria-label','Фильтры и действия');filterSummary.title='Фильтры и действия';filterSummary.classList.add('online-icon-button');for(const n of [...filterSummary.childNodes])if(n.nodeType===3)n.remove();
    // Existing controls are moved to the menu, not reimplemented.
    const menuBody=el('div','','online-filter-body');filterMenu.append(menuBody);menuBody.append(discoveryBar,filters,smartOptions,exportButton,importButton);
    toolbar.append(filterMenu);genreFilters.hidden=true;
    if(mobile){navRow.append(filterMenu,waveActions);toolbar.hidden=true;}
    const emptyHint=el('p','Введите название трека или исполнителя либо откройте лайки и плейлисты.','online-note online-empty-hint');emptyHint.hidden=true;navRow.after(emptyHint);
    const profileMenu=view.querySelector('.online-profile-menu');
    const closeMenus=e=>{if(!profileMenu.contains(e.target))profileMenu.open=false;if(!filterMenu.contains(e.target))filterMenu.open=false;};
    document.addEventListener('click',closeMenus);
    profileMenu.addEventListener('toggle',()=>{if(profileMenu.open)filterMenu.open=false;});
    filterMenu.addEventListener('toggle',()=>{if(filterMenu.open)profileMenu.open=false;});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){profileMenu.open=false;filterMenu.open=false;}});

    accountActions.hidden=true;library.querySelector('summary').classList.add('online-library-summary');
    view.querySelector('.online-head h2').textContent='Онлайн-библиотека';
    byId('onlineOpenLikes').querySelector('svg')?.setAttribute('aria-hidden','true');
    // Stream form lives in settings, outside the online library.
    function syncLibraryLayout(){
      view.dataset.onlineSection=libraryMode?'account':discoveryMode;
      library.hidden=!libraryMode;library.open=libraryMode;
      overviewButton.setAttribute('aria-pressed',String(!libraryMode&&overviewMode&&discoveryMode==='videos'));for(const [key,b] of discoveryButtons)b.setAttribute('aria-pressed',String(!libraryMode&&key===discoveryMode&&(key!=='videos'||!overviewMode)));
      if(!libraryMode)for(const id of ['onlinePlaylists','onlineLikes','onlineOpenPlaylists','onlineOpenLikes'])byId(id).setAttribute('aria-pressed','false');
      videoSection.hidden=libraryMode||discoveryMode!=='videos'||(!results.length&&!nextToken&&!(overviewMode&&overviewArtist));
      discoveryPanel.hidden=libraryMode||discoveryMode==='videos';
      genreFilters.hidden=true;filterMenu.hidden=false;filters.hidden=libraryMode||discoveryMode!=='videos'||!overviewMode;suggestions.hidden=true;
      smartOptions.hidden=false;discoveryBar.hidden=false;
      emptyHint.hidden=!mobile||libraryMode||discoveryMode!=='videos'||!!lastQuery||!!requestedQuery||!!inFlightQuery||!!results.length;
    }
    renderDiscovery();
    const filterEmpty=el('p','В загруженных результатах нет видео этого типа. Выберите другой фильтр или загрузите ещё.','online-note');filterEmpty.id='onlineFilterEmpty';filterEmpty.hidden=true;list.before(filterEmpty);

    byId('onlineForm').onsubmit=e=>{e.preventDefault();root.ZmOnline.submitQuery(byId('onlineQuery').value);};more.onclick=()=>search(true);
    byId('onlinePlayAll').onclick=()=>{for(let i=0;i<queue.length;i++)if(open(i,false,true))return;tell('Нет доступных треков в очереди.');};byId('onlinePlayerTest').onclick=()=>{cancelWave();openTrack({id:'M7lc1UVf-VE',title:'Тестовый ролик YouTube',channel:'YouTube Developers'});if(frame)tell('Тестовый ролик из документации YouTube. Нажмите ▶. Если появится ошибка 153, сообщите номер ошибки и платформу.');};
    const addLocalButton=el('button','Добавить локальный трек','btn');addLocalButton.type='button';addLocalButton.onclick=chooseLocal;byId('onlineClear').before(addIcon(addLocalButton,'queue',true));
    byId('onlineClear').onclick=()=>{if(!root.ZmTogether?.isGuest?.())endSession();};
    renderQueue();if(view.classList.contains('active'))void restore();
  });
})(typeof window==='object'?window:globalThis);
