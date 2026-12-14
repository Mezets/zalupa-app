const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../src/wave-home.js'),'utf8');
const fit=vm.runInNewContext(src.slice(src.indexOf('function zmFitLabel('),src.indexOf('if(typeof document!=="undefined") document.addEventListener?.("DOMContentLoaded",()=>{',src.indexOf('function zmFitLabel(')))+'\nzmFitLabel');
const measure=(text,size)=>text.length*size*.6;
test('short player labels retain base font; long titles shrink to available width',()=>{
 assert.equal(fit('ABC',measure,200,40,12),40);
 const n=fit('A long track title that exceeds the width',measure,200,40,7);
 assert.ok(n<40);assert.ok(measure('A long track title that exceeds the width',n)<=200);
});
test('mobile artist credits fit on two lines, without breaking long words when possible',()=>{
 const s=fit('Alpha Beta Gamma Delta',measure,180,40,14,2);
 assert.ok(s>fit('Alpha Beta Gamma Delta',measure,180,40,14,1));
 assert.ok(measure('MORGENSHTERN',fit('MORGENSHTERN',measure,140,62,14,2))<=140);
});
test('extreme lengths keep the minimum readable font',()=>{
 assert.equal(fit('X'.repeat(1000),measure,30,40,11),11);
});
