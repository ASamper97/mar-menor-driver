# Capturas del protagonista a pie: de espaldas andando, de lado, corriendo y de frente (w_*.png).
# Uso: python3 tools/tests/capturas_protagonista.py [URL]
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _browser import launch, wait_menu
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8766/index.html'


async def main():
    async with async_playwright() as p:
        b = await launch(p)
        pg = await b.new_page(viewport={'width':960,'height':540}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL)
        await wait_menu(pg)
        print(await pg.evaluate("""(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms));
          g.play(); g.sky.hour=17.5; g.sky.timeSpeed=0; g.spawnAt(-11565,11002); await sl(9000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
          g.toggleFoot(); g.gatherObstacles(); const W=g.walker; for(let i=0;i<20;i++) W.step(0.05,{fwd:0,turn:1,run:false},0,g.obstacles); return [!!W.model, Object.keys(W.acts||{})];})()"""))
        await pg.keyboard.down('KeyW'); await pg.wait_for_timeout(6000)
        await pg.screenshot(path='w_back.png')
        await pg.evaluate("__game.orbit=1.9; __game.orbitT=1000")
        await pg.wait_for_timeout(4000); await pg.screenshot(path='w_side.png')
        await pg.keyboard.down('ShiftLeft'); await pg.wait_for_timeout(5000); await pg.screenshot(path='w_run.png')
        await pg.keyboard.up('ShiftLeft'); await pg.keyboard.up('KeyW')
        await pg.evaluate("__game.orbit=3.1; __game.orbitT=1000"); await pg.wait_for_timeout(5000); await pg.screenshot(path='w_front.png')
        print('errs', errs[:5]); await b.close()
asyncio.run(main())
