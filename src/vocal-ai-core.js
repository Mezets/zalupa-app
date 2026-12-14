/* Conservative, independently testable decisions. Scores are heuristic, not calibrated probabilities. */
(function(root){
  const LANGS=['Русский','Английский','Иностранный','Без слов'];
  const RESET_LANGS=['Русский','Английский','Без слов'];
  const resetCopy={
    ru:['Сбросить языковые теги','Удалить теги «Русский», «Английский» и «Без слов» у всех треков, включая назначенные вручную? Остальные теги и музыка сохранятся.','Сбросить','Сброшены языковые теги у треков: '],
    en:['Reset language tags','Remove Russian, English and Instrumental tags from all tracks, including manually assigned ones? Other tags and music will be kept.','Reset','Language tags reset on tracks: '],
    uk:['Скинути мовні теги','Видалити теги «Російська», «Англійська» та «Без слів» з усіх треків, включно з доданими вручну? Інші теги й музика збережуться.','Скинути','Скинуто мовні теги в треках: '],
    de:['Sprachtags zurücksetzen','Russisch, Englisch und Instrumental bei allen Titeln entfernen, auch manuell gesetzte Tags? Andere Tags und Musik bleiben erhalten.','Zurücksetzen','Sprachtags zurückgesetzt bei Titeln: '],
    es:['Restablecer etiquetas de idioma','¿Eliminar Ruso, Inglés e Instrumental de todas las pistas, incluidas las etiquetas manuales? Las demás etiquetas y la música se conservarán.','Restablecer','Etiquetas de idioma restablecidas en pistas: ']
  };
  function resetLabels(lang){return resetCopy[lang]||resetCopy.ru;}
  function resetLanguageTags(track){const clean=arr=>(arr||[]).filter(x=>!RESET_LANGS.includes(x));return {tags:clean(track.tags),auto:clean(track.auto)};}
  function decide(windows){
    const good=windows.filter(w=>w && Number.isFinite(w.vocal) && Number.isFinite(w.music));
    const votes=good.filter(w=>w.language && w.confidence>=.80);
    const tally=new Map(); for(const w of votes)tally.set(w.language,(tally.get(w.language)||0)+1);
    const ranked=[...tally].sort((a,b)=>b[1]-a[1]);
    if(good.some(w=>w.vocal>=.12) && ranked.length && ranked[0][1]>=2 && ranked[0][1]>votes.length/2){const code=ranked[0][0];return {tag:code==='ru'?'Русский':code==='en'?'Английский':'Иностранный',reason:'language'};}
    // Negative vocal detection is not proof of an instrumental recording.
    // Explicit metadata remains the only automatic source for Без слов.
    return {tag:null,reason:'uncertain'};
  }
  function merge(meta,result){return meta.length?meta:result?.tag?[result.tag]:meta;}
  function windows(pcm,sr=16000){const n=Math.min(pcm.length,12*sr); if(n<3*sr)return [];const count=Math.min(5,Math.max(1,Math.floor(pcm.length/n)));return Array.from({length:count},(_,i)=>{const start=count===1?0:Math.round((pcm.length-n)*i/(count-1));return pcm.slice(start,start+n);});}
  function downloadProgress(label,loaded,total,file=''){
    const known=Number.isFinite(total)&&total>0&&Number.isFinite(loaded)&&loaded>=0;
    return {label,file,percent:known?Math.min(100,Math.max(0,Math.floor(loaded/total*100))):null,loaded:Number.isFinite(loaded)?loaded:0,total:known?total:null};
  }
  function modelProgress(label,event){
    const file=event.file||'';
    if(event.status==='progress'||event.status==='download')return downloadProgress(label,event.loaded,event.total,file);
    if(event.status==='done')return {...downloadProgress(label,1,1,file),loaded:0,total:null};
    if(event.status==='ready')return {label:label+': подготовка',file:'',percent:null};
    return null;
  }
  function errorRecord(error,context={},now=new Date()){
    const clean=value=>String(value??'').replace(/\b(?:https?|file|asset|capacitor|tauri):\/\/[^\s)]+/gi,'[URL]').slice(0,2000);
    return {time:now.toISOString(),action:clean(context.action),model:clean(context.model),stage:clean(context.stage),file:clean(context.file),name:clean(error?.name||'Error'),message:clean(error?.message||error||'Неизвестная ошибка')};
  }
  function errorText(row){return [row.time,row.action,row.model,row.stage,row.file,row.name+': '+row.message].filter(Boolean).join(' · ');}
  const api={LANGS,RESET_LANGS,resetLanguageTags,resetLabels,decide,merge,windows,downloadProgress,modelProgress,errorRecord,errorText}; if(typeof module!=='undefined')module.exports=api;else root.ZmVocalCore=api;
})(globalThis);
