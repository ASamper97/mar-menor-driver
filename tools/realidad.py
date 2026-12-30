#!/usr/bin/env python3
"""
Estilo de cada edificio (data/fachadas.json), ligado por índice a data/world.json.

    python3 tools/realidad.py            # lee data/world.json, data/elevation.png y data/signage.json

DATO:       huella, plantas y uso (Catastro), color de tejado (PNOA), comercios (OpenStreetMap), paredes que dan a la
            calle, a un vecino o a un patio (geometría), y la lista FOTO de abajo, mirada en fotos de licencia libre.
ESTIMACIÓN: estilo, color de fachada, zócalo y bajo del resto. Se sortean con pesos por pueblo sacados de las mismas
            fotos, de la ortofoto y de la bibliografía (docs/REALIDAD.md). La cadena «src» lo distingue: 1 = foto.
Cada cadena lleva un carácter en base 64 por edificio; «par» lleva tres paredes por carácter (dos bits cada una).
"""
import collections, json, math, os
import numpy as np, shapely
from shapely import STRtree
from PIL import Image

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); D = lambda f: os.path.join(RAIZ, 'data', f)
B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
LAT0, LON0 = 37.705, -0.855; KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
xz = lambda la, lo: ((lo - LON0) * KX, (LAT0 - la) * KZ)

# kits, en el orden de src/fachadas.js
BAJA, DOSP, LABR, MODE, B60, B80, B00, DUPL, CHAL, NAVE, TORR, PUBL, IGLE, INVE, CASE, CORE, PARD, VISE, BPUE, CANT = range(20)

# ---------------------------------------------------------------- paletas (sRGB, medidas a ojo al sol en las fotos)
PAL = {
    'blanco': '#eceae2', 'cal': '#f0ede3', 'hueso': '#e6dcc4', 'crema': '#e2d5b6', 'arena': '#d3c19d', 'vainilla': '#e3d5a9', 'ocre': '#c7a97c', 'mostaza': '#cfb27b',
    'amarillo': '#d8bf7a', 'salmon': '#d3a38c', 'rosa': '#d3aba0', 'melocoton': '#deba98', 'almagra': '#9d6756', 'teja': '#b17557', 'azulete': '#8fb0c4', 'celeste': '#bcd0d8',
    'verde': '#a9b58c', 'gris': '#c2bfb7', 'piedra': '#cdbfa3', 'tostado': '#b99a6f',
    'l_pardo': '#8c6d5e', 'l_rojo': '#a87462', 'l_naranja': '#b98f75', 'l_arena': '#c3a784', 'l_claro': '#cdbc9e', 'l_oscuro': '#70594e',
    'c_gris': '#b4b8ba', 'c_blanca': '#dcdcd6', 'c_azul': '#7d95a3', 'c_verde': '#8a9c8d', 'c_crema': '#d8ceb2',
    'z_gris': '#77736b', 'z_granito': '#8f8a82', 'z_marron': '#6d4a38', 'z_negro': '#3d3a37', 'z_piedra': '#9a8f7c', 'z_crema': '#cdb993', 'z_verde': '#4f6652', 'z_azul': '#5b7690', 'z_burdeos': '#6b3228', 'z_blanco': '#ddd9ce',
}
NOM = list(PAL)
# color de fachada por pueblo: revocos (R), ladrillo (L) y acento o zócalo (Z), con pesos
R = {
    'sp': dict(blanco=16, cal=6, hueso=14, crema=18, arena=14, vainilla=4, melocoton=12, salmon=11, ocre=3, gris=2),   # tonos vistos en las fotos de la web municipal
    'sj': dict(blanco=24, cal=10, hueso=18, crema=18, arena=10, melocoton=7, vainilla=5, salmon=3, ocre=3, celeste=2),
    'la': dict(blanco=34, cal=18, hueso=14, crema=12, vainilla=6, arena=5, celeste=4, melocoton=3, salmon=2, azulete=2),
    'tp': dict(blanco=20, cal=8, hueso=12, crema=16, arena=18, ocre=8, mostaza=7, salmon=5, rosa=3, melocoton=4, vainilla=3),
    'lu': dict(blanco=12, cal=8, hueso=8, crema=12, arena=10, amarillo=9, ocre=12, mostaza=4, almagra=5, teja=4, salmon=6, rosa=3, azulete=4, verde=4),
    'ct': dict(blanco=10, hueso=14, crema=20, arena=20, vainilla=8, ocre=8, melocoton=6, salmon=5, gris=6, piedra=5, amarillo=3),
    'mg': dict(blanco=50, cal=20, hueso=14, crema=10, arena=4, celeste=2),
}
LAD = {'ct': dict(l_pardo=22, l_naranja=26, l_arena=24, l_rojo=14, l_claro=10, l_oscuro=4), 'tp': dict(l_rojo=30, l_arena=34, l_claro=20, l_naranja=16)}
LAD['sp'] = dict(l_claro=38, l_arena=26, l_rojo=24, l_naranja=12)
LAD['*'] = dict(l_arena=36, l_claro=24, l_rojo=20, l_naranja=14, l_pardo=6)
Z = dict(z_gris=26, z_granito=16, z_marron=12, z_piedra=20, z_crema=10, z_negro=4, z_verde=2, z_azul=2, z_burdeos=4, z_blanco=2)
Z_LA = dict(z_piedra=26, z_azul=14, z_blanco=16, z_gris=18, z_crema=16, z_granito=10)

