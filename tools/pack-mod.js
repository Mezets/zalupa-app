#!/usr/bin/env node
// Упаковка мода: node tools/pack-mod.js mods/bloom   → mods/bloom.zmmod.json
// Папка мода: manifest.json (id, name, version, author, description), style.css (необязательно), main.js (необязательно).
// node tools/pack-mod.js --builtin   → пакует все mods/*/ и пишет src/mod-builtin.js (встроенные моды приложения).
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
function pack(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  const rd = (f) => (fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), "utf8") : "");
  return Object.assign({}, m, { css: rd("style.css"), js: rd("main.js") });
}
if (process.argv[2] === "--builtin") {
  const md = path.join(root, "mods"), all = [];
  for (const d of fs.readdirSync(md)) {
    const p = path.join(md, d);
    if (fs.statSync(p).isDirectory() && fs.existsSync(path.join(p, "manifest.json"))) {
      const o = pack(p); all.push(o);
      fs.writeFileSync(path.join(md, o.id + ".zmmod.json"), JSON.stringify(o, null, 2));
    }
  }
  fs.writeFileSync(path.join(root, "src", "mod-builtin.js"), "/* Сгенерировано: node tools/pack-mod.js --builtin */\nwindow.ZM_BUILTIN_MODS = " + JSON.stringify(all) + ";\n");
  console.log("Встроенные моды:", all.map((o) => o.id).join(", "));
} else {
  const dir = path.resolve(process.argv[2] || "");
  const o = pack(dir);
  const out = process.argv[3] || path.join(path.dirname(dir), o.id + ".zmmod.json");
  fs.writeFileSync(out, JSON.stringify(o, null, 2));
  console.log("Готово:", out);
}
