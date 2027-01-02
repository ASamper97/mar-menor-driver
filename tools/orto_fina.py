#!/usr/bin/env python3
"""
Ortofoto fina (0,49 m por píxel) de los cascos: un JPEG de 1024 px por trozo de 500 m del juego, en data/orto/.

    python3 tools/orto_fina.py sanjavier [...]     # descarga los trozos del casco y los apunta en data/pueblos/<id>.json

Quita las sombras de edificios y árboles que la foto lleva dentro: el juego ya pone las suyas, según la hora.
Fuente: PNOA cedido por © Instituto Geográfico Nacional de España (CC BY 4.0), servicio WMS de máxima actualidad.
"""
import io, json, math, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = lambda *f: os.path.join(RAIZ, 'data', *f)
T, RES = 500, 1024
W = json.load(open(D('world.json'))); LA0, LO0 = W['origin']; X0, Z0 = W['bounds'][0]; KX, KZ = 111320 * math.cos(math.radians(LA0)), 110574
B = W['buildings']; n = np.array(B['n']); off = np.r_[0, np.cumsum(n)]; q = np.array(B['p'], float).reshape(-1, 2); cs = np.cumsum(q, 0)
b0 = np.zeros((len(n), 2)); b0[1:] = cs[off[1:-1] - 1]; P = (cs - np.repeat(b0, n, 0)) / 10; C = np.c_[np.add.reduceat(P[:, 0], off[:-1]) / n, np.add.reduceat(P[:, 1], off[:-1]) / n]


def baja(i, j):
    c = os.path.join(os.environ.get('TMPDIR', '/tmp'), f'pnoa_{i}_{j}.jpg')
    if os.path.exists(c): return Image.open(c).convert('RGB')
    x, z = X0 + i * T, Z0 + j * T; f = lambda x, z: (LO0 + x / KX, LA0 - z / KZ); (o1, a1), (o2, a2) = f(x, z + T), f(x + T, z)
    u = ('https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=CRS:84'
         f'&BBOX={o1:.7f},{a1:.7f},{o2:.7f},{a2:.7f}&WIDTH={RES}&HEIGHT={RES}&FORMAT=image/jpeg')
    for _ in range(3):
        r = subprocess.run(['curl', '-s', '--max-time', '40', '-A', 'mapa-juego/1.0', u], capture_output=True).stdout
        if r[:2] == b'\xff\xd8': open(c, 'wb').write(r); return Image.open(io.BytesIO(r)).convert('RGB')
    raise SystemExit(f'sin ortofoto en {i}_{j}: {r[:200]}')


