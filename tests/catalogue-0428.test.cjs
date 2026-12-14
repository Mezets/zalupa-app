const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {createYouTubeDataProvider}=require('../src/music-catalogue.js');
const id=n=>String(n).padStart(11,'0');
const result=n=>({id:{videoId:id(n)},snippet:{title:'Song '+n,channelTitle:'Artist - Topic'}});
const item=n=>({contentDetails:{videoId:id(n)},snippet:{title:'Song '+n,videoOwnerChannelTitle:'Artist - Topic'}});
const details=(n,extra={})=>({id:id(n),status:{embeddable:true},contentDetails:{duration:'PT3M'},...extra});
test('provider capabilities describe actual source, no invented album or artist support',()=>{
 const p=createYouTubeDataProvider(async()=>({}));assert.equal(p.id,'youtube-data');assert.equal(p.capabilities.videos,true);assert.equal(p.capabilities.albums,false);assert.equal(p.capabilities.tracks,false);assert.ok(Object.isFrozen(p.capabilities));assert.throws(()=>createYouTubeDataProvider(null));
});
test('provider search normalizes source, playback reference, duration and cursor',async()=>{
 const calls=[];const p=createYouTubeDataProvider(async a=>{calls.push(a);return a.kind==='search'?{items:[result(1),result(2),result(1)],nextPageToken:'next'}:{items:[details(1),details(2,{status:{embeddable:false}})]};});
 const page=await p.search({query:' demo ',page:'old'});assert.deepEqual(calls,[{kind:'search',query:'demo',page:'old'},{kind:'details',query:`${id(1)},${id(2)}`}]);assert.equal(page.nextPageToken,'next');assert.equal(page.rows.length,1);assert.deepEqual(page.rows[0].playback,{provider:'youtube-embed',videoId:id(1)});assert.equal(page.rows[0].source,'youtube-data');assert.equal(page.rows[0].kind,'video');assert.equal(page.rows[0].duration,180);assert.equal(page.rows[0].album,undefined);
});
test('cancelled search cannot schedule details or publish stale results',async()=>{
 let current=true,calls=0;const p=createYouTubeDataProvider(async()=>{calls++;current=false;return {items:[result(1)]};});assert.equal(await p.search({query:'demo',isCurrent:()=>current}),null);assert.equal(calls,1);
 current=true;calls=0;const q=createYouTubeDataProvider(async a=>{calls++;if(a.kind==='search')return {items:[result(1)]};current=false;return {items:[details(1)]};});assert.equal(await q.search({query:'demo',isCurrent:()=>current}),null);assert.equal(calls,2);
});
test('library checks video eligibility in batches of at most 20, including age restrictions',async()=>{
 const calls=[];const p=createYouTubeDataProvider(async a=>{calls.push(a);if(a.kind==='items')return {items:Array.from({length:45},(_,i)=>item(i)),nextPageToken:'same'};return {items:a.query.split(',').map(s=>details(Number(s),Number(s)===21?{contentDetails:{contentRating:{ytRating:'ytAgeRestricted'}}}:{}))};});
 const page=await p.library({kind:'items',playlist:'PL_demo',page:'same'});assert.deepEqual(calls.slice(1).map(a=>a.query.split(',').length),[20,20,5]);assert.equal(page.rows.length,44);assert.ok(!page.rows.some(t=>t.id===id(21)));assert.equal(page.nextPageToken,'');assert.equal(page.rows[0].duration,180);
});
test('playlist list does not request video details or fabricate playback references',async()=>{
 const calls=[];const p=createYouTubeDataProvider(async a=>{calls.push(a);return {items:[{id:'PL_demo',snippet:{title:'List'},contentDetails:{itemCount:3}}]};});const page=await p.library({kind:'playlists'});assert.equal(calls.length,1);assert.equal(page.rows[0].kind,'playlist');assert.equal(page.rows[0].playback,undefined);assert.equal(page.rows[0].count,3);
});
test('malformed input rejected before network, native errors propagated',async()=>{
 let calls=0;const p=createYouTubeDataProvider(async()=>{calls++;throw Error('YouTube API: 403');});await assert.rejects(p.search({query:' '}),/Некорректный запрос/);await assert.rejects(p.library({kind:'rate'}),/Неизвестный раздел/);await assert.rejects(p.library({kind:'items',playlist:'bad/url'}),/Некорректный плейлист/);assert.equal(calls,0);await assert.rejects(p.search({query:'demo'}),/403/);assert.equal(calls,1);
});
test('both apps load catalogue before online controller and Android build includes it',()=>{
 for(const f of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(f,'utf8');const i=html.indexOf('src="music-catalogue.js"');assert.ok(i>=0&&i<html.indexOf('src="online.js"'));}assert.match(fs.readFileSync('android-app/scripts/build-web.js','utf8'),/"music-catalogue.js"/);const js=fs.readFileSync('src/online.js','utf8');assert.match(js,/await catalogue\.search/);assert.match(js,/await catalogue\.library/);
});
