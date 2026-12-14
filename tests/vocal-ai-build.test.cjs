const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {valid,inventory,deps}=require('../scripts/prepare-vocal-ai.cjs');
test('AI runtime cache requires pinned versions and complete nonempty files',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ai-cache-test-'));
 try{assert.equal(valid(dir),false);for(const [sub,entry] of [['transformers','transformers.min.js'],['ort','ort.wasm.min.mjs']]){fs.mkdirSync(path.join(dir,sub));for(const n of [entry,'ort-wasm-test.mjs','ort-wasm-test.wasm'])fs.writeFileSync(path.join(dir,sub,n),'test');}
 fs.writeFileSync(path.join(dir,'.runtime.json'),JSON.stringify({dependencies:deps,files:inventory(dir)}));assert.equal(valid(dir),true);fs.rmSync(path.join(dir,'ort','ort-wasm-test.wasm'));assert.equal(valid(dir),false);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('EXE and APK lifecycle scripts both prepare AI runtime',()=>{const p=require('../package.json'),a=require('../android-app/package.json');assert.match(p.scripts['prebuild:exe'],/prepare-vocal-ai\.cjs/);assert.match(p.scripts.prebuild,/prepare-vocal-ai\.cjs/);assert.match(a.scripts.preweb,/prepare-vocal-ai\.cjs/);assert.match(fs.readFileSync(path.join(__dirname,'../android-app/scripts/build-web.js'),'utf8'),/ai-runtime/);});
