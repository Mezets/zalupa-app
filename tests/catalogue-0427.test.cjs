const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {catalogueRows,isRelease,musicSearchURL,durationSeconds,enrichResults,durationLabel}=require('../src/online.js');
test('Topic filter preserves original ordering and distinguishes other videos without calling them clips',()=>{
 const rows=[{channel:'Band'},{channel:'Artist - Topic'},{channel:'Other'},{channel:'Another - Topic'}];
 assert.deepEqual(catalogueRows(rows,'all'),rows);assert.deepEqual(catalogueRows(rows,'releases'),[rows[1],rows[3]]);assert.deepEqual(catalogueRows(rows,'other'),[rows[0],rows[2]]);assert.equal(isRelease({channel:'Topic fan'}),false);
});
test('official music search link encodes query, cannot change host',()=>{
 const u=new URL(musicSearchURL('  музыка & # /?  '));assert.equal(u.origin,'https://music.youtube.com');assert.equal(u.pathname,'/search');assert.equal(u.searchParams.get('q'),'музыка & # /?');assert.equal(new URL(musicSearchURL('https://bad.example')).hostname,'music.youtube.com');
});
test('duration parses official ISO values and does not invent missing metadata',()=>{
 assert.equal(durationSeconds('PT3M14S'),194);assert.equal(durationLabel(194),'3:14');assert.equal(durationLabel(durationSeconds('PT1H2M3S')),'1:02:03');assert.equal(durationSeconds('PT'),null);assert.equal(durationSeconds('bad'),null);assert.equal(durationLabel(null),'');
});
test('details rejects missing, non-embeddable and age-restricted videos',()=>{
 const ids=['abcdefghijk','12345678901','abcdefghij2','abcdefghij3','abcdefghij4'];const rows=ids.map(id=>({id,title:'demo'}));const entry=id=>({id,status:{embeddable:true},contentDetails:{duration:'PT2M'}});const restricted=entry(ids[1]);restricted.contentDetails.contentRating={ytRating:'ytAgeRestricted'};const blocked=entry(ids[2]);blocked.status.embeddable=false;const live=entry(ids[3]);live.snippet={liveBroadcastContent:'live'};assert.deepEqual(enrichResults(rows,{items:[entry(ids[0]),restricted,blocked,live]}),[{...rows[0],duration:120}]);assert.deepEqual(enrichResults(rows,{}),[]);
});
test('native details requests have bounded IDs and fixed official endpoints',()=>{
 const rust=fs.readFileSync('src-tauri/src/youtube_account.rs','utf8'),java=fs.readFileSync('android-app/native/ZmYoutubePlugin.java','utf8');assert.match(rust,/s\.split\(','\)\.count\(\)<=20/);assert.match(rust,/url\.set_path\("\/youtube\/v3\/videos"\)/);assert.match(java,/\{0,19\}/);assert.match(java,/https:\/\/music\.youtube\.com\/search/);assert.match(java,/safeSearch","strict/);assert.match(rust,/safeSearch","strict/);
});
