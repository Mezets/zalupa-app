const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const {create,streamURL,capabilities}=require('../src/audio-providers.js');
test('direct stream validates HTTPS and never treats YouTube links as audio',()=>{
 for(const bad of ['','not a URL','http://example.test/a','file:///a','javascript:alert(1)','https://u:p@example.test/a','https://youtube.com/watch?v=abc','https://r1.googlevideo.com/a','https://youtu.be/abc'])assert.throws(()=>streamURL(bad));
 assert.equal(streamURL(' https://example.test/a.wav?key=1 '),'https://example.test/a.wav?key=1');
});
test('stream records are session scoped and use the direct URL without local conversion',()=>{
 const p=create(),a=p.makeStream('https://example.test/a.wav',' Song ');assert.equal(a.title,'Song');assert.equal(p.lookup(a.id),a);assert.equal(p.resolve(a,()=>assert.fail()),a.path);
 const b=p.makeStream('https://example.test/b.wav','');assert.notEqual(a.id,b.id);assert.equal(p.lookup(a.id),null);assert.equal(b.title,'Аудиопоток');assert.equal(create().lookup(b.id),null);
 const t={path:'C:/a.mp3'};assert.equal(p.resolve(t,x=>'local:'+x.path),'local:C:/a.mp3');
});
test('source capability contract distinguishes direct audio and the visible embed',()=>{
 const p=create(),t=p.makeStream('https://example.test/a.wav');assert.equal(p.active,'local');p.select(t);assert.equal(p.active,'stream');p.selectVideo();assert.equal(p.active,'youtube');p.stopVideo();assert.equal(p.active,'stream');p.select({path:'local'});assert.equal(p.active,'local');
 assert.equal(capabilities.youtube.fft,false);assert.equal(capabilities.stream.fft,true);assert.equal(capabilities.stream.crossfade,false);assert.equal(capabilities.stream.library,false);
});
test('both apps use the same provider script and the original transport',()=>{
 for(const name of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(name,'utf8');assert.equal((html.match(/id="streamForm"/g)||[]).length,0);assert.equal((html.match(/id="seek"/g)||[]).length,1);assert.ok(html.indexOf('src="audio-providers.js"')<html.indexOf('src="online.js"'));}
 assert.match(fs.readFileSync('android-app/scripts/build-web.js','utf8'),/"audio-providers.js"/);
 for(const name of ['src/player.js','android-app/src/main.js']){const s=fs.readFileSync(name,'utf8');assert.match(s,/ZmAudioProviders\.playStream/);assert.match(s,/provider === "stream"/);}
});
