from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
src=Path('game.js').read_text(encoding='utf-8')+"""
window.sim=(threshold=39)=>{
 const results=cars.map(()=>[])
 keys.KeyW=true;
 for(let i=0;i<30000&&mode==='race';i++){
 let k=at(player.d).n.dot(at(player.d+18).t)/18;
 let err=k*player.v*.55-player.heading*3-player.x*.22
 keys.KeyA=err>.12;keys.KeyD=err<-.12
 keys.KeyS=player.v*player.v*Math.abs(k)>threshold
 step(.01)
 for(let j=0;j<cars.length;j++){
  const c=cars[j]
  if(c.d>=26+L*(results[j].length+1))results[j].push(elapsed)
  if(j&&Math.abs(c.x)>7)throw Error("Rival left track")
 }
 }
 return {mode,lapTimes,rank:rank(),elapsed,results}
}
"""
from build import pack
with TemporaryDirectory() as tmp, sync_playwright() as p:
 out=Path(tmp)
 html=out/'verify.html'
 pack(src,html)
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=b.new_page(locale='zh-CN',viewport={'width':1440,'height':810})
 page.on('pageerror',lambda e:print(e))
 page.goto(html.as_uri())
 page.wait_for_timeout(1000)
 page.screenshot(path=out/'new.jpg')
 page.click('#inspect')
 for i in [0,1,2,3,4,5,6]:
  page.locator('[data-angle]').nth(i).click()
  page.wait_for_timeout(230)
  page.screenshot(path=out/f'part{i}.jpg')
  if i==4:
   page.locator("#drs").press("End")
   page.wait_for_timeout(380)
   page.screenshot(path=out/'drs.jpg')
 page.click('#close')
 page.click('#start')
 page.keyboard.press('Escape')
 assert page.is_visible('#resume')
 page.click('#resume')
 result=page.evaluate('sim()')
 print(result)
 assert result['mode']=='finish' and result['rank']>1
 assert any(len(times)==3 and times[-1]<99 for times in result['results'][1:])
 assert page.inner_text('#title').startswith('完赛')
 page.click('#restart')
 assert page.evaluate('sim(49)')['rank']==1
 page.click('#restart')
 page.keyboard.press('c')
 page.keyboard.press('r')
 page.wait_for_timeout(420)
 page.screenshot(path=out/'cam.jpg')
 page.keyboard.press('Escape')
 page.click('#back')
 page.set_viewport_size({'width':390,'height':844})
 page.wait_for_timeout(500)
 page.screenshot(path=out/'phone.jpg')
 b.close()
