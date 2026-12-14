// The distributed lock was invalid. Generate once on the target machine, then preserve it.
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
function check({cwd=path.resolve(__dirname,'../src-tauri'),run=spawnSync,exists=fs.existsSync,log=console.log}={}){
 const call=args=>run('cargo',args,{cwd,stdio:'inherit'}).status===0;
 if(!exists(path.join(cwd,'Cargo.lock'))){
  log('[Cargo] Первый запуск: создание Cargo.lock из реального реестра.');
  if(!call(['generate-lockfile']))return 1;
 }
 if(!call(['fetch','--locked','--target','x86_64-pc-windows-msvc'])){
  log('[Cargo] Проверка зависимостей не прошла. Cargo.lock сохранён. Проверьте сеть и сообщения Cargo.');
  return 1;
 }
 return 0;
}
if(require.main===module)process.exitCode=check();
module.exports={check};
