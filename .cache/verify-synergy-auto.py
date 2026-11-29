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
  for page,sel,btn in [('material-calc','#characterGrid img','#addCharacterBtn'),('2nd-anniversary','.sa-candidate-pill-art',''),('tactic','img.char-face','#mobileCharacterFilter' if width<960 else ''),('inflation','.inflation-character-chip img',''),('synergy/anri','.award-icon','')]:
   p.goto(base+'/kr/'+page+'/',wait_until='domcontentloaded')
   try:
    if btn:p.locator(btn).first.evaluate('(e)=>e.click()',timeout=5000)
    p.locator(sel).first.wait_for(state='attached',timeout=6500)
    p.locator(sel).first.evaluate('e=>e.scrollIntoView()')
    p.wait_for_timeout(400)
    if page.startswith('synergy'):
     print(width,page,p.evaluate("""()=>Object.fromEntries([...new Set([...document.images].map(e=>e.className))].filter(k=>['character-tab-image','detail-header-image','award-icon','item-image','visit-destination-image','money-icon','romance-icon','unlock-stat-icon'].includes(k)).map(k=>{let e=document.querySelector('img.'+k),r=e.getBoundingClientRect();return [k,[+(r.width.toFixed(1)),+(r.height.toFixed(1)),e.sizes,e.currentSrc.match(/responsive.(\d+)/)?.[1]||'original', e.complete&&!!e.naturalWidth]]}))"""))
    else:
     print(width,page,p.locator(sel).evaluate_all("""async es=>{es=es.filter(e=>e.getBoundingClientRect().width);const box=e=>{let b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};let before=es.map(box); for(let e of es)e.sizes=e.sizes.replace(/^auto, /,'');await new Promise(requestAnimationFrame);return [es.length,before[0]?.slice(2),Math.max(0,...es.flatMap((e,i)=>box(e).map((x,j)=>Math.abs(x-before[i][j]))))]}"""))
   except Exception as e:print(width,page,str(e)[:130],p.locator('button[id]').evaluate_all('es=>es.map(e=>e.id).slice(-25)'))
  c.close()
