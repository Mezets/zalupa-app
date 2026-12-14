const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {parseProfile}=require('../src/online.js');
const read=p=>fs.readFileSync(p,'utf8');
test('channel identity uses text and only known HTTPS avatar hosts',()=>{
 const fixture=url=>({items:[{snippet:{title:'<b>Channel</b>',thumbnails:{default:{url}}}}]});
 assert.deepEqual(parseProfile(fixture('https://yt3.ggpht.com/image')), {name:'<b>Channel</b>',avatar:'https://yt3.ggpht.com/image'});
 for(const u of ['http://yt3.ggpht.com/image','https://yt3.ggpht.com.evil.example/a','https://evil.example/a','https://a@yt3.ggpht.com/a','javascript:alert(1)'])assert.equal(parseProfile(fixture(u)).avatar,'');
 assert.equal(parseProfile({items:[]}),null);
});
test('remember login is explicit, developer settings and API key absent from user interface',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){const s=read(p);assert.match(s,/id="onlineRemember" type="checkbox" role="switch">/);assert.doesNotMatch(s,/id="onlineDesktopConfig"|id="onlineKey"/);assert.match(s,/Войти через Google/);}
});
test('desktop persistence is separate DPAPI store, restore command and compile-time client configuration',()=>{
 const n=read('src-tauri/src/youtube_account.rs'),s=read('src-tauri/src/session_store.rs');
 for(const v of ['ZM_YOUTUBE_DESKTOP_CLIENT_ID','ZM_YOUTUBE_DESKTOP_CLIENT_SECRET','yt_account_restore','"refresh_token"','youtube_session_write(&app,None)','"profile"=>"channels"'])assert.ok(n.includes(v),v);
 assert.match(s,/youtube-session\.dpapi/);assert.match(s,/windows::transform\(&bytes,false\)/);assert.match(s,/windows::transform\(value.as_bytes\(\),true\)/);assert.match(read('src-tauri/src/main.rs'),/youtube_account::yt_account_restore/);
 assert.doesNotMatch(read('src-tauri/src/backup.rs'),/youtube-session/);
});
test('Android only remembers consent intent outside backups, not bearer tokens',()=>{
 const s=read('android-app/native/ZmYoutubePlugin.java');assert.match(s,/getNoBackupFilesDir/);assert.match(s,/createNewFile\(\)/);assert.match(s,/void restore\(PluginCall call\)/);assert.match(s,/if\(result.hasResolution\(\)\)\{clearRemembered\(\);fail/);assert.match(s,/token=null;if\(!clearRemembered\(\)\)/);assert.doesNotMatch(s,/SharedPreferences|write\(token/);
});
test('login preferences have one copy inside the login gate on both platforms',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){
  const html=read(p),gate=html.slice(html.indexOf('id="onlineGate"'),html.indexOf('id="onlineAuthed"'));
  assert.equal((html.match(/id="onlineRemember"/g)||[]).length,1);
  assert.match(gate,/id="onlineAllowRating"[\s\S]*id="onlineRememberRow"[\s\S]*id="onlineRemember"/);
  assert.doesNotMatch(gate,/Настроить Google/);
 }
 assert.doesNotMatch(read('src/index.html'),/id="onlineGoogleSettings"|id="onlineConfigureGoogle"/);
 assert.match(read('src/online.js'),/configButton.hidden=false/);
 assert.doesNotMatch(read('android-app/src/index.html'),/id="onlineConfigureGoogle"/);
});
