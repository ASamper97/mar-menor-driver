#!/usr/bin/env python3
"""Cierre de la fase 3: los cinco lugares prioritarios (Calle Mayor, Plaza de San Francisco, Paseo de Alfonso XII,
Zoco de La Manga y Puerto Tomás Maestre) y la identidad específica de Playa Honda, Playa Paraíso, El Mojón y Balsicas.

  python3 tools/plazas.py      # lee data/world.json y el extracto de OSM; escribe data/plazas.json

Todo lo que se coloca sale de una geometría o un punto de OpenStreetMap (identificador citado junto a cada pieza) o de
una fotografía con licencia libre citada en docs/ATTRIBUTION.md. Donde la posición no está cartografiada (los ficus de
San Francisco más allá de los dos árboles de OSM, la torre del Zoco) se dice en 'conf' y en docs/TERRITORIAL_PLAN.md.

Coordenadas del juego: x hacia el este, z hacia el sur (lat = 37.705 - z/110574, lon = -0.855 + x/88077).
"""
import json, math, os, sys
import osmium

ROOT = os.path.join(os.path.dirname(__file__), '..')
PBF = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/osm/murcia.osm.pbf'
LAT0, LON0 = 37.705, -0.855
def xz(lon, lat): return ((lon - LON0) * 88077, (LAT0 - lat) * 110574)

# ------------------------------------------------------------------ OSM: vías y nodos que se usan
WAYS = {
  61494371: 'calle_mayor',        # highway=pedestrian, surface=paving_stones
  1563212384: 'calle_mayor_b',    # continuación hasta el Palacio Consistorial
  359189348: 'plaza_ayto',        # Plaza del Ayuntamiento (area:highway, paving_stones)
  359184916: 'plaza_sf',          # Plaza de San Francisco «La Glorieta» (paving_stones)
  1468605903: 'alfonso_a',        # Puerto de Cartagena (área peatonal del muelle de Alfonso XII)
  1563440218: 'alfonso_b',
  370572920: 'alfonso_paseo',     # footway paving_stones a lo largo del paseo
  338459042: 'alfonso_paseo2',
  552463532: 'zoco_plaza',        # Plaza del Zoco (leisure=park)
  # identidad de núcleos prioritarios
  194986657: 'ph_paseo',          # Playa Honda: paseo marítimo (highway=pedestrian, 637 m)
  240050725: 'pp_paseo',          # Playa Paraíso: paseo marítimo (footway, 637 m)
  212723453: 'mojon_paseo',       # El Mojón: «Paseo Marítimo Mojón» (highway=pedestrian)
  1116618492: 'balsicas_anden',   # Balsicas-Mar Menor: andén (railway=platform)
}
NODES = {
  2797855146: ('statue', 'Isidoro Máiquez', 'bronze', 3.2),
  6095916593: ('bust', 'Augusto', 'bronze', 2.2),
  13299911960: ('bust', 'busto (sin nombre en OSM)', 'bronze', 1.8),
  626073913: ('statue', 'Cristóbal Colón', 'marble', 4.0),
  2797855141: ('bust', 'Carlos III', 'bronze', 2.6),
  2815864439: ('tree', 'ficus OSM', '', 0),
  2815864441: ('tree', 'ficus OSM', '', 0),
}

class H(osmium.SimpleHandler):
    def __init__(self):
        super().__init__(); self.ways = {}; self.nodes = {}; self.buoys = []; self.prom = []; self.coastal = []
    def node(self, n):
        if n.id in NODES: self.nodes[n.id] = xz(n.location.lon, n.location.lat)
        t = n.tags
        if t.get('seamark:type') == 'buoy_lateral':
            x, z = xz(n.location.lon, n.location.lat)
            if 9000 < x < 11800 and -5200 < z < -3400:      # canal del Estacio y bocana de Tomás Maestre
                self.buoys.append(dict(osm=n.id, x=round(x, 1), z=round(z, 1), col=t.get('seamark:buoy_lateral:colour'),
                                       lit=t.get('seamark:light:character', '') + (t.get('seamark:light:group', '') and '(' + t.get('seamark:light:group') + ')')))
    def way(self, w):
        if w.id in WAYS:
            self.ways[WAYS[w.id]] = [xz(q.lon, q.lat) for q in w.nodes]
        t = w.tags
        # paseos marítimos con nombre en los núcleos costeros de la lista prioritaria
        if t.get('highway') in ('footway', 'pedestrian', 'path') and ('Paseo' in t.get('name', '') or t.get('footway') == 'promenade'):
            try: pts = [xz(q.lon, q.lat) for q in w.nodes]
            except Exception: return
            self.prom.append(dict(osm=w.id, name=t.get('name', ''), surf=t.get('surface', ''), pts=pts))

