#!/usr/bin/env python3
"""
Pintura real de la calzada en las calles por las que pasa el camión, leída en el vuelo de 5 cm por píxel del Campo de Cartagena (agosto y septiembre de 2022).

    node tools/rutas.js rutas.json && python3 tools/marcas.py rutas.json     # escribe data/marcas.json
    python3 tools/marcas.py rutas.json hojas <pueblo> carpeta                 # cuadros de 60 m del recorrido con las sombras aclaradas, para leerlos a ojo

Dos lecturas que se suman:
  · los pasos de cebra los busca el programa: «desenrolla» cada calle y busca tres franjas seguidas cada metro (36 de 36 comprobados a ojo);
  · lo demás está leído a ojo en las hojas y apuntado en tools/marcas_vistas.txt, una marca por línea, en metros del mundo (x z) y grados del que la lee (0 norte, 90 este):
      Z cebra · E paso elevado de losa · S línea de detención · C línea central (d discontinua, s continua) · A flecha · V ceda el paso · T «STOP» · L velocidad en un círculo
      B carril bici (línea) · P aparcamiento en batería (línea por la boca de las plazas) · H isleta rayada (contorno) · K cuadrícula amarilla (contorno) · X zigzag amarillo (línea)
Además, las palmeras de las dos avenidas que llevan hileras (la Gran Vía de La Manga y el paseo de Alfonso XII), una a una, por su forma de estrella.
Las marcas se guardan respecto a su calle del mapa, que no siempre va centrada en el asfalto. En las calles vistas el juego no pinta nada más: ni líneas centrales ni amarillas de relleno.
La Manga norte queda fuera del vuelo y el Arsenal de Cartagena sale difuminado: ahí sigue la regla general.
Fuente: PNOA histórico, capa CampoCartagena, © Instituto Geográfico Nacional, CC BY 4.0 (vuelo provisional, hasta 3,5 m desplazado: se casa aquí con la ortofoto del juego).
"""
import json, math, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import real as r
from orto_fina import D, X0, Z0, T, KX, KZ, LA0, LO0

L5 = 50; N5 = 1000; C5 = os.path.join(r.CACHE, '5cm'); PASO = .05; W0 = json.load(open(D('world.json')))['roads']['w']


