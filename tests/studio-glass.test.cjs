const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
for(const file of ['src/index.html','android-app/src/index.html']) {
  test(`${file}: studio transport preserves unique real player controls and visible seek`,()=>{
    const html=read(file);
    assert.match(html,/<div class="studio-transport">\s*<div class="progress(?: y-like-row)?">/);
    for(const id of ['seek','npTitle','npArtist','tCur','tDur','carousel','trackActions']) assert.equal((html.match(new RegExp(`id="${id}"`,'g'))||[]).length,1);
    assert.match(html,/data-action="eq"/);
    if (file === 'src/index.html') {
      assert.doesNotMatch(html,/data-view="eq"|id="eqPop"/);
      assert.match(html,/<template id="eqTemplate">/);
    }
    const css=read('src/polish.css');
    assert.match(css,/html\[data-skin="wave"\][^\n]*\.studio-transport :is\(\.ctl,\.track-more,\.track-capsule,\.volume-control\)/);
    assert.match(css,/\.track-capsule #seek\{[^}]*opacity:1;width:100%/);
    assert.match(css,/\.studio-transport\{display:contents\}/);
    assert.match(css,/backdrop-filter:blur\(18px\)/);
  });
}
function menuFixture(native, playback){
  const js=read('src/wave-home.js');const start=js.indexOf('document.addEventListener("DOMContentLoaded"');const end=js.indexOf('\n});',start)+4;
  const events={}, calls=[], attrs={};
  const repeatButton={dataset:{},setAttribute(k,v){this[k]=v;}};
  const values={repeat:{dataset:{},closest:()=>repeatButton},speed:{dataset:{}}};
  const panel={hidden:false,dataset:{},style:{},opened:false,querySelector:s=>playback?values[s.includes('"repeat"')?'repeat':s.includes('"speed"')?'speed':'']||null:null,addEventListener(){},matches:()=>panel.opened,contains:()=>false,getBoundingClientRect:()=>({width:268,height:200})};
  if(native){panel.showPopover=()=>panel.opened=true;panel.hidePopover=()=>panel.opened=false;}
  const button={setAttribute:(k,v)=>attrs[k]=v,addEventListener:(k,fn)=>events[k]=fn,closest:()=>true,getBoundingClientRect:()=>({top:500,bottom:546,right:310}),contains:()=>false,focus(){}};
  const queue={open:false,querySelector:()=>({focus(){}}),scrollIntoView(){}};
  const eq={click:()=>calls.push('eq')};const repeat={click:()=>calls.push('repeat')};
  const document={getElementById:id=>({trackActions:panel,btnEq:eq,btnRepeat:repeat}[id]||null),querySelectorAll:()=>[button],querySelector:()=>queue,addEventListener:(name,fn)=>{if(name==='DOMContentLoaded')fn();}};
  vm.runInNewContext(js.slice(start,end),{document,window:{addEventListener(){},ZmStudioMenuState:playback?()=>playback:undefined,ZmStudioActions:name=>{calls.push(name);if(playback&&name==='repeat')playback.repeat=(playback.repeat+1)%3;}},innerWidth:320,innerHeight:640});
  const open=()=>events.click({stopPropagation(){},preventDefault(){}});
  const action=name=>panel.onclick({target:{closest:()=>({dataset:{action:name}})}});
  return {panel,open,action,attrs,calls,queue,values,repeatButton};
}
for(const native of [true,false]) test(`studio menu ${native?'native popover':'fallback'} stays within viewport and calls existing actions`,()=>{
  const f=menuFixture(native);f.open();assert.equal(f.attrs['aria-expanded'],'true');assert.equal(f.panel.dataset.studio,'true');assert.equal(f.panel.style.left,'42px');assert.equal(f.panel.style.top,'292px');
  f.action('eq');assert.deepEqual(f.calls,['eq']);assert.equal(f.attrs['aria-expanded'],'false');
  f.open();f.action('repeat');assert.deepEqual(f.calls,['eq','repeat']);
  f.open();f.action('queue');assert.deepEqual(f.calls,['eq','repeat','queue']);
  f.open();f.open();assert.equal(f.attrs['aria-expanded'],'false');
});

test('studio clock is hover/focus only on fine pointer devices',()=>{
 const css=read('src/polish.css');
 assert.match(css,/@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*html\[data-skin="wave"\][^\n]*\.track-capsule:not\(:hover\):not\(:focus-within\):not\(:active\) :is\(#tCur,#tDur\)\s*\{\s*opacity: 0;/);
});

test('all expanded Studio menu actions are wired through the platform dispatcher',()=>{const f=menuFixture(true);for(const action of ['playlist','speed','album','source','queue','lyrics','eq','repeat']){f.open();f.action(action);}assert.deepEqual(f.calls,['playlist','speed','album','source','queue','lyrics','eq','repeat']);for(const file of ['src/player.js','android-app/src/main.js']){const js=read(file);for(const action of ['playlist','speed','album','source','queue','lyrics','eq','repeat'])assert.ok(js.includes('action==="'+action+'"'),file+' '+action);}});

test('wave character and language filters match actual history and tags',()=>{
 const js=read('src/wave-home.js');const start=js.indexOf('window.ZmStudioFilter =');const ctx={window:{}};vm.runInNewContext(js.slice(start),ctx);
 const pool=[{id:'a',tags:['Русский','Рок']},{id:'b',tags:['Иностранный']},{id:'c',tags:['Без слов','Рок']}];const plays=id=>({a:5,b:0,c:1})[id];
 const filter=(tags)=>ctx.window.ZmStudioFilter(pool,tags,plays);
 assert.deepEqual(Array.from(filter(['Любимое','Русский','Рок']).tracks,t=>t.id),['a']);
 assert.deepEqual(Array.from(filter(['Незнакомое']).tracks,t=>t.id),['b']);
 assert.deepEqual(Array.from(filter(['Популярное']).tracks,t=>t.id),['a']);
 assert.deepEqual(Array.from(filter(['Без слов']).tracks,t=>t.id),['c']);
 assert.deepEqual(Array.from(filter(['Любимое','Русский','Рок']).tags),['Рок']);
});
test('volume center click mutes, restores, and dragging adjusts',()=>{
 const js=read('src/wave-home.js');const start=js.indexOf('document.addEventListener("DOMContentLoaded"',js.indexOf('// Keep the native volume input'));const end=js.indexOf('\n});',start)+4;
 const events={},input=[],classes=new Set();
 const control={classList:{toggle(){},add:k=>classes.add(k),remove:k=>classes.delete(k)},style:{setProperty(){}},addEventListener:(name,fn)=>events[name]=fn};
 const volume={value:'73',parentElement:control,closest:()=>control,addEventListener:(name,fn)=>input.push(fn),dispatchEvent:()=>input.forEach(fn=>fn())};
 const arc={getBoundingClientRect:()=>({left:0,top:0,width:64,height:64}),addEventListener:(name,fn)=>events[name]=fn,setPointerCapture(){},hasPointerCapture:()=>true};
 const document={getElementById:()=>volume,querySelector:()=>arc,documentElement:{dataset:{skin:'wave'}},addEventListener:(name,fn)=>fn()};
 vm.runInNewContext(js.slice(start,end),{document,Event:class{},setTimeout:()=>1,clearTimeout(){}});
 const e={clientX:32,clientY:32,button:0,pointerId:1,preventDefault(){}};
 events.pointerdown(e);events.pointerup(e);assert.equal(volume.value,'0');events.pointerdown(e);events.pointerup(e);assert.equal(volume.value,'73');
 events.pointerdown(e);events.pointermove({...e,clientY:0});events.pointerup(e);assert.notEqual(volume.value,'73');assert.notEqual(volume.value,'0');
 volume.value='98';events.wheel({deltaY:-1,preventDefault(){}});assert.equal(volume.value,'100');assert.ok(classes.has('volume-adjusting'));
 events.wheel({deltaY:1,preventDefault(){}});assert.equal(volume.value,'95');volume.value='2';events.wheel({deltaY:1,preventDefault(){}});assert.equal(volume.value,'0');
});

test('current repeat mode cycles visibly without closing and speed reflects player state',()=>{
 const playback={repeat:0,speed:1};const f=menuFixture(true,playback);f.open();
 assert.equal(f.values.repeat.textContent,'Выкл.');assert.equal(f.values.speed.textContent,'1×');
 f.action('repeat');assert.equal(f.values.repeat.textContent,'Вся очередь');assert.equal(f.values.repeat.dataset.enabled,'true');assert.equal(f.panel.opened,true);
 f.action('repeat');assert.equal(f.values.repeat.textContent,'Один трек');assert.equal(f.repeatButton.dataset.repeatMode,'one');assert.equal(f.repeatButton['aria-pressed'],'true');
 f.action('repeat');assert.equal(f.values.repeat.textContent,'Выкл.');assert.equal(f.values.repeat.dataset.enabled,'false');
 f.action('speed');assert.equal(f.panel.opened,false);playback.speed=1.5;f.open();assert.equal(f.values.speed.textContent,'1,5×');assert.equal(f.values.speed.dataset.enabled,'true');
});
