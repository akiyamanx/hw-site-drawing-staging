"""Exercise every catalog item and the normal/plain SVG sets at all four corners."""
import functools, http.server, os, threading
from pathlib import Path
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
    page=browser.new_page(viewport={'width':1024,'height':800},has_touch=True,service_workers='block')
    def inject(route):
        code="""window.edgeTouch = {
          setup(cat,key){const o=makeCatalogObject(cat,key,9,9);objects=[o];doors=[];walls=[];selected=o.id;selectedType='obj';
            setDrawingOnly(false);render();
          },
          pointers(){const o=objects[0],g=cv.getScreenCTM(),b=positionBox(o);
            return [[o.x+b.dx+b.W/2,o.y+b.dy+b.H/2],[-.5,-.5]].map(([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(g);return [p.x,p.y];});
          },
          result(){const o=objects[0],b=positionBox(o);return [o.x+b.dx,o.y+b.dy,o.w,o.h];}
        };
        window.edgeCases = async () => {
          const corners=[[-20,-20],[40,-20],[-20,40],[40,40]];
          const rows=Object.entries(catalog).flatMap(([cat,{items}])=>Object.keys(items).map(key=>[cat,key]));
          const failures=[];let checks=0,rendered=new Set();
          for(const plain of [false,true]){
            setDrawingOnly(plain);
            for(const [cat,key] of rows)for(const rot of [0,90])for(const [x,y] of corners){
              const o=makeCatalogObject(cat,key,x,y);if(!o)throw Error(key);
              o.rot=rot;
              // Keep default labels on to test edge export with writing visible.
              o.comment='';
              clampSymbolPos(o);
              const b=positionBox(o),l=o.x+b.dx,t=o.y+b.dy,r=l+b.W,bt=t+b.H;
              if((x<0?Math.abs(l):Math.abs(r-extent))>.0001||(y<0?Math.abs(t):Math.abs(bt-extent))>.0001)
                failures.push([key,rot,plain,x,y,l,t,r,bt]);
              // The exported SVG must also fit, including any manufacturer symbols.
              objects=[o];doors=[];walls=[];selected=null;selectedType=null;
              const svg=buildExcelSvg();document.body.appendChild(svg);
              const g=svg.querySelector('[data-export-content]'),eb=exportContentBounds(g);
              svg.remove();
              if(eb.x<-.011||eb.y<-.011||eb.x+eb.width>extent+.011||eb.y+eb.height>extent+.011)
                failures.push([key,rot,plain,x,y,'export',eb.x,eb.y,eb.width,eb.height]);
              if(o.formalId&&symbolInkBox(o))rendered.add(o.formalId);
              checks++;
            }
          }
          const source=makeCatalogObject('customer','washMachine',40,40);
          clampSymbolPos(source);objects=[source];doors=[];walls=[];
          const png=await excelPng(buildExcelSvg(),extent);
          return {checks,items:rows.length,visibleSprites:rendered.size,pngBytes:png.byteLength,failures};
        };"""
        html=(root/'index.html').read_text().replace('function buildExcelSvg(){',code+'\nfunction buildExcelSvg(){',1)
        route.fulfill(body=html,content_type='text/html; charset=utf-8')
    page.route('**/hw-site-drawing-staging/',inject)
    page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
    try: page.locator('#op-skip').click(timeout=1500)
    except Exception: pass
    page.locator('#homeNew').click()
    cdp=page.context.new_cdp_session(page)
    for category,key in [('hw','kp'),('tank','tank1'),('pump','scala2'),('plumbing','water'),('electrical','wp100'),('structure','post')]:
        page.evaluate('([cat,key])=>edgeTouch.setup(cat,key)',[category,key])
        page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
        a,b=page.evaluate('edgeTouch.pointers()')
        old=page.evaluate('edgeTouch.result()')
        for typ,p in [('touchStart',a),('touchMove',b),('touchEnd',None)]:
            cdp.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=[dict(x=p[0],y=p[1])] if p else []))
        state=page.evaluate('edgeTouch.result()')
        assert abs(state[0])<.0001 and abs(state[1])<.0001 and state[2:]==old[2:], (category,state)
    result=page.evaluate('edgeCases()')
    print({k:v for k,v in result.items() if k!='failures'})
    assert result['pngBytes']>2000,result
    assert not result['failures'],result['failures'][:20]
    browser.close()
