"""Feature checks for the tools, comfort controls and self-hosted assets. Run: python3 tools/check2.py"""
import asyncio, http.server, threading, pathlib, json
from playwright.async_api import async_playwright
ROOT=pathlib.Path(__file__).resolve().parent.parent; DIST=ROOT/'dist'; SH=ROOT/'tools'/'shots'; SH.mkdir(exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,path):
        p=path.split('?')[0].split('#')[0]
        if p=='/': p='/index.html'
        f=DIST/p.lstrip('/')
        if not f.exists() and (DIST/(p.lstrip('/')+'.html')).exists(): f=DIST/(p.lstrip('/')+'.html')
        return str(f)
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8770),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
U='http://127.0.0.1:8770/'
PAGES=['','path','care-team','what-is-fnd','explain','episode-plan','therapy','find-a-counselor','my-list','map','videos','handout','privacy','therapists','ed','signs','residents','for-my-counselor','join','clinicians','thanks','listing-thanks']
async def main():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        errs=[]; r={}; ext=set()
        for name,vp in [('m',{'width':390,'height':844}),('d',{'width':1280,'height':900})]:
            ctx=await b.new_context(viewport=vp); pg=await ctx.new_page()
            async def route(x):
                u=x.request.url
                if not u.startswith(U): ext.add(u.split('/')[2]); await x.abort()
                else: await x.continue_()
            await pg.route('**/*', route)
            pg.on('console', lambda m: errs.append((name,m.text)) if m.type=='error' and 'ERR_FAILED' not in m.text else None)
            pg.on('pageerror', lambda e: errs.append((name,str(e))))
            pg.on('response', lambda resp: errs.append((name,'404',resp.url)) if resp.status>=400 else None)
            for calm in (False, True):
                for p in PAGES:
                    await pg.goto(U+p); await pg.wait_for_timeout(600 if p=='map' else 120)
                    ov=await pg.evaluate('document.documentElement.scrollWidth-document.documentElement.clientWidth')
                    if ov>0: errs.append((name,p,'calm' if calm else '', 'overflow',ov))
                    if not calm: await pg.screenshot(path=str(SH/f'{name}-{p or "home"}.png'),full_page=True)
                if not calm:
                    await pg.goto(U); await pg.locator('[data-calm-toggle]').click()
            await pg.goto(U); await pg.locator('[data-calm-toggle]').click()
            if name=='m':
                r['fonts']=await pg.evaluate("document.fonts.ready.then(()=>[document.fonts.check('600 20px Fraunces'),document.fonts.check('400 18px \"Atkinson Hyperlegible Next\"'),document.fonts.check('700 18px \"Atkinson Hyperlegible Next\"')])")
                await pg.goto(U+'map'); await pg.wait_for_timeout(700)
                r['map']=[await pg.inner_text('#p-count'), await pg.locator('.leaflet-marker-icon.pin').count(), await pg.locator('.practice .unconf').count(), await pg.locator('.practice .unconf a').first.get_attribute('href')]
                # explain
                await pg.goto(U+'explain')
                await pg.fill('#e-them','Dana'); await pg.fill('#e-me','Sam'); await pg.fill('#e-help','A quiet desk.\nShort breaks.')
                txt=await pg.inner_text('#letter'); r['letter']=[('Dear Dana' in txt), ('What helps me most from you: A quiet desk.' in txt), ('Believing me' in txt), ('job' not in txt and 'clinician for a note' not in txt), ('For me, it looks like' not in txt)]
                await pg.context.grant_permissions(['clipboard-read','clipboard-write'])
                await pg.locator('[data-copy=letter]').click(); await pg.wait_for_timeout(200)
                clip=await pg.evaluate('navigator.clipboard.readText()'); r['clipboard']=[len(clip), 'Believing' in clip, clip[:30]]
                await pg.reload(); r['letter persists']=[await pg.input_value('#e-them'), 'Dear Dana' in await pg.inner_text('#letter')]
                await pg.evaluate("localStorage.setItem('fnd-explain', JSON.stringify({aud:'work',them:'Old'}))"); await pg.reload(); r['old saved work choice still shows family letter']='Believing me' in await pg.inner_text('#letter')
                await pg.locator('[data-clear=explain]').click(); r['letter cleared']=[await pg.input_value('#e-them'), 'Dear ______' in await pg.inner_text('#letter')]
                # plan
                await pg.goto(U+'episode-plan'); t0=await pg.inner_text('.plan')
                r['plan empty']=['What helps' not in t0.replace('WHAT HELPS','What helps') , 'call 911' in t0]
                await pg.fill('#p-name','Sam Lee'); await pg.fill('#p-helps','Dim lights\nSpeak calmly'); await pg.fill('#p-contact','Dana 509-555-0100'); await pg.fill('#p-looks','<b>x</b> shaking')
                r['plan']=[ 'Episode plan for Sam Lee' in await pg.inner_text('.plan'), 'Dim lights' in await pg.inner_text('.plan'), '<b>x</b>' in await pg.inner_text('.plan'), await pg.locator('.plan b').count(), 'Dana 509' in await pg.inner_text('.wallet')]
                await pg.emulate_media(media='print'); await pg.screenshot(path=str(SH/'print-plan.png'),full_page=True)
                r['print hides form']=not await pg.locator('.tool-form').is_visible()
                await pg.emulate_media(media='screen'); await pg.locator('[data-clear=plan]').click()
                # tracker
                await pg.goto(U+'my-list'); await pg.fill('#t-name','Awasha Counseling'); await pg.locator('[data-tracker-form] button').click()
                await pg.fill('#t-name','Revive'); await pg.select_option('#t-how','Emailed'); await pg.locator('[data-tracker-form] button').click()
                await pg.select_option('#t-status-0','Yes: appointment booked')
                r['tracker']=[await pg.inner_text('[data-tracker-status]'), await pg.locator('.tracker .practice').count(), await pg.inner_text('.tracker .where >> nth=0')]
                await pg.reload(); r['tracker persists']=await pg.locator('.tracker .practice').count()
                await pg.locator('.tracker button >> nth=0').click(); n1=await pg.locator('.tracker .practice').count()
                await pg.locator('[data-tracker-clear]').click(); r['tracker remove/clear']=[n1, await pg.locator('.tracker .practice').count(), await pg.locator('[data-tracker-empty]').is_visible()]
                # zip
                await pg.goto(U+'find-a-counselor'); await pg.fill('#zip','9920'); await pg.locator('[data-zip] button').click(); bad=await pg.inner_text('[data-zip-msg]')
                await pg.fill('#zip','99201')
                async with pg.context.expect_page() as np: await pg.locator('[data-zip] button').click()
                newp=await np.value; r['zip']=[bad, newp.url]; await newp.close()
                # handout
                await pg.goto(U+'handout'); await pg.emulate_media(media='print'); await pg.locator('.qr').screenshot(path=str(SH/'qr.png')); await pg.screenshot(path=str(SH/'print-handout.png'),full_page=True)
            await ctx.close()
        # preview file
        ctx=await b.new_context(viewport={'width':390,'height':844}); pg=await ctx.new_page(); pe=[]
        pg.on('pageerror', lambda e: pe.append(str(e)))
        await pg.route('**/*', lambda x: x.abort() if x.request.url.startswith('http') else x.continue_())
        base='file://'+str((ROOT/'preview'/'index.html').resolve())
        vis={}
        for h in ['home','path','explain','episode-plan','my-list','handout','privacy']:
            await pg.goto(base+'#'+h); await pg.wait_for_timeout(250); vis[h]=await pg.locator(f'section#{h}').is_visible()
        await pg.goto(base+'#explain'); await pg.wait_for_timeout(250); await pg.fill('#e-them','Kim'); vis['preview letter']='Dear Kim' in await pg.inner_text('#letter')
        r['preview']=vis; r['preview errors']=pe
        r['outside hosts requested']=sorted(ext)
        print(json.dumps(r,indent=1)); print('ERRORS',errs)
        await b.close()
asyncio.run(main())
