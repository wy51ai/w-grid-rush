"""Exercise the deployed static files on a subpath without an external server."""
from collections import Counter
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory='.')) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
            page = browser.new_page(locale='zh-CN', viewport=dict(width=1280, height=720))
            errors, requests = [], []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('request', lambda req: requests.append(urlsplit(req.url).path)
                    if req.url.startswith('http') else None)
            page.on('response', lambda res: errors.append((res.status, res.url))
                    if res.status >= 400 else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/dist/')
            page.wait_for_selector('#start:enabled')
            assert not page.locator('#poster').count()
            assert not any(f.endswith('.mp3') for f in requests)
            assert sum(f.endswith('.bin') for f in requests) == 3
            assert all(n == 1 for n in Counter(requests).values()), requests
            total = sum(Path(f.lstrip('/')).stat().st_size for f in requests if f != '/dist/')
            print('Cold load (uncompressed HTTP bytes):', total + Path('dist/index.html').stat().st_size)
            page.click('#start')
            page.wait_for_function("document.querySelector('#count').textContent !== ''")
            page.wait_for_function("performance.getEntriesByType('resource').some(r=>r.name.includes('bgm_race'))")
            page.keyboard.press('Escape')
            page.click('#back')
            page.click('#inspect')
            page.locator('[data-angle]').nth(3).click()
            page.click('#close')
            page.reload()
            page.wait_for_selector('#start:enabled')
            cached = page.evaluate("""performance.getEntriesByType('resource')
                .filter(r=>r.name.includes('/assets/') && !r.name.endsWith('.mp3'))
                .reduce((n,r)=>n+r.transferSize,0)""")
            print('Reload asset transfer (incl. headers):', cached)
            assert cached < total * .1
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
