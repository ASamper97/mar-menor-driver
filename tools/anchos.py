#!/usr/bin/env python3
"""
Ancho real de las calles, medido en la ortofoto (0,25 m por píxel) del eje al bordillo cada 4 m.

    python3 tools/anchos.py            # todas las calles con foto fina de las fichas; escribe data/anchos.json y recorta data/sidewalks.json
    python3 tools/anchos.py mira "Avenida El Pilar"

OpenStreetMap casi nunca trae el ancho y el mapa ponía el corriente de cada tipo de vía. Solo se ensancha; después, python3 tools/pueblo.py plazas <id>.
Fuente: PNOA, © Instituto Geográfico Nacional, CC BY 4.0.
"""
import glob, json, math, os, sys
from multiprocessing import Pool
import numpy as np, shapely
from scipy import ndimage as nd
import real as r
from orto_fina import W, D, X0, Z0, T
K, N = r.K, r.N; R = W['roads']; NO = W['names']; BASE = json.load(open(D('world.json')))['roads']['w']   # los del mapa, sin ensanchar


def foto(cache, i, j):
    if (i, j) not in cache:
        f = f'{r.CACHE}/{i}_{j}.jpg'; cache[i, j] = None
        if os.path.exists(f): a = r.foto(i, j); cache[i, j] = np.stack([r.G(a[..., c].astype(np.float32), 1.) for c in range(3)], -1), (nd.distance_transform_edt(r.plantas(i, j) == 0) / K).astype(np.float32)
        while len(cache) > 6: cache.pop(next(iter(cache)))
    else: cache[i, j] = cache.pop((i, j))
    return cache[i, j]


