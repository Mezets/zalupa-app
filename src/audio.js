// Аудио-движок: два "дека" + кроссфейд (бесшовный переход) + 10-полосный эквалайзер.
const EQ_FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

class Engine {
  constructor() {
    this.ctx = null;
    this._seq = 0;
    this.decks = [];
    this.active = 0;
    this.advanced = false;
    this.xfade = 4;
    this.volume = 0.8;
    this.gains = new Array(10).fill(0);
    // колбэки, задаются приложением
    this.onAdvance = () => false;
    this.canFade = () => true;
    this.onTime = () => {};
    this.onListen = () => {};
    this.onState = () => {};
    this.onStop = () => {};
  }

  init() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = this._curve(this.volume);

    // цепочка эквалайзера
    this.eqIn = this.ctx.createGain();
    let prev = this.eqIn;
    this.filters = EQ_FREQS.map((f, i) => {
      const bq = this.ctx.createBiquadFilter();
      bq.type = i === 0 ? "lowshelf" : i === EQ_FREQS.length - 1 ? "highshelf" : "peaking";
      bq.frequency.value = f;
      bq.Q.value = 1.1;
      bq.gain.value = window.ZmAudioLab.effectiveGains(this.gains,window.ZmAudioLab.eqEnabled())[i];
      prev.connect(bq);
      prev = bq;
      return bq;
    });
    prev.connect(this.master);
    // Лимитер на выходе: даже при +12 дБ на полосах и полной громкости звук не уходит в клиппинг (хрип и перегруз)
    this.limiter = this.ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -3;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.12;
    this.master.connect(this.limiter);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.12;
    this.limiter.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this._preamp(true);
    this.decks = [this._mkDeck(), this._mkDeck()];
    setInterval(() => this._tick(), 100);
  }

  _mkDeck() {
    const el = new Audio();
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    const src = this.ctx.createMediaElementSource(el);
    const g = this.ctx.createGain();
    src.connect(g);
    g.connect(this.eqIn);
    const deck = { el, g, listening: window.ZmPlaybackRules.attach(el, (...args) => this.onListen(...args)) };
    el.addEventListener("play", () => { window.ZmOnline?.stop(); this._emitState(); });
    el.addEventListener("pause", () => this._emitState());
    el.addEventListener("error", () => { if(deck === this.decks[this.active] && window.ZmAudioProviders?.active === "stream") window.ZmAudioProviders.report("Ошибка аудиопотока: проверьте ссылку, формат и CORS."); });
    el.addEventListener("ended", () => {
      if (deck !== this.decks[this.active]) return;
      if (!this.advanced) {
        this.advanced = true;
        if (!this.onAdvance(0)) this.onStop();
      }
    });
    return deck;
  }

  _emitState() {
    const d = this.decks[this.active];
    this.onState(!!d && !d.el.paused);
  }

  _ramp(gainNode, to, seconds) {
    const t = this.ctx.currentTime;
    window.ZmAudioLab.ramp(gainNode.gain,to,t,Math.max(seconds,0.01));
  }

  /** Запустить трек на свободном деке с плавным переходом от текущего. */
  async play(url, fade = 0.3, trackId = null, autoplay = true) {
    const seq = ++this._seq;
    this.init();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    if (seq !== this._seq) return;
    this._cancelTail();
    const old = this.decks[this.active];
    const nxt = this.decks[1 - this.active];

    nxt.seq = seq;
    nxt.trackId = trackId;
    nxt.listening.stop();
    nxt.el.src = url;
    nxt.el.playbackRate = this.playbackRate || 1;
    if (trackId != null) nxt.listening.start(trackId);
    nxt.g.gain.cancelScheduledValues(this.ctx.currentTime);
    nxt.g.gain.value = 0;
    try {
      if(autoplay) await nxt.el.play(); else nxt.el.load();
    } catch (e) {
      if (seq === this._seq) console.error("play failed", e);
      return false;
    }
    if (seq !== this._seq) {
      if (nxt.seq === seq) nxt.el.pause();
      return;
    }
    if(fade>0)this._ramp(nxt.g, 1, fade);else nxt.g.gain.value=1;

    if (old.el.src && !old.el.paused) {
      if(fade<=0){old.g.gain.cancelScheduledValues(this.ctx.currentTime);old.g.gain.value=0;old.el.pause();}else this._ramp(old.g, 0, fade);
      const oldSeq = old.seq;
      setTimeout(() => {
        if (old.seq === oldSeq && old !== this.decks[this.active]) old.el.pause();
      }, fade * 1000 + 60);
    }
    this.active = 1 - this.active;
    this.advanced = false;
    this._emitState();
    return true;
  }

  toggle() {
    if (!this.ctx) return;
    const d = this.decks[this.active];
    if (!d.el.src) return;
    if (d.el.paused) {
      this.ctx.resume();
      d.el.play();
    } else {
      ++this._seq;
      this._cancelTail();
      d.el.pause();
    }
  }

  _cancelTail() {
    if (!this.ctx) return;
    const active=this.decks[this.active];
    for (const deck of this.decks) { deck.g.gain.cancelScheduledValues(this.ctx.currentTime); deck.g.gain.value=deck===active?1:0; if(deck!==active)deck.el.pause(); }
  }

  stop() {
    ++this._seq;
    this._cancelTail();
    this.decks.forEach((d) => { d.listening.stop(); d.el.pause(); });
  }

  seek(frac, roomSync = false) {
    if(globalThis.ZmTogether?.isGuest()&&!roomSync)return;
    if (!this.ctx) return;
    const el = this.decks[this.active].el;
    ++this._seq;
    this._cancelTail();
    if (isFinite(el.duration)) el.currentTime = frac * el.duration;
    this.advanced=false;
  }

  // Громкость идёт по квадратичной кривой (на слух плавнее) и с запасом ~1 дБ до максимума.
  _curve(v) {
    return 0.9 * v * v;
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(this._curve(v), this.ctx.currentTime, 0.02);
  }

  // Предусиление: чем больше подъём на полосах, тем сильнее снижаем сигнал до фильтров, чтобы он не перегружался.
  _preamp(instant) {
    if (!this.eqIn) return;
    const target = window.ZmAudioLab.preamp(window.ZmAudioLab.effectiveGains(this.gains,window.ZmAudioLab.eqEnabled()));
    if (instant) this.eqIn.gain.value = target;
    else this.eqIn.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
  }

  setBand(i, db) {
    this.gains[i] = db;
    if (this.filters) {
      // плавная смена без щелчков («зиппер-шум»)
      this.filters[i].gain.setTargetAtTime(window.ZmAudioLab.effectiveGains(this.gains,window.ZmAudioLab.eqEnabled())[i], this.ctx.currentTime, 0.03);
      this._preamp(false);
    }
  }

  setGains(arr) {
    arr.forEach((g, i) => this.setBand(i, g));
  }

  _tick() {
    if (!this.ctx) return;
    for (const deck of this.decks) deck.listening.tick();
    const el = this.decks[this.active].el;
    if (!el.src) return;
    const dur = el.duration;
    this.onTime(el.currentTime, isFinite(dur) ? dur : 0);
    if (el.paused || this.advanced || !isFinite(dur) || dur <= 0) return;
    const fade = Math.max(0,Math.min(this.xfade, dur / 3));
    if (this.canFade() && fade > 0 && dur - el.currentTime <= fade) {
      this.advanced = true;
      if (!this.onAdvance(fade)) this.advanced=false;
    }
  }
}

window.engine = new Engine();
