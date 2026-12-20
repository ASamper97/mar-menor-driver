# Ejecuta un escenario de prueba (un .js de scenarios/) dentro del juego y guarda una captura.
# Uso: python3 tools/tests/run_scenario.py scenarios/07_caida_al_agua.js [URL] [captura.png]
# Imprime «>> {json}» con lo que devuelve el escenario y «errs [...]» con los errores de la página.
# El escenario 08 (radio) deja audio en window.__wav: se guarda como radio0.pcm, radio1.pcm… (PCM 16 bits, 22.050 Hz,
# mono). Para escucharlo: ffmpeg -f s16le -ar 22050 -ac 1 -i radio0.pcm radio0.mp3
import asyncio, base64, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _browser import launch, wait_menu

HERE = os.path.dirname(os.path.abspath(__file__))


async def main():
    if len(sys.argv) < 2:
        print(__doc__ or 'falta el escenario'); sys.exit(2)
    path = sys.argv[1] if os.path.exists(sys.argv[1]) else os.path.join(HERE, sys.argv[1])
    url = sys.argv[2] if len(sys.argv) > 2 else 'http://127.0.0.1:8766/index.html'
    shot = sys.argv[3] if len(sys.argv) > 3 else 'escenario.png'
    async with async_playwright() as p:
        b = await launch(p)
        pg = await b.new_page(viewport={'width': 960, 'height': 540}); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
        await pg.goto(url)
        if not await wait_menu(pg):
            print('El juego no llegó al menú'); await b.close(); sys.exit(1)
        r = await pg.evaluate(open(path, encoding='utf-8').read())
        print('>>', json.dumps(r, ensure_ascii=False))
        await pg.screenshot(path=shot)
        wav = await pg.evaluate('window.__wav || null')
        for i, x in enumerate(wav or []):
            open(f'radio{i}.pcm', 'wb').write(base64.b64decode(x))
        print('errs', errs[:6]); await b.close()

asyncio.run(main())
