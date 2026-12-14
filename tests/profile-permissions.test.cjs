const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('shared profile exposes inline nickname edit, and settings retain password and deletion',()=>{
  const js=read('src/social.js');
  const settings=js.slice(js.indexOf('function accountSettings()'),js.indexOf('async function renderFeed()'));
  assert.doesNotMatch(settings,/account_nickname/);
  assert.match(settings,/settings\.append\(passBlock,deleteBlock\)/);
  assert.match(js,/make\("button", "Настройки"\)/);
  assert.match(js,/editName\.append\(identityName\)/);
  assert.match(js,/editName\.onclick = \(\) =>/);
  assert.match(js,/nickForm\.onsubmit/);
  assert.match(js,/api\("account_nickname", \{nickname:nickname\.value\.trim\(\)\}\)/);
});
test('Android has one permissions tab, no duplicate sync tab, and bottom sync navigation',()=>{
  const html=read('android-app/src/index.html'),js=read('android-app/src/main.js');
  assert.match(html,/data-settings="permissions">Разрешения/);
  const section=html.slice(html.indexOf('data-settings-panel="permissions"'),html.indexOf('data-settings-panel="visual"'));
  for(const id of ['settingNotifications','settingPermission']) assert.match(section,new RegExp(`id="${id}"`));
  const about=html.slice(html.indexOf('data-settings-panel="about"'),html.indexOf('id="v-profile"'));
  for(const id of ['settingBackground','settingBattery']) {
    assert.doesNotMatch(section,new RegExp(`id="${id}"`));
    assert.match(about,new RegExp(`id="${id}"`));
  }
  assert.doesNotMatch(html,/data-settings(?:-panel)?="(?:sync|notifications|background)"/);
  assert.match(html,/data-v="sync"/);
  assert.match(js,/select\("permissions"\)/);
  assert.doesNotMatch(js,/settingMusicSync/);
});
test('Android battery button exposes errors and tries supported system settings screens',()=>{
  const js=read('android-app/src/main.js'),java=read('android-app/native/ZmPlayerPlugin.java');
  assert.match(js,/\$\("settingBattery"\)\.onclick = openBatterySettings/);
  assert.match(js,/\$\("battBtn"\)\.onclick = openBatterySettings/);
  const method=java.slice(java.indexOf('public void batteryExempt'),java.indexOf('private static final String[] ICONS'));
  for(const action of ['ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS','ACTION_APPLICATION_DETAILS_SETTINGS','ACTION_SETTINGS']) assert.match(method,new RegExp(action));
  assert.match(method,/activity\.runOnUiThread/);
  assert.match(method,/call\.reject\("No Android settings activity available"\)/);
  assert.match(js,/catch \(e\) \{ toast\(trPhone\("Не удалось открыть настройки батареи Android\."\)\)/);
});
test('Android opens the package-specific settings before generic battery management',()=>{
 const java=read('android-app/native/ZmPlayerPlugin.java');
 assert.match(java,/Intent\[\] choices = \{\s*app,\s*new Intent\(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS\)/);
 assert.match(java,/String\[\] screens = \{"app", "battery", "system"\}/);
});
