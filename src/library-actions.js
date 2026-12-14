(() => {const translations={
ru:['Удалить треки?','Удалить из библиотеки: {n}. Оригинальные аудиофайлы останутся на диске.','Удалить','Выбрать треки','Выбрать все','Снять выделение','Удалить выбранные','Удалить все треки','Выбрано: {n}','Удалить плейлист?','Треки останутся в библиотеке.','Ошибка','Удалить загрузки?','Удалить с телефона: {n}. Файлы на ПК останутся.'],
en:['Remove tracks?','Remove {n} tracks from the library. Original audio files stay on disk.','Remove','Select tracks','Select all','Clear selection','Remove selected','Remove all tracks','Selected: {n}','Delete playlist?','Tracks will stay in the library.','Error','Delete downloads?','Remove {n} downloads from this phone. PC files will remain.'],
uk:['Видалити треки?','Видалити з бібліотеки: {n}. Оригінальні аудіофайли залишаться на диску.','Видалити','Вибрати треки','Вибрати всі','Зняти виділення','Видалити вибрані','Видалити всі треки','Вибрано: {n}','Видалити плейлист?','Треки залишаться в бібліотеці.','Помилка','Видалити завантаження?','Видалити з телефона: {n}. Файли на ПК залишаться.'],
de:['Titel entfernen?','{n} Titel aus der Bibliothek entfernen. Originaldateien bleiben erhalten.','Entfernen','Titel auswählen','Alle auswählen','Auswahl aufheben','Auswahl entfernen','Alle Titel entfernen','Ausgewählt: {n}','Playlist löschen?','Titel bleiben in der Bibliothek.','Fehler','Downloads löschen?','{n} Downloads vom Handy löschen. Dateien am PC bleiben erhalten.'],
es:['¿Eliminar pistas?','Eliminar {n} pistas de la biblioteca. Los archivos originales se conservan.','Eliminar','Seleccionar pistas','Seleccionar todas','Quitar selección','Eliminar selección','Eliminar todas las pistas','Seleccionadas: {n}','¿Eliminar lista?','Las pistas seguirán en la biblioteca.','Error','¿Eliminar descargas?','Eliminar {n} descargas del teléfono. Los archivos del PC se conservan.']};
const allDownloads={ru:'Удалить все загрузки',en:'Remove all downloads',uk:'Видалити всі завантаження',de:'Alle Downloads löschen',es:'Eliminar todas las descargas'};
for(const lang of Object.keys(translations))translations[lang].push(allDownloads[lang]);
window.ZmLibText=(i,n)=> (translations[window.ZmI18n?.lang]||translations.ru)[i].replace('{n}',String(n??0));
window.ZmRemoveIds=(tracks,ids)=>tracks.filter(t=>!ids.has(t.id));

const icons = {
  upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  select:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  clear:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8"/>',
  edit:'<path d="M12 5H5v14h14v-7m-9 2 1-4 7-7 3 3-7 7z"/>',
  reset:'<path d="M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6"/>',
  playlist:'<path d="M4 6h13M4 11h10M4 16h7m7-5v8m-4-4h8"/>',
  remove:'<path d="M4 6h16M9 6V3h6v3m3 0-1 14H7L6 6m4 4v6m4-6v6"/>'
};
function icon(button, name, label) {
  button.classList.add('catalog-icon');
  button.setAttribute('aria-label', label);
  if (button.dataset.catalogIcon === name) return;
  button.dataset.catalogIcon = name;
  button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
}
function playIcon(event) {
  const button = event.target.closest('.catalog-icon');
  if (!button || button.disabled || button.classList.contains('menu-icon-playing')) return;
  if (event.type === 'pointerover' && (event.pointerType === 'touch' || button.contains(event.relatedTarget))) return;
  if (event.type === 'focusin' && !button.matches(':focus-visible')) return;
  button.classList.add('menu-icon-playing');
  const animations = button.querySelector('svg').getAnimations();
  Promise.allSettled(animations.map(animation => animation.finished))
    .then(() => button.classList.remove('menu-icon-playing'));
}
document.addEventListener('pointerover', playIcon);
document.addEventListener('focusin', playIcon);

let tip, tipOwner;
function hideIconTip() {
  if (tip) tip.hidden = true;
  tipOwner = null;
}
function showIconTip(event) {
  const button = event.target.closest('.catalog-icon');
  if (!button || button.disabled || event.pointerType === 'touch' ||
      (event.type === 'focusin' && !button.matches(':focus-visible'))) return;
  if (!tip) {
    tip = document.createElement('span');
    tip.className = 'catalog-tooltip';
    tip.setAttribute('aria-hidden', 'true');
    document.body.append(tip);
  }
  tipOwner = button;
  tip.textContent = button.getAttribute('aria-label');
  tip.hidden = false;
  const rect = button.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8,
    rect.left + (rect.width - tip.offsetWidth) / 2)) + 'px';
  tip.style.top = (rect.top >= tip.offsetHeight + 8
    ? rect.top - tip.offsetHeight - 6 : rect.bottom + 6) + 'px';
}
document.addEventListener('pointerover', showIconTip);
document.addEventListener('focusin', showIconTip);
for (const event of ['pointerout','focusout']) document.addEventListener(event, e => {
  if (tipOwner && tipOwner.contains(e.target) && !tipOwner.contains(e.relatedTarget)) hideIconTip();
});
document.addEventListener('scroll', hideIconTip, true);
document.addEventListener('click', hideIconTip, true);
window.addEventListener('resize', hideIconTip);

