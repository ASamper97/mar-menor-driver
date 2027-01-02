#!/usr/bin/env python3
"""
Taller de fichas de pueblo (data/pueblos/<id>.json). Método completo en docs/PUEBLOS.md.

    python3 tools/pueblo.py plano <salida.jpg> <x> <z> <medio lado en m> [px]   # PNOA con los edificios numerados y las calles
    python3 tools/pueblo.py edificio <índice> ...                               # planta, altura, uso y posición de un edificio
    python3 tools/pueblo.py coord <lat> <lon> | <x> <z> ll                      # entre grados y metros del juego
    python3 tools/pueblo.py lugares <id>                                        # apunta en la ficha las obras assets/models/lugar_<obra>.glb de su lista
    python3 tools/pueblo.py plazas <id> [...]                                   # construye las plazas a la altura de la acera (data/pueblos/losas/<id>.json)
    python3 tools/pueblo.py copas <id> [...]                                    # mide en la foto aérea el diámetro de copa de cada árbol de la ficha y apunta su porte
    python3 tools/pueblo.py revisa [id ...]                                     # comprueba las fichas
"""
import glob, json, math, os, re, struct, subprocess, sys
import numpy as np
from orto_fina import W, B, P, C, off, n, KX, KZ, LA0, LO0, X0, Z0, D, guarda, RAIZ
from PIL import Image, ImageDraw

R = W['roads']; rn = np.array(R['n']); ro = np.r_[0, np.cumsum(rn)]; c = np.cumsum(np.array(R['p'], float).reshape(-1, 2), 0); rb = np.zeros((len(rn), 2)); rb[1:] = c[ro[1:-1] - 1]; RP = (c - np.repeat(rb, rn, 0)) / 10
N, RK, BK = W['names'], W['roadKinds'], W['buildingKinds']; poly = lambda i: P[off[i]:off[i + 1]]
CONDUCE = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'trunk', 'road', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link'}


def plano(out, cx, cz, m, px=1400):
    cx, cz, m, px = float(cx), float(cz), float(m), int(px); f = lambda x, z: (LO0 + x / KX, LA0 - z / KZ); (o1, a1), (o2, a2) = f(cx - m, cz + m), f(cx + m, cz - m); t = out + '.pnoa.jpg'
    subprocess.run(['curl', '-s', '--max-time', '40', '-A', 'mapa-juego/1.0', '-o', t, 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=CRS:84'
                    f'&BBOX={o1},{a1},{o2},{a2}&WIDTH={px}&HEIGHT={px}&FORMAT=image/jpeg'])
    im = Image.open(t).convert('RGB'); d = ImageDraw.Draw(im); g = lambda p: ((p[0] - cx + m) / 2 / m * px, (p[1] - cz + m) / 2 / m * px); vis = set()
    for i in np.where((abs(C[:, 0] - cx) < m) & (abs(C[:, 1] - cz) < m))[0]:
        q = poly(i); d.line([g(v) for v in (*q, q[0])], fill=(255, 230, 0)); d.text(g(C[i]), f"{i}\n{B['h'][i] / 10:g}", fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0), anchor='mm')
    for i in range(len(rn)):
        q = RP[ro[i]:ro[i + 1]]
        for a, b in zip(q, q[1:]):
            if min(abs(a[0] - cx), abs(b[0] - cx)) < m and min(abs(a[1] - cz), abs(b[1] - cz)) < m:
                d.line([g(a), g(b)], fill=(0, 220, 255), width=2); nm = N[R['name'][i]]; k = nm, round(a[0] / 60), round(a[1] / 60)
                if nm and k not in vis: vis.add(k); d.text(g((a + b) / 2), nm, fill=(0, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
    paso = 10 if m <= 60 else 25 if m <= 150 else 50   # rejilla de coordenadas del juego en los bordes
    for e in range(2):
        for v in range(math.ceil(((cx, cz)[e] - m) / paso) * paso, int((cx, cz)[e] + m), paso): p = g((v, cz - m) if e == 0 else (cx - m, v)); d.text((p[0], p[1]), str(v), fill=(255, 120, 255), stroke_width=1, stroke_fill=(0, 0, 0))
    im.save(out, quality=88)


def edificio(*l):
    for i in map(int, l): q = poly(i); print(i, 'centro', C[i].round(1).tolist(), 'alto', B['h'][i] / 10, BK[B['kind'][i]], N[B['name'][i]] or '', '\n  planta', q.round(1).tolist())


def lugares(id):
    f = D('pueblos', id + '.json'); F = json.load(open(f)); r = {}
    for g in sorted(glob.glob(os.path.join(RAIZ, 'assets/models/lugar_*.glb'))):
        k = os.path.basename(g)[6:-4]
        if k != id and not k.startswith(id + '_'): continue
        b = open(g, 'rb').read(); e = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])['meshes'][0]['extras']; r[k] = {q: e[q] for q in ('edificio', 'quita', 'ancla') if q in e}
    F['lugares'] = r; guarda(f, F); print(id, list(r))