def sin_sombras(im, i, j):
    a = np.asarray(im, float) / 255; v = a ** 2.2; x, z = X0 + i * T, Z0 + j * T; k = RES / T
    m = Image.new('L', im.size); d = ImageDraw.Draw(m)
    for b in np.where((np.abs(C[:, 0] - x - T / 2) < T / 2 + 60) & (np.abs(C[:, 1] - z - T / 2) < T / 2 + 60))[0]: d.polygon([((p[0] - x) * k, (p[1] - z) * k) for p in P[off[b]:off[b + 1]]], fill=255)
    suelo = np.asarray(m) < 128; L = v @ [0.2126, 0.7152, 0.0722]; g = lambda w, s: nd.gaussian_filter(w.astype(float), s)
    media = g(L * suelo, 24) / np.maximum(g(suelo, 24), 1e-3); planta = (v[..., 1] > v[..., 0] * 1.06) & (v[..., 1] > v[..., 2] * 1.12)
    som = suelo & ~planta & (L < 0.62 * media) & (L < 0.13); som = nd.binary_opening(som, iterations=1); som = nd.binary_closing(som, iterations=2)
    luz = suelo & ~nd.binary_dilation(som, iterations=3) & ~planta; w = np.clip(g(nd.binary_dilation(som, iterations=2), 1.0), 0, 1)[..., None]; s = 16   # la penumbra también
    ob = np.stack([g(v[..., c] * luz, s) for c in range(3)], -1) / np.maximum(g(luz, s), 1e-3)[..., None]
    me = g(L * som, 5) / np.maximum(g(som, 5), 1e-3); tex = np.clip(L / np.maximum(me, 1e-3), 0.62, 1.35)[..., None]   # tono del suelo iluminado de alrededor con el grano de la zona en sombra
    hay = np.clip(g(luz, s) * 30, 0, 1)[..., None]; r = v * (1 - w * hay) + ob * tex * 0.94 * w * hay
    # los coches aparcados los pone el juego donde están (data/real.json): aquí se borran del suelo con el tono de alrededor
    R = json.load(open(D('real.json'))).get(f'{i}_{j}') if os.path.exists(D('real.json')) else None
    if R and R['coches']:
        m = Image.new('L', im.size); d = ImageDraw.Draw(m); e = np.array(R['coches'], float).reshape(-1, 3)
        for x, y, t in e: c, s = math.cos(math.radians(t)), math.sin(math.radians(t)); d.polygon([((x + c * u - s * w) * k, (y + s * u + c * w) * k) for u, w in ((-3.1, -1.6), (3.1, -1.6), (3.1, 1.6), (-3.1, 1.6))], fill=255)
        co = np.asarray(m) > 128; li = suelo & ~co; B_ = np.stack([g(r[..., c] * li, 7) for c in range(3)], -1) / np.maximum(g(li, 7), 1e-3)[..., None]; gr = np.random.RandomState(1).normal(1, .035, co.shape)[..., None]; w = np.clip(g(co, 1.), 0, 1)[..., None]; r = r * (1 - w) + B_ * gr * w
    return Image.fromarray((np.clip(r, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)), som.mean()


def pueblo(id):
    f = D('pueblos', id + '.json'); F = json.load(open(f)); cx, cz = F['centro']; R = F.get('radioOrto', 1000); q = np.floor((C - [X0, Z0]) / T).astype(int); cel = {}
    for (i, j) in q: cel[i, j] = cel.get((i, j), 0) + 1
    l = sorted((int(i), int(j)) for (i, j), c in cel.items() if c > 25 and math.hypot(X0 + (i + .5) * T - cx, Z0 + (j + .5) * T - cz) < R)
    if F.get('trozos'): l = [tuple(map(int, k.split('_'))) for k in F['trozos']]   # sitios sin casco (las plantas de residuos): los trozos van escritos en la ficha
    os.makedirs(D('orto'), exist_ok=True)
    def uno(ij):
        s = D('orto', f'{ij[0]}_{ij[1]}.jpg'); im, p = sin_sombras(baja(*ij), *ij); im.save(s, quality=80, optimize=True); return os.path.getsize(s), p
    with ThreadPoolExecutor(3) as e: r = list(e.map(uno, l))
    F = json.load(open(f)); F['orto'] = [f'{i}_{j}' for i, j in l]; guarda(f, F); print(id, len(l), 'trozos', sum(a for a, _ in r) // 1024, 'KB; en sombra', f'{np.mean([p for _, p in r]):.1%}')


def guarda(f, F):  # una clave por línea, y las listas largas con un elemento por línea
    j = lambda o: json.dumps(o, ensure_ascii=False)
    v = lambda o: j(o) if len(j(o)) < 160 or not isinstance(o, (list, dict)) else '[\n    ' + ',\n    '.join(j(a) for a in o) + ']' if isinstance(o, list) else '{\n    ' + ',\n    '.join(j(k) + ': ' + j(a) for k, a in o.items()) + '}'
    open(f, 'w').write('{\n  ' + ',\n  '.join(j(k) + ': ' + v(a) for k, a in F.items()) + '\n}\n')


if __name__ == '__main__':
    for a in sys.argv[1:]: pueblo(a)
