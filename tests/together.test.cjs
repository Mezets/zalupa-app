const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const C=require('../src/together-core.js');
const file={id:'local',title:'Трек',artist:'Артист',album:'Альбом',duration:180};
test('Together matches local files by metadata, not by device ID',()=>{
 const t={...file,id:'remote',title:'  ТРЕК  '};assert.equal(C.match(t,[file]),file);assert.equal(C.match({...t,duration:190},[file]),null);assert.equal(C.match({...t,album:'Другой'},[file]),null);
});
test('Together refuses ambiguous versions or missing files',()=>{
 assert.equal(C.match(file,[]),null);assert.equal(C.match(file,[file,{...file,id:'second'}]),null);assert.equal(C.match(file,[file,{...file,album:'Live'}]),file);
});
test('Together predicts current position with server clock and playback speed',()=>{
 const s={track:file,position:30,playing:true,rate:1.5,serverTime:1000};assert.equal(C.target(s,3000),33);assert.equal(C.target({...s,playing:false},3000),30);assert.equal(C.target({...s,position:179},3000),180);
});
test('Together detects seek, pause and track change without sending steady playback every tick',()=>{
 const a={track:file,position:30,playing:true,rate:1};assert.equal(C.changed(a,{...a,position:31},1),false);assert.equal(C.changed(a,{...a,position:42},1),true);assert.equal(C.changed(a,{...a,playing:false},1),true);assert.equal(C.changed(a,{...a,track:{...file,title:'Next'}},1),true);
});
test('Together accepts only HTTPS base URLs, rejects credentials and query strings',()=>{
 assert.equal(C.endpoint('https://example.workers.dev/'),'https://example.workers.dev');for(const url of ['http://example.org','https://user:pass@example.org','https://example.org/path','https://example.org/?secret=a'])assert.throws(()=>C.endpoint(url));
});
test('Compact invitations round-trip all 128 bits and accept legacy hexadecimal codes',()=>{
 const room='00112233445566778899aabbccddeeff', invite=C.inviteCode(room);
 assert.match(invite,/^[A-Za-z0-9_-]{22}$/);
 assert.equal(C.roomCode(invite),room);
 assert.equal(C.roomCode(room.toUpperCase()),room);
 assert.equal(C.roomCode(invite.slice(0,-1)+'x'),'');
});
test('Server validates messages and removes arbitrary fields including file paths',async()=>{
 const {validateState,randomCode,CODE}=await import('../together-server/protocol.mjs');const v=validateState({track:{...file,path:'/private/file.mp3'},position:1,playing:true,rate:1,other:'secret'});assert.deepEqual(v,{track:{title:file.title,artist:file.artist,album:file.album,duration:180},position:1,playing:true,rate:1});assert.equal(validateState({...v,position:-5}),null);assert.equal(validateState({...v,rate:99}),null);assert.equal(validateState({...v,track:{...file,title:'x'.repeat(513)}}),null);assert.match(randomCode(),CODE);assert.notEqual(randomCode(),randomCode());
});
test('Server rejects guest state updates and requires the separate host secret',async()=>{
 const proto=await import('../together-server/protocol.mjs');
 const src=fs.readFileSync(path.join(__dirname,'../together-server/worker.mjs'),'utf8').replace(/^import .*\n/gm,'').replace('export default {','globalThis.worker = {').replace('export class ListeningRoom','globalThis.ListeningRoom = class ListeningRoom').replace('export class RoomRegistry','globalThis.RoomRegistry = class RoomRegistry');
 const map=new Map([['room',{hostKey:'a'.repeat(32),code:'b'.repeat(32),expires:Date.now()+60000}]]),sockets=[];
 const storage={transaction:async fn=>fn(storage),get:async k=>map.get(k),put:async(k,v)=>map.set(k,v),deleteAll:async()=>map.clear(),deleteAlarm:async()=>{},setAlarm:async()=>{}};
 const ctx={storage,getWebSockets:()=>sockets,waitUntil:()=>{}};const c=vm.createContext({...proto,Date,JSON,Response,URL,crypto,TextEncoder,Uint8Array,DurableObject:class{constructor(ctx,env){this.ctx=ctx;this.env=env;}}});vm.runInContext(src,c);const env={TOGETHER_ADMIN_KEY:"test".repeat(12),REGISTRY:{idFromName:x=>x,get:()=>({fetch:async()=>Response.json({ok:true})})}};const room=new c.ListeningRoom(ctx,env);const ticket=()=>c.issueTicket(env,"b".repeat(32),"mezets");
 const socket=()=>{const ws={a:{role:'pending',last:0},messages:[],deserializeAttachment(){return this.a;},serializeAttachment(a){this.a={...a};},send(x){this.messages.push(JSON.parse(x));},close(){this.closed=true;this.a={role:'closed'};}};sockets.push(ws);return ws;};
 const send=(ws,m)=>room.webSocketMessage(ws,JSON.stringify(m));
 const noHost=socket();await send(noHost,{type:'join'});assert.equal(noHost.closed,true);
 const invalid=socket();await send(invalid,{type:'join',ticket:await ticket(),hostKey:'wrong'});assert.equal(invalid.closed,true);
 const host=socket();await send(host,{type:'join',ticket:await ticket(),hostKey:'a'.repeat(32)});assert.equal(host.a.role,'host');
 const blocked=socket();await send(blocked,{type:'join'});assert.equal(blocked.closed,true);
 const guest=socket(),once=await ticket();await send(guest,{type:'join',ticket:once});assert.equal(guest.a.role,'guest');
 const replay=socket();await send(replay,{type:'join',ticket:once});assert.equal(replay.closed,true);
 const other=socket();await send(other,{type:'join',ticket:await c.issueTicket(env,'c'.repeat(32))});assert.equal(other.closed,true);
 const state={track:file,position:12,rate:1,playing:true};await send(guest,{type:'state',state});assert.equal(map.has('state'),false);
 await send(host,{type:'state',state:{...state,hostLogin:'spoofed'}});assert.equal(map.get('state').position,12);assert.equal(guest.messages.at(-1).state.position,12);
 assert.equal(guest.messages.at(-1).state.hostLogin,'mezets');
 assert.equal(proto.validateState({...state,hostLogin:'<invalid>'}).hostLogin,undefined);
 await send(guest,{type:'end'});assert.equal(map.has('room'),true);await send(host,{type:'end'});assert.equal(map.has('room'),false);assert.equal(guest.closed,true);
});
test('Both clients include room menu, adapter and Android bundler assets',()=>{
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');for(const p of ['src/index.html','android-app/src/index.html']){assert.match(read(p),/data-action="together"/);assert.match(read(p),/src="together-core.js"/);assert.match(read(p),/src="together.js"/);}
 assert.match(read('src/together-desktop.js'),/ZmTogether.configure/);assert.match(read('android-app/src/main.js'),/ZmTogether.configure/);assert.match(read('android-app/scripts/build-web.js'),/"together-core.js", "together.js", "together.css"/);
});

test('Six symbol invites round-trip and are case insensitive',()=>{assert.equal(C.inviteCode('ABC234'),'ABC234');assert.equal(C.roomCode('abc234'),'ABC234');assert.equal(C.roomCode('ABC2345'),'');});
