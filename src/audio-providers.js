/* Shared source contract. Stream URLs are session-only; no extraction or proxy. */
(function(root){
  'use strict';
  const capabilities=Object.freeze({
    local:Object.freeze({video:false,eq:true,fft:true,crossfade:true,library:true}),
    youtube:Object.freeze({video:true,eq:false,fft:false,crossfade:false,library:false}),
    stream:Object.freeze({video:false,eq:true,fft:true,crossfade:false,library:false})
  });
  function streamURL(raw){
    let u;try{u=new URL(String(raw||'').trim());}catch{throw Error('Введите корректную HTTPS-ссылку на аудио.');}
    if(u.protocol!=='https:'||u.username||u.password||!u.hostname)throw Error('Нужна прямая HTTPS-ссылка без логина и пароля.');
    if(/(^|\.)(youtube\.com|youtu\.be|googlevideo\.com|youtube-nocookie\.com)$/i.test(u.hostname))throw Error('Ссылки YouTube открываются через видеоплеер.');
    return u.href;
  }
  function create(){
    let track=null,serial=0,source='local',audioSource='local';
    const kind=t=>t?.provider==='stream'?'stream':'local';
    const setSource=next=>{if(source===next)return;source=next;if(root.document&&typeof root.dispatchEvent==='function'&&typeof root.Event==='function')root.dispatchEvent(new root.Event('zm-audio-source'));};
    return {
      capabilities,kind,streamURL,
      get activeCapabilities(){return capabilities[source];},
      get active(){return source;},
      select(t){audioSource=kind(t);setSource(audioSource);return source;},
      selectVideo(){setSource('youtube');},
      stopVideo(){if(source==='youtube')setSource(audioSource);},
      lookup(id){return track?.id===id?track:null;},
      makeStream(raw,title){const url=streamURL(raw);const name=String(title||'').trim().slice(0,120)||'Аудиопоток';track=Object.freeze({id:'zm-session-stream-'+(++serial),provider:'stream',path:url,title:name,artist:'Прямой аудиопоток',tags:[]});return track;},
      resolve(t,local){return kind(t)==='stream'?streamURL(t.path):local(t);}
    };
  }
  if(typeof module==='object'&&module.exports){module.exports={create,streamURL,capabilities};return;}
  root.ZmAudioProviders=create();
  root.ZmAudioProviders.report=function(message){const s=document.getElementById('streamStatus');if(s)s.textContent=message;};
  document.addEventListener('DOMContentLoaded',()=>{
    const form=document.getElementById('streamForm');if(!form)return;
    form.addEventListener('submit',async e=>{
      e.preventDefault();const p=root.ZmAudioProviders;
      try{
        if(root.ZmTogether?.isActive?.()||root.ZmTogether?.isGuest?.())throw Error('Сначала завершите совместное прослушивание.');
        if(!p.playStream)throw Error('Аудиодвижок ещё не готов.');
        const track=p.makeStream(form.elements.streamUrl.value,form.elements.streamTitle.value);
        p.report('Открываем аудиопоток…');
        await p.playStream(track);
      }catch(err){p.report(String(err?.message||err));}
    });
  });
})(typeof window==='undefined'?globalThis:window);
