"""Actual Android HTML/CSS and app JS in Chromium; native plugins and remote API mocked."""
from pathlib import Path
import re, json, mimetypes, io, wave, base64
from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright
from PIL import Image
R=Path(__file__).resolve().parents[1]; M=R/'android-app/src'
MOCK=r'''
const ZM_SOCIAL_ENDPOINT='';
const noop=async()=>({});const stub=new Proxy({}, {get:()=>noop});
const Capacitor={convertFileSrc:s=>s.endsWith(".jpg")?window.testJpeg:window.testWav,isNativePlatform:()=>true,getPlatform:()=> 'android'};
const CapacitorHttp={post:async()=>({status:200,data:{}}),get:async()=>({status:200,data:{}})};
const Directory={Data:'DATA',External:'EXTERNAL',Cache:'CACHE'},Encoding={UTF8:'utf8'};
const Filesystem={mkdir:noop,getUri:async({path})=>({uri:'https://zm.test/fixture/'+path}),addListener:noop,readFile:async()=>{throw Error('not found')}};
const Share=stub, Network=stub, LocalNotifications={...stub,checkPermissions:async()=>({display:'granted'}),addListener:noop};
window.mockCalls=[];
const youtube={restore:async()=>({connected:false}),connect:async()=>({connected:true,canRate:true}),disconnect:noop,configure:noop,data:async(args)=>{mockCalls.push(args);if(args.kind==='profile')return {items:[{snippet:{title:'Test profile'}}]};if(args.kind==='search')return {items:[{id:{videoId:'abcdefghijk'},snippet:{title:'Found '+args.query,channelTitle:'Test artist - Topic'}}]};if(args.kind==='details')return {items:args.query.split(',').map(id=>({id,snippet:{categoryId:'10'},status:{embeddable:true},contentDetails:{duration:'PT2M'}}))};if(args.kind==='likes')return {items:[{id:'abcdefghijk',snippet:{title:'Remote like',categoryId:'10',channelTitle:'Test artist'},status:{embeddable:true}}]};return {items:[],results:[]};}};
function registerPlugin(name){return name==='ZmYoutube'?youtube:stub;}
'''
APP=MOCK+'\n'+''.join((M/f).read_text().replace('export function','function')+'\n' for f in ['widget-state.mjs','share-filename.js'])+re.sub(r'^import [^\n]+;\s*','',(M/'main.js').read_text(),flags=re.M)
buf=io.BytesIO(); im=Image.new('RGB',(64,64),(115,70,100)); im.save(buf,'JPEG'); JPEG=buf.getvalue()
buf=io.BytesIO(); w=wave.open(buf,'wb');w.setparams((1,2,8000,0,'NONE','not compressed'));w.writeframes(b'\x00\x00'*80000);w.close();WAV=buf.getvalue()
def document(seed):
    soup=BeautifulSoup((M/'index.html').read_text(),'html.parser')
    for link in soup.find_all('link',href=True):
        name=link['href'];f=next((base/name for base in [M,R/'android-app',R/'src'] if (base/name).is_file()),None)
        if f and f.suffix=='.css':
            tag=soup.new_tag('style');tag.string=f.read_text();link.replace_with(tag)
    for script in soup.find_all('script',src=True):
        name=script['src'];f=next((base/name for base in [M,R/'src'] if (base/name).is_file()),None)
        if name=='app.js' or f:
            del script['src'];script.string=(APP if name=='app.js' else f.read_text()).replace('</script','<\\/script')
        else:script.decompose()
    tag=soup.new_tag('script');tag.string='window.testWav='+json.dumps('data:audio/wav;base64,'+base64.b64encode(WAV).decode())+';window.testJpeg='+json.dumps('data:image/jpeg;base64,'+base64.b64encode(JPEG).decode())+';const testSeed='+json.dumps(seed)+";for(const name of ['localStorage','sessionStorage']){const values=name==='localStorage'?{...testSeed}:{};Object.defineProperty(window,name,{configurable:true,value:{getItem:k=>values[k]??null,setItem:(k,v)=>values[k]=String(v),removeItem:k=>delete values[k]}});}";soup.head.insert(0,tag)
    return str(soup)
