from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from build import pack

patched=Path('game.js').read_text(encoding='utf-8')+"""
window.take=(i,d)=>{
  setPaused(true)
  player.d=d;tour.index=i-1;cut();playbackStep(0)
  tour.age=shots[i][1]*.45
  if(i===2)tour.anchor=d+15
}
// In a low tracking shot, sample exposed asphalt inside the old footprint
// and the painted nose. Only actual bodywork should be in focus.
window.coverageCheck=()=>{
 window.take(0,92)
 cameraUpdate(0)
 filmFrame()
 const {width,height}=movingTarget
 function coverage(x,y,z){
  const ndc=V(x,y,z).applyMatrix4(player.root.matrixWorld).project(camera)
  const pixel=new Uint16Array(4)
  renderer.readRenderTargetPixels(movingTarget,Math.floor((ndc.x+1)*width/2),Math.floor((ndc.y+1)*height/2),1,1,pixel)
  return T.DataUtils.fromHalfFloat(pixel[3])
 }
 return [coverage(0,.009,2.845),coverage(.46,.009,2.845),coverage(0,.47,1.6)]
}
window.checkTour=()=>{
 let shotsSeen=new Set(),laps=0,min=Infinity,max=0
 for(let i=0;i<3000;i++){
  playbackStep(.05);directorCamera()
  shotsSeen.add(tour.index)
  min=Math.min(min,player.v);max=Math.max(max,player.v)
  if(!isFinite(camera.fov)||cars.some(c=>Math.abs(c.x)>5)||camera.position.y<.2)throw Error('Off track')
  laps=(player.d-26)/L
  if(laps>4)break
 }
 return [shotsSeen.size,laps,min,max]
}
"""
with TemporaryDirectory() as tmp, sync_playwright() as p:
 out=Path(tmp)
 html=out/'playback.html'
 pack(patched,html)
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=b.new_page(locale='zh-CN',viewport={'width':1360,'height':765})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m: print(m.text[:300],flush=True) if m.type=='error' else None)
 page.goto(html.as_uri())
 page.click('#play')
 page.wait_for_timeout(520)
 page.screenshot(path=out/'demo.jpg',quality=95)
 page.keyboard.press('Space')
 assert page.inner_text('#holdText')=='继续'
 if page.evaluate("!!document.getElementById('view').getContext('webgl2').getExtension('EXT_color_buffer_float')"):
  coverage=page.evaluate('coverageCheck()')
  print('Road, road, body',coverage,flush=True)
  assert coverage==[1,1,0]
 result=page.evaluate('checkTour()')
 print(result,flush=True)
 assert result[0]==8 and result[1]>3
 for i,d in enumerate([92,416,1240,700,1220,46,810,26]):
  page.evaluate(f'take({i},{d})')
  page.wait_for_timeout(180)
  page.screenshot(path=out/f'shot{i}.jpg',quality=91)
 page.keyboard.press('c')
 assert page.inner_text('#shotName')=='低位领拍'
 page.click('#hideFeed')
 assert not page.is_visible('#hold')
 page.mouse.click(300,400)
 page.click('#hold')
 assert page.inner_text('#holdText')=='暂停'
 page.keyboard.press('Escape')
 page.set_viewport_size({'width':390,'height':844})
 page.wait_for_timeout(420)
 page.screenshot(path=out/'homePhone.jpg')
 page.click('#play')
 page.wait_for_timeout(410)
 page.screenshot(path=out/'playPhone.jpg')
 page.click('#endTour')
 page.set_viewport_size({'width':844,'height':390})
 page.wait_for_timeout(420)
 page.screenshot(path=out/'homeSmall.jpg')
 page.click('#start')
 page.wait_for_timeout(420)
 assert page.is_visible('#hud') and not page.is_visible('#broadcast')
 b.close()
 assert not errors,errors
