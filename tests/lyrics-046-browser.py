from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
r=Path(__file__).resolve().parents[1]
# Synthetic words match timing structure without redistributing the uploaded lyrics.
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,1280,800),(True,390,844),(True,320,568)]:
  for theme in ['dark','light']:
   page=b.new_page(viewport={'width':w,'height':h});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   source=r/('android-app/src/index.html' if mob else 'src/index.html');soup=BeautifulSoup(source.read_text(),'html.parser');css='\n'.join((source.parent/x['href'] if (source.parent/x['href']).exists() else r/'src'/x['href']).read_text() for x in soup.select('link[rel=stylesheet]'))
   menu=soup.find(id='trackActions');online=soup.find(id='v-online' if mob else 'view-online');online['class']=['view','active']
   page.set_content(f'<html data-skin="wave" data-theme="{theme}" data-zm-platform="{"android" if mob else "desktop"}"><head><style>{css}</style></head><body><div id="lyricsMount"></div><div style="width:min(100%,500px)"><div class="mod-card"><div class="mod-info"><b>Test mod</b><p>Description</p></div><div class="mod-actions"><button class="btn">Preview</button><label class="mod-sw"><input type="checkbox"><i></i></label></div></div></div>{menu}{online}</body></html>')
   page.evaluate("Object.defineProperty(window,'localStorage',{value:{data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,v)},removeItem(k){this.data.delete(k)}}})")
   page.add_script_tag(path=str(r/'src/lyrics.js'))
   page.evaluate('''() => {window.fake={time:.6,duration:90,playing:true};ZmLyrics.track('a',{title:'Example',artist:'Artist'});ZmLyrics.saveImported('a','[00:00.42]<00:00.42>Alpha <00:00.78>Beta<00:01.20>\\n[00:17.24]<00:17.24>Gamma<00:18.72>\\n[00:30.00]Delta');ZmLyrics.bind({read:()=>fake,toggle:()=>fake.playing=!fake.playing,seek:t=>fake.time=t});ZmLyrics.open();}''')
   page.wait_for_function("document.querySelector('.zm-lyric-line.current .zm-lyric-fragment').style.getPropertyValue('--sung')==='50%'")
   page.wait_for_timeout(300);rect=page.locator('#zmLyricsScreen').bounding_box();assert rect['width']==w and rect['height']==h,rect
   page.evaluate('fake.time=2');page.wait_for_function("!document.querySelector('.zm-lyric-line.current')")
   page.evaluate('fake.time=17.5');page.wait_for_function("document.querySelector('.zm-lyric-line.current')?.dataset.line==='1'")
   page.locator('.zm-lyric-line[data-line="2"]').click();page.wait_for_function('fake.time===30');page.click('.zm-lyrics-play');assert not page.evaluate('fake.playing')
   page.click('.zm-lyrics-options');assert page.locator('.zm-lyrics-load').is_visible();page.click('.zm-lyrics-close');page.wait_for_function('!document.querySelector("#zmLyricsScreen").open')
   page.evaluate("document.querySelector('#trackActions').showPopover()")
   rect=page.locator('#trackActions').bounding_box();assert rect['height']<=min(h*.65,470)+1 and rect['width']<=280.1,rect
   if mob:
    info=page.locator('.mod-info').bounding_box();actions=page.locator('.mod-actions').bounding_box();assert actions['y']-info['y']-info['height']<=13,(info,actions)
   assert page.locator('#onlineConnect').is_visible();assert not page.locator('#onlineAuthed').is_visible();assert page.locator('#onlineKey').count()==0;assert not errors,errors
   print('lyrics / mods / compact menu / online',mob,w,h,theme,'PASS');page.close()
 b.close()