def geo(page):
    g=page.evaluate('''()=>{const r=s=>{const e=document.querySelector(s),b=e.getBoundingClientRect();return {t:b.top,b:b.bottom,h:b.height,l:b.left,r:b.right,w:e.clientWidth,sw:e.scrollWidth};};return {top:r('#app>.top'),view:r('#app>.view.active'),mini:r('#mini'),nav:r('.tabbar'),height:innerHeight,width:innerWidth};}''')
    assert g['view']['t']>=g['top']['b']-2,g
    assert g['view']['h']>=45,g
    assert g['view']['b']<=(g['mini']['t'] if g['mini']['h'] else g['nav']['t'])+2,g
    if g['mini']['h']:assert g['mini']['b']<=g['nav']['t']+2,g
    assert g['nav']['b']<=g['height']+2,g
    assert g['view']['sw']<=g['view']['w']+2,g
    return g
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width,height in [(320,568),(390,844),(412,915)]:
        for theme in ['dark','light']:
            page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce',is_mobile=True,has_touch=True)
            page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.route('**/*',lambda route:route.abort())
            tracks=[{'id':f't{i}','title':f'Track {i} long title','artist':'Artist','album':'Album','tags':['Рок'],'duration':10} for i in range(12)]
            seed={'zm_theme':theme,'zm_own':json.dumps(tracks),'zm_dl':json.dumps({t['id']:{'ext':'wav','cover':True,'size':160000} for t in tracks}),'zm_preferences':json.dumps({'notifications':False,'background':True,'motion':False,'blur':True})}
            page.set_content(document(seed),wait_until='domcontentloaded');page.wait_for_function("!!document.querySelector('#themeBtn').onclick");page.wait_for_function("!document.querySelector('#splash')",timeout=12000)
            page.locator('.tab[data-v="collection"]').click();geo(page)
            page.locator('#v-collection .zm-collection-search').click();geo(page)
            assert not page.locator('#mobileFilters').evaluate('e=>e.open')
            assert not page.locator('#mobileManage').evaluate('e=>e.open')
            page.locator('#mobileFilters summary').click();assert page.locator('#libraryOrder').is_visible() or page.locator('#mobileFilters .zm-choice-trigger').first.is_visible();geo(page)
            page.locator('#mobileFilters summary').click();page.locator('#mobileManage summary').click();assert page.locator('#mSelect').is_visible();page.locator('#mobileManage summary').click()
            page.locator('#libList .row').first.click();page.wait_for_function("!document.querySelector('#mini').classList.contains('hidden')");geo(page)
            row=page.locator('#libList .row').first.bounding_box();assert row['height']<110,row
            page.locator('#v-library [data-search-source="youtube"]').click();geo(page)
            page.locator('#onlineConnect').click();page.wait_for_function("!document.querySelector('#onlineAuthed').hidden");geo(page)
            f=page.locator('.online-filter-menu summary');l=page.locator('#onlineOpenLikes');a=f.bounding_box();b=l.bounding_box();assert abs(a['y']-b['y'])<=3,(a,b)
            f.click();assert page.locator('.online-filter-menu').evaluate('e=>e.open');assert page.locator('.online-genre-grid .btn').count()==0;geo(page)
            page.locator('#onlineIdentity').click();assert not page.locator('.online-filter-menu').evaluate('e=>e.open');geo(page)
            page.locator('#onlineIdentity').click();page.locator('#onlineQuery').fill('Band');page.locator('#onlineSearchButton').click();page.get_by_text('Found Band',exact=True).wait_for();geo(page)
            page.locator('#onlineResults article').first.get_by_role('button',name='▶ Играть').click();page.locator('#onlineVideo iframe').wait_for();page.evaluate("window.testFrame=document.querySelector('#onlineVideo iframe')");geo(page)
            page.locator('.tab[data-v="collection"]').click();page.wait_for_function("document.querySelector('#onlineVideo').classList.contains('online-in-mini')");geo(page)
            page.wait_for_function("(()=>{const a=document.querySelector('.online-mini-slot')?.getBoundingClientRect(),b=document.querySelector('#onlineVideo iframe')?.getBoundingClientRect();return a&&b&&b.width>=199&&b.height>=199&&Math.abs(a.x-b.x)<2&&Math.abs(a.y-b.y)<2&&b.bottom<=innerHeight+1})()")
            assert page.evaluate("testFrame===document.querySelector('#onlineVideo iframe')")
            page.locator('.tab[data-v="player"]').click();page.locator('.online-session-chip button').click();page.wait_for_function("!document.querySelector('#onlineVideo iframe')")
            page.locator('.tab[data-v="collection"]').click();page.locator('#v-collection .zm-collection-search').click();page.locator('#v-library [data-search-source="youtube"]').click();page.locator('#onlineOpenLikes').click();page.get_by_text('Remote like',exact=True).wait_for();geo(page)
            page.locator('#themeBtn').click();geo(page);page.locator('[data-settings="visual"]').click();geo(page)
            page.locator('.tab[data-v="sync"]').click();geo(page);page.locator('.tab[data-v="profile"]').click();geo(page)
            page.locator('.tab[data-v="player"]').click();geo(page)
            assert not errors,errors
            print(f'PASS Android web {width}x{height} {theme}: library, local playback, docks, login, filters, search, likes, settings, sync, profile, player',flush=True);page.close()
    browser.close()
