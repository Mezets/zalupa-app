/* Shared audio lab. Only reads the app's own analyser, never an embedded player. */
(function(root){
  'use strict';
  const prefix='zm_audio_lab_';
  function read(key,fallback){try{return root.localStorage?.getItem(prefix+key)??fallback;}catch{return fallback;}}
  function write(key,value){try{root.localStorage?.setItem(prefix+key,String(value));}catch{}}
  function validateSettings(value){
    if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['gains','enabled','seconds','curve'].includes(k)))return null;
    const {gains,enabled,seconds,curve}=value;
    if(!Array.isArray(gains)||gains.length!==10||!Array.from(gains).every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=-12&&v<=12)||typeof enabled!=='boolean'||!Number.isInteger(seconds)||seconds<0||seconds>12||!['linear','power'].includes(curve))return null;
    return {gains:gains.slice(),enabled,seconds,curve};
  }
  function exportSettings(gains,seconds){return validateSettings({gains,enabled:eqEnabled(),seconds,curve:fadeMode()});}
  function importSettings(value){const p=validateSettings(value);if(!p)return null;write('eq',p.enabled?'1':'0');write('fade',p.curve);return p;}
  const eqEnabled=()=>read('eq','1')!=='0';
  const fadeMode=()=>read('fade','linear')==='power'?'power':'linear';
  function effectiveGains(gains,enabled=true){return Array.from({length:10},(_,i)=>enabled?Math.max(-12,Math.min(12,Number(gains?.[i])||0)):0);}
  function preamp(gains){const pos=effectiveGains(gains).filter(g=>g>0).sort((a,b)=>b-a);return 10**(-Math.min(12,(pos[0]||0)+.3*pos.slice(1).reduce((a,b)=>a+b,0))/20);}
  function fadeValue(from,to,fraction,mode){const p=Math.max(0,Math.min(1,fraction));if(p===0)return from;if(p===1)return to;if(mode==='power')return from>to?to+(from-to)*Math.cos(p*Math.PI/2):from+(to-from)*Math.sin(p*Math.PI/2);return from+(to-from)*p;}
  function ramp(param,to,time,duration,mode=fadeMode()){
    const from=param.value;param.cancelScheduledValues(time);param.setValueAtTime(from,time);
    if(!(duration>0)){param.setValueAtTime(to,time);return;}
    if(mode!=='power'){param.linearRampToValueAtTime(to,time+duration);return;}
    for(let i=1;i<=16;i++)param.linearRampToValueAtTime(fadeValue(from,to,i/16,mode),time+duration*i/16);
  }
  function spectrum(data,sampleRate,fftSize,count=32){
    const min=40,max=Math.min(16000,sampleRate/2),step=sampleRate/fftSize;
    if(!(step>0)||max<=min||!data?.length)return Array(count).fill(0);
    return Array.from({length:count},(_,i)=>{const a=min*(max/min)**(i/count),b=min*(max/min)**((i+1)/count);const lo=Math.min(data.length-1,Math.floor(a/step)),hi=Math.min(data.length,Math.max(lo+1,Math.ceil(b/step)));let peak=0;for(let j=lo;j<hi;j++)peak=Math.max(peak,data[j]);return peak/255;});
  }
  function mount(host,{getAnalyser,isPlaying,isOpen,onEQ}){
    const doc=host.ownerDocument,make=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    const panel=make('section','audio-lab');const title=make('h3','','Аудиоэффекты');
    const note=make('p','audio-lab-note','Локальная музыка и прямые потоки. Не YouTube.');
    const activeCaps=()=>root.ZmAudioProviders?.activeCapabilities||{eq:true,fft:true,crossfade:true};
    const eq=make('button','btn audio-lab-eq');eq.type='button';
    function paintEQ(){const enabled=eqEnabled();eq.textContent=enabled?'Эквалайзер: вкл.':'Эквалайзер: выкл.';eq.setAttribute('aria-pressed',String(enabled));}
    eq.onclick=()=>{write('eq',eqEnabled()?'0':'1');paintEQ();onEQ(eqEnabled());};paintEQ();
    const fade=make('label','audio-lab-field','Кривая кроссфейда');const select=make('select','select');select.setAttribute('aria-label','Кривая кроссфейда');
    for(const [value,text] of [['linear','Линейная'],['power','Постоянная мощность']]){const o=make('option','',text);o.value=value;select.append(o);}select.value=fadeMode();select.onchange=()=>write('fade',select.value);fade.append(select);
    const modes=make('div','audio-lab-modes');const canvas=make('canvas','audio-lab-canvas');canvas.width=640;canvas.height=144;canvas.setAttribute('aria-hidden','true');canvas.hidden=true;
    const status=make('p','audio-lab-note');status.setAttribute('role','status');
    let mode=read('visual','off');if(!['off','spectrum','wave'].includes(mode))mode='off';let frame=0,idle=0,last=0,bytes=new Uint8Array(0),lastText='',hasDrawing=false;
    const motion=root.matchMedia('(prefers-reduced-motion: reduce)');
    const say=text=>{if(lastText!==text){status.textContent=text;lastText=text;}};
    function stop(){if(frame)root.cancelAnimationFrame(frame);if(idle)root.clearTimeout(idle);frame=idle=0;last=0;}
    function start(){if(!frame&&!idle&&mode!=='off'&&isOpen()&&!doc.hidden&&activeCaps().fft)frame=root.requestAnimationFrame(draw);}
    function draw(time){frame=0;if(!panel.isConnected||!isOpen()||doc.hidden||mode==='off'||!activeCaps().fft)return;
      if(motion.matches||doc.body.classList.contains('no-motion')||doc.body.classList.contains('lite')){say('Анимации отключены в настройках.');if(hasDrawing)canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);hasDrawing=false;return;}
      const a=getAnalyser(),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;if(!ctx)return;
      if(!a||!isPlaying()){if(hasDrawing)ctx.clearRect(0,0,w,h);hasDrawing=false;say('Запустите музыку с поддержкой анализа.');idle=root.setTimeout(()=>{idle=0;start();},250);return;}
      frame=root.requestAnimationFrame(draw);if(time-last<50)return;last=time;ctx.clearRect(0,0,w,h);hasDrawing=true;
      say(mode==='wave'?'Осциллограмма · реальные звуковые данные':'FFT · реальные частоты 40 Гц – 16 кГц');
      const size=mode==='wave'?a.fftSize:a.frequencyBinCount;if(bytes.length!==size)bytes=new Uint8Array(size);
      const grad=ctx.createLinearGradient(0,h,0,0);grad.addColorStop(0,'#6457d8');grad.addColorStop(1,'#ffb1d5');ctx.fillStyle=ctx.strokeStyle=grad;
      if(mode==='wave'){a.getByteTimeDomainData(bytes);ctx.lineWidth=3;ctx.beginPath();for(let i=0;i<bytes.length;i++){const x=i/(bytes.length-1)*w,y=h/2+(bytes[i]-128)/128*(h/2-5);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.stroke();}
      else{a.getByteFrequencyData(bytes);const bands=spectrum(bytes,a.context.sampleRate,a.fftSize);const dx=w/bands.length;bands.forEach((v,i)=>{const bar=v*(h-5);ctx.fillRect(i*dx+2,h-bar,dx-4,bar);});}
    }
    function paintModes(){for(const b of modes.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));canvas.hidden=mode==='off';if(mode==='off'){stop();say('Визуализатор выключен.');}else{say('Запустите музыку с поддержкой анализа.');start();}}
    for(const [value,text] of [['off','Выкл.'],['spectrum','Спектр'],['wave','Волна']]){const b=make('button','btn',text);b.type='button';b.dataset.mode=value;b.onclick=()=>{mode=value;write('visual',mode);paintModes();};modes.append(b);}
    function sourceChanged(){const c=activeCaps();note.textContent=root.ZmAudioProviders?.active==='youtube'?'YouTube: аудиоэффекты недоступны.':root.ZmAudioProviders?.active==='stream'?'Прямой поток: EQ и FFT при доступном звуке.':'Локальная музыка: EQ, FFT и кроссфейд.';eq.disabled=!c.eq;select.disabled=!c.crossfade;for(const b of modes.children)b.disabled=!c.fft;stop();if(!c.fft){canvas.hidden=true;canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);hasDrawing=false;say('Анализ звука этого источника недоступен.');}else paintModes();}
    panel.append(title,note,eq,fade,modes,canvas,status);host.append(panel);sourceChanged();root.addEventListener('zm-audio-source',sourceChanged);
    const onVisibility=()=>{if(doc.hidden)stop();else start();};doc.addEventListener('visibilitychange',onVisibility);motion.addEventListener?.('change',start);
    const bodyObserver=new MutationObserver(start);bodyObserver.observe(doc.body,{attributes:true,attributeFilter:['class']});
    return {start:()=>{paintEQ();select.value=fadeMode();sourceChanged();},stop,destroy(){stop();root.removeEventListener('zm-audio-source',sourceChanged);doc.removeEventListener('visibilitychange',onVisibility);motion.removeEventListener?.('change',start);bodyObserver.disconnect();panel.remove();}};
  }
  const api={validateSettings,exportSettings,importSettings,eqEnabled,fadeMode,effectiveGains,preamp,fadeValue,ramp,spectrum,mount};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.ZmAudioLab=api;
})(typeof window==='object'?window:globalThis);