# ---------------------------------------------------------------- edificios mirados en foto (DATO: color, estilo y zócalo)
# grupos: (lat, lon, radio, plantas, kit, color, acento, fuente en Wikimedia Commons)
GRUPOS = [
    (37.61330, -0.98705, 60, 4, CORE, 'ocre', 'z_piedra', 'Casas de Corea (20200728 081712).jpg · CC BY-SA 4.0'),
    (37.61475, -0.98700, 75, 4, CORE, 'crema', 'z_piedra', 'Casas de Filipinas (20200728 082151 y 082314).jpg · CC BY-SA 4.0'),
]
# sueltos: foto de Panoramax (CC BY-SA 4.0; la primera es de Commons, CC BY 2.0) -> índice: (kit, color, acento, bajo o None, cubierta o None)
FOTO = {
    # web municipal (68800, abril de 2025): bloques de ladrillo rojo frente a la explanada de la Trinidad, avenida del Pilar
    'sanpedrodelpinatar.es 68800': {i: (B80, 'l_rojo', 'z_blanco', 2 if i in (35819, 35821, 35838) else None, None) for i in (*range(35819, 35829), *range(35830, 35839))},
    # web municipal (75006, julio de 2025): bloque crema pegado a la iglesia de San Pedro Apóstol
    'sanpedrodelpinatar.es 75006': {i: (B60, 'crema', 'z_granito', 2, None) for i in (35751, 35753, 35754)},
    'Estación de la Unión (22764038322).jpg': {121988: (LABR, 'amarillo', 'z_blanco', 0, 2)},   # por posición, planta y altura
    '27ded53b': {27791: (LABR, 'cal', 'z_burdeos', 0, 2), 27797: (BPUE, 'arena', 'z_marron', 1, None), 27808: (BPUE, 'blanco', 'z_gris', None, None), 27811: (LABR, 'cal', 'z_gris', 0, 2), 27812: (LABR, 'cal', 'z_gris', 0, 2)},
    'd9dddec0': {27542: (BPUE, 'arena', 'z_azul', 2, None), 27557: (DOSP, 'blanco', 'z_gris', 0, None), 27549: (BPUE, 'ocre', 'z_marron', 1, None), 27534: (BPUE, 'crema', 'z_verde', 2, None), 27535: (BPUE, 'crema', 'z_verde', 1, None), 27807: (BPUE, 'arena', 'z_piedra', 0, None)},
    '85104a8d': {27018: (VISE, 'crema', 'z_marron', 0, None), 27013: (BAJA, 'vainilla', 'z_piedra', 0, 2), 27012: (VISE, 'mostaza', 'z_piedra', 0, None), 27011: (VISE, 'mostaza', 'z_gris', 0, None), 27051: (DUPL, 'blanco', 'z_blanco', 0, None), 27052: (DUPL, 'blanco', 'z_blanco', 0, None), 27054: (DUPL, 'vainilla', 'z_crema', 0, None), 27055: (DUPL, 'vainilla', 'z_crema', 0, None)},
    '69f8059b': {27246: (BAJA, 'hueso', 'z_marron', 0, 2), 27249: (VISE, 'rosa', 'z_marron', 0, 0), 27250: (VISE, 'vainilla', 'z_gris', 0, None)},
    'b8d8e827': {27255: (VISE, 'mostaza', 'z_gris', 0, None)},
    'e880cdea': {27017: (DOSP, 'arena', 'z_blanco', 0, None)},
    '06222029': {117321: (B80, 'l_rojo', 'z_burdeos', 2, None), 117019: (PARD, 'l_naranja', 'z_marron', 2, None)},
    'c43de0d0': {116608: (B80, 'l_pardo', 'z_blanco', 2, None)},
    '5504aaf5': {128937: (B60, 'blanco', 'z_blanco', 1, None), 128950: (PARD, 'l_arena', 'z_marron', 1, None)},
    '810f043e': {129396: (CANT, 'l_pardo', 'piedra', 0, 0), 129610: (B00, 'melocoton', 'z_piedra', 2, None), 129589: (B00, 'arena', 'z_piedra', 1, None), 129554: (B60, 'hueso', 'z_granito', 1, None)},
    'afd3c55e': {129837: (MODE, 'ocre', 'z_burdeos', 1, None)},
    'b263a977': {129799: (B80, 'l_naranja', 'z_negro', 2, None), 129797: (B80, 'l_naranja', 'z_marron', 1, None), 129798: (B80, 'l_naranja', 'z_marron', 1, None)},
    'd5cf9266': {117143: (B80, 'salmon', 'l_pardo', 1, None)},
    '3e3d5dd6': {129398: (CANT, 'l_pardo', 'piedra', 0, 0), 129351: (B80, 'l_naranja', 'z_gris', 1, None), 129346: (B80, 'l_naranja', 'z_gris', 1, None)},
    '38a8e65c': {9921: (B80, 'l_rojo', 'z_blanco', 2, None), 9341: (BPUE, 'salmon', 'z_marron', 1, None), 9345: (BPUE, 'gris', 'z_gris', None, None)},
}


