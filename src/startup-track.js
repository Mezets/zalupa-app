// Выбор первого трека без запуска аудио. Случайный старт, без повтора при наличии альтернатив.
(function (root) {
  function startupQueue(ids, previous, canPlay = () => true, random = Math.random) {
    const queue = [...new Set(ids)];
    const available = queue.filter(canPlay);
    if (!available.length) return { queue, first: null };
    const alternatives = available.filter(id => id !== previous);
    const pool = alternatives.length ? alternatives : available;
    const first = pool[Math.floor(random() * pool.length)];
    const index = queue.indexOf(first);
    return { queue: [...queue.slice(index), ...queue.slice(0, index)], first };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = startupQueue;
  else root.ZmStartupQueue = startupQueue;
})(typeof window !== "undefined" ? window : globalThis);
