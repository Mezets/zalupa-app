from pathlib import Path
from playwright.sync_api import sync_playwright
r=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for mob,w,h in [(False,1200,800),(True,390,844),(True,320,568)]:
  for theme in ['dark','light']:
   page=b.new_page(viewport={'width':w,'height':h});page.set_default_timeout(4000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   css='\n'.join((r/x).read_text() for x in [('android-app/src/app.css' if mob else 'src/styles.css'),'src/polish.css','src/visual.css'])
   page.set_content(f'<html data-theme="{theme}" data-skin="wave" data-zm-platform="{"android" if mob else "desktop"}"><head><link id="zmFavicon" rel="icon" href="brand-icons/favicon-default.png"><style>{css}</style></head><body><div id="lyricsMount"></div><div id="appIcons"></div></body></html>')
   page.evaluate("Object.defineProperty(window,'localStorage',{value:{data:new Map([['zm_app_icon','snow']]),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,v)},removeItem(k){this.data.delete(k)}}})")
   page.add_script_tag(path=str(r/'src/app-icons.js'));assert page.locator('#zmFavicon').get_attribute('href')=='brand-icons/favicon-snow.png';page.get_by_role('button',name='Лето',exact=True).click();assert page.locator('#zmFavicon').get_attribute('href')=='brand-icons/favicon-summer.png'
   page.add_script_tag(path=str(r/'src/lyrics.js'))
   page.evaluate('''() => {window.fake={time:1,duration:20,playing:true};window.artistOpened='';ZmLyrics.track('a',{title:'Example title',artist:'Artist'});ZmLyrics.saveImported('a','[00:00.00]<00:00.00>Alpha <00:02.00>Beta<00:03.00>\\n[00:04.00]A rather long synthetic line that must never wrap across several lines\\n[00:08.00]Last line');ZmLyrics.bind({artist:name=>artistOpened=name,read:()=>fake,toggle:()=>fake.playing=!fake.playing,seek:t=>fake.time=t});ZmLyrics.open();}''')
   page.wait_for_function("document.querySelector('.zm-lyric-line.current .zm-lyric-fragment').style.getPropertyValue('--sung')==='50%'");page.evaluate('fake.time=6');page.wait_for_function("document.querySelector('.zm-lyric-line.current .zm-lyric-fragment').style.getPropertyValue('--sung')==='50%'")
   row=page.locator('.zm-lyric-line.current');assert row.evaluate("e=>getComputedStyle(e).whiteSpace==='nowrap'");assert row.locator('.zm-lyric-content').evaluate("e=>getComputedStyle(e).whiteSpace==='pre'");assert row.locator('.zm-lyric-fragment').evaluate("e=>Number(e.style.getPropertyValue('--glow'))>0");page.evaluate('fake.time=14');page.wait_for_function("document.querySelector('.zm-lyric-line.current .zm-lyric-fragment').style.getPropertyValue('--sung')==='50%'")
   page.locator('.zm-lyrics-cover').click();assert page.evaluate("artistOpened==='Artist'&&!document.querySelector('#zmLyricsScreen').open");assert not errors,errors;print('lyrics progress, artist link, seasonal favicon',w,h,theme,'PASS',flush=True);page.close()
 b.close()
