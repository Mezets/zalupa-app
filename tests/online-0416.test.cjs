const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('online video host belongs to the main player, not search results, on both platforms',()=>{
 for(const [p,id] of [['src/index.html','view-player'],['android-app/src/index.html','v-player']]){
  const h=read(p);assert.match(h,new RegExp(`<section id="${id}"[^>]*>[\\s\\S]*?<div class="p-main">[\\s\\S]*?<div id="onlineVideo"[^>]*hidden`));assert.equal([...h.matchAll(/id="onlineVideo"/g)].length,1);
 }
 assert.match(read('src/app.js'),/ZmOnline\?\.onView\(name,currentView\)/);assert.match(read('android-app/src/main.js'),/ZmOnline\?\.onView\(v,curView\)/);
});
test('new surfaces use shared glass palette and local panel is hidden only in online mode',()=>{
 assert.match(read('src/visual.css'),/\.zm-panel,\.online-result,\.online-account,\.online-account-row,\.online-help\)\{\s*background:var\(--zm-glass-fill\)!important/);
 assert.match(read('src/online.css'),/\.zm-youtube-playing > :not\(\.p-main\)\{display:none!important/);
 assert.match(read('src/online.js'),/navigateTo\('player'\)/);assert.match(read('src/online.js'),/pauseLocal\(\);stop\(true\)/);
});
