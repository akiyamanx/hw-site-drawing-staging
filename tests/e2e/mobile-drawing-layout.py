"""Reproduce the Android portrait header wrapping and verify usable drawing space."""
import functools
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        return super().translate_path(path.removeprefix('/hw-site-drawing-staging'))
    def log_message(self,*args):
        pass

with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root)) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    for w,h in [(320,568),(360,660),(390,730),(430,740),(760,700),(900,740)]:
        page=browser.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,service_workers='block')
        page.route('https://**/*',lambda r:r.abort())
        if os.environ.get('BASELINE_HTML'):
            page.route('**/hw-site-drawing-staging/',lambda r:r.fulfill(path=os.environ['BASELINE_HTML'],content_type='text/html; charset=utf-8'))
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/',wait_until='domcontentloaded')
        page.locator('#op-skip').evaluate('(el)=>el.click()')
        page.wait_for_function("!document.querySelector('#homeGate').inert")
        page.locator('#homeNew').evaluate('(el)=>el.click()')
        page.wait_for_function("!document.body.classList.contains('home-pick')")
        for phrase in ('編集するとこの端末に自動保存します','✓ この端末に自動保存済み 12/24 13:38','⚠ 自動保存できません。閉じる前に入力を控えてください。'):
            page.locator('#projectAutoStatus').evaluate('(p,s)=>p.textContent=s',phrase)
            info=page.evaluate("""()=>{
                const box=q=>document.querySelector(q).getBoundingClientRect().toJSON();
                return {shell:box('.appShell'),bar:box('.topBar'),banner:box('#stagingBanner'),save:box('#projectAutoStatus'),home:box('#homeBackBtn'),draw:box('#cv'),heading:box('.brandBlock h1'), viewport:innerWidth};
            }""")
            print(w,h,phrase[:3],tuple(round(info[k]['height']) for k in ('bar','save','draw')),flush=True)
            assert info['save']['width']>w*.75 and 10<=info['save']['height']<=48,(w,h,info)
            assert info['bar']['top']>=info['banner']['bottom'],(w,h,info)
            assert info['save']['top']>=info['heading']['bottom']-.5,(w,h,info)
            assert info['draw']['height']>=180 and info['draw']['width']>=min(w-50,250),(w,h,info)
            assert info['home']['right']<=info['bar']['right'] and info['bar']['width']<=info['viewport'],(w,h,info)
        if w==360 and os.environ.get('VISUAL_CHECK'):
            page.screenshot(path=os.environ['VISUAL_CHECK'])
        page.close()
    browser.close()
