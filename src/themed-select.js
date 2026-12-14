/* The original select remains the source of truth for application handlers. */
(() => {
  let active = null;
  const mobile = document.documentElement.dataset.zmPlatform === 'android';
  const tr = text => window.ZmI18n?.t?.(text) || text;
  const normalize = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  function titleFor(select) {
    const explicit = select.getAttribute('aria-label') || select.title;
    if (explicit) return tr(explicit);
    const caption = select.labels?.[0]?.cloneNode(true);
    caption?.querySelectorAll('select').forEach(el => el.remove());
    return caption?.textContent?.trim() || (select.id === 'eqPreset' ? tr('Эквалайзер') : ({ru:'Выбор',en:'Choose',uk:'Вибір',de:'Auswahl',es:'Elegir'}[window.ZmI18n?.lang] || 'Выбор'));
  }
  const selectAt = target => target instanceof HTMLSelectElement && !target.multiple && target.size <= 1 && !target.disabled && !target.hasAttribute('data-native') ? target : null;
  function open(select) {
    if (active || !select.isConnected || !select.options.length) return;
    if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'zm-choice-dialog';
    if (mobile) dialog.classList.add('zm-choice-bottom');
    const list = document.createElement('div'); list.className = 'zm-choice-list';
    list.setAttribute('role','listbox');
    const label = titleFor(select);
    list.setAttribute('aria-label', label); dialog.setAttribute('aria-label', label);
    const buttons = [];
    const searchable = select.dataset.choiceSearch;
    for (const [index, option] of Array.from(select.options).entries()) {
      if (option.hidden || option.parentElement?.hidden) continue;
      const button = document.createElement('button'); button.type = 'button'; button.className = 'zm-choice-option';
      button.setAttribute('role','option'); button.setAttribute('aria-selected', String(index === select.selectedIndex));
      button.disabled = option.disabled || (option.parentElement?.tagName === 'OPTGROUP' && option.parentElement.disabled);
      button.dataset.i18nIgnore = '';
      const text = document.createElement('span'); text.textContent = option.textContent;
      if (searchable) button.dataset.choiceText = option.value ? normalize(text.textContent) : "";
      const mark = document.createElement('span'); mark.className = 'zm-choice-mark'; mark.setAttribute('aria-hidden','true'); mark.textContent = index === select.selectedIndex ? '✓' : '';
      button.append(text, mark);
      button.addEventListener('click', () => {
        if (button.disabled || !select.isConnected) return;
        const changed = select.selectedIndex !== index;
        select.selectedIndex = index; dialog.close();
        if (changed) { select.dispatchEvent(new Event('input',{bubbles:true})); select.dispatchEvent(new Event('change',{bubbles:true})); }
      });
      list.append(button); if (!button.disabled) buttons.push(button);
    }
    if (!buttons.length) return;
    if (mobile) {
      const grip = document.createElement('div'); grip.className = 'zm-choice-grip'; grip.setAttribute('aria-hidden', 'true');
      const title = document.createElement('div'); title.className = 'zm-choice-title'; title.dataset.i18nIgnore = ''; title.textContent = label;
      dialog.append(grip, title);
    }
    let search, message;
    if (searchable) {
      search = document.createElement('input');
      search.type = 'search';
      search.className = 'input zm-choice-search';
      search.placeholder = tr(searchable);
      search.setAttribute('aria-label', search.placeholder);
      message = document.createElement('p');
      message.className = 'zm-choice-empty';
      message.setAttribute('role', 'status');
      dialog.append(search);
      search.addEventListener('input', () => {
        const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
        for (const button of buttons) {
          button.hidden = words.length > 0 && !words.every(word => button.dataset.choiceText.includes(word));
        }
        message.textContent = buttons.every(button => button.hidden) ? tr('Треки не найдены') : '';
        list.scrollTop = 0;
        position();
      });
    }
    dialog.append(list);
    if (message) dialog.append(message);
    document.body.append(dialog); active = dialog;
    dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { e.preventDefault(); dialog.close(); } } });
    dialog.addEventListener('keydown', e => {
      if (e.isComposing) return;
      const inSearch = e.target === search;
      const visible = searchable ? buttons.filter(button => !button.hidden) : buttons;
      if (inSearch && e.key === 'Enter') {
        e.preventDefault();
        visible.find(button => button.dataset.choiceText)?.click();
        return;
      }
      if (inSearch && !['ArrowDown','ArrowUp'].includes(e.key)) return;
      if (!['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const i = visible.indexOf(document.activeElement);
      if (search && i === 0 && e.key === 'ArrowUp') { search.focus(); return; }
      const next=e.key==='Home'?0:e.key==='End'?visible.length-1:e.key==='ArrowDown'?Math.min(visible.length-1,i+1):Math.max(0,i-1);
      visible[next]?.focus();
    });
    dialog.addEventListener('close', () => { dialog.remove(); if (active === dialog) active=null; if(select.isConnected && select.getClientRects().length) select.focus({preventScroll:true}); }, {once:true});
    // On desktop anchor the themed list to the triggering control. Keep the
    // top-layer dialog so menus cannot be clipped by a scrolling panel.
    const anchored=!mobile && matchMedia('(pointer: fine) and (min-width: 700px)').matches;
    if(anchored)dialog.classList.add('zm-choice-anchored');
    const position=()=>{
      if(!anchored)return;
      if(!select.isConnected||!select.getClientRects().length){dialog.close();return;}
      const r=select.getBoundingClientRect(), pad=10, gap=6;
      if(r.bottom<0||r.top>innerHeight){dialog.close();return;}
      const width=Math.max(1,Math.min(Math.max(r.width,240),innerWidth-2*pad));
      dialog.style.width=width+'px';
      dialog.style.left=Math.max(pad,Math.min(r.left,innerWidth-width-pad))+'px';
      const below=Math.max(0,innerHeight-r.bottom-gap-pad), above=Math.max(0,r.top-gap-pad);
      const up=below<180&&above>below;
      dialog.style.maxHeight=Math.max(64,Math.min(440,up?above:below))+'px';
      const extras = search ? search.offsetHeight + message.offsetHeight + 10 : 0;
      list.style.maxHeight=Math.max(36,Math.min(412,(up?above:below)-22-extras))+'px';
      const height=dialog.offsetHeight;
      dialog.style.top=Math.max(pad,Math.min(up?r.top-gap-height:r.bottom+gap,innerHeight-pad-height))+'px';
    };
    try { dialog.showModal(); position(); } catch { dialog.remove(); active=null; return; }
    if(anchored){window.addEventListener('resize',position);dialog.addEventListener('close',()=>window.removeEventListener('resize',position),{once:true});}
    ((!mobile && search) || buttons.find(b=>b.getAttribute('aria-selected')==='true') || buttons[0]).focus({preventScroll:true});
    const focused = document.activeElement;
    if (focused && list.contains(focused)) {
      const r = focused.getBoundingClientRect(), l = list.getBoundingClientRect();
      if (r.top < l.top) list.scrollTop -= l.top - r.top;
      else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom;
    }
  }
  window.addEventListener('zm-lang', () => active?.close());
  window.addEventListener('popstate', () => active?.close());
  // Capture before the OS/WebView opens its native picker. Keep native controls as a fallback.
  document.addEventListener('pointerdown', e => {
    const select=selectAt(e.target); if(!select || e.button!==0 || !window.HTMLDialogElement?.prototype.showModal) return;
    e.preventDefault(); if (!mobile) open(select);
  }, true);
  document.addEventListener('click', e => { const select=selectAt(e.target); if(!select || !window.HTMLDialogElement?.prototype.showModal) return; e.preventDefault(); open(select); }, true);
  document.addEventListener('keydown', e => {
    const select=selectAt(e.target); if(!select || !window.HTMLDialogElement?.prototype.showModal || !['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key)) return;
    e.preventDefault(); open(select);
  }, true);
})();
