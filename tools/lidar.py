#!/usr/bin/env python3
"""Alturas de edificios medidas con LIDAR (PNOA-LiDAR, modelo de superficies normalizado de edificación, malla de 2,5 m).

    python3 tools/lidar.py                 # todo el mapa: pueblos, periferia, La Manga y pedanías
    python3 tools/lidar.py --mira cartagena    # solo el casco de un pueblo con ficha, y sin escribir

Escribe data/alturas.json: {"número de edificio": metros}. Necesita numpy, shapely, pyproj, tifffile e imagecodecs.
Fuente: servicio WCS del IGN (wcs-mds.idee.es), CC BY 4.0 scne.es. El vuelo es de la primera cobertura, hacia 2009: por eso solo
se SUBE una casa que el catastro da más baja. Si el LIDAR da menos, lo normal es que se haya construido después, y no se toca.
"""
import glob, json, os, subprocess, sys, tempfile
import numpy as np, pyproj, shapely, tifffile
from orto_fina import W, B, P, C, off, KX, KZ, LA0, LO0, X0, Z0, D

UTM = pyproj.Transformer.from_crs(4258, 25830, always_xy=True); CACHE = os.environ.get('LIDAR', os.path.join(tempfile.gettempdir(), 'lidar')); BK = W['buildingKinds']
utm = lambda x, z: UTM.transform(LO0 + np.asarray(x) / KX, LA0 - np.asarray(z) / KZ)
PLANTA, BASE = 3.03, .8      # el catastro del juego: 3,8 m una planta, 6,8 dos, 9,8 tres…

def capa(id, caja, c='mdsn_e025'):
    """Función (x, z) del juego → altura en metros sobre el suelo."""
    x0, z0, x1, z1 = caja; e, n = utm(*zip((x0 - 60, z0 - 60), (x0 - 60, z1 + 60), (x1 + 60, z0 - 60), (x1 + 60, z1 + 60))); os.makedirs(CACHE, exist_ok=True); o = f'{CACHE}/{id}_{c}.tif'
    if not os.path.exists(o):
        u = f'https://wcs-mds.idee.es/mds?service=WCS&version=2.0.1&request=GetCoverage&coverageId={c}&subset=x({min(e):.1f},{max(e):.1f})&subset=y({min(n):.1f},{max(n):.1f})&format=image/tiff'
        subprocess.run(['curl', '-sS', '-g', '-f', '-m', '90', '--retry', '4', '--retry-all-errors', '-A', 'mapa-juego/1.0', '-o', o, u], check=True)
    t = tifffile.TiffFile(o); A = t.asarray().astype(float); g = t.geotiff_metadata; ox, oy = g['ModelTiepoint'][3:5]; sx, sy = g['ModelPixelScale'][:2]
    def f(x, z):
        e, n = utm(x, z); i, j = ((np.asarray(e) - ox) / sx).astype(int), ((oy - np.asarray(n)) / sy).astype(int); ok = (i >= 0) & (j >= 0) & (i < A.shape[1]) & (j < A.shape[0])
        r = np.zeros(np.shape(e)); r[ok] = A[j[ok], i[ok]]; return np.where((r < 0) | (r > 90), 0, r)
    return f

def suyos():
    """Edificios que ya corrige o sustituye la ficha de algún pueblo: no se tocan."""
    R = set()
    for f in glob.glob(D('pueblos', '*.json')):
        F = json.load(open(f)); R |= {int(i) for o in F.get('lugares', {}).values() for i in [o.get('edificio', -1), *o.get('quita', [])]} | {int(i) for i in F.get('alturas', {})} | set(F.get('derribos', []))
    return R

def mide(id, caja, quien):
    """[número, superficie, altura del juego, parte cubierta por el LIDAR, mediana, desviación] de cada edificio."""
    f = capa(id, caja); R = []
    for i in quien:
        p = shapely.Polygon(np.array(P[off[i]:off[i + 1]], float)).buffer(0); q = p.buffer(-1.2)      # sin el borde: ahí la malla mezcla casa y calle
        if p.area < 40 or q.is_empty: continue
        a, b, c, d = q.bounds; X, Z = np.meshgrid(np.arange(a + .6, c, 1.25), np.arange(b + .6, d, 1.25)); k = shapely.contains_xy(q, X, Z)
        if k.sum() >= 10: v = f(X[k], Z[k]); R.append((i, p.area, B['h'][i] / 10, (v > 1.5).mean(), np.median(v), v.std()))
    return np.array(R).reshape(-1, 6)

def corrige(R):
    """Solo con buena medida: casi toda la planta cubierta, cubierta regular y dos metros o más de diferencia (una planta en viviendas)."""
    o = {}
    for i, a, h, c, m, s in R:
        if c < .85 or s > 2.6 or m - h < 2: continue
        k = BK[B['kind'][int(i)]]
        if k in ('house', 'apartments', 'hotel', 'generic', 'tower'):      # viviendas: a plantas enteras
            if m - h < 2.6: continue      # el LIDAR da metros enteros: con 2,2 m no se distingue otra planta de unos techos altos (calle Mayor de La Unión)
            m = round((m - BASE) / PLANTA) * PLANTA + BASE
        o[int(i)] = round(float(m), 1)
    return o

PASO = 4000   # el mapa se pide por cuadros de 4 km

if __name__ == '__main__':
    A = sys.argv[1:]; mira = '--mira' in A; ids = [a for a in A if a[0] != '-']; no = suyos(); T = {}; zonas = []
    libres = np.array([i not in no and BK[B['kind'][i]] != 'greenhouse' for i in range(len(C))])
    for id in ids: F = json.load(open(D('pueblos', id + '.json'))); (cx, cz), r = F['centro'], F['radio']; zonas.append((id, (cx - r, cz - r, cx + r, cz + r), np.where(libres & (np.hypot(C[:, 0] - cx, C[:, 1] - cz) < r))[0]))
    if not ids:
        q = np.floor((C - [X0, Z0]) / PASO).astype(int)
        for a, b in sorted({tuple(v) for v in q[libres]}): zonas.append((f'z{a}_{b}', (X0 + a * PASO, Z0 + b * PASO, X0 + (a + 1) * PASO, Z0 + (b + 1) * PASO), np.where(libres & (q == [a, b]).all(1))[0]))
    n = m_ = ok = baja = 0
    for id, caja, quien in zonas:
        R = mide(id, caja, quien); o = corrige(R); m = R[R[:, 3] > .7]; d = m[:, 4] - m[:, 2]; T |= o; n += len(R); m_ += len(m); ok += (abs(d) <= 1.5).sum(); baja += (d < -2.5).sum(); print(id, len(R), 'edificios', len(o), 'corregidos', flush=True)
    print(f'{n} edificios, {m_} medidos, {100 * ok / max(1, m_):.0f} % a menos de 1,5 m del catastro; corregidos {len(T)}, más bajos en el LIDAR y sin tocar {baja}')
    if not mira and not ids: json.dump({str(k): T[k] for k in sorted(T)}, open(D('alturas.json'), 'w'), separators=(',', ':')); print('data/alturas.json', os.path.getsize(D('alturas.json')) // 1024, 'KB')
