const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { extract, createController } = require('../src/studio-palette.js');
const red = [225, 12, 10, 255], blue = [10, 40, 240, 255], gray = [90, 90, 90, 255];
const pixels = (...p) => Uint8ClampedArray.from(p.flat());
function fixture() {
  const values = new Map(), images = [];
  let time = 0, active;
  const doc = { documentElement: { dataset: {theme: 'dark'}, style: {
    setProperty: (k,v) => values.set(k,v), removeProperty: k => values.delete(k)
  }}, createElement: () => ({ getContext: () => ({
    drawImage: img => { active = img; }, getImageData: () => {
      if (active.blocked) throw Error('canvas inaccessible');
      return {data: active.pixels};
    }
  }) }) };
  class ImageMock { constructor() { images.push(this); } }
  const controller = createController(doc, ImageMock, () => time);
  function load(img, data) { img.pixels = data; img.onload(); }
  return { values, images, doc, controller, load, advance: ms => { time += ms; } };
}
test('dominant palette preserves actual cover colors and ignores transparent pixels', () => {
  const p = extract(pixels(red, red, blue, [0,255,0,0]));
  assert.deepEqual(p.primary, red.slice(0,3));
  assert.deepEqual(p.secondary, blue.slice(0,3));
  assert.deepEqual(extract(pixels(gray, gray)).secondary, gray.slice(0,3));
  assert.equal(extract(pixels([255,0,0,0])), null);
});
test('switching tracks ignores stale loads and stale errors, then restores fallback on no cover', () => {
  const { values, images, controller, load } = fixture();
  controller.update('A'); controller.update('B');
  load(images[1], pixels(blue));
  load(images[0], pixels(red)); images[0].onerror();
  assert.equal(values.get('--cover-primary'), '10 40 240');
  controller.update(null); assert.equal(values.size, 0);
  load(images[1], pixels(blue)); assert.equal(values.size, 0);
});
test('same cover is not decoded repeatedly; same URL with new revision reloads', () => {
  const { values, images, controller, load, doc } = fixture();
  controller.update('A', '1'); controller.update('A', '1');
  assert.equal(images.length, 1);
  load(images[0], pixels(red)); controller.update('A', '1');
  assert.equal(images.length, 1);
  doc.documentElement.dataset.theme = 'light'; controller.refreshTheme();
  assert.match(values.get('--orb1'), /80%\)$/);
  controller.update('A', '2'); assert.equal(images.length, 2);
  load(images[1], pixels(blue)); assert.equal(values.get('--cover-primary'), '10 40 240');
});
test('failed cover reads use fallback and can retry without a load loop', () => {
  const { values, images, controller, advance, load } = fixture();
  controller.update('A'); images[0].blocked = true; load(images[0], pixels(red));
  assert.equal(values.size, 0);
  controller.update('A'); assert.equal(images.length, 1);
  advance(5000); controller.update('A'); assert.equal(images.length, 2);
  load(images[1], pixels(red)); assert.equal(values.get('--cover-primary'), '225 12 10');
});
test('shared palette is loaded before both players and included in Android build', () => {
  const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
  assert.match(read('src/index.html'), /src="studio-palette\.js"[\s\S]*src="player\.js"/);
  assert.match(read('android-app/src/index.html'), /src="studio-palette\.js"[\s\S]*src="app\.js"/);
  assert.match(read('android-app/scripts/build-web.js'), /"studio-palette\.js"/);
  assert.match(read('src/player.js'), /ZmCoverTint\.update\(coverUrl\(t\)\)/);
  assert.match(read('android-app/src/main.js'), /ZmCoverTint\.update\(coverSrc\(t\)/);
  assert.match(read('src/polish.css'), /rgb\(var\(--cover-primary,/);
  assert.match(read('src/polish.css'), /rgb\(var\(--cover-secondary,/);
  assert.doesNotMatch(read('src/polish.css'), /--studio-hue/);
});
test('previous artwork palette stays while the new image is loading', () => {
  const {values,images,controller,load}=fixture();
  controller.update('pink');load(images[0],pixels([245,80,170,255]));
  controller.update('white');assert.equal(values.get('--cover-primary'),'245 80 170');
  load(images[1],pixels([255,255,255,255]));assert.equal(values.get('--cover-primary'),'255 255 255');
  controller.update('broken');images[2].onerror();assert.equal(values.size,0);
});
test('cover color transitions use interpolable color properties and respect reduced motion',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../src/polish.css'),'utf8');
  assert.match(css,/@property --studio-transition-primary\s*\{\s*syntax:\s*'<color>'/);
  assert.match(css,/transition: --studio-transition-primary 1\.2s ease-in-out, --studio-transition-secondary 1\.2s ease-in-out/);
  assert.match(css,/prefers-reduced-motion:reduce\)\{html\[data-skin="wave"\]\{transition:none\}\}/);
});
