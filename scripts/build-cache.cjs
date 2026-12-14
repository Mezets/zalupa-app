// Локальный кэш сборочных этапов. Ничего не скачивает и не удаляет.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
function digest(parts) {
  const h = crypto.createHash('sha256');
  for (const p of parts) { h.update(String(p.length) + ':'); h.update(p); }
  return h.digest('hex');
}
function read(p) { return fs.existsSync(p) ? fs.readFileSync(p) : Buffer.from('missing'); }
function files(dir, filter = () => true) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, {withFileTypes:true}).flatMap(e => {
    const p = path.join(dir,e.name);
    return e.isDirectory() ? files(p,filter) : e.isFile() && filter(p) ? [p] : [];
  }).sort();
}
function fingerprint(project, mode, icon) {
  const inputs = ['package.json','package-lock.json','.npmrc'].map(n => read(path.join(project,n)));
  const base = [read(__filename),process.platform,process.arch,process.version,...inputs];
  if (mode === 'deps') {
    const pkg = JSON.parse(inputs[0]);
    const names = Object.keys({...pkg.dependencies,...pkg.devDependencies});
    const lock = JSON.parse(inputs[1]);
    for (const name of names) {
      const p = path.join(project,'node_modules',name,'package.json');
      if (!fs.existsSync(p)) return null;
      const installed = JSON.parse(read(p));
      if (installed.version !== lock.packages?.['node_modules/'+name]?.version) return null;
      base.push(read(p));
    }
    const bins = project === root ? ['tauri'] : ['cap','capacitor-assets','esbuild'];
    if (!bins.every(n => fs.existsSync(path.join(project,'node_modules','.bin',n+(process.platform==='win32'?'.cmd':''))))) return null;
  } else {
    if (!/^[a-z]+$/.test(icon)) throw Error('Некорректное имя значка');
    const source = path.join(root,mode === 'apk-icon' ? 'android-app' : 'src','brand-icons',icon+'.png');
    if (!fs.existsSync(source)) return null;
    base.push(read(source));
    const dir = mode === 'exe-icon' ? path.join(root,'src-tauri','icons') : path.join(project,'android','app','src','main','res');
    const output = files(dir, p => mode === 'exe-icon' || /^ic_launcher/.test(path.basename(p)));
    const names = output.map(p=>path.basename(p));
    if (mode === 'exe-icon' ? !['icon.ico','icon.png'].every(n=>names.includes(n)) : !names.includes('ic_launcher.png')) return null;
    for (const p of output) base.push(path.relative(dir,p),read(p));
  }
  return digest(base);
}
function main([verb, mode, target, icon = 'default']) {
  if (!['check','mark'].includes(verb) || !['deps','exe-icon','apk-icon'].includes(mode) || !['exe','apk'].includes(target)) return 2;
  const project = target === 'exe' ? root : path.join(root,'android-app');
  const folder = mode === 'deps' ? path.join(project,'node_modules') : path.join(project,'.zm-build-cache');
  const stamp = path.join(folder, '.zm-'+mode+'.sha256');
  const key = fingerprint(project,mode,icon);
  if (!key) return 1;
  if (verb === 'check') return fs.existsSync(stamp) && fs.readFileSync(stamp,'utf8') === key ? 0 : 1;
  fs.mkdirSync(folder,{recursive:true}); fs.writeFileSync(stamp,key); return 0;
}
if (require.main === module) { try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error('Кэш сборки:',e.message); process.exitCode=2; } }
module.exports={fingerprint,digest,main};
