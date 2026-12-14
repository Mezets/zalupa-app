from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup

r=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for mobile,width,height in [(False,1200,800),(True,390,844),(True,320,568)]:
        doc=BeautifulSoup((r/('android-app/src/index.html' if mobile else 'src/index.html')).read_text(),'html.parser')
        section=doc.find(id='v-online' if mobile else 'view-online')
        section['class']=['view','active']
        source_css=(r/('android-app/src/app.css' if mobile else 'src/styles.css')).read_text()
        css=source_css+'\n'+(r/'src/online.css').read_text()+'\n'+(r/'src/visual.css').read_text()+'\n.view.active{display:block;position:relative;} [hidden]{display:none!important;} body{margin:0;}'
        setup='''Object.defineProperty(window,'localStorage',{configurable:true,value:{data:new Map(),getItem(k){return this.data.get(k)??null},setItem(k,v){this.data.set(k,v)}}});window.calls=[];window.saved=false;const mock=async(a,x)=>{calls.push([a,x]);if(a==='restore')return {connected:false};if(a==='connect'){return {connected:true,remembered:x.remember,canRate:x.allowRating}};if(a==='disconnect')return {};return {items:[]};};'''
        bridge="window.ZmYoutubeNative=Object.fromEntries(['connect','restore','data','disconnect'].map(a=>[a,args=>mock(a,args)]));" if mobile else "window.__TAURI__={core:{invoke:(name,args)=>mock(name.replace('yt_account_',''),args)}};"
        for theme in ['dark','light']:
            page=browser.new_page(viewport={'width':width,'height':height});page.set_default_timeout(4000)
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            html=f'<html data-zm-platform="{"android" if mobile else "desktop"}" data-theme="{theme}" data-skin="wave"><head><style>{css}</style></head><body>{section}{doc.find(id="onlineVideo")}<script>{setup}{bridge}</script><script>{(r/"src/music-catalogue.js").read_text()}</script><script>{(r/"src/online.js").read_text()}</script></body></html>'
            page.set_content(html,wait_until='domcontentloaded')
            page.wait_for_function("window.calls.some(x=>x[0]==='restore') && !document.querySelector('#onlineConnect').disabled")
            assert page.locator('#onlineGate #onlineRemember').count()==1
            assert not page.locator('#onlineGate #onlineConfigureGoogle').is_visible()
            assert page.locator('#onlineRememberRow').is_visible()
            assert not page.locator('#onlineRemember').is_checked()
            # Native switch styling uses an invisible but accessible checkbox; click the label.
            page.locator('#onlineRememberRow').click()
            assert page.locator('#onlineRemember').is_checked()
            assert page.evaluate("localStorage.getItem('zm-online-remember')")=='1'
            page.locator('label:has(#onlineAllowRating)').click()
            assert not page.locator('#onlineAllowRating').is_checked()
            assert not page.locator('#onlineRatingNotice').is_visible()
            a=page.locator('label:has(#onlineAllowRating)').bounding_box(); b=page.locator('#onlineRememberRow').bounding_box()
            assert a and b and b['y']>=a['y']+a['height']-1 and abs(a['x']-b['x'])<1
            assert b['x']>=-1 and b['x']+b['width']<=width+1
            page.locator('#onlineConnect').click()
            page.wait_for_function("window.calls.some(x=>x[0]==='connect') && document.querySelector('#onlineGate').hidden")
            assert page.evaluate("calls.find(x=>x[0]==='connect')[1].remember") is True
            assert page.evaluate("calls.find(x=>x[0]==='connect')[1].allowRating") is False
            assert not errors,errors
            print(f'PASS {width}px {theme}',flush=True)
            page.close()
    browser.close()
