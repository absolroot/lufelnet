from playwright.sync_api import sync_playwright
import sys,os
sys.stdout.reconfigure(encoding="utf-8")
base='http://127.0.0.1:4404'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 for width,dpr in [(390,2),(1440,1)]:
  c=b.new_context(viewport={'width':width,'height':900},device_scale_factor=dpr,service_workers='block')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
  p=c.new_page()
  for page,selector in [('revelations/','img[srcset]')]:
   p.goto(base+'/kr/'+page,wait_until='domcontentloaded')
   if page=='':selector='#quick-grid img[srcset]'
   p.wait_for_timeout(850)
   print(width,page,p.locator(selector).evaluate_all("""async es=>{es=es.filter(e=>e.getBoundingClientRect().width>0);es=[...new Map(es.map(e=>[e.className+e.parentElement.className,e])).values()];const box=e=>{let r=e.getBoundingClientRect();return [r.width,r.height]};for(let e of es)e.loading='eager';await Promise.all(es.map(e=>e.decode().catch(()=>{})));await new Promise(r=>setTimeout(r,350));let orig=es.map(box);let a=es.filter(e=>e.sizes.startsWith('auto')).length;for(let e of es){e.loading='eager';e.removeAttribute('srcset');e.removeAttribute('sizes');}await Promise.race([new Promise(r=>setTimeout(r,1600)),Promise.all(es.map(e=>e.decode().catch(()=>{})))]);return [es.length,a,es.map((e,i)=>[e.className,box(e).map((v,j)=>+(v-orig[i][j]).toFixed(2))]).filter(x=>x[1].some(y=>Math.abs(y)>1))]}"""))
  c.close()


