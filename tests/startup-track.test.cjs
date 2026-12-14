const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const choose = require('../src/startup-track.js');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('startup excludes previous selection, preserves queue, removes duplicate IDs', () => {
  const ids = ['bbq','a','b','a','c'];
  assert.deepEqual(choose(ids,'bbq',()=>true,()=>0), {first:'a',queue:['a','b','c','bbq']});
  assert.deepEqual(choose(ids,'a',()=>true,()=>0.99), {first:'c',queue:['c','bbq','a','b']});
  assert.deepEqual(ids,['bbq','a','b','a','c']);
});
test('startup handles offline, empty and one-track libraries', () => {
  assert.equal(choose(['a','b'],'a',id=>id==='a').first,'a');
  assert.equal(choose(['a','b'],'a',()=>false).first,null);
  assert.deepEqual(choose([],null),{queue:[],first:null});
  assert.equal(choose(['a','b','c'],'a',id=>id!=='b').first,'c');
});
test('desktop startup previews a track without autoplay and first Play selects that track', () => {
  const js=read('src/player.js');
  const player={shuffle:false}; const state={settings:{lastStartupTrack:'bbq'}};
  let plays=0, toggles=0, saves=0;
  const c=vm.createContext({player,state,window:{ZmStartupQueue:(...args)=>choose(...args,()=>true,()=>0)},sourceTrackIds:()=>['bbq','a','b'],saveState:()=>saves++,playIndex:i=>{assert.equal(i,0);plays++;player.startupPreview=false;},engine:{toggle:()=>toggles++}});
  vm.runInContext(js.slice(js.indexOf('function selectStartupTrack('),js.indexOf('function startQueue(')),c);
  c.selectStartupTrack();
  assert.equal(plays,0);assert.equal(player.queue[0],'a');assert.equal(state.settings.lastStartupTrack,'a');assert.equal(saves,1);
  c.togglePlayer();assert.equal(plays,1);c.togglePlayer();assert.equal(toggles,1);
  assert.match(read('src/app.js'),/renderSourceBar\(\);\s*selectStartupTrack\(\)/);
});
test('Android chooses playable tracks once, without starting playback, on first available library',()=>{
  const js=read('android-app/src/main.js');
  const P={queue:[],qi:-1,shuffle:false};const tracks={a:{id:'a'},b:{id:'b'}};
  const calls=[]; const data={zm_last_startup:'a'};
  const c=vm.createContext({P,window:{ZmStartupQueue:choose},allIds:()=>['a','b'],trackById:id=>tracks[id],localMedia:t=>t.id==='b'?'local':null,connected:false,startupPicked:false,store:{get:k=>data[k],set:(k,v)=>data[k]=v},renderAll:()=>{},playIndex:(i,autoplay)=>{calls.push([i,autoplay]);P.qi=i;c.startupPicked=true;}});
  vm.runInContext(js.slice(js.indexOf('function onLibrary()'),js.indexOf('// ---------- подключение по USB')),c);
  c.onLibrary();assert.equal(P.queue[0],'b');assert.deepEqual(calls,[[0,false]]);assert.equal(data.zm_last_startup,'b');
  c.connected=true;c.onLibrary();assert.equal(calls.length,1);
});
test('both clients load shared startup helper and player artist links retain click handling without underline',()=>{
  for(const file of ['src/index.html','android-app/src/index.html']) assert.match(read(file),/src="startup-track.js"/);
  assert.match(read('android-app/scripts/build-web.js'),/"startup-track.js"/);
  assert.match(read('src/polish.css'),/#npArtist\.alink, #miniArtist\.alink \{ background-image: none; text-decoration: none/);
  for(const file of ['src/app.js','android-app/src/main.js']) assert.match(read(file),/closest\("\.alink"\)/);
});
