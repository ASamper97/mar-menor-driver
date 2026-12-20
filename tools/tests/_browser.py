# Arranque común del navegador de pruebas (Chromium con SwiftShader: renderizado por software, sin GPU).
import os

ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
        '--enable-precise-memory-info', '--js-flags=--expose-gc']


async def launch(p):
    """Usa el Chrome indicado en la variable CHROME, o el Chromium que instala Playwright."""
    exe = os.environ.get('CHROME')
    kw = {'args': ARGS}
    if exe:
        kw['executable_path'] = exe
    return await p.chromium.launch(**kw)


async def wait_menu(pg, secs=150):
    for _ in range(secs):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("window.__game && window.__game.state=='menu'"):
            return True
    return False
