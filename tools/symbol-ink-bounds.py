"""Regenerate the SVG ink-bound catalog: CHROME=/tmp/chromium python tools/symbol-ink-bounds.py."""
import base64
import json
import os
import re
from pathlib import Path
from xml.etree import ElementTree as ET

from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1] / 'index.html').read_text()
catalog = {}
for name in ('formalSymbolData', 'formalSymbolPlainData'):
    catalog[name] = {}
    for key, data in json.loads(re.search(r'const '+name+r'\s*=\s*(\{[^\n]*\})', html)[1]).items():
        raw = base64.b64decode(data.split(',', 1)[1]).decode()
        view = [float(x) for x in re.split(r'[ ,]+', ET.fromstring(raw).attrib['viewBox'].strip())]
        catalog[name][key] = [data, view]

with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    result=page.evaluate("""async (catalog) => {
      const output={};
      for(const [mode,entries] of Object.entries(catalog)){
        output[mode]={};
        for(const [key,[url,view]] of Object.entries(entries)){
          const image=new Image();image.src=url;await image.decode();
          const [, , w,h]=view, factor=1200/Math.max(w,h),c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(w*factor));c.height=Math.max(1,Math.round(h*factor));
          const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,c.width,c.height);
          const {data}=ctx.getImageData(0,0,c.width,c.height);
          let l=c.width,r=0,t=c.height,b=0;
          for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(data[(y*c.width+x)*4+3]){
            l=Math.min(l,x);r=Math.max(r,x+1);t=Math.min(t,y);b=Math.max(b,y+1);
          }
          if(l>=r||t>=b)throw Error('No visible artwork: '+key);
          // Conservative antialiasing allowance: one sample at the detected edge.
          output[mode][key]=[...view,Math.max(0,(l-1)/c.width),Math.max(0,(t-1)/c.height),
            Math.min(1,(r+1)/c.width),Math.min(1,(b+1)/c.height)].map(v=>Math.round(v*1e7)/1e7);
        }
      }
      return output;
    }""",catalog)
    browser.close()
print(json.dumps(result,ensure_ascii=False,separators=(',',':')))
