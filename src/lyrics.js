/* Optional local LRC / Enhanced LRC and TXT. No network requests. */
(() => {
  'use strict';
  const stamp = '(\\d{1,4}):(\\d{2})(?:[.:](\\d{1,3}))?';
  const seconds = (m,s,f='') => Number(m)*60+Number(s)+Number('0.'+(f||'0'));
  function parse(raw) {
    if(typeof raw!=='string'||raw.length>131072)return [];
    const offset=Number(raw.match(/\[offset\s*:\s*([+-]?\d+)\]/i)?.[1]||0)/1000;
    const lines=[];
    for(const row of raw.split(/\r?\n/)){
      const times=[...row.matchAll(new RegExp('\\['+stamp+'\\]','g'))];if(!times.length)continue;
      const body=row.replace(new RegExp('\\['+stamp+'\\]','g'),'');
      const marks=[...body.matchAll(new RegExp('<'+stamp+'>','g'))];
      const first=seconds(...times[0].slice(1));
      for(const match of times){
        const start=seconds(...match.slice(1));const words=[];
        const relative=m=>Math.max(0,Math.round((start+seconds(...m.slice(1))-first+offset)*1000)/1000);
        if(marks.length){if(marks[0].index>0)words.push({at:Math.max(0,start+offset),end:relative(marks[0]),text:body.slice(0,marks[0].index)});
          marks.forEach((m,i)=>{const text=body.slice(m.index+m[0].length,marks[i+1]?.index??body.length);if(text)words.push({at:relative(m),end:marks[i+1]?relative(marks[i+1]):null,text});});}
        const last=marks[marks.length-1];const end=last&&!body.slice(last.index+last[0].length).trim()?relative(last):null;
        lines.push({at:Math.max(0,start+offset),end,text:body.replace(new RegExp('<'+stamp+'>','g'),''),words});
      }
    }
    lines.sort((a,b)=>a.at-b.at);
    lines.forEach((line,i)=>{const next=lines[i+1]?.at;for(const w of line.words){if(w.end===null)w.end=Math.max(w.at,Math.min(next??w.at+.6,w.at+.8));}if(line.end!==null)line.end=Math.max(line.at,line.end);});return lines;
  }
  function indexAt(lines, time){let a=0,b=lines.length;while(a<b){const m=(a+b)>>1;if(lines[m].at<=time)a=m+1;else b=m;}return a-1;}
  function lineProgress(lines,i,time,duration){const line=lines[i];if(!line)return 0;const next=lines[i+1]?.at;const end=line.end??(next>line.at?next:(Number.isFinite(duration)&&duration>line.at?duration:line.at+4));return Math.max(0,Math.min(1,(time-line.at)/Math.max(.02,end-line.at)));}
  function plainText(raw){return typeof raw==='string'&&raw.length<=131072&&!parse(raw).length?raw.trim():'';}
  window.ZmLrc={parse,indexAt,plainText,lineProgress};
  const root=document.getElementById('lyricsMount');if(!root)return;
  const words={ru:['Текст песни','Загрузить LRC / TXT','Убрать текст','Добавь LRC с таймкодами или обычный TXT','Файл пустой или слишком большой','Не удалось сохранить файл'],en:['Lyrics','Load LRC / TXT','Remove lyrics','Add an LRC or TXT file','Empty file or file too large','Could not save file'],uk:['Текст пісні','Завантажити LRC / TXT','Видалити текст','Додай файл LRC або TXT','Файл порожній або завеликий','Не вдалося зберегти файл'],de:['Liedtext','LRC / TXT laden','Liedtext entfernen','LRC- oder TXT-Datei hinzufügen','Datei leer oder zu groß','Datei konnte nicht gespeichert werden'],es:['Letra','Cargar LRC / TXT','Quitar letra','Añade un archivo LRC o TXT','Archivo vacío o demasiado grande','No se pudo guardar el archivo']};
  const tr=i=>(words[window.ZmI18n?.lang]||words.ru)[i];
  root.setAttribute('data-i18n-ignore','');
  // Top-layer dialog: independent of the player's clipped/animated stage.
  const dialog=document.createElement('dialog');dialog.id='zmLyricsScreen';dialog.setAttribute('aria-label',tr(0));dialog.setAttribute('data-i18n-ignore','');
  dialog.innerHTML=`<div class="zm-lyrics-surface"><header class="zm-lyrics-header"><button type="button" class="zm-lyr-icon zm-lyrics-close" aria-label="Закрыть">‹</button><button type="button" class="zm-lyrics-cover zm-panel" aria-label="Открыть исполнителя" disabled></button><div class="zm-lyrics-meta"><strong></strong><small></small></div><button type="button" class="zm-lyr-icon zm-lyrics-options" aria-label="Настройки текста" aria-expanded="false">⋯</button></header><div class="zm-lyrics-tools" hidden><button type="button" class="btn zm-lyrics-load"></button><button type="button" class="btn zm-lyrics-remove"></button><input type="file" accept=".lrc,.txt,text/plain" hidden></div><div class="zm-lyrics-text" tabindex="0"></div><small class="zm-lyrics-status" role="status"></small><footer class="zm-lyrics-footer"><button type="button" class="zm-lyr-icon zm-lyrics-play" aria-label="Воспроизвести / пауза">▶</button><span class="zm-lyrics-clock">0:00</span><input class="zm-lyrics-seek" type="range" min="0" max="1000" value="0" aria-label="Перемотка"><span class="zm-lyrics-duration">0:00</span><button type="button" class="zm-lyrics-follow btn" hidden>К текущей строке</button></footer></div>`;
  document.body.append(dialog);
  const q=s=>dialog.querySelector(s),file=q('input[type=file]'),load=q('.zm-lyrics-load'),remove=q('.zm-lyrics-remove'),text=q('.zm-lyrics-text'),status=q('.zm-lyrics-status'),tools=q('.zm-lyrics-tools'),options=q('.zm-lyrics-options'),seek=q('.zm-lyrics-seek'),play=q('.zm-lyrics-play'),follow=q('.zm-lyrics-follow');
  let track=null, lines=[], plain='', time=0, shown=-2, enabled=false, raf=0, manualUntil=0, clock=null, lastMeta={}, activeWords=[], lastClock='',duration=0,fitRaf=0;
  const key=id=>'zm_lrc_'+id;
  function readImported(id){try{return id?localStorage.getItem(key(id))||'':'';}catch{return '';}}
  const motion=()=>!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&!document.body.classList.contains('no-motion')&&!document.body.classList.contains('lite');
  const fmt=t=>`${Math.floor(Math.max(0,t||0)/60)}:${String(Math.floor(Math.max(0,t||0)%60)).padStart(2,'0')}`;
  function labels(){dialog.setAttribute('aria-label',tr(0));load.textContent=tr(1);remove.textContent=tr(2);load.disabled=!track;remove.disabled=!lines.length&&!plain;}
  function setTools(open){tools.hidden=!open;options.setAttribute('aria-expanded',String(open));}
  function center(i,smooth){if(i<0)return;const row=text.children[i];if(!row)return;text.scrollTo({top:Math.max(0,row.offsetTop-(text.clientHeight-row.offsetHeight)*.37),behavior:smooth&&motion()?'smooth':'instant'});}
  function fitLines(){fitRaf=0;if(!enabled||!text.clientWidth)return;for(const row of text.querySelectorAll('.zm-lyric-line,.zm-lyric-plain')){row.style.removeProperty('--line-size');const inner=row.querySelector('.zm-lyric-content');if(!inner)continue;const width=row.clientWidth-12,full=inner.getBoundingClientRect().width,base=parseFloat(getComputedStyle(row).fontSize);if(full>width&&width>0)row.style.setProperty('--line-size',`${Math.max(12,Math.floor(base*width/full*10)/10)}px`);}}
  function scheduleFit(){if(enabled&&!fitRaf)fitRaf=requestAnimationFrame(fitLines);}
  if(typeof ResizeObserver==='function')new ResizeObserver(scheduleFit).observe(text);
  document.fonts?.ready.then(scheduleFit);
  function contentFor(row){const content=document.createElement('span');content.className='zm-lyric-content';row.append(content);return content;}
  function rebuild(){shown=-2;activeWords=[];text.replaceChildren();text.classList.toggle('timed',!!lines.length);if(!lines.length){const row=document.createElement('div');row.className='zm-lyric-empty';if(plain){for(const line of plain.split(/\r?\n/)){const part=document.createElement('div');part.className='zm-lyric-plain';contentFor(part).textContent=line||' ';row.append(part);}}else row.textContent=tr(3);text.append(row);setTools(!plain);scheduleFit();return;}
    const frag=document.createDocumentFragment();lines.forEach((line,i)=>{const row=document.createElement('button');row.type='button';row.className='zm-lyric-line';row.dataset.line=String(i);const content=contentFor(row);if(line.words.length){for(const w of line.words){const span=document.createElement('span');span.className='zm-lyric-fragment';span.textContent=w.text;content.append(span);}}else{const span=document.createElement('span');span.className='zm-lyric-fragment';span.textContent=line.text||'· · ·';content.append(span);}row.onclick=()=>{if(globalThis.ZmTogether?.isGuest())return;clock?.seek?.(line.at);manualUntil=0;follow.hidden=true;};frag.append(row);});text.append(frag);scheduleFit();}
  function draw(force=false){if(!enabled)return;const i=indexAt(lines,time);const line=lines[i];const gap=!!line&&line.end!==null&&time>=line.end;const active=gap?-1:i;
    if(force||active!==shown){const previous=shown;shown=active;activeWords=[];if(lines.length){Array.from(text.children).forEach((row,j)=>{row.classList.toggle('current',j===active);row.classList.toggle('past',j<=i&&j!==active);row.classList.toggle('near',Math.abs(j-i)<=1);});if(active>=0){activeWords=Array.from(text.children[active].querySelectorAll('.zm-lyric-fragment'));if(force||performance.now()>=manualUntil)center(active,!force&&Math.abs(active-previous)<=1);}}}
    if(active>=0){const apply=(node,value)=>{if(!node)return;const percent=`${Math.round(value*100)}%`;if(node.style.getPropertyValue('--sung')!==percent)node.style.setProperty('--sung',percent);node.style.setProperty('--glow',String(Math.round(value*65)/100));};if(line.words.length){line.words.forEach((w,j)=>apply(activeWords[j],Math.max(0,Math.min(1,(time-w.at)/Math.max(.02,w.end-w.at)))));}else apply(activeWords[0],lineProgress(lines,i,time,duration));}}

  function meta(m={}){if(lastMeta.title===m.title&&lastMeta.artist===m.artist&&lastMeta.cover===m.cover)return;lastMeta=m;const cover=q('.zm-lyrics-cover');cover.disabled=!m.artist;cover.title=m.artist||'';cover.replaceChildren();if(m.cover){const img=document.createElement('img');img.src=m.cover;img.alt='';cover.append(img);}else cover.textContent='♪';q('.zm-lyrics-meta strong').textContent=m.title||'Текст песни';q('.zm-lyrics-meta strong').title=m.title||'';q('.zm-lyrics-meta small').textContent=m.artist||'';}
  function setTrack(id,m){if(m)meta(m);if(track===id)return;track=id;time=0;duration=0;status.textContent='';manualUntil=0;follow.hidden=true;const raw=readImported(id);lines=parse(raw);plain=plainText(raw);labels();if(enabled){rebuild();draw(true);}}
  function frame(){if(!enabled)return;const state=clock?.read?.();if(state){time=Number(state.time)||0;const dur=duration=Number.isFinite(state.duration)?Math.max(0,state.duration):0;seek.disabled=!dur||!!globalThis.ZmTogether?.isGuest();if(document.activeElement!==seek||!seek.matches(':active'))seek.value=dur?String(Math.round(time/dur*1000)):'0';const signature=[fmt(time),fmt(dur),state.playing].join('|');if(signature!==lastClock){lastClock=signature;q('.zm-lyrics-clock').textContent=fmt(time);q('.zm-lyrics-duration').textContent=fmt(dur);play.textContent=state.playing?'Ⅱ':'▶';}}draw();raf=requestAnimationFrame(frame);}
  function close(){enabled=false;cancelAnimationFrame(raf);raf=0;if(dialog.open)dialog.close();}
  function open(){if(dialog.open)return;dialog.showModal();enabled=true;manualUntil=0;follow.hidden=true;setTools(false);rebuild();const state=clock?.read?.();if(state){time=Number(state.time)||0;duration=Number(state.duration)||0;}draw(true);raf=requestAnimationFrame(frame);}
  dialog.addEventListener('close',()=>{if(dialog.open)return;enabled=false;cancelAnimationFrame(raf);raf=0;});q('.zm-lyrics-close').onclick=close;q('.zm-lyrics-cover').onclick=()=>{const name=window.ZmArtists?.artistNames(lastMeta.artist)?.[0]||lastMeta.artist;if(name&&clock?.artist){close();clock.artist(name);}};options.onclick=()=>setTools(tools.hidden);play.onclick=()=>clock?.toggle?.();seek.oninput=()=>{const d=Number(clock?.read?.()?.duration)||0;if(d&&!globalThis.ZmTogether?.isGuest())clock?.seek?.(Number(seek.value)/1000*d);};
  for(const evt of ['wheel','touchstart','pointerdown'])text.addEventListener(evt,()=>{manualUntil=performance.now()+6000;follow.hidden=!lines.length;},{passive:true});follow.onclick=()=>{manualUntil=0;follow.hidden=true;center(indexAt(lines,time),true);};
  function saveImported(id,raw){if(!id||typeof raw!=="string"||raw.length>131072||!raw.trim())return false;try{localStorage.setItem(key(id),raw);if(track===id){lines=parse(raw);plain=plainText(raw);labels();if(enabled){rebuild();draw(true);}}return true;}catch{return false;}}
  load.onclick=()=>file.click();
  file.onchange=async()=>{const f=file.files?.[0],id=track;file.value='';if(!id||!f)return;try{if(f.size>131072){status.textContent=tr(4);return;}const raw=window.ZmMusicArchive?.decodeText?window.ZmMusicArchive.decodeText(new Uint8Array(await f.arrayBuffer())):await f.text();if(!raw.trim()){status.textContent=tr(4);return;}if(!saveImported(id,raw)){status.textContent=tr(5);return;}if(track===id){status.textContent='';setTools(false);}}catch{status.textContent=tr(5);}};
  remove.onclick=()=>{if(!track)return;try{localStorage.removeItem(key(track));lines=[];plain='';labels();rebuild();draw(true);}catch{status.textContent=tr(5);}};
  window.addEventListener('zm-lang',()=>{labels();if(enabled){rebuild();draw(true);}});labels();
  window.ZmLyrics={saveImported,readImported,open,close,toggle:()=>enabled?close():open(),track:setTrack,bind(c){clock=c;},time(t){time=Number(t)||0;}};
})();
