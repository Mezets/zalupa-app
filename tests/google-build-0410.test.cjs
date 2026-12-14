const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {fromFile,findDownloaded,validate,resolveBuildEnv,CLIENT_ID,ID_ENV,SECRET_ENV}=require('../scripts/google-build.cjs');
test('desktop OAuth config is loaded from a local JSON without copying it',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-google-'));try{
 const file=path.join(dir,`client_secret_${CLIENT_ID}(1).json`);fs.writeFileSync(file,JSON.stringify({installed:{client_id:CLIENT_ID,client_secret:'fake-test-value',redirect_uris:['http://localhost']}}));
 assert.deepEqual(fromFile(file),{[ID_ENV]:CLIENT_ID,[SECRET_ENV]:'fake-test-value'});assert.deepEqual(findDownloaded([dir]),fromFile(file));assert.equal(fs.readdirSync(dir).length,1);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('Android, web and invalid credentials cannot be mistaken for Desktop JSON',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-google-'));try{const file=path.join(dir,'test.json');for(const fixture of [{installed:{client_id:CLIENT_ID}},{web:{client_id:CLIENT_ID,client_secret:'fake-test-value',redirect_uris:['http://localhost']}},{installed:{client_id:CLIENT_ID,client_secret:'fake-test-value',redirect_uris:['https://example.com']}}]){fs.writeFileSync(file,JSON.stringify(fixture));assert.throws(()=>fromFile(file));}assert.equal(findDownloaded([dir]),null);assert.throws(()=>validate(CLIENT_ID,''));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('standard build invokes config loader and Android signing report reuses prepared Gradle project',()=>{
 const exe=fs.readFileSync('build-exe.bat','utf8'),apk=fs.readFileSync('build-apk.bat','utf8');assert.match(exe,/node scripts\\google-build\.cjs %GOOGLE_MODE%/);assert.match(exe,/--offline/);assert.match(apk,/--signing-report/);assert.match(apk,/call gradlew\.bat %DAEMON% --console=plain signingReport/);assert.ok(apk.indexOf('cap sync android')<apk.indexOf('goto signing_report'));
});
test('both platforms gate online tools before login and keep opt-in at sign-in',()=>{
 for(const name of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(name,'utf8'),section=html.match(/<section id="(?:view|v)-online"[^>]*>.*?<\/section>/s)[0];assert.match(section,/id="onlineGate"/);assert.match(section,/id="onlineAuthed" hidden/);assert.doesNotMatch(section,/onlineGuest/);assert.match(section,/id="onlineGate"[\s\S]*id="onlineRememberRow"[\s\S]*id="onlineAuthed"/);assert.match(html,/id="onlineRemember" type="checkbox" role="switch">/);}
});

