const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const filenameModule='data:text/javascript;base64,'+Buffer.from(read('android-app/src/share-filename.js')).toString('base64');
test('mobile share retains artist and title and the original format',async()=>{
 const {shareFilename}=await import(filenameModule);
 assert.equal(shareFilename({artist:'5opka, MellSher',title:'Кис-кис'},'flac'),'5opka, MellSher - Кис-кис.flac');
 assert.equal(shareFilename({artist:'Артист',title:'Трек (feat. X)'},'mp3'),'Артист - Трек (feat. X).mp3');
 assert.equal(shareFilename({title:'Track'},'m4a'),'Track.m4a');
 assert.equal(shareFilename({artist:'A/B',title:'C:D'},'wav'),'A_B - C_D.wav');
 assert.ok(Buffer.byteLength(shareFilename({artist:'я'.repeat(200),title:'t'},'flac'))<=205);
});
test('share uses original bytes and unique parent path rather than a prefixed filename',()=>{
 const src=read('android-app/src/main.js');const h=src.slice(src.indexOf('$("shareTrack").onclick'),src.indexOf('  initEq();',src.indexOf('$("shareTrack").onclick')));
 assert.match(h,/folder \+ "\/" \+ shareFilename\(track,ext\)/);
 assert.match(h,/Filesystem\.copy\(/);assert.match(h,/Filesystem\.downloadFile\(/);assert.match(h,/Share\.share\(\{ files: \[file\.uri\] \}\)/);
});
test('Android collection has four navigation items, bounded previews and full-list bulk selection',()=>{
 const h=read('android-app/src/index.html'),js=read('android-app/src/main.js');
 const nav=h.match(/<nav class="tabbar glass">([\s\S]*?)<\/nav>/)[1];
 assert.deepEqual([...nav.matchAll(/data-v="([^"]+)"/g)].map(m=>m[1]),['player','collection','sync','profile']);
 for(const name of ['library','playlists','artists'])assert.match(h,new RegExp('data-mobile-open="'+name+'"'));
 assert.match(js,/tracks\.slice\(0,8\)/);assert.match(js,/pls\.filter\(p=>p\.id!==ZmLikes\.ID\)\.slice\(0,6\)/);assert.match(js,/ZmArtists\.preview\(artistsEnv\(\),6\)/);
 assert.match(js,/for\(const t of filteredTracks\(\)\)if\(dl\[t\.id\]\)mSelected\.add/);
});
