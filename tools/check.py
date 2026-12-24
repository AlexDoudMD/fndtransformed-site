import asyncio, http.server, threading, pathlib, functools, sys, json
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent; DIST=ROOT/'dist'; SH=ROOT/'tools'/'shots'
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        p=path.split('?')[0].split('#')[0]
        if p=='/': p='/index.html'
        f=DIST/p.lstrip('/')
        if not f.exists() and (DIST/(p.lstrip('/')+'.html')).exists(): f=DIST/(p.lstrip('/')+'.html')
        return str(f)
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
PAGES=['','what-is-fnd','therapy','find-a-counselor','map','videos','join','thanks','clinicians','listing-thanks']
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        errs=[]
        for name,vp,scheme in [('m',{'width':390,'height':844},'light'),('d',{'width':1280,'height':900},'light'),('dk',{'width':390,'height':844},'dark')]:
            ctx=await b.new_context(viewport=vp,color_scheme=scheme); pg=await ctx.new_page()
            await pg.route('**/*', lambda r: r.abort() if ('fonts.g' in r.request.url or 'openstreetmap' in r.request.url) else r.continue_())
            pg.on('console', lambda m: errs.append((name,m.text)) if m.type=='error' and 'ERR_FAILED' not in m.text else None)
            pg.on('pageerror', lambda e: errs.append((name,str(e))))
            for p in PAGES:
                if name=='dk' and p not in ('','map','find-a-counselor'): continue
                await pg.goto('http://127.0.0.1:8765/'+p); await pg.wait_for_timeout(700 if p=='map' else 150)
                ov=await pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
                if ov>0: errs.append((name,p,'horizontal overflow',ov))
                await pg.screenshot(path=str(SH/f'{name}-{p or "home"}.png'),full_page=True)
            if name=='d':
                await pg.goto('http://127.0.0.1:8765/map'); await pg.wait_for_timeout(700)
                r={}
                r['all']=await pg.inner_text('#p-count'); r['pins']=await pg.locator('.leaflet-marker-icon.pin').count()
                await pg.select_option('#f-region','Spokane area'); await pg.check('#f-cbt'); await pg.select_option('#f-ins','molina')
                r['spokane cbt molina']=await pg.inner_text('#p-count'); r['names']=await pg.locator('.practice h3').all_inner_texts()
                await pg.locator('.practice .acts button').first.click(); await pg.wait_for_timeout(500)
                r['popup']=await pg.locator('.leaflet-popup-content').inner_text()
                await pg.screenshot(path=str(SH/'d-map-filtered.png'))
                print(json.dumps(r,indent=1))
            await ctx.close()
        # preview single file
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page()
        lf=(ROOT/'tools/node_modules/leaflet/dist/leaflet.js').read_text()
        async def rt(r):
            u=r.request.url
            if 'cdnjs' in u: await r.fulfill(body=lf,content_type='application/javascript')
            elif u.startswith('file:'): await r.continue_()
            else: await r.abort()
        await pg.route('**/*',rt)
        pg.on('pageerror', lambda e: errs.append(('prev',str(e))))
        await pg.goto('file://'+str(ROOT/'preview/index.html')); await pg.wait_for_timeout(300)
        out={}
        for h in ['home','map','the-two-questions','request','get-listed','three-pictures-that-help']:
            await pg.evaluate(f"location.hash='{h}'"); await pg.wait_for_timeout(500)
            out[h]=await pg.evaluate("[document.querySelector('section.page:not([hidden])').id, Math.round(scrollY), document.title]")
        await pg.evaluate("location.hash='map'"); await pg.wait_for_timeout(600)
        out['prev pins']=await pg.locator('.leaflet-marker-icon.pin').count()
        await pg.screenshot(path=str(SH/'prev-map.png'))
        await pg.evaluate("location.hash='join'"); await pg.wait_for_timeout(200)
        await pg.fill('#first','A'); await pg.fill('#email','a@b.co'); await pg.fill('#sig','A B')
        for c in ['agree-read','agree-not-medical','agree-privacy','agree-email','agree-adult']: await pg.check('#'+c)
        await pg.click('#join-form button[type=submit]'); out['form']=await pg.inner_text('#join-form .form-msg')
        print(json.dumps(out,indent=1)); print('ERRORS',errs)
        await b.close()
asyncio.run(main())
