"""Check vertical and 90° pipe editing, saved drawings and export."""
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

    for width, kind, key in [(390, 'touch', 'water'), (900, 'pen', 'drain'), (1200, 'pen', 'purified')]:
        page = browser.new_page(viewport={'width': width, 'height': 950}, has_touch=True, service_workers='block')
        page.set_default_timeout(3500)
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.route('https://**/*', lambda r: r.abort())
        def inject(route):
            code = """window.pipeExport = async()=>{
          const svg=buildExcelSvg(), line=svg.querySelector('[data-pipe-route]');
          const pack=validateProjectPackage({schema:'HWGenchoDrawProject',drawing:state()});
          return {points:line?.getAttribute('points'),handles:svg.querySelectorAll('.lineHandle').length,
            png:(await excelPng(svg,extent)).byteLength,bend:pack.objects[0].pipeBend};
        };"""
            html = (root/'index.html').read_text().replace('function buildExcelSvg(){',code+'\nfunction buildExcelSvg(){',1)
            route.fulfill(body=html,content_type='text/html; charset=utf-8')
        page.route('**/hw-site-drawing-staging/',inject)
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
        try:
            page.locator('#op-skip').click(timeout=1800)
        except Exception:
            pass
        page.locator('#homeNew').click()
        page.locator('[data-category="plumbing"]').evaluate('(e)=>e.click()')
        page.locator(f'[data-catalog-key="{key}"]').evaluate('(e)=>e.click()')
        settings = page.locator('#mobileSettings')
        def open_settings():
            if settings.is_visible() and not page.locator("#pipeRouteSettings").is_visible():
                settings.evaluate("(e)=>e.click()")
        def close_settings():
            if settings.is_visible() and settings.get_attribute('aria-expanded') == 'true':
                settings.evaluate("(e)=>e.click()")
        open_settings()
        expect(page.locator('#pipeRouteSettings')).to_be_visible()
        expect(page.locator('[data-pipe-dir="right"]')).to_have_attribute('aria-pressed', 'true')
        close_settings()
        cdp = page.context.new_cdp_session(page)
        def drag(role, dx, dy):
            r = page.locator(f'.lineHandle[data-role="{role}"]').last.bounding_box()
            x,y = r['x'] + r['width']/2, r['y'] + r['height']/2
            if kind == 'touch':
                for name, pts in [('touchStart', [dict(x=x,y=y)]), ('touchMove', [dict(x=x+dx,y=y+dy)]), ('touchEnd', [])]:
                    cdp.send('Input.dispatchTouchEvent', dict(type=name,touchPoints=pts))
            else:
                for name, px, py, buttons in [('mousePressed',x,y,1), ('mouseMoved',x+dx,y+dy,1), ('mouseReleased',x+dx,y+dy,0)]:
                    cdp.send('Input.dispatchMouseEvent', dict(type=name,x=px,y=py,buttons=buttons,
                        button='none' if name=='mouseMoved' else 'left', clickCount=1,pointerType='pen'))
        pixel_scale = page.locator('#cv').evaluate('e=>e.getScreenCTM().a')
        drag('end', -2*pixel_scale, 28)
        open_settings()
        expect(page.locator('[data-pipe-dir="down"]')).to_have_attribute('aria-pressed','true')
        expect(page.locator('[data-pipe-bend="1"]')).to_have_text('→ 右に曲げる')
        page.locator('[data-pipe-bend="1"]').click()
        route = page.locator('[data-pipe-route]')
        def points():
            return [tuple(float(n) for n in pair.split(',')) for pair in route.get_attribute('points').split()]
        a,c,b = points()
        assert a[0]==c[0] and a[1]<c[1] and c[1]==b[1] and c[0]<b[0]
        assert route.get_attribute('marker-end') == (None if key=='water' else 'url(#pipeArrow)')
        assert page.locator('.body [marker-end]').count() == (0 if key=='water' else 1)
        close_settings()
        drag('end', 20, 0)
        aa,cc,bb=points()
        assert aa==a and cc==c and bb[0]>b[0]
        drag('bend', 0, 14)
        aaa,ccc,bbb=points()
        assert aaa==a and ccc[1]>cc[1] and ccc[1]==bbb[1] and bbb[0]==bb[0]
        expected = route.get_attribute('points')
        export = page.evaluate('pipeExport()')
        assert export['points']==expected and export['handles']==0 and export['png']>2000 and export['bend']>1,export
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
        page.reload()
        try:
            page.locator('#op-skip').click(timeout=1800)
        except Exception:
            pass
        page.locator('#homeContinue').click()
        expect(route).to_have_attribute('points',expected)
        route.evaluate("e=>e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:123,clientX:180,clientY:550,pointerType:'touch',button:0,buttons:1}))")
        page.locator('#cv').evaluate("e=>e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:123}))")
        open_settings()
        page.locator('[data-pipe-bend="0"]').click()
        expect(route).to_have_count(0)
        page.locator('[data-pipe-dir="up"]').click()
        expect(page.locator('[data-pipe-dir="up"]')).to_have_attribute('aria-pressed','true')
        assert not errors,errors
        page.close()
        print(f'PASS {key}, {width}px {kind}: vertical drag, right-angle, leg/turn editing, export, reopen and straight reset')
