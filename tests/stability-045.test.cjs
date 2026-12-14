const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {mergePage,pageToken,expired,RESULT_LIMIT}=require('../src/online.js');
test('online pages deduplicate, keep order, replace when new search, cap retained rows',()=>{
 const old=[{id:'a',title:'old'},{id:'b'}];
 assert.deepEqual(mergePage(old,[{id:'a',title:'new'},{id:'c'}],true),[{id:'a',title:'new'},{id:'b'},{id:'c'}]);
 assert.deepEqual(mergePage(old,[{id:'c'}],false),[{id:'c'}]);
 assert.equal(mergePage([],Array.from({length:300},(_,i)=>({id:i})),true).length,RESULT_LIMIT);
});
test('invalid page tokens and expired sessions are distinguished from quota/network errors',()=>{
 for(const x of [undefined,null,12,{},'x'.repeat(1001)])assert.equal(pageToken(x),'');
 assert.equal(pageToken('page'), 'page');
 assert.ok(expired(new Error('YouTube API: 401. При истечении сеанса войдите снова.')));
 for(const x of ['YouTube API: 403','YouTube API: 429','YouTube API: 4010','Network 401',null])assert.equal(expired(x),false);
});
test('native data checks session identity before returning; stale 401 cannot erase newer token',()=>{
 const r=fs.readFileSync('src-tauri/src/youtube_account.rs','utf8'),j=fs.readFileSync('android-app/native/ZmYoutubePlugin.java','utf8');
 assert.match(r,/session\.as_deref\(\)==Some\(token\)/);assert.match(r,/as_deref\(\)!=Some\(token\)/);
 assert.match(j,/if\(session\.equals\(token\)\)\{token=null/);assert.match(j,/if\(!session\.equals\(token\)\)/);
});
test('visualizer releases timers and class observer on teardown',()=>{
 const s=fs.readFileSync('src/audio-lab.js','utf8');assert.match(s,/root\.clearTimeout\(idle\)/);assert.match(s,/bodyObserver\.disconnect\(\)/);assert.match(s,/idle=root\.setTimeout/);
});
