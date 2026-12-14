const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {validId,searchURL,parseResults,embedURL}=require('../src/online.js');
test('online search uses only official API, strict safe search, embeddable music and explicit query',()=>{
 const u=new URL(searchURL('  тест & music  ','test-key','next'));
 assert.equal(u.origin,'https://www.googleapis.com');assert.equal(u.pathname,'/youtube/v3/search');
 for(const [k,v] of Object.entries({q:'тест & music',key:'test-key',pageToken:'next',safeSearch:'strict',videoEmbeddable:'true',videoSyndicated:'true',videoCategoryId:'10',type:'video'}))assert.equal(u.searchParams.get(k),v);
});
test('parse ignores invalid IDs, live broadcasts and duplicates',()=>{
 const item={id:{videoId:'abcdefghijk'},snippet:{title:'<b>Track</b>',channelTitle:'Channel'}};
 assert.deepEqual(parseResults({items:[item,item,{id:{videoId:'../invalid'},snippet:{}},{id:{videoId:'12345678901'},snippet:{liveBroadcastContent:'live'}}]}),[{id:'abcdefghijk',title:'<b>Track</b>',channel:'Channel',thumbnail:'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg'}]);
});
test('queue uses visible official embed without autoplay or arbitrary URLs',()=>{
 const u=new URL(embedURL(['abcdefghijk','12345678901','bad','abcdefghijk']));
 assert.equal(u.origin,'https://www.youtube.com');assert.equal(u.pathname,'/embed/abcdefghijk');assert.equal(u.searchParams.get('playlist'),'12345678901');assert.equal(u.searchParams.get('autoplay'),'0');assert.equal(u.searchParams.get('controls'),'1');assert.throws(()=>embedURL(['bad']));assert.equal(validId('abcdefghijk'),true);
});
test('both apps have separate online view and stop when local player resumes',()=>{
 const read=p=>fs.readFileSync(p,'utf8');for(const p of ['src/index.html','android-app/src/index.html']){assert.match(read(p),/id="(?:view|v)-online"/);assert.match(read(p),/src="online.js"/);}
 assert.match(read('src/audio.js'),/ZmOnline\?\.stop/);assert.match(read('android-app/src/main.js'),/ZmOnline\?\.stop/);assert.match(read('android-app/scripts/build-web.js'),/"online.js", "online.css"/);assert.ok(read('src/index.html').indexOf('src="online.js"')<read('src/index.html').indexOf('src="player.js"'));
});
