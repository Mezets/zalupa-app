const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const main=read('android-app/src/main.js');
function fixture(){
 const events={}, calls=[];
 const element={addEventListener:(name,fn)=>events[name]=fn};
 const bind=vm.runInNewContext(main.slice(main.indexOf('let miniSwipeClickSuppressedUntil'),main.indexOf('function toggle()'))+'\nbindMiniSwipe',{performance:{now:()=>100}});
 bind(element,()=>calls.push('prev'),()=>calls.push('next'));
 const send=(name,x=0,y=0,kind='track',pointerId=1)=>{const event={pointerId,isPrimary:true,button:0,pointerType:'touch',clientX:x,clientY:y,detail:1,target:{closest:s=>kind==='button'?s.includes('button'):s.includes('#miniInfo')},preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}}; events[name](event);return event};
 return {calls,send};
}
test('mini-player swipe switches once, suppresses the click and allows new taps',()=>{const {calls,send}=fixture();send('pointerdown',110);send('pointerup',40);assert.deepEqual(calls,['next']);assert.equal(send('click').prevented,true);send('pointerdown',30);send('pointerup',100);assert.deepEqual(calls,['next','prev']);send('pointerdown',40);send('pointerup',44);assert.equal(send('click').prevented,undefined);});
test('swipe ignores button, vertical scroll, cancellation, and tiny movements',()=>{const {calls,send}=fixture();send('pointerdown',100,0,'button');send('pointerup',0,0,'button');send('pointerdown',100,0);send('pointermove',98,40);send('pointerup',0,80);send('pointerdown',100);send('pointercancel');send('pointerup',0);send('pointerdown',100);send('pointerup',80);assert.deepEqual(calls,[]);});
test('profile layout and mini previous are wired',()=>{const html=read('android-app/src/index.html'),css=read('android-app/src/app.css'),social=read('src/social.js');assert.match(html,/id="mPrev"/);assert.match(main,/\$\("mPrev"\)\.onclick = \(\) => prev\(true\)/);assert.match(social,/publicationHeader\.append\(make\("h3", "Мои публикации"\), toolbar\)/);assert.match(social,/nickActions\.append\(save, cancel\)/);assert.match(css,/\.account-dialog-head \{ position:static; background:transparent/);});