def plazas(*ids):
    """Losa de cada plaza de la ficha: su contorno sin calzadas ni edificios. Las aceras que caían dentro se recortan para que no quede escalón."""
    import shapely
    from shapely.geometry import LineString, Polygon, box
    A = json.load(open(D('sidewalks.json')))['chunks']; G = 0.1; os.makedirs(D('pueblos', 'losas'), exist_ok=True)
    dec = lambda r: np.cumsum(np.array(r, float).reshape(-1, 2), 0) / 10
    def cod(p): q = np.round(np.array(p.coords)[:-1] * 10).astype(int); return np.diff(q, axis=0, prepend=[[0, 0]]).ravel().tolist()
    def sup(g): return shapely.union_all([q for q in shapely.get_parts(g) if q.geom_type == 'Polygon'])   # al recortar salen también líneas y puntos sueltos
    dif = lambda a, b: sup(shapely.difference(sup(a), sup(b), grid_size=G))
    partes = lambda g: [[cod(q.exterior), *(cod(h) for h in q.interiors)] for q in shapely.get_parts(g) if q.geom_type == 'Polygon' and q.area > 0.4]
    FI = [Polygon(np.array(p).reshape(-1, 2) / 10).buffer(0) for p in json.load(open(D('marcas.json'))).get('firmes', [])] if os.path.exists(D('marcas.json')) else []
    for id in ids:
        F = json.load(open(D('pueblos', id + '.json'))); s = open(os.path.join(RAIZ, 'src/pueblos.js')).read(); terr = set(re.findall(r"^  (\w+): .*patron: 'terrizo'", s, re.M)) | {k for k, t in F.get('tipos', {}).items() if t.get('patron') == 'terrizo'}; out = {}
        Z = [(i, shapely.set_precision(Polygon(z['poly']).buffer(0), G)) for i, z in enumerate(F.get('pavimentos', [])) if z.get('losa', z['tipo'] not in terr)]
        for i, z in Z:
            x0, z0, x1, z1 = z.bounds; near = np.where((C[:, 0] > x0 - 60) & (C[:, 0] < x1 + 60) & (C[:, 1] > z0 - 60) & (C[:, 1] < z1 + 60))[0]; quita = [Polygon(poly(b)).buffer(0) for b in near if n[b] > 2]
            for r in range(len(rn)):
                q = RP[ro[r]:ro[r + 1]]; k = RK[R['kind'][r]]
                if rn[r] > 1 and k in CONDUCE and q[:, 0].min() < x1 + 9 and q[:, 0].max() > x0 - 9 and q[:, 1].min() < z1 + 9 and q[:, 1].max() > z0 - 9: quita.append(LineString(q).buffer(R['w'][r] / 20 + 0.05, quad_segs=4))
            quita += [p for p in FI if p.intersects(z)]   # asfalto leído en la foto (tools/marcas.py)
            z = dif(z, shapely.union_all(quita)) if quita else z
            for cj in range(int((z0 - Z0) // 500), int((z1 - Z0) // 500) + 1):
                for ci in range(int((x0 - X0) // 500), int((x1 - X0) // 500) + 1):
                    k = f'{ci},{cj}'; bx = box(X0 + ci * 500, Z0 + cj * 500, X0 + ci * 500 + 500, Z0 + cj * 500 + 500); t = sup(shapely.intersection(z, bx, grid_size=G))
                    if t.is_empty: continue
                    e = out.setdefault(k, dict(a=[Polygon(dec(p[0]), [dec(h) for h in p[1:] if len(h) > 5]).buffer(0) for p in A.get(k, []) if len(p[0]) > 5], p=[])); e['a'] = [dif(a, t) for a in e['a']]
                    e['p'] = [(m, dif(g, t)) for m, g in e['p']] + [(i, t)]
        json.dump({k: dict(a=[q for a in e['a'] for q in partes(a)], p=[[m, q] for m, g in e['p'] for q in partes(g)]) for k, e in out.items()}, open(D('pueblos', 'losas', id + '.json'), 'w'), separators=(',', ':'))
        print(id, len(Z), 'plazas en', len(out), 'trozos;', round(sum(g.area for e in out.values() for _, g in e['p'])), 'm²')


def copas(*ids):
    """Porte de los árboles de copa redonda: el mayor círculo centrado cerca del punto que en la ortofoto es follaje. 1 = copa de unos 6,5 m."""
    from PIL import Image
    import orto_fina as o
    for id in ids:
        f = D('pueblos', id + '.json'); F = json.load(open(f)); tro = {}; m = 0
        def pix(x, z):
            k = (int((x - X0) // 500), int((z - Z0) // 500))
            if k not in tro:
                q = f'/tmp/pnoa_{k[0]}_{k[1]}.jpg'; tro[k] = None
                if os.path.exists(q): a = np.asarray(Image.open(q).convert('RGB')).astype(int); l = a.sum(2) / 3; tro[k] = (l < 105) & (a[..., 1] >= a[..., 0] - 4) & (a[..., 1] >= a[..., 2] - 2) & (l > 12)
            t = tro[k]; 
            if t is None: return False
            n = t.shape[0]; return t[min(n - 1, int(((z - Z0) % 500) / 500 * n)), min(n - 1, int(((x - X0) % 500) / 500 * n))]
        AN = np.linspace(0, 2 * np.pi, 17)[:-1]
        for a in F.get('arboles', []):
            if a[2] == 1: continue
            mejor = 0
            for dx in (-3, -1.5, 0, 1.5, 3):
                for dz in (-3, -1.5, 0, 1.5, 3):
                    r = 1.0
                    while r < 11 and np.mean([pix(a[0] + dx + np.cos(t) * r, a[1] + dz + np.sin(t) * r) for t in AN]) > 0.7: r += 0.75
                    mejor = max(mejor, r)
            mejor = min([mejor] + [0.6 * float(np.hypot(b[0] - a[0], b[1] - a[1])) for b in F['arboles'] if b is not a and b[2] != 1])   # copas que se tocan: cada una hasta media distancia
            p = round(float(np.clip(2 * mejor / 6.5, 0.7, 2.6)), 1); a[3:] = [p] if mejor > 4 else []; m += mejor > 4
        o.guarda(f, F); print(id, m, 'árboles grandes:', sorted([a[3] for a in F.get('arboles', []) if len(a) > 3], reverse=True))


def revisa(*ids):
    s = open(os.path.join(RAIZ, 'src/pueblos.js')).read(); tipos = set(re.findall(r'^  (\w+): \{ a:', s, re.M)); mal = 0
    from shapely.geometry import LineString, Point, Polygon
    from realidad import KITS, PAL
    for id in ids or [os.path.basename(f)[:-5] for f in sorted(glob.glob(D('pueblos/*.json')))]:
        F = json.load(open(D('pueblos', id + '.json'))); T = tipos | set(F.get('tipos', {})); err = []; cx, cz = F['centro']
        near = [i for i in range(len(rn)) if rn[i] > 1 and abs(RP[ro[i]][0] - cx) < 3500 and abs(RP[ro[i]][1] - cz) < 3500]; L = {i: LineString(RP[ro[i]:ro[i + 1]]) for i in near}; nombres = {N[R['name'][i]] for i in near}
        us = ([F['acera']] if isinstance(F.get('acera'), str) else list(F.get('acera', {}))) + ([F['suelo']] if 'suelo' in F else []) + [z['tipo'] for z in F.get('pavimentos', [])] + [a['tipo'] for a in F.get('aceras', [])]
        err += [f'pavimento desconocido: {t}' for t in us if t not in T]; err += [f'calle inexistente: {q}' for a in F.get('aceras', []) for q in a.get('calles', []) if q not in nombres]
        for z in F.get('pavimentos', []):
            p = Polygon(z['poly'])
            if not p.is_valid or p.area < 15: err.append(f"polígono no válido: {z['nombre']}")
            elif p.distance(Point(cx, cz)) > 3500: err.append(f"lejos del pueblo: {z['nombre']}")
        for i, e in F.get('fotos', {}).items():
            if int(i) >= len(n) or np.hypot(*(C[int(i)] - [cx, cz])) > 9000 or e[0] not in KITS or any(not c.startswith('#') and c not in PAL for c in e[1:3]) or len(e) != 6: err.append(f'foto {i}: {e}')
        for a in F.get('arboles', []):
            q = Point(a[:2]); v = [i for i, l in L.items() if RK[R['kind'][i]] in CONDUCE and l.distance(q) < (R['w'][i] / 20 if 'w' in R else 2.5) + 0.3]
            if v: err.append(f'árbol en la calzada: {a} ({N[R["name"][v[0]]]})')
        for v in F.get('ruta', {}).get('via', []) or []:
            if min(l.distance(Point(v[:2])) for i, l in L.items() if RK[R['kind'][i]] in CONDUCE) > 12: err.append(f'punto de ruta lejos de una calle: {v}')
        AN = {min((i for i in L if RK[R['kind'][i]] in CONDUCE), key=lambda i: L[i].distance(Point(x, z))): w for x, z, w in F.get('anchos', [])}
        AN = {int(i): w / 10 for i, w in json.load(open(os.path.join(RAIZ, 'data/anchos.json'))).items()} | AN
        calza = lambda q, m=0: [i for i, l in L.items() if RK[R['kind'][i]] in CONDUCE and l.distance(q) < (AN[i] / 2 if i in AN else R['w'][i] / 20 if 'w' in R else 2.5) + m]
        err += [f'farola en la calzada: {a}' for a in F.get('farolas', []) if calza(Point(a[:2]), 0.2)]
        err += [f'adorno en la calzada: {k} {a}' for k, l in F.get('adornos', {}).items() for a in l if (len(a) < 4 or a[3] < 2) and calza(Point(a[:2]), 0.25)]
        for k, l in F.get('choques', {}).items():
            if k not in F.get('lugares', {}): err.append(f'choque de una obra que no existe: {k}')
            err += [f'choque no válido o en la calzada: {k}' for p in l if not Polygon(p).is_valid or calza(Polygon(p))]
        err += [f'vela que no existe: {k}' for k in F.get('velas', []) if k not in F.get('lugares', {})]
        err += [f'falta el modelo {k}' for k in F.get('lugares', {}) if not os.path.exists(os.path.join(RAIZ, f'assets/models/lugar_{k}.glb'))]
        print(id, 'BIEN' if not err else '', f"· {len(F.get('pavimentos', []))} plazas, {len(F.get('aceras', []))} grupos de calles, {len(F.get('arboles', []))} árboles, {sum(not str(e[5]).startswith('estim') for e in F.get('fotos', {}).values())} edificios mirados (+{sum(str(e[5]).startswith('estim') for e in F.get('fotos', {}).values())} estimados), {len(F.get('lugares', {}))} obras, {len(F.get('orto', []))} trozos de foto"); [print('  ✗', e) for e in err]; mal += len(err)
    sys.exit(1 if mal else 0)


def coord(a, b, m='xz'): a, b = float(a), float(b); print(*(((b - LO0) * KX, (LA0 - a) * KZ) if m == 'xz' else (LA0 - b / KZ, LO0 + a / KX)))


if __name__ == '__main__':
    if len(sys.argv) < 2: raise SystemExit(__doc__)
    globals()[sys.argv[1]](*sys.argv[2:])
