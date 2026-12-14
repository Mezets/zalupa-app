// Автоподбор тегов: анализ звука + жанр из тегов файла. Версия алгоритма 2.
//
// Что измеряем (по трём кускам трека по 20 секунд):
//  - темп (BPM) и чёткость ритма; плотность ударов (атак в секунду)
//  - громкость и динамический размах (у спокойной музыки размах больше)
//  - яркость (спектральный центроид), «шумность» (flatness), долю баса, активность спектра (flux)
//  - лад: мажор или минор (хромаграмма + профили Крумхансл-Кесслер) — главный признак «светлая/грустная»
// Теги настроения ставятся ОТНОСИТЕЛЬНО вашей библиотеки: сравниваем трек с остальными, а не с фиксированными
// порогами. Поэтому у ровно отмастеренной музыки спокойное всё равно отделяется от бодрого.
// Это эвристика: смысла слов она не понимает, результат можно поправить вручную.

const AN_VERSION = 2;
let _anCtx = null;

function srcUrl(src) {
  return TAURI && src && !src.startsWith("blob:") ? TAURI.core.convertFileSrc(src) : src;
}

// ---------- БПФ ----------
const _fftCache = {};
function fftPlan(n) {
  if (_fftCache[n]) return _fftCache[n];
  const levels = Math.log2(n) | 0;
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < levels; b++) r |= ((i >> b) & 1) << (levels - 1 - b); rev[i] = r; }
  const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  const win = new Float32Array(n);
  for (let i = 0; i < n; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  return (_fftCache[n] = { n, rev, cos, sin, win, re: new Float32Array(n), im: new Float32Array(n) });
}
/** Амплитудный спектр окна x[o..o+n) -> Float32Array(n/2). */
function magSpectrum(x, o, plan, out) {
  const { n, rev, cos, sin, win, re, im } = plan;
  for (let i = 0; i < n; i++) { re[rev[i]] = x[o + i] * win[i]; im[rev[i]] = 0; }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = i, k = 0; j < i + half; j++, k += step) {
        const l = j + half;
        const tr = re[l] * cos[k] + im[l] * sin[k];
        const ti = -re[l] * sin[k] + im[l] * cos[k];
        re[l] = re[j] - tr; im[l] = im[j] - ti;
        re[j] += tr; im[j] += ti;
      }
    }
  }
  for (let i = 0; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]);
  return out;
}

// профили лада (Krumhansl-Kessler)
const KEY_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KEY_MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function corr(a, b) {
  let ma = 0, mb = 0; for (let i = 0; i < 12; i++) { ma += a[i]; mb += b[i]; } ma /= 12; mb /= 12;
  let n = 0, da = 0, db = 0;
  for (let i = 0; i < 12; i++) { const x = a[i] - ma, y = b[i] - mb; n += x * y; da += x * x; db += y * y; }
  return da && db ? n / Math.sqrt(da * db) : 0;
}

