import { DurableObject } from 'cloudflare:workers';
import { CODE, HOST_KEY, TTL, randomCode, randomRoomCode, validateState, isHost } from './protocol.mjs';
const headers = {'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, GET, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store'};
const json = (v,status=200) => Response.json(v,{status,headers});
const error = (message,status=400) => json({error:message},status);
const registry = env => env.REGISTRY.get(env.REGISTRY.idFromName('global'));
const registryCall = (env,path,body) => registry(env).fetch('https://registry.internal'+path, {
  method:'POST', body:JSON.stringify(body??{})
});
const adminJson = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function adminAuthorized(req,env){
  const key=env.TOGETHER_ADMIN_KEY;
  if(typeof key!=='string'||key.length<32||key===env.CREATE_KEY)return false;
  const auth=req.headers.get('Authorization')||'';
  if(!auth.startsWith('Bearer ')||auth.length>1024)return false;
  const encoder=new TextEncoder();
  const [a,b]=await Promise.all([key,auth.slice(7)].map(x=>crypto.subtle.digest('SHA-256',encoder.encode(x))));
  const aa=new Uint8Array(a),bb=new Uint8Array(b);let diff=0;
  for(let i=0;i<aa.length;i++)diff|=aa[i]^bb[i];
  return diff===0;
}
// Short-lived account admission token, scoped to a single room. No account data in ticket.
async function ticketMac(env, payload) {
  const secret=env?.TOGETHER_ADMIN_KEY;
  if(typeof secret!=='string'||secret.length<32||secret===env.CREATE_KEY)throw Error('Admission unavailable');
  const enc=new TextEncoder();const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('zm-admission-v1:'+payload))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function issueTicket(env,code,login){const payload=code+'.'+(Date.now()+60000)+'.'+randomCode()+(login?'.'+Array.from(new TextEncoder().encode(login),x=>x.toString(16).padStart(2,'0')).join(''):'');return payload+'.'+await ticketMac(env,payload);}
