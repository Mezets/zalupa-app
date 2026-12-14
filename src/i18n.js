/* Языки интерфейса. Переводится статичный интерфейс (текст из index.html и экран артистов).
   Работает так: русский текст — это ключ; для другого языка ищем перевод и подменяем текст на экране.
   Тексты, которых нет в словаре (часть сообщений и ошибок), остаются русскими. */
(function () {
  "use strict";
  const DICT = {
"en": {
"Сбросить фильтр": "Clear filter",
"+ Добавить файлы": "+ Add files",
"+ Загрузить треки": "+ Upload tracks",
"+ Загрузить файлы": "+ Upload files",
"+ Из библиотеки": "+ From library",
"+ Новый плейлист": "+ New playlist",
"Авто": "Auto",
"Авто-теги": "Auto tags",
"Авто-теги для треков без тегов": "Auto tags for untagged tracks",
"Автосинхронизация новых треков": "Auto-sync new tracks",
"Активировать": "Activate",
"Активность в Discord": "Discord activity",
"Анимации": "Animations",
"Артисты": "Artists",
"Без ссылки": "No link",
"Без управления в шторке Android может остановить музыку в фоне.": "Without the notification controls Android may stop the music in the background.",
"Библиотека": "Library",
"Бэкапы": "Backups",
"ВОЛНА": "WAVE",
"Включить уведомление плеера": "Enable player notification",
"Воспроизвести": "Play",
"Восстановить": "Restore",
"Вперёд": "Forward",
"Вся библиотека": "Whole library", "Все": "All",
"Вставить": "Paste",
"Вставь ссылку с ПК (вкладка «Телефон»)": "Paste the link from the PC (the “Phone” tab)",
"Выбери трек в библиотеке": "Pick a track in the library",
"Выбрать обложку": "Choose cover",
"Выбрать плейлист": "Choose playlist",
"Выключено": "Off",
"Графика": "Graphics",
"Громкость": "Volume",
"Добавить": "Add",
"Добавить в плейлист": "Add to playlist",
"Добавить из библиотеки": "Add from library",
"Добавь треки в Библиотеке": "Add tracks in the Library",
"Дождь": "Rain",
"Закрыть": "Close",
"Значок в приложении": "App icon",
"Играет": "Playing",
"Играть": "Play",
"К плейлистам дня": "To daily playlists",
"Капсула сохраняется в один файл. Если выбрано аудио, создаётся папка.": "The capsule is saved as a single file. If audio is chosen, a folder is created.",
"Компьютер": "Computer",
"Кроссфейд (бесшовный переход):": "Crossfade (seamless transition):",
"Лето": "Summer",
"Лёгкий режим": "Lite mode",
"На телефоне": "On phone",
"Нажми «Синхронизировать» ещё раз — повторим только эти треки.": "Tap “Sync” again — we’ll retry only these tracks.",
"Назад": "Back",
"Название": "Title",
"Название статуса": "Status name",
"Найти ПК в сети": "Find PC on network",
"Настройки": "Settings",
"Настройки батареи Android": "Android battery settings",
"Настройки загрузки музыки": "Music download settings",
"Не отключать во время паузы": "Keep on while paused",
"Не подключено": "Not connected",
"Не скачалось:": "Failed to download:",
"Неон-Майами": "Neon Miami",
"Ничего не играет": "Nothing is playing",
"Новый год": "New Year",
"Новый плейлист": "New playlist",
"О приложении": "About",
"Обновить": "Refresh",
"Осень": "Autumn",
"Отмена": "Cancel",
"Перемешать": "Shuffle",
"Перемотка": "Seek",
"Плеер": "Player",
"Плейлист": "Playlist",
"Плейлисты": "Playlists",
"Плейлисты дня": "Daily playlists",
"Повтор": "Repeat",
"Повторить авто-теги для всех": "Redo auto tags for all",
"Погода": "Weather",
"Поделиться треком": "Share track",
"Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Вручную (по Wi-Fi) — ниже.": "Connect the phone to a PC running ZalupaMusic with a cable — it connects automatically. Manual (Wi-Fi) is below.",
"Подключить": "Connect",
"Подключить вручную": "Connect manually",
"Подписка": "Subscription",
"Поиск трека в браузере": "Search track in browser",
"Поиск треков, артистов, тегов…": "Search tracks, artists, tags…",
"Поиск…": "Search…",
"Показывать текущий трек": "Show current track",
"Полная графика": "Full graphics",
"Предыдущий трек": "Previous track",
"Продолжать воспроизведение в фоне": "Keep playing in the background",
"Производительность": "Performance",
"Профиль": "Profile",
"Публиковать обложки треков через Cloudflare (нужен вход в чек-ины)": "Publish track covers via Cloudflare (check-in login required)",
"Работа в фоне": "Background work",
"Развернуть или восстановить": "Maximize or restore",
"Разделы настроек": "Settings sections",
"Размытие панелей": "Panel blur",
"Разрешения Android": "Android permissions",
"Разрешить работу в фоне (без ограничений батареи)": "Allow background work (no battery limits)",
"Резервные копии": "Backups",
"Результаты поиска": "Search results",
"Русский": "Russian",
"Сброс": "Reset",
"Свернуть": "Minimize",
"Светлая": "Light",
"Светлая / тёмная": "Light / dark",
"Сворачивать в трей при закрытии окна": "Minimize to tray when closing the window",
"Связь с ПК": "PC connection",
"Сделать бэкап": "Create backup",
"Сезонная тема": "Seasonal theme",
"Синхр.": "Sync",
"Синхронизация": "Sync",
"Студия": "Studio",
"Дальше в очереди": "Up next",
"Очередь пуста": "Queue is empty",
"Синхронизация…": "Syncing…",
"Синхронизировать": "Sync",
"Скачать плейлист": "Download playlist",
"Скачивать только по Wi-Fi": "Download over Wi-Fi only",
"Скрывать после паузы (сек.)": "Hide after pause (sec.)",
"Следующий трек": "Next track",
"Слушает": "Listening",
"Снег": "Snow",
"Событийная тема": "Event theme",
"Создать": "Create",
"Ссылка в статусе": "Link in status",
"Статистика": "Statistics",
"Теги для треков": "Track tags",
"Теги нужны ВОЛНЕ, чтобы подбирать музыку под настроение.": "Tags let WAVE pick music for your mood.",
"Телефон": "Phone",
"Тема": "Theme",
"Тип активности": "Activity type",
"Только трек": "Track only",
"Трек и исполнитель": "Track and artist",
"Треки": "Tracks",
"Треки на телефоне": "Tracks on phone",
"Тёмная": "Dark",
"Убрать обложку": "Remove cover",
"Уведомления": "Notifications",
"Удалить": "Delete",
"Удалить все загрузки с телефона": "Delete all downloads from phone",
"Удалять с телефона то, что удалено на ПК": "Delete from phone what was deleted on PC",
"Управление плеером в шторке": "Player controls in notification",
"Хэллоуин": "Halloween",
"Чек-ины": "Check-ins",
"Эквалайзер": "Equalizer",
"Язык подписей": "Caption language",
"← К плееру": "← To player",
"← Назад": "← Back",
"▶ Играть": "▶ Play",
"☀️ Лето": "☀️ Summer",
"🌴 Неон-Майами": "🌴 Neon Miami",
"🍁 Осень": "🍁 Autumn",
"🎃 Хэллоуин": "🎃 Halloween",
"🎄 Новый год": "🎄 New Year",
"Найти артиста…": "Find an artist…",
"А–Я": "A–Z",
"По трекам": "By tracks",
"По прослушиваниям": "By plays",
"Никого не нашли": "Nobody found",
"Добавьте треки с тегами — здесь появятся артисты": "Add tracks with tags — artists will appear here",
"← Все артисты": "← All artists",
"Артист": "Artist",
"Слушать": "Listen",
"▶ Слушать": "▶ Listen",
"⤮ Вперемешку": "⤮ Shuffle",
"Популярное": "Popular",
"Альбомы и релизы": "Albums & releases",
"Все треки": "All tracks",
"Альбом": "Album",
"Подборка": "Collection",
"Синглы и прочее": "Singles & other",
"Реклама": "Ad",
"Убрать рекламу": "Remove ads",
"Язык интерфейса": "Interface language",
"Язык": "Language",
"треков": "tracks",
"альбомов": "albums",
"прослушиваний": "plays",
"Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Choose the app language. Some messages may still be in Russian."
},
"uk": {
"Сбросить фильтр": "Скинути фільтр",
"+ Добавить файлы": "+ Додати файли",
"+ Загрузить треки": "+ Завантажити треки",
"+ Загрузить файлы": "+ Завантажити файли",
"+ Из библиотеки": "+ З бібліотеки",
"+ Новый плейлист": "+ Новий плейлист",
"Авто": "Авто",
"Авто-теги": "Авто-теги",
"Авто-теги для треков без тегов": "Авто-теги для треків без тегів",
"Автосинхронизация новых треков": "Автосинхронізація нових треків",
"Активировать": "Активувати",
"Активность в Discord": "Активність у Discord",
"Анимации": "Анімації",
"Артисты": "Артисти",
"Без ссылки": "Без посилання",
"Без управления в шторке Android может остановить музыку в фоне.": "Без керування в шторці Android може зупинити музику у фоні.",
"Библиотека": "Бібліотека",
"Бэкапы": "Бекапи",
"ВОЛНА": "ХВИЛЯ",
"Включить уведомление плеера": "Увімкнути сповіщення плеєра",
"Воспроизвести": "Відтворити",
"Восстановить": "Відновити",
"Вперёд": "Вперед",
"Вся библиотека": "Уся бібліотека", "Все": "Усі",
"Вставить": "Вставити",
"Вставь ссылку с ПК (вкладка «Телефон»)": "Встав посилання з ПК (вкладка «Телефон»)",
"Выбери трек в библиотеке": "Обери трек у бібліотеці",
"Выбрать обложку": "Обрати обкладинку",
"Выбрать плейлист": "Обрати плейлист",
"Выключено": "Вимкнено",
"Графика": "Графіка",
"Громкость": "Гучність",
"Добавить": "Додати",
"Добавить в плейлист": "Додати до плейлиста",
"Добавить из библиотеки": "Додати з бібліотеки",
"Добавь треки в Библиотеке": "Додай треки в Бібліотеці",
"Дождь": "Дощ",
"Закрыть": "Закрити",
"Значок в приложении": "Значок застосунку",
"Играет": "Грає",
"Играть": "Грати",
"К плейлистам дня": "До плейлистів дня",
"Капсула сохраняется в один файл. Если выбрано аудио, создаётся папка.": "Капсула зберігається в один файл. Якщо обрано аудіо, створюється папка.",
"Компьютер": "Комп’ютер",
"Кроссфейд (бесшовный переход):": "Кросфейд (плавний перехід):",
"Лето": "Літо",
"Лёгкий режим": "Легкий режим",
"На телефоне": "На телефоні",
"Нажми «Синхронизировать» ещё раз — повторим только эти треки.": "Натисни «Синхронізувати» ще раз — повторимо лише ці треки.",
"Назад": "Назад",
"Название": "Назва",
"Название статуса": "Назва статусу",
"Найти ПК в сети": "Знайти ПК у мережі",
"Настройки": "Налаштування",
"Настройки батареи Android": "Налаштування батареї Android",
"Настройки загрузки музыки": "Налаштування завантаження музики",
"Не отключать во время паузы": "Не вимикати під час паузи",
"Не подключено": "Не підключено",
"Не скачалось:": "Не завантажилось:",
"Неон-Майами": "Неон-Маямі",
"Ничего не играет": "Нічого не грає",
"Новый год": "Новий рік",
"Новый плейлист": "Новий плейлист",
"О приложении": "Про застосунок",
"Обновить": "Оновити",
"Осень": "Осінь",
"Отмена": "Скасувати",
"Перемешать": "Перемішати",
"Перемотка": "Перемотування",
"Плеер": "Плеєр",
"Плейлист": "Плейлист",
"Плейлисты": "Плейлисти",
"Плейлисты дня": "Плейлисти дня",
"Повтор": "Повтор",
"Повторить авто-теги для всех": "Повторити авто-теги для всіх",
"Погода": "Погода",
"Поделиться треком": "Поділитися треком",
"Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Вручную (по Wi-Fi) — ниже.": "Підключи телефон кабелем до ПК із запущеним ZalupaMusic — усе підключиться саме. Вручну (по Wi-Fi) — нижче.",
"Подключить": "Підключити",
"Подключить вручную": "Підключити вручну",
"Подписка": "Підписка",
"Поиск трека в браузере": "Пошук треку в браузері",
"Поиск треков, артистов, тегов…": "Пошук треків, артистів, тегів…",
"Поиск…": "Пошук…",
"Показывать текущий трек": "Показувати поточний трек",
"Полная графика": "Повна графіка",
"Предыдущий трек": "Попередній трек",
"Продолжать воспроизведение в фоне": "Продовжувати відтворення у фоні",
"Производительность": "Продуктивність",
"Профиль": "Профіль",
"Публиковать обложки треков через Cloudflare (нужен вход в чек-ины)": "Публікувати обкладинки треків через Cloudflare (потрібен вхід у чек-іни)",
"Работа в фоне": "Робота у фоні",
"Развернуть или восстановить": "Розгорнути або відновити",
"Разделы настроек": "Розділи налаштувань",
"Размытие панелей": "Розмиття панелей",
"Разрешения Android": "Дозволи Android",
"Разрешить работу в фоне (без ограничений батареи)": "Дозволити роботу у фоні (без обмежень батареї)",
"Резервные копии": "Резервні копії",
"Результаты поиска": "Результати пошуку",
"Русский": "Російська",
"Сброс": "Скидання",
"Свернуть": "Згорнути",
"Светлая": "Світла",
"Светлая / тёмная": "Світла / темна",
"Сворачивать в трей при закрытии окна": "Згортати в трей при закритті вікна",
"Связь с ПК": "Зв’язок із ПК",
"Сделать бэкап": "Зробити бекап",
"Сезонная тема": "Сезонна тема",
"Синхр.": "Синхр.",
"Синхронизация": "Синхронізація",
"Студия": "Студія",
"Дальше в очереди": "Далі в черзі",
"Очередь пуста": "Черга порожня",
"Синхронизация…": "Синхронізація…",
"Синхронизировать": "Синхронізувати",
"Скачать плейлист": "Завантажити плейлист",
"Скачивать только по Wi-Fi": "Завантажувати лише по Wi-Fi",
"Скрывать после паузы (сек.)": "Ховати після паузи (сек.)",
"Следующий трек": "Наступний трек",
"Слушает": "Слухає",
"Снег": "Сніг",
"Событийная тема": "Подієва тема",
"Создать": "Створити",
"Ссылка в статусе": "Посилання в статусі",
"Статистика": "Статистика",
"Теги для треков": "Теги для треків",
"Теги нужны ВОЛНЕ, чтобы подбирать музыку под настроение.": "Теги потрібні ХВИЛІ, щоб підбирати музику під настрій.",
"Телефон": "Телефон",
"Тема": "Тема",
"Тип активности": "Тип активності",
"Только трек": "Лише трек",
"Трек и исполнитель": "Трек і виконавець",
"Треки": "Треки",
"Треки на телефоне": "Треки на телефоні",
"Тёмная": "Темна",
"Убрать обложку": "Прибрати обкладинку",
"Уведомления": "Сповіщення",
"Удалить": "Видалити",
"Удалить все загрузки с телефона": "Видалити всі завантаження з телефона",
"Удалять с телефона то, что удалено на ПК": "Видаляти з телефона те, що видалено на ПК",
"Управление плеером в шторке": "Керування плеєром у шторці",
"Хэллоуин": "Гелловін",
"Чек-ины": "Чек-іни",
"Эквалайзер": "Еквалайзер",
"Язык подписей": "Мова підписів",
"← К плееру": "← До плеєра",
"← Назад": "← Назад",
"▶ Играть": "▶ Грати",
"☀️ Лето": "☀️ Літо",
"🌴 Неон-Майами": "🌴 Неон-Маямі",
"🍁 Осень": "🍁 Осінь",
"🎃 Хэллоуин": "🎃 Гелловін",
"🎄 Новый год": "🎄 Новий рік",
"Найти артиста…": "Знайти артиста…",
"А–Я": "А–Я",
"По трекам": "За треками",
"По прослушиваниям": "За прослуховуваннями",
"Никого не нашли": "Нікого не знайшли",
"Добавьте треки с тегами — здесь появятся артисты": "Додайте треки з тегами — тут з’являться артисти",
"← Все артисты": "← Усі артисти",
"Артист": "Артист",
"Слушать": "Слухати",
"▶ Слушать": "▶ Слухати",
"⤮ Вперемешку": "⤮ Вперемішку",
"Популярное": "Популярне",
"Альбомы и релизы": "Альбоми та релізи",
"Все треки": "Усі треки",
"Альбом": "Альбом",
"Подборка": "Добірка",
"Синглы и прочее": "Сингли та інше",
"Реклама": "Реклама",
"Убрать рекламу": "Прибрати рекламу",
"Язык интерфейса": "Мова інтерфейсу",
"Язык": "Мова",
"треков": "треків",
"альбомов": "альбомів",
"прослушиваний": "прослуховувань",
"Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Обери мову застосунку. Деякі повідомлення можуть лишатися російською."
},
"de": {
"Сбросить фильтр": "Filter zurücksetzen",
"+ Добавить файлы": "+ Dateien hinzufügen",
"+ Загрузить треки": "+ Titel hochladen",
"+ Загрузить файлы": "+ Dateien hochladen",
"+ Из библиотеки": "+ Aus Bibliothek",
"+ Новый плейлист": "+ Neue Playlist",
"Авто": "Auto",
"Авто-теги": "Auto-Tags",
"Авто-теги для треков без тегов": "Auto-Tags für Titel ohne Tags",
"Автосинхронизация новых треков": "Neue Titel automatisch synchronisieren",
"Активировать": "Aktivieren",
"Активность в Discord": "Discord-Aktivität",
"Анимации": "Animationen",
"Артисты": "Künstler",
"Без ссылки": "Ohne Link",
"Без управления в шторке Android может остановить музыку в фоне.": "Ohne Steuerung in der Benachrichtigungsleiste kann Android die Musik im Hintergrund stoppen.",
"Библиотека": "Bibliothek",
"Бэкапы": "Backups",
"ВОЛНА": "WELLE",
"Включить уведомление плеера": "Player-Benachrichtigung aktivieren",
"Воспроизвести": "Abspielen",
"Восстановить": "Wiederherstellen",
"Вперёд": "Vor",
"Вся библиотека": "Ganze Bibliothek", "Все": "Alle",
"Вставить": "Einfügen",
"Вставь ссылку с ПК (вкладка «Телефон»)": "Link vom PC einfügen (Reiter „Telefon“)",
"Выбери трек в библиотеке": "Wähle einen Titel in der Bibliothek",
"Выбрать обложку": "Cover wählen",
"Выбрать плейлист": "Playlist wählen",
"Выключено": "Aus",
"Графика": "Grafik",
"Громкость": "Lautstärke",
"Добавить": "Hinzufügen",
"Добавить в плейлист": "Zur Playlist hinzufügen",
"Добавить из библиотеки": "Aus Bibliothek hinzufügen",
"Добавь треки в Библиотеке": "Füge Titel in der Bibliothek hinzu",
"Дождь": "Regen",
"Закрыть": "Schließen",
"Значок в приложении": "App-Symbol",
"Играет": "Spielt",
"Играть": "Spielen",
"К плейлистам дня": "Zu den Tages-Playlists",
"Капсула сохраняется в один файл. Если выбрано аудио, создаётся папка.": "Die Kapsel wird als eine Datei gespeichert. Bei Audio wird ein Ordner angelegt.",
"Компьютер": "Computer",
"Кроссфейд (бесшовный переход):": "Crossfade (nahtloser Übergang):",
"Лето": "Sommer",
"Лёгкий режим": "Lite-Modus",
"На телефоне": "Auf dem Handy",
"Нажми «Синхронизировать» ещё раз — повторим только эти треки.": "Tippe erneut auf „Synchronisieren“ – nur diese Titel werden wiederholt.",
"Назад": "Zurück",
"Название": "Titel",
"Название статуса": "Statusname",
"Найти ПК в сети": "PC im Netzwerk suchen",
"Настройки": "Einstellungen",
"Настройки батареи Android": "Android-Akkueinstellungen",
"Настройки загрузки музыки": "Musik-Download-Einstellungen",
"Не отключать во время паузы": "Bei Pause nicht beenden",
"Не подключено": "Nicht verbunden",
"Не скачалось:": "Fehlgeschlagen:",
"Неон-Майами": "Neon-Miami",
"Ничего не играет": "Nichts spielt",
"Новый год": "Neujahr",
"Новый плейлист": "Neue Playlist",
"О приложении": "Über die App",
"Обновить": "Aktualisieren",
"Осень": "Herbst",
"Отмена": "Abbrechen",
"Перемешать": "Zufall",
"Перемотка": "Spulen",
"Плеер": "Player",
"Плейлист": "Playlist",
"Плейлисты": "Playlists",
"Плейлисты дня": "Tages-Playlists",
"Повтор": "Wiederholen",
"Повторить авто-теги для всех": "Auto-Tags für alle wiederholen",
"Погода": "Wetter",
"Поделиться треком": "Titel teilen",
"Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Вручную (по Wi-Fi) — ниже.": "Verbinde das Handy per Kabel mit dem PC, auf dem ZalupaMusic läuft – alles verbindet sich selbst. Manuell (WLAN) siehe unten.",
"Подключить": "Verbinden",
"Подключить вручную": "Manuell verbinden",
"Подписка": "Abo",
"Поиск трека в браузере": "Titel im Browser suchen",
"Поиск треков, артистов, тегов…": "Titel, Künstler, Tags suchen…",
"Поиск…": "Suchen…",
"Показывать текущий трек": "Aktuellen Titel anzeigen",
"Полная графика": "Volle Grafik",
"Предыдущий трек": "Vorheriger Titel",
"Продолжать воспроизведение в фоне": "Im Hintergrund weiterspielen",
"Производительность": "Leistung",
"Профиль": "Profil",
"Публиковать обложки треков через Cloudflare (нужен вход в чек-ины)": "Titel-Cover über Cloudflare veröffentlichen (Check-in-Login nötig)",
"Работа в фоне": "Hintergrundbetrieb",
"Развернуть или восстановить": "Maximieren oder wiederherstellen",
"Разделы настроек": "Einstellungsbereiche",
"Размытие панелей": "Panel-Unschärfe",
"Разрешения Android": "Android-Berechtigungen",
"Разрешить работу в фоне (без ограничений батареи)": "Hintergrundbetrieb erlauben (ohne Akku-Limit)",
"Резервные копии": "Sicherungen",
"Результаты поиска": "Suchergebnisse",
"Русский": "Russisch",
"Сброс": "Zurücksetzen",
"Свернуть": "Minimieren",
"Светлая": "Hell",
"Светлая / тёмная": "Hell / dunkel",
"Сворачивать в трей при закрытии окна": "Beim Schließen in den Tray minimieren",
"Связь с ПК": "PC-Verbindung",
"Сделать бэкап": "Backup erstellen",
"Сезонная тема": "Saisonales Thema",
"Синхр.": "Sync",
"Синхронизация": "Synchronisierung",
"Студия": "Studio",
"Дальше в очереди": "Als Nächstes",
"Очередь пуста": "Warteschlange leer",
"Синхронизация…": "Synchronisiere…",
"Синхронизировать": "Synchronisieren",
"Скачать плейлист": "Playlist herunterladen",
"Скачивать только по Wi-Fi": "Nur über WLAN laden",
"Скрывать после паузы (сек.)": "Nach Pause ausblenden (Sek.)",
"Следующий трек": "Nächster Titel",
"Слушает": "Hört zu",
"Снег": "Schnee",
"Событийная тема": "Ereignisthema",
"Создать": "Erstellen",
"Ссылка в статусе": "Link im Status",
"Статистика": "Statistik",
"Теги для треков": "Tags für Titel",
"Теги нужны ВОЛНЕ, чтобы подбирать музыку под настроение.": "WELLE braucht die Tags, um Musik zur Stimmung auszuwählen.",
"Телефон": "Telefon",
"Тема": "Thema",
"Тип активности": "Aktivitätstyp",
"Только трек": "Nur Titel",
"Трек и исполнитель": "Titel und Künstler",
"Треки": "Titel",
"Треки на телефоне": "Titel auf dem Handy",
"Тёмная": "Dunkel",
"Убрать обложку": "Cover entfernen",
"Уведомления": "Benachrichtigungen",
"Удалить": "Löschen",
"Удалить все загрузки с телефона": "Alle Downloads vom Handy löschen",
"Удалять с телефона то, что удалено на ПК": "Vom Handy löschen, was am PC gelöscht wurde",
"Управление плеером в шторке": "Player-Steuerung in der Benachrichtigung",
"Хэллоуин": "Halloween",
"Чек-ины": "Check-ins",
"Эквалайзер": "Equalizer",
"Язык подписей": "Beschriftungssprache",
"← К плееру": "← Zum Player",
"← Назад": "← Zurück",
"▶ Играть": "▶ Spielen",
"☀️ Лето": "☀️ Sommer",
"🌴 Неон-Майами": "🌴 Neon-Miami",
"🍁 Осень": "🍁 Herbst",
"🎃 Хэллоуин": "🎃 Halloween",
"🎄 Новый год": "🎄 Neujahr",
"Найти артиста…": "Künstler suchen…",
"А–Я": "A–Z",
"По трекам": "Nach Titeln",
"По прослушиваниям": "Nach Wiedergaben",
"Никого не нашли": "Nichts gefunden",
"Добавьте треки с тегами — здесь появятся артисты": "Füge Titel mit Tags hinzu – hier erscheinen Künstler",
"← Все артисты": "← Alle Künstler",
"Артист": "Künstler",
"Слушать": "Anhören",
"▶ Слушать": "▶ Anhören",
"⤮ Вперемешку": "⤮ Zufällig",
"Популярное": "Beliebt",
"Альбомы и релизы": "Alben & Veröffentlichungen",
"Все треки": "Alle Titel",
"Альбом": "Album",
"Подборка": "Sammlung",
"Синглы и прочее": "Singles & Sonstiges",
"Реклама": "Werbung",
"Убрать рекламу": "Werbung entfernen",
"Язык интерфейса": "Sprache der Oberfläche",
"Язык": "Sprache",
"треков": "Titel",
"альбомов": "Alben",
"прослушиваний": "Wiedergaben",
"Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Wähle die App-Sprache. Einige Meldungen bleiben möglicherweise Russisch."
},
"es": {
"Сбросить фильтр": "Borrar filtro",
"+ Добавить файлы": "+ Añadir archivos",
"+ Загрузить треки": "+ Subir canciones",
"+ Загрузить файлы": "+ Subir archivos",
"+ Из библиотеки": "+ De la biblioteca",
"+ Новый плейлист": "+ Nueva lista",
"Авто": "Auto",
"Авто-теги": "Etiquetas auto",
"Авто-теги для треков без тегов": "Etiquetas auto para canciones sin etiquetas",
"Автосинхронизация новых треков": "Sincronizar canciones nuevas automáticamente",
"Активировать": "Activar",
"Активность в Discord": "Actividad en Discord",
"Анимации": "Animaciones",
"Артисты": "Artistas",
"Без ссылки": "Sin enlace",
"Без управления в шторке Android может остановить музыку в фоне.": "Sin los controles de la notificación Android puede detener la música en segundo plano.",
"Библиотека": "Biblioteca",
"Бэкапы": "Copias",
"ВОЛНА": "ONDA",
"Включить уведомление плеера": "Activar notificación del reproductor",
"Воспроизвести": "Reproducir",
"Восстановить": "Restaurar",
"Вперёд": "Adelante",
"Вся библиотека": "Toda la biblioteca", "Все": "Todo",
"Вставить": "Pegar",
"Вставь ссылку с ПК (вкладка «Телефон»)": "Pega el enlace del PC (pestaña «Teléfono»)",
"Выбери трек в библиотеке": "Elige una canción en la biblioteca",
"Выбрать обложку": "Elegir portada",
"Выбрать плейлист": "Elegir lista",
"Выключено": "Desactivado",
"Графика": "Gráficos",
"Громкость": "Volumen",
"Добавить": "Añadir",
"Добавить в плейлист": "Añadir a la lista",
"Добавить из библиотеки": "Añadir de la biblioteca",
"Добавь треки в Библиотеке": "Añade canciones en la Biblioteca",
"Дождь": "Lluvia",
"Закрыть": "Cerrar",
"Значок в приложении": "Icono de la app",
"Играет": "Reproduciendo",
"Играть": "Reproducir",
"К плейлистам дня": "A las listas del día",
"Капсула сохраняется в один файл. Если выбрано аудио, создаётся папка.": "La cápsula se guarda en un archivo. Si eliges audio, se crea una carpeta.",
"Компьютер": "Ordenador",
"Кроссфейд (бесшовный переход):": "Crossfade (transición suave):",
"Лето": "Verano",
"Лёгкий режим": "Modo ligero",
"На телефоне": "En el teléfono",
"Нажми «Синхронизировать» ещё раз — повторим только эти треки.": "Pulsa «Sincronizar» otra vez: repetiremos solo estas canciones.",
"Назад": "Atrás",
"Название": "Título",
"Название статуса": "Nombre del estado",
"Найти ПК в сети": "Buscar PC en la red",
"Настройки": "Ajustes",
"Настройки батареи Android": "Ajustes de batería de Android",
"Настройки загрузки музыки": "Ajustes de descarga de música",
"Не отключать во время паузы": "No desactivar en pausa",
"Не подключено": "Sin conexión",
"Не скачалось:": "No se descargó:",
"Неон-Майами": "Neón Miami",
"Ничего не играет": "No suena nada",
"Новый год": "Año Nuevo",
"Новый плейлист": "Nueva lista",
"О приложении": "Acerca de",
"Обновить": "Actualizar",
"Осень": "Otoño",
"Отмена": "Cancelar",
"Перемешать": "Mezclar",
"Перемотка": "Buscar",
"Плеер": "Reproductor",
"Плейлист": "Lista",
"Плейлисты": "Listas",
"Плейлисты дня": "Listas del día",
"Повтор": "Repetir",
"Повторить авто-теги для всех": "Repetir etiquetas auto para todas",
"Погода": "Tiempo",
"Поделиться треком": "Compartir canción",
"Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Вручную (по Wi-Fi) — ниже.": "Conecta el teléfono por cable a un PC con ZalupaMusic abierto: se conecta solo. Manual (Wi-Fi) abajo.",
"Подключить": "Conectar",
"Подключить вручную": "Conectar manualmente",
"Подписка": "Suscripción",
"Поиск трека в браузере": "Buscar canción en el navegador",
"Поиск треков, артистов, тегов…": "Buscar canciones, artistas, etiquetas…",
"Поиск…": "Buscar…",
"Показывать текущий трек": "Mostrar canción actual",
"Полная графика": "Gráficos completos",
"Предыдущий трек": "Canción anterior",
"Продолжать воспроизведение в фоне": "Seguir reproduciendo en segundo plano",
"Производительность": "Rendimiento",
"Профиль": "Perfil",
"Публиковать обложки треков через Cloudflare (нужен вход в чек-ины)": "Publicar portadas vía Cloudflare (requiere iniciar sesión en check-ins)",
"Работа в фоне": "Segundo plano",
"Развернуть или восстановить": "Maximizar o restaurar",
"Разделы настроек": "Secciones de ajustes",
"Размытие панелей": "Desenfoque de paneles",
"Разрешения Android": "Permisos de Android",
"Разрешить работу в фоне (без ограничений батареи)": "Permitir segundo plano (sin límite de batería)",
"Резервные копии": "Copias de seguridad",
"Результаты поиска": "Resultados de búsqueda",
"Русский": "Ruso",
"Сброс": "Restablecer",
"Свернуть": "Minimizar",
"Светлая": "Clara",
"Светлая / тёмная": "Clara / oscura",
"Сворачивать в трей при закрытии окна": "Minimizar a la bandeja al cerrar",
"Связь с ПК": "Conexión con el PC",
"Сделать бэкап": "Crear copia",
"Сезонная тема": "Tema de temporada",
"Синхр.": "Sinc.",
"Синхронизация": "Sincronización",
"Студия": "Estudio",
"Дальше в очереди": "A continuación",
"Очередь пуста": "Cola vacía",
"Синхронизация…": "Sincronizando…",
"Синхронизировать": "Sincronizar",
"Скачать плейлист": "Descargar lista",
"Скачивать только по Wi-Fi": "Descargar solo con Wi-Fi",
"Скрывать после паузы (сек.)": "Ocultar tras pausa (s)",
"Следующий трек": "Siguiente canción",
"Слушает": "Escuchando",
"Снег": "Nieve",
"Событийная тема": "Tema de evento",
"Создать": "Crear",
"Ссылка в статусе": "Enlace en el estado",
"Статистика": "Estadísticas",
"Теги для треков": "Etiquetas de canciones",
"Теги нужны ВОЛНЕ, чтобы подбирать музыку под настроение.": "ONDA necesita las etiquetas para elegir música según tu ánimo.",
"Телефон": "Teléfono",
"Тема": "Tema",
"Тип активности": "Tipo de actividad",
"Только трек": "Solo canción",
"Трек и исполнитель": "Canción y artista",
"Треки": "Canciones",
"Треки на телефоне": "Canciones en el teléfono",
"Тёмная": "Oscura",
"Убрать обложку": "Quitar portada",
"Уведомления": "Notificaciones",
"Удалить": "Eliminar",
"Удалить все загрузки с телефона": "Borrar todas las descargas del teléfono",
"Удалять с телефона то, что удалено на ПК": "Borrar del teléfono lo borrado en el PC",
"Управление плеером в шторке": "Controles del reproductor en la notificación",
"Хэллоуин": "Halloween",
"Чек-ины": "Check-ins",
"Эквалайзер": "Ecualizador",
"Язык подписей": "Idioma de las etiquetas",
"← К плееру": "← Al reproductor",
"← Назад": "← Atrás",
"▶ Играть": "▶ Reproducir",
"☀️ Лето": "☀️ Verano",
"🌴 Неон-Майами": "🌴 Neón Miami",
"🍁 Осень": "🍁 Otoño",
"🎃 Хэллоуин": "🎃 Halloween",
"🎄 Новый год": "🎄 Año Nuevo",
"Найти артиста…": "Buscar artista…",
"А–Я": "A–Z",
"По трекам": "Por canciones",
"По прослушиваниям": "Por reproducciones",
"Никого не нашли": "No se encontró a nadie",
"Добавьте треки с тегами — здесь появятся артисты": "Añade canciones con etiquetas: aquí aparecerán los artistas",
"← Все артисты": "← Todos los artistas",
"Артист": "Artista",
"Слушать": "Escuchar",
"▶ Слушать": "▶ Escuchar",
"⤮ Вперемешку": "⤮ Aleatorio",
"Популярное": "Popular",
"Альбомы и релизы": "Álbumes y lanzamientos",
"Все треки": "Todas las canciones",
"Альбом": "Álbum",
"Подборка": "Colección",
"Синглы и прочее": "Sencillos y otros",
"Реклама": "Anuncio",
"Убрать рекламу": "Quitar anuncios",
"Язык интерфейса": "Idioma de la interfaz",
"Язык": "Idioma",
"треков": "canciones",
"альбомов": "álbumes",
"прослушиваний": "reproducciones",
"Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Elige el idioma de la app. Algunos mensajes pueden seguir en ruso."
}
};
  for (const [lang, scan, rap] of [["en","Scan QR code","Rap"],["uk","Сканувати QR","Реп"],["de","QR-Code scannen","Rap"],["es","Escanear QR","Rap"]]) Object.assign(DICT[lang], {"Сканировать QR":scan,"РЭП":rap});
  const scannerStrings = {en:["Point the camera at the QR code","QR from image","Automatic scanning","Flashlight","QR code not found"],uk:["Наведіть камеру на QR-код","QR із зображення","Автоматичне сканування","Ліхтарик","QR-код не знайдено"],de:["Kamera auf den QR-Code richten","QR aus Bild","Automatisches Scannen","Taschenlampe","QR-Code nicht gefunden"],es:["Apunta la cámara al código QR","QR desde imagen","Escaneo automático","Linterna","Código QR no encontrado"]};
  for(const [lang,words] of Object.entries(scannerStrings)) ["Наведите камеру на QR-код","QR из изображения","Автоматическое сканирование","Фонарик","QR-код не найден"].forEach((key,i)=>DICT[lang][key]=words[i]);
  for (const [lang, text] of Object.entries({en:"Point the camera at the QR code on your computer", uk:"Наведіть камеру на QR-код на комп’ютері", de:"Richte die Kamera auf den QR-Code am Computer", es:"Apunta la cámara al código QR del ordenador"})) DICT[lang]["Наведите камеру на QR-код на компьютере"] = text;
  const EXTRA = {"en": {"Конфиденциальность": "Privacy", "Моды": "Mods", "Статистика прослушиваний": "Listening statistics", "Войдите в аккаунт чек-инов, чтобы управлять передачей данных.": "Sign in to your check-in account to manage sharing.", "Разрешить передачу сводки администраторам": "Allow sharing the summary with administrators", "Синхронизировать сейчас": "Sync now", "Сначала включите передачу.": "Enable sharing first.", "Отключить и удалить серверную статистику": "Disable and delete server statistics", "Удаление ожидает связи с сервером.": "Deletion is waiting for a server connection.", "Передача разрешена на этом устройстве.": "Sharing is enabled on this device.", "Передача на этом устройстве выключена.": "Sharing is disabled on this device.", "Серверная сводка удалена. Локальная статистика сохранена.": "Server summary deleted. Local statistics kept.", "Локальная библиотека пуста. Сводка не отправлена.": "Local library is empty. Summary not sent.", "Не удалось удалить статистику.": "Could not delete statistics.", "Не удалось передать статистику.": "Could not share statistics.", "Запрос не выполнен.": "Request failed.", "Фото чек-ина": "Check-in photo", "Загружаем фото…": "Loading photo…", "Не удалось загрузить фото. Нажмите, чтобы повторить.": "Could not load photo. Tap to retry.", "Выберите фото размером до 15 МБ.": "Choose a photo up to 15 MB.", "Не удалось сжать фото до допустимого размера.": "Could not compress photo to the allowed size.", "Логин": "Username", "Пароль": "Password", "Код страны (необязательно, например SE)": "Country code (optional, e.g. SE)", "При регистрации разрешаю сохранить указанную страну для администраторов": "Allow administrators to see the country I provide at registration", "Пароль должен содержать от 12 символов.": "Password must contain at least 12 characters.", "Введите двухбуквенный код страны.": "Enter a two-letter country code.", "Общая лента": "Public feed", "Войти": "Sign in", "Создать аккаунт": "Create account", "Как проходит день?": "How is your day going?", "Текст чек-ина": "Check-in text", "Фото": "Photo", "К ленте": "Back to feed", "Мой профиль": "My profile", "Аватар аккаунта": "Account avatar", "Сменить аватар": "Change avatar", "Выйти": "Sign out", "Прикрепить фото": "Attach photo", "Опубликовать": "Publish", "Показать все": "Show all", "Только подписки": "Following only", "Профиль чек-инов": "Check-in profile", "Мои публикации": "My posts", "Показать ещё": "Show more", "Здесь пока нет чек-инов.": "No check-ins yet.", "Отписаться": "Unfollow", "Подписаться": "Follow", "Комментарий": "Comment", "Отправить": "Send", "Время прослушивания": "Listening time", "Прослушиваний": "Plays", "Треков в библиотеке": "Tracks in library", "Топ артистов": "Top artists", "Любимые треки": "Favorite tracks", "Итоги месяца": "Monthly recap", "Итоги появятся в начале следующего месяца: любимый трек, артист, настроение и многое другое. Просто слушай музыку.": "Your recap arrives at the start of next month: favorite track, artist, mood and more. Just keep listening.", "Пока пусто. Послушай музыку — здесь появятся любимые артисты и треки.": "Nothing here yet. Listen to music to see favorite artists and tracks.", "Свой": "Custom", "Плоский": "Flat", "Бас": "Bass", "Вокал": "Vocals", "Высокие": "Treble", "Рок": "Rock", "Поп": "Pop", "Электроника": "Electronic", "Сохранить": "Save", "Теги": "Tags", "+ в плейлист": "+ to playlist", "Убрать": "Remove", "Обложка сохранена": "Cover saved", "Обложка удалена": "Cover removed", "Не удалось открыть изображение": "Could not open image", "Библиотека пуста": "Library is empty", "Без названия": "Untitled", "Неизвестный артист": "Unknown artist", "Грустный": "Sad", "Весёлый": "Happy", "Спокойный": "Calm", "Энергичный": "Energetic", "Романтичный": "Romantic", "Мрачный": "Dark", "Мечтательный": "Dreamy", "Фокус": "Focus", "Спорт": "Workout", "Ночь": "Night", "Дорога": "Travel", "Вечеринка": "Party", "Сон": "Sleep", "Как настроение?": "How are you feeling?", "Грустно": "Sad", "Спокойно": "Calm", "Нормально": "Okay", "Бодро": "Energetic", "Радостно": "Happy", "Напряжённо": "Stressed", "Сколько сил?": "How much energy?", "Почти нет": "Almost none", "Средне": "Medium", "Полно": "Full of energy", "Чем займёшься?": "What will you do?", "Учёба / работа": "Study / work", "Отдых": "Relax", "Встреча": "Meetup", "Ночь / сон": "Night / sleep", "Доброе утро": "Good morning", "Новый день": "New day", "Вечерний выдох": "Evening unwind", "Ночной режим": "Night mode", "Начать": "Start", "Подбираю музыку…": "Selecting music…", "Пересобрать": "Regenerate", "Заново": "Start over", "В плейлисты": "To playlists", "Сохранено ✓": "Saved ✓", "Добавь треки в библиотеку — и я соберу плейлист дня.": "Add tracks to your library to create a daily playlist.", "Скачать": "Download", "Здесь пока пусто": "Nothing here yet", "Всё синхронизировано": "All synced", "Синхронизация завершена": "Sync complete", "Синхронизация остановлена": "Sync stopped", "Нет связи с ПК": "No connection to PC", "Подключено": "Connected", "Уведомления включены": "Notifications enabled", "Не удалось воспроизвести трек": "Could not play track", "Неверная ссылка": "Invalid link", "Загрузки удалены": "Downloads deleted", "Скопировано": "Copied", "Не удалось": "Failed", "Настроение месяца": "Mood of the month", "Самый музыкальный день": "Most musical day", "Открытия": "Discoveries", "Вот и весь месяц": "That's the month", "Скопировать итоги": "Copy recap", "Итоги месяца готовы": "Monthly recap is ready", "Пока без тегов": "No tags yet", "По желанию можно передать администраторам сервиса сводку из локальной библиотеки Windows: время, число прослушиваний, размер библиотеки и названия любимых артистов и треков. История по времени, файлы и пути не отправляются. Включайте только для своей библиотеки.": "Optionally share a summary of your Windows library with service administrators: listening time, play count, library size and favorite artist and track names. No timestamped history, files or paths are sent. Enable only for your own library.", "Эта версия не передаёт локальные прослушивания. Управлять автоматической передачей можно на Windows.": "This version does not share local plays. Manage automatic sharing on Windows.", "Перед удалением отключите передачу на других устройствах, иначе они смогут отправить сводку снова.": "Before deleting, disable sharing on other devices or they may send the summary again.", "Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Choose the app language. Some messages may still be in Russian."}, "uk": {"Конфиденциальность": "Конфіденційність", "Моды": "Моди", "Статистика прослушиваний": "Статистика прослуховувань", "Войдите в аккаунт чек-инов, чтобы управлять передачей данных.": "Увійдіть в акаунт чек-інів, щоб керувати передаванням даних.", "Разрешить передачу сводки администраторам": "Дозволити передавання зведення адміністраторам", "Синхронизировать сейчас": "Синхронізувати зараз", "Сначала включите передачу.": "Спочатку увімкніть передавання.", "Отключить и удалить серверную статистику": "Вимкнути й видалити серверну статистику", "Удаление ожидает связи с сервером.": "Видалення очікує з’єднання із сервером.", "Передача разрешена на этом устройстве.": "Передавання дозволено на цьому пристрої.", "Передача на этом устройстве выключена.": "Передавання на цьому пристрої вимкнено.", "Серверная сводка удалена. Локальная статистика сохранена.": "Серверне зведення видалено. Локальну статистику збережено.", "Локальная библиотека пуста. Сводка не отправлена.": "Локальна бібліотека порожня. Зведення не надіслано.", "Не удалось удалить статистику.": "Не вдалося видалити статистику.", "Не удалось передать статистику.": "Не вдалося передати статистику.", "Запрос не выполнен.": "Запит не виконано.", "Фото чек-ина": "Фото чек-іну", "Загружаем фото…": "Завантажуємо фото…", "Не удалось загрузить фото. Нажмите, чтобы повторить.": "Не вдалося завантажити фото. Натисніть, щоб повторити.", "Выберите фото размером до 15 МБ.": "Виберіть фото розміром до 15 МБ.", "Не удалось сжать фото до допустимого размера.": "Не вдалося стиснути фото до дозволеного розміру.", "Логин": "Логін", "Пароль": "Пароль", "Код страны (необязательно, например SE)": "Код країни (необов’язково, наприклад SE)", "При регистрации разрешаю сохранить указанную страну для администраторов": "Дозволяю адміністраторам бачити країну, вказану під час реєстрації", "Пароль должен содержать от 12 символов.": "Пароль має містити щонайменше 12 символів.", "Введите двухбуквенный код страны.": "Введіть дволітерний код країни.", "Общая лента": "Загальна стрічка", "Войти": "Увійти", "Создать аккаунт": "Створити акаунт", "Как проходит день?": "Як минає день?", "Текст чек-ина": "Текст чек-іну", "Фото": "Фото", "К ленте": "До стрічки", "Мой профиль": "Мій профіль", "Аватар аккаунта": "Аватар акаунта", "Сменить аватар": "Змінити аватар", "Выйти": "Вийти", "Прикрепить фото": "Прикріпити фото", "Опубликовать": "Опублікувати", "Показать все": "Показати всі", "Только подписки": "Лише підписки", "Профиль чек-инов": "Профіль чек-інів", "Мои публикации": "Мої публікації", "Показать ещё": "Показати ще", "Здесь пока нет чек-инов.": "Тут поки немає чек-інів.", "Отписаться": "Відписатися", "Подписаться": "Підписатися", "Комментарий": "Коментар", "Отправить": "Надіслати", "Время прослушивания": "Час прослуховування", "Прослушиваний": "Прослуховувань", "Треков в библиотеке": "Треків у бібліотеці", "Топ артистов": "Топ артистів", "Любимые треки": "Улюблені треки", "Итоги месяца": "Підсумки місяця", "Итоги появятся в начале следующего месяца: любимый трек, артист, настроение и многое другое. Просто слушай музыку.": "Підсумки з’являться на початку наступного місяця: улюблений трек, артист, настрій та багато іншого. Просто слухай музику.", "Пока пусто. Послушай музыку — здесь появятся любимые артисты и треки.": "Поки порожньо. Послухай музику, і тут з’являться улюблені артисти й треки.", "Свой": "Власний", "Плоский": "Рівний", "Бас": "Бас", "Вокал": "Вокал", "Высокие": "Високі", "Рок": "Рок", "Поп": "Поп", "Электроника": "Електроніка", "Сохранить": "Зберегти", "Теги": "Теги", "+ в плейлист": "+ до плейліста", "Убрать": "Прибрати", "Обложка сохранена": "Обкладинку збережено", "Обложка удалена": "Обкладинку видалено", "Не удалось открыть изображение": "Не вдалося відкрити зображення", "Библиотека пуста": "Бібліотека порожня", "Без названия": "Без назви", "Неизвестный артист": "Невідомий артист", "Грустный": "Сумний", "Весёлый": "Веселий", "Спокойный": "Спокійний", "Энергичный": "Енергійний", "Романтичный": "Романтичний", "Мрачный": "Похмурий", "Мечтательный": "Мрійливий", "Фокус": "Фокус", "Спорт": "Спорт", "Ночь": "Ніч", "Дорога": "Дорога", "Вечеринка": "Вечірка", "Сон": "Сон", "Как настроение?": "Який настрій?", "Грустно": "Сумно", "Спокойно": "Спокійно", "Нормально": "Нормально", "Бодро": "Бадьоро", "Радостно": "Радісно", "Напряжённо": "Напружено", "Сколько сил?": "Скільки сил?", "Почти нет": "Майже немає", "Средне": "Середньо", "Полно": "Повно", "Чем займёшься?": "Чим займатимешся?", "Учёба / работа": "Навчання / робота", "Отдых": "Відпочинок", "Встреча": "Зустріч", "Ночь / сон": "Ніч / сон", "Доброе утро": "Доброго ранку", "Новый день": "Новий день", "Вечерний выдох": "Вечірній відпочинок", "Ночной режим": "Нічний режим", "Начать": "Почати", "Подбираю музыку…": "Підбираю музику…", "Пересобрать": "Перезібрати", "Заново": "Заново", "В плейлисты": "До плейлістів", "Сохранено ✓": "Збережено ✓", "Добавь треки в библиотеку — и я соберу плейлист дня.": "Додай треки до бібліотеки, щоб створити плейліст дня.", "Скачать": "Завантажити", "Здесь пока пусто": "Тут поки порожньо", "Всё синхронизировано": "Усе синхронізовано", "Синхронизация завершена": "Синхронізацію завершено", "Синхронизация остановлена": "Синхронізацію зупинено", "Нет связи с ПК": "Немає зв’язку з ПК", "Подключено": "Підключено", "Уведомления включены": "Сповіщення увімкнено", "Не удалось воспроизвести трек": "Не вдалося відтворити трек", "Неверная ссылка": "Неправильне посилання", "Загрузки удалены": "Завантаження видалено", "Скопировано": "Скопійовано", "Не удалось": "Не вдалося", "Настроение месяца": "Настрій місяця", "Самый музыкальный день": "Наймузичніший день", "Открытия": "Відкриття", "Вот и весь месяц": "Ось і весь місяць", "Скопировать итоги": "Скопіювати підсумки", "Итоги месяца готовы": "Підсумки місяця готові", "Пока без тегов": "Поки без тегів", "По желанию можно передать администраторам сервиса сводку из локальной библиотеки Windows: время, число прослушиваний, размер библиотеки и названия любимых артистов и треков. История по времени, файлы и пути не отправляются. Включайте только для своей библиотеки.": "За бажанням можна передати адміністраторам зведення бібліотеки Windows: час, кількість прослуховувань, розмір бібліотеки та назви улюблених артистів і треків. Історія за часом, файли та шляхи не надсилаються. Вмикайте лише для власної бібліотеки.", "Эта версия не передаёт локальные прослушивания. Управлять автоматической передачей можно на Windows.": "Ця версія не передає локальні прослуховування. Керувати автоматичним передаванням можна у Windows.", "Перед удалением отключите передачу на других устройствах, иначе они смогут отправить сводку снова.": "Перед видаленням вимкніть передавання на інших пристроях, інакше вони зможуть надіслати зведення знову.", "Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Вибери мову застосунку. Деякі повідомлення можуть залишатися російською."}, "de": {"Конфиденциальность": "Datenschutz", "Моды": "Mods", "Статистика прослушиваний": "Hörstatistik", "Войдите в аккаунт чек-инов, чтобы управлять передачей данных.": "Melde dich bei deinem Check-in-Konto an, um die Datenfreigabe zu verwalten.", "Разрешить передачу сводки администраторам": "Zusammenfassung für Administratoren freigeben", "Синхронизировать сейчас": "Jetzt synchronisieren", "Сначала включите передачу.": "Aktiviere zuerst die Freigabe.", "Отключить и удалить серверную статистику": "Deaktivieren und Serverstatistik löschen", "Удаление ожидает связи с сервером.": "Löschen wartet auf eine Serververbindung.", "Передача разрешена на этом устройстве.": "Freigabe auf diesem Gerät aktiviert.", "Передача на этом устройстве выключена.": "Freigabe auf diesem Gerät deaktiviert.", "Серверная сводка удалена. Локальная статистика сохранена.": "Serverübersicht gelöscht. Lokale Statistik bleibt erhalten.", "Локальная библиотека пуста. Сводка не отправлена.": "Lokale Bibliothek ist leer. Keine Zusammenfassung gesendet.", "Не удалось удалить статистику.": "Statistik konnte nicht gelöscht werden.", "Не удалось передать статистику.": "Statistik konnte nicht übertragen werden.", "Запрос не выполнен.": "Anfrage fehlgeschlagen.", "Фото чек-ина": "Check-in-Foto", "Загружаем фото…": "Foto wird geladen…", "Не удалось загрузить фото. Нажмите, чтобы повторить.": "Foto konnte nicht geladen werden. Tippe zum Wiederholen.", "Выберите фото размером до 15 МБ.": "Wähle ein Foto bis 15 MB.", "Не удалось сжать фото до допустимого размера.": "Foto konnte nicht ausreichend komprimiert werden.", "Логин": "Benutzername", "Пароль": "Passwort", "Код страны (необязательно, например SE)": "Ländercode (optional, z. B. SE)", "При регистрации разрешаю сохранить указанную страну для администраторов": "Administratoren dürfen das bei der Registrierung angegebene Land sehen", "Пароль должен содержать от 12 символов.": "Das Passwort muss mindestens 12 Zeichen enthalten.", "Введите двухбуквенный код страны.": "Gib einen zweistelligen Ländercode ein.", "Общая лента": "Öffentlicher Feed", "Войти": "Anmelden", "Создать аккаунт": "Konto erstellen", "Как проходит день?": "Wie läuft dein Tag?", "Текст чек-ина": "Check-in-Text", "Фото": "Foto", "К ленте": "Zum Feed", "Мой профиль": "Mein Profil", "Аватар аккаунта": "Profilbild", "Сменить аватар": "Profilbild ändern", "Выйти": "Abmelden", "Прикрепить фото": "Foto anhängen", "Опубликовать": "Veröffentlichen", "Показать все": "Alle anzeigen", "Только подписки": "Nur gefolgte Konten", "Профиль чек-инов": "Check-in-Profil", "Мои публикации": "Meine Beiträge", "Показать ещё": "Mehr anzeigen", "Здесь пока нет чек-инов.": "Noch keine Check-ins.", "Отписаться": "Entfolgen", "Подписаться": "Folgen", "Комментарий": "Kommentar", "Отправить": "Senden", "Время прослушивания": "Hörzeit", "Прослушиваний": "Wiedergaben", "Треков в библиотеке": "Titel in der Bibliothek", "Топ артистов": "Top-Künstler", "Любимые треки": "Lieblingstitel", "Итоги месяца": "Monatsrückblick", "Итоги появятся в начале следующего месяца: любимый трек, артист, настроение и многое другое. Просто слушай музыку.": "Dein Rückblick erscheint zu Beginn des nächsten Monats: Lieblingstitel, Künstler, Stimmung und mehr. Hör einfach weiter.", "Пока пусто. Послушай музыку — здесь появятся любимые артисты и треки.": "Noch leer. Hör Musik, um Lieblingstitel und Künstler zu sehen.", "Свой": "Benutzerdefiniert", "Плоский": "Linear", "Бас": "Bass", "Вокал": "Gesang", "Высокие": "Höhen", "Рок": "Rock", "Поп": "Pop", "Электроника": "Elektronik", "Сохранить": "Speichern", "Теги": "Tags", "+ в плейлист": "+ zur Playlist", "Убрать": "Entfernen", "Обложка сохранена": "Cover gespeichert", "Обложка удалена": "Cover entfernt", "Не удалось открыть изображение": "Bild konnte nicht geöffnet werden", "Библиотека пуста": "Bibliothek ist leer", "Без названия": "Ohne Titel", "Неизвестный артист": "Unbekannter Künstler", "Грустный": "Traurig", "Весёлый": "Fröhlich", "Спокойный": "Ruhig", "Энергичный": "Energetisch", "Романтичный": "Romantisch", "Мрачный": "Düster", "Мечтательный": "Verträumt", "Фокус": "Fokus", "Спорт": "Sport", "Ночь": "Nacht", "Дорога": "Unterwegs", "Вечеринка": "Party", "Сон": "Schlaf", "Как настроение?": "Wie ist deine Stimmung?", "Грустно": "Traurig", "Спокойно": "Ruhig", "Нормально": "Okay", "Бодро": "Energiegeladen", "Радостно": "Fröhlich", "Напряжённо": "Angespannt", "Сколько сил?": "Wie viel Energie?", "Почти нет": "Fast keine", "Средне": "Mittel", "Полно": "Viel", "Чем займёшься?": "Was hast du vor?", "Учёба / работа": "Lernen / Arbeit", "Отдых": "Entspannung", "Встреча": "Treffen", "Ночь / сон": "Nacht / Schlaf", "Доброе утро": "Guten Morgen", "Новый день": "Neuer Tag", "Вечерний выдох": "Abendentspannung", "Ночной режим": "Nachtmodus", "Начать": "Starten", "Подбираю музыку…": "Musik wird ausgewählt…", "Пересобрать": "Neu erstellen", "Заново": "Von vorne", "В плейлисты": "Zu Playlists", "Сохранено ✓": "Gespeichert ✓", "Добавь треки в библиотеку — и я соберу плейлист дня.": "Füge Titel zur Bibliothek hinzu, um eine Tagesplaylist zu erstellen.", "Скачать": "Herunterladen", "Здесь пока пусто": "Noch leer", "Всё синхронизировано": "Alles synchronisiert", "Синхронизация завершена": "Synchronisierung abgeschlossen", "Синхронизация остановлена": "Synchronisierung gestoppt", "Нет связи с ПК": "Keine PC-Verbindung", "Подключено": "Verbunden", "Уведомления включены": "Benachrichtigungen aktiviert", "Не удалось воспроизвести трек": "Titel konnte nicht abgespielt werden", "Неверная ссылка": "Ungültiger Link", "Загрузки удалены": "Downloads gelöscht", "Скопировано": "Kopiert", "Не удалось": "Fehlgeschlagen", "Настроение месяца": "Stimmung des Monats", "Самый музыкальный день": "Musikreichster Tag", "Открытия": "Entdeckungen", "Вот и весь месяц": "Das war der Monat", "Скопировать итоги": "Rückblick kopieren", "Итоги месяца готовы": "Monatsrückblick ist fertig", "Пока без тегов": "Noch keine Tags", "По желанию можно передать администраторам сервиса сводку из локальной библиотеки Windows: время, число прослушиваний, размер библиотеки и названия любимых артистов и треков. История по времени, файлы и пути не отправляются. Включайте только для своей библиотеки.": "Du kannst Administratoren eine Zusammenfassung deiner Windows-Bibliothek freigeben: Hörzeit, Wiedergaben, Bibliotheksgröße sowie Lieblingskünstler und Titel. Keine zeitbezogene Historie, Dateien oder Pfade werden gesendet. Nur für deine eigene Bibliothek aktivieren.", "Эта версия не передаёт локальные прослушивания. Управлять автоматической передачей можно на Windows.": "Diese Version überträgt keine lokalen Wiedergaben. Automatische Freigabe lässt sich unter Windows verwalten.", "Перед удалением отключите передачу на других устройствах, иначе они смогут отправить сводку снова.": "Deaktiviere die Freigabe vor dem Löschen auf anderen Geräten, sonst können sie die Zusammenfassung erneut senden.", "Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Wähle die App-Sprache. Einige Meldungen können noch auf Russisch sein."}, "es": {"Конфиденциальность": "Privacidad", "Моды": "Mods", "Статистика прослушиваний": "Estadísticas de escucha", "Войдите в аккаунт чек-инов, чтобы управлять передачей данных.": "Inicia sesión en tu cuenta de check-ins para gestionar el uso compartido.", "Разрешить передачу сводки администраторам": "Permitir compartir el resumen con administradores", "Синхронизировать сейчас": "Sincronizar ahora", "Сначала включите передачу.": "Activa primero el uso compartido.", "Отключить и удалить серверную статистику": "Desactivar y borrar las estadísticas del servidor", "Удаление ожидает связи с сервером.": "El borrado espera una conexión con el servidor.", "Передача разрешена на этом устройстве.": "Uso compartido activado en este dispositivo.", "Передача на этом устройстве выключена.": "Uso compartido desactivado en este dispositivo.", "Серверная сводка удалена. Локальная статистика сохранена.": "Resumen del servidor borrado. Se conservan las estadísticas locales.", "Локальная библиотека пуста. Сводка не отправлена.": "La biblioteca local está vacía. Resumen no enviado.", "Не удалось удалить статистику.": "No se pudieron borrar las estadísticas.", "Не удалось передать статистику.": "No se pudieron compartir las estadísticas.", "Запрос не выполнен.": "Error en la solicitud.", "Фото чек-ина": "Foto del check-in", "Загружаем фото…": "Cargando foto…", "Не удалось загрузить фото. Нажмите, чтобы повторить.": "No se pudo cargar la foto. Pulsa para reintentar.", "Выберите фото размером до 15 МБ.": "Elige una foto de hasta 15 MB.", "Не удалось сжать фото до допустимого размера.": "No se pudo comprimir la foto al tamaño permitido.", "Логин": "Usuario", "Пароль": "Contraseña", "Код страны (необязательно, например SE)": "Código de país (opcional, p. ej. SE)", "При регистрации разрешаю сохранить указанную страну для администраторов": "Permitir a administradores ver el país indicado al registrarme", "Пароль должен содержать от 12 символов.": "La contraseña debe tener al menos 12 caracteres.", "Введите двухбуквенный код страны.": "Introduce un código de país de dos letras.", "Общая лента": "Feed público", "Войти": "Iniciar sesión", "Создать аккаунт": "Crear cuenta", "Как проходит день?": "¿Cómo va tu día?", "Текст чек-ина": "Texto del check-in", "Фото": "Foto", "К ленте": "Volver al feed", "Мой профиль": "Mi perfil", "Аватар аккаунта": "Avatar de la cuenta", "Сменить аватар": "Cambiar avatar", "Выйти": "Cerrar sesión", "Прикрепить фото": "Adjuntar foto", "Опубликовать": "Publicar", "Показать все": "Mostrar todo", "Только подписки": "Solo seguidos", "Профиль чек-инов": "Perfil de check-ins", "Мои публикации": "Mis publicaciones", "Показать ещё": "Mostrar más", "Здесь пока нет чек-инов.": "Aún no hay check-ins.", "Отписаться": "Dejar de seguir", "Подписаться": "Seguir", "Комментарий": "Comentario", "Отправить": "Enviar", "Время прослушивания": "Tiempo de escucha", "Прослушиваний": "Reproducciones", "Треков в библиотеке": "Canciones en la biblioteca", "Топ артистов": "Artistas principales", "Любимые треки": "Canciones favoritas", "Итоги месяца": "Resumen mensual", "Итоги появятся в начале следующего месяца: любимый трек, артист, настроение и многое другое. Просто слушай музыку.": "Tu resumen llegará al inicio del próximo mes: canción, artista, estado de ánimo y más. Sigue escuchando música.", "Пока пусто. Послушай музыку — здесь появятся любимые артисты и треки.": "Aún está vacío. Escucha música para ver tus artistas y canciones favoritas.", "Свой": "Personalizado", "Плоский": "Plano", "Бас": "Graves", "Вокал": "Voz", "Высокие": "Agudos", "Рок": "Rock", "Поп": "Pop", "Электроника": "Electrónica", "Сохранить": "Guardar", "Теги": "Etiquetas", "+ в плейлист": "+ a playlist", "Убрать": "Quitar", "Обложка сохранена": "Portada guardada", "Обложка удалена": "Portada eliminada", "Не удалось открыть изображение": "No se pudo abrir la imagen", "Библиотека пуста": "La biblioteca está vacía", "Без названия": "Sin título", "Неизвестный артист": "Artista desconocido", "Грустный": "Triste", "Весёлый": "Alegre", "Спокойный": "Tranquilo", "Энергичный": "Enérgico", "Романтичный": "Romántico", "Мрачный": "Sombrío", "Мечтательный": "Soñador", "Фокус": "Concentración", "Спорт": "Deporte", "Ночь": "Noche", "Дорога": "Viaje", "Вечеринка": "Fiesta", "Сон": "Sueño", "Как настроение?": "¿Cómo te sientes?", "Грустно": "Triste", "Спокойно": "En calma", "Нормально": "Bien", "Бодро": "Con energía", "Радостно": "Alegre", "Напряжённо": "Con tensión", "Сколько сил?": "¿Cuánta energía?", "Почти нет": "Casi ninguna", "Средне": "Media", "Полно": "Mucha", "Чем займёшься?": "¿Qué vas a hacer?", "Учёба / работа": "Estudio / trabajo", "Отдых": "Descanso", "Встреча": "Encuentro", "Ночь / сон": "Noche / sueño", "Доброе утро": "Buenos días", "Новый день": "Nuevo día", "Вечерний выдох": "Relajación nocturna", "Ночной режим": "Modo nocturno", "Начать": "Empezar", "Подбираю музыку…": "Seleccionando música…", "Пересобрать": "Regenerar", "Заново": "Empezar de nuevo", "В плейлисты": "A playlists", "Сохранено ✓": "Guardado ✓", "Добавь треки в библиотеку — и я соберу плейлист дня.": "Añade canciones a la biblioteca para crear una playlist del día.", "Скачать": "Descargar", "Здесь пока пусто": "Aún está vacío", "Всё синхронизировано": "Todo sincronizado", "Синхронизация завершена": "Sincronización completada", "Синхронизация остановлена": "Sincronización detenida", "Нет связи с ПК": "Sin conexión al PC", "Подключено": "Conectado", "Уведомления включены": "Notificaciones activadas", "Не удалось воспроизвести трек": "No se pudo reproducir la canción", "Неверная ссылка": "Enlace no válido", "Загрузки удалены": "Descargas borradas", "Скопировано": "Copiado", "Не удалось": "Error", "Настроение месяца": "Estado de ánimo del mes", "Самый музыкальный день": "Día más musical", "Открытия": "Descubrimientos", "Вот и весь месяц": "Así fue el mes", "Скопировать итоги": "Copiar resumen", "Итоги месяца готовы": "El resumen mensual está listo", "Пока без тегов": "Aún sin etiquetas", "По желанию можно передать администраторам сервиса сводку из локальной библиотеки Windows: время, число прослушиваний, размер библиотеки и названия любимых артистов и треков. История по времени, файлы и пути не отправляются. Включайте только для своей библиотеки.": "Puedes compartir un resumen de tu biblioteca de Windows con administradores: tiempo, reproducciones, tamaño y nombres de artistas y canciones favoritos. No se envían historiales con fechas, archivos ni rutas. Actívalo solo para tu propia biblioteca.", "Эта версия не передаёт локальные прослушивания. Управлять автоматической передачей можно на Windows.": "Esta versión no comparte reproducciones locales. Gestiona el envío automático en Windows.", "Перед удалением отключите передачу на других устройствах, иначе они смогут отправить сводку снова.": "Antes de borrar, desactiva el envío en otros dispositivos o podrán volver a enviar el resumen.", "Выбери язык приложения. Названия подписей и сообщений переведены не везде.": "Elige el idioma de la aplicación. Algunos mensajes pueden seguir en ruso."}};
  for (const code of Object.keys(EXTRA)) Object.assign(DICT[code], EXTRA[code]);
  const MORE = {"en": {"Смотреть итоги": "View recap", "Твой любимый трек и артист месяца ждут тебя": "Your favorite track and artist of the month are waiting", "Запусти авто-теги в библиотеке, и здесь появится настроение месяца и любимые жанры.": "Run auto-tagging in the library to see your monthly mood and favorite genres.", "Ответь на 3 вопроса — соберу плейлист на сегодня.": "Answer 3 questions to create today's playlist.", "Телефон подключён": "Phone connected", "Телефон синхронизируется…": "Phone syncing…", "Ждём телефон…": "Waiting for phone…", "Отправить на телефон": "Send to phone", "Установить приложение": "Install app", "Скопировано ✓": "Copied ✓", "Копировать ссылку": "Copy link", "Подключаю телефон…": "Connecting phone…", "Подключено по беспроводной отладке.": "Connected via wireless debugging.", "Адрес сопряжения": "Pairing address", "Код сопряжения": "Pairing code", "Адрес отладки": "Debugging address", "Ищу ПК в сети…": "Looking for PC on network…", "ПК найден": "PC found", "Синхронизация уже идёт": "Sync already running", "Всё уже скачано": "Everything already downloaded", "Связь с ПК потеряна": "Connection to PC lost", "Вставь ссылку с ПК": "Paste link from PC", "Сначала вставь ссылку с ПК": "Paste the link from PC first"}, "uk": {"Смотреть итоги": "Переглянути підсумки", "Твой любимый трек и артист месяца ждут тебя": "Твій улюблений трек і артист місяця чекають", "Запусти авто-теги в библиотеке, и здесь появится настроение месяца и любимые жанры.": "Запусти автотеги в бібліотеці, щоб побачити настрій місяця та улюблені жанри.", "Ответь на 3 вопроса — соберу плейлист на сегодня.": "Відповідай на 3 запитання, щоб створити плейліст на сьогодні.", "Телефон подключён": "Телефон підключено", "Телефон синхронизируется…": "Телефон синхронізується…", "Ждём телефон…": "Очікуємо телефон…", "Отправить на телефон": "Надіслати на телефон", "Установить приложение": "Встановити застосунок", "Скопировано ✓": "Скопійовано ✓", "Копировать ссылку": "Копіювати посилання", "Подключаю телефон…": "Підключаємо телефон…", "Подключено по беспроводной отладке.": "Підключено через бездротове налагодження.", "Адрес сопряжения": "Адреса сполучення", "Код сопряжения": "Код сполучення", "Адрес отладки": "Адреса налагодження", "Ищу ПК в сети…": "Шукаємо ПК у мережі…", "ПК найден": "ПК знайдено", "Синхронизация уже идёт": "Синхронізація вже триває", "Всё уже скачано": "Усе вже завантажено", "Связь с ПК потеряна": "Зв’язок із ПК втрачено", "Вставь ссылку с ПК": "Встав посилання з ПК", "Сначала вставь ссылку с ПК": "Спочатку встав посилання з ПК"}, "de": {"Смотреть итоги": "Rückblick ansehen", "Твой любимый трек и артист месяца ждут тебя": "Dein Lieblingstitel und Künstler des Monats warten", "Запусти авто-теги в библиотеке, и здесь появится настроение месяца и любимые жанры.": "Starte Auto-Tags in der Bibliothek, um Monatsstimmung und Lieblingsgenres zu sehen.", "Ответь на 3 вопроса — соберу плейлист на сегодня.": "Beantworte 3 Fragen für deine heutige Playlist.", "Телефон подключён": "Telefon verbunden", "Телефон синхронизируется…": "Telefon wird synchronisiert…", "Ждём телефон…": "Warte auf Telefon…", "Отправить на телефон": "An Telefon senden", "Установить приложение": "App installieren", "Скопировано ✓": "Kopiert ✓", "Копировать ссылку": "Link kopieren", "Подключаю телефон…": "Telefon wird verbunden…", "Подключено по беспроводной отладке.": "Über WLAN-Debugging verbunden.", "Адрес сопряжения": "Kopplungsadresse", "Код сопряжения": "Kopplungscode", "Адрес отладки": "Debugging-Adresse", "Ищу ПК в сети…": "Suche PC im Netzwerk…", "ПК найден": "PC gefunden", "Синхронизация уже идёт": "Synchronisierung läuft bereits", "Всё уже скачано": "Alles bereits heruntergeladen", "Связь с ПК потеряна": "PC-Verbindung verloren", "Вставь ссылку с ПК": "Link vom PC einfügen", "Сначала вставь ссылку с ПК": "Füge zuerst den Link vom PC ein"}, "es": {"Смотреть итоги": "Ver resumen", "Твой любимый трек и артист месяца ждут тебя": "Tu canción y artista del mes te esperan", "Запусти авто-теги в библиотеке, и здесь появится настроение месяца и любимые жанры.": "Activa las etiquetas automáticas para ver el estado de ánimo y los géneros favoritos.", "Ответь на 3 вопроса — соберу плейлист на сегодня.": "Responde 3 preguntas para crear la playlist de hoy.", "Телефон подключён": "Teléfono conectado", "Телефон синхронизируется…": "Sincronizando teléfono…", "Ждём телефон…": "Esperando el teléfono…", "Отправить на телефон": "Enviar al teléfono", "Установить приложение": "Instalar aplicación", "Скопировано ✓": "Copiado ✓", "Копировать ссылку": "Copiar enlace", "Подключаю телефон…": "Conectando el teléfono…", "Подключено по беспроводной отладке.": "Conectado mediante depuración inalámbrica.", "Адрес сопряжения": "Dirección de vinculación", "Код сопряжения": "Código de vinculación", "Адрес отладки": "Dirección de depuración", "Ищу ПК в сети…": "Buscando PC en la red…", "ПК найден": "PC encontrado", "Синхронизация уже идёт": "Ya se está sincronizando", "Всё уже скачано": "Todo ya está descargado", "Связь с ПК потеряна": "Conexión al PC perdida", "Вставь ссылку с ПК": "Pega el enlace del PC", "Сначала вставь ссылку с ПК": "Pega primero el enlace del PC"}};
  for (const code of Object.keys(MORE)) Object.assign(DICT[code], MORE[code]);
  const TERMS = {"en": {"Условия использования и конфиденциальность": "Terms of use and privacy", "Для работы аккаунта сервер хранит логин, данные профиля, даты регистрации и входа, публикации, комментарии, лайки и подписки. Администраторы могут просматривать эти данные для управления сервисом.": "To operate your account, the server stores your username, profile data, registration and sign-in dates, posts, comments, likes and follows. Administrators may view this data to manage the service.", "Статистика прослушиваний (время, количество, размер библиотеки, любимые треки и артисты) передаётся администраторам только при отдельном разрешении в настройках конфиденциальности. Без этого разрешения вход и регистрация доступны. Разрешение можно отозвать и удалить серверную сводку в настройках.": "Listening statistics (time, play count, library size, favorite tracks and artists) are shared with administrators only if you separately allow this in privacy settings. You can sign in or register without allowing it. You can withdraw permission and delete the server summary in settings.", "Я согласен с условиями использования": "I agree to the terms of use", "Для входа или регистрации примите условия использования.": "Accept the terms of use to sign in or register.", "Не публикуйте чужие личные данные без разрешения.": "Do not post other people’s personal data without permission.", "Сеанс завершён.": "Session ended.", "Вы вышли на этом устройстве. Сервер не подтвердил завершение сеанса.": "You signed out on this device. The server did not confirm the end of the session."}, "uk": {"Условия использования и конфиденциальность": "Умови використання та конфіденційність", "Для работы аккаунта сервер хранит логин, данные профиля, даты регистрации и входа, публикации, комментарии, лайки и подписки. Администраторы могут просматривать эти данные для управления сервисом.": "Для роботи акаунта сервер зберігає логін, дані профілю, дати реєстрації та входу, публікації, коментарі, вподобання та підписки. Адміністратори можуть переглядати ці дані для керування сервісом.", "Статистика прослушиваний (время, количество, размер библиотеки, любимые треки и артисты) передаётся администраторам только при отдельном разрешении в настройках конфиденциальности. Без этого разрешения вход и регистрация доступны. Разрешение можно отозвать и удалить серверную сводку в настройках.": "Статистика прослуховувань (час, кількість, розмір бібліотеки, улюблені треки та артисти) передається адміністраторам лише за окремим дозволом у налаштуваннях конфіденційності. Без цього дозволу вхід і реєстрація доступні. Дозвіл можна відкликати та видалити серверне зведення в налаштуваннях.", "Я согласен с условиями использования": "Я погоджуюся з умовами використання", "Для входа или регистрации примите условия использования.": "Для входу або реєстрації прийміть умови використання.", "Не публикуйте чужие личные данные без разрешения.": "Не публікуйте чужі персональні дані без дозволу.", "Сеанс завершён.": "Сеанс завершено.", "Вы вышли на этом устройстве. Сервер не подтвердил завершение сеанса.": "Ви вийшли на цьому пристрої. Сервер не підтвердив завершення сеансу."}, "de": {"Условия использования и конфиденциальность": "Nutzungsbedingungen und Datenschutz", "Для работы аккаунта сервер хранит логин, данные профиля, даты регистрации и входа, публикации, комментарии, лайки и подписки. Администраторы могут просматривать эти данные для управления сервисом.": "Für den Betrieb des Kontos speichert der Server Benutzernamen, Profildaten, Registrierungs- und Anmeldedaten, Beiträge, Kommentare, Likes und Abonnements. Administratoren können diese Daten zur Verwaltung des Dienstes einsehen.", "Статистика прослушиваний (время, количество, размер библиотеки, любимые треки и артисты) передаётся администраторам только при отдельном разрешении в настройках конфиденциальности. Без этого разрешения вход и регистрация доступны. Разрешение можно отозвать и удалить серверную сводку в настройках.": "Hörstatistiken (Zeit, Anzahl, Bibliotheksgröße, Lieblingstitel und Künstler) werden nur mit gesonderter Erlaubnis in den Datenschutzeinstellungen an Administratoren übermittelt. Anmeldung und Registrierung sind auch ohne Erlaubnis möglich. Die Erlaubnis kann widerrufen und die Serverstatistik in den Einstellungen gelöscht werden.", "Я согласен с условиями использования": "Ich akzeptiere die Nutzungsbedingungen", "Для входа или регистрации примите условия использования.": "Akzeptiere die Nutzungsbedingungen, um dich anzumelden oder zu registrieren.", "Не публикуйте чужие личные данные без разрешения.": "Veröffentliche keine personenbezogenen Daten anderer ohne Erlaubnis.", "Сеанс завершён.": "Sitzung beendet.", "Вы вышли на этом устройстве. Сервер не подтвердил завершение сеанса.": "Du hast dich auf diesem Gerät abgemeldet. Der Server hat das Sitzungsende nicht bestätigt."}, "es": {"Условия использования и конфиденциальность": "Condiciones de uso y privacidad", "Для работы аккаунта сервер хранит логин, данные профиля, даты регистрации и входа, публикации, комментарии, лайки и подписки. Администраторы могут просматривать эти данные для управления сервисом.": "Para gestionar la cuenta, el servidor almacena el nombre de usuario, datos del perfil, fechas de registro e inicio de sesión, publicaciones, comentarios, me gusta y seguimientos. Los administradores pueden consultar estos datos para gestionar el servicio.", "Статистика прослушиваний (время, количество, размер библиотеки, любимые треки и артисты) передаётся администраторам только при отдельном разрешении в настройках конфиденциальности. Без этого разрешения вход и регистрация доступны. Разрешение можно отозвать и удалить серверную сводку в настройках.": "Las estadísticas de escucha (tiempo, cantidad, tamaño de biblioteca, canciones y artistas favoritos) solo se comparten con los administradores si das un permiso separado en los ajustes de privacidad. Puedes iniciar sesión o registrarte sin ese permiso. Puedes revocarlo y eliminar el resumen del servidor en los ajustes.", "Я согласен с условиями использования": "Acepto las condiciones de uso", "Для входа или регистрации примите условия использования.": "Acepta las condiciones de uso para iniciar sesión o registrarte.", "Не публикуйте чужие личные данные без разрешения.": "No publiques datos personales de otras personas sin permiso.", "Сеанс завершён.": "Sesión finalizada.", "Вы вышли на этом устройстве. Сервер не подтвердил завершение сеанса.": "Has cerrado sesión en este dispositivo. El servidor no confirmó el cierre de la sesión."}};
  for (const code of Object.keys(TERMS)) Object.assign(DICT[code], TERMS[code]);
  Object.assign(DICT["en"], {"Я согласен с": "I agree to the", "условиями использования и политикой конфиденциальности": "terms of use and privacy policy", "Передача статистики": "Statistics sharing"});
  Object.assign(DICT["uk"], {"Я согласен с": "Я погоджуюся з", "условиями использования и политикой конфиденциальности": "умовами використання та політикою конфіденційності", "Передача статистики": "Передача статистики"});
  Object.assign(DICT["de"], {"Я согласен с": "Ich akzeptiere die", "условиями использования и политикой конфиденциальности": "Nutzungsbedingungen und die Datenschutzerklärung", "Передача статистики": "Statistikfreigabe"});
  Object.assign(DICT["es"], {"Я согласен с": "Acepto los", "условиями использования и политикой конфиденциальности": "términos de uso y la política de privacidad", "Передача статистики": "Compartir estadísticas"});
  Object.assign(DICT["en"], {"Введите правильный год регистрации.": "Enter the correct registration year.", "Дата регистрации не сохранена. Отправьте запрос администратору.": "The registration date is not saved. Send a request to an administrator.", "Если год неизвестен, отправьте запрос администратору. Аккаунт не удаляется автоматически.": "If the year is unknown, send a request to an administrator. The account will not be deleted automatically.", "Отправить запрос на удаление": "Send deletion request", "Запрос отправлен администратору. Аккаунт пока активен.": "Request sent to an administrator. Your account is still active."});
  Object.assign(DICT["uk"], {"Введите правильный год регистрации.": "Введіть правильний рік реєстрації.", "Дата регистрации не сохранена. Отправьте запрос администратору.": "Дату реєстрації не збережено. Надішліть запит адміністратору.", "Если год неизвестен, отправьте запрос администратору. Аккаунт не удаляется автоматически.": "Якщо рік невідомий, надішліть запит адміністратору. Обліковий запис не видаляється автоматично.", "Отправить запрос на удаление": "Надіслати запит на видалення", "Запрос отправлен администратору. Аккаунт пока активен.": "Запит надіслано адміністратору. Обліковий запис поки активний."});
  Object.assign(DICT["de"], {"Введите правильный год регистрации.": "Gib das richtige Registrierungsjahr ein.", "Дата регистрации не сохранена. Отправьте запрос администратору.": "Das Registrierungsdatum ist nicht gespeichert. Sende eine Anfrage an die Administration.", "Если год неизвестен, отправьте запрос администратору. Аккаунт не удаляется автоматически.": "Wenn das Jahr unbekannt ist, sende eine Anfrage an die Administration. Das Konto wird nicht automatisch gelöscht.", "Отправить запрос на удаление": "Löschanfrage senden", "Запрос отправлен администратору. Аккаунт пока активен.": "Anfrage gesendet. Dein Konto ist weiterhin aktiv."});
  Object.assign(DICT["es"], {"Введите правильный год регистрации.": "Introduce el año de registro correcto.", "Дата регистрации не сохранена. Отправьте запрос администратору.": "La fecha de registro no está guardada. Envía una solicitud a la administración.", "Если год неизвестен, отправьте запрос администратору. Аккаунт не удаляется автоматически.": "Si no conoces el año, envía una solicitud a la administración. La cuenta no se eliminará automáticamente.", "Отправить запрос на удаление": "Enviar solicitud de eliminación", "Запрос отправлен администратору. Аккаунт пока активен.": "Solicitud enviada a la administración. Tu cuenta sigue activa."});
  Object.assign(DICT["en"], {"Запланировать удаление": "Schedule deletion", "Подтверждаю удаление аккаунта через 7 дней": "I confirm account deletion in 7 days", "Удаление запланировано через 7 дней.": "Deletion scheduled in 7 days.", "Через 7 дней профиль, публикации, реакции, подписки и серверная статистика будут удалены. До этого запрос можно отменить. Локальная музыка останется.": "After 7 days your profile, posts, reactions, follows and server statistics will be deleted. You can cancel before then. Local music will remain.", "Удаление запланировано": "Deletion scheduled", "Запрос ожидает проверки": "Request awaiting review", "Отменить удаление": "Cancel deletion", "Запрос на удаление отменён.": "Deletion request canceled.", "Телефон подключён по Wi-Fi": "Phone connected via Wi-Fi", "Wi-Fi подключён · USB не требуется": "Wi-Fi connected · USB not required", "ADB-устройства не найдены. Для Wi-Fi через QR отладка не нужна.": "No ADB devices found. QR Wi-Fi does not require debugging."});
  Object.assign(DICT["uk"], {"Запланировать удаление": "Запланувати видалення", "Подтверждаю удаление аккаунта через 7 дней": "Підтверджую видалення облікового запису через 7 днів", "Удаление запланировано через 7 дней.": "Видалення заплановано через 7 днів.", "Через 7 дней профиль, публикации, реакции, подписки и серверная статистика будут удалены. До этого запрос можно отменить. Локальная музыка останется.": "Через 7 днів профіль, публікації, реакції, підписки й серверну статистику буде видалено. До цього запит можна скасувати. Локальна музика залишиться.", "Удаление запланировано": "Видалення заплановано", "Запрос ожидает проверки": "Запит очікує перевірки", "Отменить удаление": "Скасувати видалення", "Запрос на удаление отменён.": "Запит на видалення скасовано.", "Телефон подключён по Wi-Fi": "Телефон підключено через Wi-Fi", "Wi-Fi подключён · USB не требуется": "Wi-Fi підключено · USB не потрібен", "ADB-устройства не найдены. Для Wi-Fi через QR отладка не нужна.": "Пристрої ADB не знайдено. Для Wi-Fi через QR налагодження не потрібне."});
  Object.assign(DICT["de"], {"Запланировать удаление": "Löschung planen", "Подтверждаю удаление аккаунта через 7 дней": "Ich bestätige die Kontolöschung in 7 Tagen", "Удаление запланировано через 7 дней.": "Löschung in 7 Tagen geplant.", "Через 7 дней профиль, публикации, реакции, подписки и серверная статистика будут удалены. До этого запрос можно отменить. Локальная музыка останется.": "Nach 7 Tagen werden Profil, Beiträge, Reaktionen, Abonnements und Serverstatistiken gelöscht. Bis dahin kannst du die Anfrage widerrufen. Lokale Musik bleibt erhalten.", "Удаление запланировано": "Löschung geplant", "Запрос ожидает проверки": "Anfrage wartet auf Prüfung", "Отменить удаление": "Löschung abbrechen", "Запрос на удаление отменён.": "Löschanfrage widerrufen.", "Телефон подключён по Wi-Fi": "Telefon über WLAN verbunden", "Wi-Fi подключён · USB не требуется": "WLAN verbunden · USB nicht erforderlich", "ADB-устройства не найдены. Для Wi-Fi через QR отладка не нужна.": "Keine ADB-Geräte gefunden. WLAN per QR benötigt kein Debugging."});
  Object.assign(DICT["es"], {"Запланировать удаление": "Programar eliminación", "Подтверждаю удаление аккаунта через 7 дней": "Confirmo la eliminación de la cuenta en 7 días", "Удаление запланировано через 7 дней.": "Eliminación programada en 7 días.", "Через 7 дней профиль, публикации, реакции, подписки и серверная статистика будут удалены. До этого запрос можно отменить. Локальная музыка останется.": "En 7 días se eliminarán el perfil, las publicaciones, las reacciones, las cuentas seguidas y las estadísticas del servidor. Puedes cancelar antes. La música local se conserva.", "Удаление запланировано": "Eliminación programada", "Запрос ожидает проверки": "Solicitud pendiente de revisión", "Отменить удаление": "Cancelar eliminación", "Запрос на удаление отменён.": "Solicitud de eliminación cancelada.", "Телефон подключён по Wi-Fi": "Teléfono conectado por Wi-Fi", "Wi-Fi подключён · USB не требуется": "Wi-Fi conectado · USB no necesario", "ADB-устройства не найдены. Для Wi-Fi через QR отладка не нужна.": "No se encontraron dispositivos ADB. El Wi-Fi por QR no requiere depuración."});
  Object.assign(DICT["en"], {"Не знаю год регистрации": "I do not know the registration year"});
  Object.assign(DICT["uk"], {"Не знаю год регистрации": "Не знаю рік реєстрації"});
  Object.assign(DICT["de"], {"Не знаю год регистрации": "Ich kenne das Registrierungsjahr nicht"});
  Object.assign(DICT["es"], {"Не знаю год регистрации": "No conozco el año de registro"});
  Object.assign(DICT["en"], {"Управление аккаунтом": "Account management", "Новый ник": "New display name", "Изменить ник": "Change display name", "Сохранить ник": "Save display name", "Ник обновлён.": "Display name updated.", "Текущий пароль": "Current password", "Новый пароль": "New password", "Повторите пароль": "Repeat password", "Изменить пароль": "Change password", "После смены пароля потребуется войти заново на всех устройствах.": "After changing your password, sign in again on all devices.", "Сменить пароль": "Change password", "Пароли не совпадают.": "Passwords do not match.", "Пароль изменён. Войдите заново.": "Password changed. Sign in again.", "Удалить аккаунт": "Delete account", "Введите свой логин": "Enter your username", "Год регистрации (ГГГГ)": "Registration year (YYYY)", "Не помню год регистрации": "I do not remember the registration year", "Подтверждаю безвозвратное удаление аккаунта": "I confirm permanent account deletion", "Удалить аккаунт навсегда": "Delete account permanently", "Подтвердите логин, пароль и удаление аккаунта.": "Confirm your username, password and account deletion.", "Введите год регистрации или отметьте, что не помните его.": "Enter the registration year or indicate that you do not remember it.", "Аккаунт удалён. Локальная библиотека сохранена.": "Account deleted. Local library retained.", "Профиль, публикации, реакции, подписки и серверная статистика будут удалены. Локальная музыка останется. Отменить удаление нельзя.": "Your profile, posts, reactions, follows and server statistics will be deleted. Local music will remain. This cannot be undone."});
  Object.assign(DICT["uk"], {"Управление аккаунтом": "Керування обліковим записом", "Новый ник": "Новий нік", "Изменить ник": "Змінити нік", "Сохранить ник": "Зберегти нік", "Ник обновлён.": "Нік оновлено.", "Текущий пароль": "Поточний пароль", "Новый пароль": "Новий пароль", "Повторите пароль": "Повторіть пароль", "Изменить пароль": "Змінити пароль", "После смены пароля потребуется войти заново на всех устройствах.": "Після зміни пароля увійдіть знову на всіх пристроях.", "Сменить пароль": "Змінити пароль", "Пароли не совпадают.": "Паролі не збігаються.", "Пароль изменён. Войдите заново.": "Пароль змінено. Увійдіть знову.", "Удалить аккаунт": "Видалити обліковий запис", "Введите свой логин": "Введіть свій логін", "Год регистрации (ГГГГ)": "Рік реєстрації (РРРР)", "Не помню год регистрации": "Не пам’ятаю рік реєстрації", "Подтверждаю безвозвратное удаление аккаунта": "Підтверджую остаточне видалення облікового запису", "Удалить аккаунт навсегда": "Видалити обліковий запис назавжди", "Подтвердите логин, пароль и удаление аккаунта.": "Підтвердьте логін, пароль і видалення облікового запису.", "Введите год регистрации или отметьте, что не помните его.": "Введіть рік реєстрації або зазначте, що не пам’ятаєте його.", "Аккаунт удалён. Локальная библиотека сохранена.": "Обліковий запис видалено. Локальну бібліотеку збережено.", "Профиль, публикации, реакции, подписки и серверная статистика будут удалены. Локальная музыка останется. Отменить удаление нельзя.": "Профіль, дописи, реакції, підписки та серверну статистику буде видалено. Локальна музика залишиться. Скасувати видалення неможливо."});
  Object.assign(DICT["de"], {"Управление аккаунтом": "Kontoverwaltung", "Новый ник": "Neuer Anzeigename", "Изменить ник": "Anzeigename ändern", "Сохранить ник": "Anzeigename speichern", "Ник обновлён.": "Anzeigename aktualisiert.", "Текущий пароль": "Aktuelles Passwort", "Новый пароль": "Neues Passwort", "Повторите пароль": "Passwort wiederholen", "Изменить пароль": "Passwort ändern", "После смены пароля потребуется войти заново на всех устройствах.": "Melde dich nach der Passwortänderung auf allen Geräten erneut an.", "Сменить пароль": "Passwort ändern", "Пароли не совпадают.": "Passwörter stimmen nicht überein.", "Пароль изменён. Войдите заново.": "Passwort geändert. Melde dich erneut an.", "Удалить аккаунт": "Konto löschen", "Введите свой логин": "Benutzernamen eingeben", "Год регистрации (ГГГГ)": "Registrierungsjahr (JJJJ)", "Не помню год регистрации": "Ich erinnere mich nicht an das Registrierungsjahr", "Подтверждаю безвозвратное удаление аккаунта": "Ich bestätige die endgültige Kontolöschung", "Удалить аккаунт навсегда": "Konto endgültig löschen", "Подтвердите логин, пароль и удаление аккаунта.": "Bestätige Benutzername, Passwort und Kontolöschung.", "Введите год регистрации или отметьте, что не помните его.": "Gib das Registrierungsjahr ein oder markiere, dass du es nicht mehr weißt.", "Аккаунт удалён. Локальная библиотека сохранена.": "Konto gelöscht. Lokale Bibliothek bleibt erhalten.", "Профиль, публикации, реакции, подписки и серверная статистика будут удалены. Локальная музыка останется. Отменить удаление нельзя.": "Profil, Beiträge, Reaktionen, Abonnements und Serverstatistiken werden gelöscht. Lokale Musik bleibt erhalten. Dies kann nicht rückgängig gemacht werden."});
  Object.assign(DICT["es"], {"Управление аккаунтом": "Gestión de cuenta", "Новый ник": "Nuevo nombre visible", "Изменить ник": "Cambiar nombre visible", "Сохранить ник": "Guardar nombre visible", "Ник обновлён.": "Nombre actualizado.", "Текущий пароль": "Contraseña actual", "Новый пароль": "Nueva contraseña", "Повторите пароль": "Repite la contraseña", "Изменить пароль": "Cambiar contraseña", "После смены пароля потребуется войти заново на всех устройствах.": "Tras cambiar la contraseña, inicia sesión de nuevo en todos los dispositivos.", "Сменить пароль": "Cambiar contraseña", "Пароли не совпадают.": "Las contraseñas no coinciden.", "Пароль изменён. Войдите заново.": "Contraseña cambiada. Inicia sesión de nuevo.", "Удалить аккаунт": "Eliminar cuenta", "Введите свой логин": "Introduce tu usuario", "Год регистрации (ГГГГ)": "Año de registro (AAAA)", "Не помню год регистрации": "No recuerdo el año de registro", "Подтверждаю безвозвратное удаление аккаунта": "Confirmo la eliminación permanente de la cuenta", "Удалить аккаунт навсегда": "Eliminar cuenta para siempre", "Подтвердите логин, пароль и удаление аккаунта.": "Confirma tu usuario, contraseña y la eliminación.", "Введите год регистрации или отметьте, что не помните его.": "Introduce el año de registro o indica que no lo recuerdas.", "Аккаунт удалён. Локальная библиотека сохранена.": "Cuenta eliminada. Biblioteca local conservada.", "Профиль, публикации, реакции, подписки и серверная статистика будут удалены. Локальная музыка останется. Отменить удаление нельзя.": "Se eliminarán el perfil, las publicaciones, las reacciones, las cuentas seguidas y las estadísticas del servidor. La música local permanecerá. No se puede deshacer."});
  Object.assign(DICT["en"], {"Сводка для администраторов: время, прослушивания, размер библиотеки, топ артистов и треков.": "Summary for administrators: listening time, play count, library size, top artists and tracks."});
  Object.assign(DICT["uk"], {"Сводка для администраторов: время, прослушивания, размер библиотеки, топ артистов и треков.": "Зведення для адміністраторів: час, кількість прослуховувань, розмір бібліотеки, топ виконавців і треків."});
  Object.assign(DICT["de"], {"Сводка для администраторов: время, прослушивания, размер библиотеки, топ артистов и треков.": "Übersicht für Administratoren: Hörzeit, Wiedergaben, Bibliotheksgröße, Top-Künstler und Titel."});
  Object.assign(DICT["es"], {"Сводка для администраторов: время, прослушивания, размер библиотеки, топ артистов и треков.": "Resumen para administradores: tiempo de escucha, reproducciones, tamaño de la biblioteca, artistas y canciones principales."});
  Object.assign(DICT["en"], {"Подключи ПК и телефон к одной сети. Отсканируй QR и открой ZalupaMusic. Если камера не открывает приложение, скопируй ссылку в раздел синхронизации Android.": "Connect your PC and phone to the same network. Scan the QR code and open ZalupaMusic. If your camera cannot open the app, copy the link into Android sync settings.", "Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Для Wi-Fi отсканируй QR на ПК и открой ZalupaMusic или вставь ссылку ниже.": "Connect your phone by USB to a PC running ZalupaMusic for automatic connection. For Wi-Fi, scan the QR code on the PC and open ZalupaMusic, or paste the link below.", "Отменить подключение": "Cancel connection", "Неверная ссылка ZalupaMusic": "Invalid ZalupaMusic link", "Получена ссылка на компьютер:": "PC link received:", "Подключиться к компьютеру?": "Connect to this computer?", "Будут применены текущие настройки автосинхронизации.": "Your current auto-sync settings will apply."});
  Object.assign(DICT["uk"], {"Подключи ПК и телефон к одной сети. Отсканируй QR и открой ZalupaMusic. Если камера не открывает приложение, скопируй ссылку в раздел синхронизации Android.": "Підключи ПК і телефон до однієї мережі. Відскануй QR та відкрий ZalupaMusic. Якщо камера не відкриває застосунок, скопіюй посилання в розділ синхронізації Android.", "Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Для Wi-Fi отсканируй QR на ПК и открой ZalupaMusic или вставь ссылку ниже.": "Підключи телефон кабелем до ПК із запущеним ZalupaMusic — підключення автоматичне. Для Wi-Fi відскануй QR на ПК та відкрий ZalupaMusic або встав посилання нижче.", "Отменить подключение": "Скасувати підключення", "Неверная ссылка ZalupaMusic": "Некоректне посилання ZalupaMusic", "Получена ссылка на компьютер:": "Отримано посилання на комп’ютер:", "Подключиться к компьютеру?": "Підключитися до комп’ютера?", "Будут применены текущие настройки автосинхронизации.": "Буде застосовано поточні налаштування автосинхронізації."});
  Object.assign(DICT["de"], {"Подключи ПК и телефон к одной сети. Отсканируй QR и открой ZalupaMusic. Если камера не открывает приложение, скопируй ссылку в раздел синхронизации Android.": "Verbinde PC und Telefon mit demselben Netzwerk. Scanne den QR-Code und öffne ZalupaMusic. Falls die Kamera die App nicht öffnet, kopiere den Link in die Android-Synchronisierung.", "Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Для Wi-Fi отсканируй QR на ПК и открой ZalupaMusic или вставь ссылку ниже.": "Verbinde das Telefon per USB mit einem PC, auf dem ZalupaMusic läuft. Für WLAN scanne den QR-Code am PC und öffne ZalupaMusic oder füge den Link unten ein.", "Отменить подключение": "Verbindung abbrechen", "Неверная ссылка ZalupaMusic": "Ungültiger ZalupaMusic-Link", "Получена ссылка на компьютер:": "PC-Link empfangen:", "Подключиться к компьютеру?": "Mit diesem Computer verbinden?", "Будут применены текущие настройки автосинхронизации.": "Die aktuellen Einstellungen zur automatischen Synchronisierung werden angewendet."});
  Object.assign(DICT["es"], {"Подключи ПК и телефон к одной сети. Отсканируй QR и открой ZalupaMusic. Если камера не открывает приложение, скопируй ссылку в раздел синхронизации Android.": "Conecta el PC y el teléfono a la misma red. Escanea el código QR y abre ZalupaMusic. Si la cámara no abre la app, copia el enlace en la sección de sincronización de Android.", "Подключи телефон кабелем к ПК с запущенным ZalupaMusic — всё подключится само. Для Wi-Fi отсканируй QR на ПК и открой ZalupaMusic или вставь ссылку ниже.": "Conecta el teléfono por USB al PC con ZalupaMusic para conectarlo automáticamente. Para Wi-Fi, escanea el QR del PC y abre ZalupaMusic o pega el enlace abajo.", "Отменить подключение": "Cancelar conexión", "Неверная ссылка ZalupaMusic": "Enlace de ZalupaMusic no válido", "Получена ссылка на компьютер:": "Enlace del ordenador recibido:", "Подключиться к компьютеру?": "¿Conectar con este ordenador?", "Будут применены текущие настройки автосинхронизации.": "Se aplicarán los ajustes actuales de sincronización automática."});
  const PLURAL = {"en": {"прослушивание": ["play", "plays"], "трек": ["track", "tracks"], "альбом": ["album", "albums"], "артист": ["artist", "artists"]}, "uk": {"прослушивание": ["прослуховування", "прослуховування", "прослуховувань"], "трек": ["трек", "треки", "треків"], "альбом": ["альбом", "альбоми", "альбомів"], "артист": ["артист", "артисти", "артистів"]}, "de": {"прослушивание": ["Wiedergabe", "Wiedergaben"], "трек": ["Titel", "Titel"], "альбом": ["Album", "Alben"], "артист": ["Künstler", "Künstler"]}, "es": {"прослушивание": ["reproducción", "reproducciones"], "трек": ["canción", "canciones"], "альбом": ["álbum", "álbumes"], "артист": ["artista", "artistas"]}};
  const LANGS = [
    {code: "ru", name: "Русский", flag: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2030%2021%22%20width%3D%2230%22%20height%3D%2221%22%3E%3Crect%20width%3D%2230%22%20height%3D%227%22%20fill%3D%22%23fff%22/%3E%3Crect%20y%3D%227%22%20width%3D%2230%22%20height%3D%227%22%20fill%3D%22%231c57a5%22/%3E%3Crect%20y%3D%2214%22%20width%3D%2230%22%20height%3D%227%22%20fill%3D%22%23d52b1e%22/%3E%3C/svg%3E"},
    {code: "en", name: "English", flag: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2030%2021%22%20width%3D%2230%22%20height%3D%2221%22%3E%3Crect%20width%3D%2230%22%20height%3D%2221%22%20fill%3D%22%23012169%22/%3E%3Cpath%20d%3D%22M0%200L30%2021M30%200L0%2021%22%20stroke%3D%22%23fff%22%20stroke-width%3D%224%22/%3E%3Cpath%20d%3D%22M0%200L30%2021M30%200L0%2021%22%20stroke%3D%22%23c8102e%22%20stroke-width%3D%221.6%22/%3E%3Cpath%20d%3D%22M15%200V21M0%2010.5H30%22%20stroke%3D%22%23fff%22%20stroke-width%3D%227%22/%3E%3Cpath%20d%3D%22M15%200V21M0%2010.5H30%22%20stroke%3D%22%23c8102e%22%20stroke-width%3D%224%22/%3E%3C/svg%3E"},
    {code: "uk", name: "Українська", flag: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2030%2021%22%20width%3D%2230%22%20height%3D%2221%22%3E%3Crect%20width%3D%2230%22%20height%3D%2210.5%22%20fill%3D%22%230057b7%22/%3E%3Crect%20y%3D%2210.5%22%20width%3D%2230%22%20height%3D%2210.5%22%20fill%3D%22%23ffd700%22/%3E%3C/svg%3E"},
    {code: "de", name: "Deutsch", flag: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2030%2021%22%20width%3D%2230%22%20height%3D%2221%22%3E%3Crect%20width%3D%2230%22%20height%3D%227%22%20fill%3D%22%23000%22/%3E%3Crect%20y%3D%227%22%20width%3D%2230%22%20height%3D%227%22%20fill%3D%22%23dd0000%22/%3E%3Crect%20y%3D%2214%22%20width%3D%2230%22%20height%3D%227%22%20fill%3D%22%23ffce00%22/%3E%3C/svg%3E"},
    {code: "es", name: "Español", flag: "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2030%2021%22%20width%3D%2230%22%20height%3D%2221%22%3E%3Crect%20width%3D%2230%22%20height%3D%2221%22%20fill%3D%22%23aa151b%22/%3E%3Crect%20y%3D%225.25%22%20width%3D%2230%22%20height%3D%2210.5%22%20fill%3D%22%23f1bf00%22/%3E%3C/svg%3E"},
  ];
  const CHECKIN_LABELS = {
    en: ["Create a check-in", "Search by title or artist", "No tracks found", "Attached photo", "Remove photo", "No track"],
    uk: ["Створити чек-ін", "Пошук за назвою або виконавцем", "Треків не знайдено", "Прикріплене фото", "Прибрати фото", "Без треку"],
    de: ["Check-in erstellen", "Nach Titel oder Interpret suchen", "Keine Titel gefunden", "Angehängtes Foto", "Foto entfernen", "Ohne Titel"],
    es: ["Crear un check-in", "Buscar por título o artista", "No se encontraron canciones", "Foto adjunta", "Quitar foto", "Sin canción"]
  };
  const checkinKeys = ["Создать чек-ин", "Поиск по названию или исполнителю", "Треки не найдены", "Прикреплённое фото", "Убрать фото", "Без трека"];
  for (const [code, labels] of Object.entries(CHECKIN_LABELS)) {
    checkinKeys.forEach((key, index) => { DICT[code][key] = labels[index]; });
  }
  const KEY = "zm_lang";
  let lang = "ru";
  try {
    const saved = localStorage.getItem(KEY);
    const nav = (navigator.language || "ru").slice(0, 2).toLowerCase();
    lang = saved || (LANGS.some((l) => l.code === nav) ? nav : "ru");
  } catch (e) {}
  if (!LANGS.some((l) => l.code === lang)) lang = "ru";

  // Keep the original and the last value written by this translator separately.
  const orig = new WeakMap();
  const origAttr = new WeakMap();
  const ATTRS = ["placeholder", "title", "aria-label", "alt"];
  const CYR = /[А-Яа-яЁё]/;
  const SKIP = '.lang-list,[data-i18n-ignore],[translate="no"],script,style';
  let mo = null, busy = false;

  Object.assign(DICT["en"], {"Повтор выключен": "Repeat off", "Повтор всей очереди": "Repeat queue", "Повтор одного трека": "Repeat one"});
  Object.assign(DICT["uk"], {"Повтор выключен": "Повтор вимкнено", "Повтор всей очереди": "Повтор усієї черги", "Повтор одного трека": "Повтор одного треку"});
  Object.assign(DICT["de"], {"Повтор выключен": "Wiederholung aus", "Повтор всей очереди": "Warteschlange wiederholen", "Повтор одного трека": "Titel wiederholen"});
  Object.assign(DICT["es"], {"Повтор выключен": "Repetición desactivada", "Повтор всей очереди": "Repetir cola", "Повтор одного трека": "Repetir una canción"});
  Object.assign(DICT["en"], {"Разрешения": "Permissions", "Открой раздел батареи в настройках приложения.": "Open the battery section in app settings.", "Найди настройки батареи в настройках Android.": "Find battery settings in Android settings.", "Найди ZalupaMusic в настройках оптимизации батареи.": "Find ZalupaMusic in battery optimization settings.", "Не удалось открыть настройки батареи Android.": "Could not open Android battery settings."});
  Object.assign(DICT["uk"], {"Разрешения": "Дозволи", "Открой раздел батареи в настройках приложения.": "Відкрий розділ батареї в налаштуваннях застосунку.", "Найди настройки батареи в настройках Android.": "Знайди налаштування батареї в налаштуваннях Android.", "Найди ZalupaMusic в настройках оптимизации батареи.": "Знайди ZalupaMusic у налаштуваннях оптимізації батареї.", "Не удалось открыть настройки батареи Android.": "Не вдалося відкрити налаштування батареї Android."});
  Object.assign(DICT["de"], {"Разрешения": "Berechtigungen", "Открой раздел батареи в настройках приложения.": "Öffne den Akkubereich in den App-Einstellungen.", "Найди настройки батареи в настройках Android.": "Suche die Akkueinstellungen in den Android-Einstellungen.", "Найди ZalupaMusic в настройках оптимизации батареи.": "Suche ZalupaMusic in den Einstellungen zur Akkuoptimierung.", "Не удалось открыть настройки батареи Android.": "Die Android-Akkueinstellungen konnten nicht geöffnet werden."});
  Object.assign(DICT["es"], {"Разрешения": "Permisos", "Открой раздел батареи в настройках приложения.": "Abre la sección de batería en los ajustes de la aplicación.", "Найди настройки батареи в настройках Android.": "Busca los ajustes de batería en los ajustes de Android.", "Найди ZalupaMusic в настройках оптимизации батареи.": "Busca ZalupaMusic en los ajustes de optimización de batería.", "Не удалось открыть настройки батареи Android.": "No se pudieron abrir los ajustes de batería de Android."});
  Object.assign(DICT.en,{"← Библиотека":"← Library"});
  Object.assign(DICT.uk,{"← Библиотека":"← Бібліотека"});
  Object.assign(DICT.de,{"← Библиотека":"← Mediathek"});
  Object.assign(DICT.es,{"← Библиотека":"← Biblioteca"});
  Object.assign(DICT.en,{"Для совместного прослушивания войдите в аккаунт.": "Sign in to listen together.", "Комната не найдена или закрыта.": "Room not found or closed.", "Войдите в аккаунт или подключитесь заново.": "Sign in or reconnect."});
  Object.assign(DICT.uk,{"Для совместного прослушивания войдите в аккаунт.": "Увійдіть в акаунт для спільного прослуховування.", "Комната не найдена или закрыта.": "Кімнату не знайдено або закрито.", "Войдите в аккаунт или подключитесь заново.": "Увійдіть в акаунт або підключіться знову."});
  Object.assign(DICT.de,{"Для совместного прослушивания войдите в аккаунт.": "Melde dich zum gemeinsamen Hören an.", "Комната не найдена или закрыта.": "Raum nicht gefunden oder geschlossen.", "Войдите в аккаунт или подключитесь заново.": "Melde dich an oder verbinde dich erneut."});
  Object.assign(DICT.es,{"Для совместного прослушивания войдите в аккаунт.": "Inicia sesión para escuchar en grupo.", "Комната не найдена или закрыта.": "Sala no encontrada o cerrada.", "Войдите в аккаунт или подключитесь заново.": "Inicia sesión o vuelve a conectarte."});
  Object.assign(DICT.en,{"Слушать вместе": "Listen together", "Адрес Cloudflare Worker": "Cloudflare Worker URL", "Ключ создания комнаты (только ведущему)": "Room creation key (host only)", "Создать комнату": "Create room", "Код приглашения": "Invitation code", "Код комнаты · только для знакомых": "Room code · share only with people you know", "Копировать код": "Copy code", "Покинуть комнату": "Leave room", "Не подключено": "Not connected", "Подключение…": "Connecting…", "Подключено": "Connected", "Ведущий управляет музыкой. У каждого должен быть свой скачанный трек. Громкость не синхронизируется.": "The host controls playback. Everyone needs their own downloaded track. Volume is independent."});
  Object.assign(DICT.en,{"Для создания комнаты нужен аккаунт ZalupaMusic.": "A ZalupaMusic account is required to create a room.", "Вставьте код комнаты": "Paste room code", "Создаём комнату…": "Creating room…", "Войдите в аккаунт в разделе «Чек-ины».": "Sign in under Check-ins."});
  Object.assign(DICT.uk,{"Для создания комнаты нужен аккаунт ZalupaMusic.": "Для створення кімнати потрібен акаунт ZalupaMusic.", "Вставьте код комнаты": "Вставте код кімнати", "Создаём комнату…": "Створюємо кімнату…", "Войдите в аккаунт в разделе «Чек-ины».": "Увійдіть в акаунт у розділі «Чек-іни»."});
  Object.assign(DICT.de,{"Для создания комнаты нужен аккаунт ZalupaMusic.": "Zum Erstellen eines Raums ist ein ZalupaMusic-Konto nötig.", "Вставьте код комнаты": "Raumcode einfügen", "Создаём комнату…": "Raum wird erstellt…", "Войдите в аккаунт в разделе «Чек-ины».": "Melde dich unter Check-ins an."});
  Object.assign(DICT.es,{"Для создания комнаты нужен аккаунт ZalupaMusic.": "Necesitas una cuenta de ZalupaMusic para crear una sala.", "Вставьте код комнаты": "Pega el código de la sala", "Создаём комнату…": "Creando sala…", "Войдите в аккаунт в разделе «Чек-ины».": "Inicia sesión en Check-ins."});
  Object.assign(DICT.uk,{"Слушать вместе": "Слухати разом", "Адрес Cloudflare Worker": "Адреса Cloudflare Worker", "Ключ создания комнаты (только ведущему)": "Ключ створення кімнати (лише ведучому)", "Создать комнату": "Створити кімнату", "Код приглашения": "Код запрошення", "Код комнаты · только для знакомых": "Код кімнати · лише для знайомих", "Копировать код": "Копіювати код", "Покинуть комнату": "Покинути кімнату", "Не подключено": "Не підключено", "Подключение…": "Підключення…", "Подключено": "Підключено", "Ведущий управляет музыкой. У каждого должен быть свой скачанный трек. Громкость не синхронизируется.": "Ведучий керує музикою. Кожен має завантажити свій трек. Гучність не синхронізується."});
  Object.assign(DICT.de,{"Слушать вместе": "Zusammen hören", "Адрес Cloudflare Worker": "Cloudflare-Worker-Adresse", "Ключ создания комнаты (только ведущему)": "Raumschlüssel (nur Gastgeber)", "Создать комнату": "Raum erstellen", "Код приглашения": "Einladungscode", "Код комнаты · только для знакомых": "Raumcode · nur mit Bekannten teilen", "Копировать код": "Code kopieren", "Покинуть комнату": "Raum verlassen", "Не подключено": "Nicht verbunden", "Подключение…": "Verbindung wird hergestellt…", "Подключено": "Verbunden", "Ведущий управляет музыкой. У каждого должен быть свой скачанный трек. Громкость не синхронизируется.": "Der Gastgeber steuert die Wiedergabe. Alle benötigen ihren eigenen heruntergeladenen Titel. Die Lautstärke bleibt individuell."});
  Object.assign(DICT.es,{"Слушать вместе": "Escuchar juntos", "Адрес Cloudflare Worker": "Dirección de Cloudflare Worker", "Ключ создания комнаты (только ведущему)": "Clave de creación (solo anfitrión)", "Создать комнату": "Crear sala", "Код приглашения": "Código de invitación", "Код комнаты · только для знакомых": "Código de sala · solo para conocidos", "Копировать код": "Copiar código", "Покинуть комнату": "Salir de la sala", "Не подключено": "Sin conexión", "Подключение…": "Conectando…", "Подключено": "Conectado", "Ведущий управляет музыкой. У каждого должен быть свой скачанный трек. Громкость не синхронизируется.": "El anfitrión controla la reproducción. Cada persona necesita su canción descargada. El volumen es independiente."});
  Object.assign(DICT.en,{"Лайки": "Likes", "Скачанное": "Downloads", "В лайки": "Add to likes", "Убрать из лайков": "Remove from likes", "Перенести плейлист": "Import playlist", "Перенос плейлиста": "Playlist import", "Добавлено": "Added", "Уже в лайках или повторы": "Already liked or duplicates", "Не найдено": "Not found", "Неоднозначные совпадения": "Ambiguous matches", "Не нашли трек": "Track not found", "Неоднозначное совпадение": "Ambiguous match", "Ошибка переноса плейлиста": "Playlist import error", "TXT больше 2 МБ": "TXT exceeds 2 MB", "Не удалось прочитать TXT": "Could not read TXT"});
  Object.assign(DICT.uk,{"Лайки": "Вподобані", "Скачанное": "Завантажене", "В лайки": "До вподобаних", "Убрать из лайков": "Вилучити з уподобаних", "Перенести плейлист": "Перенести плейлист", "Перенос плейлиста": "Перенесення плейлиста", "Добавлено": "Додано", "Уже в лайках или повторы": "Вже вподобані або повтори", "Не найдено": "Не знайдено", "Неоднозначные совпадения": "Неоднозначні збіги", "Не нашли трек": "Не знайдено трек", "Неоднозначное совпадение": "Неоднозначний збіг", "Ошибка переноса плейлиста": "Помилка перенесення плейлиста", "TXT больше 2 МБ": "TXT понад 2 МБ", "Не удалось прочитать TXT": "Не вдалося прочитати TXT"});
  Object.assign(DICT.de,{"Лайки": "Favoriten", "Скачанное": "Downloads", "В лайки": "Zu Favoriten hinzufügen", "Убрать из лайков": "Aus Favoriten entfernen", "Перенести плейлист": "Playlist importieren", "Перенос плейлиста": "Playlist-Import", "Добавлено": "Hinzugefügt", "Уже в лайках или повторы": "Bereits favorisiert oder Duplikate", "Не найдено": "Nicht gefunden", "Неоднозначные совпадения": "Mehrdeutige Treffer", "Не нашли трек": "Titel nicht gefunden", "Неоднозначное совпадение": "Mehrdeutiger Treffer", "Ошибка переноса плейлиста": "Fehler beim Playlist-Import", "TXT больше 2 МБ": "TXT größer als 2 MB", "Не удалось прочитать TXT": "TXT konnte nicht gelesen werden"});
  Object.assign(DICT.es,{"Лайки": "Me gusta", "Скачанное": "Descargas", "В лайки": "Añadir a Me gusta", "Убрать из лайков": "Quitar de Me gusta", "Перенести плейлист": "Importar lista", "Перенос плейлиста": "Importación de lista", "Добавлено": "Añadidas", "Уже в лайках или повторы": "Ya marcadas o duplicadas", "Не найдено": "No encontradas", "Неоднозначные совпадения": "Coincidencias ambiguas", "Не нашли трек": "Canción no encontrada", "Неоднозначное совпадение": "Coincidencia ambigua", "Ошибка переноса плейлиста": "Error al importar lista", "TXT больше 2 МБ": "TXT supera 2 MB", "Не удалось прочитать TXT": "No se pudo leer el TXT"});
  function tr(s) {
    if (lang === "ru") return s;
    const d = DICT[lang], k = s.trim();
    if (!k || !d) return s;
    if (Object.prototype.hasOwnProperty.call(d, k)) return s.replace(k, () => d[k]);
    const syncCount = /^Скачано (\d+) из (\d+) · осталось (\d+)(?: · ошибок: (\d+))?$/i.exec(k);
    if (syncCount) {
      const formats = {"en": ["Downloaded {a} of {b} · remaining {c}", " · errors: {d}"], "uk": ["Завантажено {a} з {b} · залишилося {c}", " · помилок: {d}"], "de": ["{a} von {b} geladen · noch {c}", " · Fehler: {d}"], "es": ["Descargadas {a} de {b} · quedan {c}", " · errores: {d}"]}[lang];
      if (formats) return s.replace(k,()=> (formats[0]+(syncCount[4]?formats[1]:"")).replace(/\{([abcd])\}/g,(_,n)=>syncCount["abcd".indexOf(n)+1]));
    }
    // Dynamic stats: translate only known UI formats, never arbitrary substrings.
    const units = {en:['h','min','time','times'],uk:['год','хв','раз','разів'],de:['Std.','Min.','Mal','Mal'],es:['h','min','vez','veces']}[lang];
    if (units && /^(?:\d+ (?:раза?|разов)(?: · )?)?(?:\d+ ч )?\d+ мин$|^\d+ (?:раза?|разов|с)$/.test(k)) {
      const v = k;
      return s.replace(k,()=>v.replace(/(\d+) ч(?= |$)/g,'$1 '+units[0]).replace(/(\d+) мин(?= |$)/g,'$1 '+units[1]).replace(/(\d+) с(?= |$)/g,'$1 '+(lang==='uk'?'с':lang==='de'?'Sek.':'s')).replace(/(\d+) (?:раза?|разов)(?= |$)/g,(_,n)=>n+' '+units[+n===1?2:3]));
    }
    const prefix = {en:['Account: @','Like. Total: ','Synced: '],uk:['Акаунт: @','Вподобання. Усього: ','Синхронізовано: '],de:['Konto: @','Gefällt mir. Gesamt: ','Synchronisiert: '],es:['Cuenta: @','Me gusta. Total: ','Sincronizado: ']}[lang];
    const keys = ['Аккаунт: @','Лайк. Всего: ','Синхронизировано: '];
    if (prefix) for (let i=0;i<keys.length;i++) if (k.startsWith(keys[i])) return s.replace(keys[i],()=>prefix[i]);
    return s;
  }
  function t(s) { return tr(String(s)); }
  function source(record, current) {
    if (!record || (current !== record.source && current !== record.last)) return {source:current,last:current};
    return record;
  }
  function textNode(n) {
    const parent = n.parentElement || n.parentNode;
    if (!parent || parent.nodeName === "TEXTAREA" || parent.closest?.(SKIP)) return;
    const current = n.nodeValue;
    if (current == null) return;
    const record = source(orig.get(n),current);
    if (!CYR.test(record.source) && !orig.has(n)) return;
    orig.set(n,record);
    // An option without a value otherwise changes its internal value when translated.
    if (parent.nodeName === 'OPTION' && !parent.hasAttribute('value')) parent.setAttribute('value',parent.value);
    record.last = tr(record.source);
    if (current !== record.last) n.nodeValue = record.last;
  }
  function attrs(el) {
    if (el.closest?.(SKIP)) return;
    let m = origAttr.get(el);
    if (!m) { m = {}; origAttr.set(el,m); }
    for (const a of ATTRS) {
      if (!el.hasAttribute?.(a)) { delete m[a]; continue; }
      const cur = el.getAttribute(a), record = source(m[a],cur);
      if (!CYR.test(record.source) && !m[a]) continue;
      m[a] = record;
      record.last = tr(record.source);
      if (cur !== record.last) el.setAttribute(a,record.last);
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n); else attrs(n); }
  }
  function applyAll() {
    busy = true;
    document.documentElement.lang = lang;
    walk(document.body);
    if (mo) mo.takeRecords();
    busy = false;
  }
  function start() {
    mo = new MutationObserver((recs) => {
      if (busy) return;
      busy = true;
      for (const r of recs) {
        if (r.type === "characterData") textNode(r.target);
        else if (r.type === "attributes") attrs(r.target);
        else r.addedNodes.forEach(walk);
      }
      mo.takeRecords();
      busy = false;
    });
    mo.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});
    applyAll();
    renderPicker();
  }

  function plural(n, a, b, c) {
    const m = n % 100, d = n % 10;
    const ru = m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c;
    if (lang === "ru") return ru;
    const f = (PLURAL[lang] || {})[a];
    if (!f) return ru;
    if (lang === "uk") return m > 10 && m < 20 ? f[2] : d === 1 ? f[0] : d > 1 && d < 5 ? f[1] : f[2];
    return n === 1 ? f[0] : f[1];
  }

  function renderPicker() {
    document.querySelectorAll(".lang-list").forEach((box) => {
      box.innerHTML = LANGS.map((l) => '<button type="button" class="lang-opt' + (l.code === lang ? " on" : "") + '" data-lang="' + l.code + '"><img src="' + l.flag + '" alt="" width="30" height="21"><span>' + l.name + "</span>" + (l.code === lang ? '<i>✓</i>' : "") + "</button>").join("");
      box.querySelectorAll("button").forEach((b) => (b.onclick = () => setLang(b.dataset.lang)));
    });
  }
  function setLang(code) {
    if (!LANGS.some((l) => l.code === code)) return;
    if (code === lang) return;
    applyAll();
    lang = code;
    try { localStorage.setItem(KEY, code); } catch (e) {}
    applyAll();
    renderPicker();
    window.dispatchEvent(new CustomEvent("zm-lang", {detail: code}));
  }

  Object.assign(DICT["en"], {"Шрифт интерфейса": "Interface font", "Загрузить шрифт": "Load font", "Сбросить шрифт": "Reset font", "TTF, OTF, WOFF, WOFF2 · до 12 МБ · только на этом устройстве.": "TTF, OTF, WOFF, WOFF2 · up to 12 MB · on this device only."});
  Object.assign(DICT["uk"], {"Шрифт интерфейса": "Шрифт інтерфейсу", "Загрузить шрифт": "Завантажити шрифт", "Сбросить шрифт": "Скинути шрифт", "TTF, OTF, WOFF, WOFF2 · до 12 МБ · только на этом устройстве.": "TTF, OTF, WOFF, WOFF2 · до 12 МБ · лише на цьому пристрої."});
  Object.assign(DICT["de"], {"Шрифт интерфейса": "Schrift der Oberfläche", "Загрузить шрифт": "Schrift laden", "Сбросить шрифт": "Schrift zurücksetzen", "TTF, OTF, WOFF, WOFF2 · до 12 МБ · только на этом устройстве.": "TTF, OTF, WOFF, WOFF2 · bis 12 MB · nur auf diesem Gerät."});
  Object.assign(DICT["es"], {"Шрифт интерфейса": "Fuente de la interfaz", "Загрузить шрифт": "Cargar fuente", "Сбросить шрифт": "Restablecer fuente", "TTF, OTF, WOFF, WOFF2 · до 12 МБ · только на этом устройстве.": "TTF, OTF, WOFF, WOFF2 · hasta 12 MB · solo en este dispositivo."});
  Object.assign(DICT["en"], {"Вставь ссылку с ПК (вкладка «Синхронизация»)": "Paste the link from the PC (the “Sync” tab)"});
  Object.assign(DICT["uk"], {"Вставь ссылку с ПК (вкладка «Синхронизация»)": "Встав посилання з ПК (вкладка «Синхронізація»)"});
  Object.assign(DICT["de"], {"Вставь ссылку с ПК (вкладка «Синхронизация»)": "Link vom PC einfügen (Reiter „Synchronisierung“)"});
  Object.assign(DICT["es"], {"Вставь ссылку с ПК (вкладка «Синхронизация»)": "Pega el enlace del PC (pestaña «Sincronización»)"});
  Object.assign(DICT["en"], {"Получено лайков": "Likes received", "Подписчики": "Followers", "Подписки": "Following", "Скрыто": "Hidden", "Видимость профиля": "Profile visibility", "Выберите, какие данные смогут видеть другие пользователи.": "Choose which information other users can see.", "Настройки сохранены.": "Settings saved.", "Список пока пуст.": "This list is empty.", "Публикации": "Posts", "Синхронизация оформления": "Appearance sync", "Подготовьте пакет и получите его на телефоне в течение 5 минут. Только в доверенной локальной сети или по USB.": "Prepare a package and receive it on your phone within 5 minutes. Use a trusted local network or USB only.", "Тема и цветовая гамма": "Theme and palette", "Кастомный шрифт": "Custom font", "Моды (без автоматического включения)": "Mods (not enabled automatically)", "Подготовить оформление": "Prepare appearance", "Пакет готов. Нажмите «Получить с ПК» на телефоне.": "Package ready. Tap “Receive from PC” on your phone.", "Получите подготовленные на ПК тему, шрифт и моды. Моды не включаются автоматически.": "Receive the theme, font and mods prepared on the PC. Mods are not enabled automatically.", "Получить с ПК": "Receive from PC", "Сначала подключитесь к ПК.": "Connect to the PC first.", "Выберите данные для передачи.": "Select what to transfer.", "Заменить выбранные настройки оформления? Новые моды будут установлены выключенными. Существующие моды не заменяются. Используйте только доверенное подключение.": "Replace selected appearance settings? New mods will be installed disabled. Existing mods will not be replaced. Use a trusted connection only.", "Подготовьте новый пакет на ПК.": "Prepare a new package on the PC.", "Передача завершена.": "Transfer complete.", "Пропущено": "Skipped", "Нет данных для передачи.": "Nothing to transfer."});
  Object.assign(DICT["uk"], {"Получено лайков": "Отримано вподобань", "Подписчики": "Підписники", "Подписки": "Підписки", "Скрыто": "Приховано", "Видимость профиля": "Видимість профілю", "Выберите, какие данные смогут видеть другие пользователи.": "Виберіть, які дані бачать інші користувачі.", "Настройки сохранены.": "Налаштування збережено.", "Список пока пуст.": "Список поки порожній.", "Публикации": "Публікації", "Синхронизация оформления": "Синхронізація оформлення", "Подготовьте пакет и получите его на телефоне в течение 5 минут. Только в доверенной локальной сети или по USB.": "Підготуйте пакет та отримайте його на телефоні протягом 5 хвилин. Лише довірена локальна мережа або USB.", "Тема и цветовая гамма": "Тема та палітра", "Кастомный шрифт": "Власний шрифт", "Моды (без автоматического включения)": "Моди (без автоматичного ввімкнення)", "Подготовить оформление": "Підготувати оформлення", "Пакет готов. Нажмите «Получить с ПК» на телефоне.": "Пакет готовий. Натисніть «Отримати з ПК» на телефоні.", "Получите подготовленные на ПК тему, шрифт и моды. Моды не включаются автоматически.": "Отримайте підготовлені на ПК тему, шрифт і моди. Моди не вмикаються автоматично.", "Получить с ПК": "Отримати з ПК", "Сначала подключитесь к ПК.": "Спочатку підключіться до ПК.", "Выберите данные для передачи.": "Виберіть дані для передавання.", "Заменить выбранные настройки оформления? Новые моды будут установлены выключенными. Существующие моды не заменяются. Используйте только доверенное подключение.": "Замінити вибрані налаштування оформлення? Нові моди буде встановлено вимкненими. Наявні моди не замінюються. Використовуйте лише довірене з’єднання.", "Подготовьте новый пакет на ПК.": "Підготуйте новий пакет на ПК.", "Передача завершена.": "Передавання завершено.", "Пропущено": "Пропущено", "Нет данных для передачи.": "Немає даних для передавання."});
  Object.assign(DICT["de"], {"Получено лайков": "Erhaltene Likes", "Подписчики": "Follower", "Подписки": "Gefolgt", "Скрыто": "Verborgen", "Видимость профиля": "Profilsichtbarkeit", "Выберите, какие данные смогут видеть другие пользователи.": "Wähle, welche Daten andere Nutzer sehen können.", "Настройки сохранены.": "Einstellungen gespeichert.", "Список пока пуст.": "Diese Liste ist leer.", "Публикации": "Beiträge", "Синхронизация оформления": "Design synchronisieren", "Подготовьте пакет и получите его на телефоне в течение 5 минут. Только в доверенной локальной сети или по USB.": "Bereite ein Paket vor und empfange es innerhalb von 5 Minuten auf dem Telefon. Nur im vertrauenswürdigen Netzwerk oder per USB.", "Тема и цветовая гамма": "Design und Farbpalette", "Кастомный шрифт": "Eigene Schrift", "Моды (без автоматического включения)": "Mods (nicht automatisch aktivieren)", "Подготовить оформление": "Design vorbereiten", "Пакет готов. Нажмите «Получить с ПК» на телефоне.": "Paket bereit. Tippe auf dem Telefon auf „Vom PC empfangen“.", "Получите подготовленные на ПК тему, шрифт и моды. Моды не включаются автоматически.": "Empfange das vorbereitete Design, die Schrift und Mods. Mods werden nicht automatisch aktiviert.", "Получить с ПК": "Vom PC empfangen", "Сначала подключитесь к ПК.": "Verbinde dich zuerst mit dem PC.", "Выберите данные для передачи.": "Wähle die zu übertragenden Daten.", "Заменить выбранные настройки оформления? Новые моды будут установлены выключенными. Существующие моды не заменяются. Используйте только доверенное подключение.": "Ausgewählte Designeinstellungen ersetzen? Neue Mods bleiben deaktiviert. Bestehende Mods werden nicht ersetzt. Verwende nur eine vertrauenswürdige Verbindung.", "Подготовьте новый пакет на ПК.": "Bereite ein neues Paket auf dem PC vor.", "Передача завершена.": "Übertragung abgeschlossen.", "Пропущено": "Übersprungen", "Нет данных для передачи.": "Keine Daten zum Übertragen."});
  Object.assign(DICT["es"], {"Получено лайков": "Me gusta recibidos", "Подписчики": "Seguidores", "Подписки": "Seguidos", "Скрыто": "Oculto", "Видимость профиля": "Visibilidad del perfil", "Выберите, какие данные смогут видеть другие пользователи.": "Elige qué datos pueden ver otros usuarios.", "Настройки сохранены.": "Ajustes guardados.", "Список пока пуст.": "Esta lista está vacía.", "Публикации": "Publicaciones", "Синхронизация оформления": "Sincronizar apariencia", "Подготовьте пакет и получите его на телефоне в течение 5 минут. Только в доверенной локальной сети или по USB.": "Prepara un paquete y recíbelo en tu teléfono en 5 minutos. Usa solo una red local de confianza o USB.", "Тема и цветовая гамма": "Tema y paleta", "Кастомный шрифт": "Fuente personalizada", "Моды (без автоматического включения)": "Mods (sin activación automática)", "Подготовить оформление": "Preparar apariencia", "Пакет готов. Нажмите «Получить с ПК» на телефоне.": "Paquete listo. Pulsa «Recibir del PC» en el teléfono.", "Получите подготовленные на ПК тему, шрифт и моды. Моды не включаются автоматически.": "Recibe el tema, la fuente y los mods preparados en el PC. Los mods no se activan automáticamente.", "Получить с ПК": "Recibir del PC", "Сначала подключитесь к ПК.": "Conéctate primero al PC.", "Выберите данные для передачи.": "Elige los datos que deseas transferir.", "Заменить выбранные настройки оформления? Новые моды будут установлены выключенными. Существующие моды не заменяются. Используйте только доверенное подключение.": "¿Reemplazar los ajustes de apariencia seleccionados? Los nuevos mods quedarán desactivados. Los existentes no se reemplazarán. Usa solo una conexión de confianza.", "Подготовьте новый пакет на ПК.": "Prepara un paquete nuevo en el PC.", "Передача завершена.": "Transferencia completada.", "Пропущено": "Omitido", "Нет данных для передачи.": "No hay datos para transferir."});
  Object.assign(DICT.en,{"на телефоне":"on phone","Не удалось отправить аудиофайл":"Could not share audio file"});
  Object.assign(DICT.uk,{"на телефоне":"на телефоні","Не удалось отправить аудиофайл":"Не вдалося надіслати аудіофайл"});
  Object.assign(DICT.de,{"на телефоне":"auf dem Handy","Не удалось отправить аудиофайл":"Audiodatei konnte nicht geteilt werden"});
  Object.assign(DICT.es,{"на телефоне":"en el teléfono","Не удалось отправить аудиофайл":"No se pudo compartir el audio"});

  // Shared Studio interface translations. Track/artist metadata stays unchanged.
  Object.assign(DICT.en,{"Настроить Мою волну": "Customize My Wave", "Моя волна": "My Wave", "Подборка": "Mix", "Артист": "Artist", "Под настроение": "By mood", "Под занятие": "By activity", "Жанры": "Genres", "Включить волну": "Start My Wave", "Сбросить": "Reset", "Выбрать источник": "Choose source", "Источник": "Source", "Открыть очередь": "Open queue", "Очередь": "Queue", "Очередь пуста": "Queue is empty", "Выкл.": "Off", "Вся очередь": "All tracks", "Один трек": "One track", "Скорость воспроизведения": "Playback speed", "Добавить в плейлист": "Add to playlist", "Добавить в плейлист · на телефоне": "Add to playlist · on phone", "Добавлено на телефоне": "Added on phone", "Перейти к альбому": "Go to album", "Перейти к артисту": "Go to artist", "Альбом не указан": "Album not specified", "У трека не указан альбом": "No album specified for this track", "Нет текущего трека": "No current track", "Нет треков по этим фильтрам": "No tracks match these filters", "Название нового плейлиста": "New playlist name", "Создать и добавить": "Create and add", "Персональная подборка": "Personal mix", "Аватар артиста": "Artist avatar", "Изменить аватар артиста": "Change artist avatar", "Изменить аватар": "Change avatar", "Выбери обложку альбома или загрузи свою картинку. Сохраняется на этом устройстве.": "Choose an album cover or upload your own image. Saved on this device.", "Загрузить свою картинку": "Upload your own image", "Вернуть автоматическую аватарку": "Restore automatic avatar", "Обработка изображения…": "Processing image…", "Не удалось сохранить аватар. Возможно, хранилище заполнено.": "Could not save avatar. Storage may be full.", "Не удалось открыть изображение": "Could not open image", "Не удалось прочитать изображение": "Could not read image", "Выбери изображение до 15 МБ": "Choose an image up to 15 MB", "Нет доступных обложек альбомов.": "No album covers available.", "Грустный": "Sad", "Весёлый": "Happy", "Спокойный": "Calm", "Энергичный": "Energetic", "Романтичный": "Romantic", "Мрачный": "Dark", "Мечтательный": "Dreamy", "Фокус": "Focus", "Спорт": "Workout", "Ночь": "Night", "Дорога": "On the road", "Вечеринка": "Party", "Сон": "Sleep", "Рок": "Rock", "Поп": "Pop", "Хип-хоп": "Hip-hop", "РЭП": "Rap", "Рэп": "Rap", "Электроника": "Electronic", "Джаз": "Jazz", "Классика": "Classical", "Лоу-фай": "Lo-fi", "Метал": "Metal", "Инди": "Indie", "Фолк": "Folk", "Акустика": "Acoustic", "Регги": "Reggae", "Кантри": "Country", "Латино": "Latin", "Шансон": "Chanson", "Саундтрек": "Soundtrack", "Чтение": "Reading", "Дождь": "Rain", "Игры": "Gaming", "Кофе": "Coffee", "Космос": "Space", "Медитация": "Meditation", "Музыка": "Music", "Наушники": "Headphones", "Огонь": "Fire", "Океан": "Ocean", "Полёт": "Flight", "Полет": "Flight", "Природа": "Nature", "Снег": "Snow", "Солнце": "Sun", "Закат": "Sunset", "Меню трека": "Track menu", "Перемешать": "Shuffle", "Перемешивание включено": "Shuffle on", "Перемешивание выключено": "Shuffle off", "Перемотка": "Seek", "Громкость": "Volume", "Повтор": "Repeat", "Текст песни": "Lyrics", "Синхронизация": "Sync"});
  Object.assign(DICT.uk,{"Настроить Мою волну": "Налаштувати Мою хвилю", "Моя волна": "Моя хвиля", "Подборка": "Добірка", "Артист": "Виконавець", "Под настроение": "За настроєм", "Под занятие": "За заняттям", "Жанры": "Жанри", "Включить волну": "Увімкнути хвилю", "Сбросить": "Скинути", "Выбрать источник": "Вибрати джерело", "Источник": "Джерело", "Открыть очередь": "Відкрити чергу", "Очередь": "Черга", "Очередь пуста": "Черга порожня", "Выкл.": "Вимк.", "Вся очередь": "Уся черга", "Один трек": "Один трек", "Скорость воспроизведения": "Швидкість відтворення", "Добавить в плейлист": "Додати до плейлиста", "Добавить в плейлист · на телефоне": "Додати до плейлиста · на телефоні", "Добавлено на телефоне": "Додано на телефоні", "Перейти к альбому": "Перейти до альбому", "Перейти к артисту": "Перейти до виконавця", "Альбом не указан": "Альбом не вказано", "У трека не указан альбом": "Для треку не вказано альбом", "Нет текущего трека": "Немає поточного треку", "Нет треков по этим фильтрам": "Немає треків за цими фільтрами", "Название нового плейлиста": "Назва нового плейлиста", "Создать и добавить": "Створити й додати", "Персональная подборка": "Персональна добірка", "Аватар артиста": "Аватар виконавця", "Изменить аватар артиста": "Змінити аватар виконавця", "Изменить аватар": "Змінити аватар", "Выбери обложку альбома или загрузи свою картинку. Сохраняется на этом устройстве.": "Вибери обкладинку альбому або завантаж своє зображення. Зберігається на цьому пристрої.", "Загрузить свою картинку": "Завантажити своє зображення", "Вернуть автоматическую аватарку": "Повернути автоматичний аватар", "Обработка изображения…": "Обробка зображення…", "Не удалось сохранить аватар. Возможно, хранилище заполнено.": "Не вдалося зберегти аватар. Можливо, сховище заповнене.", "Не удалось открыть изображение": "Не вдалося відкрити зображення", "Не удалось прочитать изображение": "Не вдалося прочитати зображення", "Выбери изображение до 15 МБ": "Вибери зображення до 15 МБ", "Нет доступных обложек альбомов.": "Немає доступних обкладинок альбомів.", "Грустный": "Сумний", "Весёлый": "Веселий", "Спокойный": "Спокійний", "Энергичный": "Енергійний", "Романтичный": "Романтичний", "Мрачный": "Похмурий", "Мечтательный": "Мрійливий", "Фокус": "Фокус", "Спорт": "Спорт", "Ночь": "Ніч", "Дорога": "Дорога", "Вечеринка": "Вечірка", "Сон": "Сон", "Рок": "Рок", "Поп": "Поп", "Хип-хоп": "Хіп-хоп", "РЭП": "Реп", "Рэп": "Реп", "Электроника": "Електроніка", "Джаз": "Джаз", "Классика": "Класика", "Лоу-фай": "Лоу-фай", "Метал": "Метал", "Инди": "Інді", "Фолк": "Фолк", "Акустика": "Акустика", "Регги": "Реггі", "Кантри": "Кантрі", "Латино": "Латино", "Шансон": "Шансон", "Саундтрек": "Саундтрек", "Чтение": "Читання", "Дождь": "Дощ", "Игры": "Ігри", "Кофе": "Кава", "Космос": "Космос", "Медитация": "Медитація", "Музыка": "Музика", "Наушники": "Навушники", "Огонь": "Вогонь", "Океан": "Океан", "Полёт": "Політ", "Полет": "Політ", "Природа": "Природа", "Снег": "Сніг", "Солнце": "Сонце", "Закат": "Захід сонця", "Меню трека": "Меню треку", "Перемешать": "Перемішати", "Перемешивание включено": "Перемішування увімкнено", "Перемешивание выключено": "Перемішування вимкнено", "Перемотка": "Перемотування", "Громкость": "Гучність", "Повтор": "Повтор", "Текст песни": "Текст пісні", "Синхронизация": "Синхронізація"});
  Object.assign(DICT.de,{"Настроить Мою волну": "Meine Welle anpassen", "Моя волна": "Meine Welle", "Подборка": "Mix", "Артист": "Künstler", "Под настроение": "Nach Stimmung", "Под занятие": "Nach Aktivität", "Жанры": "Genres", "Включить волну": "Welle starten", "Сбросить": "Zurücksetzen", "Выбрать источник": "Quelle wählen", "Источник": "Quelle", "Открыть очередь": "Warteschlange öffnen", "Очередь": "Warteschlange", "Очередь пуста": "Warteschlange leer", "Выкл.": "Aus", "Вся очередь": "Alle Titel", "Один трек": "Ein Titel", "Скорость воспроизведения": "Wiedergabetempo", "Добавить в плейлист": "Zur Playlist hinzufügen", "Добавить в плейлист · на телефоне": "Zur Playlist hinzufügen · auf dem Handy", "Добавлено на телефоне": "Auf dem Handy hinzugefügt", "Перейти к альбому": "Zum Album", "Перейти к артисту": "Zum Künstler", "Альбом не указан": "Kein Album angegeben", "У трека не указан альбом": "Für diesen Titel fehlt das Album", "Нет текущего трека": "Kein aktueller Titel", "Нет треков по этим фильтрам": "Keine Titel für diese Filter", "Название нового плейлиста": "Name der neuen Playlist", "Создать и добавить": "Erstellen und hinzufügen", "Персональная подборка": "Persönlicher Mix", "Аватар артиста": "Künstlerbild", "Изменить аватар артиста": "Künstlerbild ändern", "Изменить аватар": "Profilbild ändern", "Выбери обложку альбома или загрузи свою картинку. Сохраняется на этом устройстве.": "Wähle ein Albumcover oder lade ein eigenes Bild hoch. Es bleibt auf diesem Gerät.", "Загрузить свою картинку": "Eigenes Bild laden", "Вернуть автоматическую аватарку": "Automatisches Bild wiederherstellen", "Обработка изображения…": "Bild wird verarbeitet…", "Не удалось сохранить аватар. Возможно, хранилище заполнено.": "Bild konnte nicht gespeichert werden. Speicher möglicherweise voll.", "Не удалось открыть изображение": "Bild konnte nicht geöffnet werden", "Не удалось прочитать изображение": "Bild konnte nicht gelesen werden", "Выбери изображение до 15 МБ": "Wähle ein Bild bis 15 MB", "Нет доступных обложек альбомов.": "Keine Albumcover verfügbar.", "Грустный": "Traurig", "Весёлый": "Fröhlich", "Спокойный": "Ruhig", "Энергичный": "Energetisch", "Романтичный": "Romantisch", "Мрачный": "Düster", "Мечтательный": "Verträumt", "Фокус": "Fokus", "Спорт": "Sport", "Ночь": "Nacht", "Дорога": "Unterwegs", "Вечеринка": "Party", "Сон": "Schlaf", "Рок": "Rock", "Поп": "Pop", "Хип-хоп": "Hip-Hop", "РЭП": "Rap", "Рэп": "Rap", "Электроника": "Elektronisch", "Джаз": "Jazz", "Классика": "Klassik", "Лоу-фай": "Lo-Fi", "Метал": "Metal", "Инди": "Indie", "Фолк": "Folk", "Акустика": "Akustik", "Регги": "Reggae", "Кантри": "Country", "Латино": "Latin", "Шансон": "Chanson", "Саундтрек": "Soundtrack", "Чтение": "Lesen", "Дождь": "Regen", "Игры": "Gaming", "Кофе": "Kaffee", "Космос": "Weltraum", "Медитация": "Meditation", "Музыка": "Musik", "Наушники": "Kopfhörer", "Огонь": "Feuer", "Океан": "Ozean", "Полёт": "Flug", "Полет": "Flug", "Природа": "Natur", "Снег": "Schnee", "Солнце": "Sonne", "Закат": "Sonnenuntergang", "Меню трека": "Titelmenü", "Перемешать": "Zufallswiedergabe", "Перемешивание включено": "Zufallswiedergabe an", "Перемешивание выключено": "Zufallswiedergabe aus", "Перемотка": "Spulen", "Громкость": "Lautstärke", "Повтор": "Wiederholen", "Текст песни": "Songtext", "Синхронизация": "Synchronisierung"});
  Object.assign(DICT.es,{"Настроить Мою волну": "Personalizar Mi onda", "Моя волна": "Mi onda", "Подборка": "Selección", "Артист": "Artista", "Под настроение": "Por estado de ánimo", "Под занятие": "Por actividad", "Жанры": "Géneros", "Включить волну": "Iniciar Mi onda", "Сбросить": "Restablecer", "Выбрать источник": "Elegir fuente", "Источник": "Fuente", "Открыть очередь": "Abrir cola", "Очередь": "Cola", "Очередь пуста": "La cola está vacía", "Выкл.": "Desactivado", "Вся очередь": "Toda la cola", "Один трек": "Una canción", "Скорость воспроизведения": "Velocidad de reproducción", "Добавить в плейлист": "Añadir a lista", "Добавить в плейлист · на телефоне": "Añadir a lista · en el teléfono", "Добавлено на телефоне": "Añadido en el teléfono", "Перейти к альбому": "Ir al álbum", "Перейти к артисту": "Ir al artista", "Альбом не указан": "Álbum no indicado", "У трека не указан альбом": "Esta canción no tiene álbum indicado", "Нет текущего трека": "No hay canción actual", "Нет треков по этим фильтрам": "No hay canciones con estos filtros", "Название нового плейлиста": "Nombre de la nueva lista", "Создать и добавить": "Crear y añadir", "Персональная подборка": "Selección personal", "Аватар артиста": "Imagen del artista", "Изменить аватар артиста": "Cambiar imagen del artista", "Изменить аватар": "Cambiar avatar", "Выбери обложку альбома или загрузи свою картинку. Сохраняется на этом устройстве.": "Elige una portada o sube tu imagen. Se guarda en este dispositivo.", "Загрузить свою картинку": "Subir imagen propia", "Вернуть автоматическую аватарку": "Restaurar imagen automática", "Обработка изображения…": "Procesando imagen…", "Не удалось сохранить аватар. Возможно, хранилище заполнено.": "No se pudo guardar la imagen. Es posible que el almacenamiento esté lleno.", "Не удалось открыть изображение": "No se pudo abrir la imagen", "Не удалось прочитать изображение": "No se pudo leer la imagen", "Выбери изображение до 15 МБ": "Elige una imagen de hasta 15 MB", "Нет доступных обложек альбомов.": "No hay portadas disponibles.", "Грустный": "Triste", "Весёлый": "Alegre", "Спокойный": "Tranquilo", "Энергичный": "Enérgico", "Романтичный": "Romántico", "Мрачный": "Sombrío", "Мечтательный": "Soñador", "Фокус": "Concentración", "Спорт": "Entrenamiento", "Ночь": "Noche", "Дорога": "En camino", "Вечеринка": "Fiesta", "Сон": "Sueño", "Рок": "Rock", "Поп": "Pop", "Хип-хоп": "Hip hop", "РЭП": "Rap", "Рэп": "Rap", "Электроника": "Electrónica", "Джаз": "Jazz", "Классика": "Clásica", "Лоу-фай": "Lo-fi", "Метал": "Metal", "Инди": "Indie", "Фолк": "Folk", "Акустика": "Acústica", "Регги": "Reggae", "Кантри": "Country", "Латино": "Latina", "Шансон": "Chanson", "Саундтрек": "Banda sonora", "Чтение": "Lectura", "Дождь": "Lluvia", "Игры": "Videojuegos", "Кофе": "Café", "Космос": "Espacio", "Медитация": "Meditación", "Музыка": "Música", "Наушники": "Auriculares", "Огонь": "Fuego", "Океан": "Océano", "Полёт": "Vuelo", "Полет": "Vuelo", "Природа": "Naturaleza", "Снег": "Nieve", "Солнце": "Sol", "Закат": "Atardecer", "Меню трека": "Menú de canción", "Перемешать": "Aleatorio", "Перемешивание включено": "Aleatorio activado", "Перемешивание выключено": "Aleatorio desactivado", "Перемотка": "Buscar posición", "Громкость": "Volumen", "Повтор": "Repetir", "Текст песни": "Letra", "Синхронизация": "Sincronización"});
  Object.assign(DICT.en,{"Снять выбор": "Clear selection", "К артисту": "Back to artist"});
  Object.assign(DICT.uk,{"Снять выбор": "Скасувати вибір", "К артисту": "До виконавця"});
  Object.assign(DICT.de,{"Снять выбор": "Auswahl aufheben", "К артисту": "Zum Künstler"});
  Object.assign(DICT.es,{"Снять выбор": "Quitar selección", "К артисту": "Volver al artista"});
  Object.assign(DICT.en,{"Обновить колесо": "Refresh wheel", "Английский": "English", "Теги и данные": "Tags and details", "Сбросить теги": "Reset tags", "Сбросить теги выбранных": "Reset selected tags", "Сбросить все теги": "Reset all tags", "Данные трека": "Track details", "Редактировать данные трека": "Edit track details", "Номер трека": "Track number", "Ошибка ZIP": "ZIP error", "В архиве нет аудиофайлов": "No audio files in the archive"});
  Object.assign(DICT.uk,{"Обновить колесо": "Оновити колесо", "Английский": "Англійська", "Теги и данные": "Теги й дані", "Сбросить теги": "Скинути теги", "Сбросить теги выбранных": "Скинути теги вибраних", "Сбросить все теги": "Скинути всі теги", "Данные трека": "Дані треку", "Редактировать данные трека": "Редагувати дані треку", "Номер трека": "Номер треку", "Ошибка ZIP": "Помилка ZIP", "В архиве нет аудиофайлов": "В архіві немає аудіофайлів"});
  Object.assign(DICT.de,{"Обновить колесо": "Rad aktualisieren", "Английский": "Englisch", "Теги и данные": "Tags und Daten", "Сбросить теги": "Tags zurücksetzen", "Сбросить теги выбранных": "Ausgewählte Tags zurücksetzen", "Сбросить все теги": "Alle Tags zurücksetzen", "Данные трека": "Titeldaten", "Редактировать данные трека": "Titeldaten bearbeiten", "Номер трека": "Titelnummer", "Ошибка ZIP": "ZIP-Fehler", "В архиве нет аудиофайлов": "Keine Audiodateien im Archiv"});
  Object.assign(DICT.es,{"Обновить колесо": "Actualizar rueda", "Английский": "Inglés", "Теги и данные": "Etiquetas y datos", "Сбросить теги": "Restablecer etiquetas", "Сбросить теги выбранных": "Restablecer etiquetas seleccionadas", "Сбросить все теги": "Restablecer todas las etiquetas", "Данные трека": "Datos de la canción", "Редактировать данные трека": "Editar datos de la canción", "Номер трека": "Número de pista", "Ошибка ZIP": "Error de ZIP", "В архиве нет аудиофайлов": "No hay archivos de audio en el archivo"});
  Object.assign(DICT.en,{"Создать плейлист":"Create playlist","Название нового плейлиста":"New playlist name"});
  Object.assign(DICT.uk,{"Создать плейлист":"Створити плейлист","Название нового плейлиста":"Назва нового плейлиста"});
  Object.assign(DICT.de,{"Создать плейлист":"Playlist erstellen","Название нового плейлиста":"Name der neuen Playlist"});
  Object.assign(DICT.es,{"Создать плейлист":"Crear lista","Название нового плейлиста":"Nombre de la nueva lista"});
  const catalogLabels = ["По добавлению (сначала новые)", "По добавлению (сначала старые)", "Жанр", "Настроение", "Занятие", "Другие теги", "Все", "Сбросить фильтры", "Нет треков по выбранным фильтрам"];
  const catalogTranslations = {
    en:["Date added (newest first)", "Date added (oldest first)", "Genre", "Mood", "Activity", "Other tags", "All", "Clear filters", "No tracks match these filters"],
    uk:["За додаванням (спочатку нові)", "За додаванням (спочатку старі)", "Жанр", "Настрій", "Заняття", "Інші теги", "Усі", "Скинути фільтри", "Немає треків за вибраними фільтрами"],
    de:["Hinzugefügt (neueste zuerst)", "Hinzugefügt (älteste zuerst)", "Genre", "Stimmung", "Aktivität", "Andere Tags", "Alle", "Filter zurücksetzen", "Keine Titel entsprechen den Filtern"],
    es:["Fecha de adición (más recientes)", "Fecha de adición (más antiguas)", "Género", "Estado de ánimo", "Actividad", "Otras etiquetas", "Todos", "Restablecer filtros", "Ninguna pista coincide con los filtros"]
  };
  for (const [code, labels] of Object.entries(catalogTranslations)) {
    catalogLabels.forEach((label, index) => { DICT[code][label] = labels[index]; });
  }
  const playerUpdateLabels = ["Слушаете вместе с", "Продолжить авто-теги", "Анализ на паузе."];
  const playerUpdateTranslations = {
    en:["Listening with", "Resume auto-tagging", "Analysis paused."],
    uk:["Слухаєте разом з", "Продовжити автотеги", "Аналіз призупинено."],
    de:["Du hörst gemeinsam mit", "Auto-Tags fortsetzen", "Analyse pausiert."],
    es:["Escuchas con", "Reanudar etiquetado automático", "Análisis en pausa."]
  };
  for (const [code, labels] of Object.entries(playerUpdateTranslations)) {
    playerUpdateLabels.forEach((label, index) => { DICT[code][label] = labels[index]; });
  }
  const musicFolderLabels = ["Папки с музыкой", "Треки из папок и подпапок добавляются в библиотеку. Аудиофайлы остаются на месте.", "Добавить папки", "Обновить папки", "Убрать из списка папок", "Папка убрана из списка. Треки остались в библиотеке.", "Ищем аудиофайлы…", "Читаем данные треков…", "Добавлено треков", "Новых треков нет.", "Недоступные папки", "Пропущено недоступных файлов или папок", "Не удалось обновить папки."];
  const musicFolderTranslations = {
    en:["Music folders", "Tracks in folders and subfolders are added to the library. Audio files stay where they are.", "Add folders", "Scan folders", "Remove from folder list", "Folder removed from the list. Its tracks are still in the library.", "Finding audio files…", "Reading track details…", "Tracks added", "No new tracks.", "Unavailable folders", "Inaccessible files or folders skipped", "Could not scan folders."],
    uk:["Папки з музикою", "Треки з папок і підпапок додаються до бібліотеки. Аудіофайли залишаються на місці.", "Додати папки", "Оновити папки", "Прибрати зі списку папок", "Папку прибрано зі списку. Треки залишилися в бібліотеці.", "Шукаємо аудіофайли…", "Читаємо дані треків…", "Додано треків", "Нових треків немає.", "Недоступні папки", "Пропущено недоступних файлів чи папок", "Не вдалося оновити папки."],
    de:["Musikordner", "Titel in Ordnern und Unterordnern werden zur Bibliothek hinzugefügt. Die Audiodateien bleiben am ursprünglichen Ort.", "Ordner hinzufügen", "Ordner durchsuchen", "Aus der Ordnerliste entfernen", "Der Ordner wurde aus der Liste entfernt. Die Titel bleiben in der Bibliothek.", "Audiodateien werden gesucht…", "Titeldaten werden gelesen…", "Titel hinzugefügt", "Keine neuen Titel.", "Nicht verfügbare Ordner", "Nicht zugängliche Dateien oder Ordner übersprungen", "Ordner konnten nicht durchsucht werden."],
    es:["Carpetas de música", "Las pistas de las carpetas y subcarpetas se añaden a la biblioteca. Los archivos de audio se quedan en su ubicación.", "Añadir carpetas", "Escanear carpetas", "Quitar de la lista de carpetas", "Se ha quitado la carpeta de la lista. Sus pistas siguen en la biblioteca.", "Buscando archivos de audio…", "Leyendo datos de las pistas…", "Pistas añadidas", "No hay pistas nuevas.", "Carpetas no disponibles", "Archivos o carpetas inaccesibles omitidos", "No se pudieron escanear las carpetas."]
  };
  for (const [code, labels] of Object.entries(musicFolderTranslations)) {
    musicFolderLabels.forEach((label, index) => { DICT[code][label] = labels[index]; });
  }
  for (const [code, labels] of Object.entries({en:["Track title","Artist"],uk:["Назва треку","Виконавець"],de:["Titel","Interpret"],es:["Título de la pista","Artista"]})) {
    DICT[code]["Название трека"]=labels[0]; DICT[code]["Исполнитель"]=labels[1];
  }
  window.ZmI18n = {t, plural, setLang, refresh: applyAll, get lang() { return lang; }, LANGS};
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