/** Чистая функция: признаки из моно-сигнала. Работает и без браузера (для проверки). */
function featuresFromSamples(full, sr) {
  const segSec = 20, segLen = Math.min(full.length, Math.floor(segSec * sr));
  if (full.length < sr * 8) return null;
  const starts = full.length < segLen * 3 ? [Math.max(0, Math.floor((full.length - segLen) / 2))]
    : [0.18, 0.45, 0.72].map((p) => Math.min(full.length - segLen, Math.floor(full.length * p)));
  const N = 1024, HOP = 512, plan = fftPlan(N), mag = new Float32Array(N / 2), prev = new Float32Array(N / 2);
  const binHz = sr / N;
  const loB = Math.max(1, Math.floor(150 / binHz)), brB = Math.floor(2000 / binHz);
  const fps = sr / HOP;
  const minLag = Math.floor((fps * 60) / 180), maxLag = Math.ceil((fps * 60) / 60);
  const ac = new Float64Array(maxLag + 1);
  const rmsAll = [], fluxAll = [];
  let centSum = 0, flatSum = 0, lowSum = 0, frames = 0, onsetCount = 0, onsetSec = 0, beatSum = 0, beatN = 0;

  for (const st of starts) {
    const x = full.subarray(st, st + segLen);
    const n = Math.floor((x.length - N) / HOP);
    if (n < 100) continue;
    const flux = new Float32Array(n);
    prev.fill(0);
    for (let f = 0; f < n; f++) {
      magSpectrum(x, f * HOP, plan, mag);
      let tot = 0, wc = 0, lo = 0, fl = 0, logSum = 0, cnt = 0, e2 = 0;
      for (let i = 1; i < N / 2; i++) {
        const m = mag[i]; tot += m; wc += m * i * binHz; e2 += m * m;
        if (i <= loB) lo += m;
        const d = m - prev[i]; if (d > 0 && i <= brB * 2) fl += d;
        if (i < N / 4) { logSum += Math.log(m + 1e-9); cnt++; }
        prev[i] = m;
      }
      let ts = 0; const fo = f * HOP; for (let i = 0; i < N; i++) { const v = x[fo + i]; ts += v * v; }
      rmsAll.push(Math.sqrt(ts / N));
      flux[f] = tot > 1e-6 ? fl / tot : 0;           // относительный (не зависит от громкости)
      if (tot > 1e-6) {
        centSum += wc / tot; lowSum += lo / tot;
        flatSum += Math.exp(logSum / cnt) / (tot / (N / 4) + 1e-9);
        frames++;
      }
    }
    // атаки: пики потока выше адаптивного порога
    let mean = 0; for (let i = 0; i < n; i++) mean += flux[i]; mean /= n;
    let sd = 0; for (let i = 0; i < n; i++) sd += (flux[i] - mean) ** 2; sd = Math.sqrt(sd / n);
    for (let i = 2; i < n - 2; i++) {
      if (flux[i] > mean + 0.9 * sd && flux[i] >= flux[i - 1] && flux[i] > flux[i + 1] && flux[i] > flux[i - 2] && flux[i] >= flux[i + 2]) { onsetCount++; i += 3; }
    }
    onsetSec += n / fps;
    fluxAll.push(mean);
    // темп: автокорреляция огибающей атак
    const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = flux[i] - mean;
    let r0 = 0; for (let i = 0; i < n; i++) r0 += o[i] * o[i];
    for (let L = minLag; L <= maxLag; L++) { let r = 0; for (let i = 0; i + L < n; i++) r += o[i] * o[i + L]; ac[L] += r; if (r0 > 0) { beatSum = Math.max(beatSum, r / r0); } }
    beatN++;
  }
  if (!frames) return null;

  // темп из суммарной автокорреляции, с лёгким предпочтением 90–140
  let best = -1e18, bestLag = minLag;
  for (let L = minLag; L <= maxLag; L++) {
    const bpmL = (60 * fps) / L, prior = Math.exp(-0.5 * ((Math.log2(bpmL / 112)) / 0.7) ** 2);
    const v = ac[L] * (0.6 + 0.4 * prior);
    if (v > best) { best = v; bestLag = L; }
  }
  let bpm = (60 * fps) / bestLag;
  while (bpm < 70) bpm *= 2;
  while (bpm > 180) bpm /= 2;

  // громкость и динамика (дБ)
  const db = rmsAll.filter((v) => v > 1e-5).map((v) => 20 * Math.log10(v)).sort((a, b) => a - b);
  if (db.length < 50) return null;
  const q = (p) => db[Math.min(db.length - 1, Math.floor(p * db.length))];
  const loud = q(0.7), dyn = q(0.95) - q(0.15);

  // лад: хромаграмма на длинных окнах
  const CN = 4096, cplan = fftPlan(CN), cmag = new Float32Array(CN / 2), chroma = new Float64Array(12);
  const cbin = sr / CN;
  for (const st of starts) {
    for (let o = st; o + CN <= st + segLen; o += CN) {
      magSpectrum(full, o, cplan, cmag);
      for (let i = Math.ceil(65 / cbin); i < Math.min(CN / 2, Math.floor(2100 / cbin)); i++) {
        const midi = 69 + 12 * Math.log2((i * cbin) / 440);
        chroma[((Math.round(midi) % 12) + 12) % 12] += Math.log1p(cmag[i] * 8) * (midi < 55 ? 2 : 1);
      }
    }
  }
  let bMaj = -2, bMin = -2;
  for (let k = 0; k < 12; k++) {
    const rot = (p) => p.map((_, i) => p[(i - k + 12) % 12]);
    bMaj = Math.max(bMaj, corr(chroma, rot(KEY_MAJ)));
    bMin = Math.max(bMin, corr(chroma, rot(KEY_MIN)));
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return {
    v: AN_VERSION,
    bpm: Math.round(bpm * 10) / 10,
    loud: r3(loud), dyn: r3(dyn),
    ons: r3(onsetCount / Math.max(1, onsetSec)),
    beat: r3(beatSum),
    cent: Math.round(centSum / frames),
    flux: r3(fluxAll.reduce((a, b) => a + b, 0) / Math.max(1, fluxAll.length)),
    flat: r3(flatSum / frames),
    low: r3(lowSum / frames),
    maj: r3(bMaj - bMin),
  };
}

/** Возвращает признаки трека или null, если файл не удалось декодировать. */
async function analyzeTrack(url) {
  try {
    if (!_anCtx) _anCtx = new OfflineAudioContext(1, 1, 22050); // декодируем сразу в 22 кГц
    const res = await fetch(url);
    const arr = await res.arrayBuffer();
    const buf = await _anCtx.decodeAudioData(arr);
    return featuresFromSamples(buf.getChannelData(0), buf.sampleRate);
  } catch (e) {
    console.error("analyze failed", e);
    return null;
  }
}

// ---------- сравнение с библиотекой ----------
// Типичные значения — «запасной» ориентир, пока в библиотеке мало проанализированных треков.
const PRIOR = {
  bpm: [118, 28], loud: [-24, 6], dyn: [18, 6], ons: [3.2, 1.3], beat: [0.35, 0.2],
  cent: [1900, 800], flux: [0.28, 0.08], flat: [0.2, 0.1], low: [0.28, 0.12], maj: [0.05, 0.25],
};
const KEYS = Object.keys(PRIOR);
let ANREF = null;

function normCdf(z) { return 0.5 * (1 + Math.tanh(0.7978845608 * (z + 0.044715 * z ** 3))); }

function compositeA(f, st) {
  const z = (k) => (f[k] - st[k][0]) / (st[k][1] || 1);
  return 0.22 * z("loud") + 0.26 * z("ons") + 0.16 * z("flux") + 0.16 * z("bpm") + 0.14 * z("cent") - 0.1 * z("dyn") + 0.06 * z("low");
}
function compositeV(f, st) {
  const z = (k) => (f[k] - st[k][0]) / (st[k][1] || 1);
  return 0.5 * z("maj") + 0.18 * z("bpm") + 0.17 * z("cent") + 0.1 * z("beat") - 0.05 * z("flat");
}

/** Строит эталон по списку признаков библиотеки. Вызывается перед разметкой. */
function setAnalysisRef(list) {
  const feats = (list || []).filter((f) => f && f.v >= 2);
  const n = feats.length, w = n / (n + 12);   // чем больше треков, тем меньше верим запасным значениям
  const st = {};
  for (const k of KEYS) {
    if (!n) { st[k] = PRIOR[k].slice(); continue; }
    const m = feats.reduce((s, f) => s + f[k], 0) / n;
    const sd = Math.sqrt(feats.reduce((s, f) => s + (f[k] - m) ** 2, 0) / n) || PRIOR[k][1];
    st[k] = [w * m + (1 - w) * PRIOR[k][0], w * sd + (1 - w) * PRIOR[k][1]];
  }
  ANREF = { st, n, A: n >= 12 ? feats.map((f) => compositeA(f, st)).sort((a, b) => a - b) : null, V: n >= 12 ? feats.map((f) => compositeV(f, st)).sort((a, b) => a - b) : null };
}
function rank(arr, v, fallbackSd) {
  if (!arr) return normCdf(v / fallbackSd);
  let lo = 0, hi = arr.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] < v) lo = mid + 1; else hi = mid; }
  return (lo + 0.5) / (arr.length + 1);
}

