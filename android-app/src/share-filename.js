// The folder may be unique; the shared file itself must retain a readable name.
export function shareFilename(track, extension) {
  const clean = (s, fallback) => {
    const name = String(s || "").normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "_").replace(/\s+/gu, " ").trim().replace(/[. ]+$/g, "");
    return name || fallback;
  };
  const ext = String(extension || "mp3").replace(/[^a-z0-9]/gi, "").slice(0,10) || "mp3";
  const title = clean(track?.title, "Track"), artist = clean(track?.artist, "");
  const name = artist ? `${artist} - ${title}` : title;
  // Use a conservative UTF-8 byte budget for common filesystems, keep the extension intact.
  const enc = new TextEncoder(); let stem = "", bytes=0;
  for (const ch of name) { const n=enc.encode(ch).length; if(bytes+n>200)break; stem+=ch; bytes+=n; }
  return (stem.replace(/[. ]+$/g, "") || "Track") + "." + ext;
}
