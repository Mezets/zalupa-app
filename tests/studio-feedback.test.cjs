const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
test('Studio bass response rises quickly and releases to zero',()=>{
 const js=read('src/wave-home.js'), values=new Map(), ctx={window:{},document:{querySelector:()=>({style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)}})}};
 vm.runInNewContext(js.slice(js.indexOf('window.ZmStudioBeat =')),ctx);
 const beat=ctx.window.ZmStudioBeat, analyser={fftSize:2048}, silent=new Uint8Array(1024), bass=new Uint8Array(1024).fill(240,2,9);
 assert.equal(beat.sample(analyser,silent,48000,32),0);
 const peak=beat.sample(analyser,bass,48000,32);assert.ok(peak>.5);
 const decay=beat.sample(analyser,silent,48000,32);assert.ok(decay<peak&&decay>0);
 for(let i=0;i<30;i++)beat.sample(analyser,silent,48000,32);
 assert.ok(Number(values.get('--studio-beat'))<.01);beat.reset();assert.equal(values.size,0);
});
test('avatar preferences use stable artist and track ids rather than temporary URLs',()=>{
 const js=read('src/artists.js'), data=new Map(), ctx={localStorage:{getItem:k=>data.get(k)},JSON};
 vm.runInNewContext(js.slice(js.indexOf('  const avatarKey'),js.indexOf('  function saveAvatar'))+'\nthis.avatar=preferredAvatar;',ctx);
 data.set('zm_artist_avatar:artist',JSON.stringify({kind:'album',id:'2'}));
 assert.equal(ctx.avatar(' Artist ',[{id:'1'},{id:'2'}],t=>'cover:'+t.id),'cover:2');
 assert.equal(ctx.avatar('Artist',[],()=>null),null);
 data.set('zm_artist_avatar:artist',JSON.stringify({kind:'image',data:'data:image/webp;base64,abc'}));
 assert.equal(ctx.avatar('Artist',[],()=>null),'data:image/webp;base64,abc');
});
test('all four translated dictionaries include new selection and artist controls',()=>{
 const js=read('src/i18n.js');
 for(const lang of ['en','uk','de','es']){
  const lines=js.split('\n').filter(l=>l.includes('Object.assign(DICT.'+lang+','));
  for(const key of ['Аватар артиста','Настроить Мою волну','Снять выбор','К артисту','Вся очередь','Один трек'])assert.ok(lines.some(l=>l.includes('"'+key+'"')),lang+': '+key);
 }
});
