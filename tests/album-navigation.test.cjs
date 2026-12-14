const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const src=read('src/artists.js');
test('current track opens its album with trimmed metadata and singles fallback',()=>{
 const ctx={window:{}};vm.runInNewContext(src,ctx);const a=ctx.window.ZmArtists;
 const t={id:'1',artist:'Alpha feat. Beta',title:'One',album:' Release '},single={id:'2',artist:'Alpha',title:'Two'};
 const e={tracks:()=>[t,single],plays:()=>0,coverUrl:()=>null};
 assert.equal(a.goTrackAlbum(t,e),true);assert.equal(a.goTrackAlbum(single,e),true);assert.equal(a.goTrackAlbum(null,e),false);
 assert.equal(a.goTrackAlbum({...t,album:'other'},e),false);
});
test('duration formats actual seconds, never displays zero for missing metadata',()=>{
 const f=vm.runInNewContext(src.slice(src.indexOf('  const formatDuration'),src.indexOf('  function clearDurationJobs'))+'\nformatDuration');
 assert.equal(f(225.8),'3:45');assert.equal(f(3661),'61:01');assert.equal(f(0),'—');assert.equal(f(NaN),'—');assert.equal(f(Infinity),'—');
});
test('center artwork opens album and side covers preserve track selection',()=>{
 for(const [file,idx] of [['src/player.js','player.qi'],['android-app/src/main.js','P.qi']]){
  const s=read(file);assert.ok(s.includes(`i === ${idx} ? openCurrentAlbum() : playIndex(i)`));assert.match(s,/ZmArtists\.goTrackAlbum\(t,artistsEnv\(\)\)/);
 }
 assert.match(read('src/artists.css'),/\.ar-shelf \.ar-album \{ flex:0 0 168px; width:168px; min-width:0; max-width:168px/);
});
