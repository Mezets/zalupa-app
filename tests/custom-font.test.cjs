const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {validFont,LIMIT} = require('../src/custom-font.js');
const read = f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
function font(magic, size=12){const b=new ArrayBuffer(size);new DataView(b).setUint32(0,magic);return b;}
test('font signature and limits validate common local font formats',()=>{
 for(const magic of [0x10000,0x4f54544f,0x774f4646,0x774f4632,0x74727565])assert.equal(validFont(font(magic)),true);
 assert.equal(validFont(font(0x504b0304)),false);
 assert.equal(validFont(font(0x10000,8)),false);
 assert.equal(validFont(font(0x10000,LIMIT+1)),false);
});
test('font controls and assets included in both applications and only local storage used',()=>{
 for(const f of ['src/index.html','android-app/src/index.html']){const html=read(f);assert.match(html,/data-settings-panel="visual"[\s\S]*?id="customFontPick"/);assert.match(html,/custom-font\.js/);}
 assert.match(read('android-app/scripts/build-web.js'),/"custom-font\.js"/);
 const code=read('src/custom-font.js');assert.match(code,/indexedDB\.open/);assert.match(code,/new FontFace/);assert.doesNotMatch(code,/\bfetch\s*\(|XMLHttpRequest/);
});
test('QR scanner retains live decode and imported images, PC name translated',()=>{
 const code=read('android-app/native/SyncScannerActivity.java');assert.match(code,/extends CaptureActivity/);assert.match(code,/getFramingRect/);assert.match(code,/scanner\.setTorchOn/);assert.match(code,/ACTION_OPEN_DOCUMENT/);
 assert.match(read('android-app/native/ZmPlayerPlugin.java'),/SCAN_FORMATS", "QR_CODE"/);
 assert.match(read('src/index.html'),/data-view="phone">[\s\S]*?<\/svg>\s*Синхронизация/);
 assert.match(read('android-app/src/index.html'),/вкладка «Синхронизация»/);
});
test('desktop decorative updates confined to background; frame cancelled when stopped',()=>{
 const code=read('src/player.js');assert.match(code,/pulseBackground\?\.style\.setProperty/);assert.doesNotMatch(code,/document\.documentElement\.style\.setProperty\("--music-pulse"/);assert.match(code,/cancelAnimationFrame\(pulseFrame\)/);assert.match(code,/if \(time - pulseLast < 32\)/);
});
