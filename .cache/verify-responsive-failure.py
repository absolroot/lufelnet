from playwright.sync_api import sync_playwright
base='http://127.0.0.1:4404'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 for width,dpr in [(390,2),(1440,1)]:
  c=b.new_context(viewport={'width':width,'height':900},device_scale_factor=dpr,service_workers='block')
  def route(r):
   u=r.request.url
   if not u.startswith(base):r.abort()
   elif '/assets/img/responsive/' in u or '/assets/img/tier/' in u and u.split('/tier/')[1].split('/')[0].isdigit():r.fulfill(status=404,body='')
   else:r.continue_()
  c.route('**/*',route)
  p=c.new_page()
  checks=[('character','img[alt="빙결"][src*="character-cards"]'),('material-calc','img[alt="빙결"][src*="character-cards"]'),('synergy/anri','.unlock-stat-icon')]
  for url,sel in checks:
   p.goto(base+'/kr/'+url+'/',wait_until='domcontentloaded')
   i=p.locator(sel).first
   i.wait_for(state='attached',timeout=6000)
   p.wait_for_function("s=>{let e=document.querySelector(s);return e?.complete&&e.naturalWidth>0&&!e.srcset&&e.currentSrc===e.src}",arg=sel,timeout=8000)
   print(width,url,'original recovered')
  c.close()
