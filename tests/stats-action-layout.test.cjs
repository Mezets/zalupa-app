const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('statistics buttons stay in one dedicated responsive group', () => {
  const js = src('src/social.js');
  const css = src('src/polish.css');
  assert.match(js, /const actions = make\("div"\); actions\.className = "zm-stats-actions"/);
  assert.match(js, /actions\.append\(button\("Синхронизировать сейчас"/);
  assert.match(js, /actions\.append\(clear\)/);
  assert.match(js, /privacy\.append\(actions\)/);
  assert.match(css, /#socialPrivacy \.zm-stats-actions\s*\{[^}]*display:flex;[^}]*flex-wrap:wrap;/s);
  assert.match(css, /#socialPrivacy \.zm-stats-actions > \.btn\s*\{[^}]*margin:0;/s);
});

test('statistics paragraphs remain selectable and long text wraps safely', () => {
  const css = src('src/polish.css');
  assert.match(css, /#socialPrivacy > p,\s*#statsPrivacyMount \.account-privacy > p\s*\{[^}]*overflow-wrap:anywhere;[^}]*user-select:text;/s);
  assert.match(css, /#view-stats label\.zm-toggle-row,\s*#view-settings label\.zm-toggle-row\s*\{[^}]*user-select:none;/s);
});
