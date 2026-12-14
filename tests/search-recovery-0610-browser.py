"""Exercise the actual desktop Find button and Enter; mock native OAuth/Data API only.
This does not validate real Google/YouTube responses or a Windows build.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup

root = Path(__file__).resolve().parents[1] / 'src'
setup = r'''
window.calls=[];window.searchBehavior='ok';window.profileResolve=null;window.searchResolve=null;
window.persisted={profile:{name:'Test'},settings:{musicFolders:[]},tracks:[],playlists:[],theme:'dark',coverV:2,stats:{plays:{},secs:{}}};
for(const name of ['localStorage','sessionStorage']){const values={};Object.defineProperty(window,name,{configurable:true,value:{getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v),removeItem:k=>delete values[k]}});}
window.__TAURI__={dialog:{open:async()=>null},core:{convertFileSrc:p=>p,invoke:async(cmd,args)=>{
 if(cmd==='load_state')return JSON.stringify(persisted);if(cmd==='save_state'){persisted=JSON.parse(args.json);return;}
 if(cmd==='secure_session_read')return '';if(cmd==='checkin_profile')return {name:'Test'};
 if(cmd==='yt_account_restore')return {connected:false};if(cmd==='yt_account_connect')return {connected:true};
 if(cmd==='yt_account_data'){
 calls.push(args);
 if(args.kind==='profile')return new Promise(resolve=>window.profileResolve=resolve);
 if(args.kind==='search'){
  if(searchBehavior==='error')throw Error('YouTube API: 403. quotaExceeded');
  if(searchBehavior==='empty')return {items:[]};
  if(searchBehavior==='hold')return new Promise(resolve=>window.searchResolve=resolve);
  return {items:[{id:{videoId:'abcdefghijk'},snippet:{title:'Found '+args.query,channelTitle:'Test artist - Topic'}}]};
 }
 if(args.kind==='details')return {items:args.query.split(',').map(id=>({id,snippet:{categoryId:'10'},status:{embeddable:true},contentDetails:{duration:'PT2M'}}))};
 if(args.kind==='likes')return {items:[{id:'abcdefghijk',snippet:{title:'Remote like',channelTitle:'Test artist'},status:{embeddable:true}}]};
 return {items:[],results:[]};
 }return {};
}}};
'''

def document(theme):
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
    script=soup.new_tag('script');script.string=setup+f"\npersisted.theme='{theme}';";soup.head.insert(0,script)
    return str(soup)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for theme in ['dark','light']:
        page=browser.new_page(viewport={'width':1200,'height':800});page.set_default_timeout(5000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort())
        page.set_content(document(theme),wait_until='domcontentloaded')
        page.wait_for_function("!!document.querySelector('#searchYoutubeSubmit').onclick",timeout=12000)
        page.evaluate("showView('online')")
        page.wait_for_function("!document.querySelector('#onlineConnect').disabled")
        page.locator('#onlineConnect').click()
        page.wait_for_function("!!window.profileResolve && !document.querySelector('#onlineAuthed').hidden")
        page.locator('#searchInput').fill('Band')
        page.locator('#searchYoutubeSubmit').click()
        page.wait_for_function("calls.some(x=>x.kind==='search'&&x.query==='Band')")
        page.get_by_text('Found Band',exact=True).wait_for()
        assert page.locator('#onlineResultSection').is_visible()
        # A late profile response must not erase results or block searching.
        page.evaluate("profileResolve({items:[{snippet:{title:'Test profile'}}]})")
        page.wait_for_function("document.querySelector('#onlineName').textContent==='Test profile'")
        assert page.locator('#onlineStatus').inner_text().startswith('Результатов:')
        page.locator('#onlineOpenLikes').click();page.get_by_text('Remote like',exact=True).wait_for()
        page.locator('#searchInput').fill('New query');page.locator('#searchInput').press('Enter')
        page.get_by_text('Found New query',exact=True).wait_for()
        assert not page.locator('#onlineAccount').is_visible()
        page.evaluate("searchBehavior='error'")
        page.locator('#searchInput').fill('Error');page.locator('#searchYoutubeSubmit').click()
        page.wait_for_function("document.querySelector('#onlineStatus').textContent.includes('quotaExceeded')")
        page.evaluate("searchBehavior='empty'")
        page.locator('#searchInput').fill('Empty');page.locator('#searchYoutubeSubmit').click()
        page.wait_for_function("document.querySelector('#onlineStatus').textContent==='Ничего не найдено.'")
        page.evaluate("searchBehavior='hold'")
        page.locator('#searchInput').fill('Waiting');page.locator('#searchYoutubeSubmit').click()
        page.wait_for_function("!!window.searchResolve && document.querySelector('#onlineStatus').textContent==='Поиск…'")
        page.evaluate("searchBehavior='ok'")
        page.locator('#searchInput').fill('Latest');page.locator('#searchInput').press('Enter')
        page.evaluate("searchResolve({items:[]})")
        page.get_by_text('Found Latest',exact=True).wait_for()
        # Speed up only the explicit frontend deadline, not the native response.
        page.evaluate("window.realSetTimeout=window.setTimeout;window.setTimeout=(fn,ms,...a)=>realSetTimeout(fn,ms===45000?150:ms,...a);searchBehavior='hold'"
        )
        page.locator('#searchInput').fill('Timeout');page.locator('#searchYoutubeSubmit').click()
        page.wait_for_function("document.querySelector('#onlineStatus').textContent.includes('вовремя')")
        page.evaluate("searchResolve({items:[]});window.setTimeout=window.realSetTimeout;searchBehavior='ok'")
        page.locator('#searchInput').fill('Recovered');page.locator('#searchInput').press('Enter')
        page.get_by_text('Found Recovered',exact=True).wait_for()
        assert not errors,errors
        print(f'PASS desktop {theme}: actual Find, Enter, pending profile, late profile, likes to search, failure, empty result, latest query, deadline and recovery',flush=True)
        page.close()
    browser.close()
