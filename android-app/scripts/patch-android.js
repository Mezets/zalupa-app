// Правит сгенерированный Android-проект: HTTP к ПК в локальной сети, фоновое воспроизведение, путь к SDK.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "android");
const manifestPath = path.join(root, "app", "src", "main", "AndroidManifest.xml");

if (!fs.existsSync(manifestPath)) {
  console.error("AndroidManifest.xml не найден — сначала выполни: npx cap add android");
  process.exit(1);
}

let m = fs.readFileSync(manifestPath, "utf8");

if (!/usesCleartextTraffic/.test(m)) {
  m = m.replace("<application", '<application\n        android:usesCleartextTraffic="true"');
}

const gradle = path.join(root, "app", "build.gradle");
const build = fs.readFileSync(gradle, "utf8").replace(/versionName "[^"]+"/, 'versionName "0.6.10"').replace(/versionCode \d+/, "versionCode 80062");
fs.writeFileSync(gradle, build);
if (!build.includes("com.journeyapps:zxing-android-embedded")) fs.writeFileSync(gradle, build.replace("dependencies {", "dependencies {\n    implementation 'com.journeyapps:zxing-android-embedded:4.3.0'"));
const authGradle = fs.readFileSync(gradle,"utf8");
if (!authGradle.includes("com.google.android.gms:play-services-auth:")) fs.writeFileSync(gradle,authGradle.replace("dependencies {","dependencies {\n    implementation 'com.google.android.gms:play-services-auth:21.5.0'"));
if (!m.includes('android.hardware.camera"')) m = m.replace("<application", '<uses-feature android:name="android.hardware.camera" android:required="false" />\n    <application');
if (!m.includes('android:name=".SyncScannerActivity"')) {
  m = m.replace("</application>", '    <activity android:name=".SyncScannerActivity" android:exported="false" android:screenOrientation="portrait" android:theme="@style/zxing_CaptureTheme" />\n    </application>');
}

const perms = [
  "android.permission.CAMERA",
  "android.permission.INTERNET",
  "android.permission.ACCESS_NETWORK_STATE",
  "android.permission.WAKE_LOCK",
  "android.permission.FOREGROUND_SERVICE",
  "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
];
let add = "";
for (const p of perms) {
  if (!m.includes(`"${p}"`)) add += `    <uses-permission android:name="${p}" />\n`;
}
if (add) m = m.replace("</manifest>", add + "</manifest>");

// служба уведомления-плеера (нативный код лежит в android-app/native)
if (!m.includes("ZmPlayerService")) {
  m = m.replace("</application>", '    <service android:name=".ZmPlayerService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n    </application>');
}

