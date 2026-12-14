const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');const css=read('src/visual.css');
test('release number is 0.6.10 with a forward Android build code',()=>{
 for(const p of ['package.json','android-app/package.json','src-tauri/tauri.conf.json'])assert.equal(JSON.parse(read(p)).version,'0.6.10');
 assert.match(read('src/version.js'),/ZM_VERSION = "0\.6\.10"/);assert.match(read('android-app/scripts/patch-android.js'),/versionCode 80062/);
});
test('desktop sidebar reuses the live brand asset without changing custom-name support',()=>{
 assert.match(read('src/index.html'),/<h1 class="logo small"><img class="app-icon-live" src="brand-icons\/default.png"/);
 assert.ok(fs.existsSync('src/brand-icons/default.png'));assert.match(read('src/app-icons.js'),/querySelectorAll\("\.app-icon-live"\)/);
 assert.match(read('src/personalize.js'),/word\.textContent = n; h\.appendChild\(word\)/);
 assert.match(css,/\.sidebar \.logo\.small > \.app-icon-live \{width:27px;height:27px/);
});
test('shared controls distinguish danger, active, primary, disabled, and round selections',()=>{
 for(const name of ['primary','danger','active','hover','edge','focus'])assert.ok(css.includes('--zm-action-'+name));
 assert.match(css,/appearance:none;-webkit-appearance:none;display:inline-grid/);
 assert.match(css,/:checked::before \{visibility:visible;\}/);
 assert.match(css,/border-radius:50%!important;transition:var\(--zm-action-transition\)/);
 assert.match(css,/opacity:\.45!important;cursor:not-allowed!important/);
});
test('quick room exit retains layout class; social destructive actions use danger styles',()=>{
 const s=read('src/together.js');const row=s.split('\n').find(x=>x.includes("exit.className='room-exit'"));assert.ok(row);assert.equal((row.match(/exit\.className=/g)||[]).length,1);
 assert.match(read('src/social.js'),/remove\.classList\.add\("post-delete","danger"\)/);
});
