from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import base64,io
from PIL import Image
r=Path(__file__).resolve().parents[1]
buf=io.BytesIO();Image.new('RGB',(480,480),'#e36145').save(buf,format='PNG');cover='data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
js=(r/'src/wave-home.js').read_text();js=js[js.index('const studioIconPaths'):js.index('// Rebase by whole')];js=js[:js.index('function studioArtistCover')]+ 'function studioArtistCover(){return '+repr(cover)+';}\n'+js[js.index('window.ZmStudioHeading='):]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,1200,800),(True,390,844),(True,320,568)]:
  for theme in ['dark','light']:
   platform='android' if mob else 'desktop';vid='v-player' if mob else 'view-player';soup=BeautifulSoup((r/('android-app/src/index.html' if mob else 'src/index.html')).read_text(),'html.parser');view=soup.find(id=vid);view['class']=['view','active'];css='\n'.join((r/x).read_text() for x in [('android-app/src/app.css' if mob else 'src/styles.css'),'src/polish.css','src/visual.css'])
   page=b.new_page(viewport={'width':w,'height':h});page.set_content(f'<html data-zm-platform="{platform}" data-skin="wave" data-theme="{theme}"><head><style>{css} .view.active{{display:flex!important;min-height:0}} body{{margin:0}} #app{{height:100vh;display:flex}} [hidden]{{display:none!important}}</style></head><body><main id="app">{view}</main><script>{js}</script></body></html>');page.evaluate("ZmStudioHeading('Исполнитель с очень длинным названием для проверки', 'artist')");page.wait_for_function("document.querySelector('#studioMixHeading img')?.complete");data=page.evaluate("""()=>{let h=document.querySelector('#studioMixHeading'),a=h.querySelector('.studio-artist-cover-link'),i=a.querySelector('img'),p=h.querySelector('.studio-mix-pill'),r=x=>{let b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}};return {a:r(a),i:r(i),p:r(p),h:r(h),radius:getComputedStyle(a).borderRadius,position:getComputedStyle(a).position,fit:getComputedStyle(i).objectFit}}""");assert all(abs(data[k][d]-28)<1 for k in ('a','i') for d in ('w','h')),data;assert all(abs(data['a'][d]-data['i'][d])<1 for d in ('x','y')),data;assert data['p']['w']<=data['h']['w']+1 and data['radius']=='50%' and data['position']=='relative' and data['fit']=='cover',data;page.evaluate("window.cleared=false;addEventListener('zm-studio-clear',e=>{cleared=e.detail.type==='artist';ZmStudioHeading(null)})");page.locator('.studio-mix-clear').evaluate('e=>e.click()');assert page.evaluate('cleared') and page.locator('#studioMixHeading').is_hidden();print('wave avatar',platform,w,h,theme,'PASS',flush=True);page.close()
 b.close()
