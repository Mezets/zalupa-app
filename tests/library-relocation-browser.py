"""Full desktop DOM / Web Audio test with a simulated Tauri file adapter.
A real generated WAV plays through the repaired path. No Windows native build.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import io, wave, struct, math, base64, json, hashlib
root=Path(__file__).resolve().parents[1]/'src'
buf=io.BytesIO()
with wave.open(buf,'wb') as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(16000)
    f.writeframes(b''.join(struct.pack('<h', int(5000*math.sin(2*math.pi*440*i/16000))) for i in range(16000*8)))
audio=buf.getvalue()
identity={'size':len(audio),'stamp':'1','sha256':hashlib.sha256(audio).hexdigest()}
old='D:/old/tone.wav'; new='D:/new/tone.wav'
track={'id':'original','path':old,'title':'Test tone','artist':'Test band','album':'Test album','tags':[],'coverChecked':True}
initial={'profile':{'name':'Test'},'settings':{'musicFolders':['D:/old']},'tracks':[track], 'playlists':[{'id':'zm-favorites','name':'Лайки','trackIds':['original']}],'theme':'dark','coverV':2,'stats':{'plays':{'original':3},'secs':{'original':12}}}
setup=f'''const originalPath={json.dumps(old)},movedPath={json.dumps(new)},identity={json.dumps(identity)};let actualPath=originalPath;
window.persisted={json.dumps(initial)};window.scans=0;
window.toneBlob=URL.createObjectURL(new Blob([Uint8Array.from(atob({json.dumps(base64.b64encode(audio).decode())}),c=>c.charCodeAt(0))],{{type:'audio/wav'}}));
for(const name of ['localStorage','sessionStorage']){{const values={{}};Object.defineProperty(window,name,{{configurable:true,value:{{getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v),removeItem:k=>delete values[k]}}}});}}
window.__TAURI__={{dialog:{{open:async()=>['D:/new']}},core:{{convertFileSrc:p=>p===actualPath?toneBlob:'https://missing.invalid/audio.wav',invoke:async(cmd,args)=>{{
 if(cmd==='load_state')return JSON.stringify(persisted);if(cmd==='save_state'){{persisted=JSON.parse(args.json);return;}}
 if(cmd==='inspect_track_files')return args.requests.map(r=>({{path:r.path,status:r.path===actualPath?'available':'missing',identity:r.path===actualPath?identity:null}}));
 if(cmd==='scan_music_folders'){{scans++;return {{files:args.knownPaths.includes(actualPath)?[]:[actualPath],unavailable:['D:/old'],skipped:0}};}}
 if(cmd==='read_metas')return args.paths.map(()=>({{title:'Test tone',artist:'Test band',album:'Test album'}}));
 if(cmd==='secure_session_read')return '';if(cmd==='yt_account_restore')return {{connected:false}};if(cmd==='checkin_profile')return {{name:'Test'}};return {{}};
}}}}}};'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    page=b.new_page(viewport={'width':1200,'height':800}); page.set_default_timeout(12000)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)));page.route('**/*',lambda route:route.abort())
    soup=BeautifulSoup((root/'index.html').read_text(),'html.parser')
    for script in soup.find_all('script',src=True):
        file=root/script['src']
        if file.is_file():
            del script['src'];script.string=file.read_text().replace('</script','<\\/script')
        else:script.decompose()
    for link in soup.find_all('link',href=True):
        file=root/link['href']
        if file.is_file() and file.suffix=='.css':
            style=soup.new_tag('style');style.string=file.read_text();link.replace_with(style)
    script=soup.new_tag('script');script.string=setup;soup.head.insert(0,script)
    page.set_content(str(soup),wait_until='domcontentloaded')
    page.wait_for_function("state.tracks[0]?.fileIdentity?.sha256 && document.querySelector('#musicFoldersAdd').onclick")
    page.evaluate("showView('library');actualPath=movedPath;document.querySelector('#musicFoldersPanel').open=true;document.querySelector('#musicFoldersAdd').click()")
    page.wait_for_function("state.tracks.length===1 && state.tracks[0].path===movedPath && !document.querySelector('#musicFoldersAdd').disabled")
    assert page.evaluate("state.tracks[0].id==='original' && state.playlists.find(p=>p.id==='zm-favorites').trackIds.join()==='original' && state.stats.plays.original===3")
    assert page.evaluate("persisted.tracks.length===1 && persisted.tracks[0].path===movedPath")
    assert page.locator('#musicFoldersStatus').inner_text().find('Восстановлено путей')>=0
    page.locator('#libTracks .track').first.evaluate('e=>e.click()')
    page.wait_for_function("engine.decks[engine.active]?.trackId==='original' && engine.decks[engine.active].el.currentTime>0.15 && !engine.decks[engine.active].el.paused")
    before=page.evaluate("scans")
    page.evaluate("document.querySelector('#musicFoldersRefresh').click()")
    page.wait_for_function("count=>scans>count && !document.querySelector('#musicFoldersRefresh').disabled",arg=before)
    assert page.evaluate('state.tracks.length===1 && engine.decks[engine.active].trackId==="original"')
    assert not errors,errors
    print('PASS desktop: folder add, original ID and likes, persisted repaired path, real WAV playback, repeated refresh')
    b.close()
