"""Check presented grid frames across countdown, pause, camera switches and restart."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from build import pack

src = Path('game.js').read_text(encoding='utf-8').replace('requestAnimationFrame(frame)', 'void 0') + """
// Exercise the real first bend with all four rivals. Count changes in
// heading relative to the track tangent, independent of the chase camera.
window.firstTurn=hz=>{
 start()
 elapsed=0
 const flips=cars.map(()=>0)
 for(let n=0;n<10*hz;n++){
  const old=cars.map(c=>c.heading)
  step(1/hz)
  for(let i=1;i<cars.length;i++){
   const c=cars[i]
   if(old[i]*c.heading<0)flips[i]++
   if(Math.abs(c.x)>6.66)throw Error('Off track')
  }
 }
 if(cars[4].d<350)throw Error('Did not clear turn one')
 return flips.slice(1)
}
window.tick=()=>{frame(prev+100);return elapsed}
window.readyGrid=()=>({ready:gridReady,draw:renderer.info.render.frame})
"""
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    path=Path(tmp)/'grid.html'
    pack(src,path)
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport=dict(width=1280,height=720))
    page.goto(path.as_uri())
    page.click('#start')
    tick=lambda: page.evaluate('tick()')
    grid=lambda: page.evaluate('readyGrid()')
    tick()
    first=grid()
    assert first['ready']
    # The crop includes the purple car, its shadow and the damp road.
    shot=lambda: page.screenshot(clip=dict(x=270,y=305,width=230,height=134))
    reference=shot()
    for n in range(5):
        assert page.locator('#signals i:visible').count()==2*(n+1)
        assert grid()==first and shot()==reference
        for _ in range(5):
            tick()
    page.click('#pause')
    tick()
    assert grid()==first
    page.click('#resume')
    page.keyboard.press('c')
    tick()
    assert grid()['draw']>first['draw']
    page.keyboard.press('c')
    tick()
    assert shot()==reference
    for _ in range(4):
        tick()
    assert not grid()['ready'] and page.is_hidden('#signals')
    page.click('#pause')
    page.click('#restart')
    tick()
    assert grid()['ready'] and shot()==reference
    for hz in (100,150,240):
        flips=page.evaluate('firstTurn',hz)
        print(hz,flips)
        assert max(flips)<15
    browser.close()
