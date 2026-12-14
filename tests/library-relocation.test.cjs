const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const vm=require('node:vm');
const {reconcileFiles}=require('../src/track-duplicates.js');
const identity=(s)=>({size:s.length,stamp:'1',sha256:crypto.createHash('sha256').update(s).digest('hex')});
const tr=(id,p,extra={})=>({id,path:p,title:'Song',artist:'Artist',album:'Release',tags:[],...extra});
const available=(t,h)=>({path:t.path,status:'available',identity:h});
const missing=t=>({path:t.path,status:'missing',identity:null});
const stateFor=tracks=>({tracks,settings:{},playlists:[],checkins:[],stats:{plays:{},secs:{}}});
function inspect(t){
  try {const stat=fs.statSync(t.path);return available(t,{size:stat.size,stamp:String(stat.mtimeMs),sha256:crypto.createHash('sha256').update(fs.readFileSync(t.path)).digest('hex')});}
  catch(e){return {path:t.path,status:e.code==='ENOENT'?'missing':'unknown',identity:null};}
}
test('moving and renaming an actual file preserves the original id, local likes, listening history and path',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zm-move-'));
  try{
    const old=path.join(dir,'original.mp3'),next=path.join(dir,'new name.mp3');
    fs.writeFileSync(old,'test audio bytes');
    const original=tr('original',old,{tags:['Рок']});const state=stateFor([original]);
    state.playlists=[{id:'zm-favorites',trackIds:['original']},{id:'mix',trackIds:['original']}];
    state.checkins=[{trackId:'original'}];state.stats={plays:{original:7},secs:{original:42}};
    assert.equal(reconcileFiles(state,[inspect(original)]).missing,0);
    fs.renameSync(old,next);
    const newTrack=tr('candidate',next,{tags:['Весёлый']});state.tracks.push(newTrack);
    const result=reconcileFiles(state,state.tracks.map(inspect),1);
    assert.equal(result.relinked,1);assert.equal(result.added,0);assert.equal(result.inferred,0);
    assert.equal(state.tracks.length,1);assert.equal(state.tracks[0].id,'original');assert.equal(state.tracks[0].path,next);
    assert.equal(state.tracks[0].fileMissing,false);assert.equal(fs.readFileSync(state.tracks[0].path,'utf8'),'test audio bytes');
    assert.deepEqual(state.playlists.map(p=>p.trackIds),[['original'],['original']]);
    assert.deepEqual(state.stats.plays,{original:7});assert.equal(state.checkins[0].trackId,'original');
    assert.deepEqual(state.tracks[0].tags,['Рок','Весёлый']);
    assert.equal(reconcileFiles(state,state.tracks.map(inspect)).changed,false);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('legacy duplicates already present in the library recover by unique filename and matching metadata',()=>{
  const old=tr('old','D:/old/song.mp3'),next=tr('new','D:/new/song.mp3');
  const state=stateFor([old,next]);state.playlists=[{id:'zm-favorites',trackIds:['new','old']},{id:'custom',trackIds:['new']}];
  state.stats={plays:{old:3,new:2},secs:{old:10,new:20},months:{'2026-12':{plays:{old:1,new:2},secs:{new:8}}}};
  state.settings.lastStartupTrack='new';state.checkins=[{trackId:'new'}];
  const result=reconcileFiles(state,[missing(old),available(next,identity('bytes'))]);
  assert.equal(result.inferred,1);assert.equal(result.merged,1);assert.equal(state.tracks.length,1);
  assert.equal(state.tracks[0].id,'old');assert.equal(state.tracks[0].path,'D:/new/song.mp3');
  assert.deepEqual(state.playlists.map(p=>p.trackIds),[['old'],['old']]);
  assert.deepEqual(state.stats.plays,{old:5});assert.deepEqual(state.stats.secs,{old:30});
  assert.deepEqual(state.stats.months['2026-12'],{plays:{old:3},secs:{old:8}});
  assert.equal(state.settings.lastStartupTrack,'old');assert.equal(state.checkins[0].trackId,'old');
});
test('different fingerprints, conflicting metadata, ambiguous legacy matches and access errors never merge',()=>{
  for(const [old,candidates,inspection] of [
    [tr('old','D:/old/song.mp3',{fileIdentity:identity('a')}),[tr('new','D:/new/song.mp3')],missing],
    [tr('old','D:/old/song.mp3'),[tr('new','D:/new/song.mp3',{album:'Live'})],missing],
    [tr('old','D:/old/song.mp3'),[tr('new','D:/new/song.mp3'),tr('other','D:/other/song.mp3')],missing],
    [tr('old','D:/old/song.mp3'),[tr('new','D:/new/song.mp3')],t=>({path:t.path,status:'unknown',identity:null})],
    [tr('old','D:/old/song.mp3'),[tr('new','D:/new/renamed.mp3')],missing],
  ]){
    const state=stateFor([old,...candidates]);const reports=[inspection(old),...candidates.map((t,i)=>available(t,identity('b'+i)))];
    assert.equal(reconcileFiles(state,reports).merged,0);assert.equal(state.tracks.length,1+candidates.length);
    assert.equal(state.tracks[0].path,'D:/old/song.mp3');
  }
});
test('identical live copies merge even with different filenames, different content with the same title stays separate',()=>{
  const a=tr('a','C:/a.mp3'),b=tr('b','C:/b.mp3'),c=tr('c','C:/c.mp3');const state=stateFor([a,b,c]);
  const result=reconcileFiles(state,[available(a,identity('one')),available(b,identity('one')),available(c,identity('two'))]);
  assert.equal(result.merged,1);assert.deepEqual(state.tracks.map(t=>t.id),['a','c']);
  assert.equal(state.tracks[0].path,'C:/a.mp3');
});
test('a temporarily missing track retains all references and becomes available when the original path returns',()=>{
  const old=tr('old','E:/music/song.mp3',{fileIdentity:identity('one')});const state=stateFor([old]);state.playlists=[{trackIds:['old']}];
  assert.equal(reconcileFiles(state,[missing(old)]).missing,1);assert.equal(state.tracks[0].fileMissing,true);
  assert.deepEqual(state.playlists[0].trackIds,['old']);assert.equal(state.tracks[0].fileIdentity.sha256,identity('one').sha256);
  assert.equal(reconcileFiles(state,[available(old,identity('one'))]).missing,0);assert.equal(state.tracks[0].fileMissing,false);
});
test('1264 migrated paths do not double a 1264-track library; repeated scan remains idempotent',()=>{
  const count=1264,old=[],next=[],reports=[];
  for(let i=0;i<count;i++){
    old.push(tr('old'+i,`D:/old/${i}.mp3`,{title:`Song ${i}`}));
    next.push(tr('new'+i,`D:/new/${i}.mp3`,{title:`Song ${i}`}));
  }
  reports.push(...old.map(missing),...next.map((t,i)=>available(t,identity(String(i)))));
  const state=stateFor([...old,...next]);const result=reconcileFiles(state,reports,count);
  assert.equal(result.relinked,count);assert.equal(result.added,0);assert.equal(state.tracks.length,count);
  assert.equal(reconcileFiles(state,state.tracks.map((t,i)=>available(t,identity(String(i))))).changed,false);
});
test('desktop repair serializes native inspection, saves the new paths and keeps lyrics of merged aliases',async()=>{
  const old=tr('old','D:/old/song.mp3'),next=tr('new','D:/new/song.mp3');const state=stateFor([old]);
  let calls=0,saves=0;const lyrics={new:'[00:00] Test'};
  const script=fs.readFileSync(path.join(__dirname,'../src/store.js'),'utf8');
  const fragment=script.slice(script.indexOf('let localFileRepairJob'),script.indexOf('// ---------- Выбор и импорт файлов ----------'));
  const c=vm.createContext({state,TAURI:{core:{invoke:async(cmd,{requests})=>{assert.equal(cmd,'inspect_track_files');calls++;return requests.map(r=>r.path===old.path?missing(r):available(r,identity('one')));}}},musicPathKey:p=>p.toLowerCase(),window:{ZmReconcileTrackFiles:reconcileFiles,ZmLyrics:{readImported:id=>lyrics[id]||'',saveImported:(id,raw)=>lyrics[id]=raw}},flushState:async()=>{saves++;}});
  vm.runInContext(fragment,c);
  const first=await c.reconcileLocalFiles([next]);assert.equal(first.relinked,1);assert.equal(state.tracks[0].path,next.path);assert.equal(lyrics.old,lyrics.new);assert.equal(saves,1);assert.equal(calls,1);
});