async function validTicket(env,code,ticket,now){
  if(typeof ticket!=='string'||!/^(?:[A-HJ-NP-Z2-9]{6}|[a-f0-9]{32})\.\d{13}\.[a-f0-9]{32}(?:\.[a-f0-9]{2,48})?\.[a-f0-9]{64}$/.test(ticket))return false;
  const parts=ticket.split('.'),[room,expires,nonce]=parts,mac=parts.pop();if(room!==code||Number(expires)<=now||Number(expires)>now+60000)return false;
  try{const expected=await ticketMac(env,parts.join('.'));let diff=0;for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^mac.charCodeAt(i);return diff===0;}catch{return false;}
}
const send = (ws,v) => {try{ws.send(JSON.stringify(v));}catch{}};
async function createRoom(env){
      let code, reserved;const hostKey=randomCode();
      for(let i=0;i<8;i++){code=randomRoomCode();reserved=await registryCall(env,'/reserve',{code});if(reserved.status!==409)break;}
      if(!reserved.ok)return error((await reserved.json()).error||'Room creation unavailable',reserved.status);
      const stub=env.ROOMS.get(env.ROOMS.idFromName(code));
      try {
        const result=await stub.fetch('https://room.internal/init',{method:'POST',body:JSON.stringify({hostKey,code})});
        if(!result.ok)throw Error('Room initialization failed');
        const active=await registryCall(env,'/activate',{code});
        if(!active.ok)throw Error('Room registration failed');
        return json({code,hostKey},201);
      } catch {
        try{await stub.fetch('https://room.internal/admin-close',{method:'POST'});}catch{}
        try{await registryCall(env,'/remove',{code});}catch{}
        return error('Room creation failed',503);
      }
}
export default {
  async fetch(req,env){
    const path = new URL(req.url).pathname;
    if(path.startsWith('/admin/together/')){
      if(!await adminAuthorized(req,env))return adminJson({error:'Unauthorized'},401);
      if(req.method!=='POST')return adminJson({error:'Method not allowed'},405);
      let body;try{const raw=await req.text();if(raw.length>1024)return adminJson({error:'Too large'},413);body=JSON.parse(raw||'{}');}catch{return adminJson({error:'Invalid request'},400);}
      if(path==='/admin/together/create'){
        const result=await createRoom(env);return adminJson(await result.json(),result.status);
      }
      if(path==='/admin/together/admit'&&typeof body?.code==='string'&&CODE.test(body.code)){
        const result=await registryCall(env,'/lookup',{code:body.code});
        if(!result.ok)return adminJson({error:'Room not active'},404);
        return adminJson({ticket:await issueTicket(env,body.code,typeof body.login==='string'&&/^[a-z0-9_.-]{1,24}$/.test(body.login)?body.login:undefined)});
      }
      if(path==='/admin/together/list'){
        const result=await registryCall(env,'/list');return adminJson(await result.json(),result.status);
      }
      if(path==='/admin/together/settings'&&typeof body?.enabled==='boolean'){
        const result=await registryCall(env,'/settings',{enabled:body.enabled});return adminJson(await result.json(),result.status);
      }
      if(path==='/admin/together/close'&&typeof body?.code==='string'&&CODE.test(body.code)){
        const result=await registryCall(env,'/lookup',{code:body.code});
        if(!result.ok)return adminJson({error:'Room not active'},404);
        const closed=await env.ROOMS.get(env.ROOMS.idFromName(body.code)).fetch('https://room.internal/admin-close',{method:'POST'});
        if(!closed.ok)return adminJson({error:'Unable to close room'},503);
        await registryCall(env,'/remove',{code:body.code});return adminJson({ok:true});
      }
      return adminJson({error:'Invalid administrative request'},400);
    }
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
    if(path==='/health'&&req.method==='GET')return json({service:'zm-together',version:2});
    if(path==='/rooms'&&req.method==='POST'){
      if(!env.CREATE_KEY)return error('Room creation is not configured',503);
      if(Number(req.headers.get('Content-Length')||0)>4096)return error('Too large',413);
      let body;try{const raw=await req.text();if(raw.length>4096)return error('Too large',413);body=JSON.parse(raw);}catch{return error('Invalid request');}
      if(body?.key!==env.CREATE_KEY)return error('Invalid creation key',403);
      return createRoom(env);
    }
    const match=path.match(/^\/rooms\/([A-HJ-NP-Z2-9]{6}|[a-f0-9]{32})\/ws$/);
    if(match&&req.method==='GET'&&req.headers.get('Upgrade')?.toLowerCase()==='websocket')return env.ROOMS.get(env.ROOMS.idFromName(match[1])).fetch(req);
    return error('Not found',404);
  }
};
export class ListeningRoom extends DurableObject {
  async fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/admin-close'&&req.method==='POST'){await this.end();return json({ok:true});}
    if(path==='/init'&&req.method==='POST'){
      if(await this.ctx.storage.get('room'))return error('Already exists',409);
      const {hostKey,code}=await req.json();if(typeof hostKey!=='string'||!HOST_KEY.test(hostKey)||typeof code!=='string'||!CODE.test(code))return error('Bad key');
      const expires=Date.now()+TTL;
      await this.ctx.storage.put('room',{hostKey,expires,code});await this.ctx.storage.setAlarm(expires);return json({ok:true});
    }
    const room=await this.ctx.storage.get('room');
    if(!room||room.expires<=Date.now())return error('Room expired',404);
    if(this.ctx.getWebSockets().length>=8)return error('Room full',429);
    const [client,server]=Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);server.serializeAttachment({role:'pending',last:0});
    return new Response(null,{status:101,webSocket:client});
  }
  members(){return this.ctx.getWebSockets().filter(ws=>['host','guest'].includes(ws.deserializeAttachment()?.role));}
  broadcast(data){for(const ws of this.members())send(ws,data);}
  count(){
    const count=this.members().length;
    this.broadcast({type:'members',count});
    const timestamp=Date.now();
    this.ctx.waitUntil((async()=>{
      const room=await this.ctx.storage.get('room');
      if(room?.code)await registryCall(this.env,'/count',{code:room.code,count,timestamp});
    })().catch(()=>{}));
  }
  async webSocketMessage(ws,raw){
    if(typeof raw!=='string'||raw.length>8192){ws.close(1009,'Too large');return;}
    let msg;try{msg=JSON.parse(raw);}catch{return;}
    if(!msg||typeof msg!=='object')return;
    const a=ws.deserializeAttachment();if(!a)return;
    const now=Date.now();if(msg.type==='state'&&now-a.last<150)return; if(msg.type==='state'){a.last=now;ws.serializeAttachment(a);}
    if(a.role==='pending'){
      if(msg.type!=='join'){ws.close(1008,'Join required');return;}
      const room=await this.ctx.storage.get('room');if(!room||room.expires<=now){ws.close(1008,'Room expired');return;}
      if(!await validTicket(this.env,room.code,msg.ticket,now)){send(ws,{type:'error',message:'Войдите в аккаунт или подключитесь заново.'});ws.close(1008,'Account ticket required');return;}
      // Consume admission once, including concurrent attempts. Old nonces expire with the room.
      const nonce=msg.ticket.split('.')[2];const used=await this.ctx.storage.transaction(async tx=>{const key='admission:'+nonce;if(await tx.get(key))return true;await tx.put(key,true);return false;});
      if(used){ws.close(1008,'Ticket already used');return;}
      const host=this.members().find(s=>isHost(s.deserializeAttachment()));
      if(msg.hostKey!==undefined){if(msg.hostKey!==room.hostKey||host){ws.close(1008,'Invalid host');return;}a.role='host';const fields=msg.ticket.split('.');if(fields.length===5){a.login=String.fromCharCode(...fields[3].match(/../g).map(x=>parseInt(x,16)));} }
      else{if(!host){send(ws,{type:'error',message:'Ведущий ещё не подключён'});ws.close(1008,'Host absent');return;}a.role='guest';}
      ws.serializeAttachment(a);send(ws,{type:'joined',protocol:2,role:a.role,serverTime:now,hostLogin:a.role==='host'?a.login:host?.deserializeAttachment()?.login});
      const state=await this.ctx.storage.get('state');if(state)send(ws,{type:'state',state});this.count();return;
    }
    if(msg.type==='ping'){send(ws,{type:'pong',echo:msg.echo,serverTime:now});return;}
    if(!isHost(a))return;
    if(msg.type==='end'){await this.end();return;}
    if(msg.type!=='state')return;
    const state=validateState(msg.state);if(!state)return;
    const saved={...state,serverTime:now,hostLogin:a.login};await this.ctx.storage.put('state',saved);this.broadcast({type:'state',state:saved});
  }
  async end(){
    for(const ws of this.ctx.getWebSockets()){send(ws,{type:'ended'});try{ws.close(1000,'Room ended');}catch{}}
    const room=await this.ctx.storage.get('room');
    await this.ctx.storage.deleteAll();await this.ctx.storage.deleteAlarm();
    if(room?.code)this.ctx.waitUntil(registryCall(this.env,'/remove',{code:room.code}).catch(()=>{}));
  }
  async webSocketClose(ws){const a=ws.deserializeAttachment();try{ws.serializeAttachment({role:'closed'});ws.close(1000,'Closed');}catch{}if(isHost(a))await this.end();else this.count();}
  async webSocketError(ws){await this.webSocketClose(ws);}
  async alarm(){await this.end();}
}

