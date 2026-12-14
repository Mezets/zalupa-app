/* Standard ZIP, stored/deflated audio and matching local lyrics. No filesystem paths from the archive are trusted. */
(function(root){
 const MAX=512*1024*1024, SINGLE=96*1024*1024, AUDIO=/\.(mp3|flac|wav|ogg|m4a|aac|opus)$/i;
 const TEXT=/\.(lrc|txt)$/i, TEXT_MAX=131072;
 const stem=s=>s.replace(/\.[^.]+$/,'').normalize('NFC').toLowerCase();
 function decodeText(bytes){
  if(bytes[0]===255&&bytes[1]===254)return new TextDecoder('utf-16le').decode(bytes);
  if(bytes[0]===254&&bytes[1]===255)return new TextDecoder('utf-16be').decode(bytes);
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return new TextDecoder('windows-1251').decode(bytes);}
 }
 function attachLyrics(audio,lyrics){
  const unique=a=>a.length===1?a[0]:null;
  const byPath=new Map(),byBase=new Map(),audioCounts=new Map();
  const baseKey=path=>stem(path.split('/').pop());
  const add=(map,key,value)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(value);};
  for(const l of lyrics){add(byPath,stem(l.path),l);add(byBase,baseKey(l.path),l);}
  for(const a of audio){const base=baseKey(a.path);audioCounts.set(base,(audioCounts.get(base)||0)+1);}
  for(const a of audio){const key=stem(a.path),base=baseKey(a.path);
   const exact=byPath.get(key)||[];
   const candidates=exact.length?exact:(audioCounts.get(base)===1?byBase.get(base)||[]:[]);
   const timed=candidates.filter(l=>/\.lrc$/i.test(l.path));
   const match=unique(timed.length?timed:candidates);
   if(match&&match.text.trim())a.file.lyricsText=match.text;
  }
  return audio.map(a=>a.file);
 }
 const table=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);return i>>>0;});
 function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=(c>>>8)^table[(c^b)&255];return (c^0xffffffff)>>>0;}
 async function extract(file){
  if(file.size>MAX)throw Error('ZIP > 512 MB');const a=new Uint8Array(await file.arrayBuffer()),v=new DataView(a.buffer);const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  let end=-1;for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===a.length){end=i;break;}
  if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error('Invalid or multi-volume ZIP');
  const count=u16(end+10), size=u32(end+12), offset=u32(end+16);if(count>10000||offset+size>end)throw Error('Unsupported ZIP');
  let p=offset,total=0;const entries=[];
  for(let n=0;n<count;n++){
   if(p+46>offset+size||u32(p)!==0x02014b50)throw Error('Invalid ZIP directory');
   const flags=u16(p+8),method=u16(p+10),crc=u32(p+16),packed=u32(p+20),plain=u32(p+24),nl=u16(p+28),xl=u16(p+30),cl=u16(p+32),local=u32(p+42);const next=p+46+nl+xl+cl;
   if(next>offset+size)throw Error('Invalid ZIP name');const raw=new TextDecoder('utf-8').decode(a.subarray(p+46,p+46+nl));p=next;
   const path=raw.replace(/\\/g,'/');const name=path.split('/').pop();if(!name||(!AUDIO.test(name)&&!TEXT.test(name))||path.startsWith('__MACOSX/')||name.startsWith('._')||path.split('/').includes('..'))continue;const isText=TEXT.test(name);if(isText&&plain>TEXT_MAX)continue;
   if(flags&1||![0,8].includes(method))throw Error('Encrypted or unsupported ZIP entry');
   if(plain>SINGLE||(total+=plain)>MAX)throw Error('ZIP extraction limit');
   if(local+30>offset||u32(local)!==0x04034b50)throw Error('Invalid ZIP entry');const start=local+30+u16(local+26)+u16(local+28);if(start+packed>offset)throw Error('Truncated ZIP entry');
   entries.push({path,isText,name:name.replace(/[<>:"|?*\x00-\x1f]/g,'_'),start,packed,plain,method,crc});
  }
  const files=[],lyrics=[];for(const e of entries){let bytes=a.subarray(e.start,e.start+e.packed);if(e.method===8){const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const parts=[];let len=0;try{for(;;){const {done,value}=await reader.read();if(done)break;len+=value.length;if(len>e.plain)throw Error('ZIP size mismatch');parts.push(value);}}finally{await reader.cancel();}bytes=new Uint8Array(await new Blob(parts).arrayBuffer());}if(bytes.length!==e.plain||crc32(bytes)!==e.crc)throw Error('ZIP CRC mismatch');if(e.isText)lyrics.push({path:e.path,text:decodeText(bytes)});else files.push({path:e.path,file:new File([bytes],e.name)});}
  return attachLyrics(files,lyrics);
 }
 root.ZmMusicArchive={extract, AUDIO, attachLyrics, decodeText};if(typeof module!=='undefined')module.exports=root.ZmMusicArchive;
})(typeof window==='undefined'?globalThis:window);
