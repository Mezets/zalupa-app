const {test}=require('node:test'),assert=require('node:assert/strict');
const {check}=require('../scripts/cargo-preflight.cjs');
test('generate a lock once and fetch using it',()=>{
 const commands=[];const run=(c,a)=>{commands.push([c,...a]);return {status:0}};
 assert.equal(check({run,exists:()=>false,log:()=>{}}),0);
 assert.deepEqual(commands,[['cargo','generate-lockfile'],['cargo','fetch','--locked','--target','x86_64-pc-windows-msvc']]);
 commands.length=0;assert.equal(check({run,exists:()=>true,log:()=>{}}),0);assert.equal(commands.length,1);
});
test('failed registry checks stop without deleting existing lock',()=>{
 const commands=[];assert.equal(check({run:(c,a)=>{commands.push(a);return {status:1}},exists:()=>true,log:()=>{}}),1);
 assert.deepEqual(commands,[['fetch','--locked','--target','x86_64-pc-windows-msvc']]);
});
