/* Library-only deduplication. No audio files are modified or removed. */
(function (root) {
  'use strict';
  function mergeDuplicates(state, indexes) {
    const tracks = state.tracks;
    if (!Array.isArray(indexes) || indexes.length !== tracks.length ||
        indexes.some((n, i) => !Number.isInteger(n) || n < 0 || n > i || indexes[n] !== n)) return 0;
    const known = new Map(), aliases = new Map(), kept = [];
    const maps = [state.stats, ...Object.values(state.stats?.months || {})].filter(Boolean);
    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      const main = known.get(t.id) || known.get(tracks[indexes[i]].id);
      if (!main) { known.set(t.id, t); kept.push(t); continue; }
      if (main === t) { continue; }
      main.tags = [...new Set([...(main.tags || []), ...(t.tags || [])])];
      for (const key of ['cover', 'album', 'year', 'track', 'feat']) if (!main[key] && t[key]) main[key] = t[key];
      if (t.id === main.id) continue; // Same id already shares counters.
      known.set(t.id, main);
      aliases.set(t.id, main.id);
      for (const stats of maps) for (const field of ['plays', 'secs']) {
        const table = stats[field];
        if (table && Object.hasOwn(table, t.id)) {
          table[main.id] = (Number(table[main.id]) || 0) + (Number(table[t.id]) || 0);
          delete table[t.id];
        }
      }
    }
    if (kept.length === tracks.length) return 0;
    const resolve = id => aliases.get(id) || id;
    for (const pl of state.playlists || []) pl.trackIds = [...new Set((pl.trackIds || []).map(resolve))];
    for (const entry of state.checkins || []) if (aliases.has(entry.trackId)) entry.trackId = resolve(entry.trackId);
    // Retain references from earlier migrations, including check-ins stored by the LAN server.
    const prior = Object.entries(state.trackAliases || {}).map(([id, to]) => [id, resolve(to)]);
    state.trackAliases = Object.fromEntries([...prior, ...aliases]);
    state.tracks = kept;
    return tracks.length - kept.length;
  }
  const normalized = v => String(v ?? '').trim().normalize('NFC').toLowerCase();
  const basename = path => normalized(String(path || '').split(/[\\/]/).pop());
  const hashOf = identity => /^[a-f0-9]{64}$/i.test(identity?.sha256 || '') ? identity.sha256.toLowerCase() : '';
  // Old libraries have no fingerprint. Only a unique, missing-file match with
  // the original filename and matching meaningful metadata is inferred.
  function legacyMatch(old, candidate) {
    if (!basename(old.path) || basename(old.path) !== basename(candidate.path)) return false;
    const title = normalized(old.title), artist = normalized(old.artist);
    if (!title || !artist || ['неизвестный артист', 'unknown artist'].includes(artist)) return false;
    if (title !== normalized(candidate.title) || artist !== normalized(candidate.artist)) return false;
    return ['album', 'year', 'track'].every(k => !normalized(old[k]) || !normalized(candidate[k]) || normalized(old[k]) === normalized(candidate[k]));
  }
  function reconcileFiles(state, inspections, existingCount = state.tracks.length) {
    const tracks = state.tracks;
    if (!Array.isArray(inspections) || inspections.length !== tracks.length ||
        inspections.some((r,i) => !r || r.path !== (tracks[i].path||'') || !['available','missing','unknown'].includes(r.status))) return null;
    const initial = tracks.map(t => ({id:t.id,path:t.path}));
    const indexes = tracks.map((_,i)=>i), hashes = new Map(), liveGroups = new Map();
    let changed = false, relinked = 0, inferred = 0;
    const set = (t,k,v) => {if (JSON.stringify(t[k]) !== JSON.stringify(v)) {t[k]=v;changed=true;}};
    for (let i=0;i<tracks.length;i++) {
      const t=tracks[i], r=inspections[i];
      if (r.status==='available') {
        set(t,'fileMissing',false);
        if (hashOf(r.identity)) set(t,'fileIdentity',r.identity);
        const hash=hashOf(r.identity);
        if (!hash) continue;
        if (!hashes.has(hash)) hashes.set(hash,i);
        const first=hashes.get(hash);
        indexes[i]=first;
        if (!liveGroups.has(first)) liveGroups.set(first,[]);
        liveGroups.get(first).push(i);
      } else if (r.status==='missing') set(t,'fileMissing',true);
    }
    const matches=new Map(), legacyCounts=new Map(), byFilename=new Map();
    for (const [first,members] of liveGroups) for (const j of members) {
      const name=basename(tracks[j].path);
      if (!byFilename.has(name)) byFilename.set(name,new Set());
      byFilename.get(name).add(first);
    }
    for (let i=0;i<tracks.length;i++) {
      if (inspections[i].status!=='missing') continue;
      const t=tracks[i], hash=hashOf(t.fileIdentity);
      if (hash) {
        if (hashes.has(hash)) matches.set(i,{group:hashes.get(hash),legacy:false});
        continue; // Never fall back to tags when actual fingerprints disagree.
      }
      const possible=[...(byFilename.get(basename(t.path))||[])].filter(first=>liveGroups.get(first).some(j=>legacyMatch(t,tracks[j])));
      if (possible.length===1) {
        const group=possible[0];
        matches.set(i,{group,legacy:true});
        legacyCounts.set(group,(legacyCounts.get(group)||0)+1);
      }
    }
    for (const [i,match] of matches) {
      if (match.legacy && legacyCounts.get(match.group)!==1) continue;
      liveGroups.get(match.group).push(i);
      if (match.legacy) inferred++;
    }
    for (const [live,members] of liveGroups) {
      const first=members.reduce((a,b)=>Math.min(a,b)), available=tracks[live], main=tracks[first];
      if (main.path!==available.path) {
        // Keep the original ID, custom metadata and all references. Store the
        // previous path for diagnosis, not as another playable library item.
        if (first<existingCount && inspections[first].status==='missing') relinked++;
        set(main,'previousPath',main.path);
        set(main,'path',available.path);
        set(main,'fileMissing',false);
        set(main,'fileIdentity',available.fileIdentity);
      }
      for (const i of members) indexes[i]=first;
    }
    const merged=mergeDuplicates(state,indexes);
    if (merged) changed=true;
    const resolve=id=>state.trackAliases?.[id]||id;
    if (state.settings?.lastStartupTrack && resolve(state.settings.lastStartupTrack)!==state.settings.lastStartupTrack) {
      state.settings.lastStartupTrack=resolve(state.settings.lastStartupTrack);changed=true;
    }
    const remaining=new Set(state.tracks.map(t=>t.id));
    const added=initial.slice(existingCount).filter(t=>remaining.has(t.id)).length;
    const missing=state.tracks.filter(t=>t.fileMissing).length;
    return {changed:changed||added>0,added,merged,relinked,inferred,missing,initial};
  }
  root.ZmReconcileTrackFiles = reconcileFiles;
  root.ZmMergeDuplicateTracks = mergeDuplicates;
  if (typeof module !== 'undefined') {module.exports = mergeDuplicates; module.exports.reconcileFiles=reconcileFiles;}
})(typeof window !== 'undefined' ? window : globalThis);
