export function widgetProgress(position, duration) {
  if (!Number.isFinite(position) || !Number.isFinite(duration) || duration <= 0) return 0;
  // Quantize progress to reduce launcher updates.
  return Math.round(Math.max(0, Math.min(1, position / duration)) * 100) * 10;
}
export function widgetQueue(ids, index, lookup, available, limit=5) {
  if (!Array.isArray(ids) || !Number.isInteger(index) || index < 0) return [];
  const seen = new Set([ids[index]]);
  const rows = [];
  for (const id of ids.slice(index + 1)) {
    if (seen.has(id)) continue;
    seen.add(id);
    const t = lookup(id);
    if (!t || !available(t)) continue;
    rows.push(t);
    if (rows.length >= limit) break;
  }
  return rows;
}
export function parseWidgetCommand(value, currentId, blocked) {
  if (blocked || !currentId || typeof value !== "string") return null;
  const match = /^widget:(toggle|play|pause|prev|next|like):([\s\S]+)$/.exec(value);
  return match && match[2] === String(currentId) ? match[1] : null;
}

// Foreground-only YouTube action; never applies a stale launcher tap to another video.
export function parseWidgetOnlineAction(value, currentVideoId, blocked) {
  if (blocked || !currentVideoId || typeof value !== "string") return null;
  const match = /^online:(toggle|prev|next|like):([A-Za-z0-9_-]{11})$/.exec(value);
  return match && match[2] === currentVideoId ? match[1] : null;
}
