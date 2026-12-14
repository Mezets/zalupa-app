const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'../src/social.js'),'utf8');
const css=fs.readFileSync(path.join(__dirname,'../src/polish.css'),'utf8');
const androidBuilder=fs.readFileSync(path.join(__dirname,'../android-app/scripts/build-web.js'),'utf8');
const from=js.indexOf('function isServerUnavailable('), until=js.indexOf('  const status =',from);
assert.ok(from>=0 && until>from);
const classify=new Function(`${js.slice(from,until)}; return isServerUnavailable;`)();

test('only network and unavailable server errors show the connection explanation',()=>{
  for(const message of [
    'Общая лента недоступна', 'Network Error', 'Failed to fetch',
    'Request timed out', 'Реестр вернул неожиданный ответ',
    'HTTP 503', 'ECONNREFUSED', 'Ошибка сети', 'Unexpected token <'
  ]) assert.equal(classify(Error(message)),true,message);
  for(const message of [
    'Неверный пароль', 'Войдите в аккаунт', 'Сеанс завершён.',
    'Логин занят', 'Пароль должен содержать от 12 символов.',
    'Нет доступа к профилю', 'Публикация слишком длинная'
  ]) assert.equal(classify(Error(message)),false,message);
});
test('profile and check-ins share a gentle message and safe read-only retry',()=>{
  assert.match(js,/Нет связи с сервером/);
  assert.match(js,/проблемы с вашим интернет-соединением или временные неполадки на нашей стороне/);
  assert.match(js,/retry\.onclick = \(\) => run\(retry, renderFeed\)/);
  assert.match(js,/if \(session\?\.token && root\.querySelector\("\.checkin-account"\)\)/);
  assert.match(js,/status\.classList\.remove\("checkin-server-error"\)/);
  assert.match(js,/isServerUnavailable\(e\) \? "Нет связи с сервером/);
  assert.match(css,/#socialFeed \.checkin-server-error/);
  assert.match(androidBuilder,/"social\.js"/);
  assert.match(androidBuilder,/"polish\.css"/);
  const mobile=fs.readFileSync(path.join(__dirname,'../android-app/src/main.js'),'utf8');
  assert.match(mobile,/catch \{ throw Error\("Общая лента недоступна"\); \}/);
});
