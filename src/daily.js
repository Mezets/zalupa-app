// «Плейлисты дня»: 3 коротких вопроса -> подборка из твоей библиотеки по тегам. Меняется каждый день в 0:00.
// Общий модуль для ПК и телефона. Окружение (env) передаёт приложение:
//   tracks() -> [{id,title,artist,tags[]}], play(ids), save?(name, ids), store {get,set}
(() => {
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const QUESTIONS = [
    { id: "mood", title: "Как настроение?", opts: [
      { id: "sad", label: "Грустно", icon: "🌧", w: { "Грустный": 3, "Мечтательный": 2, "Спокойный": 1 } },
      { id: "calm", label: "Спокойно", icon: "🌿", w: { "Спокойный": 3, "Мечтательный": 2, "Лоу-фай": 1 } },
      { id: "ok", label: "Нормально", icon: "☁️", w: { "Поп": 2, "Спокойный": 1, "Весёлый": 1, "Лоу-фай": 1 } },
      { id: "up", label: "Бодро", icon: "⚡", w: { "Энергичный": 3, "Весёлый": 2, "Поп": 1 } },
      { id: "joy", label: "Радостно", icon: "☀️", w: { "Весёлый": 3, "Поп": 1, "Вечеринка": 1 } },
      { id: "tense", label: "Напряжённо", icon: "🌀", w: { "Мрачный": 2, "Спокойный": 2, "Фокус": 1 } },
    ] },
    { id: "energy", title: "Сколько сил?", opts: [
      { id: "low", label: "Почти нет", icon: "🪫", w: { "Спокойный": 2, "Сон": 1, "Лоу-фай": 1, "Энергичный": -2 } },
      { id: "mid", label: "Средне", icon: "🔋", w: {} },
      { id: "high", label: "Полно", icon: "🚀", w: { "Энергичный": 2, "Спорт": 1, "Вечеринка": 1, "Спокойный": -1 } },
    ] },
    { id: "activity", title: "Чем займёшься?", opts: [
      { id: "focus", label: "Учёба / работа", icon: "💻", w: { "Фокус": 3, "Лоу-фай": 1, "Классика": 1 } },
      { id: "sport", label: "Спорт", icon: "🏃", w: { "Спорт": 3, "Энергичный": 2 } },
      { id: "road", label: "Дорога", icon: "🚌", w: { "Дорога": 3 } },
      { id: "rest", label: "Отдых", icon: "🛋", w: { "Спокойный": 1, "Лоу-фай": 1, "Мечтательный": 1 } },
      { id: "party", label: "Встреча", icon: "🎉", w: { "Вечеринка": 3, "Весёлый": 1 } },
      { id: "night", label: "Ночь / сон", icon: "🌙", w: { "Сон": 3, "Ночь": 2, "Спокойный": 1 } },
    ] },
  ];
  const SUBS = {
    sad: "для тихой грусти", calm: "без спешки", ok: "ровный ход", up: "заряд на день", joy: "с улыбкой", tense: "выдохнуть",
  };
  const HUES = { sad: 225, calm: 160, ok: 200, up: 35, joy: 330, tense: 275 };

  const greeting = (h) => (h >= 5 && h < 11 ? "Доброе утро" : h >= 11 && h < 17 ? "Новый день" : h >= 17 && h < 23 ? "Вечерний выдох" : "Ночной режим");
  const dayKey = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /** Подбор треков. Детерминирован: один и тот же день + ответы + «версия» = тот же результат. */
  function build(tracks, answers, version = 0, size = 20, now = new Date(), preferences = {}) {
    const weights = {};
    for (const q of QUESTIONS) {
      const opt = q.opts.find((o) => o.id === answers[q.id]);
      if (opt) for (const [tag, w] of Object.entries(opt.w)) weights[tag] = (weights[tag] || 0) + w;
    }
    const random = rng(hash(dayKey(now) + "|" + QUESTIONS.map((q) => answers[q.id]).join(",") + "|" + version));
    const taste = window.ZmRecommendations?.taste(tracks, preferences.plays, preferences.liked);
    const scored = tracks.filter(t => !window.ZmPlaybackRules.isSkit(t)).map((t) => {
      const tags = t.tags || [];
      const score = tags.reduce((s, tag) => s + (weights[tag] || 0), 0);
      return { t, score, key: score + (taste?.score(t)||0)*.35 + random() * 1.6 };
    });
    const matched = scored.filter((x) => x.score > 0).sort((a, b) => b.key - a.key);
    const rest = scored.filter((x) => x.score <= 0).sort((a, b) => b.key - a.key);
    const pool = matched.slice();
    const fallback = matched.length < Math.min(8, size);
    if (fallback) pool.push(...rest);
    // не больше 3 треков одного артиста и не подряд
    const picked = [], perArtist = Object.create(null);
    for (const x of pool) {
      if (picked.length >= size) break;
      const a = (x.t.artist || "").toLowerCase();
      if (a && (perArtist[a] || 0) >= 3) continue;
      if (a && picked.length && (picked[picked.length - 1].t.artist || "").toLowerCase() === a) continue;
      picked.push(x); perArtist[a] = (perArtist[a] || 0) + 1;
    }
    for (const x of pool) { if (picked.length >= size) break; if (!picked.includes(x)) picked.push(x); }
    const moodId = answers.mood || "ok";
    return {
      date: dayKey(now), answers, version,
      name: greeting(now.getHours()), sub: SUBS[moodId] || "", hue: HUES[moodId] || 210,
      ids: picked.map((x) => x.t.id), fallback,
    };
  }

  function mount(root, env) {
    let step = 0, answers = {}, timer = null, stored = null;
    const KEY = "zm_daily";
    const load = () => { try { return JSON.parse(env.store.get(KEY) || "null"); } catch (e) { return null; } };
    const saveStored = (d) => { try { env.store.set(KEY, JSON.stringify(d)); } catch (e) { /* ignore */ } };
    const trackMap = () => new Map(env.tracks().map((t) => [t.id, t]));

    function frame(inner) {
      root.replaceChildren();
      root.classList.add("daily");
      const head = el("div", "dly-head");
      head.append(el("h3", null, "Плейлисты дня"));
      root.append(head, inner);
    }
    const swap = (build) => {
      const box = el("div", "dly-body");
      build(box);
      frame(box);
      requestAnimationFrame(() => box.classList.add("in"));
    };

    function intro() {
      swap((box) => {
        const hi = el("div", "dly-intro");
        hi.append(el("div", "dly-greet", greeting(new Date().getHours())));
        hi.append(el("p", "muted", "Ответь на 3 вопроса — соберу плейлист на сегодня."));
        const go = el("button", "btn primary", "Начать");
        go.onclick = () => { step = 0; answers = {}; question(); };
        hi.append(go);
        box.append(hi);
      });
    }

    function question(dir = 1) {
      const q = QUESTIONS[step];
      swap((box) => {
        box.classList.add(dir > 0 ? "from-right" : "from-left");
        const dots = el("div", "dly-dots");
        QUESTIONS.forEach((_, i) => dots.append(el("i", i < step ? "done" : i === step ? "cur" : "")));
        box.append(dots, el("h4", "dly-q", q.title));
        const grid = el("div", "dly-opts");
        q.opts.forEach((o, i) => {
          const b = el("button", "dly-opt" + (answers[q.id] === o.id ? " sel" : ""));
          b.style.setProperty("--i", i);
          const symbol = el("span", "dly-ico"); const art=window.ZmMusicIcons?.image(o.id,"daily");
          if (art) { art.onerror=()=>{symbol.textContent=o.icon;}; symbol.append(art); } else symbol.textContent=o.icon;
          b.append(symbol, el("span", null, o.label));
          b.onclick = async () => {
            answers[q.id] = o.id;
            b.classList.add("sel");
            await sleep(240);
            if (step < QUESTIONS.length - 1) { step++; question(1); } else think();
          };
          grid.append(b);
        });
        box.append(grid);
        if (step > 0) {
          const back = el("button", "btn ghost dly-back", "← Назад");
          back.onclick = () => { step--; question(-1); };
          box.append(back);
        }
      });
    }

    async function think() {
      swap((box) => {
        const t = el("div", "dly-think");
        t.append(el("div", "dly-bars")); for (let i = 0; i < 5; i++) t.firstChild.append(el("i"));
        t.append(el("p", "muted", "Подбираю музыку…"));
        box.append(t);
      });
      await sleep(1100);
      const prev = stored && stored.date === dayKey() ? stored.version : -1;
      result(build(env.tracks(), answers, prev + 1,20,new Date(),{plays:env.plays,liked:env.likes?.()}));
    }

    function result(data) {
      const eligible = new Set(env.tracks().filter(t => !window.ZmPlaybackRules.isSkit(t)).map(t => t.id));
      data = {...data, ids: data.ids.filter(id => eligible.has(id))};
      stored = data; saveStored(data);
      swap((box) => {
        box.style.setProperty("--hue", data.hue);
        const card = el("div", "dly-card");
        card.append(el("div", "dly-date", new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "long" })));
        card.append(el("div", "dly-name", data.name));
        card.append(el("div", "dly-sub", data.sub + " · " + data.ids.length + " треков"));
        const tm = trackMap();
        const list = el("div", "dly-list");
        data.ids.slice(0, 5).forEach((id, i) => {
          const t = tm.get(id);
          if (!t) return;
          const r = el("div", "dly-track");
          r.style.setProperty("--i", i);
          r.append(el("b", null, t.title), el("span", null, t.artist || ""));
          list.append(r);
        });
        if (data.ids.length > 5) list.append(el("div", "dly-more", "и ещё " + (data.ids.length - 5) + "…"));
        card.append(list);
        if (data.fallback) card.append(el("p", "muted dly-note", "Треков с подходящими тегами мало — добавил остальные. Расставь теги в библиотеке, и подборка станет точнее."));
        const row = el("div", "dly-actions");
        const play = el("button", "btn primary", "▶ Слушать");
        play.disabled = !data.ids.length;
        play.onclick = () => env.play(data.ids.filter(id => eligible.has(id)));
        const again = el("button", "btn", "Пересобрать");
        again.onclick = () => result(build(env.tracks(), data.answers, data.version + 1,20,new Date(),{plays:env.plays,liked:env.likes?.()}));
        const redo = el("button", "btn ghost", "Заново");
        redo.onclick = () => { step = 0; answers = {}; question(1); };
        row.append(play, again, redo);
        if (env.save) {
          const sv = el("button", "btn ghost", "В плейлисты");
          sv.disabled = !data.ids.length;
          sv.onclick = () => { env.save(data.name + " · " + new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "short" }), data.ids); sv.textContent = "Сохранено ✓"; sv.disabled = true; };
          row.append(sv);
        }
        card.append(row);
        box.append(card);
      });
    }

    function render() {
      clearTimeout(timer);
      // в 0:00 подборка «протухает» — перерисуем сами
      const next = new Date(); next.setHours(24, 0, 2, 0);
      timer = setTimeout(render, Math.min(next - Date.now(), 2147483000));
      if (!env.tracks().length) return swap((box) => box.append(el("p", "muted", "Добавь треки в библиотеку — и я соберу плейлист дня.")));
      stored = load();
      if (stored && stored.date === dayKey() && stored.ids && stored.ids.length) { answers = stored.answers || {};
        const allowed = new Set(env.tracks().filter(t => !window.ZmPlaybackRules.isSkit(t)).map(t => t.id));
        if (stored.ids.some(id => allowed.has(id))) return result(stored);
      }
      intro();
    }
    render();
    return { refresh: render };
  }

  window.ZmDaily = { mount, build, QUESTIONS, greeting, dayKey };
})();
