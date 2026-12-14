const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('rating permission is visibly preselected, can be changed before login, and remember remains off',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){const s=read(p);assert.match(s,/id="onlineAllowRating" type="checkbox" role="switch" checked/);assert.match(s,/id="onlineRemember" type="checkbox" role="switch">/);assert.match(s,/id="onlineRatingNotice">При входе Google запросит расширенный доступ для лайков/);assert.match(s,/<svg class="online-google-icon"/);}
 assert.match(read('src/online.js'),/allowRating=byId\('onlineAllowRating'\)\?\.checked===true/);
});
test('callback remains neutral and explains browser close failure',()=>{const s=read('src-tauri/src/oauth_callback.html');assert.match(s,/Ответ Google получен/);assert.match(s,/closeButton.hidden = true/);assert.match(s,/Ctrl\+W/);});
test('Cargo preflight uses registry-validated lock rather than a hardcoded checksum',()=>{const s=read('scripts/cargo-preflight.cjs');assert.match(s,/generate-lockfile/);assert.match(s,/fetch.*--locked/);});
