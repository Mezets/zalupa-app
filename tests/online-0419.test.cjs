const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('online source uses the real local transport and no duplicated UI',()=>{
 const js=read('src/online.js');for(const id of ['btnPlay','btnShuffle','btnPrev','btnNext','btnLike','seek','vol','npTitle','npArtist'])assert.ok(js.includes("'"+id+"'"),id);
 for(const id of ['onlinePlayPause','onlineSeek','onlineVolumeButton','onlineTrackMenu','onlineControlRow'])assert.ok(!js.includes(id),id);
 assert.match(js,/command\('setVolume'/);assert.match(js,/command\('seekTo'/);assert.match(js,/--played/);assert.match(js,/pv\.removeEventListener\('click',click,true\)/);
});
test('both apps route the original trackActions and protect the local render',()=>{
 for(const file of ['src/player.js','android-app/src/main.js']){const js=read(file);assert.match(js,/ZmOnline\?\.isPlaying\(\)\)return window\.ZmOnline\.menuAction/);assert.match(js,/ZmOnline\?\.menuState\?\.\(\)/);}
 for(const file of ['src/index.html','android-app/src/index.html']){const html=read(file);assert.equal([...html.matchAll(/id="seek"/g)].length,1);assert.equal([...html.matchAll(/id="trackActions"/g)].length,1);assert.doesNotMatch(html,/data-action="(?:onlineLocal|onlineArtwork|onlineEmbedControls)"/);}
 assert.match(read('src/wave-home.js'),/panel\.dataset\.source=online\?'youtube':'local'/);
});
