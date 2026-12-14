const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const text=(parent,value)=>({nodeType:3,nodeValue:value,parentElement:parent});
function el(name,attrs={},skip=false){return {nodeType:1,nodeName:name,attrs:{...attrs},closest:()=>skip?true:null,hasAttribute(k){return k in this.attrs},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v},get value(){return this.attrs.value??this.child.nodeValue}}}
const button=el('BUTTON',{title:'Сохранить'}), t=text(button,'Войти');
const input=el('TEXTAREA',{placeholder:'Как проходит день?'}), inputText=text(input,'Войти');
const opt=el('OPTION'), ot=text(opt,'Свой');opt.child=ot;
const post=el('P',{},true), postText=text(post,'Войти');
const stats=el('SPAN'), st=text(stats,'30 раз · 1 ч 11 мин');
const body=el('BODY'), all=[button,t,input,inputText,opt,ot,post,postText,stats,st];
let observer;
const ctx={window:{dispatchEvent(){}},document:{body,documentElement:{},readyState:'complete',querySelectorAll:()=>[],createTreeWalker(){let i=0;return{nextNode:()=>all[i++]}}},navigator:{language:'ru'},localStorage:{getItem:()=>null,setItem(){}},NodeFilter:{SHOW_ELEMENT:1,SHOW_TEXT:4},MutationObserver:class{constructor(cb){observer=cb} observe(){} takeRecords(){}},CustomEvent:class{}};
vm.runInNewContext(fs.readFileSync('src/i18n.js','utf8'),ctx);
const i=ctx.window.ZmI18n;
assert.equal(t.nodeValue,'Войти');
i.setLang('en');assert.equal(t.nodeValue,'Sign in');assert.equal(button.attrs.title,'Save');assert.equal(input.attrs.placeholder,'How is your day going?');assert.equal(inputText.nodeValue,'Войти');assert.equal(opt.value,'Свой');assert.equal(ot.nodeValue,'Custom');assert.equal(postText.nodeValue,'Войти');assert.equal(st.nodeValue,'30 times · 1 h 11 min');
i.setLang('de');assert.equal(t.nodeValue,'Anmelden');assert.equal(button.attrs.title,'Speichern');
i.setLang('uk');assert.equal(t.nodeValue,'Увійти');
i.setLang('es');assert.equal(t.nodeValue,'Iniciar sesión');
i.setLang('ru');assert.equal(t.nodeValue,'Войти');assert.equal(button.attrs.title,'Сохранить');assert.equal(input.attrs.placeholder,'Как проходит день?');assert.equal(opt.value,'Свой');assert.equal(ot.nodeValue,'Свой');assert.equal(st.nodeValue,'30 раз · 1 ч 11 мин');
i.setLang('en');t.nodeValue='Выйти';observer([{type:'characterData',target:t}]);assert.equal(t.nodeValue,'Sign out');i.setLang('ru');assert.equal(t.nodeValue,'Выйти');
console.log('i18n round-trip, dynamic text, attributes, stable option values, user content: OK');

for(const lang of ["en","uk","de","es"]){ i.setLang(lang); for(const key of ["Настроить Мою волну", "Моя волна", "Подборка", "Артист", "Под настроение", "Под занятие", "Жанры", "Включить волну", "Сбросить", "Выбрать источник", "Источник", "Открыть очередь", "Очередь", "Очередь пуста", "Выкл.", "Вся очередь", "Скорость воспроизведения", "Добавить в плейлист", "Добавить в плейлист · на телефоне", "Добавлено на телефоне", "Перейти к альбому", "Перейти к артисту", "Альбом не указан", "У трека не указан альбом", "Нет текущего трека", "Нет треков по этим фильтрам", "Название нового плейлиста", "Создать и добавить", "Персональная подборка", "Аватар артиста", "Изменить аватар артиста", "Изменить аватар", "Выбери обложку альбома или загрузи свою картинку. Сохраняется на этом устройстве.", "Загрузить свою картинку", "Вернуть автоматическую аватарку", "Обработка изображения…", "Не удалось сохранить аватар. Возможно, хранилище заполнено.", "Не удалось открыть изображение", "Не удалось прочитать изображение", "Выбери изображение до 15 МБ", "Нет доступных обложек альбомов.", "Грустный", "Весёлый", "Спокойный", "Энергичный", "Романтичный", "Мрачный", "Мечтательный", "Ночь", "Вечеринка", "Хип-хоп", "РЭП", "Рэп", "Электроника", "Классика", "Инди", "Регги", "Кантри", "Чтение", "Дождь", "Игры", "Кофе", "Медитация", "Музыка", "Наушники", "Огонь", "Полёт", "Полет", "Снег", "Солнце", "Закат", "Меню трека", "Перемешать", "Перемешивание включено", "Перемешивание выключено", "Перемотка", "Громкость", "Текст песни", "Синхронизация"]){ assert.notEqual(i.t(key),key, lang+": "+key); } }
i.setLang("ru"); assert.equal(i.t("Аватар артиста"),"Аватар артиста");