// Registry stores only room identifiers, counts and expiry, not host keys or music.
// All requests to it are internal binding calls.
export class RoomRegistry extends DurableObject {
  async fetch(req){
    const path=new URL(req.url).pathname;
    if(req.method!=='POST')return error('Method not allowed',405);
    const q=await req.json();
    return this.ctx.storage.transaction(async tx=>{
      const now=Date.now();
      const rooms=await tx.get('rooms')||{};
      const enabled=(await tx.get('enabled'))!==false;
      for(const [code,room] of Object.entries(rooms))if(room.expires<=now)delete rooms[code];
      const save=()=>tx.put('rooms',rooms);
      if(path==='/list'){
        await save();
        const active=Object.entries(rooms).filter(([,r])=>r.active).map(([code,r])=>({code,created:r.created,expires:r.expires,count:r.count,updated:r.updated}));
        return json({enabled,rooms:active,limit:100});
      }
      if(path==='/settings'&&typeof q.enabled==='boolean'){await tx.put('enabled',q.enabled);return json({ok:true});}
      if(typeof q.code!=='string'||!CODE.test(q.code))return error('Invalid room');
      const room=rooms[q.code];
      if(path==='/reserve'){
        if(!enabled)return error('Room creation paused',503);
        if(Object.keys(rooms).length>=100)return error('Room limit reached',429);
        if(room)return error('Room already registered',409);
        rooms[q.code]={active:false,created:now,expires:now+60000,count:0,updated:now};
      }else if(path==='/activate'){
        if(!room)return error('Reservation expired',404);
        room.active=true;room.expires=room.created+TTL;room.updated=now;
      }else if(path==='/count'){
        if(!room?.active)return error('Room not active',404);
        if(!Number.isInteger(q.count)||q.count<0||q.count>8||!Number.isFinite(q.timestamp))return error('Invalid count');
        if(q.timestamp>=room.updated){room.count=q.count;room.updated=q.timestamp;}
      }else if(path==='/remove'){
        delete rooms[q.code];
      }else if(path==='/lookup'){
        return room?.active?json({ok:true}):error('Room not active',404);
      }else return error('Not found',404);
      await save();return json({ok:true});
    });
  }
}
