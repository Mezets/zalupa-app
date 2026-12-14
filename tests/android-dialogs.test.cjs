const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Android confirmation script is packaged before mods and main',()=>{
  const html = read('android-app/src/index.html');
  assert.ok(html.indexOf('src="dialogs.js"') > 0);
  assert.ok(html.indexOf('src="dialogs.js"') < html.indexOf('src="mods.js"'));
  assert.match(read('android-app/scripts/build-web.js'), /\["index.html", "app.css", "mobile-layout.css", "dialogs.js"\]/);
});
test('all four Android confirmation paths use themed dialog and await decision',()=>{
  const js = read('android-app/src/main.js');
  assert.doesNotMatch(js, /\b(?:confirm|prompt|alert)\s*\(/);
  for (const kind of ['download','connect','track','wipe']) assert.match(js, new RegExp('await window\\.ZmDialogs\\.ask\\("'+kind+'"'));
  assert.match(js,/if \(sync.running \|\| firstSyncPending\) return;/);
  assert.match(js,/if \(SERVER !== syncServer \|\| K !== syncKey\) return;\s*store.set\("zm_asked", "1"\);/);
  const mods = read('src/mods.js');
  for (const kind of ['removeMod','installMod']) assert.match(mods, new RegExp('window\\.ZmDialogs\\.ask\\("'+kind+'"'));
});
