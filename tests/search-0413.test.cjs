const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');const {hasSourceTag}=require('../src/online.js');
test('search sources replace the dedicated navigation item on both platforms',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){const h=read(p);assert.doesNotMatch(h,/data-(?:view|v)="online"/);assert.equal([...h.matchAll(/data-search-source="local"/g)].length,2);assert.equal([...h.matchAll(/data-search-source="youtube"/g)].length,2);}
 assert.match(read('src/app.js'),/submitQuery\?\./);assert.match(read('android-app/src/main.js'),/submitQuery\?\./);
});
test('local YouTube badge represents an explicit case-insensitive tag only',()=>{
 assert.equal(hasSourceTag({tags:['Рок',' YouTube ']}),true);assert.equal(hasSourceTag({tags:['YouTube Music']}),false);assert.equal(hasSourceTag({title:'YouTube',tags:[]}),false);assert.equal(hasSourceTag({}),false);
});
