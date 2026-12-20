# Batería de regresión (unos 15 minutos sin GPU): choques en tres localidades, GPS, que todas las misiones
# arranquen, tráfico, modo foto y memoria tras dos ciclos de teletransportes.
# Uso: python3 tools/tests/run_regression.py [URL] [calidad]
#   URL por defecto http://127.0.0.1:8766/index.html ; calidad: baja | equilibrada | alta
# Imprime líneas «parcial …» y al final una línea «RESULT {json}».
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _browser import launch, wait_menu

HERE = os.path.dirname(os.path.abspath(__file__))


async def main():
    url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8766/index.html'
    q = sys.argv[2] if len(sys.argv) > 2 else 'equilibrada'
    with_cars = '--coches' in sys.argv   # prueba de aceleración de cada coche (más lenta)
    async with async_playwright() as p:
        b = await launch(p)
        pg = await b.new_page(viewport={'width': 480, 'height': 270})
        logs = []
        pg.on('pageerror', lambda e: logs.append('PAGEERROR: ' + str(e)[:200]))
        pg.on('console', lambda m: logs.append(m.text[:200]) if m.type == 'error' else None)
        # ajustes aislados del perfil de prueba (no toca los de nadie)
        await pg.add_init_script(f"localStorage.setItem('mmd-settings', JSON.stringify({{v:3, quality:'{q}'}}))")
        await pg.goto(url)
        if not await wait_menu(pg):
            print('El juego no llegó al menú'); await b.close(); sys.exit(1)
        await pg.evaluate(f"window.__skipCars = {'false' if with_cars else 'true'}")
        await pg.evaluate(open(os.path.join(HERE, 'regress.js'), encoding='utf-8').read())
        for _ in range(140):
            await pg.wait_for_timeout(15000)
            r = await pg.evaluate("window.__reg ? 'done' : JSON.stringify(window.__regP)")
            if r == 'done':
                break
            print('parcial', r[:300], flush=True)
        result = await pg.evaluate("window.__reg")
        if not result:
            await b.close()
            sys.exit('Regresión incompleta: se agotó el tiempo de espera.')
        print('RESULT', json.dumps(result, ensure_ascii=False), flush=True)
        print('errores', [l for l in logs if 'GPU stall' not in l][:8])
        await b.close()
        if result['garage'] != {'chosen': 'brisa', 'changedBy': [], 'after': 'brisa'}:
            sys.exit('Falló la conservación del coche del garaje.')
        if len(result['wall']) != 3 or not all(d > 0 and hit > 0 for _, d, hit in result['wall']):
            sys.exit('Falta un impacto contra una fachada o el coche la atravesó.')

asyncio.run(main())
