
(() => {
  const root = document.getElementById("socialFeed");
  const make = (tag, text) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  };
  // Same accessible switch row used by the desktop and Android settings.
  const switchRow = (input, titleText) => {
    const label = make("label"); label.className = "zm-toggle-row";
    const title = make("span", titleText); title.className = "zm-toggle-text";
    const control = make("span"); control.className = "zm-toggle-control";
    input.setAttribute("role", "switch");
    const track = make("span"); track.className = "zm-toggle-track"; track.setAttribute("aria-hidden", "true");
    control.append(input, track); label.append(title, control);
    return label;
  };
  const sessionKey = "zm_checkin_session_v1";
  let session;
  // Never reuse plaintext credentials from earlier releases.
  try { localStorage.removeItem(sessionKey); } catch {}
  const sessionBlockedKey = "zm_session_logged_out_v2";
  let secureQueue = Promise.resolve();
  const secureRead = async () => {
    if (window.__TAURI__?.core) return window.__TAURI__.core.invoke("secure_session_read");
    if (window.ZmPlayerPlugin) return (await window.ZmPlayerPlugin.secureSessionRead()).value;
    return null;
  };
  function secureWrite(value) {
    if (value === null) { try { localStorage.setItem(sessionBlockedKey,"1"); } catch {} }
    secureQueue = secureQueue.catch(()=>{}).then(async()=>{
      if (window.__TAURI__?.core) await window.__TAURI__.core.invoke("secure_session_write",{value});
      else if (window.ZmPlayerPlugin) await window.ZmPlayerPlugin.secureSessionWrite({value:value ?? ""});
      if (value !== null) { try { localStorage.removeItem(sessionBlockedKey); } catch {} }
    }).catch(()=>{ /* No plaintext fallback. */ });
    return secureQueue;
  }
  let following = false, ownProfile = false, viewedProfile = null;
  let draftTrackId = "";
  const profileHistory = [];
  let currentProfile = null;
  const privacy = make("div");
  privacy.id = "socialPrivacy";
  const statsMount = document.getElementById("statsPrivacyMount");
  const termsURL = () => "https://zalupamusic-admin.zalupamusic.workers.dev/terms?lang=" + encodeURIComponent(window.ZmI18n?.lang || "ru");
  function termsLink(text = "условиями использования и политикой конфиденциальности") {
    const link = make("a", text);
    link.className = "account-terms-link";
    link.href = termsURL(); link.target = "_blank"; link.rel = "noopener noreferrer";
    link.addEventListener("click", event => {
      link.href = termsURL();
      if (window.__TAURI__?.core || window.ZmPlayerPlugin?.openTerms) {
        event.preventDefault();
        const task = window.__TAURI__?.core ? window.__TAURI__.core.invoke("open_url", {url:link.href}) : window.ZmPlayerPlugin.openTerms({url:link.href});
        Promise.resolve(task).catch(() => {
          if (statsMount?.contains(link)) { statsMessage = "Не удалось открыть условия. " + link.href; updatePrivacy(); }
          else status.textContent = "Не удалось открыть условия. " + link.href;
        });
      }
    });
    return link;
  }
  window.addEventListener("zm-lang", () => document.querySelectorAll(".account-terms-link").forEach(link => { link.href = termsURL(); }));
  const prefKey = login => "zm_listening_consent_v1:" + login;
  const pref = login => { try { return localStorage.getItem(prefKey(login)) || "off"; } catch { return "off"; } };
  const setPref = (login, value) => localStorage.setItem(prefKey(login), value);
  let statsQueue = Promise.resolve(), statsBusy = false, statsMessage = "";
  let lastSnapshot = "";
  let lastSnapshotLogin = "";
  function updateProfile(value) {
    currentProfile = value;
    window.ZmSocialIdentity = value;
    refreshAccountLocks();
    window.dispatchEvent(new Event("zm-social-profile"));
  }
  function openAccount(){
    if(window.__TAURI__?.core&&typeof showView==='function')showView('checkins');
    else if(typeof window.ZmTogether?.openAccount==='function')window.ZmTogether.openAccount();
    window.ZmSocialProfile?.();
  }
  function refreshAccountLocks(){
    const locked=!session?.token;
    document.documentElement.toggleAttribute('data-zm-account-locked',locked);
    const menu=document.querySelector('#trackActions [data-action="together"]');
    if(menu){menu.classList.toggle('zm-account-locked',locked);menu.querySelector('.zm-feature-lock')?.toggleAttribute('hidden',!locked);}
    const input=document.getElementById('discordCovers');
    if(input){input.disabled=locked;const row=input.closest('label');row?.classList.toggle('zm-account-locked',locked);row?.querySelector('.zm-feature-lock')?.toggleAttribute('hidden',!locked);}
  }
  function updatePrivacy() {
    if (!privacy) return;
    privacy.replaceChildren();
    if (!session) {
      const disabled=make('input');disabled.type='checkbox';disabled.disabled=true;
      const row=switchRow(disabled,'Разрешить передачу сводки администраторам');row.classList.add('zm-account-locked');
      const lock=make('span','🔒');lock.className='zm-feature-lock';lock.dataset.i18nIgnore='';lock.setAttribute('aria-hidden','true');row.append(lock);
      privacy.append(row,button('Войти в аккаунт',async()=>openAccount()),make('p','Войдите в аккаунт чек-инов, чтобы управлять передачей данных.'));return;
    }
    if (window.ZmGetListeningStats || statsMount) {
      const description = make("p", "Администраторам: время, прослушивания, размер библиотеки, топ артистов и треков.");
      description.className = "muted";
      privacy.append(description);
    }
    const login = session.login, value = pref(login);
    if (window.ZmGetListeningStats) {
      const check = make("input"); check.type = "checkbox"; check.checked = value === "on"; check.disabled = statsBusy || value === "clear";
      const label = switchRow(check, "Разрешить передачу сводки администраторам");
      check.onchange = () => {
        if (session?.login !== login) return;
        if (check.checked) {
          setPref(login, "on"); lastSnapshot = ""; statsMessage = ""; updatePrivacy(); void queueStats();
        } else { void withdrawStats(); }
      };
      privacy.append(label);
    }
    // Keep related actions on one responsive row, rather than two floating
    // buttons separated by inherited margins. Preserve the existing handlers.
    const actions = make("div"); actions.className = "zm-stats-actions";
    if (window.ZmGetListeningStats) {
      actions.append(button("Синхронизировать сейчас", async () => { if (pref(login) !== "on") { statsMessage = "Сначала включите передачу."; updatePrivacy(); return; } await queueStats(true); }));
    }
    const clear = button("Отключить и удалить серверную статистику", async () => { await withdrawStats(); });
    clear.disabled = statsBusy;
    actions.append(clear);
    privacy.append(actions);
    const info = make("p", statsMessage || (value === "clear" ? "Удаление ожидает связи с сервером." : value === "on" ? "Передача разрешена на этом устройстве." : "Передача на этом устройстве выключена."));
    info.setAttribute("role", "status"); info.className = "muted";
    if (statsMessage || window.ZmGetListeningStats || value === "clear") privacy.append(info);
    if (!window.ZmGetListeningStats) privacy.append(make("p", "Перед удалением отключите передачу на других устройствах, иначе они смогут отправить сводку снова."));
  }
  function queueStats(force = false) {
    const active = session;
    if (!active?.token) return Promise.resolve();
    const login = active.login;
    statsQueue = statsQueue.catch(() => {}).then(async () => {
      if (session?.token !== active.token) return;
      const value = pref(login);
      if (value !== "clear" && (value !== "on" || !window.ZmGetListeningStats)) return;
      statsBusy = true; updatePrivacy();
      try {
        if (value === "clear") {
          const reply = await request({scope:"social", action:"listening_stats_clear", token:active.token});
          if (!reply.ok) throw Error(reply.error || "Не удалось удалить статистику.");
          setPref(login, "off"); lastSnapshot = "";
          statsMessage = "Серверная сводка удалена. Локальная статистика сохранена.";
        } else {
          const snapshot = window.ZmGetListeningStats();
          if (!snapshot.library_tracks && !snapshot.plays && !snapshot.seconds) { statsMessage = "Локальная библиотека пуста. Сводка не отправлена."; return; }
          const json = JSON.stringify(snapshot);
          if (!force && lastSnapshotLogin === login && lastSnapshot === json) return;
          const reply = await request({scope:"social", action:"listening_stats_sync", token:active.token, consent:true, stats:snapshot});
          if (!reply.ok) throw Error(reply.error || "Не удалось передать статистику.");
          lastSnapshot = json; lastSnapshotLogin = login;
          statsMessage = "Синхронизировано: " + new Date(reply.updated || Date.now()).toLocaleString();
        }
      } catch (error) {
        statsMessage = (value === "clear" ? "Удаление не подтверждено, повторим при подключении. " : "Синхронизация не выполнена. ") + (error.message || String(error));
      } finally { statsBusy = false; if (session?.login === login) updatePrivacy(); }
    });
    return statsQueue;
  }
  function withdrawStats() {
    if (!session) return Promise.resolve();
    setPref(session.login, "clear"); statsMessage = ""; updatePrivacy();
    return queueStats();
  }
  function clearSession() {
    session = null;
    draftTrackId = "";
    window.ZmTogether?.leave("Сеанс завершён.");
    void secureWrite(null);
    ownProfile = false; following = false; viewedProfile = null; profileHistory.length = 0;
    lastSnapshot = ""; lastSnapshotLogin = ""; statsMessage = "";
    photoObserver?.disconnect();
    for (const url of photoCache.values()) URL.revokeObjectURL(url);
    photoCache.clear();
    updateProfile(null);
    status.textContent = "";
    account();
  }
  async function logout() {
    const token = session?.token;
    clearSession();
    if (!token) return;
    try {
      const reply = await request({scope:"social", action:"logout", token});
      if (!reply.ok && !/войдите в аккаунт/i.test(reply.error || "")) throw Error(reply.error);
    } catch {
      if (!session) status.textContent = "Вы вышли на этом устройстве. Сервер не подтвердил завершение сеанса.";
    }
  }
  function saveSession() {
    void secureWrite(JSON.stringify({login:session.login, token:session.token, nickname:session.nickname || session.login}));
  }
  const validAvatar = value => typeof value === "string" && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
  const displayName = (login, nickname) => nickname && nickname !== login ? nickname + " · @" + login : "@" + login;

  async function api(action, data = {}) {
    const payload = {scope:"social", action, token:session?.token, ...data};
    if (["account_password","account_delete","account_delete_request","account_delete_cancel"].includes(action)) {
      const grant = await request({scope:"social",action:"account_nonce",token:payload.token,forAction:action});
      if (!grant.ok || !grant.nonce) throw Error(grant.error || "Не удалось подтвердить операцию.");
      if (session?.token !== payload.token) throw Error("Сеанс завершён.");
      payload.nonce = grant.nonce;
    }
    const reply = await request(payload);
    if (payload.token && session?.token !== payload.token) throw Error("Сеанс завершён.");
    if (!reply.ok && session && /войдите в аккаунт/i.test(reply.error || "")) clearSession();
    if (!reply.ok) throw Error(reply.error || "Запрос не выполнен.");
    return reply;
  }
  // Сообщение показывается только при сетевой/серверной ошибке, не при неверном пароле.
  const CONNECTION_DESCRIPTION = "Возможно, возникли проблемы с вашим интернет-соединением или временные неполадки на нашей стороне. Проверьте подключение и попробуйте ещё раз позже.";
  function isServerUnavailable(error) {
    const message = String(error?.message || error || "");
    return /общая лента недоступна|не удалось создать сетевое соединение|реестр вернул неожиданный ответ|проверьте развёртывание общей ленты|некорректный https-адрес ленты|нет связи с сервером|не удалось связаться с сервером|failed to fetch|fetch failed|network(?: error| request failed)?|internet (?:connection|disconnected)|offline|timed? ?out|timeout|econn|enotfound|dns|connection (?:refused|reset|failed)|ошибка сети|нет соединения|не удалось подключиться|сервер (?:не отвечает|временно недоступен)|(?:http |status )?50[0-9]\b|invalid json|unexpected token|json parse/i.test(message);
  }
  const status = make("div");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  function showSocialError(error) {
    status.classList.toggle("checkin-server-error", isServerUnavailable(error));
    if (!status.classList.contains("checkin-server-error")) {
      status.textContent = error?.message || String(error);
      return;
    }
    const title = make("strong", "Нет связи с сервером");
    const explanation = make("p", CONNECTION_DESCRIPTION);
    status.replaceChildren(title, explanation);
    // Повторять можно только чтение ленты, не публикацию и не изменение аккаунта.
    if (session?.token && root.querySelector(".checkin-account")) {
      const retry = make("button", "Повторить попытку");
      retry.className = "btn";
      retry.type = "button";
      retry.onclick = () => run(retry, renderFeed);
      status.append(retry);
    }
  }
  function run(button, fn) {
    const token = session?.token;
    button.disabled = true;
    status.classList.remove("checkin-server-error");
    status.textContent = "";
    Promise.resolve().then(fn).catch(error => {
      if (!token || session?.token === token) showSocialError(error);
    }).finally(() => { button.disabled = false; });
  }
  function button(text, fn) {
    const node = make("button", text);
    node.className = "btn";
    node.type = "button";
    node.onclick = () => run(node, fn);
    return node;
  }

  function formatTime(time) {
    const date = new Date(time.dateTime);
    if (!Number.isFinite(date.getTime())) return;
    const lang = window.ZmI18n?.lang || "ru";
    if (lang === "ru") {
      const parts = Object.fromEntries(new Intl.DateTimeFormat("ru", {day:"numeric",month:"short",year:"numeric"}).formatToParts(date).map(p=>[p.type,p.value]));
      time.textContent = `${parts.day} ${parts.month} ${parts.year} в ${date.getHours()}:${String(date.getMinutes()).padStart(2,"0")}`;
    } else {
      time.textContent = new Intl.DateTimeFormat(lang, {day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit",hourCycle:"h23"}).format(date);
    }
  }
  window.addEventListener("zm-lang", () => root?.querySelectorAll("time[datetime]").forEach(formatTime));
  function postTime(value) {
    const time = make("time");
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) return time;
    time.dateTime = date.toISOString();
    time.dataset.i18nIgnore = "";
    formatTime(time);
    return time;
  }

  let photoObserver;
  // Кэш фото между перерисовками ленты (blob-URL вместо base64 в DOM) и очередь: не больше 3 запросов сразу.
  const photoCache = new Map(), photoQueue = [];
  let photoActive = 0;
  function rememberPhoto(id, url) {
    photoCache.set(id, url);
    while (photoCache.size > 100) {
      const [oldId, oldUrl] = photoCache.entries().next().value;
      photoCache.delete(oldId);
      if (!root.querySelector('img[src="' + oldUrl + '"]')) URL.revokeObjectURL(oldUrl);
    }
  }
  function pumpPhotos() {
    while (photoActive < 3 && photoQueue.length) {
      const job = photoQueue.shift();
      if (!job.live()) { job.reject(Error("stale")); continue; }
      photoActive++;
      api("photo", {post:job.id}).then(({photo}) => {
        if (!photo) throw Error();
        const bin = atob(photo), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(new Blob([bytes], {type:"image/jpeg"}));
        rememberPhoto(job.id, url);
        job.resolve(url);
      }).catch(job.reject).finally(() => { photoActive--; pumpPhotos(); });
    }
  }
  function fetchPhoto(id, live) {
    return new Promise((resolve, reject) => { photoQueue.push({id, live, resolve, reject}); pumpPhotos(); });
  }
  function showPhoto(card, post) {
    const img = make("img");
    img.alt = "Фото чек-ина";
    img.decoding = "async";
    img.loading = "lazy";
    if (photoCache.has(post.id)) {
      img.src = photoCache.get(post.id);
      card.append(img);
      return;
    }
    const placeholder = make("p", "Загружаем фото…");
    placeholder.className = "checkin-photo-loading muted";
    card.append(placeholder);
    photoObserver.observe(placeholder);
    placeholder.loadPhoto = () => {
      placeholder.textContent = "Загружаем фото…";
      fetchPhoto(post.id, () => placeholder.isConnected).then(url => {
        img.src = url;
        if (placeholder.isConnected) placeholder.replaceWith(img);
      }).catch(error => {
        if (error?.message === "stale" || !placeholder.isConnected) return;
        placeholder.textContent = "Не удалось загрузить фото. Нажмите, чтобы повторить.";
        placeholder.style.cursor = "pointer";
        placeholder.onclick = () => { placeholder.onclick = null; placeholder.style.cursor = ""; placeholder.loadPhoto(); };
      });
    };
  }

  function likeButton(post) {
    let liked = Boolean(post.liked);
    const visible = post.likes != null;
    let count = Number(post.likes) || 0;
    const total = make("span");
    const node = button("", async () => {
      await api("like", {post:post.id, enabled:!liked});
      liked = !liked;
      count = Math.max(0, count + (liked ? 1 : -1));
      update();
    });
    node.classList.add("checkin-like");
    node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"/></svg>';
    node.append(total);
    function update() {
      node.setAttribute("aria-pressed", String(liked));
      node.setAttribute("aria-label", visible ? "Лайк. Всего: " + count : "Лайк");
      total.textContent = visible ? String(count) : "";
    }
    update();
    return node;
  }

  function field(type, placeholder, maxLength) {
    const input = make("input");
    input.className = "input";
    input.type = type;
    input.placeholder = placeholder;
    if (type === "file") input.classList.add("checkin-file");
    input.setAttribute("aria-label", placeholder);
    if (maxLength) input.maxLength = maxLength;
    return input;
  }
  async function proof(login, password) {
    const {salt} = await api("salt", {login});
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:encoder.encode(salt), iterations:600000}, key, 256);
    return Array.from(new Uint8Array(bits), n => n.toString(16).padStart(2, "0")).join("");
  }
  async function jpeg(file, maxSide = 1600, limit = 666664) {
    if (!file) return "";
    if (file.size > 15 * 1024 * 1024) throw Error("Выберите фото размером до 15 МБ.");
    const image = await createImageBitmap(file);
    try {
      const canvas = make("canvas");
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      // сервер принимает не больше ~500 КБ: снижаем качество, потом размер, пока не влезет
      let quality = .74, out = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      for (let step = 0; out.length > limit && step < 8; step++) {
        if (quality > .45) quality -= .1;
        else {
          canvas.width = Math.max(1, Math.round(canvas.width * .8));
          canvas.height = Math.max(1, Math.round(canvas.height * .8));
          context.fillStyle = "#fff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
        }
        out = canvas.toDataURL("image/jpeg", quality).split(",")[1];
      }
      if (out.length > limit) throw Error("Не удалось сжать фото до допустимого размера.");
      return out;
    } finally {
      image.close();
    }
  }
  // Private photo editor: no publication until the user explicitly presses Publish.
  async function checkinPoster(file, track, caption, preset, font){
    if(!file||file.size>15*1024*1024)throw Error("Выберите фото до 15 МБ.");
    await document.fonts?.ready;
    const bitmap=await createImageBitmap(file);
    try{
      const canvas=make("canvas"), W=1080,H=1350;canvas.width=W;canvas.height=H;
      const ctx=canvas.getContext("2d"),scale=Math.max(W/bitmap.width,H/bitmap.height);
      ctx.drawImage(bitmap,(W-bitmap.width*scale)/2,(H-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale);
      const pad=64;
      if(preset==="film"){ctx.fillStyle="#141414";ctx.fillRect(0,0,W,110);ctx.fillRect(0,H-305,W,305);ctx.strokeStyle="#eee";ctx.lineWidth=2;ctx.strokeRect(24,24,W-48,H-48);}
      else if(preset==="glass"){const grad=ctx.createLinearGradient(0,H*.50,W,H);grad.addColorStop(0,"#26223888");grad.addColorStop(1,"#17101be8");ctx.fillStyle=grad;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(32,H-330,W-64,298,38);else ctx.rect(32,H-330,W-64,298);ctx.fill();ctx.strokeStyle="#ffffff65";ctx.lineWidth=2;ctx.stroke();}
      else{const grad=ctx.createLinearGradient(0,H*.45,0,H);grad.addColorStop(0,"#0000");grad.addColorStop(1,"#000e");ctx.fillStyle=grad;ctx.fillRect(0,H*.45,W,H*.55);}
      ctx.fillStyle="#fff";ctx.textBaseline="alphabetic";
      function line(value,y,size,weight=700){let text=String(value||""),n=size;do{ctx.font=weight+" "+n+"px "+font;if(ctx.measureText(text).width<=W-pad*2)break;n-=2;}while(n>=20);while(text.length>1&&ctx.measureText(text).width>W-pad*2)text=text.slice(0,-2)+"…";ctx.fillText(text,pad,y);}
      line(caption,H-230,45);line(track?.title||"",H-145,66);line(track?.artist||"",H-87,34,500);
      ctx.globalAlpha=.85;line("ZalupaMusic · "+new Date().toLocaleDateString(),70,28);ctx.globalAlpha=1;
      return await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error("Не удалось создать фото")),"image/jpeg",.92));
    }finally{bitmap.close();}
  }
  async function savePoster(blob){if(window.ZmSaveCheckin)return window.ZmSaveCheckin(blob);const url=URL.createObjectURL(blob);const a=make("a");a.href=url;a.download="ZalupaMusic-checkin.jpg";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  window.ZmSocialImage = jpeg;
  function account() {
    const login = field("text", "Логин", 24);
    const password = field("password", "Пароль", 128);
    login.autocomplete = "username";
    password.autocomplete = "current-password";
    const accept = make("input"); accept.type = "checkbox"; accept.required = true; accept.id = "socialTermsAccept";
    accept.setAttribute("aria-labelledby", "socialTermsLabel socialTermsLink");
    const acceptRow = make("div"); acceptRow.className = "account-accept";
    const acceptLabel = make("label", "Я согласен с"); acceptLabel.htmlFor = accept.id; acceptLabel.id = "socialTermsLabel";
    const link = termsLink(); link.id = "socialTermsLink";
    const text = make("span"); text.append(acceptLabel, document.createTextNode(" "), link);
    acceptRow.append(accept, text);
    const sign = action => async () => {
      if (!accept.checked) { accept.focus(); throw Error("Для входа или регистрации примите условия использования."); }
      if (password.value.length < 12) throw Error("Пароль должен содержать от 12 символов.");
      const name = login.value.trim().toLowerCase();
      const secret = await proof(name, password.value);
      const data = {login:name, proof:secret};
      session = await api(action, data);
      saveSession(); updateProfile({login:session.login, nickname:session.nickname || session.login, avatar:""}); statsMessage = ""; lastSnapshot = ""; updatePrivacy(); void queueStats();
      password.value = "";
      await renderFeed();
    };
    root.replaceChildren(make("h2","Общая лента"), login, password, acceptRow,
      button("Войти", sign("login")), button("Создать аккаунт", sign("register")), status);
    if(!statsMount){const card=make("div");card.className="account-privacy glass card";card.append(privacy);root.append(card);}
    updatePrivacy();
  }
  function accountSettings() {
    const settings = make("div"); settings.className = "account-manager";
    
    const current = field("password", "Текущий пароль", 128), next = field("password", "Новый пароль", 128), repeat = field("password", "Повторите пароль", 128);
    current.autocomplete = "current-password"; next.autocomplete = repeat.autocomplete = "new-password";
    const passBlock = make("details"); passBlock.className = "account-panel account-password"; passBlock.append(make("summary", "Изменить пароль"), current, next, repeat,
      make("p", "После смены пароля потребуется войти заново на всех устройствах."), button("Сменить пароль", async () => {
        if (!current.value || next.value.length < 12) throw Error("Пароль должен содержать от 12 символов.");
        if (next.value !== repeat.value) throw Error("Пароли не совпадают.");
        const active = session; const currentProof = await proof(active.login,current.value), newProof = await proof(active.login,next.value);
        if (session?.token !== active.token) throw Error("Сеанс завершён.");
        await api("account_password", {currentProof,proof:newProof});
        current.value = next.value = repeat.value = ""; clearSession(); status.textContent = "Пароль изменён. Войдите заново.";
      }));
    const deleteBlock = make("details"); deleteBlock.className = "account-panel account-danger"; const summary = make("summary", "Удалить аккаунт"); summary.style.color = "#ff777d";
    const login = field("text", "Введите свой логин", 24), password = field("password", "Текущий пароль", 128), year = field("text", "Год регистрации (ГГГГ)", 4);
    login.autocomplete = "username"; password.autocomplete = "current-password"; year.inputMode = "numeric";
    const confirmLabel = make("label"), confirmCheck = make("input"); confirmCheck.type = "checkbox";
    confirmLabel.append(confirmCheck,document.createTextNode(" Подтверждаю удаление аккаунта через 7 дней"));
    const deleteButton = button("Запланировать удаление", async () => {
      const active = session;
      if (login.value.trim().toLowerCase() !== active.login || !password.value || !confirmCheck.checked) throw Error("Подтвердите логин, пароль и удаление аккаунта.");
      if (!/^[0-9]{4}$/.test(year.value.trim())) throw Error("Введите правильный год регистрации.");
      const currentProof = await proof(active.login,password.value);
      if (session?.token !== active.token) throw Error("Сеанс завершён.");
      const result = await api("account_delete", {confirmLogin:active.login,currentProof,registrationYear:year.value.trim(),confirmDelete:true});
      password.value = ""; confirmCheck.checked = false;
      showDeletion(result); status.textContent = "Удаление запланировано через 7 дней.";
    });
    deleteButton.classList.add("danger");
    const requestInfo = make("p", "Если год неизвестен, отправьте запрос администратору. Аккаунт не удаляется автоматически.");
    const requestHelp = make("details"); requestHelp.className = "account-review"; requestHelp.append(make("summary", "Не знаю год регистрации"), requestInfo);
    const requestButton = button("Отправить запрос на удаление", async () => {
      const active = session;
      if (login.value.trim().toLowerCase() !== active.login || !password.value || !confirmCheck.checked) throw Error("Подтвердите логин, пароль и удаление аккаунта.");
      const currentProof = await proof(active.login,password.value);
      if (session?.token !== active.token) throw Error("Сеанс завершён.");
      const result = await api("account_delete_request", {confirmLogin:active.login,currentProof,confirmDelete:true});
      showDeletion(result);
      password.value = ""; confirmCheck.checked = false;
      status.textContent = "Запрос отправлен администратору. Аккаунт пока активен.";
    });
    requestHelp.append(requestButton);
    const deleteFields = make("div"); deleteFields.append(login,password,year,confirmLabel,deleteButton,requestHelp);
    deleteFields.className = "account-fields";
    deleteBlock.append(summary,make("p", "Через 7 дней профиль, публикации, реакции, подписки и серверная статистика будут удалены. До этого запрос можно отменить. Локальная музыка останется."),deleteFields);
    const pending = make("div"); pending.className = "account-pending"; pending.hidden = true;
    function showDeletion(info) {
      pending.replaceChildren(); pending.hidden = !info.requested;
      deleteFields.hidden = !!info.requested;
      if (!info.requested) return;
      deleteBlock.open = true;
      pending.append(make("strong", info.dueAt ? "Удаление запланировано" : "Запрос ожидает проверки"));
      if (info.dueAt) pending.append(postTime(new Date(info.dueAt*1000).toISOString()));
      const cancelPass = field("password", "Текущий пароль", 128); cancelPass.autocomplete = "current-password";
      pending.append(cancelPass,button("Отменить удаление", async () => {
        if (!cancelPass.value) throw Error("Введите текущий пароль.");
        const active = session, currentProof = await proof(active.login,cancelPass.value);
        if (session?.token !== active.token) throw Error("Сеанс завершён.");
        const result = await api("account_delete_cancel", {currentProof});
        showDeletion(result); status.textContent = "Запрос на удаление отменён.";
      }));
    }
    deleteBlock.append(pending);
    const active = session;
    void api("account_delete_status").then(info => { if (settings.isConnected && session?.token === active.token) showDeletion(info); }).catch(() => {});
    settings.append(passBlock,deleteBlock);
    if (!statsMount) {
      const compact = make("details"); compact.className = "account-data-controls";
      compact.append(make("summary", "Конфиденциальность"), privacy, termsLink("Условия использования и конфиденциальность"));
      settings.append(compact);
    }
    return settings;
  }
  const profileLabels = {likes:"Получено лайков", followers:"Подписчики", following:"Подписки"};
  function personLink(login, nickname, value) {
    const node = button("", () => openProfile(login)); node.className = "checkin-person-link";
    if (validAvatar(value)) { const img = make("img"); img.className="checkin-avatar"; img.alt=""; img.loading="lazy"; img.src=value; node.append(img); }
    else { const icon=make("span", (nickname||login).charAt(0).toUpperCase()); icon.className="checkin-avatar"; icon.dataset.i18nIgnore=""; node.append(icon); }
    const name=make("strong", displayName(login,nickname)); name.dataset.i18nIgnore=""; node.append(name); return node;
  }
  async function openProfile(login) {
    if (!session) return;
    profileHistory.push({own:ownProfile, viewed:viewedProfile});
    ownProfile=login===session.login; viewedProfile=ownProfile?null:login;
    await renderFeed();
  }
  async function backProfile() {
    const prev=profileHistory.pop(); ownProfile=prev?.own||false; viewedProfile=prev?.viewed||null;
    await renderFeed();
  }
  function profileStats(profile) {
    const stats=make("div"); stats.className="checkin-profile-stats";
    for (const [kind,label] of Object.entries(profileLabels)) {
      const count=profile.counts[kind];
      const item=(kind!=="likes" && count!=null) ? button("",()=>showConnections(profile.login,kind)) : make("div");
      item.className="checkin-stat"; item.append(make("strong",count==null?"—":String(count)),make("span",label));
      if(count==null) item.append(make("small","Скрыто")); stats.append(item);
    }
    return stats;
  }
  function visibilityPanel(profile) {
    const form=make("fieldset"); form.className="checkin-visibility";
    form.append(make("legend","Видимость профиля"));
    const checks={};
    for(const [kind,label] of Object.entries(profileLabels)){
      const check=make("input"); check.type="checkbox"; check.checked=Boolean(profile.visibility[kind]); checks[kind]=check; form.append(switchRow(check,label));
    }
    const note=make("p"); note.className="checkin-visibility-note"; note.setAttribute("role","status");
    form.append(button("Сохранить",async()=>{
      const visibility=Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,v.checked]));
      await api("profile_visibility",{visibility}); note.textContent="Настройки сохранены.";
    }),note); return form;
  }
  async function showConnections(login,kind) {
    const dialog=make("dialog"); dialog.className="account-dialog checkin-connections";
    const heading=make("div"); heading.className="account-dialog-head";
    heading.append(make("h3",profileLabels[kind]),button("Закрыть",()=>dialog.close()));
    const list=make("div"); list.className="checkin-connections-list";
    const note=make("p"); note.setAttribute("role","status");
    let after="";
    const more=button("Показать ещё",async()=>load()); more.hidden=true;
    async function load(){
      try {
        const result=await api("profile_connections",{target:login,kind,after}); if(!dialog.isConnected)return;
        for(const user of result.users){ const link=personLink(user.login,user.nickname,user.avatar); link.onclick=()=>{dialog.close(); run(link,()=>openProfile(user.login));}; list.append(link); }
        if(!list.children.length) note.textContent="Список пока пуст."; else note.textContent="";
        after=result.next||""; more.hidden=!after;
      } catch(e){ list.replaceChildren(); note.textContent=isServerUnavailable(e) ? "Нет связи с сервером. " + CONNECTION_DESCRIPTION : e.message; more.hidden=true; }
    }
    dialog.append(heading,list,note,more); root.append(dialog);
    dialog.addEventListener("close",()=>dialog.remove(),{once:true}); dialog.showModal(); await load();
  }
  async function renderFeed() {
    if (!session?.token) return account();
    const activeToken = session.token;
    const target = viewedProfile;
    const text = make("textarea");
    text.className = "input";
    text.rows = 3;
    text.maxLength = 500;
    text.placeholder = "Как проходит день?";
    text.setAttribute("aria-label", "Текст чек-ина");
    const image = field("file", "Фото");
    image.accept = "image/*";
    const feed = make("div");
    const composer = make("div");
    composer.className = "glass card feed-composer";
    const header = make("div");
    header.className = "glass checkin-account " + (ownProfile ? "checkin-own-header" : "checkin-feed-header");
    const avatar = make("img");
    avatar.alt = "";
    avatar.hidden = true;
    const initial = make("span", (session.nickname || session.login)[0].toUpperCase());
    initial.className = "checkin-initial";
    const showAvatar = value => {
      const valid = validAvatar(value);
      if (valid) avatar.src = value;
      avatar.hidden = !valid;
      initial.hidden = valid;
    };
    const identity = make("div");
    identity.className = "checkin-author";
    const identityName = make("strong", displayName(session.login, session.nickname));
    identityName.dataset.i18nIgnore = "";
    identity.append(initial, avatar, identityName);
    const actions = make("div");
    actions.className = "checkin-actions";
    actions.append(button(target || ownProfile ? (profileHistory.length ? "Назад" : "К ленте") : "Мой профиль", async () => {
      if(target || ownProfile) await backProfile(); else await openProfile(session.login);
    }));
    let manager = null;
    if (ownProfile) {
      const avatarFile = field("file", "Аватар аккаунта");
      avatarFile.accept = "image/*";
      avatarFile.hidden = true;
      const change = make("button"); change.type = "button"; change.className = "account-avatar-button";
      change.setAttribute("aria-label", "Сменить аватар");
      change.append(initial, avatar); identity.prepend(change);
      const editName = make("button"); editName.type = "button"; editName.className = "account-name-button";
      editName.setAttribute("aria-label", "Изменить ник");
      editName.append(identityName); identity.append(editName);
      const nickForm = make("form"); nickForm.className = "account-name-form"; nickForm.hidden = true;
      const nickname = field("text", "Новый ник", 32);
      nickname.autocomplete = "off";
      const save = button("Сохранить ник", async () => {
        const active = session;
        if (!nickname.value.trim()) { nickname.focus(); return; }
        const result = await api("account_nickname", {nickname:nickname.value.trim()});
        if (session?.token !== active.token) return;
        session.nickname = result.nickname; saveSession();
        updateProfile({login:session.login,nickname:result.nickname,avatar:result.avatar ?? currentProfile?.avatar ?? ""});
        await renderFeed(); status.textContent = "Ник обновлён.";
      });
      const cancel = button("Отмена", () => { nickForm.hidden = true; editName.hidden = false; editName.focus(); });
      const nickActions = make("div"); nickActions.className = "account-name-actions";
      nickActions.append(save, cancel); nickForm.append(nickname, nickActions); identity.append(nickForm);
      editName.onclick = () => {
        nickname.value = session.nickname || session.login;
        editName.hidden = true; nickForm.hidden = false; nickname.focus(); nickname.select();
      };
      nickForm.onsubmit = e => { e.preventDefault(); if (!save.disabled) save.click(); };
      nickname.addEventListener("keydown", e => { if (e.key === "Escape" && !save.disabled) { e.preventDefault(); cancel.click(); } });
      change.onclick = () => avatarFile.click();
      avatarFile.onchange = () => {
        const file = avatarFile.files[0];
        if (!file) return;
        run(change, async () => {
          const photo = await jpeg(file, 512, 93332);
          await api("avatar", {photo});
          showAvatar("data:image/jpeg;base64," + photo);
          await renderFeed();
        });
        avatarFile.value = "";
      };
      manager = make("dialog"); manager.className = "account-dialog account-management-dialog";
      const heading = make("div"); heading.className = "account-dialog-head";
      const title = make("h3", "Управление аккаунтом"); title.id = "accountDialogTitle";
      manager.setAttribute("aria-labelledby", title.id);
      const close = button("Закрыть", () => manager.close());
      heading.append(title, close);
      const panels = accountSettings();
      manager.append(heading, panels);
      const gear = make("button", "Настройки"); gear.type = "button"; gear.className = "btn account-gear";
      gear.setAttribute("aria-label", "Настройки");
      gear.onclick = () => { if (!manager.open) { manager.append(status); manager.showModal(); } };
      manager.addEventListener("click", e => { if (e.target === manager) { const b=manager.getBoundingClientRect(); if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) manager.close(); } });
      manager.addEventListener("close", () => {
        if (manager.contains(status) && manager.isConnected) manager.after(status);
        manager.querySelectorAll('input[type="password"]').forEach(el => {el.value="";});
        if (gear.isConnected) gear.focus();
      });
      actions.append(gear, avatarFile, button("Выйти", logout));
    }
    header.append(identity, actions);
    if (target) { identityName.textContent="@"+target; initial.textContent=target.charAt(0).toUpperCase(); }
    const profileMount = make("div");
    image.hidden = true;
    const photoButton = button("Прикрепить фото", () => image.click());
    const filename = make("span");
    filename.className = "muted checkin-filename"; filename.dataset.i18nIgnore = "";
    let editedPhoto=null, appliedStyle=null;
    const attachment = make("div");
    attachment.className = "checkin-attachment";
    attachment.hidden = true;
    const attachmentPhoto = make("img");
    attachmentPhoto.alt = "Прикреплённое фото";
    const removePhoto = button("", () => {
      image.value = "";
      updateAttachment();
      photoButton.focus();
    });
    removePhoto.classList.add("checkin-remove-photo");
    removePhoto.setAttribute("aria-label", "Убрать фото");
    removePhoto.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
    attachment.append(attachmentPhoto, removePhoto);
    function updateAttachment(poster = null) {
      editedPhoto = poster;
      if (!poster) appliedStyle = null;
      const file = poster || image.files[0];
      attachment.hidden = !file;
      attachmentPhoto.hidden = !file;
      filename.textContent = poster ? "Оформленное фото" : file?.name || "";
      editPhoto.disabled = !file;
      attachmentPhoto.removeAttribute("src");
      if (!file) return;
      const url = URL.createObjectURL(file);
      attachmentPhoto.src = url;
      attachmentPhoto.decode().catch(() => {
        if (attachmentPhoto.src === url) attachmentPhoto.hidden = true;
      }).finally(() => URL.revokeObjectURL(url));
    }
    image.onchange = () => updateAttachment();
    const editPhoto=button("Оформить фото",async()=>{
      const file=image.files[0];if(!file)throw Error("Сначала прикрепите фото.");
      window.ZmStudioDialog("Оформление чек-ина",({d,body})=>{
        d.classList.add("checkin-editor-dialog");
        const box = make("div");
        box.className = "zm-checkin-editor";
        const fields = make("div");
        fields.className = "zm-checkin-fields";
        const preview = make("img");
        preview.alt = "Предпросмотр чек-ина";
        let url = URL.createObjectURL(editedPhoto || file);
        preview.src = url;
        const previewStatus = make("p");
        previewStatus.setAttribute("role", "status");
        const previewPanel = make("div");
        previewPanel.className = "zm-checkin-preview";
        previewPanel.append(preview, previewStatus);
        box.append(previewPanel, fields);
        body.append(box);
        const label=(title,node)=>{const l=make("label",title);node.className="input";l.append(node);fields.append(l);return node;};
        const select=label("Трек",make("select"));select.append(new Option("Без трека",""));
        select.dataset.choiceSearch = "Поиск по названию или исполнителю";
        const tracks = window.ZmCheckinTracks?.() || [];
        for (const track of tracks) {
          const option = new Option((track.title || "") + " · " + (track.artist || ""), track.id);
          option.dataset.i18nIgnore = "";
          select.append(option);
        }
        if (tracks.some(track => String(track.id) === draftTrackId)) select.value = draftTrackId;
        const caption=label("Подпись",make("input"));caption.maxLength=100;
        const preset=label("Шаблон",make("select"));for(const [v,n] of [["glass","Стекло"],["film","Плёнка"],["minimal","Минимализм"]])preset.append(new Option(n,v));
        const font=label("Шрифт",make("select"));for(const [v,n] of [["studio","Шрифт приложения"],["sans","Обычный"],["serif","С засечками"]])font.append(new Option(n,v));
        if (appliedStyle) {
          caption.value = appliedStyle.caption;
          preset.value = appliedStyle.preset;
          font.value = appliedStyle.font;
        }
        let output = null, revision = 0, timer;
        const apply = button("Применить к чек-ину", () => {
          if (!output) return;
          draftTrackId = select.value;
          appliedStyle = {caption:caption.value, preset:preset.value, font:font.value};
          updateAttachment(output);
          d.close();
        });
        apply.classList.add("primary");
        const download = button("Сохранить фото", () => output && savePoster(output));
        const actions = make("div");
        actions.className = "zm-checkin-editor-actions";
        actions.append(apply, download);
        fields.append(actions);
        function updatePreview(delay = 0) {
          clearTimeout(timer);
          const currentRevision = ++revision;
          output = null;
          apply.disabled = download.disabled = true;
          previewStatus.textContent = "";
          timer = setTimeout(async () => {
            if (!d.open) return;
            const track = tracks.find(item => String(item.id) === select.value);
            const fontFamily = font.value === "studio" ? getComputedStyle(document.body).fontFamily
              : {serif:"Georgia,serif", sans:"system-ui,sans-serif"}[font.value];
            try {
              const poster = await checkinPoster(file, track, caption.value, preset.value, fontFamily);
              if (!d.open || currentRevision !== revision) return;
              const previousUrl = url;
              url = URL.createObjectURL(poster);
              preview.src = url;
              URL.revokeObjectURL(previousUrl);
              output = poster;
              apply.disabled = download.disabled = false;
            } catch (error) {
              if (d.open && currentRevision === revision) previewStatus.textContent = error.message || String(error);
            }
          }, delay);
        }
        caption.addEventListener("input", () => updatePreview(180));
        for (const control of [select, preset, font]) control.addEventListener("change", () => updatePreview());
        updatePreview();
        d.addEventListener("close", () => {
          clearTimeout(timer);
          revision++;
          URL.revokeObjectURL(url);
        }, {once:true});
      });
    });
    const publish = button("Опубликовать", async () => {
      await api("publish", {text:text.value, photo:await jpeg(editedPhoto||image.files[0])});
      draftTrackId = "";
      await renderFeed();
    });
    publish.classList.add("primary");
    const composerActions = make("div");
    composerActions.className = "checkin-actions checkin-composer-actions";
    composerActions.append(photoButton, filename, editPhoto, publish);
    composer.append(text, image, attachment, composerActions);
    editPhoto.disabled = true;
    const toolbar = make("div");
    toolbar.className = "checkin-actions";
    if (!ownProfile && !target) toolbar.append(button(following ? "Показать все" : "Только подписки", async () => {
      following = !following;
      await renderFeed();
    }));
    toolbar.append(button("Обновить", renderFeed));
    const publicationHeader = ownProfile || target ? make("div") : null;
    if (publicationHeader) { publicationHeader.className = "checkin-publications-head"; if(target) publicationHeader.append(make("h3", "Публикации"), toolbar); else publicationHeader.append(make("h3", "Мои публикации"), toolbar); }
    root.replaceChildren(make("h2",ownProfile || target ? "Профиль чек-инов" : "Чек-ины"), header, profileMount,
      ...(publicationHeader ? [publicationHeader] : [composer, toolbar]), status, feed);
    if (manager) { root.insertBefore(manager, publicationHeader); updatePrivacy(); }
    if (ownProfile || target) {
      const result = await api("profile", {target:target||session.login});
      if(!profileMount.isConnected || session?.token!==activeToken) return;
      const profile=result.profile; profileMount.append(profileStats(profile));
      if(target) { identityName.textContent=displayName(profile.login,profile.nickname); initial.textContent=profile.nickname.charAt(0).toUpperCase(); showAvatar(profile.avatar);
        actions.append(button(profile.followed?"Отписаться":"Подписаться",async()=>{await api("follow",{target,enabled:!profile.followed}); await renderFeed();})); }
      if(manager && profile.visibility) manager.append(visibilityPanel(profile));
    }
    photoObserver?.disconnect();
    photoObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        if (entry.target.isConnected) void entry.target.loadPhoto();
      }
    }, {rootMargin:"240px 0px"});
    // ленту грузим страницами, а не целиком; перерисовка не сбрасывает прокрутку
    const PAGE = 20, seen = new Set();
    const scroller = root.closest(".view") || document.scrollingElement;
    const scrollTop = scroller ? scroller.scrollTop : 0;
    const more = button("Показать ещё", async () => { await loadPage(); });
    more.style.display = "none";
    let oldest = "", oldestId = "", empty = true;
    async function loadPage() {
      const result = await api("feed", {following: !target && !ownProfile && following, own: ownProfile, target:target||undefined, limit: PAGE, before: oldest || undefined, beforeId:oldestId||undefined});
      if (!feed.isConnected || session?.token !== activeToken) return;
      const batch = ownProfile ? result.posts.filter(post => post.author === session?.login) : result.posts;
      const fresh = batch.filter(post => post?.id && !seen.has(post.id));
      const mine = result.posts.find(post => post.author === session?.login);
      const nickname = result.nickname || mine?.nickname || session.nickname || session.login;
      const avatarValue = typeof result.avatar === "string" ? result.avatar : mine?.avatar;
      session.nickname = nickname; saveSession();
      if(!target) { identityName.textContent = displayName(session.login, nickname);
      initial.textContent = nickname.charAt(0).toUpperCase();
      showAvatar(avatarValue); }
      updateProfile({login:session.login, nickname, avatar:validAvatar(avatarValue) ? avatarValue : ""});
      for (const post of fresh) {
        seen.add(post.id);
        feed.append(postCard(post));
        empty = false;
        const when = String(post.date || "");
        oldest=when; oldestId=post.id;
      }
      // если сервер ещё не умеет страницы и вернул те же записи, кнопку прячем
      more.style.display = !fresh.length || result.posts.length < PAGE || result.more === false ? "none" : "";
      if (empty && !feed.querySelector("article") && !feed.querySelector(".feed-empty")) {
        const none = make("p", "Здесь пока нет чек-инов.");
        none.className = "feed-empty";
        feed.append(none);
      }
    }
    await loadPage();
    if (feed.isConnected) {
      feed.after(more);
      if (scroller && scrollTop) scroller.scrollTop = scrollTop;
    }
  }
  function postCard(post) {
    const card = make("article");
    card.className = "glass moment-card";
    const author = personLink(post.author,post.nickname,post.avatar);
    author.classList.add("checkin-author");
    const body = make("p", post.text); body.dataset.i18nIgnore = "";
    const head = make("div"); head.className = "checkin-post-head";
    head.append(author, postTime(post.date)); body.className = "checkin-post-text";
    card.append(head, body);
    if (post.photo) showPhoto(card, post);
    const actions = make("div"); actions.className="checkin-post-actions"; actions.append(likeButton(post));
    if(post.author===session.login){const remove=button("Удалить пост",async()=>{if(!await window.ZmDialogs.ask("message",{title:"Удалить пост",text:"Удалить публикацию и все её реакции?",ok:"Удалить",danger:true}))return;await api("delete_post",{post:post.id});photoCache.delete(post.id);await renderFeed();});remove.classList.add("post-delete","danger");actions.append(remove);}
    if (post.author !== session.login) actions.append(button(post.followed ? "Отписаться" : "Подписаться",
      async () => { await api("follow", {target:post.author, enabled:!post.followed}); await renderFeed(); }));
    card.append(actions);
    const comments = make("div"); comments.className="checkin-comments";
    const addComment = comment => { const row=make("div"); row.className="checkin-comment-row"; const text=make("p",comment.text); text.dataset.i18nIgnore=""; row.append(personLink(comment.author,comment.nickname,comment.avatar),text); comments.append(row); };
    for (const comment of post.comments || []) addComment(comment);
    card.append(comments);
    const input = field("text","Комментарий",300);
    const commentForm=make("div"); commentForm.className="checkin-comment-form";
    commentForm.append(input, button("Отправить", async () => {
      const text = input.value.trim();
      if (!text) return;
      await api("comment", {post:post.id, text});
      addComment({author:session.login,nickname:session.nickname,avatar:currentProfile?.avatar,text});
      input.value = "";
    }));
    card.append(commentForm);
    return card;
  }
  const request = window.__TAURI__
    ? payload => window.__TAURI__.core.invoke("social_request", {payload})
    : window.ZmSocialRequest;
  if (root && request) {
    if (statsMount) {
      const settings = make("details"); settings.className = "glass card account-privacy";
      settings.append(make("summary", "Передача статистики"), privacy, termsLink("Условия использования и конфиденциальность"));
      statsMount.append(settings);
    }
    // Keep account tokens in the existing secure-session module, not in Together UI.
    window.ZmTogetherAccount = Object.freeze({
      signedIn:()=>!!session?.token,
      login:()=>session?.login,
      async publicProfile(login) {
        const {profile} = await api("profile", {target:login});
        return {name:profile.nickname || login, avatar:validAvatar(profile.avatar) ? profile.avatar : ""};
      },
      async create(){if(!session?.token)throw Error("Войдите в аккаунт в разделе «Чек-ины».");return api("together_create");},
      async admit(code){if(!session?.token)throw Error("Войдите в аккаунт в разделе «Чек-ины».");return api("together_admit",{code});}
    });
    refreshAccountLocks();
    window.ZmDiscordUploadCover = async file => {
      if (!session) return null;
      const {coverId} = await api("discord_cover", {photo: await jpeg(file, 192, 40000)});
      return /^[a-f0-9]{64}$/.test(coverId)
        ? "https://zalupamusic-admin.zalupamusic.workers.dev/discord-cover/" + coverId : null;
    };
    window.ZmSocialProfile = () => {
      ownProfile = true; viewedProfile=null; profileHistory.length=0;
      if (session) run({disabled:false}, renderFeed);
      else account();
    };
    window.ZmRefreshSocial = () => {
      const composer = root.querySelector(".feed-composer");
      if (session && !composer?.querySelector("textarea")?.value && !composer?.querySelector('input[type="file"]')?.files.length) {
        run({disabled:false}, renderFeed);
      }
    };
    window.ZmStartCheckin = (trackId, navigate) => {
      draftTrackId = trackId == null ? "" : String(trackId);
      ownProfile = false;
      viewedProfile = null;
      profileHistory.length = 0;
      navigate();
      queueMicrotask(() => {
        root.querySelector(".feed-composer textarea, input[autocomplete='username']")?.focus();
      });
    };
    window.addEventListener("zm-listening-ready", () => { updatePrivacy(); void queueStats(); });
    window.addEventListener("online", () => { void queueStats(); });
    setInterval(() => { void queueStats(); }, 5 * 60 * 1000);
    void (async()=>{
    try { const blocked=localStorage.getItem(sessionBlockedKey)==="1"; const raw=blocked?null:await secureRead(); if(blocked) void secureWrite(null); const restored=raw?JSON.parse(raw):null; if(restored && typeof restored.login==="string" && typeof restored.token==="string") session=restored; } catch {}
    updatePrivacy();
    if (session?.login && session?.token) { updateProfile({login:session.login, nickname:session.nickname || session.login, avatar:""}); run({disabled:false}, renderFeed); void queueStats(); }
    else { updateProfile(null); account(); }
    })();
  }
})();

