const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('src/social.js','utf8'),css=fs.readFileSync('src/visual.css','utf8');
test('Russian publication date uses short month and unpadded hour; other languages remain localized',()=>{
 const ctx={window:{ZmI18n:{lang:'ru'}}};vm.runInNewContext(js.slice(js.indexOf('  function formatTime('),js.indexOf('  window.addEventListener("zm-lang", () => root?.querySelectorAll("time[datetime]")'))+'\nthis.format=formatTime;',ctx);
 const time={dateTime:'2026-12-26T01:08:00'};ctx.format(time);assert.equal(time.textContent,'26 дек. 2026 в 1:08');ctx.window.ZmI18n.lang='en';ctx.format(time);assert.match(time.textContent,/Dec/);assert.match(time.textContent,/2026/);
});
test('post groups author with date and keeps actions and comment input in aligned wrappers',()=>{
 assert.match(js,/head\.append\(author, postTime\(post\.date\)\)/);assert.match(js,/card\.append\(actions\)/);assert.match(js,/card\.append\(commentForm\)/);assert.match(js,/if\(post\.author===session\.login\)/);assert.match(css,/\.checkin-post-actions \{display:flex;align-items:center;flex-wrap:wrap;gap:8px/);
});
test('account manager wrapper is transparent and empty status does not take space',()=>{
 assert.match(js,/account-dialog account-management-dialog/);assert.match(css,/\.account-management-dialog \.account-manager \{\s*background:none!important;border:0!important;box-shadow:none!important/);assert.match(css,/\.account-management-dialog \[role=status\]:empty \{display:none;margin:0/);
});
