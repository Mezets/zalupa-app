// Собирает веб-часть приложения в папку www (её потом упаковывает Capacitor в APK).
const esbuild = require("esbuild");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
require("node:child_process").execFileSync(process.execPath,[path.join(root,"..","scripts","prepare-studio-font.cjs")],{stdio:"inherit"});
const out = path.join(root, "www");
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

esbuild.buildSync({
  entryPoints: [path.join(root, "src", "main.js")],
  bundle: true,
  define: { ZM_SOCIAL_ENDPOINT: JSON.stringify(process.env.ZM_SOCIAL_ENDPOINT || "") },
  minify: true,
  format: "iife",
  target: ["chrome90"],
  outfile: path.join(out, "app.js"),
});
for (const f of ["index.html", "app.css", "mobile-layout.css", "dialogs.js"]) {
  fs.copyFileSync(path.join(root, "src", f), path.join(out, f));
}
fs.copyFileSync(path.join(root, "..", "src", "daily.css"), path.join(out, "daily.css"));
for (const f of ["playback-rules.js", "recommendations.js", "list-performance.js", "library-actions.js", "music-archive.js", "analyze.js", "vocal-ai-core.js", "vocal-ai.js", "vocal-ai-worker.js", "drag-scroll.js", "lyrics.js", "startup-track.js", "app-icons.js", "search.js", "daily.js", "social.js", "seasons.js", "seasons.css", "artists.js", "artists.css", "version.js", "app-config.js", "mods.js", "mod-builtin.js", "wave-home.js", "likes.js", "together-core.js", "together.js", "together.css", "studio-palette.js", "music-icons.js", "donate.js", "personalize.js", "polish.css", "visual.css", "motion.css", "custom-font.js", "i18n.js", "themed-select.js", "profile-choice.css", "studio-font.css", "studio-splash.css", "studio-splash.js", "music-catalogue.js", "audio-providers.js", "online.js", "online.css", "audio-lab.js", "audio-lab.css"]) {
  fs.copyFileSync(path.join(root, "..", "src", f), path.join(out, f));
}
fs.cpSync(path.join(root,"..","src","music-icons"),path.join(out,"music-icons"),{recursive:true});
const fonts=path.join(root,"..","src","fonts"); if(fs.existsSync(fonts))fs.cpSync(fonts,path.join(out,"fonts"),{recursive:true});
fs.cpSync(path.join(root, "brand-icons"), path.join(out, "brand-icons"), { recursive: true });
for(const name of ["default","snow","summer","autumn","halloween","rain","newyear","miami"]){const file="favicon-"+name+".png";fs.copyFileSync(path.join(root,"..","src","brand-icons",file),path.join(out,"brand-icons",file));}
const ai=path.join(root,"..","src","ai-runtime");if(fs.existsSync(ai))fs.cpSync(ai,path.join(out,"ai-runtime"),{recursive:true});
console.log("Веб-часть собрана: www/");
