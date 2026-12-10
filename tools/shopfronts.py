"""Dónde puede haber escaparates (fase 3, cierre). El sombreador ponía comercio en la planta baja de todos los bloques
de pisos, también en los lados que dan a un patio, en urbanizaciones de playa y en pedanías sin tiendas. Esta
herramienta usa los usos de OSM: para cada edificio que admite comercio (pisos, comercial, hotel, equipamiento,
torre) marca qué lados dan a una calle (a menos de 16 m del eje de una vía rodada o peatonal) y si hay algún comercio de OSM
(shop=*, bares, restaurantes, cafeterías, bancos, farmacias…) a menos de 15 m de su contorno. world.js decide con eso y con la familia
de la zona (ver noShop en world.js). Escribe data/shopedges.json.

  python3 tools/shopfronts.py murcia-latest.osm.pbf
"""
import json, math, os, sys
import osmium
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
LAT0, LON0 = 37.705, -0.855
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
def xz(lat, lon): return ((lon - LON0) * KX, (LAT0 - lat) * KZ)
AM = {'restaurant', 'bar', 'cafe', 'fast_food', 'bank', 'pharmacy', 'pub', 'ice_cream', 'post_office', 'bureau_de_change', 'marketplace'}
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.pts = []
    def node(s, n):
        t = n.tags
        if 'shop' in t or t.get('amenity') in AM or 'office' in t:
            x, z = xz(n.location.lat, n.location.lon)
            if -15500 < x < 15500 and -17200 < z < 17200: s.pts.append((x, z))
    def area(s, a):
        t = a.tags
        if 'shop' in t or t.get('amenity') in AM:
            try:
                for r in a.outer_rings():
                    lat = sum(nd.lat for nd in r) / len(r); lon = sum(nd.lon for nd in r) / len(r)
                    x, z = xz(lat, lon)
                    if -15500 < x < 15500 and -17200 < z < 17200: s.pts.append((x, z))
                    break
            except Exception: pass
h = H(); h.apply_file(sys.argv[1], locations=True)
W = json.load(open(f'{ROOT}/data/world.json'))
def decode(F):
    out, i = [], 0
    for c in F['n']:
        x = z = 0; pts = []
        for _ in range(c): x += F['p'][i]; z += F['p'][i + 1]; i += 2; pts.append((x / 10, z / 10))
        out.append(pts)
    return out
bp = decode(W['buildings']); rp = decode(W['roads']); rk = [W['roadKinds'][k] for k in W['roads']['kind']]
KIND = W['buildingKinds']; CAP = {'apartments', 'commercial', 'hotel', 'civic', 'tower'}
G = 40
segs = {}
for j, r in enumerate(rp):
    if rk[j] in ('path', 'track', 'steps', 'bridleway', 'cycleway', 'motorway', 'motorway_link'): continue
    for k in range(len(r) - 1):
        (ax, az), (bx, bz) = r[k], r[k + 1]
        for gx in range(int(min(ax, bx) // G) - 1, int(max(ax, bx) // G) + 2):
            for gz in range(int(min(az, bz) // G) - 1, int(max(az, bz) // G) + 2):
                segs.setdefault((gx, gz), []).append((ax, az, bx, bz))
cg = {}
for x, z in h.pts: cg.setdefault((int(x // G), int(z // G)), []).append((x, z))
def seg_d(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1e-9
    t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return math.hypot(px - ax - dx * t, pz - az - dz * t)
out = []; nEdges = nStreet = nCom = 0
for i, p in enumerate(bp):
    if KIND[W['buildings']['kind'][i]] not in CAP: continue
    n = len(p); cx = sum(a for a, b in p) / n; cz = sum(b for a, b in p) / n
    mask = 0
    for q in range(n):
        (ax, az), (bx, bz) = p[q], p[(q + 1) % n]
        if math.hypot(bx - ax, bz - az) < 3: continue
        mx, mz = (ax + bx) / 2, (az + bz) / 2; nEdges += 1
        if any(seg_d(mx, mz, *s) < 16 for s in segs.get((int(mx // G), int(mz // G)), ())): mask |= 1 << min(q, 30); nStreet += 1
    near = [pt for gx in (-2, -1, 0, 1, 2) for gz in (-2, -1, 0, 1, 2) for pt in cg.get((int(cx // G) + gx, int(cz // G) + gz), ())]
    com = any(min(seg_d(x, z, *p[q], *p[(q + 1) % n]) for q in range(n)) < 15 for x, z in near)
    nCom += com
    out.append([i, mask, 1 if com else 0])
json.dump(dict(about='Lados con calle y comercio de OSM cerca, por edificio (tools/shopfronts.py; OSM ODbL)', b=out),
          open(f'{ROOT}/data/shopedges.json', 'w'), separators=(',', ':'))
print('edificios', len(out), 'con comercio cerca', nCom, 'lados', nEdges, 'a la calle', nStreet, 'comercios OSM', len(h.pts))
