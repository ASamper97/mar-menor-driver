#!/usr/bin/env python3
"""
Lo que se ve desde el aire, sin sortear nada: árboles, aparcamientos, césped, coches aparcados y tejados de teja en los trozos con ortofoto fina.

    python3 tools/real.py [trozo i_j ...] [--mira carpeta]     # sin trozos, todos los de las fichas
    python3 tools/real.py aceras                                # pavimento de las aceras de cada calle, a la ficha

Lee la ortofoto PNOA a 0,25 m por píxel (© Instituto Geográfico Nacional, CC BY 4.0) y escribe data/real.json y data/tejados.json.
Después: python3 tools/realidad.py (tejados) y python3 tools/orto_fina.py <id> (borra los coches pintados en el suelo).
"""
import glob, json, math, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.signal import fftconvolve
from orto_fina import W, P, C, off, n, X0, Z0, T, KX, KZ, LA0, LO0, D, guarda

N = 2048; K = N / T; U = nd.uniform_filter; G = nd.gaussian_filter
CACHE = os.environ.get('HD', os.path.join(os.environ.get('TMPDIR', '/tmp'), 'pnoa_hd')); R = W['roads']; A_ = D('anchos.json'); [R['w'].__setitem__(int(i), w) for i, w in (json.load(open(A_)) if os.path.exists(A_) else {}).items()]; rn = np.array(R['n']); ro = np.r_[0, np.cumsum(rn)]
_c = np.cumsum(np.array(R['p'], float).reshape(-1, 2), 0); _b = np.zeros((len(rn), 2)); _b[1:] = _c[ro[1:-1] - 1]; RP = (_c - np.repeat(_b, rn, 0)) / 10; RK = [W['roadKinds'][k] for k in R['kind']]
CALLE = {'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'road', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'}


def foto(i, j):
    os.makedirs(CACHE, exist_ok=True); f = f'{CACHE}/{i}_{j}.jpg'
    if not os.path.exists(f):
        x, z = X0 + i * T, Z0 + j * T; g = lambda x, z: (LO0 + x / KX, LA0 - z / KZ); (o1, a1), (o2, a2) = g(x, z + T), g(x + T, z)
        r = subprocess.run(['curl', '-s', '--max-time', '60', '-A', 'mapa-juego/1.0', 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=CRS:84'
                            f'&BBOX={o1:.7f},{a1:.7f},{o2:.7f},{a2:.7f}&WIDTH={N}&HEIGHT={N}&FORMAT=image/jpeg'], capture_output=True).stdout
        if r[:2] != b'\xff\xd8': raise SystemExit(f'sin ortofoto en {i}_{j}')
        open(f, 'wb').write(r)
    return np.asarray(Image.open(f).convert('RGB'), float)


def plantas(i, j):   # número de edificio + 1 en cada píxel
    x, z = X0 + i * T, Z0 + j * T; m = Image.new('I', (N, N)); d = ImageDraw.Draw(m); l = np.where((np.abs(C[:, 0] - x - T / 2) < T / 2 + 90) & (np.abs(C[:, 1] - z - T / 2) < T / 2 + 90))[0]
    for b in l: d.polygon([((p[0] - x) * K, (p[1] - z) * K) for p in P[off[b]:off[b + 1]]], fill=int(b) + 1)
    return np.asarray(m)


def calzada(i, j, tipos, mas=0.):
    x, z = X0 + i * T, Z0 + j * T; m = Image.new('L', (N, N)); d = ImageDraw.Draw(m)
    for r in range(len(rn)):
        q = RP[ro[r]:ro[r + 1]]
        if RK[r] not in tipos or q[:, 0].max() < x - 15 or q[:, 0].min() > x + T + 15 or q[:, 1].max() < z - 15 or q[:, 1].min() > z + T + 15: continue
        w = (R['w'][r] / 10 + mas) * K; l = [((p[0] - x) * K, (p[1] - z) * K) for p in q]; d.line(l, fill=255, width=max(1, int(w)))
        for p in l: d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=255)
    return np.asarray(m) > 128


