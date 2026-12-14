const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const base='https://zalupamusic-admin.zalupamusic.workers.dev';
test('Cloudflare endpoints replace Railway for social requests, terms and Discord covers',()=>{
 for(const p of ['src-tauri/src/social.rs','android-app/src/main.js']){assert.ok(read(p).includes(base+'/api'));assert.doesNotMatch(read(p),/railway\.app/);}
 assert.ok(read('src/social.js').includes(base+'/terms?lang='));assert.ok(read('src/social.js').includes(base+'/discord-cover/'));
 assert.ok(read('android-app/native/ZmPlayerPlugin.java').includes('"zalupamusic-admin.zalupamusic.workers.dev".equals(uri.getHost())'));
 for(const p of ['src/social.js','android-app/native/ZmPlayerPlugin.java','src/index.html','src/i18n.js'])assert.doesNotMatch(read(p),/railway/i);
});
test('Together uses the fixed deployed endpoint and does not request global secrets',()=>{
 const src=read('src/together.js');assert.match(src,/const endpoint='https:\/\/zalupamusic-together\.zalupamusic\.workers\.dev'/);
 assert.doesNotMatch(src,/zm_together_endpoint|secret\.value|Адрес Cloudflare Worker|Ключ создания комнаты/);
 assert.match(src,/ZmTogetherAccount\.create\(\)/);assert.match(read('src/social.js'),/api\("together_create"\)/);
});
test('Bundled Together server retains both existing Durable Object migrations',()=>{
 const config=JSON.parse(read('together-server/wrangler.jsonc'));
 assert.equal(config.name,'zalupamusic-together');assert.deepEqual(config.durable_objects.bindings.map(x=>x.name),['ROOMS','REGISTRY']);
 assert.deepEqual(config.migrations.map(x=>x.tag),['v1','v2']);assert.match(read('together-server/worker.mjs'),/TOGETHER_ADMIN_KEY/);
});
