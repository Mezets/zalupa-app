(function(root){
  const normal=v=>String(v||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const key=t=>[normal(t?.title),normal(t?.artist)].join('\u0000');
  const duration=t=>Number(t?.duration)||0;
  const descriptor=(t,d=0)=>t?{title:String(t.title||'').slice(0,512),artist:String(t.artist||'').slice(0,512),album:String(t.album||'').slice(0,512),duration:Number.isFinite(d)&&d>0?d:duration(t)}:null;
  function match(track,tracks){
    if(!track||track.provider==='youtube')return null;
    let candidates=tracks.filter(t=>key(t)===key(track)&&(!duration(track)||!duration(t)||Math.abs(duration(t)-duration(track))<=2));
    if(track.album){const exact=candidates.filter(t=>normal(t.album)===normal(track.album));if(exact.length)candidates=exact;else candidates=candidates.filter(t=>!normal(t.album));}
    return candidates.length===1?candidates[0]:null;
  }
  const target=(state,serverNow)=>Math.max(0,Math.min(state.track?.duration||86400,state.position+(state.playing?Math.max(0,Math.min(15,(serverNow-state.serverTime)/1000))*state.rate:0)));
  function changed(a,b,elapsed){if(!a||!b)return true;return JSON.stringify(a.track)!==JSON.stringify(b.track)||JSON.stringify(a.queue||[])!==JSON.stringify(b.queue||[])||a.playing!==b.playing||a.rate!==b.rate||Math.abs(b.position-(a.position+(a.playing?elapsed*a.rate:0)))>.55;}
  function compatibleState(previous,next){
    if(!previous||!next)return false;
    if(previous===next)return true;
    const elapsed=Math.max(0,(next.serverTime-previous.serverTime)/1000);
    // Periodic snapshots near the predicted position should not restart a pending media load.
    return !changed(previous,next,elapsed);
  }
  function endpoint(raw){const u=new URL(String(raw).trim());if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw new Error('Укажи HTTPS-адрес Worker без пути');return u.origin;}
  function inviteCode(room) {
    if (/^[A-HJ-NP-Z2-9]{6}$/.test(room)) return room;
    if (!/^[a-f0-9]{32}$/.test(room)) return '';
    const bytes = room.match(/../g).map(pair=>Number.parseInt(pair,16));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  }
  function roomCode(invite) {
    const value = String(invite || '').trim();
    if (/^[A-HJ-NP-Z2-9]{6}$/i.test(value)) return value.toUpperCase();
    if (/^[a-f0-9]{32}$/i.test(value)) return value.toLowerCase();
    if (!/^[A-Za-z0-9_-]{22}$/.test(value)) return '';
    const bytes = atob(value.replace(/-/g,'+').replace(/_/g,'/')+'==');
    const room = Array.from(bytes, ch=>ch.charCodeAt(0).toString(16).padStart(2,'0')).join('');
    return inviteCode(room) === value ? room : '';
  }
  function statePacket(s,hostLogin){const state={...s,hostLogin};if(Array.isArray(s.queue)){state.queue=s.queue.slice(0,100);while(state.queue.length&&JSON.stringify({type:'state',state}).length>7900)state.queue.pop();}return {type:'state',state};}
  const api={normal,key,descriptor,match,target,changed,compatibleState,endpoint,inviteCode,roomCode,statePacket};if(typeof module==='object')module.exports=api;else root.ZmTogetherCore=api;
})(typeof window==='object'?window:globalThis);