def arboles(copa, cas, via):
    """Copas en la foto -> un árbol por corro: el mayor círculo que cabe, y así hasta llenar la mancha."""
    dt = nd.distance_transform_edt(np.pad(copa, 1))[1:-1, 1:-1]; r = []; y, x = np.nonzero((dt == nd.maximum_filter(dt, 7)) & (dt > 1.15 * K)); o = np.argsort(-dt[y, x]); ev = nd.distance_transform_edt(~(via | cas), return_indices=False) if 0 else None
    libre = ~(via | cas); _, (iy, ix) = nd.distance_transform_edt(~libre, return_indices=True); vis = []
    for q in o:
        a, b, h = y[q], x[q], min(dt[y[q], x[q]] / K, 5.6)
        if any((a - c) ** 2 + (b - e) ** 2 < (K * max(2.2, .82 * (h + g))) ** 2 for c, e, g in vis): continue
        vis.append((a, b, h)); c, e = iy[a, b], ix[a, b]; f = math.hypot(c - a, e - b) / K   # el tronco no puede estar en la calzada ni dentro de una casa: al hueco más cercano
        if f > min(3.5, h + .6): continue
        r.append([round((e + .5) / K, 1), round((c + .5) / K, 1), round(min(h * 1.12, 6), 1)])
    return r


def pendiente(g, m, sol, c, q):
    """¿Hay dos vertientes? Un tejado a dos aguas tiene una cara más clara que la otra a cada lado de la cumbrera; una azotea, no.
    Devuelve el contraste y la dirección de la cumbrera (0: a lo largo del lado mayor de la planta, 1: de través)."""
    d = np.roll(q, -1, 0) - q; u = d[np.hypot(*d.T).argmax()]; u = u / max(np.hypot(*u), 1e-6); y, x = np.nonzero(m); v = g[m]; y, x, v = y[sol], x[sol], v[sol]; r = []
    for e in (u, np.array([-u[1], u[0]])):
        t = -x * e[1] + y * e[0]; a, b = np.percentile(t, [3, 97]); w = b - a   # distancia a través de la cumbrera
        if w < 4 * K: r.append(0.); continue
        mej = 0.
        for f in (.4, .5, .6):
            A, B = v[(t > a + .08 * w) & (t < a + (f - .05) * w)], v[(t > a + (f + .05) * w) & (t < b - .08 * w)]
            if len(A) < 20 or len(B) < 20: continue
            # el cambio tiene que ser un escalón: dentro de cada cara el tono no varía tanto como entre las dos
            m1, m2 = np.median(A), np.median(B); ruido = (np.median(np.abs(A - m1)) + np.median(np.abs(B - m2))) / 2; mej = max(mej, abs(m1 - m2) / max(m1, m2) if abs(m1 - m2) > 1.5 * ruido else 0.)
        r.append(mej)
    k = int(r[1] > r[0]); return round(float(r[k]), 2), k


def coches(v, zona):
    """Coches parados: rectángulos de 4,3 × 1,8 m que se apartan del tono del aparcamiento."""
    mej, ang = np.full(v.shape, -9.), np.zeros(v.shape)
    for q in range(12):
        t = q * np.pi / 12; yy, xx = np.mgrid[-14:15, -14:15]; u, w = xx * np.cos(t) + yy * np.sin(t), -xx * np.sin(t) + yy * np.cos(t)
        a = (np.abs(u) < 8.6) & (np.abs(w) < 3.5); b = (np.abs(u) < 10.5) & (np.abs(w) < 5.6) & ~((np.abs(u) < 9.4) & (np.abs(w) < 4.4)); r = fftconvolve(v, (a / a.sum() - .85 * b / b.sum())[::-1, ::-1], mode='same'); g = r > mej; mej[g] = r[g]; ang[g] = t
    y, x = np.nonzero((mej == nd.maximum_filter(mej, 9)) & (mej > .5) & zona); oc = np.zeros(v.shape, bool); r = []
    for q in np.argsort(-mej[y, x]):
        t = ang[y[q], x[q]]; l = [(int(y[q] + np.sin(t) * a + np.cos(t) * b), int(x[q] + np.cos(t) * a - np.sin(t) * b)) for a in range(-8, 9, 2) for b in (-3, 0, 3)]; l = [(a, b) for a, b in l if 0 <= a < N and 0 <= b < N]
        if len(l) < 20 or np.mean([oc[a, b] for a, b in l]) > .12: continue
        for a, b in l: oc[max(0, a - 1):a + 2, max(0, b - 1):b + 2] = True
        r.append([round((x[q] + .5) / K, 1), round((y[q] + .5) / K, 1), int(round(math.degrees(t)))])
    return r


