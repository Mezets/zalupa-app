const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const L=require('../src/likes.js');const read=f=>fs.readFileSync(f,'utf8');
test('phone overrides do not freeze PC list; local additions/removals survive a refresh',()=>{
 let changes=L.migrateChanges(['a','b'],['c','a']);
 assert.deepEqual(L.mergeRemote(['a','b'],changes),['c','a']);
 assert.deepEqual(L.mergeRemote(['d','b'],changes),['c','d']);
 changes=L.setChange(changes,'b',true);assert.deepEqual(L.mergeRemote(['e','b'],changes),['b','c','e']);
 changes=L.setChange(changes,'c',false);assert.deepEqual(L.mergeRemote(['f','c','b'],changes),['b','f']);
 assert.deepEqual(L.mergeRemote(['a','b'],L.migrateChanges(['a','b'],undefined)),['a','b']);
});
test('desktop favorites are newest first; repeated add never duplicates',()=>{
 const p=[];L.setLiked(p,'a',true);L.setLiked(p,'b',true);L.setLiked(p,'a',true);assert.deepEqual(p[0].trackIds,['b','a']);L.setLiked(p,'b',false);assert.deepEqual(p[0].trackIds,['a']);
});
test('desktop favorite writes rollback on rejected storage and rapid toggles serialize',async()=>{
 const src=read('src/player.js').split('let likeMutation=')[1].split('window.ZmStudioMenuState')[0];
 let fail=true,flashes=0,errors=0;const state={playlists:[{id:L.ID,trackIds:['a']}]};
 const c=vm.createContext({state,ZmLikes:{...L,flash:()=>flashes++},suspendSaves:false,flushState:async()=>{if(fail)throw Error('disk full');},renderSourceBar(){},currentView:'player',console:{error(){}},ZmDialogs:{ask(){errors++;}}});
 vm.runInContext('let likeMutation='+src+';globalThis.change=changeDesktopLikes;',c);
 assert.equal(await c.change(['b'],true,true),false);assert.deepEqual(Array.from(state.playlists[0].trackIds),['a']);assert.equal(flashes,0);assert.equal(errors,1);
 fail=false;await Promise.all([c.change(['b'],undefined,true),c.change(['b'],undefined,true)]);assert.deepEqual(Array.from(state.playlists[0].trackIds),['a']);assert.equal(flashes,1);
});
test('Android failed persistence leaves current overrides and UI unchanged',()=>{
 const src=read('android-app/src/main.js').split('function changeMobileLikes(')[1].split('\nlet dl')[0];let renders=0,notices=0,fail=true;
 const c=vm.createContext({ZmLikes:L,phoneLikeChanges:{added:['a'],removed:[]},initializeLikeChanges(){},localStorage:{setItem(){if(fail)throw Error('full');}},renderSource(){renders++;},curView:'player',toast(){notices++;},console:{error(){}}});
 vm.runInContext('function changeMobileLikes('+src+';globalThis.change=changeMobileLikes;',c);
 assert.equal(c.change(['b'],true),false);assert.equal(renders,0);assert.equal(notices,1);assert.deepEqual(c.phoneLikeChanges.added,['a']);fail=false;assert.equal(c.change(['b'],true),true);assert.deepEqual(Array.from(c.phoneLikeChanges.added),['b','a']);
});
test('host profile retry backs off and ignores a result from a departed room',async()=>{
 const code=read('src/together.js').split('  function updateHost(nextLogin)')[1].split('  const send=')[0];let now=1000,calls=0,headings=[],guest=true;let resolve;
 const c=vm.createContext({hostLogin:null,hostProfileReady:false,hostProfilePending:false,hostRetryAt:0,hostFailures:0,generation:1,isGuest:()=>guest,Date:{now:()=>now},guestHeading:(...args)=>headings.push(args),window:{ZmTogetherAccount:{publicProfile:()=>{calls++;if(calls===1)return Promise.reject(Error('offline'));return new Promise(r=>resolve=r);}}}});
 vm.runInContext('function updateHost(nextLogin)'+code+';globalThis.update=updateHost;',c);
 const settle=()=>new Promise(r=>setImmediate(r));c.update('host');await settle();assert.equal(calls,1);c.update('host');await settle();assert.equal(calls,1);now+=2000;c.update('host');await settle();assert.equal(calls,2);c.update('host');await settle();assert.equal(calls,2);resolve({name:'Nick',avatar:'avatar'});await settle();assert.deepEqual(headings.at(-1),['Nick','avatar']);
 c.update('other');await settle();c.generation++;guest=false;resolve({name:'Late',avatar:'old'});await settle();assert.notEqual(headings.at(-1)[0],'Late');
});
test('playlist pickers exclude favorites and modal keys are blocked',()=>{
 assert.match(read('src/player.js'),/dialog\[open\],\.overlay:not\(\.hidden\)/);for(const f of ['src/app.js','android-app/src/main.js'])assert.match(read(f),/\.filter\(p=>p\.id!==ZmLikes\.ID\),t,trackById/);assert.doesNotMatch(read('src/wave-home.js'),/if\(addLike\)button\("В лайки"/);assert.match(read('src/player.js'),/return openAddTo\(t.id\)/);
});
test('desktop supports custom tags and auto tagging does not discard them',()=>{const s=read('src/app.js');assert.match(s,/custom\.value\.split\(","\)/);assert.match(s,/d\.tags = \[\.\.\.new Set\(\[\.\.\.d\.tags, \.\.\.filtered\]\)\]/);});
