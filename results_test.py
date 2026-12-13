"""Check launch stability, repeated finishes and the local leaderboard."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from build import pack

src = Path('game.js').read_text(encoding='utf-8').replace('requestAnimationFrame(frame)', 'void 0') + """
window.launchTest=()=>{
 start()
 const grid=cars.slice(1).map(c=>c.root.position.clone())
 for(let i=0;i<490;i++){
  step(.01)
  cars.slice(1).forEach((c,j)=>{
   if(i<298 && c.root.position.distanceTo(grid[j])>1e-8)throw Error('Grid moved')
   if(Math.abs(c.x-c.lane)>1e-6 || Math.abs(c.heading)>1e-6)throw Error('Unstable launch')
  })
 }
}
window.finishTest=(t)=>{
 start();player.d=26+3*L;elapsed=t;lapTimes=[32,28,t-60]
 cameraUpdate(0);cockpit(0);display();pause(true);pause(true)
}
"""
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    path=Path(tmp)/'grid.html'
    pack(src,path)
    b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    page=b.new_page(locale='zh-CN')
    page.goto(path.as_uri())
    page.wait_for_selector('#start:enabled')
    page.evaluate('launchTest()')
    for total in (100,91,98,86.81):
        page.evaluate('finishTest',total)
    assert page.locator('#rows .entry').count()==4
    assert page.locator('#rows strong').all_text_contents()==['1:26.81','1:31.00','1:38.00','1:40.00']
    assert '#1' in page.inner_text('#standing')
    page.fill('#playerName',' WY 车手 ')
    page.press('#playerName','Enter')
    assert page.inner_text('.latest bdi')=='WY 车手'
    for w,h in [(1280,760),(320,568),(667,375)]:
        page.set_viewport_size(dict(width=w,height=h))
        assert page.evaluate("document.querySelector('#dialog').scrollWidth<=document.querySelector('#dialog').clientWidth")
        page.locator('#dialog').screenshot(path=Path(tmp)/f'grid-{w}.png')
    page.reload()
    page.click('#historyBtn')
    assert page.locator('#rows .entry').count()==4
    page.keyboard.press('Escape')
    assert not page.is_visible('#overlay')
    page.set_viewport_size(dict(width=1280,height=760))
    page.click('#historyBtn')
    assert page.input_value('#playerName')=='WY 车手'
    assert page.locator('#rows bdi').all_text_contents()==['WY 车手','游客','游客','游客']
    page.fill('#playerName','<b>小明</b>')
    page.click('#back')
    for t in (92,93,94,95,96,97,99):
        page.evaluate('finishTest',t)
    assert page.locator('#rows .entry').count()==10
    assert page.locator('#rows strong').last.inner_text()=='1:39.00'
    assert page.inner_text('.latest bdi')=='<b>小明</b>'
    page.evaluate('finishTest',110)
    assert '未进入' in page.inner_text('#standing')
    assert not page.locator('.latest').count()
    page.reload()
    page.click('#historyBtn')
    assert page.locator('#rows .entry').count()==10
    assert page.evaluate("JSON.parse(localStorage.getItem('wedulab.grid-rush.results.v1')).length")==10
    assert page.locator('#rows bdi').first.inner_text()=='WY 车手'
    b.close()