def trozo(k, mira=None):
    i, j = map(int, k.split('_')); a = foto(i, j); s = np.stack([G(a[..., c], 1.2) for c in range(3)], -1); L = s.mean(2); r, g, b = s[..., 0], s[..., 1], s[..., 2]; sat = (s.max(2) - s.min(2)) / np.maximum(s.max(2), 1); ga = a.mean(2)
    tex = np.sqrt(np.maximum(G(ga ** 2, 4) - G(ga, 4) ** 2, 0)); pl = plantas(i, j); cas = pl > 0; via = calzada(i, j, CALLE); serv = calzada(i, j, {'service'}); acera = calzada(i, j, CALLE, 5.)
    v1 = (g > b * 1.045) & (g > r * .985) & (L < 112); v2 = v1 | (g > r + 5) & (g > b - 4.5) & (L < 112); ab = lambda m, k: nd.binary_opening(nd.binary_closing(m, iterations=2), iterations=k)
    copa = (ab(v1, 3) | ab(v2, 7)) & ~cas;   # las verdosas muy oscuras, solo en manchas grandes: las pequeñas son sombras
    cesped = (g > r * 1.03) & (g > b * 1.12) & (L >= 80) & ~cas & ~copa
    AR = arboles(copa, cas, via | serv)
    # asfalto fuera de la calzada: mismo tono que las calles de alrededor y liso
    w = (via & ~copa & (L > 85) & (sat < .2)).astype(float); den = U(w, 501) + 1e-4; loc = np.stack([U(s[..., c] * w, 501) / den for c in range(3)], -1); cr = np.abs((r - b) - (loc[..., 0] - loc[..., 2]))
    ok = (cr < 13) & (np.abs(L - loc.mean(2)) < 36) & ~cesped & ~copa; l = (~cas).astype(float); f = U(ok * l, 17) / np.maximum(U(l, 17), .05); z = (f > .5) & ~cas & ~via; z = nd.binary_closing(z, iterations=12) & ~cas & ~via; z = nd.binary_opening(z, iterations=8)
    lb, m = nd.label(z & ~acera); asf = np.zeros((N, N), bool)
    for q, c in enumerate(nd.find_objects(lb), 1):
        p = lb[c] == q; ar = p.sum() / K / K
        if ar < 220: continue
        t = np.median(tex[c][p]); raya = (L[c][p] > np.median(L[c][p]) + 28).mean()
        if (t < 9.5 or (ar > 900 and t < 13)) and np.median(L[c][p]) > np.median(loc.mean(2)[c][p]) - 14: asf[c] |= p           # la tierra con matas es mucho más rugosa
    asf = nd.binary_dilation(asf, iterations=16) & z
    # coches: frente al tono del propio aparcamiento
    q = L[::4, ::4].copy(); q[~asf[::4, ::4]] = np.nan; med = np.full(q.shape, 120.); ys, xs = np.nonzero(nd.maximum_filter(asf[::4, ::4], 3))
    bl = {}
    for y, x in set(zip((ys // 12).tolist(), (xs // 12).tolist())):
        v = q[max(0, y * 12 - 12):y * 12 + 24, max(0, x * 12 - 12):x * 12 + 24]; v = v[~np.isnan(v)]; bl[y, x] = np.median(v) if len(v) > 20 else 120.
    for (y, x), v in bl.items(): med[y * 12:y * 12 + 12, x * 12:x * 12 + 12] = v
    med = np.kron(med, np.ones((4, 4))); za = nd.binary_closing(asf, iterations=10) & ~cas & ~via; fuera = ~cas & ~copa & ~nd.binary_dilation(via, iterations=2)
    w = (fuera & ~za).astype(float); lm = U(L * w, 61) / np.maximum(U(w, 61), .05); med = np.where(za, med, lm); v = ((L > med + 26) | (L < med - 30) | (sat > .3) & za) & ~copa; CO = coches(v.astype(float), fuera)
    # en el aparcamiento vale un coche suelto; fuera de él, solo los que están en fila con otros dos
    fila = lambda c: sum(1 for o in CO if o is not c and abs((o[2] - c[2] + 90) % 180 - 90) <= 16 and math.hypot(o[0] - c[0], o[1] - c[1]) < 3.7 and abs((o[0] - c[0]) * math.cos(math.radians(c[2])) + (o[1] - c[1]) * math.sin(math.radians(c[2]))) < 1.6)
    F1 = {id(c): fila(c) for c in CO}; enz = lambda c: za[min(N - 1, int(c[1] * K)), min(N - 1, int(c[0] * K))]
    CO = [c for c in CO if enz(c) or F1[id(c)] >= 2 or F1[id(c)] == 1 and any(F1[id(o)] >= 2 and math.hypot(o[0] - c[0], o[1] - c[1]) < 3.7 for o in CO)]
    # tejados: cuánto del edificio es teja y de qué color
    ga2 = G(ga, 2); teja = (r - b > .17 * r) & (r - g > .07 * r) & (r > 72); c = np.bincount(pl.ravel()); TE = {}
    for e in np.nonzero(c)[0][1:]:
        if c[e] < 14 * K * K * .8: continue
        sl = np.s_[max(0, int((P[off[e - 1]:off[e], 1].min() - Z0 - j * T) * K)):int((P[off[e - 1]:off[e], 1].max() - Z0 - j * T) * K) + 2, max(0, int((P[off[e - 1]:off[e], 0].min() - X0 - i * T) * K)):int((P[off[e - 1]:off[e], 0].max() - X0 - i * T) * K) + 2]
        p = pl[sl] == e; tj = teja[sl][p]; sol = L[sl][p] > 62
        if sol.sum() < 30: continue
        pd = pendiente(ga2[sl], p, sol, C[e - 1], P[off[e - 1]:off[e]])
        col = np.median(s[sl][p][sol & tj] if (sol & tj).sum() > 30 else s[sl][p][sol], 0); TE[str(e - 1)] = [int(c[e]), round(float(tj[sol].mean()), 2), *pd, '#%02x%02x%02x' % tuple(int(v) for v in col)]
    # color de la acera de cada calle, al sol y sin copas ni coches
    dc = nd.distance_transform_edt(~cas) / K; ace = aceras(i, j) & (dc > .5) & (dc < 2.) & ~via & ~copa & (L > 105) & (L < 215); AC = {}   # pegado a las casas: más allá suele haber coches y asfalto
    for c, m in nombres(i, j).items():
        p = m & ace
        if p.sum() > 15 * K * K: AC[c] = [int(p.sum() / K / K), *(int(v) for v in np.median(s[p], 0))]
    # suelo a 1 m: 1 asfalto, 2 césped
    m4 = lambda m: m.reshape(512, 4, 512, 4).mean((1, 3)) > .5; su = np.where(m4(asf), 1, np.where(m4(nd.binary_opening(cesped, iterations=4) & ~via), 2, 0)).astype(np.uint8)
    if mira:
        o = a.copy(); o[asf] = o[asf] * .6 + np.array((0, 110, 255)) * .4; o[cesped] = o[cesped] * .5 + np.array((255, 255, 0)) * .5; im = Image.fromarray(o.astype(np.uint8)); d = ImageDraw.Draw(im)
        for x, y, h in AR: d.ellipse([(x - h) * K, (y - h) * K, (x + h) * K, (y + h) * K], outline=(0, 255, 0), width=2)
        for x, y, t in CO:
            c_, s_ = math.cos(math.radians(t)), math.sin(math.radians(t)); q = [(x * K + c_ * a_ - s_ * b_, y * K + s_ * a_ + c_ * b_) for a_, b_ in ((-9, -4), (9, -4), (9, 4), (-9, 4))]; d.line(q + [q[0]], fill=(255, 40, 40), width=2)
        for e, (ar, te, dd, qq, co) in TE.items():
            if te > .5 and ar > 300: q = P[off[int(e)]:off[int(e) + 1]]; d.line([((p[0] - X0 - i * T) * K, (p[1] - Z0 - j * T) * K) for p in (*q, q[0])], fill=(255, 120, 0) if dd < .1 else (255, 0, 255), width=3)
        im.save(f'{mira}/{k}.jpg', quality=85)
    return k, AR, CO, TE, rle(su), AC


_A = json.load(open(D('sidewalks.json')))['chunks']


def aceras(i, j):
    m = Image.new('L', (N, N)); d = ImageDraw.Draw(m)
    for p in _A.get(f'{i},{j}', []):
        for h, an in enumerate(p):
            q = np.cumsum(np.array(an, float).reshape(-1, 2), 0) / 10
            if len(q) > 2: d.polygon([((x - X0 - i * T) * K, (z - Z0 - j * T) * K) for x, z in q], fill=0 if h else 255)
    return np.asarray(m) > 128


def nombres(i, j):   # franja de 5 m a cada lado de cada calle con nombre
    x, z = X0 + i * T, Z0 + j * T; r = {}
    for e in range(len(rn)):
        q = RP[ro[e]:ro[e + 1]]; nm = W['names'][R['name'][e]]
        if not nm or RK[e] not in CALLE or q[:, 0].max() < x or q[:, 0].min() > x + T or q[:, 1].max() < z or q[:, 1].min() > z + T: continue
        if nm not in r: m = Image.new('L', (N, N)); r[nm] = (m, ImageDraw.Draw(m))
        r[nm][1].line([((p[0] - x) * K, (p[1] - z) * K) for p in q], fill=255, width=int((R['w'][e] / 10 + 9) * K))
    return {k: np.asarray(m) > 128 for k, (m, _) in r.items()}


def rle(a):   # suelo por carreras: «valor» + «largo en base 36»
    f = a.ravel(); i = np.r_[0, np.flatnonzero(np.diff(f.astype(int))) + 1]; l = np.diff(np.r_[i, len(f)]); return ' '.join(f'{v}{np.base_repr(n, 36).lower()}' for v, n in zip(f[i], l))


def main(ar):
    mira = ar[ar.index('--mira') + 1] if '--mira' in ar else None; l = [a for a in ar if '_' in a and '/' not in a] or sorted({k for f in glob.glob(D('pueblos/*.json')) for k in json.load(open(f)).get('orto', [])})
    with ProcessPoolExecutor(3) as e: r = list(e.map(trozo, l, [mira] * len(l)))
    f, g = D('real.json'), D('tejados.json'); J = json.load(open(f)) if os.path.exists(f) else {}; TJ = json.load(open(g)) if os.path.exists(g) else {}
    for k, A, O, TE, su, AC in r:
        i, j = map(int, k.split('_')); J[k] = dict(arboles=[v for a in A for v in a], coches=[v for a in O for v in a], suelo=su, aceras=AC)
        for e, v in TE.items():
            if e not in TJ or v[0] >= TJ[e][0]: TJ[e] = v
    json.dump(J, open(f, 'w'), separators=(',', ':')); json.dump(TJ, open(g, 'w'), separators=(',', ':'))
    print(len(r), 'trozos;', sum(len(a) for _, a, *_ in r), 'árboles;', sum(len(c) for _, _, c, *_ in r), 'coches;', os.path.getsize(f) // 1024, 'KB')


def calles():
    """Pavimento de las aceras por el color medido: escribe acerasVistas en cada ficha. Las calles miradas en foto (aceras) mandan."""
    J = json.load(open(D('real.json')))
    for f in sorted(glob.glob(D('pueblos/*.json'))):
        s = open(f).read(); F = json.loads(s); C_ = {}; ya = {c for a in F.get('aceras', []) for c in a.get('calles', [])}
        for k in F.get('orto', []):
            for c, (m, r, g, b) in J.get(k, {}).get('aceras', {}).items(): C_.setdefault(c, []).append((m, r - b))
        if not C_ or 'ruta' not in F: continue
        v = {c: sum(m * d for m, d in l) / sum(m for m, _ in l) for c, l in C_.items()}; tipo = lambda d: 'loseta_rojiza' if d > 38 else 'adoquin_ocre' if d > 29 else 'loseta_gris' if d > 9 else 'adoquin_gris'
        r = {}
        for c, d in sorted(v.items()):
            if c not in ya: r.setdefault(tipo(d), []).append(c)
        F['acerasVistas'] = r; ind = re.match(r'{\n( +)', s).group(1)
        if ind == ' ': json.dump(F, open(f, 'w'), ensure_ascii=False, indent=1)
        else: guarda(f, F)
        print(F['id'], {k: len(l) for k, l in r.items()})


if __name__ == '__main__': calles() if sys.argv[1:] == ['aceras'] else main(sys.argv[1:])
