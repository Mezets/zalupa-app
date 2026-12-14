const {test}=require('node:test'),assert=require('node:assert/strict');
const {waveRows,matchOnlineLikes,videoTags,enrichResults}=require('../src/music-catalogue.js');
const id=n=>String(n).padStart(11,'0');
const row=(n,title='Song '+n,channel='Artist - Topic')=>({id:id(n),source:'youtube-data',kind:'video',playback:{provider:'youtube-embed',videoId:id(n)},categoryId:'10',title,channel});
test('online wave includes only verified music rows, respects order, deduplication and 20-track limit',()=>{
 const good=Array.from({length:25},(_,i)=>row(i));const rows=[{...row(50),categoryId:'22'},{...row(51),categoryId:undefined},{...row(52),source:'itunes-search'},{...row(53),playback:{provider:'youtube-embed',videoId:id(55)}},good[0],...good];assert.deepEqual(waveRows(rows).map(t=>t.id),good.slice(0,20).map(t=>t.id));assert.deepEqual(waveRows(null),[]);
});
test('import likes matches unique artist/title, skips ambiguity, unverified channel, duplicates and existing likes',()=>{
 const rows=[row(1,'Song'),row(2,'Song'),row(3,'Other'),row(4,'Ambiguous'),row(5,'Not matching'),row(6,'Song','Artist'),row(7,'Song','Other artist - Topic')];
 const tracks=[{id:'one',artist:' ARTIST ',title:'song'},{id:'two',artist:'Artist',title:'Other'},{id:'a',artist:'Artist',title:'Ambiguous'},{id:'b',artist:'Artist',title:'Ambiguous'},{id:'c',artist:'Different',title:'Not matching'}];
 assert.deepEqual(matchOnlineLikes(rows,tracks,['two']),{matched:[{id:'one',title:'Song'}],missing:['Not matching','Song','Song'],ambiguous:['Ambiguous'],already:2});
});
test('video tags only use provided short unique tags and category, do not invent genre',()=>{
 const input=[' Jazz ','Jazz','\u0000Rock',123,'X'.repeat(36),'Soul','Pop','Instrumental','Six'];assert.deepEqual(videoTags(input),['Jazz','Rock','Soul','Pop','Instrumental']);
 const r=enrichResults([row(1)],{items:[{id:id(1),status:{embeddable:true},snippet:{categoryId:'10',tags:input},contentDetails:{duration:'PT2M'}}]});assert.equal(r[0].categoryId,'10');assert.equal(r[0].duration,120);assert.deepEqual(r[0].videoTags,['Jazz','Rock','Soul','Pop','Instrumental']);assert.deepEqual(enrichResults([row(1)],{items:[{id:id(1),status:{embeddable:true},snippet:{tags:input},contentDetails:{contentRating:{ytRating:'ytAgeRestricted'}}}]}),[]);
});