test('missing OAuth JSON is distinguished from explicitly offline and local-session builds',()=>{
 const result=resolveBuildEnv({KEEP:'1'},[],[]);
 assert.equal(result.configured,false);assert.equal(result.mode,'missing');assert.deepEqual(result.env,{KEEP:'1'});
 assert.equal(resolveBuildEnv({},[],[],null,true).mode,'local-session');
 assert.equal(resolveBuildEnv({},['--offline'],[],null,true).mode,'offline');
});
test('configured and offline build modes retain explicit credential behavior',()=>{
 const input={[ID_ENV]:CLIENT_ID,[SECRET_ENV]:'fake-test-value'};
 assert.equal(resolveBuildEnv(input,[],[]).configured,true);
 assert.deepEqual(resolveBuildEnv(input,['--offline'],[]).env,{});
 assert.equal(input[SECRET_ENV],'fake-test-value');
 assert.throws(()=>resolveBuildEnv({[ID_ENV]:CLIENT_ID},[],[]));
});
test('automatic JSON discovery remains available without interactive input',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-google-auto-'));try{
 const file=path.join(dir,`client_secret_${CLIENT_ID}.json`);fs.writeFileSync(file,JSON.stringify({installed:{client_id:CLIENT_ID,client_secret:'fake-test-value',redirect_uris:['http://localhost']}}));
 assert.equal(resolveBuildEnv({},[],[dir]).configured,true);
 assert.equal(resolveBuildEnv({ZM_GOOGLE_OAUTH_JSON:file},[],[]).configured,true);
 assert.throws(()=>resolveBuildEnv({ZM_GOOGLE_OAUTH_JSON:path.join(dir,'missing.json')},[],[]));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('protected client survives a new source folder and explicit setup overrides it',()=>{
 const stored={[ID_ENV]:CLIENT_ID,[SECRET_ENV]:'fake-stored-value'};
 assert.equal(resolveBuildEnv({},[],[],stored).env[SECRET_ENV],'fake-stored-value');
 assert.equal(resolveBuildEnv({...stored,[SECRET_ENV]:'fake-replacement'},[],[],stored).env[SECRET_ENV],'fake-replacement');
 assert.deepEqual(resolveBuildEnv({},['--offline'],[],stored).env,{});
});
test('client storage is separate from tokens and migration precedes refresh',()=>{
 const rust=fs.readFileSync('src-tauri/src/youtube_account.rs','utf8'),store=fs.readFileSync('src-tauri/src/session_store.rs','utf8'),ps=fs.readFileSync('scripts/oauth-config.ps1','utf8');
 assert.match(store,/youtube-oauth-client\.dpapi/);assert.match(ps,/youtube-oauth-client\.dpapi/);assert.match(ps,/DataProtectionScope\]::CurrentUser/);
 assert.doesNotMatch(ps,/refresh_token|youtube-session/);
 assert.match(rust,/struct OAuthClient \{client_id:String,client_secret:String\}/);
 const restore=rust.slice(rust.indexOf('pub async fn yt_account_restore'));
 assert.ok(restore.indexOf('remember_client(&app,&saved.client_id')<restore.indexOf('.post('));
 const connect=rust.slice(rust.indexOf('pub async fn yt_account_connect'),rust.indexOf('pub async fn yt_account_restore'));
 assert.ok(connect.indexOf('youtube_session_write(&app,None)')>connect.indexOf('let token:Token='));
});

test('renamed Desktop JSON is discovered but unrelated clients are ignored',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-renamed-'));try{
 const fixture=id=>JSON.stringify({installed:{client_id:id,client_secret:'fake-test-value',redirect_uris:['http://localhost']}});
 fs.writeFileSync(path.join(dir,'a.json'),fixture('different.apps.googleusercontent.com'));
 assert.equal(findDownloaded([dir]),null);
 fs.writeFileSync(path.join(dir,'google-config-backup.json'),fixture(CLIENT_ID));
 assert.equal(findDownloaded([dir])[ID_ENV],CLIENT_ID);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('ordinary preflight permits first-run OAuth setup but explicit setup rejects missing config',()=>{
 const {spawnSync}=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-first-run-'));try{
 const env={...process.env,HOME:dir,USERPROFILE:dir,APPDATA:dir,OneDrive:'',OneDriveConsumer:'',OneDriveCommercial:''};
 for(const key of [ID_ENV,SECRET_ENV,'ZM_GOOGLE_OAUTH_JSON'])delete env[key];
 const run=args=>spawnSync(process.execPath,[path.resolve('scripts/google-build.cjs'),...args],{env,cwd:dir,encoding:'utf8'});
 if(process.platform!=='win32'){
 const result=run(['--configure-only','--preflight']);assert.equal(result.status,0);assert.match(result.stdout,/при первом входе/);
 assert.equal(run(['--configure-only']).status,1);
 }
 assert.match(fs.readFileSync('build-exe.bat','utf8'),/--configure-only --preflight/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('native OAuth first-run picker and replacement are registered without exposing selected secrets to JS',()=>{
 const rust=fs.readFileSync('src-tauri/src/youtube_account.rs','utf8'),main=fs.readFileSync('src-tauri/src/main.rs','utf8'),js=fs.readFileSync('src/online.js','utf8');
 assert.match(rust,/None=>pick_desktop_client\(&app\)\.await\?/);
 assert.match(rust,/blocking_pick_file\(\)/);assert.match(rust,/take\(65537\)/);
 assert.match(rust,/remember_client\(app,&c\.client_id,&c\.client_secret\)\.map_err/);
 assert.match(main,/youtube_account::yt_account_configure/);
 assert.match(js,/const configButton=!mobile\?/);assert.match(js,/native\('configure'\)/);assert.match(js,/configButton.hidden=true;gate\.append\(configButton\)/);assert.match(js,/if\(configButton\)configButton.hidden=false/);
});
