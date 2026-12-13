from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as p:
 out=Path(tmp)
 browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(locale='zh-CN',viewport={'width':1440,'height':810})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 def snap(name):
  page.wait_for_timeout(270)
  page.screenshot(path=out/f'paint_{name}.jpg',quality=95)
 page.goto(Path('index.html').resolve().as_uri())
 page.wait_for_selector('#garage:enabled')
 snap('home')
 page.click('#garage')
 chips=page.locator('#swatches button')
 assert chips.count()==6
 for i in range(6):
  chips.nth(i).click()
  assert chips.nth(i).get_attribute('aria-pressed')=='true'
  snap(str(i))
 page.mouse.move(620,350)
 page.mouse.down()
 page.mouse.move(555,388,steps=6)
 page.mouse.up()
 page.keyboard.press('ArrowRight')
 assert page.inner_text('#designName')=='经典红'
 page.keyboard.press('ArrowLeft')
 page.keyboard.press('Escape')
 page.click('#garage')
 assert page.inner_text('#designName')=='经典红'
 chips.nth(2).click()
 page.click('#applyPaint')
 snap('white')
 page.reload()
 page.click('#garage')
 assert page.inner_text('#designName')=='冰川白'
 page.fill('#basePaint','#f86403')
 page.fill('#trimPaint','#15326d')
 page.click('#swap')
 assert page.input_value('#basePaint')=='#15326d'
 assert page.input_value('#trimPaint')=='#f86403'
 page.locator('#patterns button').nth(1).click()
 page.click('#applyPaint')
 page.reload()
 page.click('#garage')
 assert page.inner_text('#designName')=='自定义'
 assert page.input_value('#trimPaint')=='#f86403'
 assert page.locator('#patterns button[aria-pressed=true]').inner_text()=='双线'
 snap('custom')
 chips.nth(1).click()
 page.click('#discard')
 page.click('#inspect')
 snap('show')
 page.click('#close')
 page.click('#play')
 page.wait_for_timeout(530)
 snap('play')
 page.click('#endTour')
 page.click('#garage')
 chips.nth(3).click()
 page.click('#applyPaint')
 page.click('#start')
 snap('race')
 page.keyboard.press('Escape')
 page.click('#back')
 for w,h in [(390,844),(844,390),(320,568),(1024,640)]:
  page.set_viewport_size({'width':w,'height':h})
  snap('home'+str(w))
  page.click('#garage')
  snap('editor'+str(w))
  assert page.evaluate("document.querySelector('#paintTray').scrollWidth<=document.querySelector('#paintTray').clientWidth")
  chips.first.click()
  page.click('#discard')
 page.click('#garage')
 assert page.inner_text('#designName')=='极光蓝'
 chips.first.click()
 page.click('#applyPaint')
 page.reload()
 page.click('#garage')
 assert page.inner_text('#designName')=='经典红'
 browser.close()
 assert not errors,errors
 print('Livery tests passed')
