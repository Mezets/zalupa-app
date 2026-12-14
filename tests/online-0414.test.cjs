const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {apiDisabled}=require('../src/online.js');
test('only service-disabled 403 is blocked until manual retry',()=>{
 for(const v of ['YouTube API: 403. API не включён или недоступен для проекта.','YouTube API: 403. SERVICE_DISABLED','YouTube API: 403. accessNotConfigured'])assert.ok(apiDisabled(v));
 for(const v of ['YouTube API: 403. Недостаточно разрешений','YouTube API: 403. Лимит запросов','YouTube API: 401. API не включён','YouTube API: 4030. SERVICE_DISABLED'])assert.ok(!apiDisabled(v));
});
test('both search surfaces start with collapsed library and hidden diagnostics',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){const h=fs.readFileSync(p,'utf8');assert.match(h,/id="onlineApiIssue"[^>]* hidden/);assert.match(h,/id="onlineRetry"/);assert.match(h,/id="onlineHelp" hidden/);assert.doesNotMatch(h,/id="onlineAccount" open/);}
});
