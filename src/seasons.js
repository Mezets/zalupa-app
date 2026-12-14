(() => {
  const themes = ["off", "rain", "snow", "halloween", "newyear", "autumn", "summer", "miami"];
  const counts = {rain: 155, snow: 115, halloween: 72, newyear: 125, autumn: 62, summer: 55, miami: 26};
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const random = (min, max) => min + Math.random() * (max - min);
  let state, save, layer, canvas, ctx, particles = [], width, height;
  let compact = false, garlandTop = 8, garlandSlot;
  let musicPulse = 0, library = false;
  let frame = 0, last = 0, pulse = 0, mode = "off";

  function resize() {
    width = layer.clientWidth;
    height = layer.clientHeight;
    const scale = Math.min(devicePixelRatio || 1, library ? .75 : compact ? 1 : 1.5);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function particle() {
    return {x: Math.random(), y: Math.random(), depth: random(0.25, 1),
      phase: random(0, Math.PI * 2), hue: random(0, 1)};
  }

  function drawParticle(p, time, dt) {
    const d = p.depth;
    const swaying = Math.sin(time * 0.0014 + p.phase);
    let speed = 30 + 65 * d;
    let wind = swaying * 14;
    if (mode === "rain") { speed = 450 + 750 * d; wind = -speed * .19; }
    if (mode === "summer" || mode === "halloween" || mode === "miami") speed = -speed * .54;
    p.y = (p.y + speed * dt / Math.max(height, 1) + 1.14) % 1.14;
    p.x = (p.x + wind * dt / Math.max(width, 1) + 1.14) % 1.14;
    const x = (p.x - .07) * width, y = (p.y - .07) * height;
    ctx.save();
    ctx.translate(x, y);
    if (mode !== "rain") {
      const scale = 1 + musicPulse * (.25 + .65 * d);
      ctx.scale(scale, scale);
    }
    ctx.beginPath();
    if (mode === "rain") {
      const length = (10 + 25 * d) * (1 + musicPulse * .9);
      const streak = ctx.createLinearGradient(length * .19, -length, 0, 0);
      streak.addColorStop(0, "transparent");
      streak.addColorStop(1, "rgba(117, 181, 235, " + Math.min(1, d * (.72 + musicPulse * .45)) + ")");
      ctx.strokeStyle = streak;
      ctx.lineWidth = .55 + d + musicPulse * .65;
      ctx.moveTo(length * .19, -length);
      ctx.lineTo(0, 0);
      ctx.stroke();
    } else if (mode === "autumn") {
      ctx.rotate(p.phase + time * .001 * d);
      ctx.scale(4 + d * 6, 3 + Math.abs(swaying) * 4);
      ctx.moveTo(-1, 0);
      ctx.quadraticCurveTo(-.3, -1.4, 1, 0);
      ctx.quadraticCurveTo(.1, 1.15, -1, 0);
      ctx.fillStyle = "hsla(" + (18 + p.hue * 33) + ", 84%, 55%, .72)";
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-1.25, .08);
      ctx.lineTo(.68, 0);
      ctx.lineWidth = .09;
      ctx.strokeStyle = "#702a1f";
      ctx.stroke();
    } else {
      const snow = mode === "snow" || mode === "newyear";
      const summer = mode === "summer";
      if (snow && d > .72 && p.hue > .53) {
        ctx.rotate(p.phase + time * .00035);
        ctx.strokeStyle = "rgba(211, 233, 255, .70)";
        ctx.lineWidth = .8;
        const arm = 4 + 5 * d;
        for (let i = 0; i < 6; i++) {
          ctx.moveTo(0, 0);
          ctx.lineTo(arm, 0);
          ctx.moveTo(arm * .56, 0);
          ctx.lineTo(arm * .83, -arm * .24);
          ctx.moveTo(arm * .56, 0);
          ctx.lineTo(arm * .83, arm * .24);
          ctx.rotate(Math.PI / 3);
        }
        ctx.stroke();
        ctx.restore();
        return;
      }
      if (mode === "halloween" && p.hue > .89) {
        ctx.scale(8 + 6 * d, 4 + 3 * Math.abs(swaying));
        ctx.moveTo(-1, -.4);
        ctx.quadraticCurveTo(-.5, -.55, -.18, .02);
        ctx.lineTo(-.12, -.42);
        ctx.lineTo(0, -.22);
        ctx.lineTo(.12, -.42);
        ctx.lineTo(.18, .02);
        ctx.quadraticCurveTo(.5, -.55, 1, -.4);
        ctx.quadraticCurveTo(.57, -.05, .55, .55);
        ctx.quadraticCurveTo(.26, .16, 0, .7);
        ctx.quadraticCurveTo(-.26, .16, -.55, .55);
        ctx.quadraticCurveTo(-.57, -.05, -1, -.4);
        ctx.fillStyle = "rgba(163, 109, 205, .64)";
        ctx.fill();
        ctx.restore();
        return;
      }
      if (mode === "miami") {
        // тёплая пыль в закатном свете
        ctx.arc(0, 0, .7 + d * 1.8, 0, Math.PI * 2);
        ctx.fillStyle = p.hue > .5 ? "rgba(255, 214, 160, " + (.2 + d * .4) + ")" : "rgba(255, 150, 190, " + (.18 + d * .35) + ")";
        ctx.fill();
        ctx.restore();
        return;
      }
      const radius = summer ? 3 + d * 12 : snow ? .6 + d * 2.5 : .8 + d * 2;
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = snow ? "rgba(214, 235, 255, " + (.24 + d * .64) + ")"
        : summer ? "rgba(61, 198, 205, .13)" : "rgba(255, 137, 64, " + (.18 + d * .54) + ")";
      if (!library && !compact && !summer && d > .72) {
        ctx.shadowColor = snow ? "#76aeff" : "#ff7219";
        ctx.shadowBlur = 8;
      }
      ctx.fill();
      if (summer) {
        ctx.strokeStyle = "rgba(108, 215, 233, .58)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-radius * .24, -radius * .24, radius * .52, 3.5, 4.8);
        ctx.strokeStyle = "rgba(220, 255, 255, .62)";
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawSnowbanks() {
    const depth = Math.min(45, height * .085);
    const snow = ctx.createLinearGradient(0, height - depth, 0, height);
    snow.addColorStop(0, "#ecfaff");
    snow.addColorStop(1, "#82b2db");
    ctx.fillStyle = snow;
    ctx.beginPath();
    ctx.moveTo(0, height - depth * .65);
    ctx.bezierCurveTo(width * .15, height - depth * 1.65, width * .22, height, width * .43, height - depth * .4);
    ctx.bezierCurveTo(width * .62, height - depth * .95, width * .79, height - depth * .05, width, height - depth);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.fill();
  }

  function drawGarland(time) {
    const top = garlandTop;
    const scallops = Math.max(1, Math.round(width / (compact ? 108 : 150)));
    const spacing = width / scallops;
    const colors = ["#ffc263", "#ff747f", "#78dfff", "#8af2b0", "#dda5ff"];
    const y = x => top + 7 + 10 * Math.abs(Math.sin(Math.PI * x / spacing));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, y(0));
    for (let x = 4; x < width; x += 4) ctx.lineTo(x, y(x));
    ctx.lineTo(width, y(width));
    ctx.strokeStyle = "#152d28";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = "#6e987a";
    ctx.lineWidth = 1;
    ctx.stroke();

    const pitch = spacing / 3;
    for (let bulb = 0; bulb < scallops * 3; bulb++) {
      const x = (bulb + .5) * pitch;
      const socketY = y(x);
      const bulbY = socketY + 9;
      const color = colors[bulb % colors.length];
      const brightness = .78 + .14 * Math.sin(time / 650 + bulb * .8) + .25 * musicPulse;
      const radius = 4 + 1.4 * musicPulse;
      const glow = ctx.createRadialGradient(x, bulbY, 0, x, bulbY, 17 + musicPulse * 5);
      glow.addColorStop(0, color + "91");
      glow.addColorStop(1, color + "00");
      ctx.globalAlpha = Math.min(1, brightness);
      ctx.fillStyle = glow;
      ctx.fillRect(x - 23, bulbY - 23, 46, 46);
      ctx.fillStyle = "#385749";
      ctx.fillRect(x - 2.7, socketY, 5.4, 5);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, bulbY, radius, radius * 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff9dd";
      ctx.beginPath();
      ctx.ellipse(x - 1.2, bulbY - 1.5, 1.2, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Майами в духе открытки 80-х: закат над океаном, силуэт города, пальмы, фламинго, чайки.
  let vice = null;
  function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  function skyline(g, rand, baseY, count, minH, maxH, color, windows, store) {
    let x = -10;
    while (x < width + 10) {
      const w = 16 + rand() * 38, h = minH + rand() * (maxH - minH);
      g.fillStyle = color;
      g.fillRect(x, baseY - h, w, h + 4);
      const kind = rand();
      if (kind > .72) { g.fillRect(x + w * .2, baseY - h - h * .12, w * .6, h * .12 + 1); g.fillRect(x + w * .4, baseY - h - h * .26, w * .2, h * .15); }  // ступенчатый ар-деко
      else if (kind > .55) g.fillRect(x + w * .47, baseY - h - 16 - rand() * 14, 1.6, 20);   // антенна
      if (windows) {
        for (let wy = baseY - h + 6; wy < baseY - 6; wy += 7) {
          for (let wx = x + 4; wx < x + w - 4; wx += 6) {
            if (rand() > .8) store.push({x: wx, y: wy, p: rand() * 6.28, c: rand() > .5 ? "255,214,150" : "255,140,190"});
          }
        }
      }
      x += w + (rand() > .7 ? 4 + rand() * 12 : 0);
    }
  }

  function flamingo(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.strokeStyle = "#e45d90";
    g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(-2, 0); g.lineTo(-3, 26); g.moveTo(3, 0); g.lineTo(5, 24); g.stroke();
    g.fillStyle = "#ff7fab";
    g.beginPath(); g.ellipse(0, -4, 13, 8, -.2, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3.2; g.strokeStyle = "#ff7fab"; g.lineCap = "round";
    g.beginPath(); g.moveTo(9, -8); g.bezierCurveTo(22, -14, 14, -30, 22, -36); g.stroke();
    g.fillStyle = "#2a1238";
    g.beginPath(); g.moveTo(21, -39); g.lineTo(30, -34); g.lineTo(22, -33); g.fill();
    g.restore();
  }

  function buildVice() {
    const base = document.createElement("canvas");
    base.width = canvas.width;
    base.height = canvas.height;
    const g = base.getContext("2d");
    const sc = canvas.width / width;
    g.setTransform(sc, 0, 0, sc, 0, 0);
    const rand = seeded(20260);
    const hz = height * (compact ? .56 : .6);
    const sx = width * (compact ? .5 : .64), R = Math.min(width, height) * (compact ? .12 : .08);
    const sky = g.createLinearGradient(0, 0, 0, hz);
    [[0, "#1c1850"], [.3, "#5b2a86"], [.58, "#d4458c"], [.82, "#ff8a63"], [1, "#ffd08a"]].forEach(([o, c]) => sky.addColorStop(o, c));
    g.fillStyle = sky; g.fillRect(0, 0, width, hz + 2);
    const glow = g.createRadialGradient(sx, hz, 0, sx, hz, R * 6);
    glow.addColorStop(0, "rgba(255,226,150,.9)"); glow.addColorStop(.3, "rgba(255,170,110,.45)"); glow.addColorStop(1, "rgba(255,120,120,0)");
    g.fillStyle = glow; g.fillRect(0, 0, width, hz + 2);
    const disc = g.createRadialGradient(sx, hz - R * .1, 0, sx, hz, R);
    disc.addColorStop(0, "#fff8d2"); disc.addColorStop(1, "#ffb04f");
    g.save(); g.beginPath(); g.rect(0, 0, width, hz); g.clip();
    g.fillStyle = disc; g.beginPath(); g.arc(sx, hz - R * .35, R, 0, Math.PI * 2); g.fill(); g.restore();
    const wins = [];
    skyline(g, rand, hz + 2, 0, height * .03, height * .1, "rgba(160,70,150,.55)", false, wins);
    skyline(g, rand, hz + 2, 0, height * .05, height * .2, "#3a1a5e", true, wins);
    const haze = g.createLinearGradient(0, hz - height * .07, 0, hz);
    haze.addColorStop(0, "rgba(255,140,170,0)"); haze.addColorStop(1, "rgba(255,160,150,.45)");
    g.fillStyle = haze; g.fillRect(0, hz - height * .07, width, height * .07 + 2);
    const seaH = height * (compact ? .17 : .2);
    const sea = g.createLinearGradient(0, hz, 0, hz + seaH);
    [[0, "#ff9a7a"], [.35, "#b0458f"], [1, "#2c1c5c"]].forEach(([o, c]) => sea.addColorStop(o, c));
    g.fillStyle = sea; g.fillRect(0, hz, width, seaH);
    const col = g.createLinearGradient(0, hz, 0, hz + seaH);
    col.addColorStop(0, "rgba(255,230,160,.5)"); col.addColorStop(1, "rgba(255,230,160,0)");
    g.fillStyle = col; g.beginPath(); g.moveTo(sx - R * .6, hz); g.lineTo(sx + R * .6, hz); g.lineTo(sx + R * 2.2, hz + seaH); g.lineTo(sx - R * 2.2, hz + seaH); g.fill();
    const sandY = hz + seaH, sandH = height * .06;
    const sand = g.createLinearGradient(0, sandY, 0, sandY + sandH);
    sand.addColorStop(0, "#ffb89c"); sand.addColorStop(1, "#c8658e");
    g.fillStyle = sand; g.fillRect(0, sandY, width, sandH);
    const road = sandY + sandH;
    g.fillStyle = "#170c2a"; g.fillRect(0, road, width, height - road);
    g.fillStyle = "rgba(255,200,140,.55)";
    for (let x = 10; x < width; x += 70) g.fillRect(x, road + (height - road) * .38, 34, 2.4);
    g.fillStyle = "rgba(255,120,170,.5)"; g.fillRect(0, road, width, 2);
    if (!compact) { flamingo(g, width * .78, sandY - 34, 1.1); flamingo(g, width * .82, sandY - 30, .85); }
    vice = {base, w: width, h: height, compact, hz, sx, R, seaH, wins};
  }

  function palm(x, baseY, h, lean, time, phase, color) {
    const topX = x + lean, topY = baseY - h;
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = "round";
    ctx.lineWidth = Math.max(4, h * .045);
    ctx.beginPath(); ctx.moveTo(x, baseY); ctx.quadraticCurveTo(x + lean * .1, baseY - h * .55, topX, topY); ctx.stroke();
    const len = h * .44, sway = Math.sin(time / 1900 + phase) * .05;
    for (const deg of [-176, -152, -128, -104, -80, -56, -32, -8, 14]) {
      const a = deg * Math.PI / 180 + sway;
      const ex = topX + Math.cos(a) * len, ey = topY + Math.sin(a) * len + len * .42;
      ctx.beginPath(); ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * len * .6, topY + Math.sin(a) * len * .6 - len * .32, ex, ey);
      ctx.quadraticCurveTo(topX + Math.cos(a) * len * .55, topY + Math.sin(a) * len * .55 - len * .04, topX, topY + 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(topX, topY + 3, Math.max(3, h * .02), 0, Math.PI * 2); ctx.fill();
  }

  function drawMiami(time) {
    if (!vice || vice.w !== width || vice.h !== height || vice.compact !== compact) buildVice();
    ctx.drawImage(vice.base, 0, 0, width, height);
    const {hz, sx, R, seaH} = vice;
    // длинные облака
    for (let i = 0; i < 6; i++) {
      const cw = 220 + (i * 97) % 260, ch = 10 + (i * 7) % 14;
      const x = ((time / (60 + i * 14) + i * 340) % (width + cw * 2)) - cw, y = hz * (.16 + i * .1);
      const cl = ctx.createLinearGradient(0, y - ch, 0, y + ch);
      cl.addColorStop(0, "rgba(255,200,170,.5)"); cl.addColorStop(1, "rgba(190,70,150,.18)");
      ctx.fillStyle = cl; ctx.beginPath(); ctx.ellipse(x + cw / 2, y, cw / 2, ch, 0, 0, Math.PI * 2); ctx.fill();
    }
    // окна города
    for (const w of vice.wins) {
      const a = .25 + .5 * Math.max(0, Math.sin(time / 1100 + w.p));
      ctx.fillStyle = "rgba(" + w.c + "," + a + ")"; ctx.fillRect(w.x, w.y, 2.4, 2.4);
    }
    // блики солнца на воде
    for (let i = 0; i < 26; i++) {
      const t = i / 26, y = hz + seaH * (.05 + .9 * Math.pow(t, 1.3));
      const w = R * (.5 + 3.4 * t) * (.5 + .5 * Math.sin(time / 420 + i * 2.9));
      const x = sx + Math.sin(time / 800 + i * 1.7) * R * .9 * t;
      ctx.fillStyle = "rgba(255,238,190," + (.22 + .4 * Math.abs(Math.sin(time / 500 + i))) + ")";
      ctx.fillRect(x - w / 2, y, w, 1.4 + t * 2.2);
    }
    // чайки
    ctx.strokeStyle = "#2b1340"; ctx.lineWidth = 1.5; ctx.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const x = ((time / (30 + i * 9) + i * 260) % (width + 120)) - 60, y = hz * (.3 + i * .09) + Math.sin(time / 900 + i) * 8;
      const f = Math.sin(time / 170 + i * 2) * 4;
      ctx.beginPath(); ctx.moveTo(x - 9, y + f); ctx.quadraticCurveTo(x - 4, y - 4, x, y); ctx.quadraticCurveTo(x + 4, y - 4, x + 9, y + f); ctx.stroke();
    }
    const dark = "#1a0a2c";
    palm(width * .05, height * 1.03, height * .62, width * .05, time, 0, dark);
    palm(width * .16, height * 1.03, height * .36, -width * .02, time, 1.7, dark);
    palm(width * .95, height * 1.03, height * .66, -width * .055, time, 3.1, dark);
    if (!compact) palm(width * .86, height * 1.03, height * .34, width * .018, time, 4.4, dark);
  }

  function animate(time) {
    frame = requestAnimationFrame(animate);
    // Limit expensive decorative canvas work while keeping actual music timing independent.
    const playing = !compact && document.body.classList.contains("is-playing");
    const interval = library ? 64 : playing ? 42 : 29;
    if (last && time - last < interval) return;
    if (mode === "newyear" && garlandSlot) garlandTop = garlandSlot.getBoundingClientRect().top;
    const dt = last ? Math.min((time - last) / 1000, .10) : 0;
    last = time;
    ctx.clearRect(0, 0, width, height);
    const step = library ? 3 : playing ? 2 : 1;
    if (mode === "miami") drawMiami(time);
    for (let i = 0; i < particles.length; i += step) drawParticle(particles[i], time, dt);
    if (mode === "snow" || mode === "newyear") drawSnowbanks();
    if (mode === "newyear") drawGarland(time);
    if (pulse && time - pulse > 1200) {
      pulse = 0;
      layer.classList.remove("track-pulse");
    }
  }

  function refresh() {
    if (!state) return;
    const theme = themes.includes(state.settings.season) ? state.settings.season : "off";
    const weather = ["rain", "snow"].includes(state.settings.weatherEffect) ? state.settings.weatherEffect : "off";
    const next = theme === "off" ? weather : theme;
    document.body.dataset.season = theme;   // палитра темы (например, неон-Майами) цепляется за этот атрибут
    const paused = document.hidden || motion.matches || document.body.classList.contains("lite") || document.body.classList.contains("no-motion");
    const nextLibrary = document.body.classList.contains("library-view");
    const qualityChanged = library !== nextLibrary;
    library = nextLibrary;
    if (!paused && next === mode && frame) {
      if (qualityChanged) resize();
      return;
    }
    cancelAnimationFrame(frame);
    frame = last = pulse = 0;
    mode = next;
    layer.classList.remove("track-pulse");
    layer.dataset.effect = mode;
    layer.hidden = paused || mode === "off";
    const showGarland = mode === "newyear" && Boolean(garlandSlot);
    if (garlandSlot) garlandSlot.hidden = !showGarland;
    document.body.classList.toggle("has-garland", showGarland);
    if (layer.hidden || !ctx) return;
    resize();
    particles = Array.from({length: Math.ceil(counts[mode] * (compact ? .45 : 1))}, particle);
    frame = requestAnimationFrame(animate);
  }

  window.ZmSeasons = {
    init(appState, saveFn, options = {}) {
      compact = Boolean(options.compact);
      garlandSlot = document.getElementById("garlandSlot");
      state = appState;
      save = saveFn;
      layer = document.getElementById("seasonLayer");
      canvas = layer.querySelector("canvas");
      ctx = canvas.getContext("2d");
      document.addEventListener("visibilitychange", refresh);
      motion.addEventListener("change", refresh);
      window.addEventListener("resize", () => { if (frame) resize(); });
      refresh();
    },
    set(name) {
      state.settings.season = themes.includes(name) ? name : "off";
      save();
      refresh();
    },
    refresh,
    setMusicPulse(level) {
      musicPulse = Math.max(0, Math.min(1, level));
    },
    trackChanged() {
      if (!frame || mode === "rain" || mode === "snow") return;
      pulse = performance.now();
      layer.classList.remove("track-pulse");
      void layer.offsetWidth;
      layer.classList.add("track-pulse");
    }
  };
})();
