// Aggregated local listening statistics; no network access in this module.
(function (root) {
  function snapshot(tracks, stats) {
    const limit = 1e10;
    const num = n => Number.isFinite(n) && n > 0 ? Math.min(limit, Math.floor(n)) : 0;
    const title = (s, fallback) => String(s || '').replace(/[\x00-\x1f]/g, ' ').trim().slice(0, 200) || fallback;
    const arts = new Map(), heard = [];
    let seconds = 0, plays = 0;
    for (const t of tracks) {
      const p = num(stats?.plays?.[t.id]);
      const raw = stats?.secs?.[t.id];
      const sec = Number.isFinite(raw) && raw > 0 ? Math.min(limit, raw) : 0;
      if (!p && !sec) continue;
      const artist = title(t.artist, 'Неизвестный артист');
      const a = arts.get(artist) || {name:artist, plays:0, seconds:0};
      a.plays += p; a.seconds += sec; arts.set(artist, a);
      heard.push({name:title(t.title, 'Без названия'), artist, plays:p, seconds:sec});
      seconds += sec; plays += p;
    }
    const top = rows => rows.sort((a,b) => b.plays-a.plays || b.seconds-a.seconds).slice(0,10)
      .map(x => ({...x, plays:num(x.plays), seconds:num(x.seconds)}));
    return {seconds:num(seconds), plays:num(plays), library_tracks:num(tracks.length), top_artists:top([...arts.values()]), top_tracks:top(heard)};
  }
  root.ZmListeningSnapshot = snapshot;
  if (typeof module !== 'undefined') module.exports = snapshot;
})(typeof window !== 'undefined' ? window : globalThis);
