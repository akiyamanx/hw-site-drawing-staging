"""Exercise small square pillar resize and retain legacy placement/geometry."""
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
    for width, kind in [(390, 'touch'), (900, 'pen')]:
        page = browser.new_page(viewport={'width': width, 'height': 950}, has_touch=True, service_workers='block')
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.route('https://**/*', lambda r: r.abort())
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
        try:
            page.locator('#op-skip').click(timeout=1800)
        except Exception:
            pass
        page.locator('#homeNew').click()
        page.locator('[data-category="structure"]').evaluate('(e)=>e.click()')
        page.locator('[data-catalog-key="post"]').evaluate('(e)=>e.click()')
        settings = page.locator('#mobileSettings')
        if settings.is_visible() and settings.get_attribute('aria-expanded') == 'false':
            settings.tap()
        assert float(page.locator('#w').input_value()) == .2
        top = page.locator('#resizeSymbolTop')
        expect(top).to_be_visible(timeout=1200)
        expect(page.locator('#resizeSymbol')).to_be_visible()
        expect(page.locator('#rotButtons')).not_to_be_visible()
        page.locator('#resizeSymbol').tap()
        expect(top).to_have_attribute('aria-pressed', 'true')
        corner = page.locator('.sizeHandle.vis[data-corner="br"]')
        expect(corner).to_be_visible()
        cdp = page.context.new_cdp_session(page)
        pos = lambda: page.locator('.body').first.evaluate("(e)=>e.parentElement.getAttribute('transform')")
        before_pos = pos()
        for delta in (17, 14):
            r = corner.bounding_box()
            assert r['width'] >= 10 and r['height'] >= 10, r
            x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
            before = float(page.locator('#w').input_value())
            if kind == 'touch':
                for name, pts in [('touchStart', [dict(x=x, y=y)]), ('touchMove', [dict(x=x+delta, y=y+delta/2)]), ('touchEnd', [])]:
                    cdp.send('Input.dispatchTouchEvent', dict(type=name, touchPoints=pts))
            else:
                for name, dx, dy, buttons in [('mousePressed', 0, 0, 1), ('mouseMoved', delta, delta/2, 1), ('mouseReleased', delta, delta/2, 0)]:
                    cdp.send('Input.dispatchMouseEvent', dict(type=name, x=x+dx, y=y+dy, buttons=buttons,
                        button='none' if name == 'mouseMoved' else 'left', clickCount=1, pointerType='pen'))
            w, h = [float(page.locator('#'+n).input_value()) for n in ('w', 'h')]
            assert w == h and w > before, (w,h,before)
            assert pos() == before_pos, (pos(),before_pos)
            expect(corner).to_be_visible()
        top.evaluate('(e)=>e.click()')
        expect(corner).to_have_count(0)
        settings.evaluate('(e)=>{if(e.getAttribute("aria-expanded")==="false")e.click()}')
        page.locator('#h').evaluate('e=>{e.value="0.85";e.dispatchEvent(new Event("input",{bubbles:true}))}')
        page.locator('#objForm').evaluate('(e)=>e.requestSubmit()')
        assert [float(page.locator('#'+n).input_value()) for n in ('w','h')] == [.85,.85]
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
        page.reload()
        try:
            page.locator('#op-skip').click(timeout=1800)
        except Exception:
            pass
        page.locator('#homeContinue').click()
        rect = page.locator('.body rect').first
        for k in ('width','height'):
            assert float(rect.get_attribute(k)) == .85
        assert not errors, errors
        page.close()
        print(f'PASS: {width}px {kind} pointer, square and anchored, repeat, numeric and reopen')
    browser.close()
