const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
test('Android: локальные адреса, без рассылки ключа по подсети', () => {
  const s = read('android-app/src/main.js');
  const start = s.indexOf('function validPcHost('), end = s.indexOf('\nasync function loadLibrary', start);
  assert.ok(start >= 0 && end > start);
  const fn = vm.runInNewContext(s.slice(start, end) + '\nvalidPcHost');
  for (const host of ['192.168.0.11','10.0.0.1','172.16.0.1','172.31.0.1','127.0.0.1','localhost']) assert.ok(fn(host), host);
  for (const host of ['8.8.8.8','172.32.0.1','192.168.1.256','example.org','169.254.1.1','0.0.0.0']) assert.ok(!fn(host), host);
  assert.doesNotMatch(s, /tryDiscover\(|function discover\(/);
  assert.match(read('android-app/src/index.html'), /<details class="manual" open>/);
});
test('Wi-Fi: интерфейс и сервер используют отдельный LAN listener, USB сохраняется (проверка исходников)', () => {
  const rust = read('src-tauri/src/phone.rs'), app = read('src/app.js');
  assert.match(rust, /Server::http\(\(addr, port\)\)/);
  assert.match(rust, /Server::http\(\("127\.0\.0\.1", port\)\)/);
  assert.match(rust, /!t\.is_empty\(\) && \*t == key/);
  assert.match(rust, /wifi: Mutex::new\(None\)/);
  assert.match(app, /invoke\("set_phone_wifi"/);
  assert.match(read('src-tauri/src/main.rs'), /phone::set_phone_wifi/);
});

test('QR/deep link: только локальный адрес, точный ключ и допустимые параметры', () => {
  const s = read('android-app/src/main.js');
  const fn = vm.runInNewContext(s.slice(s.indexOf('function validPcHost('), s.indexOf('\nasync function loadLibrary')) + '\nparsePhoneLink', {URL});
  const key = 'a'.repeat(32);
  const good = `zalupamusic://sync?host=192.168.0.11&port=7878&k=${key}`;
  assert.equal(fn(good).server, 'http://192.168.0.11:7878');
  assert.equal(fn(good).key, key);
  assert.equal(fn(`http://192.168.0.11:7880/?k=${key}`).server, 'http://192.168.0.11:7880');
  assert.equal(fn(`http://localhost:7878/?k=${key}`).server, 'http://127.0.0.1:7878');
  for (const bad of [good+'#x', good+'&k='+key, good+'&other=x', good.replace('7878','0'), good.replace('7878','65536'), good.replace('192.168.0.11','8.8.8.8'), good.replace('192.168.0.11','010.1.1.1'), good.replace('192.168.0.11','127.0.0.1'), good.replace('sync?', 'other?'), good.replace('sync?', 'sync/path?'), good.replace(key,'bad'), `https://192.168.0.11/?k=${key}`]) assert.equal(fn(bad), null, bad);
});
test('QR запускает APK, не загружает музыку до подтверждения; LAN HTTP ведёт на переход в APK', () => {
  const rust = read('src-tauri/src/phone.rs'), manifest = read('android-app/scripts/patch-android.js'), activity = read('android-app/native/MainActivity.java'), js = read('android-app/src/main.js');
  assert.match(rust, /zalupamusic:\/\/sync\?host=\{\}&port=\{\}&k=\{\}/);
  assert.match(rust, /app_landing\(rq, addr, port, &key, authed\)/);
  assert.match(manifest, /android:scheme="zalupamusic" android:host="sync"/);
  assert.match(activity, /captureSyncLink\(getIntent\(\)\)/);
  assert.match(activity, /void onNewIntent\(Intent intent\)/);
  assert.match(read('android-app/native/ZmPlayerPlugin.java'), /void consumeSyncLink\(PluginCall call\)/);
  const staging = js.slice(js.indexOf('async function readPhoneLink()'),js.indexOf('function clearPendingPhoneLink()'));
  assert.doesNotMatch(staging, /loadLibrary\(|fetch\(|runSync\(/);
  assert.match(staging, /show\("sync"\)/);
  assert.match(js, /if \(!await window\.ZmDialogs\.ask\("connect",[\s\S]*?return;[\s\S]*?SERVER = next.server/);
});

test('Wi-Fi heartbeat and ADB state are separate (source checks)', () => {
  const rust=read('src-tauri/src/phone.rs'), pc=read('src/app.js'), apk=read('android-app/src/main.js');
  assert.match(rust, /"wifiAgoMs": wifi_ago/);
  assert.match(rust, /if let Some\(last\) = wifi_last/);
  assert.match(pc, /if \(wifiPhoneConnected\) \{ st.textContent = "Wi-Fi подключён/);
  assert.match(apk, /fetchT\(remote\("\/api\/ping"\) \+ `&sync=/);
  assert.match(apk, /setInterval\(\(\) => \{ void phoneHeartbeat\(\); \}, 8000\)/);
});
test('Deletion UI requires year and supports server deadline and cancel (source checks)', () => {
  const js=read('src/social.js');
  assert.doesNotMatch(js,/yearUnknown/);
  assert.match(js,/registrationYear:year.value.trim\(\)/);
  assert.match(js,/account_delete_status/);
  assert.match(js,/account_delete_cancel/);
  assert.match(js,/account_delete_request/);
  assert.match(read('src/styles.css'),/account-manager/);
  assert.match(read('android-app/src/app.css'),/account-manager/);
});
