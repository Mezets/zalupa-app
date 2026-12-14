"""Mock bridge + one visible video frame, six desktop/mobile/theme configurations.
Real service traffic and native packages are intentionally not exercised here.
"""
from pathlib import Path
import base64, io, os
from PIL import Image
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
r=Path(__file__).resolve().parents[1]
buf=io.BytesIO();Image.new('RGB',(64,64),(91,40,170)).save(buf,format='JPEG');jpg=buf.getvalue()
setup="""
let current='online',localPlayed=null,pauses=0;
const id='abcdefghijk', id2='12345678901', channelId='UC'+'a'.repeat(22);
const album={wrapperType:'collection',collectionType:'Album',collectionExplicitness:'notExplicit',collectionId:12,collectionName:'Record',artistName:'Band',artistId:11,primaryGenreName:'Jazz'};
const song=(trackId,title,num)=>({wrapperType:'track',kind:'song',trackExplicitness:'notExplicit',collectionExplicitness:'notExplicit',trackId,trackName:title,artistId:11,artistName:'Band',collectionId:12,collectionName:'Record',trackTimeMillis:180000,trackNumber:num});
const mock=async(a,x)=>{
 if(a==='restore')return {connected:false};if(a==='connect')return {connected:true};if(a==='disconnect')return {};
 if(x.kind==='search')return {items:[{id:{videoId:id},snippet:{title:'Song',channelTitle:'Band - Topic'}},{id:{videoId:id2},snippet:{title:'Second',channelTitle:'Band - Topic'}}]};
 if(x.kind==='details')return {items:x.query.split(',').map(id=>({id,status:{embeddable:true},snippet:{categoryId:'10',channelId},contentDetails:{duration:'PT3M'}}))};
 if(x.kind==='channel')return {items:[{id:channelId,snippet:{title:'Band - Topic',thumbnails:{default:{url:'https://yt3.ggpht.com/test-avatar'}}}}]};
 if(x.kind==='discovery'&&x.playlist==='musicArtist')return {results:[{wrapperType:'artist',artistType:'Artist',artistId:11,artistName:'Band'}]};
 if(x.kind==='discovery')return {results:[song(20,'Song',1),song(21,'Second',2)]};
 if(x.kind==='discoveryLookup')return {results:[album,song(20,'Song',1),song(21,'Second',2)]};
 if(x.kind==='likes')return {items:[{id,snippet:{title:'Song',channelTitle:'Band - Topic'}}]};
 return {items:[]};
};
"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,1200,800),(True,390,844),(True,320,568)]:
  for theme in ['dark','light']:
   if os.getenv('ZM_TEST_WIDTH') and w!=int(os.environ['ZM_TEST_WIDTH']): continue
   if os.getenv('ZM_TEST_THEME') and theme!=os.environ['ZM_TEST_THEME']: continue
   platform='android' if mob else 'desktop';prefix='v-' if mob else 'view-'
   soup=BeautifulSoup((r/('android-app/src/index.html' if mob else 'src/index.html')).read_text(),'html.parser');online=soup.find(id=prefix+'online');online['class']=['view','active'];player=soup.find(id=prefix+'player');player['class']=['view'];mini=soup.find(id='mini' if mob else 'miniPlayer');
   page=b.new_page(viewport={'width':w,'height':h});page.set_default_timeout(6500);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('https://i.ytimg.com/**',lambda route:route.fulfill(status=200,content_type='image/jpeg',body=jpg));page.route('https://yt3.ggpht.com/**',lambda route:route.fulfill(status=200,content_type='image/jpeg',body=jpg));page.route('https://www.youtube.com/embed/**',lambda route:route.fulfill(status=200,content_type='text/html',body='''<html>Fixture<script>addEventListener('message',e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.event==='listening')parent.postMessage(JSON.stringify({event:'infoDelivery',info:{duration:180,currentTime:20,volume:80,playerState:2}}),'*');});</script></html>'''))
   bridge="window.ZmYoutubeNative=Object.fromEntries(['connect','restore','data','disconnect'].map(a=>[a,args=>mock(a,args)]));" if mob else "window.__TAURI__={core:{invoke:(name,args)=>mock(name.replace('yt_account_',''),args)}};"
   nav=f"function nav(next){{ZmOnline.onView(next,current);current=next;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id==='{prefix}'+next));}}ZmOnline.configure(()=>pauses++,nav,()=>{{}},()=>null,{{tracks:()=>[{{id:'local1',title:'Local song',artist:'Local band',duration:180}}],existing:()=>['local1'],play:id=>{{localPlayed=id;return true;}},cover:()=>null}});"
   css='\n'.join((r/x).read_text() for x in [('android-app/src/app.css' if mob else 'src/styles.css'),'src/polish.css','src/online.css','src/visual.css'])
   scripts=''.join(f'<script>{(r/"src"/x).read_text()}</script>' for x in ['music-catalogue.js','audio-providers.js','online.js','audio-lab.js'])
   html=f'<html data-zm-platform="{platform}" data-theme="{theme}" data-skin="wave"><head><style>{css} .view{{display:none;}} .view.active{{display:flex;flex-direction:column;max-height:calc(100vh - 60px);overflow:auto;animation:none!important;}} body{{margin:0}} #app{{height:100vh;display:flex;flex-direction:column;}} .view.active{{flex:1;min-height:0;}} .hidden{{display:none!important}} *{{box-sizing:border-box}} [hidden]{{display:none!important}}</style></head><body><div class="studio-light"><i></i><i></i><i></i></div><main id="app">{online}{player}<section id="{prefix}library" class="view">Fixture library</section>{mini}</main><div id="labhost"></div><script>{setup}{bridge}</script>{scripts}<script>{nav}</script></body></html>'
   page.set_content(html);page.wait_for_function("!document.querySelector('#onlineConnect').disabled");page.click('#onlineConnect');page.wait_for_function("!document.querySelector('#onlineAuthed').hidden");page.evaluate("ZmOnline.submitQuery('Band')");page.wait_for_function("document.querySelector('.online-search-avatar img')?.alt==='Изображение канала YouTube'");
   page.locator('#onlineResults article').first.get_by_role('button',name='▶ Играть').click();page.wait_for_function("!!document.querySelector('#onlineVideo iframe')");page.evaluate("window.firstFrame=document.querySelector('#onlineVideo iframe');nav('library')");page.wait_for_function("document.querySelector('#miniCover').getAttribute('role')==='button'");page.locator('#miniCover').click();page.wait_for_function("document.querySelector('.online-discovery-heading')?.textContent.includes('Record')&&document.querySelector('.online-discovery-list')?.textContent.includes('Second')");assert page.evaluate("firstFrame===document.querySelector('#onlineVideo iframe')");assert page.locator('.online-discovery-row').count()==2
   page.get_by_role('button',name='Играть релиз').click();page.wait_for_function("document.querySelector('#onlineQueueCount')?.textContent==='2'&&document.querySelector('#onlineVideo iframe')!==firstFrame");assert page.evaluate("current==='player'");page.evaluate("nav('online')");page.locator('#onlineOpenLikes').click();page.wait_for_function("document.querySelector('#onlineAccountResults .online-library-video')?.textContent.includes('Song')");assert page.locator('.online-local-like').count()==0;assert page.locator('#onlineAccountResults .online-library-video:not(.online-local-like)').count()==1;assert not page.evaluate("localPlayed!==null")
   page.evaluate("window.testLab=ZmAudioLab.mount(document.querySelector('#labhost'),{getAnalyser:()=>null,isPlaying:()=>false,isOpen:()=>true,onEQ:()=>{}})");assert page.locator('#labhost .audio-lab-eq').is_disabled();page.evaluate("ZmOnline.endSession()");assert page.locator('#labhost .audio-lab-eq').is_enabled();assert page.locator('#onlineVideo iframe').count()==0;assert not errors,errors
   print('PASS',platform,w,h,theme,'channel artwork, click release, ordered album, independent likes, DSP source gating',flush=True);page.close()
 b.close()
