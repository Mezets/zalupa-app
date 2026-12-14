const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const merge = require('../src/track-duplicates.js');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const track = (id, suffix, tags=[]) => ({id, title:'Same title', artist:'Artist', path:`C:/music/song${suffix}.mp3`, tags});
test('byte-identical library copies merge IDs, playlist order, and all listening counters', () => {
  const state = {tracks:[track('a',''),track('b','_1',['Рок']),track('c','_live')], playlists:[{trackIds:['b','c','a','b']}], checkins:[{trackId:'b'}], stats:{plays:{a:2,b:3,c:4},secs:{a:7,b:11},months:{'2026-11':{plays:{a:1,b:2},secs:{b:5},days:{'1':20}}}}};
  assert.equal(merge(state,[0,0,2]),1);
  assert.deepEqual(state.tracks.map(t=>t.id),['a','c']);
  assert.deepEqual(state.tracks[0].tags,['Рок']);
  assert.deepEqual(state.playlists[0].trackIds,['a','c']);
  assert.deepEqual(state.stats.plays,{a:5,c:4});
  assert.deepEqual(state.stats.secs,{a:18});
  assert.deepEqual(state.stats.months['2026-11'],{plays:{a:3},secs:{a:5},days:{'1':20}});
  assert.equal(state.checkins[0].trackId,'a');
  assert.deepEqual(state.trackAliases,{b:'a'});
  assert.equal(merge(state,[0,1]),0);
  assert.deepEqual(state.stats.plays,{a:5,c:4});
});
test('same name alone does not merge versions; invalid scan is ignored',()=>{
  const state={tracks:[track('a',''),track('b','_live')]};
  assert.equal(merge(state,[0,1]),0);
  assert.equal(merge(state,[1,1]),0);
  assert.equal(state.tracks.length,2);
});
test('same id does not double counters; old aliases follow a later merge',()=>{
  const state={tracks:[track('a',''),track('b','_1'),track('b','_2')],stats:{plays:{a:2,b:3}},trackAliases:{old:'b'}};
  assert.equal(merge(state,[0,0,0]),2);
  assert.deepEqual(state.stats.plays,{a:5});
  assert.deepEqual(state.trackAliases,{old:'a',b:'a'});
});
test('import reuses matching existing file and playlist id; artist view guards repeated ids',()=>{
  assert.match(read('src-tauri/src/main.rs'),/if let Some\(existing\) = known.find\(&src\)/);
  assert.match(read('src/app.js'),/state\.tracks\.find\(track => track\.path === paths\[i\]\)/);
  assert.match(read('src/app.js'),/pl && !pl\.trackIds\.includes\(t\.id\)/);
  assert.match(read('src/artists.js'),/new Map\(tracks\.map\(t => \[t\.id, t\]\)\)/);
});
