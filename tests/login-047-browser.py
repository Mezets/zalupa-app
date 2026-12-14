from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
r=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,900,640),(True,390,844),(True,320,568)]:
  soup=BeautifulSoup((r/('android-app/src/index.html' if mob else 'src/index.html')).read_text(),'html.parser');sec=soup.find(id='v-online' if mob else 'view-online');sec['class']=['view','active']
  for restored in [False,True]:
   page=b.new_page(viewport={'width':w,'height':h});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('https://yt3.ggpht.com/**',lambda route:route.fulfill(status=204,body=''))
   bridge="window.ZmYoutubeNative=Object.fromEntries(['connect','restore','data','disconnect'].map(a=>[a,args=>mock(a,args)]));" if mob else "window.__TAURI__={core:{invoke:(name,args)=>mock(name.replace('yt_account_',''),args)}};"
   setup=f'''window.calls=[];window.saved={str(restored).lower()};window.requireConfig=false;const mock=async(a,x)=>{{calls.push([a,x]);if(a==='restore')return {{connected:saved,remembered:saved}};if(a==='connect'){{if(requireConfig)throw Error('Нужны данные OAuth-клиента Desktop app');saved=x.remember;return {{connected:true,remembered:saved}};}}if(a==='disconnect'){{saved=false;return {{}};}}if(x.kind==='profile')return {{items:[{{snippet:{{title:'Test channel',thumbnails:{{default:{{url:'https://yt3.ggpht.com/avatar'}}}}}}}}]}};if(x.kind==='playlists')return {{items:[{{id:'PL_test',snippet:{{title:'Test playlist'}},contentDetails:{{itemCount:1}}}}]}};return {{items:[]}};}};'''
   page.set_content(f'<html data-zm-platform="{"android" if mob else "desktop"}"><head><style>{(r/"src/online.css").read_text()}</style></head><body>{sec}{soup.find(id="onlineVideo")}<script>{setup}{bridge}</script><script>{(r/"src/music-catalogue.js").read_text()}</script><script>{(r/"src/online.js").read_text()}</script></body></html>')
   if not restored:
    page.wait_for_function("!document.querySelector('#onlineConnect').disabled");assert page.locator('#onlineDesktopConfig').count()==0;assert page.locator('#onlineKey').count()==0;assert not page.locator('#onlineRemember').is_checked()
    if not mob:
     page.evaluate('requireConfig=true');page.click('#onlineConnect');page.wait_for_function("document.querySelector('#onlineAccountStatus').textContent.includes('OAuth-клиента')");assert page.locator('#onlineDesktopConfig').count()==0;assert not page.locator('#onlineAuthed').is_visible();page.evaluate('requireConfig=false')
    assert not page.locator('#onlineAuthed').is_visible();page.check('#onlineRemember');page.click('#onlineConnect')
   page.wait_for_function("document.querySelector('#onlineName').textContent==='Test channel' && !document.querySelector('#onlineDisconnect').disabled");page.locator('#onlineOpenPlaylists').click();page.get_by_text('Test playlist',exact=True).wait_for();assert page.locator('#onlineName').inner_text()=='Test channel';assert page.locator('#onlineAvatar').get_attribute('src')=='https://yt3.ggpht.com/avatar';assert not page.locator('#onlineConnect').is_visible();assert page.locator('#onlineKey').count()==0;assert page.locator('#onlineClientSecret').count()==0;assert page.evaluate('saved')
   if restored:assert page.evaluate("!calls.some(x=>x[0]==='connect')")
   else:assert page.evaluate("calls.filter(x=>x[0]==='connect').at(-1)[1].remember")
   page.click('#onlineIdentity');page.click('#onlineDisconnect');page.wait_for_function("document.querySelector('#onlineAccountStatus').textContent.includes('отключён')");assert not page.locator('#onlineIdentity').is_visible();assert not page.locator('#onlineAccountLibrary').is_visible();assert not page.evaluate('saved');assert page.locator('#onlineAvatar').get_attribute('src') is None;assert page.locator('#onlineConnect').is_visible();assert page.locator('#onlineAccountResults').inner_text()==''
   page.evaluate('ZmOnline.enter()');assert page.evaluate("calls.filter(x=>x[0]==='restore').length===1")
   assert not page.locator('#onlineAuthed').is_visible();assert page.locator('#onlineKey').count()==0;assert not errors,errors
   print('Login UI',mob,w,h,'restore' if restored else 'connect','PASS');page.close()
 b.close()
