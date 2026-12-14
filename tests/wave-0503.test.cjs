const {test}=require('node:test'),assert=require('node:assert/strict');
const {createWave,waveNextIndex,WAVE_LIMIT,WAVE_PAGES}=require('../src/music-catalogue.js');
const row=(n,title='Song '+n,channel='Artist - Topic')=>{const id=String(n).padStart(11,'0');return {id,title,channel,source:'youtube-data',kind:'video',categoryId:'10',playback:{provider:'youtube-embed',videoId:id}};};
test('expanded wave accepts more than 20 verified rows and caps at 100 over a session',()=>{
 const w=createWave(Array.from({length:75},(_,i)=>row(i)),'a');assert.equal(w.initial.length,75);assert.equal(w.takePage(),'a');assert.equal(w.acceptPage(Array.from({length:50},(_,i)=>row(i+75)),'b').length,25);assert.equal(w.count,WAVE_LIMIT);assert.equal(w.hasMore(),false);
});
test('wave deduplicates IDs and exact Topic artist/title pairs across pages, including removed tracks',()=>{
 const w=createWave([row(1,'Song'),row(2,' SONG ','artist - Topic'),{...row(3),categoryId:'22'},row(4,'Song','Other - Topic')],'a');assert.deepEqual(w.initial.map(x=>x.id),[row(1).id,row(4).id]);w.initial.pop();assert.equal(w.takePage(),'a');assert.deepEqual(w.acceptPage([row(4,'Song','Other - Topic'),row(5,'song'),row(6,'Song 2')],'b').map(x=>x.id),[row(6).id]);
});
test('wave stops on repeated page tokens, empty token and five-page budget',()=>{
 const w=createWave([row(1)],'a');assert.equal(w.takePage(),'a');assert.deepEqual(w.acceptPage([], 'b'),[]);assert.equal(w.takePage(),'b');w.acceptPage([], 'a');assert.equal(w.hasMore(),false);assert.equal(w.takePage(),'');
 const p=createWave([row(1)],'p0');for(let i=0;i<WAVE_PAGES;i++){assert.equal(p.takePage(),'p'+i);p.acceptPage([], 'p'+(i+1));}assert.equal(p.hasMore(),false);assert.equal(createWave([row(1)],'').hasMore(),false);
});
test('wave shuffle only swaps upcoming tracks and visits each once in forward order',()=>{
 const q=Array.from({length:15},(_,i)=>row(i));let i=0;const visited=[q[i].id];while((i=waveNextIndex(q,i,true,()=>.87))>=0)visited.push(q[i].id);assert.equal(visited.length,15);assert.equal(new Set(visited).size,15);
});
