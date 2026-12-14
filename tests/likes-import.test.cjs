const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {match,decode,ensure,ID}=require('../src/likes.js');
const tracks=[{id:'a',artist:'MellSher, 5opka',title:'Привет'},{id:'b',artist:'Artist X',title:'Song - Remix'},{id:'c',artist:'Artist Y',title:'Unique'},{id:'d',artist:'Artist Z',title:'Shared'},{id:'e',artist:'Artist W',title:'Shared'}];
test('TXT import matches both orders and original line order, including collaboration and dashes',()=>{
 const got=match('\ufeff1. 5opka, MellSher — ПРИВЕТ\r\nSong - Remix - Artist X\nArtist Y\tUnique',tracks);
 assert.deepEqual(got.added,['a','b','c']);assert.equal(got.total,3);assert.deepEqual(got.missing,[]);
});
test('already liked, duplicates and repeat import are idempotent',()=>{
 const got=match('Artist Y - Unique\nArtist X - Song - Remix\nArtist X - Song - Remix',tracks,['c']);assert.deepEqual(got.added,['b']);assert.equal(got.duplicates,2);
 const again=match('Artist Y - Unique\nArtist X - Song - Remix',tracks,['c','b']);assert.deepEqual(again.added,[]);assert.equal(again.duplicates,2);
});
test('unmatched artists are not substituted by title and ambiguous titles are reported',()=>{
 const got=match('Wrong artist - Unique\nShared\n123 - 123\nUnique',tracks);assert.deepEqual(got.added,['c']);assert.deepEqual(got.missing,['Wrong artist - Unique','123 - 123']);assert.deepEqual(got.ambiguous,['Shared']);
});
test('ambiguous identical metadata never picks a random file',()=>{
 const got=match('Artist Y - Unique',[...tracks,{id:'dup',artist:'Artist Y',title:'Unique'}]);assert.deepEqual(got.added,[]);assert.deepEqual(got.ambiguous,['Artist Y - Unique']);
});
test('legacy favorites retain existing IDs and metadata on rename',()=>{
 const p={id:ID,name:'Избранное',trackIds:['a','b'],cover:'old-cover'},arr=[p];assert.equal(ensure(arr),p);assert.deepEqual(p.trackIds,['a','b']);assert.equal(p.name,'Лайки');assert.equal(p.cover,'old-cover');assert.equal(arr.length,1);
 assert.deepEqual(ensure([],['b','b','c']).trackIds,['b','c']);
});
test('text decoding handles UTF-8, UTF-16 BOM and Windows-1251',()=>{
 assert.equal(decode(new TextEncoder().encode('Русский - Трек')),'Русский - Трек');
 assert.equal(decode(Buffer.concat([Buffer.from([255,254]),Buffer.from('Привет','utf16le')])),'Привет');
 assert.equal(decode(Uint8Array.from([0xcf,0xf0,0xe8,0xe2,0xe5,0xf2])),'Привет');
});
test('both UIs expose likes and import, and mobile build includes common matcher',()=>{
 for(const name of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(name,'utf8');for(const id of ['openLikes','likesImportFile','likesImportBtn','likesCount'])assert.match(html,new RegExp('id="'+id+'"'));assert.match(html,/Скачанное/);assert.match(html,/src="likes.js"/);}
 assert.match(fs.readFileSync('android-app/scripts/build-web.js','utf8'),/"likes.js"/);
 for(const name of ['src/app.js','android-app/src/main.js'])assert.match(fs.readFileSync(name,'utf8'),/ZmLikes\.bindImport/);
});
