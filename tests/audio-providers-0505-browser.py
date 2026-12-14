"""Desktop browser integration: real generated PCM through the existing Web Audio engine.
Generated WAV injected at resolver boundary; no HTTPS server or native binaries tested.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import io, wave, struct, math, base64, json
from bs4 import BeautifulSoup
from urllib.parse import urlparse, unquote
root=Path(__file__).resolve().parents[1]/'src'
buf=io.BytesIO()
with wave.open(buf,'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000)
    f.writeframes(b''.join(struct.pack('<h', int(5000*math.sin(2*math.pi*440*i/16000))) for i in range(16000*12)))
audio=buf.getvalue()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    page=b.new_page(viewport={'width':1200,'height':800}); page.set_default_timeout(12000)
    errors=[]; page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('**/*',lambda route:route.abort())
    soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
    for script in soup.find_all('script',src=True):
        path=root/script['src']
        if path.is_file():
            del script['src'];script.string=path.read_text().replace('</script','<\\/script')
        else:script.decompose()
    for link in soup.find_all('link',href=True):
        path=root/link['href']
        if path.is_file() and path.suffix=='.css':
            style=soup.new_tag('style');style.string=path.read_text();link.replace_with(style)
    store=json.dumps({'zalupamusic':json.dumps({'profile':{'name':'Test'},'settings':{},'tracks':[],'playlists':[],'theme':'dark'})})
    setup=soup.new_tag('script');setup.string="for(const name of ['localStorage','sessionStorage']){const values=name==='localStorage'?"+store+":{};Object.defineProperty(window,name,{configurable:true,value:{getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v),removeItem:k=>delete values[k]}});}"
    soup.head.insert(0,setup)
    page.set_content(str(soup),wait_until='domcontentloaded')
    page.wait_for_function("typeof showView==='function' && typeof engine!=='undefined' && document.querySelector('#btnPlay').onclick!==null")
    # Inject a blob only at the network boundary: browser policy forbids HTTPS fixture navigation.
    page.evaluate("data=>{window.toneBlob=URL.createObjectURL(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'audio/wav'}));const old=ZmAudioProviders.resolve;ZmAudioProviders.resolve=(t,local)=>t.provider==='stream'?toneBlob:old(t,local);}",base64.b64encode(audio).decode())
    # The manual input panel was removed; exercise the retained provider contract directly.
    page.evaluate("ZmAudioProviders.playStream(ZmAudioProviders.makeStream('https://audio.test/tone.wav','Test tone'))")
    page.wait_for_function("engine.decks[engine.active]?.el.currentTime>0.15 && !engine.decks[engine.active]?.el.paused")
    assert page.locator('#npTitle').inner_text()=='Test tone'
    assert page.evaluate("currentView==='player'")
    assert page.evaluate("ZmAudioProviders.active==='stream' && state.tracks.length===0 && Object.keys(state.stats.plays).length===0")
    page.wait_for_function("(()=>{const a=new Uint8Array(engine.analyser.frequencyBinCount);engine.analyser.getByteFrequencyData(a);return a.some(n=>n>30)})()")
    page.evaluate("showView('library')")
    assert page.locator('#miniPlayer').is_visible();assert page.locator('#miniTitle').inner_text()=='Test tone'
    assert page.locator('#onlineVideo iframe').count()==0
    page.locator('#mPlay').click();page.wait_for_function("engine.decks[engine.active].el.paused")
    page.locator('#mPlay').click();page.wait_for_function("!engine.decks[engine.active].el.paused")
    # Switch to a local (blob) track with existing controls; only one source plays after transition.
    page.evaluate("""async()=>{const path=toneBlob;state.tracks.push({id:'local-test',path,title:'Local tone',artist:'Test',tags:[]});player.source='playlist';player.playlistId='all';startQueue(['local-test']);}""")
    page.wait_for_function("ZmAudioProviders.active==='local' && engine.decks[engine.active].trackId==='local-test' && !engine.decks[engine.active].el.paused && engine.decks.filter(d=>!d.el.paused).length===1")
    assert page.locator('#miniTitle').inner_text()=='Local tone'
    assert not errors,errors
    print('PASS desktop: direct PCM, actual FFT, native mini transport, pause/resume, switch to local, session-only library')
    b.close()
