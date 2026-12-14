from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
r=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,1200,800),(True,390,844),(True,320,568)]:
  soup=BeautifulSoup((r/('android-app/src/index.html' if mob else 'src/index.html')).read_text(),'html.parser')
  sec=soup.find(id='v-online' if mob else 'view-online');local=soup.find(id='v-library' if mob else 'view-search');local['class']=['view','active']
  page=b.new_page(viewport={'width':w,'height':h});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('https://i.ytimg.com/**',lambda route:route.fulfill(status=204,body=''))
  bridge="window.ZmYoutubeNative=Object.fromEntries(['connect','restore','data','disconnect'].map(a=>[a,args=>mock(a,args)]));" if mob else "window.__TAURI__={core:{invoke:(name,args)=>mock(name.replace('yt_account_',''),args)}};"
  setup="""window.calls=[];let signed=false;const mock=async(a,x)=>{if(a==='data'&&x?.kind==='details')return {items:x.query.split(',').map(id=>({id,status:{embeddable:true},contentDetails:{duration:'PT2M'}}))};calls.push([a,x]);if(a==='restore')return {connected:false};if(a==='connect'){signed=true;return {connected:true};}if(a==='disconnect'){signed=false;return {};}if(x.kind==='search')return {items:[{id:{videoId:'abcdefghijk'},snippet:{title:'Demo track',channelTitle:'Demo artist'}}]};return {items:[]};};"""
  if mob:
   main=(r/'android-app/src/main.js').read_text();handler=next(l for l in main.splitlines() if 'querySelectorAll("[data-search-source]")' in l)
   stub="""const $=id=>document.getElementById(id);let curView='library',onlyLocal=true;function clearTrackTag(){}function show(v){if(v!=='online')ZmOnline.leave();curView=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id==='v-'+v));if(v==='online')ZmOnline.enter();}"""
   top=''
  else:
   main=(r/'src/app.js').read_text();handler=main[main.index('function renderSearchResults()'):main.index('// ---------- Эквалайзер ----------')]+ '\ninitSearch();'
   stub="""const $=id=>document.getElementById(id);let currentView='search',cancelSearchRender=()=>{};function showView(v){if(v!=='online')ZmOnline.leave();currentView=v;document.querySelectorAll('.view').forEach(x=>x.classList.toggle('active',x.id==='view-'+v));if(v==='online')ZmOnline.enter();}const state={tracks:[{id:'one',title:'Demo track',artist:'Demo artist',tags:['Рок'],path:'local'},{id:'missing',title:'Demo missing',path:''}]};function fillList(box,tracks){box.textContent=tracks.map(t=>t.title).join(',');}function updateMini(){}window.ZmListPerf={debounce(fn){const run=()=>fn();run.cancel=()=>{};return run;}};"""
   top=str(soup.find(class_='topbar'))+'<div id="npTags"></div>'
  css=(r/'src/online.css').read_text()+'.view:not(.active){display:none!important}.view.active{display:flex;flex-direction:column;min-height:75vh;}[hidden]{display:none!important;}'
  page.set_content(f'<html data-zm-platform="{"android" if mob else "desktop"}"><head><style>{css}</style></head><body>{top}{local}{sec}<script>{setup}{bridge}</script><script>{(r/"src/music-catalogue.js").read_text()}</script><script>{(r/"src/online.js").read_text()}</script><script>{(r/"src/search.js").read_text()}{stub}{handler}</script></body></html>')
  query='#q' if mob else '#searchInput';page.fill(query,'Demo');page.locator('.view.active [data-search-source="youtube"]').click();page.wait_for_function("!document.querySelector('#onlineConnect').disabled");assert not page.locator('#onlineAuthed').is_visible();assert page.evaluate("!calls.some(x=>x[1]?.kind==='search')");page.click('#onlineConnect');page.locator('#onlineResults .zm-youtube-mark').wait_for();assert page.evaluate("calls.filter(x=>x[1]?.kind==='search').length===1 && calls.find(x=>x[1]?.kind==='search')[1].query==='Demo'");page.locator('.view.active [data-search-source="local"]').click();assert page.locator(query).input_value()=='Demo';assert not page.locator('#onlineResults').is_visible();assert not errors,errors;print('Unified search, queued login and source badge',mob,w,h,'PASS');page.close()
 b.close()
