const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const css=read('src/polish.css').split('/* Android Studio: stable viewport rows, fixed lower reel and lightweight visible ribbons. */')[1];const js=read('src/wave-home.js');
test('Android reserves stable player rows and anchors the wheel to its last row',()=>{const v=read('src/visual.css');assert.match(v,/grid-template-rows:48px minmax\(54px,auto\) minmax\(110px,1fr\) 100px minmax\(36px,auto\) var\(--mobile-reel-height\)/);assert.match(css,/#mixReel:not\(:empty\)\s*\{\s*grid-area:6\/1; align-self:end/);assert.match(v,/#npTags\s*\{grid-area:5\/1;height:auto;min-height:36px;max-height:none/);assert.match(css,/overflow-anchor:none/);});
test('Android wheel performs visible-only transforms and rebases only after touch and momentum',()=>{assert.match(js,/const first=mobile&&mobileStep/);assert.match(js,/const tr=`translate3d/);assert.match(js,/if\(item\.style\.transform!==tr\)item\.style\.transform=tr/);assert.match(js,/if\(phone&&!vertical\)\{schedule\(\);queueSettle\(\);\}/);assert.match(js,/if\(!length\|\|fingerDown\|\|vertical\|\|!phone\)return/);assert.match(js,/addEventListener\("scrollend",settle/);});
test('Android has two distinct gradient rings without a per-frame blur filter',()=>{
 const common=css.match(/i:is\(:nth-child\(2\),:nth-child\(3\)\) \{([^}]+)\}/)[1];
 assert.match(common,/display:block/);
 assert.match(common,/filter:none!important/);
 const geometries=[2,3].map(n=>{
  const ring=css.match(new RegExp(`i:nth-child\\(${n}\\) \\{([^}]+)\\}`))[1];
  assert.match(ring,/--studio-beat/);
  return ring.match(/radial-gradient\(ellipse ([^,]+),/)[1];
 });
 assert.notEqual(...geometries);
 assert.match(css,/prefers-reduced-motion:reduce/);
});
