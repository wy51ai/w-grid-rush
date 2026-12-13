"""Drive the exhaust from actual input, playback and the inspection controls."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from build import pack

source=Path('game.js').read_text(encoding='utf-8').replace('requestAnimationFrame(frame)','void 0')
patched=source+"""
window.sample=()=>{
 const fx=player.exhaust
 return [fx.jet.visible,fx.light.intensity,fx.age,popBuffer!==undefined]
}
window.checkRun=()=>{
 const fx=player.exhaust
 if(fx.jet.visible)throw Error('Starting burst')
 keys.KeyW=true
 let ups=0,downs=0
 const run=(count)=>{
  for(let i=0;i<count;i++){
   const serial=fx.serial,prev=player.v
   step(.01)
   if(fx.serial!==serial){
    if(player.v>prev)ups++
    else downs++
   }
  }
 }
 run(300)
 if(fx.jet.visible||ups||downs)throw Error('Countdown')
 run(300)
 if(ups<1)throw Error('Missing upshift')
 keys.KeyW=false;run(1)
 if(!fx.jet.visible)throw Error('No lift response')
 run(23)
 if(fx.jet.visible||fx.light.intensity)throw Error('Stuck exhaust')
 keys.KeyS=true;run(37)
 if(downs<2)throw Error('No downshift')
 keys.KeyS=false;recover()
 if(fx.jet.visible||fx.light.intensity)throw Error('Recovery')
 return [ups,downs,!!popBuffer]
}
window.burst=()=>{
 for(let i=0;i<300;i++){
  playbackStep(1/30)
  if(tour.index===1&&player.exhaust.jet.visible){
   cameraUpdate(0);cockpit(0);display()
   return true
  }
 }
 return false
}
window.paintFrame=(now)=>frame(now)
"""
with TemporaryDirectory() as tmp, sync_playwright() as pw:
 out=Path(tmp)
 html=out/'exhaust.html'
 pack(patched,html)
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport=dict(width=1440,height=850),has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:600]) if m.type=='error' else None)
 page.goto(html.as_uri())
 page.wait_for_selector('#garage:enabled')
 page.evaluate('paintFrame(0)')
 assert not page.evaluate('sample()')[0]
 page.click('#start')
 result=page.evaluate('checkRun()')
 print('Gear changes and audio',result,flush=True)
 assert result[2]
 page.keyboard.press('Escape')
 page.click('#back')
 page.click('#play')
 assert page.evaluate('burst()')
 page.keyboard.press('Space')
 before=page.evaluate('sample()')
 page.evaluate('paintFrame(200);paintFrame(400)')
 assert before==page.evaluate('sample()')
 page.screenshot(path=out/'exhaust-drive.jpg',quality=96)
 page.click('#endTour')
 assert page.evaluate('sample()')[:2]==[False,0]
 page.click('#inspect')
 page.locator('[data-angle]').nth(4).click()
 page.click('#afterfire')
 page.evaluate('paintFrame(500);paintFrame(600);paintFrame(700)')
 assert page.evaluate('sample()')[1]>0
 page.screenshot(path=out/'exhaust-inspect.jpg',quality=95)
 page.evaluate('for(let i=8;i<=23;i++) paintFrame(i*100)')
 assert page.evaluate('sample()')[:2]==[False,0]
 for width,height in [(375,812),(844,390)]:
  page.set_viewport_size(dict(width=width,height=height))
  page.wait_for_timeout(230)
  page.tap('#afterfire')
  page.evaluate('paintFrame(2400);paintFrame(2500)')
  page.screenshot(path=out/f'exhaust-{width}.jpg',quality=93)
  assert page.evaluate('sample()')[0]
  page.locator('#drs').press('End')
  assert page.input_value('#drs')=='26'
 page.locator('[data-angle]').first.click()
 assert page.evaluate('sample()')[:2]==[False,0]
 assert not errors,errors
 print('Exhaust tests passed',flush=True)
 page.close()
 browser.close()
