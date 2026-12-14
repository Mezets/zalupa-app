const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Native hover labels are removed from controls without removing accessible names',()=>{
 for(const file of ['src/index.html','android-app/src/index.html']){
  const html=read(file);
  assert.doesNotMatch(html,/<(?:button|input|span)\b[^>]*\s+title\s*=/i);
  assert.match(html,/<title>ZalupaMusic<\/title>/);
 }
 assert.match(read('src/index.html'),/<input id="vol"[^>]*aria-label="Громкость"/);
 assert.match(read('src/index.html'),/<button id="btnShuffle"[^>]*aria-label="Перемешать"/);
 assert.match(read('android-app/src/index.html'),/<button id="mPrev"[^>]*aria-label="Предыдущий трек"/);
 for(const file of ['src/wave-home.js','src/social.js','src/personalize.js','src/artists.js','android-app/src/main.js']){
  const js=read(file);
  assert.doesNotMatch(js,/<button\b[^>]*\s+title\s*=/i);
  assert.doesNotMatch(js,/(?:\bb|\bchange|\beditName|\bgear)\.title\s*=/);
 }
 assert.match(read('android-app/src/main.js'),/b\.setAttribute\("aria-label", label\)/);
});
