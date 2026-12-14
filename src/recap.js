/* Итоги месяца (как «Яндекс Музыка: итоги»): учёт прослушиваний по месяцам, сторис-просмотр и уведомление.
   env: { stats(), tracks(), coverUrl(t), save(), onOpenStats?() } */
(function () {
  "use strict";
  const MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
  const MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  const MONTHS_PREP = ["январе", "феврале", "марте", "апреле", "мае", "июне", "июле", "августе", "сентябре", "октябре", "ноябре", "декабре"];
  const MOOD = ["Грустный", "Весёлый", "Спокойный", "Энергичный", "Романтичный", "Мрачный", "Мечтательный"];
  const GENRE = ["Рок", "Поп", "Хип-хоп", "РЭП", "Электроника", "Джаз", "Классика", "Лоу-фай", "Метал", "Инди", "R&B", "Фолк", "Акустика", "Регги", "Кантри", "Латино", "Шансон", "Саундтрек"];
  const MOOD_TITLE = {
    "Спокойный": ["Спокойный месяц", "Ты выбирал музыку, чтобы выдохнуть"], "Энергичный": ["Заряженный месяц", "Много драйва и быстрых ритмов"],
    "Весёлый": ["Солнечный месяц", "Светлая музыка и хорошее настроение"], "Грустный": ["Меланхоличный месяц", "Больше тихой грусти, чем обычно"],
    "Мечтательный": ["Мечтательный месяц", "Музыка, под которую хорошо уплывать в мысли"], "Романтичный": ["Романтичный месяц", "Нежные мелодии и мягкие голоса"],
    "Мрачный": ["Тёмный месяц", "Тяжёлые и атмосферные треки"],
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const monthKey = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1);
  const prevKey = (d = new Date()) => monthKey(new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const plural = (n, a, b, c) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
  const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; };
  const monthName = (key) => MONTHS[+key.slice(5) - 1];
  const dur = (sec) => { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? h + " ч " + m + " мин" : m + " мин"; };
  const mainArtist = (a) => String(a || "").split(/\s+(?:feat\.?|ft\.?|featuring)\s+|\s*[,;]\s*/i)[0].trim() || "Неизвестный артист";

  // ---------- учёт ----------
  function ensure(stats) {
    stats.months = stats.months || {};
    stats.first = stats.first || {};
    return stats;
  }
  /** Вызывать из плеера: dt секунд прослушано, counted = засчитано прослушивание. */
  function record(stats, id, artist, dt, counted) {
    ensure(stats);
    if (!Number.isFinite(dt) || dt < 0 || (!dt && !counted)) return;
    const end = new Date();
    const hour = new Date(end.getTime() - (end.getMinutes()*60 + end.getSeconds())*1000 - end.getMilliseconds());
    const currentSeconds = (end - hour) / 1000;
    if (dt > currentSeconds) addInterval(new Date(hour - 1), dt-currentSeconds, false);
    addInterval(end, Math.min(dt,currentSeconds), counted);
    function addInterval(now, dt, counted) {
    const key = monthKey(now);
    const m = stats.months[key] || (stats.months[key] = {secs: {}, plays: {}, days: {}, hrs: new Array(24).fill(0)});
    m.secs[id] = (m.secs[id] || 0) + dt;
    const d = String(now.getDate());
    m.days[d] = (m.days[d] || 0) + dt;
    m.hrs[now.getHours()] = (m.hrs[now.getHours()] || 0) + dt;
    if (counted) {
      m.plays[id] = (m.plays[id] || 0) + 1;
      const a = mainArtist(artist).toLowerCase();
      if (a && !stats.first[a]) stats.first[a] = key;
    }
  }
    }
  function prune(stats) {
    const keys = Object.keys(stats.months || {}).sort();
    while (keys.length > 24) delete stats.months[keys.shift()];
  }

  // ---------- расчёт ----------
  function compute(env, key) {
    const stats = ensure(env.stats()), m = stats.months[key];
    if (!m) return null;
    const byId = new Map(env.tracks().map((t) => [t.id, t]));
    const totalSec = Object.values(m.secs).reduce((a, b) => a + b, 0);
    const plays = Object.values(m.plays).reduce((a, b) => a + b, 0);
    const rows = Object.keys(m.secs).filter((id) => byId.has(id)).map((id) => ({t: byId.get(id), sec: m.secs[id], p: m.plays[id] || 0}));
    const tracks = rows.slice().sort((a, b) => b.p - a.p || b.sec - a.sec).filter((r) => r.p > 0 || r.sec > 60);
    const artMap = new Map();
    for (const r of rows) {
      const name = mainArtist(r.t.artist), k = name.toLowerCase();
      const a = artMap.get(k) || {name, sec: 0, p: 0, covers: [], tracks: 0};
      a.sec += r.sec; a.p += r.p; a.tracks++;
      const c = env.coverUrl(r.t); if (c && a.covers.length < 3 && !a.covers.includes(c)) a.covers.push(c);
      artMap.set(k, a);
    }
    const artists = [...artMap.values()].sort((a, b) => b.sec - a.sec);
    const tagSec = new Map();
    for (const r of rows) for (const tg of new Set(r.t.tags || [])) tagSec.set(tg, (tagSec.get(tg) || 0) + r.sec);
    const topOf = (list) => list.map((tg) => [tg, tagSec.get(tg) || 0]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const moods = topOf(MOOD), genres = topOf(GENRE);
    const days = Object.entries(m.days).filter(([, sec]) => sec > 0).map(([d, s]) => [+d, s]).sort((a, b) => a[0] - b[0]);
    const favDay = days.slice().sort((a, b) => b[1] - a[1])[0] || null;
    let streak = 0, run = 0, prev = -9;
    for (const [d] of days) { run = d === prev + 1 ? run + 1 : 1; prev = d; streak = Math.max(streak, run); }
    const hrs = m.hrs || [], part = (a, b) => { let s = 0; for (let h = a; h !== b; h = (h + 1) % 24) s += hrs[h] || 0; return s; };
    const parts = [["утром", part(5, 11)], ["днём", part(11, 17)], ["вечером", part(17, 23)], ["ночью", part(23, 5)]].sort((a, b) => b[1] - a[1]);
    const [y, mo] = key.split("-").map(Number);
    const newArtists = artists.filter((a) => stats.first[a.name.toLowerCase()] === key);
    return {key, y, mo, daysIn: new Date(y, mo, 0).getDate(), totalSec, plays, tracks, artists, moods, genres, days, favDay, streak, activeDays: days.length, part: parts[0][1] > 0 ? parts[0][0] : null, newArtists, trackCount: Object.keys(m.secs).filter(id => m.secs[id] > 0 || m.plays[id] > 0).length, tagTotal: [...tagSec.values()].reduce((a, b) => a + b, 0)};
  }

  function availableMonths(env) {
    const cur = monthKey(new Date());   // итог доступен только после окончания месяца
    return Object.keys(ensure(env.stats()).months).filter((k) => {
      if (k >= cur) return false;
      const m = env.stats().months[k]; return Object.values(m.secs).reduce((a, b) => a + b, 0) >= 60;
    }).sort().reverse();
  }

  // ---------- слайды ----------
  function buildSlides(r, env) {
    const S = [], cu = (t) => env.coverUrl(t);
    const name = monthName(r.key), cap = name[0].toUpperCase() + name.slice(1);
    const hrs = Math.floor(r.totalSec / 3600), mins = Math.round(r.totalSec / 60);
    S.push({h: 320, html: `<div class="rc-kicker">Итоги месяца</div><div class="rc-huge">Твой<br>${esc(name)}</div><div class="rc-sub">${r.y} · ${esc(window.ZmPersonalize ? ZmPersonalize.name() : "ZalupaMusic")}</div>`});
    S.push({h: 250, html: `<div class="rc-kicker">Ты слушал</div><div class="rc-huge"><span data-count="${mins}">0</span></div><div class="rc-sub">${plural(mins, "минуту", "минуты", "минут")}${hrs ? " · это " + dur(r.totalSec) : ""}</div><div class="rc-chips"><span>${r.plays} ${plural(r.plays, "прослушивание", "прослушивания", "прослушиваний")}</span><span>${r.activeDays} из ${r.daysIn} ${plural(r.daysIn, "дня", "дней", "дней")}</span></div>`});
    const top = r.tracks[0];
    if (top) S.push({h: hash(top.t.title), cover: cu(top.t), html: `<div class="rc-kicker">Трек месяца</div><div class="rc-cover" ${cu(top.t) ? `style="background-image:url('${cu(top.t)}')"` : ""}>${cu(top.t) ? "" : "♪"}</div><div class="rc-title">${esc(top.t.title)}</div><div class="rc-sub">${esc(top.t.artist)}</div><div class="rc-chips"><span>${top.p} ${plural(top.p, "раз", "раза", "раз")}</span><span>${dur(top.sec)}</span></div>`});
    if (r.tracks.length > 1) S.push({h: 205, html: `<div class="rc-kicker">Топ-5 треков</div><ol class="rc-list">${r.tracks.slice(0, 5).map((x, i) => `<li style="--i:${i}"><i>${i + 1}</i><span class="rc-ico" ${cu(x.t) ? `style="background-image:url('${cu(x.t)}')"` : ""}></span><div><b>${esc(x.t.title)}</b><small>${esc(x.t.artist)}</small></div><em>${x.p || "·"}</em></li>`).join("")}</ol>`});
    const a0 = r.artists[0];
    if (a0) {
      const share = r.totalSec ? Math.round((a0.sec / r.totalSec) * 100) : 0;
      S.push({h: hash(a0.name), cover: a0.covers[0], html: `<div class="rc-kicker">Артист месяца</div><div class="rc-avatar" ${a0.covers[0] ? `style="background-image:url('${a0.covers[0]}')"` : ""}>${a0.covers[0] ? "" : esc(a0.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase())}</div><div class="rc-title">${esc(a0.name)}</div><div class="rc-sub">${share}% всего времени · ${dur(a0.sec)}</div>`});
    }
    if (r.artists.length > 2) S.push({h: 175, html: `<div class="rc-kicker">Любимые артисты</div><ol class="rc-list rc-bars">${r.artists.slice(0, 5).map((a, i) => `<li style="--i:${i};--w:${Math.max(8, Math.round((a.sec / r.artists[0].sec) * 100))}%"><i>${i + 1}</i><div><b>${esc(a.name)}</b><span class="rc-bar"><u></u></span></div><em>${dur(a.sec)}</em></li>`).join("")}</ol>`});
    if (r.moods.length && r.tagTotal > 0) {
      const top = r.moods[0][0], t = MOOD_TITLE[top] || ["Разноплановый месяц", ""];
      const rest = r.moods.slice(0, 4), mx = rest[0][1];
      S.push({h: 200, html: `<div class="rc-kicker">Настроение месяца</div><div class="rc-title big">${esc(t[0])}</div><div class="rc-sub">${esc(t[1])}</div><ol class="rc-list rc-bars">${rest.map(([tg, s], i) => `<li style="--i:${i};--w:${Math.max(8, Math.round((s / mx) * 100))}%"><div><b>${esc(tg)}</b><span class="rc-bar"><u></u></span></div></li>`).join("")}</ol>${r.genres.length ? `<div class="rc-chips">${r.genres.slice(0, 3).map(([g]) => `<span>${esc(g)}</span>`).join("")}</div>` : ""}`});
    } else {
      S.push({h: 200, html: `<div class="rc-kicker">Настроение месяца</div><div class="rc-title">Пока без тегов</div><div class="rc-sub">Запусти авто-теги в библиотеке, и здесь появится настроение месяца и любимые жанры.</div>`});
    }
    if (r.favDay) {
      const d = r.favDay[0];
      S.push({h: 30, html: `<div class="rc-kicker">Самый музыкальный день</div><div class="rc-huge">${d}<small>${MONTHS_GEN[r.mo - 1]}</small></div><div class="rc-sub">${dur(r.favDay[1])} музыки${r.part ? " · чаще всего слушаешь " + r.part : ""}</div><div class="rc-chips"><span>серия: ${r.streak} ${plural(r.streak, "день", "дня", "дней")} подряд</span></div>`});
    }
    if (r.newArtists.length) S.push({h: 140, html: `<div class="rc-kicker">Открытия</div><div class="rc-huge"><span data-count="${r.newArtists.length}">0</span></div><div class="rc-sub">${plural(r.newArtists.length, "новый артист", "новых артиста", "новых артистов")} в этом месяце</div><div class="rc-chips">${r.newArtists.slice(0, 5).map((a) => `<span>${esc(a.name)}</span>`).join("")}</div>`});
    S.push({h: 320, final: true, html: `<div class="rc-kicker">${esc(cap)} ${r.y}</div><div class="rc-title big">Вот и весь месяц</div><div class="rc-sub">${dur(r.totalSec)} · ${r.plays} ${plural(r.plays, "прослушивание", "прослушивания", "прослушиваний")}${top ? " · любимый трек: " + esc(top.t.title) : ""}</div><div class="rc-actions"><button type="button" class="btn primary rc-copy">Скопировать итоги</button><button type="button" class="btn rc-close2">Закрыть</button></div>`});
    return S;
  }
  function summaryText(r) {
    const top = r.tracks[0], a = r.artists[0];
    return ["Мой " + monthName(r.key) + " " + r.y + " в музыке", "Слушал: " + dur(r.totalSec) + " (" + r.plays + " " + plural(r.plays, "прослушивание", "прослушивания", "прослушиваний") + ")", top ? "Трек месяца: " + top.t.title + " — " + top.t.artist : "", a ? "Артист месяца: " + a.name : "", r.moods[0] ? "Настроение: " + r.moods[0][0].toLowerCase() : ""].filter(Boolean).join("\n");
  }

  // ---------- просмотр ----------
  let modal = null, timer = 0;
  function close() { clearTimeout(timer); if (modal) { const m = modal; modal = null; m.classList.remove("on"); setTimeout(() => m.remove(), 300); } document.removeEventListener("keydown", onKey); }
  function onKey(e) { if (e.key === "Escape") close(); else if (e.key === "ArrowRight" || e.key === " ") go(1); else if (e.key === "ArrowLeft") go(-1); }
  let slides = [], idx = 0, cur = null;
  const SLIDE_MS = 6500;
  function countUp(el) {
    const to = +el.dataset.count, t0 = performance.now(), d = 1100;
    const step = (t) => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e); if (k < 1 && modal) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function show(i) {
    if (!modal) return;
    idx = Math.max(0, Math.min(slides.length - 1, i));
    const s = slides[idx], stage = modal.querySelector(".rc-stage");
    modal.style.setProperty("--h", s.h);
    stage.innerHTML = '<div class="rc-slide">' + s.html + "</div>";
    stage.querySelectorAll("[data-count]").forEach(countUp);
    modal.querySelectorAll(".rc-seg").forEach((seg, k) => { seg.classList.toggle("done", k < idx); seg.classList.toggle("now", k === idx); const u = seg.firstChild; u.style.animation = "none"; void u.offsetWidth; u.style.animation = ""; });
    const copy = stage.querySelector(".rc-copy");
    if (copy) { copy.onclick = async () => { const txt = summaryText(cur); let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) { try { const ta = document.createElement("textarea"); ta.value = txt; ta.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(ta); ta.select(); ok = document.execCommand("copy"); ta.remove(); } catch (e2) { /* ignore */ } } copy.textContent = ok ? "Скопировано" : "Не удалось"; }; stage.querySelector(".rc-close2").onclick = close; }
    clearTimeout(timer);
    if (!s.final) timer = setTimeout(() => go(1), SLIDE_MS);
  }
  function go(d) { if (idx + d >= slides.length) return; show(idx + d); }
  function open(env, key) {
    close();
    cur = compute(env, key);
    if (!cur) return;
    slides = buildSlides(cur, env);
    modal = document.createElement("div");
    modal.className = "rc-modal";
    modal.innerHTML = '<div class="rc-bg"></div><div class="rc-card"><div class="rc-progress">' + slides.map(() => '<span class="rc-seg"><u></u></span>').join("") + '</div><button type="button" class="rc-x" aria-label="Закрыть">×</button><div class="rc-stage"></div><button type="button" class="rc-nav rc-prev" aria-label="Назад"></button><button type="button" class="rc-nav rc-next" aria-label="Дальше"></button></div>';
    document.body.appendChild(modal);
    modal.style.setProperty("--dur", SLIDE_MS + "ms");
    modal.querySelector(".rc-x").onclick = close;
    modal.querySelector(".rc-prev").onclick = () => go(-1);
    modal.querySelector(".rc-next").onclick = () => go(1);
    modal.querySelector(".rc-bg").onclick = close;
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(() => modal.classList.add("on"));
    show(0);
    const stats = ensure(env.stats());
    if (key === prevKey()) { stats.recapSeen = key; env.save && env.save(); refreshBadge(env); }
  }

  // ---------- карточка в статистике + уведомление ----------
  function mountCard(box, env) {
    if (!box) return;
    const keys = availableMonths(env);
    if (!keys.length) { box.innerHTML = '<div class="glass card rc-empty"><b>Итоги месяца</b><span class="muted">Итоги появятся в начале следующего месяца: любимый трек, артист, настроение и многое другое. Просто слушай музыку.</span></div>'; return; }
    const now = monthKey(new Date()), sel = keys.includes(box.dataset.sel) ? box.dataset.sel : keys[0];
    const r = compute(env, sel), top = r.tracks[0], c = top && env.coverUrl(top.t);
        box.innerHTML = `<div class="glass card rc-card-mini" style="--h:${top ? hash(top.t.title) : 320}">
      ${c ? `<span class="rc-mini-cover" style="background-image:url('${c}')"></span>` : ""}
      <div class="rc-mini-body"><div class="rc-kicker">Итоги месяца</div>
      <h3>${esc(monthName(sel)[0].toUpperCase() + monthName(sel).slice(1))} ${r.y}</h3>
      <p class="muted">${dur(r.totalSec)} музыки${top ? " · трек месяца: " + esc(top.t.title) : ""}</p>
      <div class="rc-mini-actions"><button type="button" class="btn primary rc-open">Смотреть итоги</button>
      ${keys.length > 1 ? `<select class="select rc-sel">${keys.map((k) => `<option value="${k}"${k === sel ? " selected" : ""}>${esc(monthName(k))} ${k.slice(0, 4)}</option>`).join("")}</select>` : ""}</div></div></div>`;
    box.querySelector(".rc-open").onclick = () => open(env, sel);
    const s = box.querySelector(".rc-sel"); if (s) s.onchange = () => { box.dataset.sel = s.value; mountCard(box, env); };
  }

  function refreshBadge(env) {
    const stats = ensure(env.stats()), pk = prevKey();
    const ready = !!stats.months[pk] && stats.recapSeen !== pk && availableMonths(env).includes(pk);
    document.querySelectorAll('[data-view="stats"], [data-v="stats"]').forEach((n) => n.classList.toggle("has-news", ready));
    return ready;
  }
  async function checkNotify(env) {
    const stats = ensure(env.stats()), pk = prevKey();
    if (!refreshBadge(env) || stats.recapNotified === pk) return;
    stats.recapNotified = pk; env.save && env.save();
    const title = "Итоги " + MONTHS_GEN[+pk.slice(5) - 1] + " готовы", body = "Твой любимый трек и артист месяца ждут тебя";
    // сообщение внутри приложения
    const b = document.createElement("div");
    b.className = "rc-banner";
    b.innerHTML = '<div class="rc-banner-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="3" y="13" width="4" height="7" rx="2"/><rect x="17" y="13" width="4" height="7" rx="2"/></svg></div><div><b>' + esc("Итоги месяца готовы") + "</b><small>" + esc("Посмотри, что ты слушал в " + MONTHS_PREP[+pk.slice(5) - 1]) + '</small></div><button type="button" class="btn primary">Смотреть</button><button type="button" class="rc-banner-x" aria-label="Закрыть">×</button>';
    document.body.appendChild(b);
    requestAnimationFrame(() => b.classList.add("on"));
    const kill = () => { b.classList.remove("on"); setTimeout(() => b.remove(), 400); };
    b.querySelector(".btn").onclick = () => { kill(); env.onOpenStats && env.onOpenStats(); setTimeout(() => open(env, pk), 250); };
    b.querySelector(".rc-banner-x").onclick = kill;
    setTimeout(kill, 20000);
    // системное уведомление (если разрешено)
    try {
      if ("Notification" in window) {
        if (Notification.permission === "default") await Notification.requestPermission();
        if (Notification.permission === "granted") { const n = new Notification(title, {body}); n.onclick = () => { try { window.focus(); } catch (e) {} env.onOpenStats && env.onOpenStats(); open(env, pk); }; }
      }
    } catch (e) { /* нет уведомлений — остаётся баннер */ }
  }
  function startWatcher(env) {
    const tick = () => { try { prune(ensure(env.stats())); checkNotify(env); } catch (e) { console.error(e); } };
    setTimeout(tick, 4000);
    setInterval(tick, 60 * 60 * 1000);
  }

  window.ZmRecap = {record, compute, open, mountCard, startWatcher, refreshBadge, prevKey, monthKey, summaryText};
})();
