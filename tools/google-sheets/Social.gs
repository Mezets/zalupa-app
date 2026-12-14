
const SOCIAL_COLUMNS_ = {
  Users: ["login", "salt", "verifier"], Sessions: ["digest", "login", "expires"],
  Posts: ["id", "login", "text", "photo", "created"], Likes: ["login", "post"],
  Follows: ["login", "target"], Comments: ["post", "login", "text", "created"],
};

function social_(request) {
  const props = PropertiesService.getScriptProperties();
  const folder = props.getProperty("SOCIAL_DRIVE_FOLDER");
  const pepper = props.getProperty("SOCIAL_SECRET");
  if (!folder || !pepper) throw Error("Общая лента ещё не настроена.");
  const book = SpreadsheetApp.openById(props.getProperty("SPREADSHEET_ID"));
  const sheet = name => {
    const tab = book.getSheetByName(name);
    if (!tab) throw Error("Не настроен лист " + name);
    return tab;
  };
  const rows = name => sheet(name).getDataRange().getValues().slice(1);
  const hash = value => Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(value, pepper));
  const safe = value => "'" + value;
  const login = String(request.login || "").toLowerCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (["salt", "register", "login"].includes(request.action)) {
      if (!/^[a-z0-9_]{3,24}$/.test(login)) throw Error("Логин: 3–24 латинских буквы, цифры или подчёркивания.");
      const user = rows("Users").find(row => row[0] === login);
      if (request.action === "salt") return {salt: user?.[1] || hash("salt:" + login).slice(0, 32)};
      const salt = hash("salt:" + login).slice(0, 32);
      if (!/^[a-f0-9]{64}$/.test(request.proof || "")) throw Error("Неверные данные входа.");
      const verifier = hash(login + ":" + request.proof);
      if (request.action === "register") {
        if (user) throw Error("Логин занят.");
        sheet("Users").appendRow([safe(login), salt, verifier]);
      } else if (!user || user[2] !== verifier) throw Error("Неверный логин или пароль.");
      const token = hash(Utilities.getUuid() + Utilities.getUuid());
      sheet("Sessions").appendRow([hash(token), safe(login), Date.now() + 86400000 * 7]);
      return {token, login};
    }
    const session = rows("Sessions").find(row => row[0] === hash(String(request.token || "")) && row[2] > Date.now());
    if (!session) throw Error("Войдите в аккаунт.");
    const me = session[1];
    if (request.action === "avatar") {
      const image = String(request.photo || "");
      if (image && (image.length > 44000 || !image.startsWith("/9j/") || !/^[A-Za-z0-9+/]+=*$/.test(image))) {
        throw Error("Не удалось сохранить аватар.");
      }
      const users = sheet("Users");
      const index = rows("Users").findIndex(row => row[0] === me);
      if (index < 0) throw Error("Аккаунт не найден.");
      if (!users.getRange(1, 4).getValue()) users.getRange(1, 4).setValue("avatar");
      users.getRange(index + 2, 4).setValue(image ? "data:image/jpeg;base64," + image : "");
      return {};
    }
    const posts = rows("Posts");
    const post = posts.find(row => row[0] === request.post);
    if (request.action === "logout") {
      const sessions = rows("Sessions");
      sheet("Sessions").deleteRow(sessions.findIndex(row => row[0] === session[0]) + 2);
      return {};
    }
    if (request.action === "photo") {
      if (!post || !post[3]) throw Error("Фото не найдено.");
      return {photo: Utilities.base64Encode(DriveApp.getFileById(post[3]).getBlob().getBytes())};
    }
    if (request.action === "publish") {
      const text = socialText_(request.text, 500);
      const image = String(request.photo || "");
      if (!text && !image) throw Error("Добавьте текст или фото.");
      let file;
      if (image) {
        if (image.length > 700000 || !/^\/9j\/[A-Za-z0-9+/]+=*$/.test(image)) throw Error("Фото должно быть JPEG до 500 КБ.");
        file = DriveApp.getFolderById(folder).createFile(Utilities.newBlob(Utilities.base64Decode(image), "image/jpeg", Utilities.getUuid() + ".jpg"));
      }
      try {
        sheet("Posts").appendRow([Utilities.getUuid(), safe(me), safe(text), file ? file.getId() : "", new Date().toISOString()]);
      } catch (error) {
        if (file) file.setTrashed(true);
        throw error;
      }
      return {};
    }
    if (request.action === "like" || request.action === "follow") {
      const like = request.action === "like";
      const target = like ? post?.[0] : request.target;
      if (!target || (!like && (target === me || !rows("Users").some(row => row[0] === target)))) throw Error("Запись не найдена.");
      const name = like ? "Likes" : "Follows";
      const index = rows(name).findIndex(row => row[0] === me && row[1] === target);
      if (request.enabled === true && index < 0) sheet(name).appendRow([safe(me), safe(target)]);
      if (request.enabled === false && index >= 0) sheet(name).deleteRow(index + 2);
      return {};
    }
    if (request.action === "comment") {
      const text = socialText_(request.text, 300);
      if (!post || !text) throw Error("Введите комментарий.");
      sheet("Comments").appendRow([post[0], safe(me), safe(text), new Date().toISOString()]);
      return {};
    }
    if (request.action === "feed") {
      const avatars = new Map(rows("Users").map(row => [row[0], row[3] || ""]));
      const likes = rows("Likes");
      const follows = rows("Follows").filter(row => row[0] === me).map(row => row[1]);
      const comments = rows("Comments");
      const limit = Math.min(Math.max(Number(request.limit) || 30, 1), 50);
      const before = String(request.before || "");
      const page = posts.filter(row => (!request.own || row[1] === me)
        && (!request.following || row[1] === me || follows.includes(row[1]))
        && (!before || String(row[4]) < before));
      return {more: page.length > limit, posts: page.slice(-limit).reverse().map(row => ({
        id: row[0], author: row[1], avatar: avatars.get(row[1]) || "", text: row[2], photo: !!row[3], date: row[4], followed: follows.includes(row[1]),
        liked: likes.some(item => item[0] === me && item[1] === row[0]),
        likes: likes.filter(item => item[1] === row[0]).length,
        comments: comments.filter(item => item[0] === row[0]).slice(-20).map(item => ({author:item[1], text:item[2]})),
      }))};
    }
    throw Error("Неизвестное действие.");
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

function socialText_(value, max) {
  const text = String(value || "").trim();
  if (text.length > max) throw Error("Слишком длинный текст.");
  return text;
}

// Запускается владельцем из редактора Apps Script при настройке.
function setupSocial() {
  const props = PropertiesService.getScriptProperties();
  const book = SpreadsheetApp.openById(props.getProperty("SPREADSHEET_ID"));
  for (const [name, columns] of Object.entries(SOCIAL_COLUMNS_)) {
    const sheet = book.getSheetByName(name) || book.insertSheet(name);
    if (!sheet.getLastRow()) sheet.appendRow(columns);
    else if (sheet.getRange(1, 1, 1, columns.length).getValues()[0].join("|") !== columns.join("|")) {
      throw Error("Другие заголовки на листе " + name);
    }
  }
  if (!props.getProperty("SOCIAL_DRIVE_FOLDER")) props.setProperty("SOCIAL_DRIVE_FOLDER", DriveApp.createFolder("ZalupaMusic — фото чек-инов").getId());
  if (!props.getProperty("SOCIAL_SECRET")) props.setProperty("SOCIAL_SECRET", Utilities.getUuid() + Utilities.getUuid());
}