/** Энергия и позитивность трека в долях 0..1 относительно библиотеки. */
function moodScores(f) {
  if (!ANREF) setAnalysisRef([]);
  return { A: rank(ANREF.A, compositeA(f, ANREF.st), 0.55), V: rank(ANREF.V, compositeV(f, ANREF.st), 0.5) };
}

function moodTags(f) {
  const { A, V } = moodScores(f);
  const t = [];
  const fast = f.bpm >= 118, slow = f.bpm < 96;
  if (A >= 0.7) {
    t.push("Энергичный");
    if (V >= 0.55) { t.push("Весёлый"); if (fast && A >= 0.8) t.push("Вечеринка"); }
    else if (V < 0.35) t.push("Мрачный");
    if (fast) t.push("Спорт");
    if (V >= 0.4 && V < 0.75) t.push("Дорога");
  } else if (A <= 0.32) {
    t.push("Спокойный");
    if (V <= 0.4) { t.push("Грустный"); if (A <= 0.22) t.push("Ночь"); }
    else if (V >= 0.62) t.push(slow ? "Романтичный" : "Мечтательный");
    else if (f.ons < 2.8 && f.beat < 0.5) t.push("Мечтательный");
    if (A <= 0.18) t.push("Сон");
    if (A <= 0.38 && f.ons < 2.6) t.push("Фокус");
  } else {
    if (A < 0.6 && V < 0.46 && slow && f.ons < 3) t.push("Грустный");
    else if (A < 0.55 && V >= 0.46 && f.beat < 0.35 && f.ons < 2.6) t.push("Мечтательный");
    else if (V >= 0.62) t.push("Весёлый");
    else if (V <= 0.33) t.push(A < 0.5 ? "Грустный" : "Мрачный");
    else t.push(A < 0.5 ? "Спокойный" : "Дорога");
    if (A < 0.5 && f.ons < 3) t.push("Фокус");
    if (V >= 0.6 && A < 0.5) t.push("Романтичный");
  }
  return t;
}

