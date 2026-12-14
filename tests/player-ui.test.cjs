const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
for(const [file,p,source] of [['src/player.js','player','sourceTrackIds'],['android-app/src/main.js','P','sourceIds']]) {
  const js=read(file);
  function context(queue,qi,repeat=0) {
    const state={queue:queue.slice(),baseQueue:queue.slice(),qi,repeat,source:'playlist',shuffle:true,dirty:false,recent:[]};
    const c=vm.createContext({[p]:state,[source]:()=>queue.slice(),shuffled:a=>a.slice().reverse(),renderCarousel:()=>{},renderNow:()=>{},renderNowPlaying:()=>{}});
    const grab=(name,end)=>js.slice(js.indexOf('function '+name+'('),js.indexOf('function '+end+'(',js.indexOf('function '+name+'(')));
    vm.runInContext(grab('reshuffleNow','startQueue')+'\n'+grab('nextIndex','next'),c);
    return {state,c};
  }
  test(`${file}: shuffle preserves played tracks and removes duplicate remaining ids`,()=>{
    const {state,c}=context(['a','b','a','c','c','d'],1);
    c.reshuffleNow(); assert.deepEqual(Array.from(state.queue),['a','b','d','c']); assert.equal(state.qi,1);
    state.shuffle=false;c.reshuffleNow();assert.deepEqual(Array.from(state.queue),['a','b','c','d']);
  });
  test(`${file}: repeat-one, repeat-all, and stop at queue end`,()=>{
    const {state,c}=context(['a','b'],1);
    assert.equal(c.nextIndex(false),-1); state.repeat=1;assert.equal(c.nextIndex(false),0);
    state.repeat=2;assert.equal(c.nextIndex(false),1);assert.equal(c.nextIndex(true),0);
  });
}
test('mobile daily is in collection and profile settings are not in feed',()=>{
  const html=read('android-app/src/index.html'),js=read('src/social.js');
  assert.match(html,/<section id="v-collection"[\s\S]*?id="collectionPlaylists"[\s\S]*?id="dailyHint"[\s\S]*?id="dailyMount"/);
  assert.doesNotMatch(html.slice(html.indexOf('<section id="v-player"'),html.indexOf('<section id="v-collection"')), /id="dailyMount"/);
  assert.doesNotMatch(html,/id="v-daily"/);
  assert.match(js,/manager\.showModal\(\)/); assert.match(js,/change\.onclick = \(\) => avatarFile\.click\(\)/);
  assert.doesNotMatch(js,/root\.insertBefore\(accountSettings\(\)/);
});
test('sync progress is authenticated and not inferred from media streams',()=>{
  const pc=read('src/app.js'),apk=read('android-app/src/main.js'),rust=read('src-tauri/src/phone.rs');
  assert.match(pc,/const run = !!progress\?\.running/); assert.doesNotMatch(pc,/const run = st\.active/);
  assert.match(rust,/failed <= done && done <= total/); assert.match(apk,/sync\.total - sync\.done/);
});
