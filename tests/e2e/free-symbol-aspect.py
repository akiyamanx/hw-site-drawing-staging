"""Square pits and equipment artwork follow unlocked independent width/height."""
import functools
import http.server
import os
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/hw-site-drawing-staging'))

    def log_message(self, *args):
        pass


with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=root)) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/tmp/chromium'), args=['--no-sandbox'])

    page = browser.new_page(viewport={'width': 1000, 'height': 900}, has_touch=True, service_workers='block')
    page.set_default_timeout(5500)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.route('https://**/*', lambda r: r.abort())
    code = """window.aspectLab={
      o:()=>objects.find(x=>x.id===selected),
      legacy(){const {x,y}=objects[0];const a=makeCatalogObject('plumbing','rain',x,y);
        a.w=.9;a.h=2.14;objects=[a];selected=a.id;selectedType='obj';render();commitHistory();
      },
      async export(){
        const o=aspectLab.o(),svg=buildExcelSvg(),art=svg.querySelector('[data-export-artwork]');
        return {mode:art.getAttribute('preserveAspectRatio'),wh:[art.getAttribute('width'),art.getAttribute('height')].map(Number),
          expected:[o.w,o.h],png:(await excelPng(svg,extent)).byteLength};
      }
    };"""
    html = (root/'index.html').read_text().replace('function buildExcelSvg(){',code+'\nfunction buildExcelSvg(){',1)
    page.route('**/hw-site-drawing-staging/', lambda route: route.fulfill(body=html,content_type='text/html; charset=utf-8'))
    def enter():
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
        try: page.locator('#op-skip').click(timeout=1800)
        except Exception: pass
    enter()
    page.locator('#homeNew').click()
    page.locator('[data-category="plumbing"]').evaluate('(e)=>e.click()')
    page.locator('[data-catalog-key="rain"]').evaluate('(e)=>e.click()')
    art = page.locator('.body image')
    expect(art).to_have_attribute('preserveAspectRatio','xMidYMid meet')
    page.locator('#keepAspect').uncheck()
    for field,num in [('w','0.90'),('h','2.14')]:
        page.locator('#'+field).fill(num)
    page.locator('#objForm').evaluate('e=>e.requestSubmit()')
    expect(art).to_have_attribute('preserveAspectRatio','none')
    assert [float(art.get_attribute(k)) for k in ('width','height')]==[.9,2.14]
    ink = [float(x) for x in art.get_attribute('data-ink-bounds').split()]
    assert ink[3] / ink[2] > 2,ink
    out=page.evaluate('aspectLab.export()')
    assert out['mode']=='none' and out['wh']==out['expected']==[.9,2.14] and out['png']>2000,out
    page.screenshot(path='/tmp/hw199-rain.png')
    page.locator('#resizeSymbolTop').evaluate('e=>e.click()')
    cdp=page.context.new_cdp_session(page)
    def drag(dx,dy):
        br=page.locator('.sizeHandle.vis[data-corner="br"]')
        r=br.bounding_box(); x,y=r['x']+r['width']/2,r['y']+r['height']/2
        for typ,xx,yy,buttons in [('mousePressed',x,y,1),('mouseMoved',x+dx,y+dy,1),('mouseReleased',x+dx,y+dy,0)]:
            cdp.send('Input.dispatchMouseEvent',dict(type=typ,x=xx,y=yy,buttons=buttons,button='none' if typ=='mouseMoved' else 'left',clickCount=1,pointerType='pen'))
    drag(18,0)
    wh=lambda: [float(art.get_attribute(k)) for k in ('width','height')]
    assert wh()[0] > .9 and abs(wh()[1]-2.14)<.01,wh()
    page.locator('#keepAspect').check()
    w0,h0=wh()
    drag(15,12)
    w1,h1=wh()
    assert w1>w0 and abs(w1/h1-w0/h0)<.001 and art.get_attribute('preserveAspectRatio')=='none',wh()
    expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
    enter()
    page.locator('#homeContinue').click()
    expect(art).to_have_attribute('preserveAspectRatio','none')
    assert wh()==[w1,h1]
    page.evaluate('aspectLab.legacy()')
    expect(art).to_have_attribute('preserveAspectRatio','none')
    assert wh()==[.9,2.14]
    page.locator('#catalogType').select_option('sewage')
    expect(art).to_have_attribute('preserveAspectRatio','xMidYMid meet')
    assert wh()==[.55,.55]
    assert not errors,errors
    browser.close()
    print('PASS: rain 0.90 × 2.14, unlocked pen resize, re-lock, legacy reopening and Excel artwork')
