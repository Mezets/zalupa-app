const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const cp=require('node:child_process');
const os=require('node:os');
const path=require('node:path');
const read=p=>fs.readFileSync(p,'utf8');
const native='android-app/native/';
const layouts=['player','mini','square','wave','quick','actions','queue'];

test('widget layouts keep art and buttons square, use the actual brand and use responsive geometry',()=>{
  const renderer=read(native+'ZmWidgetBase.java');
  assert.match(renderer,/OPTION_APPWIDGET_SIZES/);
  assert.match(renderer,/new RemoteViews\(variants\)/);
  assert.match(renderer,/rv\.setViewLayoutWidth\(id,dp,TypedValue\.COMPLEX_UNIT_DIP\)/);
  assert.match(renderer,/rv\.setViewLayoutHeight\(id,dp,TypedValue\.COMPLEX_UNIT_DIP\)/);
  assert.match(renderer,/background\(accent,geometry\.cardWidth\(small\(layout\)\),geometry\.cardHeight/);
  assert.match(renderer,/waveArt\(running&&s\.playing,accent\)/);
  assert.deepEqual(fs.readFileSync(native+'res/drawable-nodpi/zm_logo_large.png'),fs.readFileSync('src/brand-icons/default.png'));
  for(const name of layouts){
    const xml=read(native+`res/layout/zm_widget_${name}.xml`);
    for(const tag of xml.matchAll(/<Image(?:Button|View)\b[^>]+>/g)){
      if(tag[0].includes('zmw_bg'))continue;
      const w=tag[0].match(/android:layout_width="(\d+)dp"/);
      const h=tag[0].match(/android:layout_height="(\d+)dp"/);
      assert.ok(w&&h,`${name} has a bounded image: ${tag[0]}`);
      assert.equal(w[1],h[1],`${name}: unequal icon sides`);
      assert.match(tag[0],/android:scaleType="fitCenter"/);
    }
  }
});

test('pure Java widget geometry and command inbox: min sizes, tall Samsung-like cells, bounds, expiration, FIFO',t=>{
  const check=cp.spawnSync('javac',['-version'],{encoding:'utf8'});
  if(check.error||check.status!==0)return t.skip('JDK unavailable; Android SDK is not required for this pure Java check');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-widget-geometry-'));
  try{
    const result=cp.spawnSync('javac',['-d',dir,native+'ZmWidgetGeometry.java',native+'ZmWidgetCommandInbox.java','tests/WidgetGeometryCheck.java'],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    const run=cp.spawnSync('java',['-cp',dir,'com.zalupamusic.app.WidgetGeometryCheck'],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr);
    assert.match(run.stdout,/geometry and inbox PASS/);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

async function harness(){
  const {widgetProgress,widgetQueue,parseWidgetCommand,parseWidgetOnlineAction}=await import('../android-app/src/widget-state.mjs');
  let track={id:'a',title:'A',artist:'Artist'}, queued=[],nav=null,online=false,guest=false;
  const events=[],snapshots=[];
  const onlineApi={isPlaying:()=>online,mixedLocal:()=>false,roomSnapshot:()=>({track:{videoId:'abcdefghijk',title:'Online',duration:100},playing:true,position:42}),menuState:()=>({ready:true}),toggle:()=>events.push('online-toggle'),step:n=>events.push('online-step:'+n),menuAction:n=>events.push('online-menu:'+n)};
  const A={paused:true,currentTime:0,duration:100,play(){this.paused=false;events.push('play');return Promise.resolve();},pause(){this.paused=true;events.push('pause');}};
  const bridge={async widgetsPresent(){return {present:true};},async widgetState(data){snapshots.push(data);},async consumeWidgetAction(){const action=nav;nav=null;return {action};},async drainWidgetCommands(){const commands=queued;queued=[];return {commands};}};
  const context=vm.createContext({window:{ZmOnline:onlineApi},ZmTogether:{isGuest:()=>guest},widgetProgress,widgetQueue,parseWidgetCommand,parseWidgetOnlineAction,ZmPlayer:bridge,A,P:{source:'playlist',queue:['a','b'],qi:0},ZmLikes:{ID:'likes'},availablePlaylists:()=>[],trackById:id=>({id,title:id}),cur:()=>track,mediaSrc:()=>'/audio',coverSrc:()=>'',setTimeout:()=>1,setInterval:()=>1,clearTimeout:()=>{},document:{hidden:false},show:v=>events.push('show:'+v),toggle(){if(A.paused)A.play();else A.pause();},prev:()=>events.push('prev'),next:()=>{events.push('next');track={id:'b',title:'B'};},toggleMobileLike:()=>events.push('like'),buildWave:()=>['a'],setSource:s=>events.push('source:'+s),toast:t=>events.push('toast:'+t)});
  const source=read('android-app/src/main.js');
  vm.runInContext(source.slice(source.indexOf('// ---------- Native home-screen widgets'))+'\nwidgetReady=true;',context);
  return {events,snapshots,A,bridge,context,setQueue:q=>{queued=q;},setNav:v=>{nav=v;},setOnline:v=>{online=v;},setGuest:v=>{guest=v;},run:code=>vm.runInContext(code,context)};
}

test('actual widget JS bridge drains queued actions once and rejects stale or guest commands',async()=>{
  const h=await harness();
  h.setQueue(['widget:toggle:a','widget:like:a','widget:next:a','widget:like:a']);
  await h.run('drainWidgetCommands()');
  await h.run('drainWidgetCommands()');
  assert.deepEqual(h.events,['play','like','next']);
  h.setGuest(true);h.setQueue(['widget:toggle:b']);await h.run('drainWidgetCommands()');
  assert.deepEqual(h.events,['play','like','next']);
});

test('actual widget foreground actions: safe YouTube routing and local resume',async()=>{
  const h=await harness();
  h.setNav('resume');await h.run('consumeWidgetAction()');
  assert.deepEqual(h.events,['show:player','play']);
  h.setOnline(true);h.setNav('online:toggle:abcdefghijk');await h.run('consumeWidgetAction()');
  h.setNav('online:next:XXXXXXXXXXX');await h.run('consumeWidgetAction()');
  h.setGuest(true);h.setNav('online:like:abcdefghijk');await h.run('consumeWidgetAction()');
  assert.deepEqual(h.events,['show:player','play','show:player','online-toggle','show:player','show:player']);
});

test('widget snapshots force refresh after returning and suppress unchanged ordinary updates',async()=>{
  const h=await harness();
  await h.run('publishWidgets(true)');await h.run('publishWidgets()');await h.run('publishWidgets(true)');
  assert.equal(h.snapshots.length,2);
  assert.notEqual(h.snapshots[0].revision,h.snapshots[1].revision);
  assert.equal(h.snapshots[0].id,'a');
});

test('seven revised widget layouts expose the requested controls and real overflow count',async()=>{
  const xml=k=>read(native+`res/layout/zm_widget_${k}.xml`);
  assert.match(xml('wave'),/zmw_shuffle/);
  assert.match(xml('mini'),/zmw_like/);
  assert.match(xml('actions'),/zmw_brand/);
  assert.match(xml('player'),/zmw_eq/);assert.match(xml('player'),/zmw_more/);
  assert.match(xml('queue'),/zmw_q4/);assert.match(xml('queue'),/zmw_eq/);
  assert.doesNotMatch(xml('queue'),/zmw_play"|zmw_next"|zmw_progress|Далее/);
  const h=await harness();h.context.P.queue=['a','b','c','d','e','f','g','h'];
  await h.run('publishWidgets(true)');
  assert.equal(h.snapshots[0].queue.length,5);
  assert.equal(h.snapshots[0].queueRemaining,2);
});
test('new foreground widget controls route to the original app, respecting guests',async()=>{
  const h=await harness();h.context.window.ZmStudioActions=x=>h.events.push('menu:'+x);
  h.setNav('eq');await h.run('consumeWidgetAction()');
  h.setNav('waveShuffle');await h.run('consumeWidgetAction()');
  h.setGuest(true);h.setNav('waveShuffle');await h.run('consumeWidgetAction()');
  assert.deepEqual(h.events,['show:player','menu:eq','show:player','source:wave','show:player']);
});
