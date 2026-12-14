const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../src/list-performance.js"),"utf8");

function harness(){
  const frames=new Map();let frameId=0;let observer;
  class Node {
    constructor(tag){this.tag=tag;this.children=[];this.parent=null;this.isConnected=true;}
    appendChild(n){this.insertBefore(n,null);return n;}
    insertBefore(n,b){if(n.tag==="fragment"){for(const ch of [...n.children])this.insertBefore(ch,b);return;}
      if(n.parent)n.remove();let i=b?this.children.indexOf(b):this.children.length;
      this.children.splice(i,0,n);n.parent=this;n.isConnected=this.isConnected;}
    remove(){if(this.parent){const a=this.parent.children;a.splice(a.indexOf(this),1);this.parent=null;}this.isConnected=false;}
    replaceChildren(){for(const n of [...this.children])n.remove();}
    contains(n){return n===this||this.children.some(c=>c.contains(n));}
    getClientRects(){return this.isConnected?[{}]:[];}
  }
  class IO {constructor(cb){this.cb=cb;this.targets=new Set();observer=this;}observe(n){this.targets.add(n);}unobserve(n){this.targets.delete(n);}}
  const ctx=vm.createContext({window:{},document:{createElement:t=>new Node(t),createDocumentFragment:()=>new Node("fragment")},
    IntersectionObserver:IO,performance:{now:()=>0},requestAnimationFrame:fn=>{frames.set(++frameId,fn);return frameId;},cancelAnimationFrame:id=>frames.delete(id),setTimeout,clearTimeout});
  vm.runInContext(source,ctx);
  const tick=()=>{const f=[...frames.values()];frames.clear();for(const fn of f)fn();};
  return {api:ctx.window.ZmListPerf,Node,tick,observer};
}
test("initial batch is bounded; scrolling adds ordered entries without recreating earlier nodes",()=>{
  const {api,Node,tick,observer}=harness(),box=new Node("div");
  api.fill(box,Array.from({length:103},(_,i)=>i),i=>{const n=new Node("row");n.id=i;return n;},{size:24});
  assert.equal(box.children.length,25);
  const first=box.children[0];
  const more=box.children.at(-1);
  observer.cb([{target:more,isIntersecting:true}]);tick();
  assert.equal(box.children.length,49);assert.equal(box.children[0],first);
  while(observer.targets.size){box.children.at(-1).onclick();tick();}
  assert.deepEqual(box.children.map(n=>n.id),Array.from({length:103},(_,i)=>i));
});
test("clearing a parent cancels pending children and stale frames",()=>{
  const {api,Node,tick,observer}=harness(),parent=new Node("div"),box=new Node("div");parent.appendChild(box);
  api.fill(box,Array(100).fill(1),()=>new Node("row"),{size:12});
  box.children.at(-1).onclick();api.clear(parent);tick();
  assert.equal(parent.children.length,0);assert.equal(observer.targets.size,0);
});
test("cover uses lazy asynchronous decoding and keeps fallback on error",()=>{
  const {api,Node}=harness(),box=new Node("div");
  const img=api.image(box,"https://example.test/cover");
  assert.equal(img.loading,"lazy");assert.equal(img.decoding,"async");
  img.onerror();assert.equal(box.children.length,0);
});
