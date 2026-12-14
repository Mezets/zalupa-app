/* Themed confirmation dialogs for the Android WebView. No native JS confirm(). */
(function () {
  'use strict';
  const messages = {
    ru: ['Синхронизация музыки','Скачать {count} треков (≈ {size} ГБ)? Их можно будет слушать без ПК и интернета.','Скачать','Подключение к компьютеру','Будут применены текущие настройки автосинхронизации.','Подключить','Удалить трек?','«{name}» будет удалён с телефона. На ПК трек останется.','Удалить','Удалить загрузки?','Все скачанные треки будут удалены с телефона. На ПК они останутся.','Удалить мод?','Удалить мод «{name}»?','Установить мод?','Мод «{name}» выполняет код с доступом ко всему приложению. Устанавливай только моды, которым доверяешь.','Установить','Отмена'],
    en: ['Music sync','Download {count} tracks (≈ {size} GB)? You can listen without a PC or internet.','Download','Connect to computer','Your current auto-sync settings will apply.','Connect','Delete track?','“{name}” will be removed from this phone. It will remain on the PC.','Delete','Delete downloads?','All downloaded tracks will be removed from this phone. They will remain on the PC.','Remove mod?','Remove the mod “{name}”?','Install mod?','The mod “{name}” runs code with access to the entire app. Only install mods you trust.','Install','Cancel'],
    uk: ['Синхронізація музики','Завантажити {count} треків (≈ {size} ГБ)? Їх можна буде слухати без ПК та інтернету.','Завантажити','Підключення до комп’ютера','Буде застосовано поточні налаштування автосинхронізації.','Підключити','Видалити трек?','«{name}» буде видалено з телефона. На ПК трек залишиться.','Видалити','Видалити завантаження?','Усі завантажені треки буде видалено з телефона. На ПК вони залишаться.','Видалити мод?','Видалити мод «{name}»?','Встановити мод?','Мод «{name}» виконує код із доступом до всього застосунку. Встановлюй лише моди, яким довіряєш.','Встановити','Скасувати'],
    de: ['Musiksynchronisierung','{count} Titel herunterladen (≈ {size} GB)? Du kannst sie ohne PC und Internet hören.','Herunterladen','Mit Computer verbinden','Die aktuellen Einstellungen zur automatischen Synchronisierung werden angewendet.','Verbinden','Titel löschen?','„{name}“ wird vom Telefon entfernt. Auf dem PC bleibt der Titel erhalten.','Löschen','Downloads löschen?','Alle heruntergeladenen Titel werden vom Telefon entfernt. Auf dem PC bleiben sie erhalten.','Mod entfernen?','Mod „{name}“ entfernen?','Mod installieren?','Der Mod „{name}“ führt Code mit Zugriff auf die gesamte App aus. Installiere nur Mods, denen du vertraust.','Installieren','Abbrechen'],
    es: ['Sincronización de música','¿Descargar {count} pistas (≈ {size} GB)? Podrás escucharlas sin PC ni internet.','Descargar','Conectar al ordenador','Se aplicarán los ajustes actuales de sincronización automática.','Conectar','¿Eliminar pista?','«{name}» se eliminará del teléfono. Permanecerá en el PC.','Eliminar','¿Eliminar descargas?','Todas las pistas descargadas se eliminarán del teléfono. Permanecerán en el PC.','¿Eliminar mod?','¿Eliminar el mod «{name}»?','¿Instalar mod?','El mod «{name}» ejecuta código con acceso a toda la aplicación. Instala solo mods de confianza.','Instalar','Cancelar']
  };
  const kinds = { download: [0,1,2], connect: [3,4,5], track: [6,7,8,true], wipe: [9,10,8,true], removeMod: [11,12,8,true], installMod: [13,14,15] };
  let queue = Promise.resolve();
  function show(kind, data = {}) {
    const spec = kinds[kind];
    if (!spec && kind !== 'message') return Promise.resolve(false);
    const m = messages[window.ZmI18n?.lang] || messages.ru;
    const fill = s => s.replace(/\{(count|size|name)\}/g, (_, key) => String(data[key] ?? ''));
    const dialog = document.createElement('dialog');
    dialog.className = 'zm-confirm-dialog';
    dialog.setAttribute('data-i18n-ignore','');
    dialog.setAttribute('aria-labelledby','zm-confirm-title');
    dialog.setAttribute('aria-describedby','zm-confirm-body');
    const title = document.createElement('h2'); title.id = 'zm-confirm-title'; title.textContent = kind === 'message' ? String(data.title || '') : m[spec[0]];
    const body = document.createElement('p'); body.id = 'zm-confirm-body'; body.textContent = kind === 'message' ? String(data.text || '') : fill(m[spec[1]]);
    const actions = document.createElement('div'); actions.className = 'zm-confirm-actions';
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'zm-confirm-cancel'; cancel.textContent = m[16]; cancel.autofocus = true;
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'zm-confirm-ok' + ((kind === 'message' ? data.danger : spec[3]) ? ' danger' : ''); ok.textContent = kind === 'message' ? String(data.ok || 'OK') : m[spec[2]];
    dialog.append(title);
    if (kind === 'connect' && data.address) { const address = document.createElement('div'); address.className = 'zm-confirm-address'; address.textContent = String(data.address); dialog.append(address); }
    if (!data.notice) actions.append(cancel); actions.append(ok); dialog.append(body,actions);
    return new Promise(resolve => {
      let answer = false, settled = false;
      const finish = () => { if (settled) return; settled = true; dialog.remove(); resolve(answer); };
      cancel.onclick = () => dialog.close();
      ok.onclick = () => { answer = true; dialog.close(); };
      dialog.addEventListener('click', e => { if (e.target === dialog) { const b=dialog.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) dialog.close(); } });
      dialog.addEventListener('cancel', e => { e.preventDefault(); dialog.close(); });
      dialog.addEventListener('close', finish, {once:true});
      document.body.append(dialog);
      try { dialog.showModal(); (data.notice ? ok : cancel).focus({preventScroll:true}); } catch (_) { finish(); }
    });
  }
  window.ZmDialogs = { ask(kind,data) { const result = queue.then(() => show(kind,data)); queue = result.catch(() => false); return result; } };
})();
