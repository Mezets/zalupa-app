const {test}=require('node:test'),assert=require('node:assert/strict');const {decide,merge,windows}=require('../src/vocal-ai-core.js');
const vocal=(language,confidence=.9)=>({vocal:.8,music:.8,language,confidence});
const instrumental={vocal:.01,music:.8};
test('AI requires multiple agreement votes for language',()=>{assert.equal(decide([vocal('ru'),vocal('ru')]).tag,'Русский');assert.equal(decide([vocal('en'),vocal('en')]).tag,'Английский');assert.equal(decide([vocal('uk'),vocal('uk')]).tag,'Иностранный');assert.equal(decide([vocal('ru')]).tag,null);assert.equal(decide([vocal('ru'),vocal('en')]).tag,null);assert.equal(decide([vocal('ru',.3),vocal('ru',.4)]).tag,null);});
test('low vocal score alone never implies instrumental',()=>{assert.equal(decide(Array(4).fill(instrumental)).tag,null);assert.equal(decide(Array(3).fill(instrumental)).tag,null);assert.equal(decide([...Array(4).fill(instrumental),vocal('ru')]).tag,null);assert.equal(decide(Array(5).fill({vocal:0,music:0})).tag,null);});
test('uncertain analysis retains metadata',()=>{assert.deepEqual(merge(['Английский'],{tag:null}),['Английский']);assert.deepEqual(merge(['Английский'],{tag:'Русский'}),['Английский']);});
test('PCM sample windows cover beginning and end with bounded memory',()=>{const pcm=Float32Array.from({length:120},(_,i)=>i);const chunks=windows(pcm,1);assert.equal(chunks.length,5);assert.equal(chunks[0][0],0);assert.equal(chunks.at(-1).at(-1),119);assert.equal(chunks[2].length,12);assert.equal(windows(new Float32Array(2),1).length,0);});
const {downloadProgress,modelProgress}=require('../src/vocal-ai-core.js');
test('model downloads use measured bytes and clamp percentages',()=>{
  assert.equal(downloadProgress('YAMNet',25,100).percent,25);
  assert.equal(downloadProgress('YAMNet',99,100).percent,99);
  assert.equal(downloadProgress('YAMNet',102,100).percent,100);
  assert.equal(downloadProgress('YAMNet',42,null).percent,null);
  assert.equal(downloadProgress('YAMNet',42,0).percent,null);
});
test('Whisper progress is scoped to the current file, not whole model',()=>{
  assert.deepEqual(modelProgress('Whisper base',{status:'progress',file:'onnx/encoder.onnx',loaded:10,total:40}),{label:'Whisper base',file:'onnx/encoder.onnx',percent:25,loaded:10,total:40});
  assert.equal(modelProgress('Whisper base',{status:'download',file:'decoder.onnx'}).percent,null);
  assert.equal(modelProgress('Whisper base',{status:'done',file:'decoder.onnx'}).percent,100);
  assert.equal(modelProgress('Whisper base',{status:'ready'}).percent,null);
});
test('shared UI clears progress on error and shows completion after load',()=>{
  const fs=require('node:fs');const ui=fs.readFileSync(require('node:path').join(__dirname,'../src/vocal-ai.js'),'utf8');
  assert.match(ui,/<progress id="zmAiProgress" max="100"/);
  assert.match(ui,/bar\.removeAttribute\('value'\)/);
  assert.match(ui,/await request\('load',\[\],showProgress\);prefs\.ready=true/);
  assert.match(ui,/catch\(e\)\{wrap\.hidden=true;prefs\.ready=false/);
});
const {errorRecord,errorText}=require('../src/vocal-ai-core.js');
test('AI error log records stage, model and message, hides full URLs',()=>{
  const row=errorRecord(new TypeError('Fetch failed https://example.com/private'),{action:'load',model:'base',stage:'YAMNet',file:'model.onnx'},new Date('2026-12-05T00:00:00Z'));
  assert.equal(row.name,'TypeError');assert.equal(row.stage,'YAMNet');assert.equal(row.model,'base');assert.match(errorText(row),/Fetch failed \[URL\]/);assert.doesNotMatch(errorText(row),/example\.com/);
});
test('AI error log available for both model loading and track analysis',()=>{
  const ui=require('node:fs').readFileSync(require('node:path').join(__dirname,'../src/vocal-ai.js'),'utf8');
  assert.match(ui,/recordError\(e,e\.aiContext\|\|\{action:'analyze'/);assert.match(ui,/recordError\(e,e\.aiContext\|\|\{action:'load'/);assert.match(ui,/id="zmAiCopyErrors"/);assert.match(ui,/id="zmAiClearErrors"/);
});
