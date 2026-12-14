
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=(await readFile(new URL('./worker.mjs',import.meta.url),'utf8'))
 .replace("import { DurableObject } from 'cloudflare:workers';","class DurableObject {constructor(ctx,env){this.ctx=ctx;this.env=env;}}")
 .replace("'./protocol.mjs'",JSON.stringify(new URL('./protocol.mjs',import.meta.url).href));
const {default:worker,RoomRegistry,ListeningRoom}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function storage(){
 const data=new Map();
 return {async get(key){return structuredClone(data.get(key));},async put(key,v){data.set(key,structuredClone(v));},async transaction(fn){return fn(this);},async setAlarm(){},async deleteAlarm(){},async deleteAll(){data.clear();}};
}
function setup(){
 const env={CREATE_KEY:'create-secret',TOGETHER_ADMIN_KEY:'a'.repeat(48)},rooms=new Map(),pending=[];
 const ctx=()=>({storage:storage(),getWebSockets:()=>[],waitUntil(p){pending.push(p);}});
 const reg=new RoomRegistry(ctx(),env);
 const stub=obj=>({fetch:(input,options)=>obj.fetch(input instanceof Request?input:new Request(input,options))});
 env.REGISTRY={idFromName:x=>x,get:()=>stub(reg)};
 env.ROOMS={idFromName:x=>x,get:x=>{if(!rooms.has(x))rooms.set(x,new ListeningRoom(ctx(),env));return stub(rooms.get(x));}};
 const call=(path,body={},key)=>worker.fetch(new Request('https://example.test'+path,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(body)}),env);
 const admin=(action,body={})=>call('/admin/together/'+action,body,env.TOGETHER_ADMIN_KEY);
 return {call,admin,env,rooms,reg,pending};
}
test('admin endpoints reject missing or creation keys',async()=>{
 const {call,env}=setup();
 assert.equal((await call('/admin/together/list')).status,401);
 assert.equal((await call('/admin/together/list',{},env.CREATE_KEY)).status,401);
 assert.equal((await call('/admin/together/list',{},'b'.repeat(48))).status,401);
});
test('create, list, and close a room without exposing host keys',async()=>{
 const {call,admin,env,rooms}=setup();
 assert.equal((await call('/rooms',{key:'bad'})).status,403);
 const created=await call('/rooms',{key:env.CREATE_KEY});assert.equal(created.status,201);
 const {code,hostKey}=await created.json();
 const list=await (await admin('list')).json();
 assert.equal(list.rooms.length,1);assert.equal(list.rooms[0].code,code);
 assert.equal(JSON.stringify(list).includes(hostKey),false);
 assert.equal((await admin('close',{code})).status,200);
 assert.equal((await (await admin('list')).json()).rooms.length,0);
 assert.equal(await rooms.get(code).ctx.storage.get('room'),undefined);
});
test('pause blocks new rooms but does not close active rooms',async()=>{
 const {call,admin,env}=setup();
 await call('/rooms',{key:env.CREATE_KEY});
 assert.equal((await admin('settings',{enabled:false})).status,200);
 assert.equal((await call('/rooms',{key:env.CREATE_KEY})).status,503);
 assert.equal((await (await admin('list')).json()).rooms.length,1);
 await admin('settings',{enabled:true});
 assert.equal((await call('/rooms',{key:env.CREATE_KEY})).status,201);
});
test('registry counts update, invalid counts rejected, removed rooms stay removed',async()=>{
 const {call,admin,env,reg}=setup();
 const {code}=await (await call('/rooms',{key:env.CREATE_KEY})).json();
 const update=(count)=>reg.fetch(new Request('https://registry.internal/count',{method:'POST',body:JSON.stringify({code,count,timestamp:Date.now()+1000})}));
 assert.equal((await update(2)).status,200);
 assert.equal((await (await admin('list')).json()).rooms[0].count,2);
 assert.equal((await update(9)).status,400);
 await admin('close',{code});
 assert.equal((await update(2)).status,404);
});
test('public worker does not route internal commands',async()=>{
 const {call}=setup();
 assert.equal((await call('/admin-close')).status,404);
 assert.equal((await call('/init',{})).status,404);
});

test('account gateway can create a room only with the server-side admin secret',async()=>{
 const {call,admin,env}=setup();
 assert.equal((await call('/admin/together/create')).status,401);
 assert.equal((await call('/admin/together/create',{},env.CREATE_KEY)).status,401);
 const res=await admin('create');assert.equal(res.status,201);const room=await res.json();assert.match(room.code,/^[A-HJ-NP-Z2-9]{6}$/);assert.match(room.hostKey,/^[a-f0-9]{32}$/);assert.notEqual(room.code,room.hostKey);
 assert.equal((await (await admin('list')).json()).rooms[0].code,room.code);
 await admin('settings',{enabled:false});assert.equal((await admin('create')).status,503);
});

test('admission tickets are only issued via privileged service to active rooms',async()=>{
 const {call,admin,env}=setup();const {code}=await (await admin('create')).json();
 assert.equal((await call('/admin/together/admit',{code})).status,401);
 assert.equal((await call('/admin/together/admit',{code},env.CREATE_KEY)).status,401);
 assert.equal((await admin('admit',{code:'f'.repeat(32)})).status,404);
 const t=await (await admin('admit',{code})).json();assert.match(t.ticket,/^[A-HJ-NP-Z2-9]{6}\.\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/);assert.equal(t.ticket.split('.')[0],code);
 await admin('close',{code});assert.equal((await admin('admit',{code})).status,404);
});
