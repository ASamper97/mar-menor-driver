# Captura del Brisa (Blender) junto a un coche CC BY en el juego (brisa_g1.png, brisa_g2.png).
# Uso: python3 tools/tests/comparar_brisa.py [URL]
import asyncio, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _browser import launch, wait_menu
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8766/index.html'


async def main():
    async with async_playwright() as p:
        b = await launch(p)
        pg = await b.new_page(viewport={'width':1280,'height':720}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.goto(URL)
        await wait_menu(pg)
        print(await pg.evaluate("""(async()=>{const g=__game, sl=ms=>new Promise(r=>setTimeout(r,ms));
          const m=await import('./src/car.js'); g.play(); g.sky.hour=11; g.sky.timeSpeed=0;
          g.setCar(m.CARS.find(c=>c.id==='brisa')); g.spawnAt(13700,8110); await sl(8000); for(let i=0;i<40&&g.world.pending>0;i++) await sl(1000);
          const p=g.player; const v=new m.Vehicle(m.CARS[0], g.world); g.scene.add(v.mesh); v.place(p.pos.x+p.forward.y*2.6, p.pos.z-p.forward.x*2.6, p.heading); v.sync?.(0.016);
          g.leftCars.push(v); g.camMode=0; g.orbit=2.4; g.orbitT=1000; await sl(6000); return [p.spec.id, !!p.mesh];})()"""))
        await pg.screenshot(path='brisa_g1.png')
        await pg.evaluate("__game.orbit=0.7; __game.orbitT=1000"); await pg.wait_for_timeout(5000); await pg.screenshot(path='brisa_g2.png')
        print('errs', errs[:5]); await b.close()
asyncio.run(main())
