const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {searchOverview,musicLikes}=require('../src/music-catalogue.js');
const row=(id,channel,categoryId='10')=>({id,channel,categoryId});
test('overview matches artist and recent history without duplicate rows',()=>{
 const rows=[row('abcdefghijk','Band - Topic'),row('abcdefghij2','Band'),row('abcdefghij3','Other'),row('abcdefghij4','Band','22'),row('abcdefghij5','Another')];
 const now=1000000000,history=[{id:'abcdefghijk',at:now-1},{id:'abcdefghij3',at:now-2}];
 const out=searchOverview([...rows,rows[0]],{title:'band'},history,now);
 assert.deepEqual(out.matches,rows.slice(0,2));assert.deepEqual(out.replay,[rows[2]]);assert.deepEqual(out.remaining,rows.slice(3));
 assert.equal(searchOverview(rows,null,[]).matches.length,0);
});
test('likes omit nonmusic and missing category without changing remote ratings',()=>{
 assert.deepEqual(musicLikes([row('abcdefghijk','Artist'),row('abcdefghij2','Other','22'),{id:'abcdefghij3'}]).map(t=>t.id),['abcdefghijk']);
});
test('manual source panel removed from both platforms, native playback provider retained',()=>{
 for(const f of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(f,'utf8');assert.doesNotMatch(html,/data-settings(?:-panel)?="sources"|id="streamSource"/);}
 assert.ok(fs.existsSync('src/audio-providers.js'));
});
