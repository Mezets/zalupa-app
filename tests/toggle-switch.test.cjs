const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('Desktop settings switches preserve all original input IDs and default states',()=>{
  const html=read('src/index.html');
  for(const id of ['desktopTray','discordPresence','discordCovers','discordKeep']){
    assert.match(html,new RegExp(`<input type="checkbox" role="switch" id="${id}"`));
  }
  const app=read('src/app.js');
  for(const id of ['shareTheme','shareFont','shareMods']) assert.match(app,new RegExp(`id="${id}"`));
  assert.match(app,/id="shareTheme" checked/);
  assert.match(app,/id="shareFont" checked/);
  assert.match(app,/\$\("desktopTray"\)\.checked/);
});

test('Android switches use a full-row accessible label and native checkboxes',()=>{
  const html=read('android-app/src/index.html');
  for(const id of ['receiveTheme','receiveFont','receiveMods','tAuto','tWifi','tClean','settingNotifications','settingBackground','settingMotion','settingBlur'])
    assert.match(html,new RegExp(`<input type="checkbox" role="switch" id="${id}"`));
  assert.match(html,/id="receiveTheme" checked/);
  assert.match(html,/id="receiveFont" checked/);
  assert.match(html,/<label class="zm-toggle-row"><span class="zm-toggle-text">Продолжать воспроизведение в фоне/);
  assert.match(read('src/polish.css'),/user-select:none/);
  assert.match(read('src/polish.css'),/#v-settings \.zm-toggle-control > input\[type="checkbox"\]/);
});

test('Social stats, privacy and mods use toggles but legal consent and bulk selection remain checkboxes',()=>{
  const js=read('src/social.js');
  assert.match(js,/switchRow\(check, "Разрешить передачу сводки администраторам"\)/);
  assert.match(js,/form\.append\(switchRow\(check,label\)\)/);
  assert.match(js,/accept\.required = true/);
  assert.match(js,/confirmCheck\.type = "checkbox"/);
  assert.match(read('src/mods.js'),/class="mod-sw zm-toggle-control"/);
  assert.match(read('src/app.js'),/className="bulk-check"/);
  assert.match(read('src/personalize.js'),/class="pal-tint zm-toggle-row"/);
});


test('Vocal AI settings use the shared glass switch and preserve checked state',()=>{
  const js=read('src/vocal-ai.js');
  assert.match(js, /<span class="zm-toggle-control"><input type="checkbox" role="switch" id="zmAiEnabled"><span class="zm-toggle-track" aria-hidden="true"><\/span><\/span>/);
  assert.match(js,/en\.checked=prefs\.enabled/);
  assert.match(js,/prefs\.enabled=en\.checked;save\(\)/);
  assert.match(read('src/index.html'),/src="vocal-ai\.js"/);
  assert.match(read('android-app/src/index.html'),/src="vocal-ai\.js"/);
});
