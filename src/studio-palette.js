/* Shared cover palette for the Windows and Android players. */
(function (root) {
  function extract(pixels) {
    const bins = new Map(), sum = [0, 0, 0];
    let total = 0;
    for (let i = 0; i + 3 < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]];
      const key = rgb.map(v => v >> 5).join(',');
      const bin = bins.get(key) || { sum: [0, 0, 0], count: 0 };
      rgb.forEach((v, k) => { bin.sum[k] += v; sum[k] += v; });
      bin.count++; total++;
      bins.set(key, bin);
    }
    if (!total) return null;
    const colors = [...bins.values()].map(bin => {
      const rgb = bin.sum.map(v => Math.round(v / bin.count));
      const chroma = Math.max(...rgb) - Math.min(...rgb);
      return { rgb, weight: bin.count * (1 + chroma / 96) };
    }).sort((a, b) => b.weight - a.weight);
    const primary = colors[0].rgb;
    const secondary = colors.find(c => Math.hypot(...c.rgb.map((v, k) => v - primary[k])) > 68)?.rgb || primary;
    const [r, g, b] = sum.map(v => v / total / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const h = !d ? 0 : (max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    return { primary, secondary, hue: (Math.round(h * 60) + 360) % 360 };
  }

  // Android: interpolate opacity of already-painted layers, not inherited colors.
  // Only the latest pending cover is retained during a transition.
  function createMobileBackdrop(doc) {
    const host = doc.querySelector?.('.studio-light');
    if (!host) return null;
    const win = doc.defaultView;
    const fallback = { primary: [75,119,165], secondary: [109,88,143] };
    const layers = Array.from({length:2}, () => {
      const node = doc.createElement('div');
      node.className = 'mobile-palette-layer';
      for (let i=0;i<3;i++) node.appendChild(doc.createElement('i'));
      node.hidden = true;
      host.appendChild(node);
      return node;
    });
    const keyOf = p => `${p.primary.join(',')}/${p.secondary.join(',')}`;
    const paint = (node,p) => {
      node.style.setProperty('--mobile-cover-a',p.primary.join(' '));
      node.style.setProperty('--mobile-cover-b',p.secondary.join(' '));
    };
    const reduced = () => doc.body?.classList.contains('lite') || doc.body?.classList.contains('no-motion') || win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let front = 0, currentKey = keyOf(fallback), pending = null, anim = null;
    paint(layers[0],fallback);
    layers[0].hidden=false;
    layers[0].style.opacity='1';
    host.classList.add('mobile-palette-ready');
    function submit(p) {
      p = p || fallback;
      if (anim) { pending=p; return; }
      const key=keyOf(p);
      if (key===currentKey) return;
      const old=layers[front], next=layers[1-front];
      paint(next,p);
      old.style.zIndex='0'; next.style.zIndex='1';
      next.hidden=false;
      next.style.opacity='0';
      const finish=()=>{
        next.style.opacity='1'; old.hidden=true; old.style.opacity='0';
        const done=anim; anim=null;
        if(done) { done.onfinish=null; done.oncancel=null; done.cancel(); }
        front=1-front; currentKey=key;
        host.classList.remove('mobile-palette-fading');
        const queued=pending; pending=null;
        if(queued) submit(queued);
      };
      if (reduced() || doc.hidden || typeof next.animate!=='function') { finish(); return; }
      host.classList.add('mobile-palette-fading');
      anim=next.animate([{opacity:0},{opacity:1}],{duration:480,easing:'ease-in-out',fill:'both'});
      anim.onfinish=finish; anim.oncancel=finish;
    }
    return { submit, clearPending:()=>{pending=null;} };
  }

  function createController(doc, ImageType, now = Date.now) {
    const el = doc.documentElement, style = el.style;
    let current, revision, generation = 0, status = 'empty', failedAt = 0, palette = null;
    const mobile = el.dataset.zmPlatform === 'android';
    const backdrop = mobile ? createMobileBackdrop(doc) : null;
    const cache = new Map();
    const win = doc.defaultView;
    function defer(fn) {
      if (!mobile || !win) return fn();
      // Do not sample pixels in the same frame as the swipe/cover layout.
      if (win.requestIdleCallback) return win.requestIdleCallback(fn,{timeout:220});
      if (win.requestAnimationFrame && !doc.hidden) return win.requestAnimationFrame(()=>win.requestAnimationFrame(fn));
      return win.setTimeout(fn,0);
    }
    function apply(p) {
      palette=p;
      backdrop?.submit(p);
      style.setProperty('--cover-primary',p.primary.join(' '));
      style.setProperty('--cover-secondary',p.secondary.join(' '));
      refreshTheme(); status='ready';
    }
    const reset = () => {
      palette = null;
      backdrop?.submit(null);
      ['--cover-primary', '--cover-secondary', '--orb1', '--orb2', '--orb3'].forEach(v => style.removeProperty(v));
    };
    function refreshTheme() {
      if (!palette) return;
      const h = palette.hue, light = el.dataset.theme === 'light';
      style.setProperty('--orb1', `hsl(${h} 42% ${light ? 80 : 34}%)`);
      style.setProperty('--orb2', `hsl(${(h + 40) % 360} 36% ${light ? 72 : 24}%)`);
      style.setProperty('--orb3', `hsl(${(h + 320) % 360} 38% ${light ? 76 : 42}%)`);
    }
    function update(url, rev = '') {
      url = url || null;
      if (current === url && revision === rev && (status !== 'failed' || now() - failedAt < 5000)) return;
      current = url; revision = rev;
      const seq = ++generation;
      backdrop?.clearPending();
      status = url ? 'loading' : 'empty';
      // Hold the previous palette while the next artwork is decoded.
      if (!url) { reset(); return; }
      const cacheKey = mobile ? JSON.stringify([url,rev]) : null;
      if (mobile && cache.has(cacheKey)) {
        const cached=cache.get(cacheKey);
        cache.delete(cacheKey); cache.set(cacheKey,cached);
        defer(()=>{if(seq===generation) apply(cached);});
        return;
      }
      const img = new ImageType();
      img.crossOrigin = 'anonymous';
      const fail = () => {
        if (seq !== generation) return;
        reset(); status = 'failed'; failedAt = now();
      };
      img.onerror = fail;
      img.onload = () => defer(() => {
        if (seq !== generation) return;
        try {
          const canvas = doc.createElement('canvas');
          canvas.width = canvas.height = 32;
          const ctx = canvas.getContext('2d', mobile ? {willReadFrequently:true} : undefined);
          ctx.drawImage(img, 0, 0, 32, 32);
          const result = extract(ctx.getImageData(0, 0, 32, 32).data);
          if (!result) return fail();
          if(mobile) {
            cache.set(cacheKey,result);
            if(cache.size>48) cache.delete(cache.keys().next().value);
          }
          apply(result);
        } catch (_) { fail(); }
      });
      img.src = url;
    }
    return { update, refreshTheme };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { extract, createController, createMobileBackdrop };
  function withOnlineSource(controller) {
    let local = [null, ''], online = false;
    return {
      update(url, rev = '') { local = [url, rev]; if (!online) controller.update(url, rev); },
      onlineArtwork(url, rev = '') { online = true; controller.update(url, rev); },
      endOnline() { if (online) { online = false; controller.update(...local); } },
      refreshTheme: controller.refreshTheme
    };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports.withOnlineSource = withOnlineSource;
  if (root && root.document) root.ZmCoverTint = Object.assign(withOnlineSource(createController(root.document, root.Image)), { extract });
})(typeof window !== 'undefined' ? window : null);
