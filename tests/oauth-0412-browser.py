"""Offline Chromium fixture: test callback UI and scripted attempts without real navigation."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'src-tauri/src/oauth_callback.html').read_text()
rust=(root/'src-tauri/src/youtube_account.rs').read_text()
csp=re.search(r'\("Content-Security-Policy","([^"]+)"\)',rust)[1].replace("; frame-ancestors 'none'",'')
html=html.replace('<head>',f'<head><meta http-equiv="Content-Security-Policy" content="{csp}">')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h in [(1280,720),(390,844)]:
        page=browser.new_page(viewport={'width':w,'height':h})
        page.evaluate('''() => {window.closeAttempts=0;window.close=()=>window.closeAttempts++;history.replaceState=(s,t,u)=>{window.cleanedPath=u;};}''')
        page.set_content(html)
        page.wait_for_timeout(400);assert page.evaluate('() => window.closeAttempts')==1
        assert page.evaluate('() => window.cleanedPath') is not None
        assert page.locator('h1').inner_text()=='Вернитесь в ZalupaMusic'
        assert page.locator('button').is_visible()
        assert page.locator('main').bounding_box()['width']<=w
        page.locator('button').click();assert page.evaluate('() => window.closeAttempts')==2
        page.wait_for_timeout(450);assert not page.locator('button').is_visible();assert 'Ctrl+W' in page.locator('#closeHint').inner_text()
        print(f'{w}x{h}: auto-close attempt, manual close attempt, URL cleanup call and fallback layout passed')
        page.close()
    browser.close()
