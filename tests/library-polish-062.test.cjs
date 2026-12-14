const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('Jamendo removed on both platforms while keeping the session stream and shared YouTube transport',()=>{
 for(const f of ['src/index.html','android-app/src/index.html']){const html=read(f);assert.doesNotMatch(html,/jamendo/i);assert.equal((html.match(/id="streamSource"/g)||[]).length,0);assert.equal((html.match(/id="onlineVideo"/g)||[]).length,1);}
 assert.equal(fs.existsSync('src/jamendo-source.js'),false);
 for(const f of ['src/player.js','android-app/src/main.js','src/audio-providers.js','android-app/scripts/build-web.js'])assert.doesNotMatch(read(f),/jamendo/i);
});
test('filter menu separates the full-width external action and uses shared visual tokens',()=>{
 const js=read('src/online.js'),css=read('src/visual.css');assert.match(js,/btn online-external-link/);assert.match(js,/zm-online-suggestions online-genre-grid/);assert.match(css,/\.online-catalogue-filters>\.online-external-link\{grid-column:1\/-1/);assert.match(css,/\.online-filter-body\{background:var\(--zm-glass-static\);backdrop-filter:none/);
});