def carga():
    W = json.load(open(D('world.json'))); B = W['buildings']; n = np.array(B['n']); off = np.r_[0, np.cumsum(n)]
    q = np.array(B['p'], float).reshape(-1, 2); cs = np.cumsum(q, 0); b0 = np.zeros((len(n), 2)); b0[1:] = cs[off[1:-1] - 1]
    own = np.repeat(np.arange(len(n)), n); return W, B, n, off, own, (cs - b0[own]) / 10


def cota(P):  # terreno en cada vértice (data/elevation.png, 16 bits en R y G)
    m = json.load(open(D('terrain.json')))['elevation']; im = np.asarray(Image.open(D('elevation.png')).convert('RGB')).astype(int); e = ((im[..., 0] << 8) | im[..., 1]) - 32768
    fx, fz = (P[:, 0] - m['x0']) / m['step'], (P[:, 1] - m['z0']) / m['step']; i, j = np.clip(fx.astype(int), 0, m['nx'] - 2), np.clip(fz.astype(int), 0, m['nz'] - 2); u, v = fx - i, fz - j
    return ((e[j, i] * (1 - u) + e[j, i + 1] * u) * (1 - v) + (e[j + 1, i] * (1 - u) + e[j + 1, i + 1] * u) * v) / 10


def paredes(W, B, n, off, own, P):
    """0 patio o trasera, 1 calle, 2 medianera vista, 3 tapada del todo por el vecino; y longitud compartida entre vecinos."""
    nxt = np.arange(len(P)) + 1; nxt[off[1:] - 1] = off[:-1]; Q = P[nxt]; d = Q - P; L = np.hypot(*d.T)
    ar = np.bincount(own, P[:, 0] * Q[:, 1] - Q[:, 0] * P[:, 1]) / 2; nm = np.c_[d[:, 1], -d[:, 0]] / np.maximum(L, 1e-6)[:, None] * np.sign(ar)[own][:, None]
    pol = shapely.make_valid(shapely.polygons(shapely.linearrings(P, indices=own))); T = STRtree(pol); H = np.array(B['h']) / 10
    y0 = np.full(len(n), 1e9); np.minimum.at(y0, own, cota(P)); top = y0 + H; cima = top + np.where(H > 12, 1.1, np.where(H >= 4.5, 0.9, 0.0)) + 0.15
    hay, tapa, comp = np.zeros((len(P), 3), bool), np.zeros((len(P), 3), bool), collections.defaultdict(float)
    for k, f in enumerate((.12, .5, .88)):
        a, b = T.query(shapely.points(P + d * f + nm * 0.35), predicate='within'); m = own[a] != b; a, b = a[m], b[m]; hay[a, k] = True; alto = top[b] >= cima[own[a]]; tapa[a[alto], k] = True
        for e, v in zip(a, b): comp[(own[e], v)] += L[e] / 3
    K = W['roadKinds']; RR = W['roads']; rn = np.array(RR['n']); ro = np.r_[0, np.cumsum(rn)]; c = np.cumsum(np.array(RR['p'], float).reshape(-1, 2), 0); rb = np.zeros((len(rn), 2)); rb[1:] = c[ro[1:-1] - 1]; ri = np.repeat(np.arange(len(rn)), rn)
    no = {'motorway', 'trunk', 'track', 'path', 'cycleway', 'service', 'motorway_link', 'trunk_link', 'steps', 'bridleway'}
    cal = shapely.linestrings((c - rb[ri]) / 10, indices=ri)[np.array([K[k] not in no for k in RR['kind']])]; RT = STRtree(cal)
    med = hay.sum(1) >= 2; s = np.where(~med & (L > 0.8))[0]; mid = P[s] + d[s] * .5; o = mid + nm[s] * .6
    def primero(tree, g, far):
        ray = shapely.linestrings(np.stack([o, mid + nm[s] * far], 1)); a, b = tree.query(ray, predicate='intersects'); r = np.full(len(s), 1e9); np.minimum.at(r, a, shapely.distance(shapely.points(o[a]), shapely.intersection(ray[a], g[b]))); return r
    dr, de = primero(RT, cal, 26.), primero(T, pol, 26.); cod = np.zeros(len(P), np.uint8); cod[med] = 2; cod[tapa.all(1)] = 3; cod[s[(dr < 1e8) & (dr < de)]] = 1
    # planta alta retranqueada: la pared se asoma por encima de un cuerpo más bajo y mira a la calle -> fachada con huecos
    m = np.where(med & ~tapa.all(1) & (L > 1.7))[0]; om = P[m] + d[m] * .5; ray = shapely.linestrings(np.stack([om + nm[m] * .1, om + nm[m] * 20.], 1)); r1, r2 = np.full(len(m), 1e9), np.full(len(m), 1e9)
    a, b = RT.query(ray, predicate='intersects'); np.minimum.at(r1, a, shapely.distance(shapely.points(om[a]), shapely.intersection(ray[a], cal[b])))
    a, b = T.query(ray, predicate='intersects'); q = (own[m[a]] != b) & (top[b] > top[own[m[a]]] - 1.2); a, b = a[q], b[q]; np.minimum.at(r2, a, shapely.distance(shapely.points(om[a]), shapely.intersection(ray[a], pol[b])))
    cod[m[(r1 < 1e8) & (r1 < r2)]] = 1
    return cod, L, np.abs(ar), comp


