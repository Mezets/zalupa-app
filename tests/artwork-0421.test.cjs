const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const {withOnlineSource}=require('../src/studio-palette.js');
test('online artwork owns palette until local source resumes, preserving latest local cover',()=>{
 const calls=[];const controller=withOnlineSource({update:(...args)=>calls.push(args),refreshTheme(){}});
 controller.update('local','1');controller.onlineArtwork('youtube','2');controller.update('newLocal','3');
 assert.deepEqual(calls,[['local','1'],['youtube','2']]);controller.onlineArtwork('youtube2','4');controller.endOnline();controller.endOnline();assert.deepEqual(calls.slice(2),[['youtube2','4'],['newLocal','3']]);
});
test('artwork is a public bounded JPEG, independent of video stream; background uses shared palette without redundant menu switches',()=>{
 const js=fs.readFileSync('src/online.js','utf8');const css=fs.readFileSync('src/online.css','utf8');
 assert.match(js,/if\(frame!==f\)return;if\(url!==artworkUrl\)/);assert.match(js,/ZmCoverTint\?\.endOnline\(\)/);assert.match(js,/media\.append\(f\);host\.replaceChildren\(media\)/);assert.match(css,/body\.zm-youtube-playing\.zm-youtube-artwork-bg:not\(\.lite\):not\(\.no-blur\)/);
 for(const file of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(file,'utf8');assert.doesNotMatch(html,/data-action="(?:onlineLocal|onlineArtwork|onlineEmbedControls)"/);assert.equal((html.match(/id="seek"/g)||[]).length,1);}
 for(const file of ['src-tauri/src/youtube_account.rs','android-app/native/ZmYoutubePlugin.java']){const src=fs.readFileSync(file,'utf8');assert.match(src,/https:\/\/i\.ytimg\.com\/vi\//);assert.match(src,/data:image\/jpeg;base64,/);}
});

test('optional native control bar uses the documented controls parameter, without changing video visibility',()=>{
 const {embedURL}=require('../src/online.js');assert.equal(new URL(embedURL(['abcdefghijk'],'https://localhost',false)).searchParams.get('controls'),'0');assert.equal(new URL(embedURL(['abcdefghijk'],'https://localhost')).searchParams.get('controls'),'1');
});