// жанр по звуку, только когда уверенность высокая (дополняет жанр из тегов файла)
function genreGuess(f) {
  const g = [];
  if (f.flat < 0.1 && f.dyn > 24 && f.ons < 2.2) g.push("Классика");
  else if (f.bpm >= 112 && f.bpm <= 140 && f.beat > 0.55 && f.low > 0.3 && f.flat > 0.18) g.push("Электроника");
  if (f.loud < -27 && f.bpm < 100 && f.cent < 1500 && f.ons < 3) g.push("Лоу-фай");
  if (f.flat > 0.32 && f.cent > 2600 && f.ons > 4.5) g.push("Рок");
  return g;
}

function tagsFromFeatures(f) {
  if (!f || !(f.v >= 2)) return [];
  return [...moodTags(f), ...genreGuess(f)];
}

// Metadata aliases cover the complete supported genre catalogue; do not infer a genre from an artist name.
const GENRE_ALIASES = {
  "Рок": /\b(?:rock|punk|grunge|britpop|rockabilly)\b|рок|панк|гранж/iu,
  "Поп": /\b(?:pop|kpop|jpop|electropop|synthpop|dancepop)\b|(?:^|[^\p{L}])поп(?:$|[^\p{L}])|эстрад/iu,
  "Хип-хоп": /hip[\s_-]*hop|hiphop|хип[\s_-]*хоп|\b(?:trap|drill|boom[ -]?bap|phonk)\b|трэп|фонк/iu,
  "РЭП": /(?:^|[^\p{L}])(?:rap|рэп|реп)(?:$|[^\p{L}])|gangsta rap|рэпкор/iu,
  "Электроника": /electro|electronica|\b(?:edm|house|techno|trance|dubstep|dnb|breakbeat|hardstyle|garage)\b|drum[\s&-]*(?:and[ -]*)?bass|электрон|хаус|техно|транс|дабстеп/iu,
  "Джаз": /\b(?:jazz|blues|swing|bebop|bossa nova|fusion)\b|джаз|блюз|свинг/iu,
  "Классика": /\b(?:classical|baroque|opera|symphony|orchestral|chamber music|neoclassical)\b|классическ|классика|барокко|симфон|опера/iu,
  "Лоу-фай": /lo[\s_-]*fi|lofi|лоу[\s_-]*фай|\b(?:chillhop|chillout|ambient|downtempo)\b|чилл|эмбиент/iu,
  "Метал": /\b(?:metal|metalcore|deathcore|thrash|black metal|death metal|doom metal)\b|металл?|металкор/iu,
  "Инди": /\b(?:indie|alternative|shoegaze|dream pop)\b|инди|альтернатив|шугейз/iu,
  "R&B": /r\s*(?:&|and|n)\s*b|\b(?:rnb|soul|neo[ -]?soul|rhythm and blues)\b|соул|ритм[ -]*н[ -]*блюз/iu,
  "Фолк": /\b(?:folk|traditional|celtic|world music)\b|фолк|народн|бард/iu,
  "Акустика": /\b(?:acoustic|unplugged)\b|акустик/iu,
  "Регги": /\b(?:reggae|ska|dub|dancehall|rocksteady)\b|регги|ска(?:$|[^\p{L}])/iu,
  "Кантри": /\b(?:country|bluegrass|honky[ -]?tonk|americana)\b|кантри/iu,
  "Латино": /\b(?:latin|latino|latina|salsa|bachata|reggaeton|merengue|samba|tango)\b|латин|латино|сальса|бачата|реггетон/iu,
  "Шансон": /\bchanson\b|шансон|блатн/iu,
  "Саундтрек": /\b(?:soundtrack|ost|film score|game score|original score)\b|саундтрек|музыка из фильм|музыка из игр/iu,
};
function tagsFromGenre(g, hint) {
  const s = String(g || "").normalize("NFKC");
  const h = String(hint || "").normalize("NFKC");
  const out = Object.entries(GENRE_ALIASES).filter(([,re])=>re.test(s)).map(([tag])=>tag);
  // Only explicit version markers in the title, not arbitrary artist/title keywords.
  for(const key of ["Акустика","Лоу-фай","Саундтрек"]) if(GENRE_ALIASES[key].test(h)) out.push(key);
  if(/\b(?:sad|melancholy|lament)\b|меланхол|грустн/iu.test(s))out.push("Грустный");
  if(/\b(?:calm|meditative|lullaby)\b|колыбельн|медитатив/iu.test(s))out.push("Спокойный");
  if(/\b(?:dream[ -]?pop|dreamy|ethereal|shoegaze)\b|мечтательн|шугейз/iu.test(s))out.push("Мечтательный");
  return [...new Set(out)];
}
// Prefer explicit language metadata; a title alone does not establish the language of vocals.
function tagsFromLanguage(meta = {}, title = "") {
  const lang = String(meta.language || "").trim().toLowerCase();
  const lyrics = String(meta.lyrics || "").replace(/\[[^\]\n]*\]/g," ").toLowerCase();
  const instrumental = /(?:^|[^\p{L}])(?:instrumental|no vocals|karaoke|без слов|инструментал(?:ьная версия)?|караоке)(?:$|[^\p{L}])/iu;
  if (/^(?:zxx|instrumental|без слов)$/.test(lang)) return ["Без слов"];
  if (/^(?:ru|rus|russian|русский)(?:[-_].*)?$/.test(lang)) return ["Русский"];
  if (/^(?:en|eng|english|английский)(?:[-_].*)?$/.test(lang)) return ["Английский"];
  if (/^(?:uk|ukr|ukrainian|de|deu|ger|german|es|spa|spanish|fr|fra|fre|french|it|ita|pt|por|ja|jpn|ko|kor|zh|zho|chi|pl|pol|tr|tur|ar|ara|et|est|fi|fin|be|bel|kk|kaz|hi|hin)(?:[-_].*)?$/.test(lang)) return ["Иностранный"];
  const words = lyrics.match(/\p{L}+/gu)||[];
  if (words.length >= 12) {
    const cyr=words.filter(w=>/^[а-яёіїєґ]+$/iu.test(w));
    const latin=words.filter(w=>/^\p{Script=Latin}+$/u.test(w));
    const ru=new Set(["я","ты","мы","что","это","мне","меня","тебя","моя","мой","как","нет","есть","будет","только","если","себя","твой","небо","снова","очень","люблю"]);
    if(cyr.length/words.length>.7){
      if(cyr.filter(w=>/[іїєґ]/u.test(w)||["мені","тебе","тобі","що","немає","кохаю","зараз","ми","вона"].includes(w)).length>=3)return ["Иностранный"];
      if(cyr.filter(w=>ru.has(w)).length>=4)return ["Русский"];
    }
    const en=new Set(["the","you","and","i","to","my","me","in","is","it","that","of","your","we","are","not","for","with","on","be","can","will","this","love","do","all"]);
    if(latin.length/words.length>.8 && latin.filter(w=>en.has(w)).length>=4 && new Set(latin.filter(w=>en.has(w))).size>=3)return ["Английский"];
    if(latin.length/words.length>.8 || words.filter(w=>/[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Arabic}]/u.test(w)).length/words.length>.7)return ["Иностранный"];
  }
  if(words.length < 12 && instrumental.test(String(meta.genre||"")+" "+title))return ["Без слов"];
  return [];
}

function mergeTags(...lists) {
  return [...new Set(lists.flat().map(tag => /^(rap|рэп|реп)$/i.test(String(tag).trim()) ? "РЭП" : tag))].filter((x) => ALL_TAGS.includes(x));
}
