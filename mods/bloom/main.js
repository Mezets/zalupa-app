/* Bloom: 3D-роза из символов. Выполняется как функция (zm) => {...}. */
zm.splash({
  render(host, done) {
    const cv = document.createElement("canvas");
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    host.appendChild(cv);
    const cx = cv.getContext("2d");
    let W = 0, H = 0, dead = false;
    const CW = 6, CH = 9, FONT = "bold 9px ui-monospace, Consolas, 'DejaVu Sans Mono', monospace";
    function fit() { W = cv.width = host.clientWidth || innerWidth; H = cv.height = host.clientHeight || innerHeight; }
    fit();

    // --- геометрия розы: кольца лепестков, внутренние сомкнуты, внешние раскрыты ---
    const P = [];       // {x,y,z, tn (слой 0..1), rnd, rr}
    const rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const LAYERS = [3, 4, 5, 6, 7, 8, 9];
    const GOLD = 2.39996;
    let petal = 0;
    LAYERS.forEach((n, k) => {
      const t = k / (LAYERS.length - 1);
      const Rk = 0.16 + 0.34 * t, Hk = 1.35 - 0.55 * t, flare = -0.12 + 0.5 * Math.pow(t, 1.5);
      const half = (Math.PI / n) * (1.35 + 0.3 * (1 - t));
      for (let q = 0; q < n; q++, petal++) {
        const ac = petal * GOLD + k * 0.7, pr = rnd();
        const NU = 46, NV = 34;
        for (let iu = 0; iu < NU; iu++) {
          const u = -1 + (2 * (iu + 0.5)) / NU;
          const vmax = 1 - 0.28 * u * u;                           // скруглённый верх лепестка
          for (let iv = 0; iv < NV; iv++) {
            const v = ((iv + 0.5) / NV) * vmax;
            const env = Math.min(1, 0.3 + 1.3 * v) * (1 - 0.25 * Math.pow(v, 5));
            const ang = ac + u * half * env;
            const rim = Math.pow(v, 3);
            const rho = Rk * (0.55 + 0.45 * v) + flare * rim + 0.045 * t * Math.sin(u * Math.PI * 1.5) * rim;
            const h = Hk * Math.sin(v * Math.PI * 0.47) - 0.18 * t * rim;
            P.push({x: rho * Math.cos(ang), y: rho * Math.sin(ang), z: h - 0.55, nx: 0, ny: 0, nz: 1, r: v, tn: t, pr, v, rnd: rnd(), rr: rnd(), rad: rho});
          }
        }
      }
    });

    const RAMP = " .,:;-=+*#%@";
    const ease = (k) => (k < 0 ? 0 : k > 1 ? 1 : k * k * k * (k * (6 * k - 15) + 10));   // smootherstep: мягкий старт и финиш
    const T_DOT = 0.6, T_BLOOM = 3.4, T_SPIN = 4.9, T_END = 6.7;
    let t0 = performance.now();
    host.addEventListener("click", () => { const t = (performance.now() - t0) / 1000; if (t < T_SPIN) t0 = performance.now() - T_SPIN * 1000; else t0 = performance.now() - T_END * 1000; });

    const pxs = new Float32Array(P.length), pys = new Float32Array(P.length), pks = new Float32Array(P.length), pds = new Float32Array(P.length);
    const dis0 = (t) => ease((t - T_SPIN) / (T_END - T_SPIN));
    function frame() {
      if (dead) return;
      const t = (performance.now() - t0) / 1000;
      const tNow = (performance.now() - t0) / 1000;
      // не стираем кадр целиком: лёгкий шлейф сглаживает мерцание символов и даёт плавность
      cx.globalAlpha = tNow > T_SPIN ? 0.28 : 0.62;
      cx.fillStyle = "#07040a"; cx.fillRect(0, 0, W, H);
      cx.globalAlpha = 1;
      const midx = W / 2, midy = H / 2, S = Math.min(W, H) * 0.4;
      const cols = Math.ceil(W / CW), rows = Math.ceil(H / CH);
      // стартовая точка с мягким свечением
      const dotA = t < T_DOT ? 1 : Math.max(0, 1 - (t - T_DOT) / 0.5);
      if (dotA > 0 || t > T_END - 0.6) {
        const gl = cx.createRadialGradient(midx, midy, 0, midx, midy, 70);
        const a = t < T_DOT ? 0.35 + 0.4 * ease(t / T_DOT) : dotA * 0.35;
        gl.addColorStop(0, "rgba(255,225,235," + a + ")"); gl.addColorStop(1, "rgba(255,105,160,0)");
        cx.fillStyle = gl; cx.fillRect(midx - 80, midy - 80, 160, 160);
      }
      const g = ease((t - T_DOT) / (T_BLOOM - T_DOT));
      if (g > 0 && dis0(t) < 1) {                         // мягкое розовое свечение за цветком
        const gl2 = cx.createRadialGradient(midx, midy, 0, midx, midy, S * 1.5);
        const ga = 0.16 * g * (1 - dis0(t));
        gl2.addColorStop(0, "rgba(255,90,160," + ga + ")"); gl2.addColorStop(1, "rgba(255,90,160,0)");
        cx.fillStyle = gl2; cx.fillRect(0, 0, W, H);
      }
      const dis = ease((t - T_SPIN) / (T_END - T_SPIN));   // 0..1 рассыпание
      const spin = 0.3 + (t - T_DOT) * 0.55 + 1.1 * g;
      const tilt = -0.5 + 0.06 * Math.sin(t * 0.8);
      const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
      const zb = new Float32Array(cols * rows).fill(-1e9), sh = new Float32Array(cols * rows), hue = new Float32Array(cols * rows), kind = new Uint8Array(cols * rows), rnds = new Float32Array(cols * rows), lays = new Float32Array(cols * rows);
      const scale = S * (0.4 + 0.6 * g);
      const lx = -0.45, ly = -0.55, lz = 0.7;
      let np = 0;
      if (g > 0) for (let k = 0; k < P.length; k++) {
        const p = P[k];
        const f = ease(g * 1.5 - p.tn * 0.9);                         // слои вырастают из центра по очереди
        if (f < 0.02) continue;
        const open = ease(g * 1.35 - p.tn * 0.55);                    // внешние лепестки раскрываются позже
        const sp = f * (0.6 + 0.4 * open);
        let x = p.x * sp, y = p.y * sp, z = p.z * f * (0.8 + 0.2 * open);
        // поворот: вокруг вертикали, потом наклон к зрителю
        let x1 = x * cs + y * sn, y1 = -x * sn + y * cs, z1 = z;
        let y2 = y1 * ct - z1 * st, z2 = y1 * st + z1 * ct, x2 = x1;
        let nx = p.nx * cs + p.ny * sn, ny = -p.nx * sn + p.ny * cs, nz = p.nz;
        let ny2 = ny * ct - nz * st, nz2 = ny * st + nz * ct;
        let px = x2, py = y2, pz = z2, a = 1;
        let chr = 0, dsv = 0;
        if (dis > 0) {
          const delay = (p.rr * 0.45), d = Math.max(0, Math.min(1, (dis - delay) / (1 - delay)));
          if (d > 0) {
            if (p.rnd < d * 0.85) continue;                          // часть точек испаряется
            const dd = d * d * (0.4 + p.rr * 1.6);
            px += dd * (1.4 + p.rnd) + Math.sin(p.rr * 40 + t * 3) * 0.06 * d;
            py += dd * (-0.35 + (p.rnd - 0.5) * 0.9) - d * 0.25;
            pz += (p.rr - 0.5) * d;
            chr = 1; dsv = d;
          }
        }
        if (chr) {                                                   // частицы рисуем точно по пикселям, а не по сетке символов
          if (np < pxs.length) { pxs[np] = midx + px * scale; pys[np] = midy - py * scale; pks[np] = p.rnd; pds[np++] = dsv; }
          continue;
        }
        const sx = Math.round((midx + px * scale) / CW), sy = Math.round((midy - py * scale) / CH);
        if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) continue;
        const idx = sy * cols + sx;
        if (pz <= zb[idx]) continue;
        zb[idx] = pz;
                sh[idx] = 0.5;
        hue[idx] = p.pr * 0.55 + p.r * 0.45;
        rnds[idx] = p.rnd; lays[idx] = p.tn;
        kind[idx] = chr;
      }
      // освещение по глубине соседних ячеек: видны края и складки лепестков
      const cwW = CW / scale, chW = CH / scale;
      const out = new Float32Array(zb.length);
      for (let yy = 0; yy < rows; yy++) for (let xx = 0; xx < cols; xx++) {
        const idx = yy * cols + xx;
        if (zb[idx] <= -1e8 || kind[idx]) { out[idx] = sh[idx]; continue; }
        const z0 = zb[idx];
        const zl = xx > 0 && zb[idx - 1] > -1e8 ? zb[idx - 1] : z0, zr = xx < cols - 1 && zb[idx + 1] > -1e8 ? zb[idx + 1] : z0;
        const zu = yy > 0 && zb[idx - cols] > -1e8 ? zb[idx - cols] : z0, zd = yy < rows - 1 && zb[idx + cols] > -1e8 ? zb[idx + cols] : z0;
        const gx = (zr - zl) / (2 * cwW), gy = (zd - zu) / (2 * chW);
        const inv = 1 / Math.hypot(gx, gy, 1);
        const lam = Math.max(0, (-gx * lx + -gy * ly * -1 + lz) * inv * 0.9);       // свет сверху-слева
        const ridge = Math.max(zl - z0, zr - z0, zu - z0, zd - z0);                  // ячейка в «тени» соседа
        const depth = Math.max(0, Math.min(1, (z0 + 0.9) / 1.8));
        out[idx] = Math.max(0.14, Math.min(1, 0.22 + 0.45 * lam + 0.3 * depth - Math.min(0.55, ridge * 9) + 0.34 * hue[idx]));
      }
      sh.set(out);
      for (let i = 0; i < np; i++) {                               // золотисто-розовые частицы с затуханием
        const k = pks[i], a = Math.max(0, 1 - pds[i] * 0.75);
        cx.fillStyle = k > 0.7 ? "rgba(255,200,95," + (a * 0.55).toFixed(2) + ")" : "rgba(255,125,165," + (a * 0.6).toFixed(2) + ")";
        const sz = k > 0.8 ? 2.2 : 1.5;
        cx.fillRect(pxs[i], pys[i], sz, sz);
      }
      cx.font = FONT; cx.textBaseline = "top";
      const NB = 12, NL = 6, bucket = new Array(NB * NL + 2);
      for (let i = 0; i < bucket.length; i++) bucket[i] = [];
      for (let idx = 0; idx < zb.length; idx++) {
        if (zb[idx] <= -1e8) continue;
        if (kind[idx]) { bucket[NB * NL + (rnds[idx] > 0.6 ? 1 : 0)].push(idx); continue; }
        const sb = Math.max(0, Math.min(NB - 1, Math.floor(sh[idx] * NB))), lb = Math.max(0, Math.min(NL - 1, Math.round(lays[idx] * (NL - 1))));
        bucket[lb * NB + sb].push(idx);
      }
      for (let bi = 0; bi < bucket.length; bi++) {
        const list = bucket[bi];
        if (!list.length) continue;
        let col;
        if (bi >= NB * NL) col = bi === NB * NL ? "rgb(255,196,90)" : "rgb(255,120,150)";
        else {
          const lb = Math.floor(bi / NB), s = ((bi % NB) + 0.5) / NB, lt = lb / (NL - 1);
          // слой: внутри насыщенный розово-малиновый, снаружи светлее и нежнее
          const br = 232 + 23 * lt, bg = 40 + 120 * lt, bb = 150 + 50 * lt, k = 0.3 + 0.7 * s, w = Math.max(0, s - 0.75) * 1.6;
          col = "rgb(" + Math.round(Math.min(255, br * k + 255 * w)) + "," + Math.round(Math.min(255, bg * k + 255 * w)) + "," + Math.round(Math.min(255, bb * k + 255 * w)) + ")";
        }
        cx.fillStyle = col;
        for (const idx of list) {
          const ch = bi >= NB * NL ? (rnds[idx] > 0.5 ? "." : "·") : RAMP[Math.max(3, Math.min(RAMP.length - 1, Math.round(sh[idx] * (RAMP.length - 1))))];
          cx.fillText(ch, (idx % cols) * CW, Math.floor(idx / cols) * CH);
        }
      }
      if (t >= T_END) { finish(); return; }
      raf = requestAnimationFrame(frame);
    }
    let raf = requestAnimationFrame(frame), finished = false;
    function finish() { if (finished) return; finished = true; dead = true; cancelAnimationFrame(raf); done(); }
    window.addEventListener("resize", fit);
    return () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener("resize", fit); cv.remove(); };
  }
});

