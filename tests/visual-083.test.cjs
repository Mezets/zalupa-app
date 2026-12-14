const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8'), css=read('src/visual.css');
test('shared visual stylesheet precedes the Android-only layout overrides',()=>{
 for(const p of ['src/index.html','android-app/src/index.html']){const links=[...read(p).matchAll(/rel="stylesheet" href="([^"]+)"/g)];assert.equal(links.at(-1)[1],p.startsWith('android')?'mobile-layout.css':'visual.css');if(p.startsWith('android'))assert.equal(links.at(-2)[1],'visual.css');}
 assert.match(read('android-app/scripts/build-web.js'),/"visual\.css"/);
});
test('mobile transport has a full-width seek row and four distinct 44px control targets',()=>{
 assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\);grid-template-rows:48px 44px/);
 assert.match(css,/\.track-capsule \{grid-area:1\/1\/2\/-1/);
 for(const [name,col] of [['#bPlay',1],['#bShuffle',2],['#bLike',3]])assert.match(css,new RegExp(name+' \\{grid-area:2/'+col));
 assert.match(css,/\.track-more \{position:relative;inset:auto;grid-area:2\/4/);
 assert.match(css,/\:is\(#bPlay,#bShuffle,#bLike,\.track-more\) \{width:44px;height:44px/);
});
test('blur preference explicitly overrides Android bars and desktop social panels',()=>{
 assert.match(css,/body:is\(\.no-blur,\.lite\) #app :is\(\.tabbar,#mini\) \{backdrop-filter:none!important/);
 assert.match(css,/body:is\(\.no-blur,\.lite\) #socialFeed :is\([^}]+backdrop-filter:none!important/);
 assert.match(css,/body:not\(\.no-blur\):not\(\.lite\) #app :is\(\.tabbar,#mini\) \{backdrop-filter:var\(--zm-blur-bar\)!important/);
});
test('light theme provides independent glass and active tokens and contrast for the volume icon',()=>{
 assert.match(css,/html\[data-theme="light"\] \{[\s\S]*?--zm-glass-ink: #20242e/);
 assert.match(css,/--zm-light-active: #cbd6e8/);
 assert.match(css,/#view-player \.studio-volume-arc \{stroke:#20242e!important/);
});
test('narrow layout adapts previews and long tags, and keeps list actions separate',()=>{
 assert.match(css,/@container \(max-width:650px\) \{[\s\S]*?\.collection-tracks \{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/\.track \.actions \{grid-column:1\/-1/);
 assert.match(css,/#npTags \.tag \{max-width:100%;white-space:normal;overflow-wrap:anywhere/);
 assert.match(css,/#v-likes \.row\[data-id\] \.zm-unlike \{grid-area:2\/3/);
});
