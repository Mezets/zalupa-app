const {test}=require('node:test'),assert=require('node:assert/strict');
const {recentWaveHistory,waveTaste,rankWaveRows,WAVE_HISTORY_TTL,WAVE_HISTORY_LIMIT,createDiscoveryProvider}=require('../src/music-catalogue.js');
const now=Date.now(),id=n=>String(n).padStart(11,'0');
const row=(n,channel)=>({id:id(n),channel,title:'Track '+n});
test('smart wave history is bounded, deduplicated and rejects expired, future and invalid records',()=>{
 const input=[{id:id(1),at:now-WAVE_HISTORY_TTL},{id:id(2),at:now+1},{id:'bad',at:now},{id:id(3),at:now-100},{id:id(3),at:now-20}];
 assert.deepEqual(recentWaveHistory(input,now),[{id:id(3),at:now-20}]);
 assert.equal(recentWaveHistory(Array.from({length:300},(_,i)=>({id:id(i),at:now-300+i})),now).length,WAVE_HISTORY_LIMIT);
 assert.deepEqual(recentWaveHistory(null,now),[]);
});
test('taste uses only explicitly liked local artists; recent tracks are deferred, not discarded',()=>{
 const taste=waveTaste([{id:'a',artist:'  MY Artist '},{id:'b',artist:'Other'}],['a']);assert.deepEqual([...taste],['my artist']);
 const input=[row(1,'Other - Topic'),row(2,'My Artist - Topic'),row(3,'MY ARTIST - Topic'),row(4,'My Artist'),row(5,'Unrelated')];
 const ordered=rankWaveRows(input,taste,[{id:id(2),at:now-1}],now);
 assert.deepEqual(ordered.map(t=>t.id),[3,1,4,5,2].map(id));assert.deepEqual(input.map(t=>t.id),[1,2,3,4,5].map(id));
 assert.deepEqual(rankWaveRows(input,new Set(),input.map((t,i)=>({id:t.id,at:now-i})),now).map(t=>t.id),[5,4,3,2,1].map(id));
});
test('genre artist suggestions come from verified clean catalogue song metadata, exact genre and unique artist ID',async()=>{
 const song={wrapperType:'track',kind:'song',trackExplicitness:'notExplicit',collectionExplicitness:'notExplicit',trackId:10,trackName:'Sample',artistId:11,artistName:'Another',primaryGenreName:'Jazz'};
 const provider=createDiscoveryProvider(async args=>{assert.deepEqual(args,{kind:'discovery',playlist:'song',query:'Jazz'});return {results:[song,{...song,trackId:12},{...song,trackId:13,artistId:12,artistName:'Original'},{...song,trackId:14,artistId:14,artistName:'Rock artist',primaryGenreName:'Rock'},{...song,trackId:15,artistId:15,artistName:'Explicit artist',trackExplicitness:'explicit'},{...song,trackId:16,artistId:16,artistName:'Third'}]};});
 const original={kind:'artist',artistId:12,title:'Original',genre:'Jazz'};
 const result=await provider.genreArtists({row:original});assert.equal(result.query,'Jazz');assert.deepEqual(result.rows.map(t=>[t.id,t.title,t.kind]),[['itunes:11','Another','artist'],['itunes:16','Third','artist']]);
 assert.equal(await provider.genreArtists({row:original,isCurrent:()=>false}),null);
 assert.equal(await provider.genreArtists({row:{...original,genre:''}}),null);
});
