"""Check the real startup animation, then sample a full orbit at fixed timestamps."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from build import pack

with TemporaryDirectory() as tmp, sync_playwright() as pw:
 out=Path(tmp)
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(locale='zh-CN',viewport=dict(width=1280,height=760),has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
 page.goto(Path('index.html').resolve().as_uri())
 page.wait_for_selector('#garage:enabled')
 def capture():
  page.wait_for_timeout(440)
  return page.screenshot(type='jpeg')
 assert capture()!=capture()
 page.keyboard.press('Space')
 assert page.get_attribute('#orbitHold','aria-label')=='继续环绕'
 assert capture()==capture()
 page.tap('#orbitHold')
 assert page.get_attribute('#orbitHold','aria-label')=='暂停环绕'
 assert capture()!=capture()
 page.click('#inspect')
 assert capture()==capture()
 page.click('#close')
 assert capture()!=capture()
 src=Path('game.js').read_text(encoding='utf-8').replace('requestAnimationFrame(frame)','void 0')+"""
 window.seek=t=>{
  orbitTime=t;dirty=true;cameraUpdate(0);cockpit(t*1000);display()
 }
 window.checkFrame=()=>{
  const origin=player.root.position.clone()
  for(let t=0;t<orbitDuration;t+=.25){
   orbitTime=t;cameraUpdate(0);camera.updateMatrixWorld()
   if(!origin.equals(player.root.position))throw Error('Car moved')
   for(const x of [-1,1])for(const y of [0,1])for(const z of [-2.8,2.8]){
    const q=V(x,y,z).applyQuaternion(player.root.quaternion).add(origin).project(camera)
    if(Math.abs(q.x)>1 || Math.abs(q.y)>1)throw Error('Outside frame at '+t)
   }
  }
 }
 """
 html=out/'orbit.html'
 pack(src,html)
 page.goto(html.as_uri())
 page.wait_for_selector('#garage:enabled')
 for w,h in [(1440,850),(390,844),(844,390),(320,640),(1024,768)]:
  page.set_viewport_size(dict(width=w,height=h))
  page.wait_for_timeout(250)
  page.evaluate('checkFrame()')
  page.evaluate('seek(0)')
  first=capture()
  for angle in (11,34,79,90):
   page.evaluate(f'seek({angle})')
   shot=capture()
   (out/f'orbit-{w}-{angle}.jpg').write_bytes(shot)
   assert (shot==first)==(angle==90),(w,h,angle)
  print('Orbit checked',w,h,flush=True)
 browser.close()
 assert not errors,errors
