from playwright.sync_api import sync_playwright
from pathlib import Path
base=Path(__file__).resolve().parents[1]/'src'
fixture='<html><body><div id="studioMixHeading"></div><button id="btnPlay">Play</button></body></html>'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);p=b.new_page();p.set_content(fixture);p.evaluate("() => {const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}})}")
 for name in ['audio-lab.js','together-core.js']: p.add_script_tag(path=str(base/name))
 p.evaluate('''() => {window.stopped=0;window.sockets=[];window.ZmOnline={stop(){stopped++}};window.WebSocket=class {static OPEN=1;constructor(){this.readyState=1;sockets.push(this)}send(){}close(){}};window.ZmTogetherAccount={signedIn:()=>true,admit:()=>new Promise(r=>window.finishAdmission=r),login:()=> 'tester'};window.ZmStudioDialog=(title,fn)=>{document.querySelector('dialog')?.remove();const d=document.createElement('dialog'),body=document.createElement('div');d.append(body);document.body.append(d);d.showModal();fn({d,body});};}''')
 p.add_script_tag(path=str(base/'together.js'))
 p.evaluate('''() => {window.ZmTogether.configure({tracks:()=>[],pause(){},restore(){},snapshot(){return null;}});window.ZmTogether.open();}''')
 p.locator('[aria-label="Код приглашения"]').fill('ABC234');p.get_by_role('button',name='Подключиться',exact=True).click();p.wait_for_function('typeof window.finishAdmission === "function"');assert p.evaluate('ZmTogether.isActive()');assert p.evaluate('stopped')==1
 p.evaluate('''() => {ZmTogether.leave('Сеанс завершён.');finishAdmission({ticket:'test'});}''');p.wait_for_function('!ZmTogether.isActive()');assert p.evaluate('sockets.length')==0
 p.get_by_role('button',name='Подключиться',exact=True).click();p.evaluate('finishAdmission({ticket:"test"})');p.wait_for_function('sockets.length===1');p.evaluate('''() => sockets[0].onmessage({data:JSON.stringify({type:'joined',role:'guest',serverTime:Date.now(),hostLogin:'tester'})})''');assert p.evaluate('ZmTogether.isGuest()');assert p.locator('#btnPlay').is_disabled();p.evaluate('ZmTogether.leave()');assert p.locator('#btnPlay').is_enabled()
 assert p.evaluate('''() => {const a=ZmAudioLab.importSettings({gains:[.5,0,0,0,0,0,0,0,0,0],enabled:false,seconds:4,curve:'power'});return a.gains[0]===.5&&!ZmAudioLab.eqEnabled()&&ZmAudioLab.fadeMode()==='power'&&ZmAudioLab.exportSettings(a.gains,4).seconds===4;}''')
 print('Chromium: pending join blocks online, canceled admission opens no socket, guest control lock/restore, audio settings persistence PASS')
 b.close()
