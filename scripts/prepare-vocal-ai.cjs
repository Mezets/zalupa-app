// Install the pinned browser runtime at build time. Models and audio are not uploaded.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{execFileSync}=require('node:child_process');
const deps={'@huggingface/transformers':'3.8.1','onnxruntime-web':'1.22.0'};
const sources=[['transformers','@huggingface/transformers','transformers.min.js'],['ort','onnxruntime-web','ort.wasm.min.mjs']];
const dest=path.resolve(__dirname,'../src/ai-runtime');
function inventory(dir){
  const files={};
  for(const [sub,,entry] of sources){
    const folder=path.join(dir,sub),names=fs.readdirSync(folder).sort();
    if(!names.includes(entry)||!names.some(n=>n.endsWith('.wasm'))||!names.some(n=>/^ort-wasm.*\.mjs$/.test(n)))throw Error('Incomplete AI runtime: '+sub);
    for(const n of names){const info=fs.statSync(path.join(folder,n));if(!info.isFile()||!info.size)throw Error('Invalid runtime file: '+n);files[sub+'/'+n]=info.size;}
  }
  return files;
}
function valid(dir){try{const m=JSON.parse(fs.readFileSync(path.join(dir,'.runtime.json'),'utf8'));return JSON.stringify(m.dependencies)===JSON.stringify(deps)&&JSON.stringify(m.files)===JSON.stringify(inventory(dir));}catch{return false;}}
function prepare({force=false,skip=false}={}){
  if(skip){console.log('Vocal AI: automatic setup skipped (ZM_SKIP_VOCAL_AI=1).');return;}
  if(!force&&valid(dest)){console.log('Vocal AI: runtime already installed.');return;}
  console.log('Vocal AI: installing browser runtime (internet required)...');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zm-ai-'));
  const staging=fs.mkdtempSync(path.join(path.dirname(dest),'.ai-stage-'));
  const backup=staging+'-backup';let saved=false;
  try{
    const npm=process.platform==='win32'?'npm.cmd':'npm';
    fs.writeFileSync(path.join(tmp,'package.json'),JSON.stringify({private:true,dependencies:deps}));
    execFileSync(npm,['install','--ignore-scripts','--no-audit','--no-fund','--prefer-offline'],{cwd:tmp,stdio:'inherit',shell:process.platform==='win32'});
    for(const [sub,pkg,entry] of sources){const src=path.join(tmp,'node_modules',pkg,'dist'),out=path.join(staging,sub);if(!fs.existsSync(path.join(src,entry)))throw Error('Missing '+entry);fs.mkdirSync(out,{recursive:true});for(const file of fs.readdirSync(src)){if(file===entry||/\.wasm$|^ort-wasm.*\.mjs$/.test(file))fs.copyFileSync(path.join(src,file),path.join(out,file));}for(const file of ['LICENSE','LICENSE.txt','NOTICE','ThirdPartyNotices.txt']){const p=path.join(src,'..',file);if(fs.existsSync(p))fs.copyFileSync(p,path.join(out,file));}}
    fs.writeFileSync(path.join(staging,'.runtime.json'),JSON.stringify({dependencies:deps,files:inventory(staging)}));
    if(fs.existsSync(dest)){fs.renameSync(dest,backup);saved=true;}
    try{fs.renameSync(staging,dest);}catch(e){if(saved)fs.renameSync(backup,dest);throw e;}
    if(saved)fs.rmSync(backup,{recursive:true,force:true});
    console.log('Vocal AI: runtime ready for EXE and APK.');
  }finally{fs.rmSync(tmp,{recursive:true,force:true});fs.rmSync(staging,{recursive:true,force:true});}
}
if(require.main===module){try{prepare({force:process.argv.includes('--force'),skip:!process.argv.includes('--force')&&process.env.ZM_SKIP_VOCAL_AI==='1'});}catch(e){console.error('Vocal AI setup failed: '+e.message);console.error('Check internet/npm, then rerun the build. To build without installing AI, set ZM_SKIP_VOCAL_AI=1.');process.exitCode=1;}}
module.exports={inventory,valid,deps};
