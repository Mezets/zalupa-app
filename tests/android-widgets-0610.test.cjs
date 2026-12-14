const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(p,"utf8");
const native="android-app/native/";
const kinds=[["Player","player",4,2],["Mini","mini",4,1],["Square","square",2,2],["Wave","wave",2,2],["Quick","quick",2,2],["Actions","actions",4,1],["Queue","queue",4,2]];
test("all seven widget receivers have provider metadata and real native layouts",()=>{
 const patch=read("android-app/scripts/patch-android.js"), renderer=read(native+"ZmWidgetBase.java");
 for(const [cls,kind,w,h] of kinds){
  const res=`zm_widget_${kind}`;
  assert.ok(patch.includes(`["ZmWidget${cls}", "${res}"]`));
  assert.ok(renderer.includes(`ZmWidget${cls}.class`));
  assert.match(read(native+`ZmWidget${cls}.java`),new RegExp("R\\.layout\\."+res));
  const provider=read(native+`res/xml/${res}.xml`);
  assert.ok(provider.includes(`android:targetCellWidth="${w}"`));
  assert.ok(provider.includes(`android:targetCellHeight="${h}"`));
  assert.ok(provider.includes(`android:initialLayout="@layout/${res}"`));
  assert.match(provider,/android:updatePeriodMillis="0"/);
  const layout=read(native+`res/layout/${res}.xml`);
  assert.match(layout,/zmw_root/);
  assert.match(layout,/zmw_bg/);
 }
 assert.match(patch,/ZmWidgetCommandReceiver" android:exported="false"/);
 assert.ok(fs.existsSync(native+"res/drawable-nodpi/zm_logo_large.png"));
});
test("widget progress is finite, clamped and quantized",async()=>{
 const {widgetProgress}=await import("../android-app/src/widget-state.mjs");
 assert.equal(widgetProgress(42,100),420);
 assert.equal(widgetProgress(-1,5),0);
 assert.equal(widgetProgress(10,5),1000);
 assert.equal(widgetProgress(2,Infinity),0);
 assert.equal(widgetProgress(2,0),0);
});
test("upcoming widget queue is bounded, deduplicated and skips unavailable tracks",async()=>{
 const {widgetQueue}=await import("../android-app/src/widget-state.mjs");
 const ids=["current","missing","current","a","a","b","c","d","e"];
 const rows=widgetQueue(ids,0,id=>({id}),t=>t.id!=="missing");
 assert.deepEqual(rows.map(t=>t.id),["a","b","c","d","e"]);
 assert.deepEqual(widgetQueue(ids,-1,id=>({id}),()=>true),[]);
});
test("widget transport cannot act on a stale track or blocked source",async()=>{
 const {parseWidgetCommand}=await import("../android-app/src/widget-state.mjs");
 assert.equal(parseWidgetCommand("widget:next:local:a","local:a",false),"next");
 assert.equal(parseWidgetCommand("widget:like:a","b",false),null);
 assert.equal(parseWidgetCommand("widget:next:a","a",true),null);
 assert.equal(parseWidgetCommand("widget:seek:a","a",false),null);
});
test("widget snapshots are independent of notifications and route navigation explicitly",()=>{
 const mobile=read("android-app/src/main.js"), java=read(native+"ZmWidgetBase.java"), plugin=read(native+"ZmPlayerPlugin.java");
 assert.match(mobile,/ZmPlayer\.widgetState\(/);
 assert.match(mobile,/ZmPlayer\.widgetsPresent\(/);
 assert.match(mobile,/parseWidgetCommand\(value,t\?\.id,window\.ZmOnline\?\.isPlaying/);
 assert.match(mobile,/else if \(action === "favorites"\) show\("likes"\)/);
 assert.match(mobile,/else if \(action === "playlists"\) show\("playlists"\)/);
 assert.match(java,/controllable=alive&&!s\.online&&!s\.guest/);
 assert.match(java,/PendingIntent\.FLAG_IMMUTABLE/);
 assert.match(plugin,/public void widgetState\(PluginCall call\)/);
 assert.match(read(native+"MainActivity.java"),/captureWidgetAction\(getIntent\(\)\)/);
});
