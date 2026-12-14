const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {parseAccount}=require('../src/online.js');
const read=p=>fs.readFileSync(p,'utf8');
test('account playlists validate IDs and deduplicate',()=>{
 const p={id:'PL_test',snippet:{title:'Мой список'},contentDetails:{itemCount:3}};
 assert.deepEqual(parseAccount({items:[p,p,{...p,id:'bad/url'}]},'playlists'),[{id:'PL_test',title:'Мой список',count:3}]);
});
test('account videos are marked session-only; ignore known unavailable and age-restricted items',()=>{
 const p={id:'abcdefghijk',snippet:{title:'Track',channelTitle:'Artist'},status:{embeddable:true}};
 const list=parseAccount({items:[p,p,{...p,id:'12345678901',status:{embeddable:false}},{...p,id:'abcdefghij2',contentDetails:{contentRating:{ytRating:'ytAgeRestricted'}}}]},'likes');
 assert.equal(list.length,1);assert.equal(list[0].account,true);assert.equal(list[0].id,p.id);
 const q=parseAccount({items:[{snippet:{title:'Track',videoOwnerChannelTitle:'Artist'},contentDetails:{videoId:p.id}}]},'items');assert.equal(q[0].channel,'Artist');assert.equal(q[0].id,p.id);
});
test('desktop OAuth uses system browser, loopback, state and PKCE with native-only encrypted persistent tokens',()=>{
 const s=read('src-tauri/src/youtube_account.rs');for(const text of ['127.0.0.1:0','getrandom::fill','Sha256::digest','code_challenge_method','S256','q.get("state")==Some(&state)','super::open_url','youtube.readonly','redirect::Policy::none','oauth2.googleapis.com/revoke'])assert.ok(s.includes(text),text);
 assert.doesNotMatch(s,/localStorage|fs::write/);assert.match(s,/youtube_session_write/);assert.match(read('src-tauri/src/main.rs'),/youtube_account::yt_account_connect/);
});
test('Android Google authorization is separate and registered',()=>{
 const s=read('android-app/native/ZmYoutubePlugin.java');for(const text of ['Identity.getAuthorizationClient','getAuthorizationResultFromIntent','getGrantedScopes','youtube.readonly','setInstanceFollowRedirects(false)','revokeAccess','launchYoutubeAuthorization'])assert.ok(s.includes(text),text);assert.match(read('android-app/native/MainActivity.java'),/registerPlugin\(ZmYoutubePlugin.class\)/);assert.match(read('android-app/scripts/patch-android.js'),/play-services-auth:21\.5\.0/);
});