h = H(); h.apply_file(PBF, locations=True)

# ------------------------------------------------------------------ edificios (para medir el ancho de la Calle Mayor)
W = json.load(open(os.path.join(ROOT, 'data/world.json')))
def decode(F):
    out, i = [], 0
    for c in F['n']:
        x = z = 0; pts = []
        for _ in range(c): x += F['p'][i]; z += F['p'][i + 1]; i += 2; pts.append((x / 10, z / 10))
        out.append(pts)
    return out
bp = decode(W['buildings'])
bk = [W['buildingKinds'][k] for k in W['buildings']['kind']]
def cen(p): return (sum(a for a, b in p) / len(p), sum(b for a, b in p) / len(p))
bc = [cen(p) for p in bp]

def ray(x, z, dx, dz, edges, maxd):
    best = maxd
    for (ax, az), (bx, bz) in edges:
        ex, ez = bx - ax, bz - az; den = dx * ez - dz * ex
        if abs(den) < 1e-9: continue
        t = ((ax - x) * ez - (az - z) * ex) / den; u = ((ax - x) * dz - (az - z) * dx) / den
        if 0 < t < best and 0 <= u <= 1: best = t
    return best

def ribbon(pts, maxw=9.0, step=3.0):
    """Cinta a lo largo de una vía peatonal: ancho a cada lado hasta la fachada más próxima (máx. maxw)."""
    xs = [p[0] for p in pts]; zs = [p[1] for p in pts]
    x0, x1, z0, z1 = min(xs) - 30, max(xs) + 30, min(zs) - 30, max(zs) + 30
    edges = []
    for p, (cx, cz) in zip(bp, bc):
        if not (x0 < cx < x1 and z0 < cz < z1): continue
        for q in range(len(p)): edges.append((p[q], p[(q + 1) % len(p)]))
    out = []
    for q in range(len(pts) - 1):
        (ax, az), (bx, bz) = pts[q], pts[q + 1]; L = math.hypot(bx - ax, bz - az); n = max(1, round(L / step))
        tx, tz = (bx - ax) / L, (bz - az) / L
        for k in range(n + (1 if q == len(pts) - 2 else 0)):
            x, z = ax + (bx - ax) * k / n, az + (bz - az) * k / n
            wl = ray(x, z, tz, -tx, edges, maxw); wr = ray(x, z, -tz, tx, edges, maxw)
            out.append([round(x, 2), round(z, 2), round(max(1.5, wl - 0.15), 2), round(max(1.5, wr - 0.15), 2)])
    # suavizado del ancho (las fachadas tienen entrantes de portales y miradores)
    for _ in range(2):
        for i in range(1, len(out) - 1):
            for c in (2, 3): out[i][c] = round((out[i - 1][c] + 2 * out[i][c] + out[i + 1][c]) / 4, 2)
    return out

def poly(name): return [[round(x, 2), round(z, 2)] for x, z in h.ways[name]]

