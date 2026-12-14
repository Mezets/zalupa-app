const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');
const rust=fs.readFileSync('src-tauri/src/youtube_account.rs','utf8'),html=fs.readFileSync('src-tauri/src/oauth_callback.html','utf8');
test('callback page uses static CSP hashes and no external content',()=>{
 for(const tag of ['script','style']){const body=html.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))[1];const hash=crypto.createHash('sha256').update(body).digest('base64');assert.ok(rust.includes(`${tag}-src 'sha256-${hash}'`));}
 assert.match(html,/<link rel="icon" type="image\/png" href="data:image\/png;base64,\{\{ZM_FAVICON\}\}">/);assert.match(rust,/no-store, max-age=0/);assert.match(rust,/Referrer-Policy","no-referrer/);assert.match(rust,/default-src 'none'/);assert.doesNotMatch(html,/<(?:img|iframe)\b|https?:\/\//i);
});
test('callback validates state, returns neutral page, and focuses app even for denied authorization',()=>{
 assert.match(rust,/q.get\("state"\)==Some\(&state\).*req.respond\(callback_response\(brand\.as_deref\(\)\.unwrap_or\("default"\)\)\)/);assert.match(rust,/code_verifier/);assert.match(rust,/super::show_main\(&app\);\s*let \(code,redirect\)=callback/);assert.match(html,/Ответ Google получен/);assert.doesNotMatch(html,/Вход выполнен/);assert.match(html,/history.replaceState\(null, '', location.pathname\)/);assert.match(html,/window.setTimeout\(tryClose, 350\)/);
});
