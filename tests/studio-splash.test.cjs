const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('Startup splash uses saved brand and falls back for invalid values',()=>{
 let src='brand-icons/default.png'; const props={}; const splash={dataset:{},style:{setProperty:(k,v)=>props[k]=v},querySelector:()=>({getAttribute:()=>src,setAttribute:(_,v)=>src=v})};
 const ctx={window:{},document:{getElementById:()=>splash},localStorage:{getItem:()=> 'snow'}};
 vm.runInNewContext(read('src/studio-splash.js'),ctx);
 assert.equal(splash.dataset.brand,'snow'); assert.equal(src,'brand-icons/snow.png');
 for(const name of ['default','summer','autumn','halloween','rain','newyear','miami']){
  ctx.window.ZmStudioSplash.setBrand(name); assert.equal(splash.dataset.brand,name); assert.equal(src,`brand-icons/${name}.png`);
  assert.ok(fs.existsSync(path.join(__dirname,'..','src',src))); assert.ok(fs.existsSync(path.join(__dirname,'..','android-app',src)));
 }
 ctx.window.ZmStudioSplash.setBrand('../bad'); assert.equal(src,'brand-icons/default.png'); assert.equal(props['--splash-logo'],'url("brand-icons/default.png")');
});
test('Both entrypoints load shared splash before main UI and preserve custom mod hook',()=>{
 for(const html of ['src/index.html','android-app/src/index.html']){
  const s=read(html); assert.ok(s.includes('studio-splash.css')); assert.ok(s.indexOf('studio-splash.js')<s.indexOf('class="studio-light"')); assert.ok(s.includes('role="progressbar"'));
 }
 for(const js of ['src/app.js','android-app/src/main.js']){
  const s=read(js); const fn=s.slice(s.indexOf('function hideSplash()'),s.indexOf('\n}',s.indexOf('function hideSplash()'))+2);
  assert.ok(fn.includes('ZmMods.splashDone()')); assert.ok(!fn.includes('performance.now')); assert.ok(fn.includes('custom ? 900 : 260'));
 }
 assert.ok(read('android-app/scripts/build-web.js').includes('"studio-splash.css", "studio-splash.js"'));
});
test('Android splash uses transparent originals and desktop minimum duration is two seconds',()=>{
 let src='brand-icons/splash-default.png';const splash={dataset:{},style:{setProperty(){}},querySelector:()=>({getAttribute:()=>src,setAttribute:(_,v)=>src=v})};
 const ctx={window:{},document:{documentElement:{dataset:{zmPlatform:'android'}},getElementById:()=>splash},localStorage:{getItem:()=> 'snow'},Date:{now:()=>1000}};
 vm.runInNewContext(read('src/studio-splash.js'),ctx);
 assert.equal(src,'brand-icons/splash-snow.png');
 assert.equal(ctx.window.ZmStudioSplash.minimumDelay(1500),1500);
 assert.equal(ctx.window.ZmStudioSplash.minimumDelay(4000),0);
 for(const name of ['default','snow','summer','autumn','halloween','rain','newyear','miami']){
  const original=fs.readFileSync(path.join(__dirname,'..','src','brand-icons',name+'.png'));
  const phone=fs.readFileSync(path.join(__dirname,'..','android-app','brand-icons','splash-'+name+'.png'));
  assert.deepEqual(phone,original);
 }
 assert.match(read('src/app.js'),/ZmStudioSplash\?\.minimumDelay\(\)/);
 assert.doesNotMatch(read('android-app/src/main.js'),/ZmStudioSplash\?\.minimumDelay\(\)/);
});
