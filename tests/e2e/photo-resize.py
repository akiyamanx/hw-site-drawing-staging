"""Resize a photo and keep its leader clipped to the frame."""
import io, re
from PIL import Image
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

    for width, kind in [(390,'touch'),(1000,'pen')]:
        page=browser.new_page(viewport={'width':width,'height':950},has_touch=True,service_workers='block')
        page.set_default_timeout(6000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://**/*',lambda r:r.abort())
        verify="""window.photoLab={
          geometry:()=>{const o=objects.find(o=>o.kind==='photo');return [o.x,o.y,o.w,o.h,o.ax,o.ay]},
          point:(x,y)=>{const p=new DOMPoint(x,y).matrixTransform(cv.getScreenCTM());return [p.x,p.y]},
          aimTop:()=>{const o=objects.find(o=>o.kind==='photo');o.ax=o.x+o.w/2;o.ay=o.y-2;render();commitHistory();},
          attachment:()=>{const o=objects.find(o=>o.kind==='photo');return [o.photoAnchorSide||null,o.photoAnchorT??null]},
          packageValid:()=>!!validateProjectPackage(projectPackage('draft')),

          leader:root=>{
            const el=(root||draw).querySelector('[data-photo-leader]');
            return el?['x1','y1','x2','y2'].map(k=>Number(el.getAttribute(k))):null;
          },
          edges:()=>{
            const o=objects.find(o=>o.kind==='photo'),{w,h,ax,ay}=o;
            const cases=[
              [-2,h/2,0,h/2],[w+2,h/2,w,h/2],
              [w/2,-2,w/2,0],[w/2,h+2,w/2,h],
              [1.5*w,1.5*h,w,h],[-w/2,-h/2,0,0],
              [w/2,h/2], [w,h/2]
            ];
            const checked=cases.map(([tx,ty,sx,sy])=>{
              o.ax=o.x+tx;o.ay=o.y+ty;render();
              return {actual:photoLab.leader(),expected:sx===undefined?null:[sx,sy,tx,ty],
                tipHandle:!!draw.querySelector('.arrowHandle')};
            });
            o.ax=ax;o.ay=ay;render();
            return checked;
          },
          pack:async()=>{const svg=buildExcelSvg(),img=svg.querySelector('image[href^="data:image/jpeg"]');
            return {wh:[img.getAttribute('width'),img.getAttribute('height')].map(Number),
              crop:img.getAttribute('preserveAspectRatio'),
              guides:svg.querySelectorAll('.arrowHandle,.sizeHandle,.photoAnchorHandle').length,
              leader:photoLab.leader(svg),
              png:(await excelPng(svg,extent)).byteLength};
          }
        };"""
        html=(root/'index.html').read_text().replace('function buildExcelSvg(){',verify+'\nfunction buildExcelSvg(){',1)
        page.route('**/hw-site-drawing-staging/',lambda r:r.fulfill(body=html,content_type='text/html; charset=utf-8'))
        url=f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/'
        def enter():
            page.goto(url)
            try:page.locator('#op-skip').click(timeout=1800)
            except Exception:pass
        enter();page.locator('#homeNew').click()
        page.locator('[data-add="photo"]').evaluate('(e)=>e.click()')
        settings=page.locator('#mobileSettings')
        if settings.is_visible() and settings.get_attribute('aria-expanded')=='false':
            settings.click()
        payload=io.BytesIO();Image.new('RGB',(96,66),(30,135,200)).save(payload,format='JPEG')
        page.locator('#photoFile').set_input_files(dict(name='test-photo.jpg',mimeType='image/jpeg',buffer=payload.getvalue()))
        art=page.locator('.body image')
        expect(art).to_have_attribute('href',re.compile(r'^data:image/jpeg;base64,'))
        expect(page.locator('#photoSizeHint')).to_be_visible()
        expect(page.locator('#rotButtons')).not_to_be_visible()
        expect(page.locator('#keepAspect')).not_to_be_visible()
        center=lambda:page.evaluate('photoLab.geometry()')
        initial=center()
        assert initial[2:4]==[3.2,2.2],initial
        for outcome in page.evaluate('photoLab.edges()'):
            actual,expected=outcome['actual'],outcome['expected']
            assert outcome['tipHandle'],outcome
            assert ((actual is None) if expected is None else
                actual and all(abs(a-b)<1e-8 for a,b in zip(actual,expected))),outcome
        page.locator('#resizeSymbol').click()
        expect(page.locator('#resizeSymbolTop')).to_have_attribute('aria-pressed','true')
        if settings.is_visible():expect(settings).to_have_attribute('aria-expanded','false')
        cdp=page.context.new_cdp_session(page)
        def drag(dx,dy):
            r=page.locator('.sizeHandle.vis[data-corner="br"]').bounding_box()
            x,y=r['x']+r['width']/2,r['y']+r['height']/2
            if kind=='touch':
                for typ,pts in [('touchStart',[dict(x=x,y=y)]),('touchMove',[dict(x=x+dx,y=y+dy)]),('touchEnd',[])]:
                    cdp.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=pts))
            else:
                for typ,px,py,buttons in [('mousePressed',x,y,1),('mouseMoved',x+dx,y+dy,1),('mouseReleased',x+dx,y+dy,0)]:
                    cdp.send('Input.dispatchMouseEvent',dict(type=typ,x=px,y=py,buttons=buttons,
                      button='none' if typ=='mouseMoved' else 'left',clickCount=1,pointerType='pen'))
        drag(18,14);bigger=center()
        assert bigger[2]>initial[2] and bigger[3]>initial[3],bigger
        drag(-8,-6);after=center()
        assert initial[2]<after[2]<bigger[2],after
        assert all(abs(a-b)<1e-9 for a,b in zip(after[:2],initial[:2])) and after[4:]==initial[4:],(initial,after)
        assert abs(after[2]/after[3]-initial[2]/initial[3])<1e-6
        page.locator('#resizeSymbolTop').evaluate('e=>e.click()')
        expect(page.locator('.sizeHandle')).to_have_count(0)
        a=page.evaluate('photoLab.pack()')
        line=page.evaluate('photoLab.leader()')
        assert line and a['leader']==line,(line,a)
        assert abs(line[0])<1e-9 or abs(line[1])<1e-9 or abs(line[0]-after[2])<1e-9 or abs(line[1]-after[3])<1e-9,line
        assert abs(line[2]+after[0]-after[4])<1e-9 and abs(line[3]+after[1]-after[5])<1e-9,line
        assert a['wh']==after[2:4] and a['crop']=='xMidYMid slice' and a['guides']==0 and a['png']>2000,a
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
        enter();page.locator('#homeContinue').click()
        expect(art).to_be_visible()
        assert center()==after,center()
        assert page.evaluate('photoLab.leader()')==line

        art.click()
        page.evaluate('photoLab.aimTop()')
        can=page.locator('.photoAnchorHandle')
        expect(can).to_be_visible()
        a0=center()
        x,y,w,h,ax,ay=a0
        assert page.evaluate('photoLab.attachment()')==[None,None]
        def world(x,y):
            return page.evaluate('([x,y])=>photoLab.point(x,y)',[x,y])
        cdp=page.context.new_cdp_session(page)
        def move_world(start,end):
            p1,p2=world(*start),world(*end)
            if kind=='touch':
                for typ,pts in [('touchStart',[dict(x=p1[0],y=p1[1])]),('touchMove',[dict(x=p2[0],y=p2[1])]),('touchEnd',[])]:
                    cdp.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=pts))
            else:
                for typ,(px,py),buttons in [('mousePressed',p1,1),('mouseMoved',p2,1),('mouseReleased',p2,0)]:
                    cdp.send('Input.dispatchMouseEvent',dict(type=typ,x=px,y=py,buttons=buttons,button='none' if typ=='mouseMoved' else 'left',clickCount=1,pointerType='pen'))
        ratio=lambda:page.evaluate('photoLab.attachment()')[1]
        move_world((x+w/2,y),(x+w*.86,y))
        assert page.evaluate('photoLab.attachment()')[0]=='top' and abs(ratio()-.86)<.05,(page.evaluate('photoLab.attachment()'),center())
        move_world((x+w*ratio(),y),(x+w*.20,y))
        assert abs(ratio()-.20)<.05 and center()==a0,(ratio(),center(),a0)
        original_ratio=ratio()
        move_world((ax,ay),(ax+.9,ay+.2))
        after_tip=center()
        assert after_tip[4]>ax+.5 and ratio()==original_ratio,after_tip
        page.locator('#resizeSymbolTop').click()
        expect(can).to_have_count(0)
        drag(18,14)
        after_resize=center()
        assert after_resize[2]>w and after_resize[4:]==after_tip[4:] and ratio()==original_ratio
        page.locator('#resizeSymbolTop').click()
        adjusted=page.evaluate('photoLab.leader()')
        assert abs(adjusted[0]-after_resize[2]*original_ratio)<1e-9 and adjusted[1]==0,adjusted
        assert page.evaluate('photoLab.pack()')['leader']==adjusted
        assert page.evaluate('photoLab.pack()')['guides']==0
        assert page.evaluate('photoLab.packageValid()')
        expect(page.locator('#projectAutoStatus')).to_contain_text('自動保存済み')
        enter();page.locator('#homeContinue').click()
        assert page.evaluate('photoLab.leader()')==adjusted and ratio()==original_ratio
        art.click()
        if settings.is_visible() and settings.get_attribute('aria-expanded')=='false':settings.click()
        page.locator('#resetPhotoAnchor').click()
        assert page.evaluate('photoLab.attachment()')==[None,None]
        assert page.evaluate('photoLab.leader()')!=adjusted
        print(f'PASS {width}px {kind}: photo anchor moves both ways, tip independently, resize/export/reopen/reset')
        assert not errors,errors
        page.close()
        print(f'PASS {width}px {kind}: loaded photo enlarges and shrinks; ratio, opposite corner, arrow tip, save/reopen and Excel preserved')