def corredor(R):   # cuadros de 50 m que toca cada recorrido, con 22 m a cada lado
    o = {}
    for k, v in R.items():
        if k == 'lamanga': continue
        p = np.array(v['pts']).reshape(-1, 2)
        for a, b in zip(p[:-1], p[1:]):
            for t in np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / 5) + 1)):
                q = a + (b - a) * t
                for dx in (-22, 0, 22):
                    for dz in (-22, 0, 22): o.setdefault((int((q[0] + dx - X0) // L5), int((q[1] + dz - Z0) // L5)), k)
    return o


def baja(c):
    o = f'{C5}/{c[0]}_{c[1]}.jpg'
    if os.path.exists(o): return True
    x, z = X0 + c[0] * L5, Z0 + c[1] * L5; f = lambda x, z: (LO0 + x / KX, LA0 - z / KZ); (o1, a1), (o2, a2) = f(x, z + L5), f(x + L5, z)
    b = subprocess.run(['curl', '-s', '--max-time', '50', '-A', 'mapa-juego/1.0', 'https://www.ign.es/wms/pnoa-historico?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=CampoCartagena&STYLES=&CRS=CRS:84'
                        f'&BBOX={o1:.8f},{a1:.8f},{o2:.8f},{a2:.8f}&WIDTH={N5}&HEIGHT={N5}&FORMAT=image/jpeg'], capture_output=True).stdout
    if b[:2] == b'\xff\xd8': open(o, 'wb').write(b); return True
    return False


# ------------------------------------------------ casar las dos fotos: el vuelo es provisional y se va hasta 3,5 m
def _celda(d, i, j, n=200):
    f = f'{C5}/{i}_{j}.jpg' if d else f'{r.CACHE}/{i // 10}_{j // 10}.jpg'
    if not os.path.exists(f): return np.full((n, n), np.nan)
    im = Image.open(f); k = im.width / T; return np.asarray(im.convert('L').resize((n, n), Image.BOX) if d else im.convert('L').resize((n, n), Image.BILINEAR, box=(i % 10 * L5 * k, j % 10 * L5 * k, (i % 10 + 1) * L5 * k, (j % 10 + 1) * L5 * k)), float)


def casa(c):
    i, j = c; A = [np.vstack([np.hstack([_celda(d, i + a, j + b) for a in (-1, 0, 1)]) for b in (-1, 0, 1)]) for d in (1, 0)]
    v = ~(np.isnan(A[0]) | np.isnan(A[1])); v2 = nd.binary_erosion(v, iterations=4)
    if v2.mean() < .1: return c, None
    B = []
    for a in A: a = np.where(v, a, np.nanmean(a)); g = np.minimum(np.hypot(nd.sobel(a, 0), nd.sobel(a, 1)), 250); B.append(np.where(v2, g - g[v2].mean(), 0))
    F = np.fft.fft2(B[1]) * np.conj(np.fft.fft2(B[0])); M = 20; k = np.roll(np.fft.ifft2(F / (np.abs(F) + 1e-6) ** .6).real, (M, M), (0, 1))[:2 * M + 1, :2 * M + 1]
    y, x = np.unravel_index(k.argmax(), k.shape); return c, ((x - M) * .25, (y - M) * .25, (k.max() - k.mean()) / k.std())


def alisa(S):   # mediana con los vecinos: un cuadro suelto con copas o sombras no manda
    o = {}
    for (i, j), v in S.items():
        l = [S[i + a, j + b] for a in (-1, 0, 1) for b in (-1, 0, 1) if S.get((i + a, j + b)) and S[i + a, j + b][2] > 5]
        if l: o[i, j] = np.median(np.array(l)[:, :2], 0)
    return o


class Foto:
    def __init__(s, S): s.S, s.c = S, {}

    def cel(s, i, j):
        if (i, j) not in s.c:
            f = f'{C5}/{i}_{j}.jpg'; s.c[i, j] = np.asarray(Image.open(f).convert('RGB')) if os.path.exists(f) and (i, j) in s.S else None
            while len(s.c) > 24: s.c.pop(next(iter(s.c)))
        return s.c[i, j]

    def desf(s, x, z):   # desfase interpolado entre centros de cuadro
        u, v = (x - X0) / L5 - .5, (z - Z0) / L5 - .5; i, j = np.floor(u).astype(int), np.floor(v).astype(int); fu, fv = u - i, v - j; q = np.zeros(x.shape + (2,)); w = np.zeros(x.shape)
        for a in (0, 1):
            for b in (0, 1):
                k = (fu if a else 1 - fu) * (fv if b else 1 - fv) + 1e-6
                for ii, jj in {*zip((i + a).ravel().tolist(), (j + b).ravel().tolist())}:
                    if (ii, jj) in s.S: m = (i + a == ii) & (j + b == jj); q[m] += k[m, None] * s.S[ii, jj]; w[m] += k[m]
        return q / np.maximum(w, 1e-9)[..., None]

    def lee(s, x, z):
        d = s.desf(x[::20, ::20], z[::20, ::20]); d = np.repeat(np.repeat(d, 20, 0), 20, 1)[:x.shape[0], :x.shape[1]]; x, z = x - d[..., 0] - X0, z - d[..., 1] - Z0
        i, j = (x // L5).astype(int), (z // L5).astype(int); o = np.full(x.shape + (3,), np.nan, np.float32); k = i * 100000 + j
        for q in np.unique(k):
            f = s.cel(int(q // 100000), int(q % 100000))
            if f is not None: m = k == q; o[m] = f[np.minimum(((z[m] % L5) / PASO).astype(int), N5 - 1), np.minimum(((x[m] % L5) / PASO).astype(int), N5 - 1)]
        return o


def tira(F, e, s0, s1, ancho):   # calle desenrollada: filas a lo largo, columnas de izquierda a derecha de la marcha
    q = r.RP[r.ro[e]:r.ro[e + 1]]; d = np.diff(q, axis=0); l = np.hypot(*d.T); ac = np.r_[0, np.cumsum(l)]; s = np.arange(s0, s1, PASO); t = np.arange(-ancho, ancho, PASO)
    k = np.clip(np.searchsorted(ac, s, 'right') - 1, 0, len(l) - 1); u = d[k] / np.maximum(l[k], 1e-6)[:, None]; c = q[k] + u * (s - ac[k])[:, None]; n = np.stack((-u[:, 1], u[:, 0]), 1)
    return F.lee(c[:, 0, None] + t * n[:, 0, None], c[:, 1, None] + t * n[:, 1, None]), s, t


def lee_calle(a):
    e, S = a; F = Foto(S); q = r.RP[r.ro[e]:r.ro[e + 1]]; l = np.hypot(*np.diff(q, axis=0).T); tot = l.sum(); w = r.R['w'][e] / 10; anc = w / 2 + 2.5; o = dict(e=int(e), cebras=[])
    for s0 in np.arange(0, tot, 60.):
        s1 = min(tot, s0 + 64); A, s, t = tira(F, e, s0, s1, anc); ok = ~np.isnan(A[..., 0])
        if len(s) < 60 or ok.mean() < .3: continue
        A = np.where(ok[..., None], A, np.nanmedian(A, (0, 1))); V = A.mean(-1); sat = (A.max(-1) - A.min(-1)) / (A.max(-1) + 8)
        p = V[::4, ::4]; fon = nd.zoom(nd.percentile_filter(p, 35, size=(13, 13)), 4, order=1); fon = np.pad(fon, ((0, max(0, V.shape[0] - fon.shape[0])), (0, max(0, V.shape[1] - fon.shape[1]))), 'edge')[:V.shape[0], :V.shape[1]]
        c = (V - fon) / (fon + 14); dentro = np.abs(t) < w / 2 + .4; 
        # asfalto: gris y liso; copas, coches y aceras de dibujo no lo son
        q = A[::4, ::4]; fo3 = np.stack([nd.percentile_filter(q[..., i], 35, size=9) for i in range(3)], -1); m3 = fo3.mean(-1); rug = (nd.percentile_filter(p, 45, size=9) - nd.percentile_filter(p, 12, size=9)) / (m3 + 10)
        gris = ((fo3.max(-1) - fo3.min(-1)) / (fo3.max(-1) + 10) < .2) & (fo3[..., 1] - (fo3[..., 0] + fo3[..., 2]) / 2 < 4) & (rug < .16) & (m3 > 9)
        gris = np.repeat(np.repeat(gris, 4, 0), 4, 1); gris = np.pad(gris, ((0, max(0, V.shape[0] - gris.shape[0])), (0, max(0, V.shape[1] - gris.shape[1]))), 'edge')[:V.shape[0], :V.shape[1]]; luz = ok & gris
        # --- cebras: franjas a lo largo de la calle cada metro, en una ventana de 2 m
        f = nd.uniform_filter1d(np.clip(np.where(luz, c, 0), -.5, .7), 41, axis=0); mejor = np.zeros(len(s)); fas = np.zeros(len(s)); per = np.ones(len(s))
        g = f - nd.uniform_filter1d(f, 25, axis=1); nv = 64; lz = nd.uniform_filter1d(luz.astype(float), 41, axis=0)   # tres franjas bastan: la otra mitad puede ir a la sombra, con un coche o fuera del eje
        for a0 in np.arange(-w / 2 - 1.4, w / 2 - 1.7, .4):
            q = (t >= a0) & (t < a0 + nv * PASO)
            if q.sum() < nv - 1: continue
            G = g[:, q]; E = np.sqrt((G ** 2).mean(1)) + .012; lw = lz[:, q].mean(1) > .75
            for P in (.9, 1., 1.1):
                z = (G * np.exp(-2j * np.pi * t[q] / P)).mean(1); m = np.where(lw & (E > .045), np.abs(z) * 2 / E / 1.41, 0); u = m > mejor; mejor[u] = m[u]; per[u] = P; fas[u] = np.angle(z[u])
        fuerte = mejor > .84; lab, n = nd.label(nd.binary_closing(np.pad(fuerte, 20), np.ones(21))[20:-20])
        for h in range(1, n + 1):
            y = np.where(lab == h)[0]; la = len(y) * PASO
            if la < 1.: continue
            m = y[len(y) // 2]; P = per[m]; ce = P * (-fas[m] / (2 * np.pi))   # centro de una franja clara
            bar = [b for b in ce + P * np.arange(-14, 15) if abs(b) < w / 2 + 1.5 and luz[y[0]:y[-1] + 1, np.abs(t - b) < .4].mean() > .6 and c[y[0]:y[-1] + 1, np.abs(t - b) < .17].mean() - c[y[0]:y[-1] + 1, (np.abs(t - b) > P / 2 - .1) & (np.abs(t - b) < P / 2 + .1)].mean() > .07]
            if len(bar) < 3: continue
            b = np.array(bar); pr = c[:, (np.abs(t[:, None] - b) < .15).any(1)].mean(1); um = pr[y].max() * .5; i0, i1 = m, m
            while i0 > 0 and pr[i0 - 1] > um: i0 -= 1
            while i1 < len(s) - 1 and pr[i1 + 1] > um: i1 += 1
            if 1.5 < (i1 - i0) * PASO < 8: o['cebras'].append([round(float(s[i0] + s[i1]) / 2, 2), round((i1 - i0) * PASO, 2), round(float(P), 2), round(float(b[0]), 2), round(float(b[-1]), 2), round(float(mejor[m]), 2)])
    return o


AVENIDAS = ('Gran Vía de La Manga', 'Paseo de Alfonso XII')   # con hileras de palmeras: una a una


def estrellas(a):
    """Palmeras en un cuadro de 10 cm por píxel: las hojas son rayas que apuntan al centro. Cada raya vota hacia donde apunta y vale el punto al que miran casi todas las direcciones."""
    V = a.mean(-1); L = np.log(V + 12); gx, gz = nd.gaussian_filter(L, 1.1, order=(0, 1)), nd.gaussian_filter(L, 1.1, order=(1, 0)); Jx, Jy, Jz = (nd.gaussian_filter(q, 1.6) for q in (gx * gx, gz * gz, gx * gz))
    th = .5 * np.arctan2(2 * Jz, Jx - Jy) + np.pi / 2; e = np.sqrt(Jx + Jy); w = np.hypot(Jx - Jy, 2 * Jz) / (Jx + Jy + 2e-3) * np.minimum(e, .12) / .12 * (e > .03); w[w < .25] = 0
    y, x = np.nonzero(w); u, v = np.cos(th[y, x]), np.sin(th[y, x]); ww = w[y, x]; n = a.shape[0]; B = np.zeros((8, n, n), np.float32)
    for s in (-1, 1):
        for d in range(5, 27, 2):
            X, Y = np.round(x + s * u * d).astype(int), np.round(y + s * v * d).astype(int); k = (X >= 0) & (X < n) & (Y >= 0) & (Y < n); np.add.at(B, (np.minimum(((np.arctan2(-s * v, -s * u)[k] + np.pi) / (2 * np.pi) * 8).astype(int), 7), Y[k], X[k]), ww[k] / d ** .5)
    A = np.sort(np.stack([nd.gaussian_filter(b, 1.8) for b in B]), 0)[:5].mean(0); exg = (2 * a[..., 1] - a[..., 0] - a[..., 2]) / (V + 10)
    maciza = nd.binary_dilation(nd.binary_opening(nd.gaussian_filter((exg > .05).astype(np.float32), 4)[::4, ::4] > .55, r_disco(7)), r_disco(2)).repeat(4, 0).repeat(4, 1)[:n, :n]   # copa de ficus: ahí no se busca
    yy, xx = np.ogrid[-16:17, -16:17]; D_ = xx * xx + yy * yy <= 256; R = []; y, x = np.nonzero((A == nd.maximum_filter(A, 23)) & (A > .11) & ~maciza)
    for q in np.argsort(-A[y, x]):
        i, j = y[q], x[q]
        if min(i, j) < 17 or max(i, j) > n - 18 or np.percentile(exg[i - 16:i + 17, j - 16:j + 17][D_], 70) < .05 or any((i - b) ** 2 + (j - c) ** 2 < 32 ** 2 for c, b in R): continue   # la sombra es igual, pero no es verde
        R.append((j, i))
    return R


def r_disco(r): y, x = np.ogrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r + r


def _palm(a):
    c, S = a; g = (np.arange(600) + .5) / 10 - 30; x, z = np.meshgrid(c[0] + g, c[1] + g); q = Foto(S).lee(x, z)
    return [] if np.isnan(q).mean() > .5 else [(c[0] + j / 10 - 30, c[1] + i / 10 - 30) for j, i in estrellas(np.nan_to_num(q))]


def palmeras(S, E, p):
    E = [e for e in E if r.W['names'][r.R['name'][e]] in AVENIDAS]; C = []
    for e in E:
        q = r.RP[r.ro[e]:r.ro[e + 1]]
        for a, b in zip(q[:-1], q[1:]):
            for t in np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / 10) + 1)):
                c = a + (b - a) * t
                if not any(math.dist(c, d) < 24 for d in C): C.append(tuple(c))
    o = []
    for l in p.map(_palm, [(c, S) for c in C], 4):
        for x in l:
            c = cerca(*x, E, 24)
            if c and c[0] > r.R['w'][c[1]] / 20 and not any(math.dist(x, y) < 3.1 for y in o): o.append(x)
    return o


def calles(S):   # las que pasan por los cuadros bajados
    o = []
    for e in range(len(r.rn)):
        if r.RK[e] not in r.CALLE: continue
        q = r.RP[r.ro[e]:r.ro[e + 1]]
        if any((int((x - X0) // L5), int((z - Z0) // L5)) in S for x, z in np.concatenate([a + (b - a) * np.linspace(0, 1, 9)[:, None] for a, b in zip(q[:-1], q[1:])])): o.append(e)
    return o


# ------------------------------------------------ hojas para leer a ojo
def hojas(R, S, pue, sal):
    p = np.array(R[pue]['pts']).reshape(-1, 2); l = np.hypot(*np.diff(p, axis=0).T); ac = np.r_[0, np.cumsum(l)]; F = Foto(S); H, px = 30, 600; os.makedirs(sal, exist_ok=True)
    for m in range(int(ac[-1] // 55) + 1):
        s = min(m * 55 + 20, ac[-1]); k = min(len(l) - 1, max(0, np.searchsorted(ac, s, 'right') - 1)); c = p[k] + (p[k + 1] - p[k]) * (s - ac[k]) / max(l[k], 1e-6); g = (np.arange(px) + .5) / px * 2 * H - H
        x, z = np.meshgrid(c[0] + g, c[1] + g); a = np.nan_to_num(F.lee(x, z)); V = a.mean(-1); f = nd.zoom(nd.gaussian_filter(nd.percentile_filter(V[::6, ::6], 45, size=5), .8), 6, order=1)[:px, :px]
        im = Image.fromarray(np.clip(a * np.where(f < 105, (105 / (f + 6)) ** .8, 1)[..., None], 0, 255).astype(np.uint8)); ImageDraw.Draw(im).text((4, 4), f'{pue} {m}  centro {c[0]:.1f} {c[1]:.1f}  10 px = 1 m', fill=(255, 255, 0)); im.save(f'{sal}/{pue}_{m:02d}.jpg', quality=88)


# ------------------------------------------------ de la foto a la calle del mapa
def cerca(x, z, E, tope=14):   # calle más próxima: índice, distancia recorrida, lado y sentido
    m = None
    for e in E:
        q = r.RP[r.ro[e]:r.ro[e + 1]]
        if q[:, 0].min() > x + tope or q[:, 0].max() < x - tope or q[:, 1].min() > z + tope or q[:, 1].max() < z - tope: continue
        ac = 0
        for a, b in zip(q[:-1], q[1:]):
            d = b - a; L = math.hypot(*d)
            if L < .01: continue
            t = max(0, min(1, ((x - a[0]) * d[0] + (z - a[1]) * d[1]) / L / L)); p = a + d * t; h = math.hypot(x - p[0], z - p[1])
            if m is None or h < m[0]: m = (h, e, ac + t * L, ((x - a[0]) * -d[1] + (z - a[1]) * d[0]) / L, d / L)
            ac += L
    return m if m and m[0] < tope else None


GLIFO = {'S': [(1, 0, 0, 0), (0, 0, 0, .5), (0, .5, 1, .5), (1, .5, 1, 1), (1, 1, 0, 1)], 'T': [(0, 0, 1, 0), (.5, 0, .5, 1)], 'O': [(0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 0, 0)], 'P': [(0, 1, 0, 0), (0, 0, 1, 0), (1, 0, 1, .5), (1, .5, 0, .5)],
         '3': [(0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (.2, .5, 1, .5)], '5': [(1, 0, 0, 0), (0, 0, 0, .5), (0, .5, 1, .5), (1, .5, 1, 1), (1, 1, 0, 1)], '0': [(0, 0, 1, 0), (1, 0, 1, 1), (1, 1, 0, 1), (0, 1, 0, 0)]}


def aparcamiento(F):
    """Lados con coches aparcados de cada calle (0 ninguno, 1 derecha, 2 izquierda, 3 los dos) y ancho leído, sin acercarse a menos de 0,8 m de una casa. Las calles ensanchadas se suman al asfalto que recorta aceras."""
    import shapely; B = r.W['buildings']; n = np.array(B['n']); o = np.r_[0, np.cumsum(n)]; c = np.cumsum(np.array(B['p'], float).reshape(-1, 2), 0); b = np.zeros((len(n), 2)); b[1:] = c[o[1:-1] - 1]; P = (c - np.repeat(b, n, 0)) / 10
    L = [l.split() for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'marcas_vistas.txt')) if l.startswith('N ')]; cen = np.array([P[o[i]] for i in range(len(n))]); A = {}
    for l in L:
        e, lado = int(l[1]), int(l[2]); w0 = r.R['w'][e] / 10; A[str(e)] = [lado]
        if len(l) < 4: continue
        q = r.RP[r.ro[e]:r.ro[e + 1]]; g = shapely.LineString(q); x0, z0, x1, z1 = g.bounds; k = np.nonzero((cen[:, 0] > x0 - 60) & (cen[:, 0] < x1 + 60) & (cen[:, 1] > z0 - 60) & (cen[:, 1] < z1 + 60) & (n > 2))[0]
        d = min([shapely.Polygon(P[o[i]:o[i + 1]]).distance(g) for i in k] or [99]); w = round(min(float(l[3]), 2 * d - 1.6), 1)
        if w > w0 + .2: A[str(e)].append(round(w * 10)); F.append(list(g.buffer(w / 2, quad_segs=3).exterior.coords))
    print('aparcamiento', len(A), 'calles;', {k: v for k, v in A.items() if len(v) > 1}); return A


def recorta(F):
    """Quita la acera que quedaba encima del asfalto leído en la foto (aparcamientos en batería, apartaderos de autobús, explanadas)."""
    import shapely; f = D('sidewalks.json'); J = json.load(open(f)); G = [shapely.Polygon(p).buffer(0) for p in F]; t = shapely.STRtree(G); n = 0; ani = lambda a: np.cumsum(np.array(a, float).reshape(-1, 2), 0) / 10
    cod = lambda p: np.diff(np.round(np.array(p.coords)[:-1] * 10).astype(int), axis=0, prepend=np.zeros((1, 2), int)).ravel().tolist()
    for k, l in J['chunks'].items():
        sal = []
        for an in l:
            p = shapely.Polygon(ani(an[0]), [ani(h) for h in an[1:] if len(h) > 5]) if len(an[0]) > 5 else None; v = [] if p is None else [x for x in t.query(p) if G[x].intersection(p if p.is_valid else p.buffer(0)).area > .5]
            if not len(v): sal.append(an); continue
            q = shapely.difference(p if p.is_valid else p.buffer(0), shapely.union_all([G[x] for x in v]), grid_size=.05); n += 1
            sal += [[cod(x.exterior)] + [cod(h) for h in x.interiors if shapely.Polygon(h).area > 1] for x in shapely.get_parts(q) if x.geom_type == 'Polygon' and x.area > 2.5]
        J['chunks'][k] = sal
    if n: json.dump(J, open(f, 'w'), separators=(',', ':'))
    print(n, 'aceras recortadas')


def a_calle(E, CE):
    """Devuelve lo que pinta el juego: cebras [calle, metro, largo], centros [calle, tipo] y trazos sueltos [x1, z1, x2, z2, ancho, color]."""
    NOM = W_NOM = r.W['names']; ow = lambda e: bool(r.R['flags'][e] & 1); cebras, elev, centros, tr = [], [], {}, []; fuera = 0; firmes, filas = [], []
    def traza(x1, z1, x2, z2, w, col=0): tr.append([round(x1, 2), round(z1, 2), round(x2, 2), round(z2, 2), round(w, 2), col])
    def sitio(x, z, ang):   # punto de la marca dentro del carril que le toca y dirección de quien la lee
        c = cerca(x, z, E)
        if not c: return None
        h, e, s, t, u = c; w = r.R['w'][e] / 10; v = np.array((math.sin(math.radians(ang)), -math.cos(math.radians(ang)))) if ang is not None else u; d = 1 if ow(e) and ang is None else (1 if v @ u >= 0 else -1)
        n = max(1, r.R['lanes'][e] or 1) if ow(e) else 1; tt = (np.clip(round((t / w + .5) * n - .5), 0, n - 1) + .5) / n * w - w / 2 if ow(e) else d * w / 4
        return np.array((x, z)) - np.array((-u[1], u[0])) * (t - tt), u * d, e, s, w, (w / n if ow(e) else w / 2)
    for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'marcas_vistas.txt')):
        a = l.split()
        if not a or a[0] == '#': pue = a[1] if a else ''; continue
        k = a[0]
        if k == 'N': continue
        if k in 'ZE':
            c = cerca(float(a[1]), float(a[2]), E, 9)
            if c and c[0] < r.R['w'][c[1]] / 20 + 3: (cebras if k == 'Z' else elev).append([c[1], round(c[2], 1), 4.])
            else: fuera += 1
        elif k == 'C':
            c = cerca(float(a[1]), float(a[2]), E)
            if c: centros[NOM[r.R['name'][c[1]]], c[1]] = a[3]
        elif k in 'SAVTL':
            q = sitio(float(a[1]), float(a[2]), float(a[3]) if len(a) > 3 else None)
            if not q: fuera += 1; continue
            p, v, e, s, w, an = q; n = np.array((-v[1], v[0])); M = lambda x, y: p + n * x - v * y   # x a la derecha del que lee, y hacia él
            def raya(x1, y1, x2, y2, g, col=0): A, B = M(x1, y1), M(x2, y2); traza(*A, *B, g, col)
            if k == 'S': h = an / 2 - .25; raya(-h, 0, h, 0, .4)
            elif k == 'A': raya(0, 1.9, 0, -.6, .16); [raya(0, -1.9 + i * .22, 0, -1.9 + (i + 1) * .22, .08 + i * .12) for i in range(6)]
            elif k == 'V': raya(-.7, -1.5, .7, -1.5, .18); raya(-.7, -1.5, 0, 1.6, .18); raya(.7, -1.5, 0, 1.6, .18)
            elif k == 'T':
                for i, c in enumerate('STOP'):
                    for x1, y1, x2, y2 in GLIFO[c]: raya(-1.05 + i * .56 + x1 * .4, -.9 + y1 * 1.8, -1.05 + i * .56 + x2 * .4, -.9 + y2 * 1.8, .12)
            else:
                R0 = 1.15; N = 18; num = '50' if pue == 'lamangasur' else '30'
                for i in range(N): b, c = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N; raya(R0 * math.sin(b), R0 * math.cos(b), R0 * math.sin(c), R0 * math.cos(c), .13)
                for i, c in enumerate(num):
                    for x1, y1, x2, y2 in GLIFO[c]: raya(-.55 + i * .65 + x1 * .42, -.62 + y1 * 1.24, -.55 + i * .65 + x2 * .42, -.62 + y2 * 1.24, .11)
        else:
            q = np.array(a[1:], float).reshape(-1, 2)
            if k == 'B':   # por dentro del bordillo de ese lado, siguiendo la calle
                L = np.hypot(*(q[1] - q[0])); ant = None
                for s in np.arange(0, L + .1, 4.):
                    p = q[0] + (q[1] - q[0]) * min(1, s / L); c = cerca(*p, E)
                    if not c: ant = None; continue
                    e = c[1]; t = math.copysign(r.R['w'][e] / 20 - .95, c[3]); x = p - np.array((-c[4][1], c[4][0])) * (c[3] - t)
                    if ant is not None: traza(*ant, *x, 1.7, 2)
                    ant = x
            elif k == 'P':
                d = q[1] - q[0]; L = np.hypot(*d); d /= L; c = cerca(*(q.mean(0)), E); n = np.array((-d[1], d[0])); n = n if c and (q.mean(0) - (q.mean(0) - np.array((-c[4][1], c[4][0])) * c[3])) @ n > 0 else -n
                for s in np.arange(0, L + .1, 2.5): x = q[0] + d * s; traza(*x, *(x + n * 4.6), .11)
                h = max(3, min(9, c[0])) if c else 3; firmes.append([q[0] - n * h, q[1] - n * h, q[1] + n * 4.8, q[0] + n * 4.8]); filas.append([*(q[0] + n * 2.35), *(q[1] + n * 2.35), round(math.degrees(math.atan2(n[0], -n[1]))) % 360, int(L / 2.5)])
            elif k == 'F': firmes.append(list(q))
            elif k in 'HK':
                import shapely.geometry as g; P = g.Polygon(q); col = 1 if k == 'K' else 0; b = list(P.exterior.coords)
                for A, B in zip(b[:-1], b[1:]): traza(*A, *B, .15, col)
                lar = max(zip(b[:-1], b[1:]), key=lambda s: math.dist(*s)); an = math.atan2(lar[1][1] - lar[0][1], lar[1][0] - lar[0][0]); cx, cz = P.centroid.coords[0]
                for dd in ((math.pi / 4,) if k == 'H' else (math.pi / 4, -math.pi / 4)):
                    u = np.array((math.cos(an + dd), math.sin(an + dd))); n = np.array((-u[1], u[0]))
                    for o in np.arange(-30, 30, 1.3 if k == 'H' else 1.6):
                        I = P.buffer(-.05).intersection(g.LineString([np.array((cx, cz)) + n * o - u * 40, np.array((cx, cz)) + n * o + u * 40]))
                        for s in getattr(I, 'geoms', [I]):
                            if s.geom_type == 'LineString' and s.length > .5: traza(*s.coords[0], *s.coords[-1], .4 if k == 'H' else .1, col)
            elif k == 'X':
                d = q[1] - q[0]; L = np.hypot(*d); d /= L; n = np.array((-d[1], d[0])) * 1.1; N = int(L // 2.4); Q = [q[0] + d * i * L / N + n * (1 if i % 2 else -1) for i in range(N + 1)]
                for A, B in zip(Q[:-1], Q[1:]): traza(*A, *B, .12, 1)
                c = cerca(*(q.mean(0)), E); m = n / 1.1
                if c: m = m if m @ (np.array((-c[4][1], c[4][0])) * c[3]) > 0 else -m; h = max(3, min(9, c[0])); firmes.append([q[0] - d * 4 - m * h, q[0] + m * 1.6, q[1] + m * 1.6, q[1] + d * 4 - m * h])   # apartadero del autobús, con sus cuñas
    for e, s, la in CE:
        if not any(c[0] == e and abs(c[1] - s) < 6 for c in cebras): cebras.append([e, round(s, 1), round(min(5, max(2.5, la)), 1)])
        else: next(c for c in cebras if c[0] == e and abs(c[1] - s) < 6)[1:] = [round(s, 1), round(min(5, max(2.5, la)), 1)]
    return cebras, elev, centros, tr, fuera, firmes, filas


if __name__ == '__main__':
    R = json.load(open(sys.argv[1])); C = corredor(R); os.makedirs(C5, exist_ok=True)
    with ThreadPoolExecutor(4) as p: ok = list(p.map(baja, C))
    print('cuadros', len(C), 'bajados', sum(ok)); f = os.path.join(C5, 'casa.json'); S = {tuple(map(int, k.split('_'))): v for k, v in json.load(open(f)).items()} if os.path.exists(f) else {}
    if any(v and c not in S for c, v in zip(C, ok)):
        with Pool(3) as p: S.update(p.map(casa, [c for c, v in zip(C, ok) if v], 8))
        json.dump({f'{i}_{j}': v for (i, j), v in S.items()}, open(f, 'w'))
    S = alisa(S)
    if sys.argv[2:3] == ['hojas']: hojas(R, S, sys.argv[3], sys.argv[4]); sys.exit()
    E = calles(S)
    with Pool(3) as p: O = p.map(lee_calle, [(e, S) for e in E], 4); pal = palmeras(S, E, p)
    vistas = []   # calles cubiertas por la foto en la mitad o más de su largo, o en 60 m
    for e in E:
        q = r.RP[r.ro[e]:r.ro[e + 1]]; P = np.concatenate([a + (b - a) * np.linspace(0, 1, max(2, int(np.hypot(*(b - a)) / 4)))[:, None] for a, b in zip(q[:-1], q[1:])])
        v = np.mean([(int((x - X0) // L5), int((z - Z0) // L5)) in S for x, z in P])
        if v >= .5 or v * np.hypot(*np.diff(q, axis=0).T).sum() >= 60: vistas.append(e)
    ceb, elev, cen, tr, fuera, firmes, filas = a_calle(E, [(o['e'], c[0], c[1]) for o in O for c in o['cebras']])
    # la línea central sigue por toda la calle del mismo nombre que toca a la marcada, mientras sea de dos sentidos
    nom = {}; [nom.setdefault((n, k), []).append(e) for (n, e), k in cen.items()]; centro = {e: k for (n, e), k in cen.items()}
    for (n, k), l in nom.items():
        if not n: continue
        for e in vistas:
            if e not in centro and r.W['names'][r.R['name'][e]] == n and not r.R['flags'][e] & 1 and min(np.hypot(*(r.RP[r.ro[e]:r.ro[e + 1]][:, None] - r.RP[r.ro[m]:r.ro[m + 1]][None]).T).min() for m in l) < 400: centro[e] = k
    o = dict(vistas=vistas, centro={str(e): k for e, k in sorted(centro.items())}, cebras=[c if c[2] != 4 else c[:2] for c in sorted(ceb)], elevados=[c[:2] for c in elev], trazos=[[round(v * 100) if i < 5 else v for i, v in enumerate(t)] for t in tr])
    o['palmeras'] = [round(v * 10) for q in sorted(pal) for v in q]
    o['firmes'] = [[round(float(v) * 10) for p in f for v in p] for f in firmes]; o['filas'] = [[round(float(v), 1) for v in f] for f in filas]; o['aparca'] = aparcamiento(firmes); recorta(firmes)
    json.dump(o, open(D('marcas.json'), 'w'), separators=(',', ':')); print({k: len(v) for k, v in o.items()}, 'marcas sin calle', fuera, os.path.getsize(D('marcas.json')) // 1024, 'kB')
