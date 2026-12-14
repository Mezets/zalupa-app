(() => {
  const normalize = (value) => String(value ?? "").normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
  window.ZmSearch = (tracks, query) => {
    const seen = new Set();
    const terms = normalize(query).split(" ");
    return tracks.filter((track) => {
      const title = normalize(track.title);
      const artist = normalize(track.artist);
      const text = title + " " + artist + " " + normalize((track.tags || []).join(" "));
      if (!terms.every((term) => text.includes(term))) return false;
      const key = JSON.stringify(title ? [title, artist] : [track.id]);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
})();
