/* One local, user-selected interface font. No uploads or embedded remote URLs. */
(function () {
  'use strict';
  const LIMIT = 12 * 1024 * 1024;
  function validFont(buffer) {
    if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 12 || buffer.byteLength > LIMIT) return false;
    return [0x00010000, 0x4f54544f, 0x774f4646, 0x774f4632, 0x74727565].includes(new DataView(buffer).getUint32(0));
  }
  if (typeof module !== 'undefined') module.exports = {validFont, LIMIT};
  if (typeof document === 'undefined') return;
  const strings = {
    ru:['Системный шрифт','Шрифт применён','Не удалось загрузить шрифт. Проверьте формат и размер (до 12 МБ).','Не удалось сохранить шрифт.','Загрузка…'],
    en:['System font','Font applied','Unable to load font. Check format and size (up to 12 MB).','Unable to save font.','Loading…'],
    uk:['Системний шрифт','Шрифт застосовано','Не вдалося завантажити шрифт. Перевірте формат і розмір (до 12 МБ).','Не вдалося зберегти шрифт.','Завантаження…'],
    de:['Systemschrift','Schrift angewendet','Schrift konnte nicht geladen werden. Format und Größe prüfen (bis 12 MB).','Schrift konnte nicht gespeichert werden.','Wird geladen…'],
    es:['Fuente del sistema','Fuente aplicada','No se pudo cargar la fuente. Comprueba el formato y el tamaño (hasta 12 MB).','No se pudo guardar la fuente.','Cargando…']
  };
  const msg = i => (strings[window.ZmI18n?.lang] || strings.ru)[i];
  let dbPromise, current = null, name = '', statusIndex = null, busy = false;
  function db() {
    if (!dbPromise) dbPromise = new Promise((resolve,reject) => {
      const req = indexedDB.open('zm-local-appearance',1);
      req.onupgradeneeded = () => req.result.createObjectStore('fonts');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('database blocked'));
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }
  async function operation(mode, action) {
    const database = await db();
    return new Promise((resolve,reject) => {
      const tx = database.transaction('fonts',mode), req = action(tx.objectStore('fonts'));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error || req.error);
    });
  }
  async function makeFace(record) {
    if (!record || !validFont(record.buffer)) throw new Error('invalid font');
    const face = new FontFace('ZmCustomInterface', record.buffer);
    await face.load();
    return face;
  }
  function apply(face, filename) {
    if (current) document.fonts.delete(current);
    current = face; name = filename || '';
    if (current) document.fonts.add(current);
    document.documentElement.classList.toggle('zm-custom-font', !!current);
    render();
  }
  const get = id => document.getElementById(id);
  function render() {
    const label=get('customFontName'), status=get('customFontStatus'), reset=get('customFontReset'), pick=get('customFontPick');
    if (!label) return;
    label.textContent = name || msg(0); status.textContent = statusIndex === null ? '' : msg(statusIndex);
    reset.disabled = busy || !current; pick.disabled = busy;
  }
  async function init() {
    const input=get('customFontFile'); if (!input) return;
    get('customFontPick').onclick = () => input.click();
    get('customFontReset').onclick = async () => {
      if (busy) return; busy=true; statusIndex=4; render();
      try { await operation('readwrite', s => s.delete('active')); apply(null,''); statusIndex=null; }
      catch (_) { statusIndex=3; } finally {busy=false;render();}
    };
    input.onchange = async () => {
      const file=input.files?.[0]; input.value=''; if (!file || busy) return;
      busy=true; statusIndex=4; render();
      try {
        if (file.size > LIMIT || file.size < 12) throw new Error('size');
        const record = {name:file.name.slice(0,200), buffer:await file.arrayBuffer()};
        const face=await makeFace(record);
        try { await operation('readwrite', s => s.put(record,'active')); }
        catch (_) { statusIndex=3; return; }
        apply(face,record.name); statusIndex=1;
      } catch (_) { statusIndex=2; } finally {busy=false;render();}
    };
    window.addEventListener('zm-lang',render);
    busy=true;render();
    try {const record=await operation('readonly', s => s.get('active')); if(record) apply(await makeFace(record),record.name);}
    catch (_) {statusIndex=3;} finally {busy=false;render();}
  }
  // Explicit device-to-device appearance transfer; never export credentials.
  window.ZmCustomFontSync = {
    async exportRecord() {
      const record = await operation('readonly', s => s.get('active'));
      if(!record || !validFont(record.buffer)) return null;
      const bytes = new Uint8Array(record.buffer); let binary = '';
      for(let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
      return {name:String(record.name||'').slice(0,200),data:btoa(binary)};
    },
    async importRecord(record) {
      if(busy || !record || typeof record.data!=='string' || record.data.length>Math.ceil(LIMIT/3)*4) throw Error('Invalid font');
      busy=true;render();
      try {
        const bytes=Uint8Array.from(atob(record.data),c=>c.charCodeAt(0));
        const item={name:String(record.name||'').slice(0,200),buffer:bytes.buffer};
        const face=await makeFace(item); await operation('readwrite', s=>s.put(item,'active')); apply(face,item.name);statusIndex=1;
      } finally {busy=false;render();}
    }
  };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
})();
