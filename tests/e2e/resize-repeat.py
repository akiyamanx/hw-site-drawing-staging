"""Keep settings and repeat real touch resize after missing a small handle."""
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
    for width in [900,390]:
        page = browser.new_page(viewport={'width':width,'height':950},has_touch=True,service_workers='block')
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
        try:
            page.locator('#op-skip').click(timeout=1600)
        except Exception:
            pass
        page.locator('#homeNew').click()
        page.locator('[data-category="customer"]').evaluate('(e)=>e.click()')
        page.locator('[data-catalog-key="washMachine"]').evaluate('(e)=>e.click()')
        settings=page.locator('#mobileSettings')
        if settings.is_visible() and settings.get_attribute('aria-expanded')=='false':
            settings.tap()
        page.locator('#resizeSymbol').tap(timeout=4000)
        if width>760:
            expect(page.locator('.settingsPane')).to_be_visible(timeout=2000)
        top=page.locator('#resizeSymbolTop')
        expect(top).to_have_attribute('aria-pressed','true')
        corner=page.locator('.sizeHandle.vis[data-corner="br"]')
        expect(corner).to_be_visible()
        pane=page.locator('.sizeHandles')
        box=page.locator('#cv').bounding_box()
        page.touchscreen.tap(box['x']+25,box['y']+25)
        expect(corner).to_be_visible()
        assert float(page.locator('#w').input_value())==1.50
        cdp=page.context.new_cdp_session(page)
        for step in [12,17]:
            r=corner.bounding_box()
            p=(r['x']+r['width']/2+8,r['y']+r['height']/2+8)
            before=float(page.locator('#w').input_value())
            for typ, points in [('touchStart',[dict(x=p[0],y=p[1])]),('touchMove',[dict(x=p[0]+step,y=p[1]+step)]),('touchEnd',[])]:
                cdp.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=points))
            assert float(page.locator('#w').input_value())>before
            expect(pane).to_have_count(1)
        # CDP touches above exercise the SVG; invoke the actual controls'
        # click handlers to verify their state independently.
        top.evaluate('(button)=>button.click()')
        expect(corner).to_have_count(0)
        top.evaluate('(button)=>button.click()')
        expect(corner).to_be_visible()
        page.close()
        print(f'PASS: {width}px, two touch resizes, miss, exit, reopen')
    browser.close()
