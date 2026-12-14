/* Library likes and local text playlist migration. No network requests. */
(function(root){
  'use strict';
  const ID='zm-favorites', NAME='Лайки';
  const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е').replace(/[‐‑‒–—−]/g,'-').replace(/[‘’]/g,"'").replace(/[“”«»]/g,'"').replace(/\s+/gu,' ').trim();
  const artistKey=s=>norm(s).replace(/\s+(?:feat\.?|ft\.?|featuring|&|и)\s+/gu,',').split(/\s*[,;]\s*/u).filter(Boolean).sort().join(',');
  const pair=(a,t)=>JSON.stringify([artistKey(a),norm(t)]);
  function entries(text){
    const result=[];
    for(let line of String(text??'').replace(/^\uFEFF/,'').split(/\r\n|\n|\r/)){
      line=line.trim();
      if(!line||line.startsWith('#'))continue;
      line=line.replace(/^\d{1,6}[.)]\s+/u,'').trim();
      if(line)result.push(line);
    }
    return result;
  }
  function match(text,tracks,existing=[]){
    const index=new Map(),titles=new Map();
    const add=(map,key,id)=>{if(!map.has(key))map.set(key,new Set());map.get(key).add(id);};
    for(const t of tracks||[]){if(t?.id==null||!norm(t.title))continue;add(index,pair(t.artist,t.title),t.id);add(titles,norm(t.title),t.id);}
    const seen=new Set(existing),added=[],missing=[],ambiguous=[];let duplicates=0;
    const lines=entries(text);
    for(const line of lines){
      let hits=new Set(),hasSeparator=false;
      // A song title can contain a dash. Try all actual boundaries, not only the first.
      for(const m of line.matchAll(/\s+[-‐‑‒–—−]\s+|\t+|\s*\|\s*/gu)){
        hasSeparator=true;
        const a=line.slice(0,m.index).trim(),b=line.slice(m.index+m[0].length).trim();
        if(!a||!b)continue;
        for(const k of [pair(a,b),pair(b,a)])for(const id of index.get(k)||[])hits.add(id);
      }
      if(!hits.size&&!hasSeparator)hits=new Set(titles.get(norm(line))||[]);
      if(hits.size>1){ambiguous.push(line);continue;}
      if(!hits.size){missing.push(line);continue;}
      const id=hits.values().next().value;
      if(seen.has(id)){duplicates++;continue;}
      seen.add(id);added.push(id);
    }
    return {added,missing,ambiguous,duplicates,total:lines.length};
  }
  function decode(buffer){
    const b=new Uint8Array(buffer);
    if(b[0]===255&&b[1]===254)return new TextDecoder('utf-16le').decode(b);
    if(b[0]===254&&b[1]===255)return new TextDecoder('utf-16be').decode(b);
    try{return new TextDecoder('utf-8',{fatal:true}).decode(b);}catch{return new TextDecoder('windows-1251').decode(b);}
  }
  const tr=s=>root.ZmI18n?.t(s)||s;
  function report(result){
    root.ZmStudioDialog('Перенос плейлиста',({d,body,button})=>{
      const summary=document.createElement('div');summary.className='zm-likes-report';
      for(const [label,n] of [['Добавлено',result.added.length],['Уже в лайках или повторы',result.duplicates],['Не найдено',result.missing.length],['Неоднозначные совпадения',result.ambiguous.length]]){
        const p=document.createElement('p'),strong=document.createElement('strong');p.append(tr(label)+': ');strong.textContent=String(n);p.append(strong);summary.append(p);
      }
      body.append(summary);
      for(const [label,lines] of [['Не нашли трек',result.missing],['Неоднозначное совпадение',result.ambiguous]]){
        if(!lines.length)continue;
        const list=document.createElement('div');list.className='zm-likes-missing';list.dataset.i18nIgnore='';
        for(const line of lines){const p=document.createElement('p');p.textContent=tr(label)+': '+line;list.append(p);}body.append(list);
      }
      button('Закрыть',()=>d.close());
    });
  }
  function bindImport(input,button,tracks,getExisting,commit){
    button.onclick=()=>input.click();
    input.onchange=async()=>{
      const file=input.files?.[0];input.value='';if(!file)return;
      button.disabled=true;
      try{
        if(file.size>2*1024*1024)throw new Error('TXT больше 2 МБ');
        const text=decode(await file.arrayBuffer());
        if(text.includes('\0'))throw new Error('Не удалось прочитать TXT');
        const result=match(text,tracks(),getExisting());
        if(result.added.length&&await commit(result.added)===false)return;
        report(result);
      }catch(error){root.ZmStudioDialog('Ошибка переноса плейлиста',({d,body,button})=>{const p=document.createElement('p');p.textContent=tr(error.message||'Не удалось прочитать TXT');body.append(p);button('Закрыть',()=>d.close());});}
      finally{button.disabled=false;}
    };
  }
  function flash(){
    if(typeof document==='undefined'||document.body.matches('.no-motion,.lite')||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const backdrop=document.querySelector('body > .studio-light');
    const host=backdrop&&root.getComputedStyle(backdrop).display!=='none'?backdrop:document.body;
    host.querySelector(':scope > .zm-like-flash')?.remove();
    const el=document.createElement('div');el.className='zm-like-flash';el.setAttribute('aria-hidden','true');host.append(el);
    el.addEventListener('animationend',()=>el.remove(),{once:true});setTimeout(()=>el.remove(),2850);
  }
  function ensure(playlists,initial=[]){
    let p=playlists.find(x=>x.id===ID);
    if(!p){p={id:ID,name:NAME,trackIds:[...new Set(initial)]};playlists.unshift(p);}
    p.name=NAME;p.trackIds=Array.isArray(p.trackIds)?p.trackIds:[];return p;
  }
  function toggle(playlists,id,initial=[]){
    if(id==null)return false;
    const p=ensure(playlists,initial),adding=!p.trackIds.includes(id);
    p.trackIds=adding?[id,...p.trackIds]:p.trackIds.filter(x=>x!==id);
    return adding;
  }
  function mergeRemote(remote, changes={}) {
    const removed=new Set(changes.removed||[]), added=(changes.added||[]).filter(id=>!removed.has(id));
    return [...new Set([...added,...(remote||[]).filter(id=>!removed.has(id))])];
  }
  function migrateChanges(remote, local) {
    if(!Array.isArray(local))return {added:[],removed:[]};
    const old=new Set(remote||[]), current=new Set(local);
    return {added:local.filter(id=>!old.has(id)),removed:[...old].filter(id=>!current.has(id))};
  }
  function setChange(changes, id, liked) {
    const added=(changes.added||[]).filter(x=>x!==id),removed=(changes.removed||[]).filter(x=>x!==id);
    (liked?added:removed).unshift(id);return {added,removed};
  }
  function setLiked(playlists,id,liked){const p=ensure(playlists);if(liked&&!p.trackIds.includes(id))p.trackIds.unshift(id);else if(!liked)p.trackIds=p.trackIds.filter(x=>x!==id);return p;}
  const api={ID,NAME,match,entries,decode,ensure,bindImport,flash,toggle,mergeRemote,migrateChanges,setChange,setLiked};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ZmLikes=api;
})(typeof window==='object'?window:globalThis);
