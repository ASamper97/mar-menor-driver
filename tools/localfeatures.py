"""Inventario de rasgos locales por núcleo (fase 3, cierre): qué hay cartografiado en OpenStreetMap dentro de cada núcleo
de población de data/places.json, como base de la revisión individual.

  python3 tools/localfeatures.py murcia-latest.osm.pbf   → data/localfeatures.json

Para cada elemento se guarda la clase, el nombre, la posición en coordenadas del juego y, si es un polígono, su planta.
Clases: templo (amenity=place_of_worship), ayuntamiento (amenity=townhall), plaza (place=square o área peatonal con
nombre), parque (leisure=park con nombre), pantalan (man_made=pier), balneario (pier o edificio con «balneario» en
el nombre), paseo (vía peatonal o paseo con nombre «Paseo…»), molino (man_made=windmill), patrimonio (historic=*),
fuente (amenity=fountain), playa (natural=beach con nombre), puerto (leisure=marina / harbour), monumento
(historic=memorial|monument, tourism=artwork con nombre), museo (tourism=museum), mercado (amenity=marketplace).
"""
import json, math, sys, os
import osmium

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
LAT0, LON0 = 37.705, -0.855
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
S, W, N, E = 37.55, -1.03, 37.86, -0.68
def xz(lat, lon): return round((lon - LON0) * KX, 1), round((LAT0 - lat) * KZ, 1)

def cls(t):
    n = t.get('name', '')
    nl = n.lower()
    if t.get('amenity') == 'place_of_worship': return 'templo'
    if t.get('amenity') == 'townhall': return 'ayuntamiento'
    if 'balneario' in nl: return 'balneario'
    if t.get('man_made') == 'pier': return 'pantalan'
    if t.get('man_made') == 'windmill' or 'molino' in nl and t.get('historic'): return 'molino'
    if t.get('place') == 'square' or (t.get('highway') == 'pedestrian' and t.get('area') == 'yes' and n): return 'plaza'
    if t.get('leisure') == 'park' and n: return 'parque'
    if t.get('amenity') == 'fountain': return 'fuente'
    if t.get('natural') == 'beach' and n: return 'playa'
    if t.get('leisure') == 'marina' or t.get('harbour') or t.get('landuse') == 'harbour': return 'puerto'
    if t.get('tourism') == 'museum': return 'museo'
    if t.get('amenity') == 'marketplace': return 'mercado'
    if t.get('historic') in ('memorial', 'monument') or (t.get('tourism') == 'artwork' and n): return 'monumento'
    if t.get('historic') and n: return 'patrimonio'
    if n.lower().startswith(('paseo', 'avenida del mar', 'explanada')) and t.get('highway') in ('pedestrian', 'footway', 'living_street', 'path', 'residential', 'unclassified', 'service'): return 'paseo'
    return None

class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.f = []
    def add(s, t, pts, kind):
        c = cls(t)
        if not c: return
        x = sum(p[0] for p in pts) / len(pts); z = sum(p[1] for p in pts) / len(pts)
        if not (-15412 < x < 15412 and -17139 < z < 17139): return
        d = {'c': c, 'n': t.get('name', ''), 'x': round(x, 1), 'z': round(z, 1), 'k': kind}
        for k in ('religion', 'denomination', 'building', 'historic', 'heritage', 'wikidata', 'wikipedia', 'start_date', 'material', 'artwork_type', 'man_made', 'surface'):
            if k in t: d[k] = t[k]
        if kind != 'n' and len(pts) > 1: d['p'] = [[round(a, 1), round(b, 1)] for a, b in pts]
        s.f.append(d)
    def node(s, n):
        if not n.tags: return
        t = {k.k: k.v for k in n.tags}
        if cls(t): s.add(t, [xz(n.location.lat, n.location.lon)], 'n')
    def way(s, w):
        t = {k.k: k.v for k in w.tags}
        if not cls(t) or w.is_closed() and t.get('area') != 'no' and (t.get('building') or t.get('amenity') or t.get('leisure') or t.get('place') or t.get('natural') or t.get('landuse')): return  # las áreas cerradas, en area()
        try: pts = [xz(nd.lat, nd.lon) for nd in w.nodes]
        except Exception: return
        s.add(t, pts, 'w')
    def area(s, a):
        t = {k.k: k.v for k in a.tags}
        if not cls(t): return
        try:
            for r in a.outer_rings():
                s.add(t, [xz(nd.lat, nd.lon) for nd in r], 'a'); break
        except Exception: pass

h = H(); h.apply_file(sys.argv[1], locations=True)
P = json.load(open(f'{ROOT}/data/places.json'))
cores = [p for p in P if p['cls'] == 'núcleo de población']
R = lambda p: 1800 if p['nb'] > 8000 else 1200 if p['nb'] > 2500 else 900 if p['nb'] > 800 else 600
out = {}
for f in h.f:
    best = None
    for p in cores:
        d = math.hypot(p['x'] - f['x'], p['z'] - f['z'])
        if d < R(p) and (best is None or d < best[0]): best = (d, p)
    f['nucleo'] = best[1]['name'] if best else None
json.dump(h.f, open(f'{ROOT}/data/localfeatures.json', 'w'), ensure_ascii=False, separators=(',', ':'))
import collections
by = collections.defaultdict(collections.Counter)
for f in h.f:
    if f['nucleo']: by[f['nucleo']][f['c']] += 1
for p in sorted(cores, key=lambda p: -p['nb']): print(p['name'], dict(by[p['name']]))
