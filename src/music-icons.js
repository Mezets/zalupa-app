// Local artwork supplied by the user. No network or new filter semantics.
(() => {
  const tags = Object.freeze({
  "Хип-хоп": "hiphop",
  "РЭП": "rap",
  "Рэп": "rap",
  "Поп": "pop",
  "Электроника": "elektronika",
  "Джаз": "jazz",
  "Классика": "klassika",
  "Метал": "metal",
  "Инди": "indi",
  "R&B": "rnb",
  "Фолк": "folk",
  "Акустика": "akustika",
  "Регги": "reggi",
  "Кантри": "kantri",
  "Латино": "latino",
  "Шансон": "shanson",
  "Лоу-фай": "loufay",
  "Саундтрек": "saundtrek",
  "Любимое": "lyubimoe",
  "Незнакомое": "neznakomoe",
  "Популярное": "populyarnoe",
  "Русский": "russkiy",
  "Иностранный": "inostrannyi",
  "Английский": "inostrannyi",
  "Без слов": "bez_slov",
  "Настроить": "nastroit_volnu",
  "Обновить колесо": "refresh-wheel",
  "Сбросить": "sbrosit_filtry",
  "Плейлисты": "pleylisty",
  "Альбом": "albom",
  "Очередь": "ochered",
  "Текст песни": "tekst_pesni",
  "Эквалайзер": "ekvalayzer",
  "Скорость": "skorost",

  "Грустный": "grustny",
  "Весёлый": "vesely",
  "Спокойный": "spokoyny",
  "Энергичный": "energichny",
  "Романтичный": "romantichny",
  "Мрачный": "mrachny",
  "Мечтательный": "mechtatelny",
  "Фокус": "fokus",
  "Спорт": "sport",
  "Ночь": "noch",
  "Дорога": "doroga",
  "Вечеринка": "vecherinka",
  "Сон": "son",
  "Рок": "rok",
  "Чтение": "chtenie",
  "Дождь": "dozhd",
  "Игры": "igry",
  "Кофе": "kofe",
  "Космос": "kosmos",
  "Медитация": "meditatsiya",
  "Музыка": "muzyka",
  "Наушники": "naushniki",
  "Огонь": "ogon",
  "Океан": "okean",
  "Полёт": "polet",
  "Полет": "polet",
  "Природа": "priroda",
  "Снег": "sneg",
  "Солнце": "solntse",
  "Закат": "zakat"
});
  const daily = Object.freeze({
  "sad": "dozhd",
  "calm": "priroda",
  "ok": "spokoyny",
  "up": "energichny",
  "joy": "solntse",
  "tense": "mrachny",
  "low": "son",
  "mid": "kofe",
  "high": "ogon",
  "focus": "fokus",
  "sport": "sport",
  "road": "doroga",
  "rest": "meditatsiya",
  "party": "vecherinka",
  "night": "noch"
});
  function url(name, kind = "tag") {
    const map = kind === "daily" ? daily : tags;
    return Object.prototype.hasOwnProperty.call(map, name) ? "music-icons/" + map[name] + ".png" : null;
  }
  function image(name, kind = "tag") {
    const path = url(name,kind); if (!path) return null;
    const img = document.createElement("img"); img.src=path; img.alt=""; img.className="music-icon-art"; img.decoding="async"; img.draggable=false;
    return img;
  }
  function markup(name) {
    const path = url(name); return path ? `<img class="music-tag-art" src="${path}" alt="" decoding="async" draggable="false">` : "";
  }
  window.ZmMusicIcons = {url,image,markup};
})();
