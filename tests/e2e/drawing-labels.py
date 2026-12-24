"""Touch, geometry, export and persistence tests for independent drawing labels."""
import functools, http.server, os, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[2]
class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        return super().translate_path(path.removeprefix('/hw-site-drawing-staging'))
    def log_message(self,*args):
        pass

HOOK="""
window.labelLab={
    add(){
      const o=makeCatalogObject('customer','washMachine',3,3);
      objects=[o];doors=[];walls=[];selected=o.id;selectedType='obj';
      setDrawingOnly(false);render();initHistory();return o.id;
    },
    editorState(){
      const o=selectedEntity()||objects[0], type=selectedType||'obj';
      return {geometry:[o.x,o.y,o.w,o.h,o.width,o.height,o.x1,o.y1,o.x2,o.y2,o.lineLength],name:o.name,
        text:[o.labelNameCustom,o.labelDimCustom],fonts:[o.labelNameSize,o.labelDimSize],
        labels:[...draw.querySelectorAll('.drawingLabelGroup text,.wallHit text,.doorHit text,.label text,.annotationComment text')]
          .filter(x=>x.closest('[data-id]')?.dataset.id===String(o.id))
          .map(x=>[x.textContent,Number(x.getAttribute('font-size'))]),
        valid:!!validateProjectPackage({schema:'HWGenchoDrawProject',drawing:state()})};
    },
    selectFirst(){selected=objects[0].id;selectedType='obj';render()},
    addNote(){
      const o=makeCatalogObject(Object.keys(catalog).find(k=>catalog[k].items.bentLeader),'bentLeader',3,3);
      if(!o)throw new Error('missing note');
      objects=[o];doors=[];walls=[];selected=o.id;selectedType='obj';
      render();initHistory();
    },
    info(){
      const o=objects[0], group=draw.querySelector('.drawingLabelGroup[data-id="'+o.id+'"]');
      return {body:[o.x,o.y,o.w,o.h],group:group?.getAttribute('transform'),text:[...(group?.querySelectorAll('text')||[])].map(n=>n.textContent),
        props:[o.labelTurn,o.labelDx,o.labelDy],selected,selectedType};
    },
    screen(x,y){const p=new DOMPoint(x,y).matrixTransform(cv.getScreenCTM());return [p.x,p.y]},
    center(){const o=objects[0],p=groupCenter(o,'obj',measuredGroup(o,'obj'));return [p.x,p.y]},
    fontAutosaved:async()=> (await dbGet('autosave:current'))?.data?.drawing?.objects?.[0]?.labelDimSize,
    autosaved:async()=> (await dbGet('autosave:current'))?.data?.drawing?.objects?.[0]?.labelTurn,
    hiddenAutosaved:async()=>{
      const o=(await dbGet('autosave:current'))?.data?.drawing?.objects?.[0];
      return o?.labelNameVisible===false && o?.labelDims===false;
    },
    chooseStructure(type){
      const w={id:801,x1:5,y1:5,x2:9,y2:5,wallType:'コンクリ',showLen:true,lenGap:.55,lenNx:0,lenNy:0};
      const b={id:802,kind:'building',name:'試験建物',x:3,y:4,w:8,h:7,pos:'center',gap:0,fx:0,fy:0};
      const d={id:803,bid:b.id,type:'auto',side:'top',pos:2,width:1,height:2,mount:'inside',showName:true,showDim:true,nameGap:.5,dimGap:.65,nameNx:0,nameNy:0,dimNx:0,dimNy:0};
      objects=type==='door'?[b]:[];walls=type==='wall'?[w]:[];doors=type==='door'?[d]:[];
      selected=type==='wall'?w.id:d.id;selectedType=type;render();initHistory();
    },
    structureText(){
      return [...draw.querySelectorAll(selectedType==='wall'?'.wallHit text':'.doorHit text')].map(x=>x.textContent);
    },
    exportTest:async()=>{
      const old=JSON.stringify(state()), root=buildExcelSvg();
      const group=root.querySelector('.drawingLabelGroup');
      const out={text:[...group.querySelectorAll('text')].map(t=>t.textContent),transform:group.getAttribute('transform'),
        editDecorations:root.querySelectorAll('.drawingLabelGuide').length};
      out.png=(await excelPng(root,extent)).byteLength;
      out.stateSame=JSON.stringify(state())===old;
      return out;
    },
    matrix(){
      const before=state();
      const selectedBefore=selected, typeBefore=selectedType;
      const catalogItems=Object.entries(catalog).flatMap(([category,{items}])=>Object.keys(items).map(key=>makeCatalogObject(category,key,5,5)));
      const building={id:100001,kind:'building',name:'試験建物',x:3,y:4,w:10,h:9,pos:'center',gap:0,fx:0,fy:0};
      const photo={id:100002,kind:'photo',name:'写真①',x:3,y:4,w:1,h:1,ax:5,ay:6};
      const wallEntity={id:100003,x1:5,y1:5,x2:5,y2:8,wallType:'コンクリ',showLen:true,lenGap:.55,lenNx:0,lenNy:0};
      const doorItems=['swing','single','double','auto','shutter'].map((type,i)=>({id:100010+i,bid:building.id,type,side:i%2?'left':'top',
        pos:1,width:1,height:2,mount:'inside',showName:true,showDim:true,nameGap:.5,dimGap:.65,nameNx:0,nameNy:0,dimNx:0,dimNy:0}));
      const cases=[...catalogItems.map(o=>[o,'obj']),[photo,'obj'],[wallEntity,'wall'],...doorItems.map(d=>[d,'door'])];
      const fail=[];let count=0;
      for(const [item,type] of cases){
        if(isLabelNote(item))item.comment='移動できる注記\\n2行目';
        objects=type==='obj'?[item]:type==='door'?[building]:[];
        walls=type==='wall'?[item]:[];doors=type==='door'?[item]:[];selected=null;selectedType=null;
        for(const turn of [0,90])for(const [x,y] of [[0,0],[extent,0],[0,extent],[extent,extent],[9,7]]){
          const a=groupAnchor(item,type);Object.assign(item,{labelTurn:turn,labelDx:x-a.x,labelDy:y-a.y});
          const svg=buildExcelSvg(),g=svg.querySelector('.drawingLabelGroup');document.body.appendChild(svg);
          const actual=exportContentBounds(svg.querySelector('[data-export-content]'));svg.remove();
          const expected=canSetGroupSize(item,type)||type!=='obj';
          if(!g||!g.getAttribute('transform').endsWith('rotate('+turn+')')||!g.querySelector('text')||
            (expected&&g.querySelectorAll('text').length<2)||actual.x<-.011||actual.y<-.011||actual.x+actual.width>extent+.011||actual.y+actual.height>extent+.011)
            fail.push({type,kind:item.kind||item.type,turn,x,y,txt:g?.textContent,bounds:[actual.x,actual.y,actual.width,actual.height]});
          count++;
        }
      }
      ({objects,doors,walls,nextId,extent}=before);selected=selectedBefore;selectedType=typeBefore;render();
      return {fail,count,catalog:catalogItems.length};
    }
};
"""
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=root)) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1024,'height':800},has_touch=True,service_workers='block')
    problems=[]
    page.on('pageerror',lambda e:problems.append(str(e)))
    page.route('**/hw-site-drawing-staging/',lambda r:r.fulfill(
        body=(root/'index.html').read_text().replace('function buildExcelSvg(){',HOOK+'\nfunction buildExcelSvg(){',1),
        content_type='text/html;charset=utf-8'))
    page.goto(f'http://127.0.0.1:{server.server_port}/hw-site-drawing-staging/')
    try: page.locator('#op-skip').click(timeout=1800)
    except Exception: pass
    page.locator('#homeNew').click()
    page.evaluate('labelLab.add()')
    base=page.evaluate('labelLab.info()')
    assert base['group'] is None,base
    page.get_by_role('button',name='縦向き',exact=True).tap()
    upright=page.evaluate('labelLab.info()')
    assert upright['body']==base['body'] and upright['group'].endswith('rotate(90)') and upright['text'][0]=='洗車機',upright
    assert len(upright['text'])==2 and ' mm' in upright['text'][1],upright
    page.get_by_role('button',name='文字を移動',exact=True).tap()
    point=page.evaluate('labelLab.screen(14,12)')
    page.touchscreen.tap(*point)
    at=page.evaluate('labelLab.center()')
    assert all(abs(a-b)<.07 for a,b in zip(at,[14,12])),at
    assert page.evaluate('labelLab.info().body')==base['body']
    cdp=page.context.new_cdp_session(page)
    start=page.evaluate('labelLab.screen(...labelLab.center())')
    end=page.evaluate('labelLab.screen(17,8)')
    for typ,p in [('touchStart',start),('touchMove',end),('touchEnd',None)]:
        cdp.send('Input.dispatchTouchEvent',dict(type=typ,touchPoints=[dict(x=p[0],y=p[1])] if p else []))
    moved=page.evaluate('labelLab.center()')
    assert all(abs(a-b)<.10 for a,b in zip(moved,[17,8])),moved
    assert page.evaluate('labelLab.info().body')==base['body']
    page.get_by_role('button',name='横向き',exact=True).tap()
    pos=page.evaluate('labelLab.center()')
    assert all(abs(a-b)<.10 for a,b in zip(pos,moved))
    exported=page.evaluate('labelLab.exportTest()')
    assert exported['png']>2000 and exported['editDecorations']==0 and exported['stateSame'] and exported['text']==upright['text'],exported
    page.get_by_role('checkbox',name='寸法を表示').uncheck()
    assert page.evaluate('labelLab.info().text')==['洗車機']
    page.locator('#undo').click()
    assert len(page.evaluate('labelLab.info().text'))==2
    page.wait_for_function('async()=>await labelLab.autosaved()===0')
    previous=page.evaluate('labelLab.info()')
    page.reload()
    try: page.locator('#op-skip').click(timeout=1800)
    except Exception: pass
    page.locator('#homeContinue').click()
    resumed=page.evaluate('labelLab.info()')
    assert all(previous[k]==resumed[k] for k in ('body','group','text','props')),resumed
    page.emulate_media(media='print')
    assert not page.locator('.drawingLabelGuide').first.is_visible()
    assert page.locator('.drawingLabelGroup text').first.is_visible()
    page.emulate_media(media='screen')
    matrix=page.evaluate('labelLab.matrix()')
    assert not matrix['fail'],matrix['fail'][:15]
    assert matrix['catalog']>=46 and matrix['count']>=530,matrix
    print(f"PASS: {matrix['catalog']} catalog items; {matrix['count']} label positions/orientations, Touch, undo, PNG, autosave")
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate('labelLab.add()')
    page.locator('#mobileSettings').tap()
    page.get_by_role('button',name='縦向き',exact=True).tap()
    page.get_by_role('button',name='文字を移動',exact=True).tap()
    assert page.locator('#mobileSettings').get_attribute('aria-expanded')=='false'
    page.touchscreen.tap(*page.evaluate('labelLab.screen(14,12)'))
    phone=page.evaluate('labelLab.info()')
    assert all(abs(a-b)<.10 for a,b in zip(page.evaluate('labelLab.center()'),[14,12])) and phone['group'].endswith('rotate(90)'),phone
    print('PASS: 390px phone settings close for touch placement')
    page.locator('#mobileSettings').tap()
    name=page.get_by_role('checkbox',name='名前を表示',exact=True)
    dims=page.get_by_role('checkbox',name='寸法を表示',exact=True)
    assert name.is_checked() and dims.is_checked()
    before=page.evaluate('labelLab.info()')
    name.uncheck()
    assert len(page.evaluate('labelLab.info().text'))==1 and ' mm' in page.evaluate('labelLab.info().text[0]')
    dims.uncheck()
    assert page.evaluate('labelLab.info().group') is None
    assert page.evaluate('labelLab.info().body')==before['body']
    assert page.get_by_role('button',name='文字を移動',exact=True).is_disabled()
    assert not name.is_checked() and not dims.is_checked()
    name.check()
    assert page.evaluate('labelLab.info().text')==['洗車機']
    assert page.evaluate('labelLab.exportTest().then(x=>x.text)')==['洗車機']
    dims.check()
    assert page.evaluate('labelLab.info().group')==before['group']
    assert page.evaluate('labelLab.info().text')==before['text']
    dims.uncheck()
    name.uncheck()
    for attempt in range(50):
        if page.evaluate("labelLab.hiddenAutosaved()"):
            break
        time.sleep(.1)
    else:
        raise AssertionError('visibility was not autosaved')
    page.reload()
    try: page.locator('#op-skip').click(timeout=1800)
    except Exception: pass
    page.locator('#homeContinue').click()
    assert page.evaluate('labelLab.info().group') is None
    assert page.evaluate('labelLab.info().body')==before['body']
    print('PASS: mobile independent name and dimensions, both hidden, export, position restored, reopen')

    page.set_viewport_size({'width':1024,'height':800})
    for item in ['wall','door']:
        page.evaluate('type=>labelLab.chooseStructure(type)',item)
        assert len(page.evaluate('labelLab.structureText()'))==2
        name.uncheck()
        assert len(page.evaluate('labelLab.structureText()'))==1
        dims.uncheck()
        assert page.evaluate('labelLab.structureText()')==[]
        name.check()
        assert len(page.evaluate('labelLab.structureText()'))==1
        dims.check()
        assert len(page.evaluate('labelLab.structureText()'))==2
    print('PASS: wall and door retain independent legacy label controls')

    # Actual phone controls, with one native range touch and independent keyboard adjustment.
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate('labelLab.add()')
    if page.locator('#mobileSettings').get_attribute('aria-expanded')!='true':
        page.locator('#mobileSettings').tap()
    editor=page.get_by_text('表記・文字サイズを変える',exact=True)
    editor.tap()
    geometry=page.evaluate('labelLab.editorState()')
    name_text=page.locator('#drawingLabelNameCustom')
    dim_text=page.locator('#drawingLabelDimCustom')
    name_text.fill('洗車機 A（既設）')
    name_text.press('Enter')
    dim_text.fill('幅 2,500 mm（参考）')
    dim_text.press('Enter')
    name_slider=page.locator('#drawingLabelNameSize')
    dim_slider=page.locator('#drawingLabelDimSize')
    name_slider.scroll_into_view_if_needed()
    box=name_slider.bounding_box()
    page.touchscreen.tap(box['x']+box['width']*.68,box['y']+box['height']*.5)
    assert int(name_slider.input_value())>450
    orig_name_size=name_slider.input_value()
    dim_slider.press('Home')
    dim_slider.press('ArrowRight')
    dim_slider.press('ArrowRight')
    assert dim_slider.input_value()=='70' and orig_name_size==name_slider.input_value()
    edited=page.evaluate('labelLab.editorState()')
    assert edited['geometry']==geometry['geometry'] and edited['name']==geometry['name'] and edited['valid'],edited
    assert edited['labels']==[['洗車機 A（既設）',int(orig_name_size)/1000],['幅 2,500 mm（参考）',.07]],edited
    readback=page.evaluate('labelLab.exportTest()')
    assert readback['text']==['洗車機 A（既設）','幅 2,500 mm（参考）'] and readback['png']>2000 and readback['stateSame'],readback
    page.wait_for_function('async()=>await labelLab.fontAutosaved()===.07')
    page.reload()
    try: page.locator('#op-skip').click(timeout=1800)
    except Exception: pass
    page.locator('#homeContinue').click()
    saved=page.evaluate('labelLab.editorState()')
    assert saved==edited,(saved,edited)
    page.locator('#mobileSettings').tap()
    page.evaluate("labelLab.selectFirst()")
    if not name_text.is_visible(): editor.tap()
    page.get_by_role('button',name='表記・文字サイズを戻す',exact=True).tap()
    reset=page.evaluate('labelLab.editorState()')
    assert reset['geometry']==geometry['geometry'] and reset['text']==[None,None] and reset['fonts']==[None,None],reset
    assert reset['labels'][0]==['洗車機',.42],reset
    print('PASS: native touch range, independent font sizes, live drawing, PNG/Excel image, backup validation, reopen and reset')

    page.set_viewport_size({'width':1024,'height':800})
    for type_ in ['door','wall']:
        page.evaluate('type=>labelLab.chooseStructure(type)',type_)
        if not name_text.is_visible(): editor.click()
        original=page.evaluate('labelLab.editorState()')
        name_text.fill('既設 '+type_)
        name_text.press('Enter')
        dim_text.fill('現地実測')
        dim_text.press('Enter')
        dim_slider.press('End')
        info=page.evaluate('labelLab.editorState()')
        assert info['labels']==[['既設 '+type_,.38 if type_=='door' else .32],['現地実測',1.2]] and info['geometry']==original['geometry'],info
        page.get_by_role('button',name='縦向き',exact=True).click()
        assert page.evaluate('labelLab.editorState().labels')==info['labels']
        page.locator('#lockSelected').click()
        assert name_text.is_disabled() and dim_slider.is_disabled()
    page.evaluate('labelLab.addNote()')
    assert not page.locator('#drawingLabelDimensionEdit').is_visible()
    name_text.fill('配管の写真を参照')
    name_text.press('Enter')
    assert page.evaluate('labelLab.editorState().labels')==[['配管の写真を参照',.3]]
    print('PASS: wall and door legacy and grouped text, object lock and notes')
    assert not problems,problems
    browser.close()
