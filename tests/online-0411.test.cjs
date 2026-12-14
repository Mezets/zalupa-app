const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('online UI is compact and empty queue/results are initially hidden',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){const s=read(p);for(const token of ['id="onlineResultSection" hidden','id="onlineQueueSection" hidden','id="onlineVideo" data-i18n-ignore hidden','class="online-profile-menu"','О YouTube и диагностике'])assert.ok(s.includes(token),token);}
});
test('both native modules classify API errors without exposing raw responses',()=>{
 for(const p of ['src-tauri/src/youtube_account.rs','android-app/native/ZmYoutubePlugin.java']){const s=read(p);for(const token of ['accessNotConfigured','SERVICE_DISABLED','quotaExceeded','insufficientPermissions','ACCESS_TOKEN_SCOPE_INSUFFICIENT','YouTube Data API v3'])assert.ok(s.includes(token),token);assert.doesNotMatch(s,/При истечении сеанса войдите снова/);}
});
