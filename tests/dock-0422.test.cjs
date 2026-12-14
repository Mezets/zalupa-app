const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('online navigation preserves a single visible video; only the empty host moves',()=>{
 const s=read('src/online.js');assert.match(s,/host\.before\(slot\);document\.body\.append\(host\)/);assert.equal((s.match(/document\.body\.append\(host\)/g)||[]).length,1);assert.match(s,/onView\(next,previous\)\{if\(previous==='online'&&next!=='online'\)leave\(true\)/);assert.match(s,/syncPlacement\(next\)/);assert.match(s,/if\(document\.hidden\)stop\(\)/);assert.doesNotMatch(s,/online-dock-head/);
 for(const f of ['src/player.js','android-app/src/main.js']){assert.match(read(f),/function updateMini\(\) \{\s*if\(window\.ZmOnline\?\.isPlaying\(\)\)return/);assert.match(read(f),/window\.ZmOnline\?\.stop\(\)/);}
});
test('video remains visible and decorative motion is not described as beat detection',()=>{
 const css=read('src/online.css');assert.match(css,/online-integrated iframe\{[^}]*min-height:200px/);assert.match(css,/zm-online-ring-breathe/);assert.match(css,/prefers-reduced-motion:no-preference/);assert.match(read('src/online.js'),/classList\.toggle\('zm-youtube-running',state===1\)/);
});
test('same mini bar receives metadata and transport with no separate dock',()=>{
 const js=read('src/online.js'),css=read('src/online.css');assert.match(js,/mini\?\.append\(miniSlot\)/);assert.match(js,/b\.onclick=click/);assert.match(js,/n\.onclick=onclick;n\.oninput=oninput/);assert.match(js,/miniSlot\.remove\(\)/);assert.match(js,/m\.title\.textContent=track\.title/);assert.doesNotMatch(css,/body\.zm-youtube-playing :is\(#miniPlayer,#mini\)\{display:none/);assert.match(css,/online-mini-active/);
});