/* Лепестки, медленно падающие поверх интерфейса. Запускаются, когда приложение показано. */
zm.on("ready", () => {
  if (document.querySelector(".bloom-rain")) return;
  const cv = document.createElement("canvas");
  cv.className = "bloom-rain";
  document.body.appendChild(cv);
  const cx = cv.getContext("2d");
  let W = 0, H = 0;
  const fit = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  fit(); addEventListener("resize", fit);
  const COLORS = ["#ff8fbc", "#ff5f9e", "#e6399b", "#ffc2da", "#ff7ab0"];
  const N = Math.max(10, Math.min(26, Math.round(innerWidth / 70)));
  const mk = (top) => ({x: Math.random() * W, y: top ? -20 - Math.random() * H * 0.5 : Math.random() * H, s: 5 + Math.random() * 9, vy: 14 + Math.random() * 26, sw: Math.random() * 6, ph: Math.random() * 6.28, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 1.4, c: COLORS[(Math.random() * COLORS.length) | 0], a: 0.18 + Math.random() * 0.3});
  const ps = Array.from({length: N}, () => mk(false));
  let last = performance.now();
  function loop(now) {
    if (!document.body.classList.contains("mod-bloom")) { cv.remove(); removeEventListener("resize", fit); return; }   // мод выключили
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!document.hidden && !document.body.classList.contains("lite")) {
      cx.clearRect(0, 0, W, H);
      for (const p of ps) {
        p.y += p.vy * dt; p.ph += dt * 0.9; p.rot += p.vr * dt;
        p.x += Math.sin(p.ph) * 18 * dt * (0.5 + p.sw / 6);
        if (p.y > H + 20) Object.assign(p, mk(true), {x: Math.random() * W});
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.scale(1, 0.62 + 0.38 * Math.sin(p.ph * 1.3));
        cx.globalAlpha = p.a; cx.fillStyle = p.c;
        cx.beginPath(); cx.moveTo(0, -p.s); cx.bezierCurveTo(p.s * 0.9, -p.s * 0.5, p.s * 0.7, p.s * 0.7, 0, p.s); cx.bezierCurveTo(-p.s * 0.7, p.s * 0.7, -p.s * 0.9, -p.s * 0.5, 0, -p.s); cx.fill();
        cx.restore();
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
