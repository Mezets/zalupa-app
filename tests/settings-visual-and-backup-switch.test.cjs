const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

test('Backup layers are six functional switches; checked state and persistence are unchanged', () => {
  const js = read('src/backup.js');
  assert.match(js, /label\.className = "zm-toggle-row zm-backup-row"/);
  assert.match(js, /checkbox\.setAttribute\("role", "switch"\)/);
  assert.match(js, /checkbox\.checked = state\.settings\.backup\.layers\.includes\(key\)/);
  assert.match(js, /checkbox\.onchange = \(\) =>/);
  assert.match(js, /state\.settings\.backup\.layers = \[\.\.\.list\.querySelectorAll\(":checked"\)\]/);
  assert.match(js, /saveState\(\)/);
  assert.match(js, /checkbox\.value = key/);
  assert.match(js, /label\.append\(caption, size, control\)/);
  assert.match(js, /control\.append\(checkbox, track\)/);
});

test('Backup layer switch size column is aligned and labels are clickable without selecting text', () => {
  const css = read('src/polish.css');
  assert.match(css, /#view-settings #backupLayers > label\.zm-backup-row\s*\{/);
  assert.match(css, /grid-template-columns:minmax\(0,1fr\) minmax\(65px,max-content\) 50px/);
  assert.match(css, /#view-settings #backupLayers \.zm-toggle-control/);
  assert.match(css, /#view-settings #backupLayers \.zm-backup-size/);
  assert.match(css, /\.zm-backup-row[\s\S]*?user-select:none/);
});

test('Desktop and Android graphics subsections have inset headings rather than border legends', () => {
  const desktop = read('src/index.html');
  const android = read('android-app/src/index.html');
  for (const html of [desktop, android]) {
    assert.match(html, /<section class="custom-font-box zm-settings-subsection"/);
    assert.match(html, /<section id="appIcons" class="app-icons zm-settings-subsection"/);
    assert.match(html, /<section class="palette-box app-icons zm-settings-subsection"/);
    assert.doesNotMatch(html, /<fieldset class="custom-font-box"/);
    assert.doesNotMatch(html, /<fieldset id="appIcons"/);
  }
  const personalized = read('src/personalize.js');
  assert.match(personalized, /<h3 class="zm-settings-heading">Цветовая гамма<\/h3>/);
  assert.match(personalized, /<h3 class="zm-settings-heading pn-title">Название приложения<\/h3>/);
});

test('Statistics privacy glass reuses active palette rather than forced dark background', () => {
  const css = read('src/polish.css');
  assert.match(css, /#statsPrivacyMount \.account-privacy \{[\s\S]*?background:var\(--glass\)/);
  assert.doesNotMatch(css, /background:color-mix\(in srgb,var\(--bg\) 86%/);
});
