from pathlib import Path
import os, base64, io, json
from PIL import Image
def jpg(color):
 buf=io.BytesIO();Image.new("RGB",(80,80),color).save(buf,format="JPEG");return "data:image/jpeg;base64,"+base64.b64encode(buf.getvalue()).decode()
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
r=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,1200,800),(True,390,844),(True,320,568)]:
  if os.getenv("ZM_TEST_WIDTH") and w!=int(os.environ["ZM_TEST_WIDTH"]): continue
  for theme in ['dark','light']:
   platform='android' if mob else 'desktop'; prefix='v-' if mob else 'view-'
   soup=BeautifulSoup((r/('android-app/src/index.html' if mob else 'src/index.html')).read_text(),'html.parser');sec=soup.find(id=prefix+'online');sec['class']=['view','active'];player=soup.find(id=prefix+'player');player['class']=['view'];reel=player.find(id='mixReel');reel.append(BeautifulSoup(''.join(f'<button>Подборка {i}</button>' for i in range(10)),'html.parser'))
   page=b.new_page(viewport={'width':w,'height':h});errors=[];page.set_default_timeout(5000);page.on('pageerror',lambda e:errors.append(str(e)));page.route('https://i.ytimg.com/**',lambda route:route.fulfill(status=200,content_type='image/jpeg',body=base64.b64decode(jpg((210,20,25)).split(',')[1])));page.route('https://www.youtube.com/embed/**',lambda route:route.fulfill(status=200,content_type='text/html',body="""<html>Mock video<script>window.commands=[];addEventListener('message',e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.event==='listening')parent.postMessage(JSON.stringify({event:'infoDelivery',info:{duration:120,currentTime:30,volume:80,playerState:2}}),'*');if(m.event==='command')commands.push(m);});</script></html>"""))
   bridge="window.ZmYoutubeNative=Object.fromEntries(['connect','restore','data','disconnect'].map(a=>[a,args=>mock(a,args)]));" if mob else "window.__TAURI__={core:{invoke:(name,args)=>mock(name.replace('yt_account_',''),args)}};"
   setup="const artworkFixtures="+json.dumps({"abcdefghijk":jpg((210,20,25)),"12345678901":jpg((20,40,210))})+";"+"""let pauses=0, layouts=0, current='online';window.imported=[];window.waveRequests=[];window.holdWave=false;window.releaseWave=null;window.ZmStudioDialog=(title,fn)=>{const body=document.createElement('div'),dialog=document.createElement('div');dialog.id='testImportDialog';dialog.append(body);document.body.append(dialog);fn({d:{close:()=>dialog.remove()},body,button:(label,action)=>{const b=document.createElement('button');b.textContent=label;b.onclick=action;dialog.append(b);}});};const mock=async(a,x)=>{if(a==='data'&&x?.kind==='details')return {items:x.query.split(',').map(id=>({id,status:{embeddable:true},snippet:{categoryId:'10',tags:['Jazz','Instrumental']},contentDetails:{duration:'PT2M'}}))};if(a==='restore')return {connected:false};if(a==='connect')return {connected:true};if(a==='disconnect')return {};if(x.kind==='artwork')return {artwork:artworkFixtures[x.query]};if(x.kind==='playlists')return {items:[{id:'PLdemo',snippet:{title:'Demo playlist'},contentDetails:{itemCount:1}}]};if(x.kind==='likes')return {items:[{id:'12345678901',snippet:{title:'Liked demo',channelTitle:'Channel B - Topic'}}]};if(x.kind==='items')return {items:[{contentDetails:{videoId:'abcdefghijk'},snippet:{title:'Playlist demo',channelTitle:'Channel A'}}]};if(x.kind==='search'){waveRequests.push([x.query,x.page]);if(x.page==='p1'){if(holdWave)await new Promise(resolve=>window.releaseWave=resolve);return {nextPageToken:'p2',items:[{id:{videoId:'abcdefghijk'},snippet:{title:'First demo',channelTitle:'Channel A'}},{id:{videoId:'zzzzzzzzzzz'},snippet:{title:'Third demo',channelTitle:'Channel C'}}]};}if(x.page==='p2')return {nextPageToken:'p1',items:[{id:{videoId:'zzzzzzzzzzz'},snippet:{title:'Third demo',channelTitle:'Channel C'}}]};return {nextPageToken:'p1',items:[{id:{videoId:'abcdefghijk'},snippet:{title:'First demo',channelTitle:'Channel A'}},{id:{videoId:'12345678901'},snippet:{title:'Second demo',channelTitle:'Channel B - Topic'}}]};}return {items:[]};};"""
   nav=f"""function nav(next){{ZmOnline.onView(next,current);current=next;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id==='{prefix}'+next));}}ZmOnline.configure(()=>pauses++,nav,()=>layouts++,null,{{tracks:()=>[{{id:"local1",artist:"Channel B",title:"Liked demo"}}],existing:()=>imported,add:ids=>{{imported.push(...ids);return true;}}}});"""
   css='\n'.join((r/x).read_text() for x in [('android-app/src/app.css' if mob else 'src/styles.css'),'src/polish.css','src/online.css','src/visual.css'])
   menujs=(r/'src/wave-home.js').read_text();menujs=menujs[menujs.index('document.addEventListener("DOMContentLoaded", () => {'):menujs.index('const studioIconPaths')]
   playid='bPlay' if mob else 'btnPlay';likeid='bLike' if mob else 'btnLike';shuffleid='bShuffle' if mob else 'btnShuffle';nextid='bNext' if mob else 'btnNext';previd='bPrev' if mob else 'btnPrev'
   init=f"window.ZmStudioMenuState=()=>ZmOnline.menuState?.()||{{repeat:0,speed:1}};window.ZmStudioActions=a=>ZmOnline.menuAction?.(a);window.oldPlay=document.getElementById('{playid}');window.oldSeek=document.getElementById('seek');window.oldMenu=document.getElementById('trackActions');window.localClicks=0;oldPlay.onclick=()=>localClicks++;window.oldTitle=document.getElementById('npTitle').textContent;"
   html=f'<html data-zm-platform="{platform}" data-skin="wave" data-theme="{theme}"><head><style>{css} .view{{display:none;}} .view.active{{display:flex;flex-direction:column;max-height:calc(100vh - 60px);overflow:auto;animation:none!important;}} body{{margin:0}} #app{{height:100vh;display:flex;flex-direction:column;}} .view.active{{flex:1;min-height:0;}} .hidden{{display:none!important}} *{{box-sizing:border-box}} [hidden]{{display:none!important}}</style></head><body><div class="studio-light"><i></i><i></i><i></i></div><main id="app">{sec}{player}<section id="{prefix}settings" class="view"></section><section id="{prefix}library" class="view"><p>Library fixture</p></section>{soup.find(id="mini" if mob else "miniPlayer")}</main>{soup.find(id="trackActions")}<script>{setup}{bridge}</script><script>{(r/"src/studio-palette.js").read_text()}</script><script>ZmCoverTint.update(artworkFixtures["12345678901"],"local");</script><script>{(r/"src/music-catalogue.js").read_text()}</script><script>{(r/"src/online.js").read_text()}</script><script>{nav}{init}{menujs}</script></body></html>'
   # The sandbox denies navigation to test origins; inject a storage adapter.
   def load(seed=None):
    storage='<script>window.testStorage='+json.dumps(seed or {})+';Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:k=>Object.hasOwn(testStorage,k)?testStorage[k]:null,setItem:(k,v)=>testStorage[k]=String(v),removeItem:k=>delete testStorage[k]}});</script>'
    page.set_content(html.replace('<head>','<head>'+storage,1));page.wait_for_function("!document.querySelector('#onlineConnect').disabled");page.click('#onlineConnect');page.fill('#onlineQuery','demo');page.click('#onlineSearchButton');page.wait_for_function("document.querySelectorAll('#onlineResults article').length===2")
   load()
   assert page.locator('.online-toolbar').count()==1
   assert page.locator('.online-nav-row .online-library-links').count()==1
   assert page.locator('.online-filter-menu').evaluate('e=>!e.open')
   assert page.locator('#onlineResults article .online-duration').all_inner_texts()==['2:00','2:00']
   assert page.locator('#onlineResults article .online-icon-button svg').count()==4
   assert page.locator('#onlineResults article').first.get_by_role('button',name='▶ Играть').count()==1
   assert page.locator('#onlineResults article').first.get_by_role('button',name='+ В очередь').count()==1
   # Actual geometry, including the 320px Android width: row content cannot spill or cover actions.
   def geometry(selector):
    assert page.locator(selector).evaluate("""e=>{const r=e.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+2&&r.left>=-1&&r.right<=innerWidth+1;}"""),selector
   for selector in ['.online-shell','.online-toolbar','#onlineResults','#onlineResults article:first-of-type']:
    geometry(selector)
   assert page.locator('#onlineResults article').first.evaluate("""e=>{const info=e.querySelector('.online-info').getBoundingClientRect(),time=e.querySelector('.online-duration').getBoundingClientRect(),actions=e.querySelector('.online-actions').getBoundingClientRect();return info.right<=time.left+1&&time.right<=actions.left+1;}""")
   page.locator('.online-filter-menu summary').click();page.get_by_role('button',name='Релизы (Topic)',exact=True).click();page.get_by_role('button',name='Все',exact=True).click();page.locator('.online-filter-menu summary').click()
   page.locator('#onlineOpenLikes').click();page.wait_for_function("document.querySelectorAll('#onlineAccountResults .online-library-video').length===1")
   assert page.locator('#onlineAccountResults .online-icon-button svg').count()==2
   assert page.locator('#onlineAccount').is_visible() and not page.locator('#onlineResultSection').is_visible()
   assert not page.locator('#onlineResults .zm-youtube-mark').count()
   geometry('#onlineAccountResults');geometry('#onlineAccountResults .online-library-video')
   page.fill('#onlineQuery','demo');page.click('#onlineSearchButton');page.wait_for_function("!document.querySelector('#onlineResultSection').hidden");assert not page.locator('#onlineAccount').is_visible()
   assert not errors,errors
   print('online library: toolbar, filter, icon actions, duration and bounded rows',platform,w,h,theme,'PASS',flush=True);page.close()
 b.close()
