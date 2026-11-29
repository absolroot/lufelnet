from playwright.sync_api import sync_playwright
import sys,os
sys.stdout.reconfigure(encoding="utf-8")
base='http://127.0.0.1:4404'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 for width,dpr in [(390,2),(1440,1)]:
  c=b.new_context(viewport={'width':width,'height':900},device_scale_factor=dpr,service_workers='block')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
  import json,subprocess
  data=json.loads(subprocess.check_output(['node','-e',"global.window={};require('./apps/inflation/inflation-data.js');console.log(JSON.stringify({data:window.InflationData}))"],encoding='utf8'))
  c.route('**/api/inflation/bootstrap',lambda r:r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'}))
  p=c.new_page()
  for page,sel,btn in [('tactic/library/','img.char-face','#mobileCharacterFilter' if width<960 else ''),('inflation/?edit=1','.inflation-edit-character-trigger img',''),('inflation/?edit=1','.inflation-edit-picker-card img','.inflation-edit-character-trigger:not(:disabled)'),('synergy/anri/','.item-image','')]:
   p.goto(base+'/kr/'+page,wait_until='domcontentloaded')
   try:
    if page.startswith('tactic'):p.locator(sel).first.wait_for(state='attached',timeout=6000)
    if btn:p.locator(btn).first.evaluate('(e)=>e.click()',timeout=3500)
    loc=p.locator(sel).first
    loc.wait_for(state='attached',timeout=5000)
    if page.startswith('synergy'):loc.evaluate("e=>{let section=e.closest('.detail-section.collapsed');section?.querySelector('.detail-section-title')?.click()}")
    p.wait_for_timeout(800)
    if page.startswith('tactic') and not loc.is_visible(): print('ancestors',loc.evaluate("e=>{let a=[];while(e){a.push([e.id,e.className,getComputedStyle(e).display]);e=e.parentElement}return a.slice(0,10)}"))
    if p.locator(sel+':visible').count():loc=p.locator(sel+':visible').first
    print(width,page,sel,loc.evaluate("""async e=>{let box=()=>{let r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};let a=box(),s=e.sizes;e.sizes=s.replace(/^auto, /,'');await new Promise(requestAnimationFrame);return [a.slice(2),s,box().map((v,i)=>v-a[i]),e.currentSrc.split('/').slice(-4,-1)]}"""))
   except Exception as ex: print(width,page,str(ex)[:120],p.locator('[data-edit-action]').evaluate_all('es=>es.slice(0,14).map(e=>e.dataset.editAction)'))
  c.close()