def pip(x, z, p):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        xi, zi = p[i]; xj, zj = p[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c

out = dict(src='tools/plazas.py', pav=[], ficus=[], planters=[], statues=[], palms=[], cleartrees=[], recolor=[], arcades=[],
           towers=[], buoys=[], kiosks=[], conf={})

# ------------------------------------------------------------------ 1. Calle Mayor de Cartagena
mayor = h.ways['calle_mayor'] + h.ways['calle_mayor_b'][1:]
out['pav'].append(dict(id='calle_mayor', k='mayor', r=ribbon(mayor, 8.0)))
out['pav'].append(dict(id='plaza_ayto', k='plaza', p=poly('plaza_ayto')))
out['conf']['calle_mayor'] = ('trazado: OSM vías 61494371 y 1563212384 (peatonal, paving_stones); ancho: hasta la fachada más '
                             'próxima de world.json; pavimento: losas claras pulidas con bandas transversales oscuras '
                             '(Commons: «Calle Mayor in Cartagena, Spain.jpg», «Calle Mayor2.JPG»); dibujo exacto de las bandas '
                             'estimado')

# ------------------------------------------------------------------ 2. Plaza de San Francisco
sf = poly('plaza_sf')
out['pav'].append(dict(id='plaza_sf', k='plaza', p=sf))
# arboleda de Ficus macrophylla: OSM solo tiene dos nodos de árbol (2815864439 y 2815864441); las fotografías (Commons
# «Bayán australiano (Ficus macrophylla), plaza de San Francisco», «20211116.Cartagena, Spain.-029/-027») muestran
# una arboleda de copas unidas en el centro de la plaza con la estatua de Máiquez a un lado. Se colocan seis ejemplares
# en dos filas a lo largo del eje largo de la plaza, pasando por los dos árboles de OSM.
t1, t2 = h.nodes[2815864439], h.nodes[2815864441]
ux, uz = t2[0] - t1[0], t2[1] - t1[1]; L = math.hypot(ux, uz); ux, uz = ux / L, uz / L
px, pz = -uz, ux
cands = []
for a in (-0.15, 0.35, 0.85):
    for s in (-1, 1):
        x = t1[0] + ux * L * a + px * s * 8.5; z = t1[1] + uz * L * a + pz * s * 8.5
        if pip(x, z, sf): cands.append((round(x, 1), round(z, 1)))
for i, (x, z) in enumerate(cands):
    out['ficus'].append([x, z, round(1.0 + 0.08 * ((i * 7) % 3), 2), round((i * 1.7) % 6.28, 2)])
    out['planters'].append([x, z, 3.4])
    out['cleartrees'].append([x, z, 9.0])
for nid in (2815864439, 2815864441): out['cleartrees'].append([round(h.nodes[nid][0], 1), round(h.nodes[nid][1], 1), 6.0])
out['conf']['plaza_sf'] = (f'{len(cands)} ficus: dos sobre los árboles de OSM y el resto en las mismas filas (posición '
                           'aproximada, número estimado de las fotografías); bancos-jardinera de azulejo azul (foto '
                           'Commons «+26.112.2021 in Cartagena. 12.jpg»); Isidoro Máiquez (OSM 2797855146, José Ortells, 1927) '
                           'y Augusto (OSM 6095916593) en sus nodos')

# ------------------------------------------------------------------ 3. Paseo de Alfonso XII
for k in ('alfonso_a', 'alfonso_b'): out['pav'].append(dict(id=k, k='paseo', p=poly(k)))
for k in ('alfonso_paseo', 'alfonso_paseo2'):
    pts = h.ways[k]
    out['pav'].append(dict(id=k, k='paseo', r=[[round(x, 2), round(z, 2), 3.0, 3.0] for x, z in pts]))
# las dos filas de árboles de OSM junto a la calzada (x < -11250, z 11835..11858) son Washingtonia (fuente: itrem.carm.es,
# Paseo de la Muralla del Mar; foto CC0 «Paseo Alfonso XII, Cartagena, Spain.jpg»)
out['palms'].append(dict(box=[-11460, 11832, -11250, 11860], sp='washingtonia'))
out['conf']['alfonso'] = ('pavimento de losas en las áreas peatonales del muelle (OSM 1468605903, 1563440218) y en los paseos '
                          '370572920 y 338459042; filas de árboles de OSM junto a la calzada como Washingtonia (especie por '
                          'fila, no árbol a árbol); Colón (OSM 626073913, mármol) y Carlos III (OSM 2797855141, busto)')

# ------------------------------------------------------------------ estatuas y bustos (nodos de OSM)
for nid, (t, name, mat, ped) in NODES.items():
    if t == 'tree' or nid not in h.nodes: continue
    x, z = h.nodes[nid]
    out['statues'].append(dict(osm=nid, x=round(x, 1), z=round(z, 1), t=t, name=name, mat=mat, ped=ped))

# ------------------------------------------------------------------ 4. Zoco de La Manga (Alcazaba Zoco)
# Conjunto comercial de 1-2 plantas encalado, con arcos y tejado de teja, y una torre blanca (foto Commons «Alcazaba
# Zoco (20230508 123227).jpg»). Edificios commercial de world.json alrededor de la Plaza del Zoco (OSM 552463532) y de las
# paradas de autobús «Zoco» (OSM 3634925403, 3634964517).
zoco = []
for i, ((cx, cz), k) in enumerate(zip(bc, bk)):
    if k == 'commercial' and 10920 < cx < 11000 and 3695 < cz < 3805: zoco.append(i)
for i in zoco:
    out['recolor'].append([round(bc[i][0], 2), round(bc[i][1], 2), '#f3efe6', 1])
    p = bp[i]; n = len(p)
    area = sum(p[q][0] * p[(q + 1) % n][1] - p[(q + 1) % n][0] * p[q][1] for q in range(n)) / 2
    for q in range(n):
        (ax, az), (bx, bz) = p[q], p[(q + 1) % n]
        L = math.hypot(bx - ax, bz - az)
        if L < 6: continue
        # normal hacia fuera
        nx, nz = (bz - az) / L, -(bx - ax) / L
        if area < 0: nx, nz = -nx, -nz
        mx, mz = (ax + bx) / 2 + nx * 1.2, (az + bz) / 2 + nz * 1.2
        # solo lados exteriores (que no tocan otro edificio del conjunto)
        if any(pip(mx, mz, bp[j]) for j in zoco if j != i): continue
        out['arcades'].append([round(ax, 2), round(az, 2), round(bx, 2), round(bz, 2), round(nx, 3), round(nz, 3), 3.2])
big = max(zoco, key=lambda i: abs(sum(bp[i][q][0] * bp[i][(q + 1) % len(bp[i])][1] - bp[i][(q + 1) % len(bp[i])][0] * bp[i][q][1] for q in range(len(bp[i])))))
out['towers'].append(dict(id='torre_zoco', x=round(bc[big][0], 1), z=round(bc[big][1], 1), w=3.6, h=24.0))
out['conf']['zoco'] = (f'{len(zoco)} edificios comerciales encalados y con teja; {len(out["arcades"])} lados exteriores con arcos; '
                       'torre blanca sobre el edificio mayor del conjunto: existe en la fotografía, pero su posición exacta y su '
                       'altura (24 m) son estimadas')

# ------------------------------------------------------------------ 5. Puerto Tomás Maestre
for b in h.buoys: out['buoys'].append(b)
out['conf']['tomas_maestre'] = (f'{len(h.buoys)} boyas laterales (IALA A, verdes a estribor y rojas a babor) del canal del '
                                'Estacio y de la bocana, de OSM con su característica de luz; la luz verde del morro del dique '
                                '(Fl.G.5s7m según el aviso a navegantes) no está cartografiada y no se coloca')

# ------------------------------------------------------------------ núcleos prioritarios
# Playa Honda y Playa Paraíso: paseos marítimos continuos (OSM 194986657 y 240050725); la ficha municipal de Playa Honda
# los da como «Paseo Marítimo: Sí» (cartagena.es, carta de servicios) y la foto «Amanecer en el Mar Menor .jpg» (Commons,
# CC BY-SA 3.0, ficha de Playa Honda en Wikipedia) muestra el paseo enlosado con palmeras y farolas.
# El Mojón: «Paseo Marítimo Mojón» (OSM 212723453); fotos «MOJON001-005.jpg» (Commons, CC BY 2.5): suelo claro, farolas negras
# de farol y palmeras.
for k, nm in (('ph_paseo', 'Playa Honda'), ('pp_paseo', 'Playa Paraíso'), ('mojon_paseo', 'El Mojón')):
    pts = h.ways[k]
    out['pav'].append(dict(id=k, k='promenade', r=[[round(x, 2), round(z, 2), 2.6, 2.6] for x, z in pts], name=nm))
out['lamps'] = []
for k, sp in (('ph_paseo', 24.0), ('pp_paseo', 24.0), ('mojon_paseo', 20.0)):
    pts = h.ways[k]; acc = sp / 2
    for q in range(len(pts) - 1):
        (ax, az), (bx, bz) = pts[q], pts[q + 1]; L = math.hypot(bx - ax, bz - az)
        while acc < L:
            t = acc / L; x, z = ax + (bx - ax) * t, az + (bz - az) * t
            nx, nz = (bz - az) / L, -(bx - ax) / L
            out['lamps'].append([round(x + nx * 2.2, 2), round(z + nz * 2.2, 2), 'farol']); acc += sp
        acc -= L
out['conf']['paseos'] = ('pavimento claro a lo largo de los paseos de OSM (ancho 5,2 m estimado) y farolas negras de farol cada '
                         '20-24 m (separación estimada de las fotografías; OSM no tiene las farolas de estos paseos)')
# Balsicas-Mar Menor: andén de OSM (1116618492) a 0,55 m sobre el carril con borde de seguridad; estación de 2 andenes y
# 2 vías, línea Chinchilla-Cartagena sin electrificar (es.wikipedia, «Estación de Balsicas-Mar Menor»)
out['platforms'] = [dict(id='balsicas', p=poly('balsicas_anden'), h=0.55)]
out['conf']['balsicas'] = ('andén de OSM con borde de seguridad; la locomotora monumento (OSM 2278356897) no se coloca porque no '
                           'se ha podido verificar el modelo; el Castillo de Ros (casona con torre almenada, C/ Clemente Canto, '
                           'itrem.carm.es) no tiene planta identificable en OSM')

json.dump(out, open(os.path.join(ROOT, 'data/plazas.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('pavimentos', len(out['pav']), 'ficus', len(out['ficus']), 'estatuas', len(out['statues']), 'zoco', len(out['recolor']),
      'arcos', len(out['arcades']), 'boyas', len(out['buoys']))
for k, v in out['conf'].items(): print(' ', k, ':', v)
for p in out['pav']: print('  pav', p['id'], p['k'], len(p.get('r') or p.get('p')), p.get('name', ''))
