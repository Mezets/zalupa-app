const assert=require('node:assert/strict');
const snapshot=require('../src/listening-stats.js');
const a=snapshot([{id:'1',artist:'A',title:'One'},{id:'2',artist:'A',title:'Two'},{id:'3',artist:'B',title:'Three'},{id:'4',artist:'C',title:'Four'}],{plays:{1:3,2:2,3:1},secs:{1:10.7,2:20.9,3:50.1}});
assert.equal(a.plays,6);assert.equal(a.seconds,81);assert.equal(a.library_tracks,4);assert.deepEqual(a.top_artists[0],{name:'A',plays:5,seconds:31});assert.equal(a.top_tracks[0].name,'One');assert.equal(snapshot([],{}).plays,0);console.log('Listening snapshot: OK');
