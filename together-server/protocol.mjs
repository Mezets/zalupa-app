export const CODE = /^(?:[A-HJ-NP-Z2-9]{6}|[a-f0-9]{32})$/;
export const HOST_KEY = /^[a-f0-9]{32}$/;
export function randomRoomCode(){const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";return Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>alphabet[x&31]).join("");}
export const TTL = 3 * 60 * 60 * 1000;
export function randomCode() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,'0')).join(''); }
const str = (v, max) => typeof v === 'string' && v.length <= max;
export function validateState(v) {
  if (!v || typeof v !== 'object' || typeof v.playing !== 'boolean' || !Number.isFinite(v.position) || v.position < 0 || v.position > 86400 || !Number.isFinite(v.rate) || v.rate < .5 || v.rate > 2) return null;
  const identity = typeof v.hostLogin === 'string' && /^[a-z0-9_.-]{1,24}$/.test(v.hostLogin) ? {hostLogin:v.hostLogin} : {};
  if (v.track === null) return {track:null, playing:false, position:0, rate:1, ...identity};
  const t = v.track;
  if (!t || !str(t.title,512) || !t.title.trim() || !str(t.artist,512) || !str(t.album,512) || !Number.isFinite(t.duration) || t.duration < 0 || t.duration > 86400) return null;
  const track={title:t.title,artist:t.artist,album:t.album,duration:t.duration};
  if(t.provider!==undefined){if(t.provider!=='youtube'||typeof t.videoId!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(t.videoId))return null;track.provider='youtube';track.videoId=t.videoId;}
  // Queue is informational for guests; only the host's current state controls playback.
  const queue=[];const seen=new Set();
  if(Array.isArray(v.queue))for(const item of v.queue.slice(0,100)){
    if(!item||typeof item.videoId!=='string'||!/^[A-Za-z0-9_-]{11}$/.test(item.videoId)||seen.has(item.videoId)||!str(item.title,512)||!str(item.artist,512))continue;
    seen.add(item.videoId);queue.push({videoId:item.videoId,title:item.title,artist:item.artist});
  }
  return {track,playing:v.playing,position:v.position,rate:v.rate,...identity,...(track.provider==='youtube'?{queue}:{})};
}
export function isHost(attachment) {return attachment?.role === 'host';}
