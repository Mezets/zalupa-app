const {test}=require('node:test'),assert=require('node:assert/strict');
const {matchLocalLikes,addConfirmedLike}=require('../src/music-catalogue.js');
const vid=n=>String(n).padStart(11,'0');
const row=(n,title='Song',channel='Artist - Topic')=>({id:vid(n),source:'youtube-data',kind:'video',categoryId:'10',playback:{provider:'youtube-embed',videoId:vid(n)},title,channel});
test('reverse likes only proposes liked local unique pairs and a unique verified Topic video',()=>{
 const tracks=[{id:'one',artist:' Artist ',title:'song'},{id:'two',artist:'Artist',title:'Other'},{id:'dup1',artist:'Artist',title:'Dup'},{id:'dup2',artist:'artist',title:'Dup'},{id:'v',artist:'Artist',title:'Video ambiguous'}];
 const rows=[row(1),row(1),row(2,'Other'),row(3,'Dup'),row(4,'Video ambiguous'),row(5,'Video ambiguous'),row(6,'Song','Artist'),{...row(7),categoryId:'22'},{...row(8),playback:{provider:'youtube-embed',videoId:vid(9)}}];
 assert.deepEqual(matchLocalLikes(rows,tracks,['one','dup1','v']),[{localId:'one',video:row(1)}]);
 assert.deepEqual(matchLocalLikes(rows,tracks,[]),[]);
});
test('confirmed transfer reads rating and writes only none, never removes likes or dislikes',async()=>{
 for(const [rating,expected] of [['like','already'],['dislike','dislike'],['none','added']]){
  const calls=[];const id=vid(1);const result=await addConfirmedLike(async args=>{calls.push(args);return {items:[{videoId:id,rating}]};},id);
  assert.equal(result,expected);assert.deepEqual(calls, [{kind:'rating',query:id},...(rating==='none'?[{kind:'rate',query:id,rating:'like'}]:[])]);
 }
});
test('confirmed transfer stops after stale read, rejects unknown rating and propagates write failure',async()=>{
 let current=true,calls=[];const id=vid(1);assert.equal(await addConfirmedLike(async a=>{calls.push(a);current=false;return {items:[{videoId:id,rating:'none'}]};},id,()=>current),'cancelled');assert.equal(calls.length,1);
 await assert.rejects(addConfirmedLike(async()=>({items:[]}),id),/не вернул/);
 await assert.rejects(addConfirmedLike(async a=>{if(a.kind==='rate')throw Error('411');return {items:[{videoId:id,rating:'none'}]};},id),/411/);
});