def mide(e, cache):
    q = r.RP[r.ro[e]:r.ro[e + 1]]; d = np.diff(q, axis=0); l = np.hypot(*d.T); tot = l.sum(); ac = np.r_[0, np.cumsum(l)]; t = np.arange(-10, 10.01, .25); lados = [[], []]; casa = [[], []]; m0 = len(t) // 2
    if tot < 24: return None
    for s in np.arange(9, tot - 9, 4.):
        k = min(len(l) - 1, np.searchsorted(ac, s, 'right') - 1); u = d[k] / l[k]; p = q[k] + u * (s - ac[k]); n = np.array((-u[1], u[0])); X = p + t[:, None] * n; i, j = int((p[0] - X0) // T), int((p[1] - Z0) // T); F = foto(cache, i, j)
        if F is None: continue
        y, x = ((X[:, 1] - Z0 - j * T) * K).astype(int), ((X[:, 0] - X0 - i * T) * K).astype(int)
        if min(y.min(), x.min()) < 0 or max(y.max(), x.max()) >= N: continue
        c, dc = F[0][y, x], F[1][y, x]; L = c.mean(1); eje = c[m0 - 5:m0 + 6]; ref = np.median(eje, 0); lr = ref.mean()
        if lr < 72 or ref.max() - ref.min() > 26 or np.ptp(L[m0 - 4:m0 + 5]) > 40: continue            # en sombra, bajo un árbol o con un coche en el eje
        for h, sg in enumerate((1, -1)):
            v, w, pared = L[m0::sg], c[m0::sg], dc[m0::sg]; b = np.argmax(pared <= 0) * .25 if (pared <= 0).any() else 99.; casa[h].append(b); fin = None; cont = 0
            for o in range(5, len(v)):
                if pared[o] < .4 or v[o] < 58: break                                               # pared o sombra: esta muestra no dice nada
                claro = v[o] > lr + 17 or (w[o][0] - w[o][2]) > (ref[0] - ref[2]) + 15; cont = cont + 1 if claro else 0
                if cont >= 5: fin = (o - 4) * .25; break                                               # 1,25 m seguidos de otro color: bordillo y acera (o un coche claro)
            if fin: lados[h].append(fin)
    if min(len(lados[0]), len(lados[1])) < max(4, .2 * tot / 4): return None
    a, b = (float(np.percentile(x, 60)) for x in lados); ca, cb = (float(np.percentile(x, 15)) if x else 99. for x in casa)
    return a, b, ca, cb, len(lados[0]), len(lados[1])


MIA = {}
def tanda(l): return [(e, mide(e, MIA)) for e in l]


def calles(nombre=None):
    cache = {}; c = []
    for e in range(len(r.rn)):
        if r.RK[e] not in r.CALLE or r.RK[e].startswith('trunk') or r.rn[e] < 2 or nombre and nombre not in str(NO[R['name'][e]]): continue
        q = r.RP[r.ro[e]:r.ro[e + 1]]; m = q.mean(0); i, j = int((m[0] - X0) // T), int((m[1] - Z0) // T)
        if os.path.exists(f'{r.CACHE}/{i}_{j}.jpg'): c.append((i, j, e))
    c.sort(); n = len(c)
    if nombre or n < 50: yield from ((e, mide(e, cache)) for _, _, e in c); return
    with Pool(3) as p:   # por tandas de trozos vecinos: cada proceso guarda seis fotos
        for l in p.imap(tanda, [[e for _, _, e in c[q:q + 90]] for q in range(0, n, 90)]): yield from l


def ancho(e, m):   # el ancho que se pone: la suma de los dos lados sin comerse la acera (1,2 m hasta la casa)
    a, b, ca, cb, *_ = m; v = BASE[e] / 10; w = min(a + b - .3, 2 * min(a, b) + 1.2, 2 * min(ca, cb) - 2.4, 13. if r.RK[e] in ('primary', 'secondary', 'tertiary') else 9.6); return round(w, 1) if w > v + .8 and max(a, b) < 8.5 else None   # con el eje descentrado manda el lado corto


def respeta(A):
    """Lo puesto a mano en las fichas manda: una calle que al ensancharse lo pisaría se queda como en el mapa."""
    G = []
    for f in glob.glob(D('pueblos/*.json')):
        F = json.load(open(f)); G += [shapely.Polygon(p).buffer(0) for l in F.get('choques', {}).values() for p in l]
        G += [shapely.Point(a[:2]).buffer(.25) for l in F.get('adornos', {}).values() for a in l if len(a) < 4 or a[3] < 2] + [shapely.Point(a[:2]).buffer(.25) for c in ('arboles', 'farolas') for a in F.get(c, [])]
    t = shapely.STRtree(G); return {e: w for e, w in A.items() if not len(t.query(shapely.LineString(r.RP[r.ro[int(e)]:r.ro[int(e) + 1]]).buffer(w / 20), 'intersects'))}


def aceras(A):
    """Recorta las aceras que quedan bajo la calzada ensanchada."""
    f = D('sidewalks.json'); S = json.load(open(f)); L = {e: shapely.LineString(r.RP[r.ro[e]:r.ro[e + 1]]).buffer(w / 20, quad_segs=4) for e, w in A.items()}; G = list(L.values()); t = shapely.STRtree(G); n = 0
    cod = lambda p: np.diff(np.round(np.array(p.coords)[:-1] * 10).astype(int), axis=0, prepend=np.zeros((1, 2), int)).ravel().tolist(); ani = lambda a: np.cumsum(np.array(a, float).reshape(-1, 2), 0) / 10
    for k, l in S['chunks'].items():
        sal = []
        for an in l:
            p = shapely.Polygon(ani(an[0]), [ani(h) for h in an[1:] if len(h) > 5]) if len(an[0]) > 5 else None; v = [] if p is None else t.query(p)
            if not len(v): sal.append(an); continue
            q = shapely.difference(p if p.is_valid else p.buffer(0), shapely.union_all([G[x] for x in v]), grid_size=.05); n += 1
            sal += [[cod(x.exterior)] + [cod(h) for h in x.interiors if shapely.Polygon(h).area > 1] for x in shapely.get_parts(q) if x.geom_type == 'Polygon' and x.area > 2.5]
        S['chunks'][k] = sal
    json.dump(S, open(f, 'w'), separators=(',', ':')); print(n, 'aceras recortadas')


if __name__ == '__main__':
    if sys.argv[1:2] == ['mira']:
        for e, m in calles(sys.argv[2]): print(e, r.RK[e], 'mapa', BASE[e] / 10, 'medido', m and [round(x, 1) for x in m], '->', m and ancho(e, m))
    elif sys.argv[1:2] == ['aceras']: aceras({int(k): v for k, v in json.load(open(D('anchos.json'))).items()})
    else:
        sal = sys.argv[1] if len(sys.argv) > 1 else D('anchos.json'); M = dict(calles()); A = {}; porN = {}
        for e, m in M.items():
            w = m and ancho(e, m); nm = NO[R['name'][e]]
            if w: A[e] = w
            if m and nm: porN.setdefault((nm, r.RK[e], int(R['oneway'][e]) if 'oneway' in R else 0), []).append(w or BASE[e] / 10)
        # tramos cortos o en sombra: el ancho de los demás tramos de la misma calle, si se pudo medir en dos o más
        for e, m in M.items():
            l = porN.get((NO[R['name'][e]], r.RK[e], int(R['oneway'][e]) if 'oneway' in R else 0))
            if not m and l and len(l) > 2 and np.median(l) > BASE[e] / 10 + .5: A[e] = round(float(np.median(l)), 1)
        A = {e: w / 10 for e, w in respeta({e: int(round(w * 10)) for e, w in A.items()}).items()}; json.dump({e: int(round(w * 10)) for e, w in sorted(A.items())}, open(sal, 'w'), separators=(',', ':')); print(len(M), 'calles;', sum(m is not None for m in M.values()), 'medidas;', len(A), 'ensanchadas; media', np.mean([A[e] - BASE[e] / 10 for e in A]).round(2), 'm')