def ajuste(P, off):  # lados del rectángulo según el lado mayor y fracción que llena la planta (igual que rectangulo() en src/fachadas.js)
    r = np.zeros((len(off) - 1, 3))
    for i in range(len(off) - 1):
        p = P[off[i]:off[i + 1]]; e = np.roll(p, -1, 0) - p; l = np.hypot(*e.T); u = e[l.argmax()] / max(l.max(), 1e-6); a, b = p @ u, p @ [-u[1], u[0]]; w, h = np.ptp(a), np.ptp(b)
        r[i] = max(w, h), min(w, h), abs((p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]).sum()) / 2 / max(w * h, 1e-6)
    return r


def tono_teja(rc):
    rc = np.array(rc); r, g, b = (rc >> 16) & 255, (rc >> 8) & 255, rc & 255; return (rc > 0) & (r - b > 0.16 * r) & (r - g > 0.075 * r) & (r > 70)


def main():
    W, B, n, off, own, P = carga(); N = len(n); kinds = [W['buildingKinds'][k] for k in B['kind']]; H = np.array(B['h']) / 10; fl = np.maximum(1, np.rint((H - 0.7) / 3.05)).astype(int)
    cod, L, area, comp = paredes(W, B, n, off, own, P); teja = tono_teja(B['rc']); C = np.c_[np.bincount(own, P[:, 0]) / n, np.bincount(own, P[:, 1]) / n]
    per, lcal, lmed = np.bincount(own, L), np.bincount(own, L * (cod == 1)), np.bincount(own, L * (cod >= 2))
    pl = {p[2]: p[:2] for p in W['places']}; cen = dict(sp=(5703, -14252), sj=(1801, -11163), la=(299, -3760), tp=(-8699, -4195), lu=(-2012, 9710), ct=(-11671, 9896)); zk = list(cen); ZC = np.array([cen[k] for k in zk], float)
    dz = np.hypot(C[:, None, 0] - ZC[None, :, 0], C[:, None, 1] - ZC[None, :, 1]); zona = [zk[i] for i in dz.argmin(1)]
    manga = (C[:, 0] > 8500) & (C[:, 1] < 9000) & (C[:, 1] > -10500); casco = np.hypot(*(C - np.array(xz(37.6015, -0.9850))).T); lun = np.hypot(*(C - np.array(xz(37.6163, -0.8757))).T)
    lados = ajuste(P, off); vk = collections.defaultdict(set)
    for a, b in comp: vk[a].add(kinds[b])
    # vecinos: hileras de casas iguales (promociones) y cuerpos traseros que heredan de la casa que da a la calle
    vec = collections.defaultdict(list)
    for (a, b), l in comp.items():
        if l > 1.5: vec[a].append((l, b))
    igual = lambda a, b: fl[a] == fl[b] and 0.86 < area[a] / area[b] < 1.16
    gr = np.arange(N)
    def raiz(i):
        while gr[i] != i: gr[i] = gr[gr[i]]; i = gr[i]
        return i
    for a, l in vec.items():
        if kinds[a] in ('house', 'apartments') and fl[a] <= 3 and 35 < area[a] < 170 and lcal[a] > 2.5:
            for _, b in l:
                if kinds[b] in ('house', 'apartments') and igual(a, b) and lcal[b] > 2.5: gr[raiz(a)] = raiz(b)
    g = np.array([raiz(i) for i in range(N)]); tam = np.bincount(g, minlength=N)[g]
    # comercios de OpenStreetMap: el edificio cuya pared queda más cerca del rótulo
    sg = json.load(open(D('signage.json'))); pol = shapely.make_valid(shapely.polygons(shapely.linearrings(P, indices=own))); T = STRtree(pol); tienda = np.zeros(N, bool)
    pt = shapely.points(np.array([s[:2] for s in sg['shops']])); a, b = T.query_nearest(pt, max_distance=6.0, all_matches=False); tienda[b] = True
    kit, col, aco, bajo, cub, src = (np.zeros(N, int) for _ in range(6))
    def sortea(i, w, s): # sorteo estable por edificio (o por promoción)
        r = np.random.RandomState((int(i) * 7919 + s * 104729) & 0x7fffffff).random(); t = sum(w.values()) * r
        for k, v in w.items():
            t -= v
            if t <= 0: return k
        return k
    for i in range(N):
        k, f, z, ais = kinds[i], fl[i], zona[i], lmed[i] < 0.08 * per[i]; e = g[i] if tam[i] >= 5 else i; t = bool(teja[i]); costa = manga[i]; zp = 'mg' if costa else z; lejos = dz[i].min() > 1800
        c = 0
        # «industrial» en Catastro abarca también el almacén o cochera entre casas y los cuarteles del casco de Cartagena
        if k == 'industrial' and z == 'ct' and casco[i] < 900 and area[i] > 400: q = CANT
        elif k == 'industrial' and f <= 2 and area[i] < 700 and lmed[i] > 0.1 * per[i] and vk[i] & {'house', 'apartments'} and 'industrial' not in vk[i]: q = sortea(e, {VISE: 60, BAJA: 40}, 1)
        elif k == 'industrial': q = NAVE
        elif k == 'church': q = IGLE; c = 1 if t else 0
        elif k == 'greenhouse': q = INVE
        elif k == 'small' or area[i] < 18: q = CASE; c = 2 if t and area[i] > 14 else 0
        elif k == 'civic': q = PUBL
        elif k in ('hotel', 'tower') or f >= 6: q = TORR if costa else sortea(e, {B80: 40, PARD: 42, B00: 18} if z == 'ct' else {B80: 40, B00: 40, BPUE: 20}, 1)
        elif tam[i] >= 5 and f <= 3: q = sortea(e, {DUPL: 80, DOSP: 20} if f > 1 else {DUPL: 45, VISE: 30, BAJA: 25}, 1); c = 2 if t else 0
        elif z == 'ct' and casco[i] < 620 and 2 <= f <= 5 and not ais: q = sortea(e, {MODE: 60, B60: 18, B80: 14, B00: 8}, 1)
        elif z == 'lu' and lun[i] < 420 and f <= 3 and not ais: q = sortea(e, {MODE: 30, LABR: 22, DOSP: 40, BPUE: 8} if f > 1 else {LABR: 45, BAJA: 35, VISE: 20}, 1)
        elif f == 1: q = (CHAL if ais else sortea(e, {BAJA: 50, LABR: 24, VISE: 26} if t else {VISE: 55, BAJA: 45}, 1))
        elif z == 'sp' and not ais and not costa and 2 <= f <= 5: q = sortea(e, {2: {DOSP: 56, BPUE: 26, B60: 18}, 3: {BPUE: 32, B60: 22, B80: 30, B00: 16}}.get(f, {B80: 42, B00: 28, BPUE: 16, B60: 14}), 1)
        elif f == 2: q = (CHAL if ais else sortea(e, {DOSP: 62, LABR: 8, BPUE: 30} if t else {DOSP: 78, BPUE: 14, B60: 8}, 1))
        elif f == 3: q = sortea(e, {BPUE: 55, DOSP: 25, B80: 14, B00: 6} if not costa else {B00: 60, TORR: 40}, 1)
        else: q = sortea(e, {BPUE: 34, B60: 20, B80: 30, B00: 16} if z != 'ct' else {B60: 34, B80: 36, PARD: 18, B00: 12}, 1) if not costa else TORR
        if t and q in (BAJA, LABR, CHAL, BPUE, DUPL, DOSP) and c == 0: c = 1 if ais else (2 if area[i] / max(lcal[i], 4) > 7.5 else 3)
        # solo hay tejado donde el rectángulo de la planta lo sostiene; si no, azotea
        if c and (lados[i, 2] < (0.9 if c == 1 else 0.93) or lados[i, 1] > (20 if c == 1 else 13) or (c > 1 and lcal[i] < 2.2)): c = 0
        if c == 3 and lados[i, 1] > 8: c = 2
        if q in (B80, PARD): col_ = sortea(e, LAD.get(z, LAD['*']), 2)
        elif q == NAVE: col_ = sortea(e, dict(c_gris=30, c_blanca=34, c_crema=18, c_azul=8, c_verde=4, blanco=6), 2)
        elif q == LABR: col_ = sortea(e, dict(cal=52, blanco=18, hueso=10, arena=6) | (dict(amarillo=12, almagra=8, ocre=12, azulete=8) if z == 'lu' else {}), 2)
        elif q == MODE: col_ = sortea(e, dict(ocre=18, crema=18, vainilla=12, salmon=10, melocoton=9, amarillo=7, verde=6, almagra=6, azulete=4, gris=6, hueso=8), 2)
        elif q == INVE: col_ = 'c_blanca'
        elif q == CANT: col_ = sortea(e, dict(l_pardo=60, l_arena=40), 2)
        elif q in (IGLE, PUBL): col_ = sortea(e, dict(hueso=30, crema=25, arena=15, l_arena=12, melocoton=8, blanco=10), 2)
        else: col_ = sortea(e, R[zp], 2)
        ac_ = sortea(e, dict(hueso=40, blanco=30, piedra=30), 3) if q == MODE else sortea(e, dict(c_azul=1, z_marron=1, z_blanco=3, z_gris=4), 3) if q == NAVE else sortea(e, Z_LA if zp in ('la', 'mg') else Z, 3)
        if q in (B80, PARD) and ac_ in ('z_verde', 'z_azul'): ac_ = 'z_crema'
        if q == DUPL: ac_ = sortea(e, dict(z_blanco=50, z_crema=35, z_piedra=15), 3)
        b_ = 0
        if tienda[i] or k == 'commercial': b_ = 2
        elif q in (B60, B80, B00, PARD, BPUE, TORR) and f >= 3: b_ = 1 if sortea(i, {1: 72, 0: 28}, 4) == 1 else 0
        elif q == MODE and f >= 3: b_ = 1
        kit[i], col[i], aco[i], bajo[i], cub[i] = q, NOM.index(col_), NOM.index(ac_), b_, c
    for la, lo, r, f, q, c, a_, _ in GRUPOS:
        x, z_ = xz(la, lo)
        for i in np.where(np.hypot(C[:, 0] - x, C[:, 1] - z_) < r)[0]:
            if fl[i] != f or area[i] < 60: continue
            kit[i], col[i], aco[i], bajo[i], src[i], cub[i] = q, NOM.index(c), NOM.index(a_), 0, 1, 1
    for t in FOTO.values():
        for i, (q, c, a_, b_, cu) in t.items():
            kit[i], col[i], aco[i], src[i] = q, NOM.index(c), NOM.index(a_), 1
            if b_ is not None: bajo[i] = b_
            if cu is not None: cub[i] = cu
    # cuerpos sin calle: mismo color y acento que la casa a la que están pegados; los de atrás no llevan balcones ni comercio
    for i in range(N):
        if lcal[i] >= 2.2 or kinds[i] not in ('house', 'apartments', 'small', 'tower') or not vec.get(i): continue
        l = [v for v in vec[i] if lcal[v[1]] >= 2.2]
        if l and src[i] == 0: j = max(l)[1]; col[i], aco[i], src[i] = col[j], aco[j], src[j]; kit[i] = kit[j] if kit[j] != MODE or fl[i] > 1 else BAJA; bajo[i] = 0
    ch = lambda a: ''.join(B64[int(v)] for v in a); c3 = np.r_[cod, np.zeros(-len(cod) % 3, np.uint8)].reshape(-1, 3)
    out = dict(about='Estilo de fachada por edificio. src 1 = mirado en foto de licencia libre; 0 = estimado por pueblo, plantas, huella y tejado. Ver docs/REALIDAD.md', n=N, aristas=int(off[-1]), pal=[PAL[k] for k in NOM],
               kit=ch(kit), col=ch(col), aco=ch(aco), bajo=ch(bajo), cub=ch(cub), src=ch(src), par=ch(c3[:, 0] | c3[:, 1] << 2 | c3[:, 2] << 4))
    json.dump(out, open(D('fachadas.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('kits', sorted(collections.Counter(kit.tolist()).items()), '\ncubiertas', collections.Counter(cub.tolist()), 'teja', teja.mean(), '\nparedes', np.bincount(cod), 'tiendas', tienda.sum(), 'foto', src.sum(), 'KB', os.path.getsize(D('fachadas.json')) // 1024)


if __name__ == '__main__': main()