// Deep link для Wi-Fi: открывает именно установленный APK, а не LAN Web UI.
if (!m.includes('android:scheme="zalupamusic"')) {
  const activity = /<activity\b[^>]*android:name="(?:\.MainActivity|[^" ]+\.MainActivity)"[^>]*>[\s\S]*?<\/activity>/;
  if (!activity.test(m)) throw new Error("MainActivity не найдена в манифесте");
  m = m.replace(activity, block => block.replace(/<activity\b[^>]*>/, tag => /android:launchMode=/.test(tag) ? tag.replace(/android:launchMode="[^"]*"/, 'android:launchMode="singleTask"') : tag.replace(/>$/, ' android:launchMode="singleTask">')).replace("</activity>", `
      <intent-filter>
        <action android:name="android.intent.action.VIEW" />
        <category android:name="android.intent.category.DEFAULT" />
        <category android:name="android.intent.category.BROWSABLE" />
        <data android:scheme="zalupamusic" android:host="sync" />
      </intent-filter>
    </activity>`));
}

// Смена значка на рабочем столе: основной вход переносим в activity-alias, по одному на каждый значок.
const ICON_NAMES = ["light", "dark", "snow", "summer", "autumn", "halloween", "rain", "newyear", "miami"];
const cap = (n) => n[0].toUpperCase() + n.slice(1);
if (!m.includes('android:name=".IconDefault"')) {
  const launcher = /\s*<intent-filter>\s*<action android:name="android.intent.action.MAIN"\s*\/>\s*<category android:name="android.intent.category.LAUNCHER"\s*\/>\s*<\/intent-filter>/;
  if (!launcher.test(m)) {
    console.error("В манифесте не найден LAUNCHER-фильтр MainActivity, значки на рабочем столе не подключены.");
    process.exit(1);
  }
  m = m.replace(launcher, "");
  const filter = '\n        <intent-filter>\n            <action android:name="android.intent.action.MAIN" />\n            <category android:name="android.intent.category.LAUNCHER" />\n        </intent-filter>\n    ';
  const alias = (name, on, icon) => '    <activity-alias android:name=".Icon' + cap(name) + '" android:enabled="' + on + '" android:exported="true"' +
    ' android:icon="@mipmap/' + icon + '" android:roundIcon="@mipmap/' + icon + '"' +
    ' android:label="@string/app_name" android:targetActivity=".MainActivity">' + filter + '</activity-alias>\n';
  let aliases = alias("default", "true", "ic_launcher");
  for (const n of ICON_NAMES) aliases += alias(n, "false", "ic_zm_" + n);
  m = m.replace("</application>", aliases + "    </application>");
}
const resDir = path.join(root, "app", "src", "main", "res");
const iconsSrc = path.join(__dirname, "..", "brand-icons");
for (const n of ICON_NAMES) {
  const png = path.join(iconsSrc, n + ".png");
  if (!fs.existsSync(png)) { console.warn("нет значка", png); continue; }
  for (const d of ["drawable-nodpi", "mipmap-xxxhdpi", "mipmap-anydpi-v26"]) fs.mkdirSync(path.join(resDir, d), { recursive: true });
  fs.copyFileSync(png, path.join(resDir, "drawable-nodpi", "ic_zm_" + n + "_art.png"));
  fs.copyFileSync(png, path.join(resDir, "mipmap-xxxhdpi", "ic_zm_" + n + ".png"));
  fs.writeFileSync(path.join(resDir, "mipmap-anydpi-v26", "ic_zm_" + n + ".xml"),
    '<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
    '    <background android:drawable="@android:color/black"/>\n' +
    '    <foreground><inset android:drawable="@drawable/ic_zm_' + n + '_art" android:inset="16.67%"/></foreground>\n</adaptive-icon>\n');
}
console.log("Значки приложения готовы");


// Виджеты рабочего стола: ресурсы лежат в native/res, получатели добавляем в манифест
const widgetKinds = [
  ["ZmWidgetPlayer", "zm_widget_player"], ["ZmWidgetMini", "zm_widget_mini"],
  ["ZmWidgetSquare", "zm_widget_square"], ["ZmWidgetWave", "zm_widget_wave"],
  ["ZmWidgetQuick", "zm_widget_quick"], ["ZmWidgetActions", "zm_widget_actions"],
  ["ZmWidgetQueue", "zm_widget_queue"]
];
for (const [cls, xml] of widgetKinds) {
  m = m.replace(/<receiver\b[^>]*>/g, tag => tag.includes('android:name=".' + cls + '"') ? tag.replace(/android:exported="true"/, 'android:exported="false"') : tag);
  if (m.includes('android:name=".' + cls + '"') || m.includes('android:name="com.zalupamusic.app.' + cls + '"')) continue;
  const receiver = '    <receiver android:name=".' + cls + '" android:exported="false" android:label="@string/' + xml + '_name">\n' +
    '        <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>\n' +
    '        <meta-data android:name="android.appwidget.provider" android:resource="@xml/' + xml + '" />\n    </receiver>\n';
  m = m.replace("</application>", receiver + "    </application>");
}
if (!m.includes('android:name=".ZmWidgetCommandReceiver"')) {
  m = m.replace("</application>", '    <receiver android:name=".ZmWidgetCommandReceiver" android:exported="false" />\n    </application>');
}
fs.cpSync(path.join(__dirname, "..", "native", "res"), path.join(root, "app", "src", "main", "res"), { recursive: true });
// Reuse the app's Dela Gothic One when the web build has obtained the OFL font.
const widgetFont = path.join(__dirname, "..", "..", "src", "fonts", "DelaGothicOne-Regular.ttf");
const widgetLicense = path.join(path.dirname(widgetFont), "Dela-OFL.txt");
const widgetFontOverride = path.join(resDir, "values-v26", "zm_widget_font.xml");
if (fs.existsSync(widgetFont) && fs.existsSync(widgetLicense)) {
  fs.mkdirSync(path.join(resDir, "font"), {recursive:true});
  fs.mkdirSync(path.dirname(widgetFontOverride), {recursive:true});
  fs.copyFileSync(widgetFont, path.join(resDir, "font", "zm_studio.ttf"));
  fs.writeFileSync(widgetFontOverride, '<resources><style name="ZmWidgetText"><item name="android:fontFamily">@font/zm_studio</item><item name="android:textColor">#FFFFFFFF</item></style></resources>\n');
} else {
  fs.rmSync(widgetFontOverride, {force:true});
}
console.log("Виджеты готовы");

fs.writeFileSync(manifestPath, m);

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "capacitor.config.json"), "utf8"));
const pkgDir = path.join(root, "app", "src", "main", "java", ...cfg.appId.split("."));
fs.mkdirSync(pkgDir, { recursive: true });
const nativeDir = path.join(__dirname, "..", "native");
for (const f of fs.readdirSync(nativeDir)) {
  if (f.endsWith(".java")) {
    let src = fs.readFileSync(path.join(nativeDir, f), "utf8");
    src = src.replace(/^package .*;/m, "package " + cfg.appId + ";");
    fs.writeFileSync(path.join(pkgDir, f), src);
    console.log("Нативный код:", f);
  }
}
// иконка уведомления (монохромная)
const drawDir = path.join(root, "app", "src", "main", "res", "drawable");
fs.mkdirSync(drawDir, { recursive: true });
fs.writeFileSync(
  path.join(drawDir, "ic_zm_notify.xml"),
  '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">' +
    '<path android:fillColor="#FFFFFFFF" android:pathData="M9,18V6l10,-2v12h-2V7.6L11,8.8V18c0,1.66 -1.57,3 -3.5,3S4,19.66 4,18s1.57,-3 3.5,-3c0.54,0 1.04,0.1 1.5,0.28V18z"/>' +
    "</vector>\n"
);
console.log("Манифест обновлён");

// путь к Android SDK
const lp = path.join(root, "local.properties");
const sdk =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  (process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk") : "");
if (sdk && fs.existsSync(sdk)) {
  fs.writeFileSync(lp, "sdk.dir=" + sdk.replace(/\\/g, "\\\\").replace(/:/g, "\\:") + "\n");
  console.log("sdk.dir =", sdk);
} else if (!fs.existsSync(lp)) {
  console.warn("Android SDK не найден. Установи Android Studio (см. README) и запусти скрипт снова.");
}
