// Shared rules for desktop and Android. All listening state is local.
(function (root) {
  const isSkit = track => /(?:^|[^\p{L}\p{N}])(?:skit|скит)(?=$|[^\p{L}\p{N}])/iu.test(String(track?.title || ''));
  const normalize = s => String(s || '').normalize('NFC').trim().toLowerCase();
  const tagGroups = {
    "Настроение": ["Грустный", "Весёлый", "Спокойный", "Энергичный", "Романтичный", "Мрачный", "Мечтательный"],
    "Занятие": ["Фокус", "Спорт", "Ночь", "Дорога", "Вечеринка", "Сон"],
    "Язык": ["Русский", "Английский", "Иностранный", "Без слов"],
    "Жанр": ["Рок", "Поп", "Хип-хоп", "РЭП", "Электроника", "Джаз", "Классика", "Лоу-фай", "Метал", "Инди", "R&B", "Фолк", "Акустика", "Регги", "Кантри", "Латино", "Шансон", "Саундтрек"],
  };
  const byTag = (tracks, tag) => tracks.filter(t => (t.tags || []).some(x => normalize(x) === normalize(tag)));
  function session(id) { return { id, seconds: 0, counted: false, last: null }; }
  function reset(s) { if (s) s.last = null; }
  function sample(s, media, now = performance.now()) {
    if (!s || !media) return { seconds: 0, counted: false };
    const pos = Number(media.currentTime), duration = Number(media.duration);
    if (!Number.isFinite(pos) || media.seeking) { reset(s); return { seconds: 0, counted: false }; }
    const active = !media.paused && !media.ended && media.readyState >= 2;
    const before = s.last;
    s.last = { pos, now, active };
    let seconds = 0;
    if (before?.active) {
      const elapsed = (now - before.now) / 1000, delta = pos - before.pos;
      const rate = Math.abs(Number(media.playbackRate) || 1);
      // A seek/jump is not audio played. A stalled stream makes no progress.
      if (elapsed > 0 && delta > 0 && delta <= elapsed * rate + 0.30) seconds = delta / rate;
    }
    s.seconds += seconds;
    const counted = !s.counted && s.seconds >= 30 - 1e-6 && Number.isFinite(duration) && duration >= 30;
    if (counted) s.counted = true;
    return { seconds, counted };
  }
  // One session per deck; a fading-out deck continues accounting until it stops.
  function attach(media, report) {
    let current = null;
    const tick = () => {
      if (!current) return;
      const r = sample(current, media);
      if (r.seconds || r.counted) report(current.id, r.seconds, r.counted);
    };
    media.addEventListener('timeupdate', tick);
    for (const event of ['pause','ended']) media.addEventListener(event, () => { tick(); reset(current); });
    for (const event of ['seeking','seeked','waiting','stalled','emptied']) media.addEventListener(event, () => reset(current));
    for (const event of ['playing','play']) media.addEventListener(event, () => { reset(current); tick(); });
    return { start(id) { tick(); current = session(id); }, stop() { tick(); current = null; }, tick };
  }
  function toggleDaily(button, mount) {
    const set = open => {
      button.setAttribute('aria-expanded', String(open));
      mount.hidden = !open;
    };
    set(false);
    button.onclick = () => set(mount.hidden);
  }
  const api = {isSkit, byTag, tagGroups, session, reset, sample, attach, toggleDaily};
  root.ZmPlaybackRules = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
