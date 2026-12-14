const {test}=require('node:test');const assert=require('node:assert/strict');const vm=require('node:vm');const fs=require('node:fs');
const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/analyze.js'),'utf8'),ctx);
test('all 18 genres supported by metadata aliases',()=>{
 const pairs={'rock':'Рок','pop':'Поп','hip-hop':'Хип-хоп','rap':'РЭП','electronic':'Электроника','jazz':'Джаз','classical':'Классика','lo-fi':'Лоу-фай','metal':'Метал','indie':'Инди','R&B':'R&B','folk':'Фолк','acoustic':'Акустика','reggae':'Регги','country':'Кантри','latin':'Латино','chanson':'Шансон','soundtrack':'Саундтрек'};
 for(const [input,tag] of Object.entries(pairs))assert.ok(ctx.tagsFromGenre(input,'').includes(tag),input);
});
test('language tags require explicit metadata or text, not artist names',()=>{
 assert.equal(ctx.tagsFromLanguage({language:'rus'})[0],'Русский');assert.equal(ctx.tagsFromLanguage({language:'eng'})[0],'Английский');assert.equal(ctx.tagsFromLanguage({language:'zxx'})[0],'Без слов');assert.equal(ctx.tagsFromLanguage({},'Night (Instrumental)')[0],'Без слов');assert.equal(ctx.tagsFromLanguage({},'Песня').length,0);
});
