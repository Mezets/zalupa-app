const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const C=require('../src/music-catalogue.js');const {create}=require('../src/audio-providers.js');
const vid=(n,artist='Band',title='Song',duration=180)=>{const id=String(n).padStart(11,'0');return {id,source:'youtube-data',kind:'video',playback:{provider:'youtube-embed',videoId:id},categoryId:'10',channel:artist+' - Topic',title,duration};};
const song=(albumId=12,title='Song',duration=180)=>({source:'itunes-search',kind:'track',artist:'Band',artistId:11,albumId,album:'Record',title,duration});
test('release selection is exact and rejects ambiguous albums, remasters, unknown duration and unverified videos',()=>{
 const v=vid(1);assert.equal(C.resolveRelease(v,[song()]).id,'itunes:12');assert.equal(C.resolveRelease(v,[song(),song(13)]),null);assert.equal(C.resolveRelease(v,[song(12,'Song (Remastered)')]),null);assert.equal(C.resolveRelease(v,[song(12,'Song',190)]),null);assert.equal(C.resolveRelease({...v,duration:null},[song()]),null);assert.equal(C.resolveRelease({...v,channel:'Band'},[song()]),null);assert.equal(C.resolveRelease({...v,categoryId:'22'},[song()]),null);
});
test('album queue preserves track order, rejects duplicate or ambiguous video candidates',()=>{
 const a=vid(1,'Band','First'),b=vid(2,'Band','Second'),other=vid(3,'Band','First');const tracks=[song(12,'Second'),song(12,'First')];
 assert.deepEqual(C.albumVideoMatches(tracks,[a,b,b]).matched.map(v=>v.id),[b.id,a.id]);const ambiguous=C.albumVideoMatches(tracks,[a,b,other]);assert.deepEqual(ambiguous.matched,[b]);assert.deepEqual(ambiguous.missing,[tracks[1]]);assert.equal(C.albumVideoMatches([tracks[0],tracks[0]],[b]).missing.length,1);
});
test('channel image must have exact channel ID, matching artist label and supported HTTPS image host',()=>{
 const id='UC'+'a'.repeat(22),url='https://yt3.ggpht.com/channel-image';const item={id,snippet:{title:'Band - Topic',thumbnails:{default:{url}}}};
 assert.equal(C.channelAvatar({items:[item]},id,'Band'),url);assert.equal(C.channelAvatar({items:[item]},id,'Different'),null);assert.equal(C.channelAvatar({items:[item]},'UC'+'b'.repeat(22),'Band'),null);assert.equal(C.channelAvatar({items:[{...item,snippet:{...item.snippet,thumbnails:{default:{url:'https://example.test/x'}}}}]},id,'Band'),null);
 const row=C.enrichResults([vid(1)],{items:[{id:vid(1).id,status:{embeddable:true},snippet:{categoryId:'10',channelId:id},contentDetails:{duration:'PT3M'}}]});assert.equal(row[0].channelId,id);
});
test('combined liked view projects actual local tracks once, without streams or mutation',()=>{
 const local={id:'a',title:'Local'},other={id:'b',title:'Other'},stream={id:'s',provider:'stream'};const rows=[local,other,local,stream];assert.deepEqual(C.localLikedRows(rows,['a','s']),[local]);assert.equal(rows.length,4);
});
test('opted-in taste includes verified loaded online likes and alternates artists without reviving recent IDs',()=>{
 const a=vid(1,'Band'),b=vid(2,'Band'),c=vid(3,'Other'),d=vid(4,'Band'),e=vid(5,'Other');const now=Date.now();const hist=[{id:e.id,at:now-100}];
 const taste=C.waveTaste([{id:'l',artist:'Local'}],['l'],[a,{...c,categoryId:'22'}]);assert.deepEqual([...taste],['local','band']);assert.deepEqual(C.diversifyWaveRows([a,b,d,c,e],hist,now).map(x=>x.id),[a,c,b,d,e].map(x=>x.id));
});
test('audio capabilities switch immediately and never declare unsupported YouTube DSP',()=>{
 const p=create();assert.equal(p.activeCapabilities.crossfade,true);p.selectVideo();assert.equal(p.activeCapabilities.eq,false);assert.equal(p.activeCapabilities.fft,false);p.stopVideo();p.select(p.makeStream('https://example.test/a.wav'));assert.equal(p.activeCapabilities.eq,true);assert.equal(p.activeCapabilities.crossfade,false);
});
test('channel endpoints validate only canonical IDs, album action and shared audio state are connected on both apps',()=>{
 const read=f=>fs.readFileSync(f,'utf8');assert.match(read('src-tauri/src/youtube_account.rs'),/if kind=="channel"/);assert.match(read('android-app/native/ZmYoutubePlugin.java'),/kind.equals\("channel"\)/);assert.match(read('src/online.js'),/catalogueApi\.albumVideoMatches/);assert.match(read('src/online.js'),/catalogueApi\.resolveRelease/);assert.match(read('src/audio-lab.js'),/activeCaps\(\)\.fft/);for(const file of ['src/player.js','android-app/src/main.js'])assert.match(read(file),/play:id=>/);
});
