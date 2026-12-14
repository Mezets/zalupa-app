/* Local recommendations. Never sends library, listening history or tags to a server. */
(function(root){
  'use strict';
  const norm=s=>String(s??'').normalize('NFC').trim().toLowerCase();
  const tags=t=>[...new Set((Array.isArray(t.tags)?t.tags:[]).map(norm).filter(Boolean))];
  const artists=t=>[...new Set(norm(t.artist).split(/\s+(?:feat\.?|ft\.?|featuring|x)\s+|\s*[,;]\s*/i).filter(Boolean))];
  const number=n=>Number.isFinite(Number(n))?Math.max(0,Number(n)):0;
  const skit=t=>/(?:^|[^\p{L}\p{N}])(?:skit|скит)(?=$|[^\p{L}\p{N}])/iu.test(String(t.title||''));
  const clean=tracks=>[...new Map(tracks.filter(t=>t&&t.id!=null&&!skit(t)).map(t=>[t.id,t])).values()];
  function taste(tracks,plays=()=>0,liked=[]){
    const likes=new Set(liked),tagWeights=new Map(),artistWeights=new Map();let total=0;
    for(const t of clean(tracks)){
      const w=Math.min(4,Math.log2(1+number(plays(t.id))))+(likes.has(t.id)?4:0);if(!w)continue;
      total+=w;const ts=tags(t),as=artists(t);
      for(const tag of ts)tagWeights.set(tag,(tagWeights.get(tag)||0)+w/Math.max(1,ts.length));
      for(const a of as)artistWeights.set(a,(artistWeights.get(a)||0)+w/Math.max(1,as.length));
    }
    const max=m=>{let v=1;for(const n of m.values())v=Math.max(v,n);return v;};const tm=max(tagWeights),am=max(artistWeights);
    return {total,score(t){const ts=tags(t),as=artists(t);return (ts.reduce((v,k)=>v+(tagWeights.get(k)||0)/tm,0)/Math.max(1,ts.length))*2+(as.reduce((v,k)=>v+(artistWeights.get(k)||0)/am,0)/Math.max(1,as.length))*1.5;}};
  }
  // Avoid adjacent collaborators where possible; bounded lookahead and no dropped tracks.
  function diversify(rows,limit=50){
    const pool=rows.slice(),out=[];let previous=new Set();
    while(pool.length&&out.length<limit){let i=pool.slice(0,24).findIndex(t=>!artists(t).some(a=>previous.has(a)));if(i<0||i>=24)i=0;const [t]=pool.splice(i,1);out.push(t);previous=new Set(artists(t));}
    return out;
  }
  const related=new Map([['грустный',['мрачный','мечтательный']],['спокойный',['лоу-фай','мечтательный','сон']]]);
  function wave(tracks,{selected=[],plays=()=>0,liked=[],recent=[],previous=[],current=null,random=Math.random,profileTracks=tracks}={}){
    const requested=[...new Set(selected.map(norm))];const rec=new Set(recent),prev=new Set(previous),profile=taste(profileTracks,plays,liked);
    const rows=clean(tracks).map(t=>{const ts=tags(t);const match=requested.reduce((n,k)=>n+(ts.includes(k)?4:(related.get(k)||[]).some(a=>ts.includes(a))?1:0),0);return {t,match,tier:t.id===current?4:rec.has(t.id)?3:prev.has(t.id)?1:0,score:match+profile.score(t)*.65+random()*1.4};}).filter(x=>!requested.length||x.match>0);
    rows.sort((a,b)=>a.tier-b.tier||b.score-a.score);
    // Diversity must not move recent tracks ahead of fresh ones.
    const out=[];for(const tier of [0,1,3,4])out.push(...diversify(rows.filter(x=>x.tier===tier).map(x=>x.t),Math.max(0,50-out.length)));
    return out.map(t=>t.id);
  }
  function mixes(tracks,{plays=()=>0,liked=[],size=20}={}){
    const pool=clean(tracks),likes=new Set(liked),profile=taste(pool,plays,liked);
    const rank=(xs,score)=>diversify(xs.map(t=>({t,s:score(t)})).sort((a,b)=>b.s-a.s).map(x=>x.t),size).map(t=>t.id);
    const known=pool.filter(t=>likes.has(t.id)||number(plays(t.id))>0),unknown=pool.filter(t=>!likes.has(t.id)&&!number(plays(t.id)));
    return [
      {name:'Для тебя',note:profile.total?'По лайкам и прослушиваниям':'Из доступной библиотеки',tone:280,ids:rank(pool,t=>profile.score(t)+(likes.has(t.id)?1:0))},
      {name:'На повторе',note:'Лайки и любимые треки',tone:340,ids:rank(known,t=>number(plays(t.id))+(likes.has(t.id)?5:0))},
      {name:'Открытия',note:'Ещё не прослушанные треки',tone:170,ids:rank(unknown,t=>profile.score(t))}
    ];
  }
  function proposeTags(t,genreFn,languageFn){
    const old=Array.isArray(t.tags)?t.tags:[],blocked=new Set((t.excludedTags||[]).map(norm)),existing=new Set(old.map(norm));
    const languages=new Set(['русский','английский','иностранный','без слов']);
    const language=old.some(x=>languages.has(norm(x)))?[]:languageFn({language:t.language||'',genre:t.genre||''},'');
    return [...new Set([...genreFn(t.genre||'',''),...language])].filter(x=>!existing.has(norm(x))&&!blocked.has(norm(x)));
  }
  function applyTags(t,proposed){const extra=proposed.filter(x=>!(t.excludedTags||[]).map(norm).includes(norm(x))&&!(t.tags||[]).map(norm).includes(norm(x)));return {tags:[...new Set([...(t.tags||[]),...extra])],auto:[...new Set([...(t.auto||[]),...extra])]};}
  function render(host,env){
    if(!host)return;host.replaceChildren();const doc=host.ownerDocument;
    const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
    const head=el('h3','Персональные подборки'),grid=el('div','','zm-rec-grid');host.append(head,grid);
    for(const m of mixes(env.tracks(),env)){
      const b=el('button','','zm-rec-card');b.type='button';b.disabled=!m.ids.length;b.style.setProperty('--tone',m.tone);b.append(el('strong',m.name),el('small',m.note),el('span',`${m.ids.length} · ▶`));b.onclick=()=>env.play(m.ids);grid.append(b);
    }
    const button=el('button','Проверить автотеги по метаданным','btn');button.type='button';host.append(button);
    button.onclick=()=>root.ZmStudioDialog('Предпросмотр автотегов',({d,body,button:addButton})=>{
      const status=el('p','Чтение метаданных…','muted');body.append(status);
      const list=el('div','','zm-rec-tag-list'),chosen=[];body.append(list);
      const apply=addButton('Добавить выбранные теги',()=>{env.apply(chosen.filter(x=>x.check.checked));d.close();});apply.disabled=true;
      addButton('Закрыть',()=>d.close());
      Promise.resolve().then(async()=>{
        const suggestions=[];for(const t of env.tracks()){
          if(!d.open)return;
          const extra=await (env.prepare?env.prepare(t):env.propose(t));
          if(extra.length)suggestions.push({t,extra});if(suggestions.length===100)break;
        }
        if(!d.open)return;
        status.textContent=suggestions.length?'Только явно указанные жанр и язык. Существующие теги сохраняются. До 100 треков за раз.':'Новых тегов по доступным метаданным не найдено.';
        for(const {t,extra} of suggestions){const label=el('label'),check=el('input');check.type='checkbox';check.checked=true;label.append(check,el('span',`${t.title} · ${extra.join(', ')}`));list.append(label);chosen.push({id:t.id,extra,check});}apply.disabled=!chosen.length;
      }).catch(()=>{if(d.open)status.textContent='Не удалось прочитать метаданные.';});
    });
  }
  const api={clean,taste,diversify,wave,mixes,proposeTags,applyTags,render};if(typeof module==='object'&&module.exports)module.exports=api;else root.ZmRecommendations=api;
})(typeof window==='object'?window:globalThis);
