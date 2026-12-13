"""Exercise the offline HTML in desktop and touch viewports."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as pw:
 out=Path(tmp)
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1440,'height':850},has_touch=True)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
 page.goto(Path('index.html').resolve().as_uri())
 def snap(name):
  page.mouse.move(50,180)
  page.wait_for_timeout(380)
  return page.screenshot(path=out/f'camera-{name}.jpg',quality=94)
 def drag(button,dx,dy):
  page.mouse.move(712,412)
  page.mouse.down(button=button)
  page.mouse.move(712+dx,412+dy,steps=6)
  page.mouse.up(button=button)
 page.click('#inspect')
 original=snap('straight')
 drag('left',-135,65)
 rotated=snap('orbit')
 assert original!=rotated
 drag('right',95,-45)
 assert snap('pan')!=rotated
 page.mouse.wheel(0,-330)
 assert snap('zoom')!=rotated
 page.click('#resetView')
 assert original==snap('reset')
 page.click('#switchSpot')
 trees=snap('trees')
 assert original!=trees
 page.click('[data-tool="free"]')
 drag('left',-56,-76)
 sky=snap('sky')
 page.keyboard.down('d')
 page.wait_for_timeout(520)
 page.keyboard.up('d')
 assert sky!=snap('moved')
 page.keyboard.press('r')
 assert trees==snap('back')
 page.click('#switchSpot')
 assert original==snap('returned')
 page.click('[data-tool="free"]')
 drag('left',-100,-50)
 snap('pits')
 page.keyboard.press('Escape')
 assert page.is_visible('#garage')
 page.set_viewport_size({'width':375,'height':812})
 page.click('#inspect')
 phone=snap('phone')
 cdp=page.context.new_cdp_session(page)
 def touch(event,coords):
  cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(coords)]})
 touch('touchStart',[(132,400),(245,390)])
 touch('touchMove',[(98,370),(274,340)])
 touch('touchEnd',[])
 assert phone!=snap('touch')
 for button in ['[data-tool="pan"]','#resetView','#switchSpot','#close']:
  box=page.locator(button).bounding_box()
  assert box['x']>=0 and box['x']+box['width']<=375
  page.tap(button)
 assert page.is_visible('#start')
 browser.close()
 assert not errors,errors
 print('Camera tests passed')
