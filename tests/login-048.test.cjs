const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('login requires a successful native response and keeps success visible',()=>{
 const s=read('src/online.js');assert.match(s,/if\(result\?\.connected!==true\)throw/);
 for(const p of ['src/index.html','android-app/src/index.html'])assert.match(read(p),/Google подключён/);
});
test('Android consent callback uses activity result contract and distinguishes configuration failure',()=>{
 const p=read('android-app/native/ZmYoutubePlugin.java'),a=read('android-app/native/MainActivity.java');
 assert.match(a,/registerForActivityResult\(new ActivityResultContracts\.StartIntentSenderForResult\(\)/);
 assert.match(p,/launchYoutubeAuthorization/);assert.match(p,/case 10:/);assert.match(p,/isGooglePlayServicesAvailable/);assert.doesNotMatch(p,/startIntentSenderForResult\(/);
});
test('desktop keeps PKCE and focuses main window after verified token; build helper uses own installed credentials',()=>{
 const s=read('src-tauri/src/youtube_account.rs'),h=read('scripts/build-google-exe.ps1');
 assert.match(s,/Some\("invalid_grant"\)/);assert.match(s,/Some\(token\.access_token\);super::show_main\(&app\)/);
 assert.match(h,/config\.installed\.client_id/);assert.match(h,/finally/);assert.doesNotMatch(h,/Write-Host.*secret/i);
});
