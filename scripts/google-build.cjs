// Resolve developer-owned desktop OAuth configuration; cache only the client in Windows DPAPI.
// Never copy the JSON into the project or print its contents.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {spawnSync} = require('node:child_process');
const CLIENT_ID = '857055769580-2n9b9mr2mlnijk598apvd3k48pct2fas.apps.googleusercontent.com';
const ID_ENV = 'ZM_YOUTUBE_DESKTOP_CLIENT_ID', SECRET_ENV = 'ZM_YOUTUBE_DESKTOP_CLIENT_SECRET';
function validate(id, secret) {
  if (typeof id !== 'string' || id.length > 250 || !/^[A-Za-z0-9._-]+\.apps\.googleusercontent\.com$/.test(id) || typeof secret !== 'string' || !secret.trim() || secret.length > 250 || /[\r\n\0]/.test(secret)) throw Error('Нужны Client ID и Client Secret собственного Desktop OAuth-клиента.');
  return {[ID_ENV]:id,[SECRET_ENV]:secret};
}
function fromFile(file) {
  let cfg;
  try {cfg=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));} catch {throw Error('Не удалось прочитать OAuth JSON. Проверь путь и формат файла.');}
  const c=cfg?.installed;
  if (!c || !Array.isArray(c.redirect_uris) || !c.redirect_uris.some(u=>typeof u==='string' && /^http:\/\/(localhost|127\.0\.0\.1)(?::\d+)?\/?$/.test(u))) throw Error('Нужен JSON клиента Desktop app с локальным адресом возврата, не Android/Web.');
  return validate(c.client_id,c.client_secret);
}
function findDownloaded(dirs) {
  for(const dir of dirs){
    let names;try{names=fs.readdirSync(dir);}catch{continue;}
    for(const name of names.sort()){
      if(!/\.json$/i.test(name))continue;
      try{const st=fs.statSync(path.join(dir,name));if(!st.isFile()||st.size>65536)continue;}catch{continue;}
      try{const env=fromFile(path.join(dir,name));if(env[ID_ENV]===CLIENT_ID)return env;}catch{}
    }
  }return null;
}
function defaultDirs(){
  const home=os.homedir();
  return [...new Set([process.env.USERPROFILE,home,process.env.OneDrive,process.env.OneDriveConsumer,process.env.OneDriveCommercial].filter(Boolean).flatMap(d=>[path.join(d,'Downloads'),path.join(d,'Desktop'),path.join(d,'Documents')]).concat([process.cwd(),path.join(home,'OneDrive','Desktop')]))];
}
function protectedClient(mode,config){
  if(process.platform!=='win32')return null;
  const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(__dirname,'oauth-config.ps1'),'-Mode',mode],{encoding:'utf8',input:config?JSON.stringify({client_id:config[ID_ENV],client_secret:config[SECRET_ENV]}):undefined,windowsHide:true,maxBuffer:65536});
  if(mode==='read'&&r.status===3)return null;
  if(r.status!==0)throw Error('Не удалось '+(mode==='read'?'прочитать':'сохранить')+' защищённую конфигурацию Google. Проверьте текущий профиль Windows.');
  if(mode==='read'){const c=JSON.parse(r.stdout.replace(/^\uFEFF/,''));return validate(c.client_id,c.client_secret);}
  return null;
}
function hasLocalSession(env){return !!env.APPDATA&&fs.existsSync(path.join(env.APPDATA,'com.zalupamusic.app','youtube-session.dpapi'));}
function resolveBuildEnv(inputEnv,args=[],dirs=defaultDirs(),stored=null,localSession=false){
  const env={...inputEnv};
  if(args.includes('--offline')){
    delete env[ID_ENV];delete env[SECRET_ENV];return {env,configured:false,mode:'offline'};
  }
  let config;
  if(env[ID_ENV]||env[SECRET_ENV])config=validate(env[ID_ENV],env[SECRET_ENV]);
  else if(env.ZM_GOOGLE_OAUTH_JSON)config=fromFile(env.ZM_GOOGLE_OAUTH_JSON);
  else if(stored)config=validate(stored[ID_ENV],stored[SECRET_ENV]);
  else config=findDownloaded(dirs);
  if(config){Object.assign(env,config);return {env,configured:true,mode:'configured',config};}
  if(localSession)return {env,configured:false,mode:'local-session'};
  return {env,configured:false,mode:'missing'};
}
async function main(){
  const args=process.argv.slice(2);
  // Explicit configuration takes priority; do not read stale cache when replacing it.
  const explicit=process.env[ID_ENV]||process.env[SECRET_ENV]||process.env.ZM_GOOGLE_OAUTH_JSON;
  let stored=null;
  if(!args.includes('--offline')&&!explicit){try{stored=protectedClient('read');}catch(e){console.warn('[Google] Защищённая конфигурация недоступна. Настройка возможна при входе.');}}
  const {env,mode,config}=resolveBuildEnv(process.env,args,defaultDirs(),stored,hasLocalSession(process.env));
  if(mode==='configured'){
    if(!stored||explicit)protectedClient('write',config);
    console.log('[Google] Desktop OAuth настроен. Конфигурация сохранена в защищённом хранилище Windows.');
  }else if(mode==='offline')console.log('[Google] Явная сборка без встроенной OAuth-конфигурации.');
  else if(mode==='local-session')console.log('[Google] Локальная сборка: найдена запись прежнего сеанса. Восстановление проверится при запуске. Для распространения нужен Desktop OAuth JSON.');
  else {
    if(args.includes('--configure-only')&&!args.includes('--preflight'))throw Error('Выбери существующий Desktop OAuth JSON.');
    console.log('[Google] Конфигурация пока не найдена. Онлайн-модуль включён: при первом входе приложение предложит выбрать Desktop OAuth JSON. Пересборка не нужна.');
  }
  if(args.includes('--configure-only'))return;
  // Credentials are passed only in the build environment, not on the command line.
  const r=spawnSync(process.env.ComSpec||'cmd.exe',['/d','/s','/c','npm run build:exe'],{env,stdio:'inherit',cwd:path.join(__dirname,'..')});
  process.exitCode=r.status??1;
}
if(require.main===module)main().catch(e=>{console.error('[Google] '+e.message);process.exitCode=1;});
module.exports={fromFile,findDownloaded,validate,resolveBuildEnv,hasLocalSession,CLIENT_ID,ID_ENV,SECRET_ENV};
