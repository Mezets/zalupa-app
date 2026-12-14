/* Runs on a separate worker; only model downloads leave the device. */
importScripts('vocal-ai-core.js');
let runtime, yamnet, whisper, currentModel, ort;
const root=new URL('./ai-runtime/',self.location.href).href;
const yamUrl='https://huggingface.co/mydubber-org/yamnet-onnx/resolve/main/yamnet.onnx';
async function modelBytes(url,progress){
  const cache=await caches.open('zm-vocal-models-v1');let res=await cache.match(url);
  let data, downloaded=false;
  if(!res){
    progress(ZmVocalCore.downloadProgress('YAMNet',0,null,'yamnet.onnx'));
    res=await fetch(url);if(!res.ok)throw Error('YAMNet HTTP '+res.status);
    const total=res.headers.get('content-encoding')?null:Number(res.headers.get('content-length'))||null;
    if(res.body?.getReader){
      const reader=res.body.getReader(),chunks=[];let loaded=0,last=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.byteLength;const now=Date.now();if(now-last>=100){progress(ZmVocalCore.downloadProgress('YAMNet',loaded,total,'yamnet.onnx'));last=now;}}}finally{reader.releaseLock();}
      const bytes=new Uint8Array(loaded);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}data=bytes.buffer;
    }else data=await res.arrayBuffer();
    progress(ZmVocalCore.downloadProgress('YAMNet',data.byteLength,data.byteLength,'yamnet.onnx'));downloaded=true;
  }else{data=await res.arrayBuffer();progress({label:'YAMNet: из кэша',file:'',percent:null});}
  progress({label:'YAMNet: проверка файла',file:'',percent:null});
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!=='844ee869ca5426d12c6aa1876280c40099487bda74827da1ccbeeaffbe7143dd'){await cache.delete(url);throw Error('YAMNet: checksum mismatch');}
  if(downloaded)await cache.put(url,new Response(data,{headers:{'Content-Type':'application/octet-stream'}}));
  return data;
}
async function load(model,progress){
  progress({label:'Подготовка ИИ-движка',file:'',percent:null});
  if(!runtime){runtime=await import(root+'transformers/transformers.min.js');runtime.env.allowLocalModels=false;runtime.env.useBrowserCache=true;runtime.env.backends.onnx.wasm.numThreads=1;runtime.env.backends.onnx.wasm.wasmPaths=root+'transformers/';}
  if(!ort){ort=await import(root+'ort/ort.wasm.min.mjs');ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=root+'ort/';}
  if(!yamnet)yamnet=await ort.InferenceSession.create(await modelBytes(yamUrl,progress),{executionProviders:['wasm']});
  if(currentModel!==model){progress({label:'Whisper '+model+': подготовка',file:'',percent:null});if(whisper)await whisper.model.dispose();whisper=null;currentModel=null;
    const id='onnx-community/whisper-'+model; const opts={device:'wasm',dtype:'q8',progress_callback:p=>{const info=ZmVocalCore.modelProgress('Whisper '+model,p);if(info)progress(info);}};
    const processor=await runtime.AutoProcessor.from_pretrained(id,opts);
    const net=await runtime.WhisperForConditionalGeneration.from_pretrained(id,opts);
    whisper={processor,model:net};currentModel=model;
  }
}
async function score(pcm){
  const out=await yamnet.run({[yamnet.inputNames[0]]:new ort.Tensor('float32',pcm,[pcm.length])});
  const s=Object.values(out).find(t=>t.dims.at(-1)===521);if(!s)throw Error('YAMNet scores unavailable');
  // AudioSet speech, singing, rapping, humming, choir, yodel etc.; exclude non-verbal cries.
  const classes=[0,1,2,3,4,5,12,24,25,26,27,28,29,30,31,32];
  const v=[],m=[];for(let i=0;i<s.data.length;i+=521){v.push(Math.max(...classes.map(k=>s.data[i+k])));m.push(s.data[i+132]);}
  v.sort((a,b)=>a-b);return {vocal:v[Math.floor((v.length-1)*.9)],music:m.reduce((a,b)=>a+b,0)/m.length};
}
async function language(pcm){
  const input=await whisper.processor(pcm);const net=whisper.model;
  const config=net.generation_config||net.configs?.generation_config;const langIds=config?.lang_to_id;if(!langIds)throw Error('Whisper language map unavailable');
  const start=config.decoder_start_token_id??net.config.decoder_start_token_id;
  const out=await net({input_features:input.input_features,decoder_input_ids:new runtime.Tensor('int64',[BigInt(start)],[1,1])});
  const logits=out.logits.data;const candidates=Object.entries(langIds).map(([code,id])=>[code.replace(/^<\||\|>$/g,''),logits[id]]).filter(x=>Number.isFinite(x[1])).sort((a,b)=>b[1]-a[1]);
  if(!candidates.length)throw Error('Whisper logits unavailable');const sum=candidates.reduce((a,x)=>a+Math.exp(x[1]-candidates[0][1]),0);return {language:candidates[0][0],confidence:1/sum};
}
self.onmessage=async({data})=>{const {id,action,model,windows}=data;let stage='Подготовка';const progress=message=>{stage=typeof message==='string'?message:message.label;self.postMessage({id,progress:message});};try{await load(model,progress);if(action==='load'){self.postMessage({id,result:true});return;}
  const rows=[];for(let i=0;i<windows.length;i++){progress(`Аудио ${i+1}/${windows.length}`);const row=await score(windows[i]);Object.assign(row,await language(windows[i]));rows.push(row);}self.postMessage({id,result:ZmVocalCore.decide(rows)});
}catch(e){self.postMessage({id,error:{name:e.name||'Error',message:String(e.message||e),stage}});}};
