const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const main=read('android-app/src/main.js'), bridge=read('android-app/native/ZmPlayerPlugin.java'), native=read('android-app/native/SyncScannerActivity.java');
test('QR scanner consumes the current computed palette and validates bridge colors',()=>{
  assert.match(main,/getComputedStyle\(document\.body\)/);
  assert.match(main,/accent:hexColor\("--accent"/);
  assert.match(main,/background:hexColor\("--bg"/);
  assert.match(bridge,/new String\[\]\{"accent", "background"\}/);
  assert.match(bridge,/color\.matches\("#\[0-9a-fA-F\]\{6\}"\)/);
  assert.match(native,/accent=color\("accent"/);
  assert.match(native,/base=color\("background"/);
  assert.doesNotMatch(native,/0x(?:FFFF8EC3|FFFFB7D9|FFFFD9ED|D9A33470|E63D2036|B58F5277)/i);
});
test('scanner only renders focus circle after touch and sends a supported focus region to camera',()=>{
  assert.match(native,/if\(focusAt>0 && elapsed<850/);
  assert.match(native,/drawCircle\(focusX,focusY/);
  assert.match(native,/focusCamera\(focusX,focusY\)/);
  assert.match(native,/getMaxNumFocusAreas\(\)>0/);
  assert.match(native,/setFocusAreas\(Collections\.singletonList\(area\)\)/);
  assert.match(native,/setMeteringAreas\(Collections\.singletonList\(area\)\)/);
  assert.doesNotMatch(native,/drawCircle\(r\.exactCenterX/);
  assert.match(native,/setMarginFraction\(\.12d\)/);
  assert.match(native,/setMaxLines\(3\)/);
  assert.match(native,/ACTION_OPEN_DOCUMENT/);
});
