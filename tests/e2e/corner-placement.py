"""Finger placement at a paper edge must not resize the symbol or clip its ink."""
import functools, http.server, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        return super().translate_path(path.removeprefix('/hw-site-drawing-staging'))
    def log_message(self, *args):
        pass

with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=root)) as server, sync_playwright() as playwright:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = playwright.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    for width, height in [(390,844),(1280,800)]:
        page = browser.new_page(viewport={'width':width,'height':height},has_touch=True,service_workers='block')
        def inject(route):
            html=(root/'index.html').read_text().replace('function buildExcelSvg(){', '''
              window.cornerTest={
               setup(){objects=[{...makeCatalogObject('customer','washMachine'),x:1,y:3,w:18.36,h:12.24,showLabel:false}];
                 doors=[];walls=[];selected=objects[0].id;selectedType='obj';render();commitHistory();},
               points(){const r=document.querySelector('.body image').getBoundingClientRect(), m=cv.getScreenCTM();
                 const p=new DOMPoint(-1,-1).matrixTransform(m);
                 return [[r.x+r.width/2,r.y+r.height/2],[p.x,p.y]];},
               result(){const o=objects[0], root=buildExcelSvg();document.body.appendChild(root);
                try {const b=root.querySelector('[data-export-content]').getBBox();
                   return {x:b.x,y:b.y,w:o.w,h:o.h,ox:o.x,oy:o.y};}
                finally {root.remove();}}
              };
              function buildExcelSvg(){''',1)
            route.fulfill(body=html,content_type='text/html; charset=utf-8')
        page.route('**/hw-site-drawing-staging/',inject)
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
        skip = page.locator('#op-skip')
        try:
            skip.click(timeout=1600)
        except Exception:
            pass
        page.locator('#homeNew').click()
        page.evaluate("cornerTest.setup()")
        expect(page.locator('.sizeHandle')).to_have_count(0)
        page.locator('#resizeSymbol').evaluate('(el)=>el.click()')
        expect(page.locator('.sizeHandle.vis')).to_have_count(4)
        page.locator('#cancel').evaluate('(el)=>el.click()')
        expect(page.locator('.sizeHandle')).to_have_count(0)
        cdp=page.context.new_cdp_session(page)
        points=page.evaluate("cornerTest.points()")
        def touch(kind, p=None):
            cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[dict(x=p[0],y=p[1])] if p else []))
        touch('touchStart', points[0]);touch('touchMove',points[1]);touch('touchEnd')
        result=page.evaluate("cornerTest.result()")
        assert abs(result['x'])<.035 and abs(result['y'])<.035, result
        assert result['w']==18.36 and result['h']==12.24, result
        page.close()
    browser.close()
print('tablet and phone: touch drag, exact corners, stable sizes, Excel bounds and resize mode verified')
