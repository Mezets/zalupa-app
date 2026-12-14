const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {decodeTitle,parseResults,parseAccount}=require('../src/online.js');
test('YouTube display metadata decodes entities once and remains plain text',()=>{
 assert.equal(decodeTitle('A &amp; B &#39; &#x1F3B5; &amp;lt;'),'A & B \' 🎵 &lt;');
 assert.equal(decodeTitle('&#x110000; &unknown;'),'&#x110000; &unknown;');
 assert.equal(parseResults({items:[{id:{videoId:'abcdefghijk'},snippet:{title:'A &amp; B',channelTitle:'C &amp; D'}}]})[0].title,'A & B');
 assert.equal(parseAccount({items:[{id:'abcdefghijk',snippet:{title:'A &amp; B'}}]},'likes')[0].title,'A & B');
});
test('main stage and library shortcuts are present on both clients',()=>{
 for(const path of ['src/index.html','android-app/src/index.html']){const html=fs.readFileSync(path,'utf8');for(const id of ['onlineOpenPlaylists','onlineOpenLikes','onlineVideo'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);assert.ok(html.indexOf('id="onlineAccount"')<html.indexOf('id="onlineResultSection"'));}
 const html=fs.readFileSync('src-tauri/src/oauth_callback.html','utf8');assert.match(html,/data:image\/png;base64,/);assert.match(html,/local\("Dela Gothic One"\)/);
});
