const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const box={window:{}};vm.runInNewContext(read('src/artists.js'),box);
const A=box.window.ZmArtists;
const env={tracks:()=>[{id:'1',artist:'Alpha, Beta',title:'One',album:'Release',cover:null},{id:'2',artist:'beta feat. Gamma',title:'Two',album:'Release',cover:null}],plays:id=>id==='1'?3:1,coverUrl:()=>null};
test('collaborations appear once per artist with correct counts',()=>{
 const p=A.preview(env,6);assert.equal(p.total,3);assert.equal(p.items[0].name,'Beta');assert.equal(p.items[0].tracks,2);assert.equal(p.items[0].plays,4);assert.equal(p.items.find(x=>x.name==='Alpha').tracks,1);assert.equal(p.items.find(x=>x.name==='Gamma').tracks,1);
});
test('collaboration buttons preserve distinct names and escape markup',()=>{
 const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const h=A.links('Alpha, Beta <x>',esc);assert.match(h,/data-artist="Alpha"/);assert.match(h,/data-artist="Beta &lt;x&gt;"/);assert.equal((h.match(/<button/g)||[]).length,2);
});
test('collection uses a single sidebar entry and exposes all three sections',()=>{
 const h=read('src/index.html');assert.match(h,/class="nav" data-view="collection"/);assert.doesNotMatch(h,/class="nav" data-view="(?:playlists|artists|library)"/);assert.doesNotMatch(h,/id="themeBtn"/);
 for(const name of ['library','playlists','artists'])assert.match(h,new RegExp('data-collection-open="'+name+'"'));
 assert.match(h,/id="libAuto"/);assert.match(h,/id="libAdd"/);
});
test('artist commas stay in the previous artist wrapper',()=>{
 const h=A.links('MellSher, 5орка',s=>s);
 assert.match(h,/MellSher<\/button>,<\/span> <span class="artist-link-unit">/);
 assert.match(h,/5орка<\/button><\/span>$/);
});
