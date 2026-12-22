"""Browser regression: a site's last input is recoverable alongside its manual copy."""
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
    for width in (393, 800):
        page = browser.new_page(viewport={'width':width,'height':850}, service_workers='block')
        page.on('dialog', lambda dialog: dialog.accept())
        def home_after_load():
            skip=page.locator('#op-skip')
            if skip.is_visible():
                skip.click()
            expect(page.locator('#homeGate')).to_be_visible()
        page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
        home_after_load()
        page.locator('#homeNew').click()
        def set_name(value):
            page.locator('#projectName').evaluate('(e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))}',value)
        set_name('テスト店舗A 手動')
        page.locator('#saveDraft').evaluate('(e)=>e.click()')
        expect(page.locator('#status')).to_contain_text('下書きを保存')
        set_name('テスト店舗A 最新')
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み', timeout=2000)
        page.locator('#openSurvey').evaluate('(e)=>e.click()')
        field=page.locator('#survey_N21')
        field.evaluate('(e)=>e.closest("details").open=true')
        field.fill('24.2')
        expect(page.locator('#surveyAutoStatus')).to_contain_text('自動保存済み')
        page.reload()
        home_after_load()
        page.locator('#homeContinue').click()
        expect(page.locator('#projectName')).to_have_value('テスト店舗A 最新')
        page.locator('#openSurvey').evaluate('(e)=>e.click()')
        expect(page.locator('#survey_N21')).to_have_value('24.2')
        page.locator('#surveyClose').click()
        page.locator('#homeBackBtn').evaluate('(e)=>e.click()')
        page.locator('#homeNew').click()
        set_name('テスト店舗B')
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
        page.locator('#homeBackBtn').evaluate('(e)=>e.click()')
        page.locator('#homeSaved').click()
        automatic = page.locator('#homeSavedList .savedProjectCard').filter(has_text='自動保存').filter(has_text='テスト店舗A 最新')
        expect(automatic).to_have_count(1)
        expect(page.locator('#homeSavedList .savedProjectTitle').filter(has_text='テスト店舗A 手動')).to_have_count(1)
        manual = page.locator('#homeSavedList .savedProjectCard').filter(has_text='テスト店舗A 手動')
        manual.get_by_role('button',name='開く',exact=True).click()
        expect(page.locator('#projectName')).to_have_value('テスト店舗A 手動')
        set_name('テスト店舗A 別の控え')
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
        page.locator('#homeBackBtn').evaluate('(e)=>e.click()')
        page.locator('#homeSaved').click()
        automatic.get_by_role('button',name='開く',exact=True).click()
        expect(page.locator('#projectName')).to_have_value('テスト店舗A 最新')
        page.locator('#openSurvey').evaluate('(e)=>e.click()')
        expect(page.locator('#survey_N21')).to_have_value('24.2')
        page.close()
        print(f'PASS {width}px')
    browser.close()