function catalogControls(render) {
  const mount = document.getElementById('libraryFilters');
  const order = document.getElementById('libraryOrder');
  const groups = window.ZmPlaybackRules.tagGroups;
  const translate = text => window.ZmI18n?.t(text) || text;
  const key = tag => String(tag).normalize('NFC').trim().toLowerCase();
  const known = new Set(Object.values(groups).flat().map(key));
  const fields = ['Жанр', 'Язык', 'Настроение', 'Занятие', 'Другие теги'].map(name => {
    const label = document.createElement('label');
    const select = document.createElement('select');
    select.className = 'select';
    select.setAttribute('aria-label', name);
    label.append(name, select);
    mount.append(label);
    select.addEventListener('change', render);
    return { select, tags:groups[name] };
  });
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'btn catalog-clear';
  clear.textContent = 'Сбросить фильтры';
  clear.onclick = () => { fields.forEach(({select}) => { select.value = ''; }); render(); };
  mount.append(clear);
  order.addEventListener('change', render);
  window.addEventListener('zm-lang', render);

  function filter(tracks) {
    const selected = fields.map(({select}) => select.value).filter(Boolean);
    return selected.length ? tracks.filter(track => {
      const tags = new Set((track.tags || []).map(key));
      return selected.every(tag => tags.has(tag));
    }) : tracks;
  }
  function update(tracks) {
    const available = new Map();
    for (const track of tracks) {
      for (const tag of track.tags || []) available.set(key(tag), tag);
    }
    const compare = new Intl.Collator(document.documentElement.lang || 'ru', {numeric:true,sensitivity:'base'}).compare;
    for (const {select, tags} of fields) {
      const value = select.value;
      const options = tags || [...available].filter(([id]) => !known.has(id)).map(([,tag]) => tag);
      const visible = options.filter(tag => available.has(key(tag)) || value === key(tag));
      if (value && !visible.some(tag => key(tag) === value)) visible.push(select.selectedOptions[0].dataset.catalogTag);
      visible.sort((a,b) => compare(translate(a),translate(b)));
      const desired = [['', 'Все'], ...visible.map(tag => [key(tag), tag])];
      if (Array.from(select.options).map(option => option.value).join('\u0000') !== desired.map(([id]) => id).join('\u0000') || !select.options.length) {
        select.replaceChildren(...desired.map(([id, tag]) => {
          const option = new Option(tag,id);
          option.dataset.catalogTag = tag;
          if (!tags && id) option.dataset.i18nIgnore = '';
          return option;
        }));
        select.value = value;
      }
      select.disabled = visible.length === 0;
    }
    clear.disabled = !fields.some(({select}) => select.value);
    const result = filter(tracks);
    const sort = order.value;
    // Both clients append imported tracks and preserve that order in saved libraries.
    if (sort === 'newest') return result.slice().reverse();
    if (sort === 'oldest' || !sort) return result;
    return result.slice().sort((a,b) => compare(a[sort] || '', b[sort] || '') || compare(a.title || '', b.title || ''));
  }
  return {update, filter, active:() => fields.some(({select}) => select.value)};
}
window.ZmLibraryUI = {icon, catalogControls};
})();
