"""Check the browser-selected UI and touch layouts in the shipping HTML."""
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 errors=[]
 for locale in ['zh-TW','en-US','fr-FR']:
  zh=locale.startswith('zh')
  page=browser.new_page(locale=locale,viewport={'width':1360,'height':800})
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('console',lambda m:errors.append(m.text[:400]) if m.type=='error' else None)
  page.goto(Path('index.html').resolve().as_uri())
  page.wait_for_selector('#start:enabled')
  assert page.title()=='Grid Rush'
  assert page.inner_text('#logo')=='WEDULAB'
  assert page.get_attribute('html','lang')==('zh-CN' if zh else 'en')
  assert page.inner_text('#startLabel')==('开始比赛' if zh else 'Start race')
  if locale=='fr-FR':
   page.close()
   continue
  page.click('#orbitHold')
  assert page.get_attribute('#orbitHold','aria-label')==('继续环绕' if zh else 'Resume orbit')
  page.click('#garage')
  assert page.inner_text('#designName')==('经典红' if zh else 'Crimson')
  page.click('#discard')
  page.click('#play')
  page.click('#hold')
  assert page.inner_text('#holdText')==('继续' if zh else 'Resume')
  page.click('#endTour')
  if not zh:
   assert not page.evaluate(r"""() => Array.from(document.querySelectorAll('[title],[aria-label],button,label,span,h2,title')).filter(el=>/\p{Script=Han}/u.test([el.title,el.ariaLabel,el.textContent].join(''))).map(el=>el.outerHTML)""")
  for w,h in [(320,568),(390,844),(667,375),(844,390)]:
   page.set_viewport_size(dict(width=w,height=h))
   logo=page.locator('#logo').bounding_box()
   assert logo['x']+logo['width']<page.locator('#homeTools').bounding_box()['x'],(locale,w)
   page.click('#start')
   page.wait_for_selector('#velocity:not(:empty)')
   for selector in ['#speed','#map']:
    box=page.locator(selector).bounding_box()
    assert box['y']+box['height']<page.locator('#touch').bounding_box()['y'],(locale,w,selector)
   page.click('#pause')
   assert page.inner_text('#title')==('比赛暂停' if zh else 'Race paused')
   page.click('#back')
  page.close()
 browser.close()
 assert not errors,errors
 print('Locale and touch layout tests passed')
