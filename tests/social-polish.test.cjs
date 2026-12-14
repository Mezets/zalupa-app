const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const {decide,merge}=require('../src/vocal-ai-core.js');
test('vocal detection includes singing and choir and weak vocal alone is never instrumental',()=>{
 const worker=read('src/vocal-ai-worker.js');const classes=JSON.parse(worker.match(/const classes=(\[[\d,]+\])/)[1]);assert.ok(classes.includes(24)&&classes.includes(25)&&classes.includes(31));
 assert.equal(decide(Array(5).fill({vocal:.01,music:.9})).tag,null);
 assert.equal(decide([{vocal:.17,music:.8,language:'ru',confidence:.91},{vocal:.08,music:.9,language:'ru',confidence:.94}]).tag,'Русский');
 assert.deepEqual(merge(['Без слов'],{tag:null}),['Без слов']);
});
test('synchronized artist avatar accepts stable IDs and safe embedded images, local choice wins',()=>{
 const js=read('src/artists.js'), data=new Map(), ctx={localStorage:{getItem:k=>data.get(k)??null},JSON};
 vm.runInNewContext('let cachedMap=null;'+js.slice(js.indexOf('  const avatarKey'),js.indexOf('  function saveAvatar'))+'\nthis.avatar=preferredAvatar;this.importAvatars=importAvatars;',ctx);
 ctx.importAvatars({'zm_artist_avatar:a':{kind:'album',id:'2'},'zm_artist_avatar:b':{kind:'image',data:'https://example.com/image'}});
 assert.equal(ctx.avatar('A',[{id:'2'}],t=>'cover:'+t.id),'cover:2');assert.equal(ctx.avatar('B',[],()=>null),null);
 data.set('zm_artist_avatar:a','null');assert.equal(ctx.avatar('A',[{id:'2'}],t=>'cover:'+t.id),null);
 assert.match(read('src-tauri/src/phone.rs'),/"artistAvatars": v\["artistAvatars"\]/);
});
test('language wave is available and both clients expose favorites and tag repair',()=>{
 assert.match(read('src/wave-home.js'),/\["Язык",\["Русский","Английский","Без слов"/);
 assert.match(read('src/index.html'),/id="btnLike"[^>]*aria-pressed/);
 assert.doesNotMatch(read('android-app/src/index.html'),/data-action="favorite"/);
 assert.match(read('android-app/src/index.html'),/id="bLike"[^>]*aria-pressed/);
 assert.match(read('android-app/src/index.html'),/id="mLike"[^>]*aria-pressed/);
 for(const f of ['src/app.js','android-app/src/main.js']){assert.match(read(f),/contextmenu/);assert.match(read(f),/ZmRepairInstrumental/);}
});
