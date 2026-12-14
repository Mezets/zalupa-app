const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {nextIndex,bounded,embedURL}=require('../src/online.js');
test('online queue shuffle never selects the current track and respects boundaries',()=>{
 const q=['a','b','c'];assert.equal(nextIndex(q,1,1),2);assert.equal(nextIndex(q,2,1),-1);assert.equal(nextIndex(q,0,-1),-1);assert.equal(nextIndex([],0,1,true),-1);
 for(let i=0;i<q.length;i++)for(const r of [0,.49,.5,.99]){const n=nextIndex(q,i,1,true,()=>r);assert.ok(n>=0&&n<q.length&&n!==i);}
 assert.equal(nextIndex(['a'],0,1,true),-1);
});
test('embed control API retains standard visible controls and scopes the origin',()=>{
 const u=new URL(embedURL(['abcdefghijk'],'http://tauri.localhost'));assert.equal(u.origin,'https://www.youtube.com');assert.equal(u.searchParams.get('origin'),'http://tauri.localhost');assert.equal(u.searchParams.get('enablejsapi'),'1');assert.equal(u.searchParams.get('controls'),'1');assert.equal(u.searchParams.get('autoplay'),'0');assert.equal(new URL(embedURL(['abcdefghijk'],'null')).searchParams.has('enablejsapi'),false);
 assert.equal(bounded(-1,0,100),0);assert.equal(bounded(123,0,100),100);assert.equal(bounded(NaN,0,100),null);assert.equal(bounded('42',0,100),null);
});
test('only one visible library selector on both clients and message sender is validated',()=>{
 for(const name of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(name,'utf8');assert.match(html,/class="online-actions online-library-tabs" hidden/);assert.match(html,/id="onlineOpenPlaylists"/);assert.match(html,/id="onlineOpenLikes"/);}
 const js=fs.readFileSync('src/online.js','utf8');assert.match(js,/e\.origin!==origin\|\|e\.source!==f\.contentWindow/);assert.match(js,/c\.seek\.disabled=c\.play\.disabled=true;if\(c\.vol\)c\.vol\.disabled=true/);assert.match(js,/removeEventListener\('message',receive\)/);
});
