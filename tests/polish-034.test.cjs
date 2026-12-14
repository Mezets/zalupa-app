const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');const wave=read('src/wave-home.js');
const rebase=vm.runInNewContext(wave.slice(wave.indexOf('function zmReelRebase('),wave.indexOf('let lastMixArgs;'))+'\nzmReelRebase');
test('mobile wheel rebases to an identical periodic position, including fractional offsets',()=>{
 for(const n of [100,221.5,1200])for(const offset of [-12.4,-2,-1.1,-.5,-.001,0,.49,.5,1.9,12.25]){const first=2*n,old=first+offset*n,target=rebase(old,first,n);assert.ok(target>=first-n/2-1e-8&&target<first+n/2+1e-8);assert.ok(Math.abs((old-target)/n-Math.round((old-target)/n))<1e-8);assert.ok(Math.abs(target-rebase(target,first,n))<1e-8);}
 assert.equal(rebase(123,0,0),123);
});
test('album and artist lists use separate keyboard-accessible play and artist controls',()=>{
 const s=read('src/artists.js');const region=s.slice(s.indexOf('function fillTracks('),s.indexOf('function renderArtist('));
 assert.match(region,/createElement\("div"\);b\.className="ar-trk"/);assert.match(region,/class="tt ar-track-play"/);assert.match(region,/\$\{links\(t\.artist,e\)\}/);assert.match(region,/if\(!event\.target\.closest\('\.artist-link'\)\)env\.play\(ids,i\)/);
 assert.equal((s.match(/fillTracks\(s\.querySelector\("\.ar-list"\)/g)||[]).length,2);
});
test('album glow uses the displayed artwork and local palette, not a title-derived hue',()=>{
 const s=read('src/artists.js');const region=s.slice(s.indexOf('function renderAlbum('),s.indexOf('let lastRendered'));
 assert.match(region,/const c = albumCover\(al\)/);assert.match(region,/ar-album-art-glow/);assert.match(region,/ZmCoverTint\?\.extract/);assert.doesNotMatch(region,/colorOf\(c,/);
});
test('both phone hearts target SVG paths and the final transport shares one row',()=>{
 const css=read('src/visual.css');assert.match(css,/:is\(#bLike,#mLike\)\[aria-pressed="true"\] svg path \{fill:#fff4f8!important/);
 const region=css.slice(css.indexOf('/* 0.3.4:'));for(const [id,col] of [['#bPlay',1],['#bShuffle',2],['.track-capsule',3],['#bLike',4],['.track-more',5]])assert.ok(region.includes(`${id} {grid-area:1/${col};`),id);
});
