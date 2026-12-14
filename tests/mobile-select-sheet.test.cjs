const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root,f),'utf8');
test('Android registers only the common select controller and declares its platform explicitly',()=>{
  const html=read('android-app/src/index.html'), main=read('android-app/src/main.js');
  assert.match(html, /data-zm-platform="android"/);
  assert.equal((html.match(/<script src="themed-select\.js">/g)||[]).length,1);
  assert.doesNotMatch(main,/import\s+["']\.\/selects\.js["']/);
  assert.equal(fs.existsSync(path.join(root,'android-app/src/selects.js')),false);
  assert.doesNotMatch(read('android-app/src/app.css'),/^\.zsel/m);
});
test('mobile bottom sheet and desktop anchored presentation are mutually exclusive',()=>{
  const js=read('src/themed-select.js'), css=read('src/profile-choice.css');
  assert.match(js,/if \(mobile\) dialog\.classList\.add\('zm-choice-bottom'\)/);
  assert.match(js,/const anchored=!mobile && matchMedia/);
  assert.match(js,/e\.preventDefault\(\); if \(!mobile\) open\(select\)/);
  assert.match(css,/\.zm-choice-dialog\.zm-choice-bottom\s*\{\s*inset:auto 0 0/);
  assert.match(css,/\.zm-choice-dialog\.zm-choice-bottom:not\(\[open\]\)\s*\{\s*display:none/);
  assert.match(css,/env\(safe-area-inset-bottom,0px\)/);
});
test('shared dropdown indicator replaces native arrows and survives Android glass background reset',()=>{
  const css=read('src/profile-choice.css');
  assert.match(css,/appearance:none;-webkit-appearance:none/);
  assert.match(css,/padding-inline-end:34px!important/);
  assert.match(css,/#app select:is\(\.select,\.input\)[\s\S]*background-image:url/);
  assert.match(css,/background-position:right 12px center!important/);
});
