"""Datos reales para la identidad territorial (fase 3): patrimonio minero, marquesinas, contenedores y carteles de
entrada a las poblaciones. Lee el extracto de OpenStreetMap de la Región de Murcia y data/world.json; escribe
data/territory.json en coordenadas del juego (metros, x al este, z al sur).

  python3 tools/territory.py murcia-latest.osm.pbf

- chimeneas (man_made=chimney), pozos mineros (man_made=mineshaft), castilletes (historic con «castillete» en el nombre
  o man_made=headframe), paradas de autobús (highway=bus_stop; marquesina si shelter=yes o sin dato en suelo urbano),
  puntos de reciclaje (amenity=recycling)
- entradas de población: donde una carretera principal cruza el borde del núcleo (círculo de la zona de
  src/territory.js, solo núcleos con nombre de población), con el lado y la orientación de quien entra
"""
import json, math, re, sys
import osmium

LAT0, LON0 = 37.705, -0.855
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
S, W, N, E = 37.55, -1.03, 37.86, -0.68
def xz(lat, lon): return round((lon - LON0) * KX, 1), round((LAT0 - lat) * KZ, 1)

class H(osmium.SimpleHandler):
    def __init__(s):
        super().__init__(); s.ch = []; s.sh = []; s.hf = []; s.bus = []; s.rec = []
    def node(s, n):
        if not n.tags: return
        lat, lon = n.location.lat, n.location.lon
        if not (S <= lat <= N and W <= lon <= E): return
        t = {k.k: k.v for k in n.tags}
        x, z = xz(lat, lon)
        mm, hi = t.get('man_made'), t.get('historic')
        if mm == 'chimney': s.ch.append([x, z, t.get('name', '')])
        elif mm == 'mineshaft': s.sh.append([x, z, 2.0])
        elif mm == 'headframe' or (hi and 'castillete' in t.get('name', '').lower()): s.hf.append([x, z, t.get('name', '')])
        elif t.get('highway') == 'bus_stop': s.bus.append([x, z, {'yes': 1, 'no': 0}.get(t.get('shelter'), -1), t.get('name', '')])
        elif t.get('amenity') == 'recycling': s.rec.append([x, z])
    def area(s, a):
        t = {k.k: k.v for k in a.tags}
        if t.get('man_made') not in ('chimney', 'mineshaft'): return
        try:
            for r in a.outer_rings():
                lat = sum(nd.lat for nd in r) / len(r); lon = sum(nd.lon for nd in r) / len(r)
                if S <= lat <= N and W <= lon <= E:
                    x, z = xz(lat, lon)
                    if t['man_made'] == 'chimney': s.ch.append([x, z, t.get('name', '')])
                    else:
                        # radio del brocal a partir del contorno cartografiado (cercado del pozo)
                        rr = max(math.hypot(*(lambda p: (p[0] - x, p[1] - z))(xz(nd.lat, nd.lon))) for nd in r)
                        s.sh.append([x, z, round(min(rr, 12), 1)])
                break
        except Exception: pass

h = H(); h.apply_file(sys.argv[1], locations=True)
# chimeneas repetidas (nodo y edificio): una por cada 6 m
ch = []
for c in h.ch:
    if all(math.hypot(c[0] - d[0], c[1] - d[1]) > 6 for d in ch): ch.append(c)

W_ = json.load(open('data/world.json'))
R = W_['roads']; kinds = W_['roadKinds']
roads = []; i = 0
for k, n in enumerate(R['n']):
    x = z = 0; pts = []
    for _ in range(n): x += R['p'][i]; z += R['p'][i + 1]; i += 2; pts.append((x / 10, z / 10))
    roads.append((kinds[R['kind'][k]], pts, (R['w'][k] / 10) if R.get('w') else 6.0))
# rejilla de tramos
G = {}
for ri, (kd, pts, w) in enumerate(roads):
    if kd in ('footway', 'path', 'steps', 'cycleway', 'bridleway', 'track'): continue
    for j in range(len(pts) - 1):
        a, b = pts[j], pts[j + 1]
        for gx in range(int(min(a[0], b[0]) // 50), int(max(a[0], b[0]) // 50) + 1):
            for gz in range(int(min(a[1], b[1]) // 50), int(max(a[1], b[1]) // 50) + 1):
                G.setdefault((gx, gz), []).append((ri, j))
def nearest(x, z, rmax=40):
    best = None
    for gx in range(int((x - rmax) // 50), int((x + rmax) // 50) + 1):
        for gz in range(int((z - rmax) // 50), int((z + rmax) // 50) + 1):
            for ri, j in G.get((gx, gz), []):
                a, b = roads[ri][1][j], roads[ri][1][j + 1]
                dx, dz = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dz * dz or 1
                t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); px, pz = a[0] + dx * t, a[1] + dz * t
                d = math.hypot(x - px, z - pz)
                if best is None or d < best[0]: best = (d, px, pz, dx, dz, roads[ri][2])
    return best
bus = []
for x, z, sh, name in h.bus:
    nr = nearest(x, z)
    if not nr or nr[0] > 30: continue
    d, px, pz, dx, dz, w = nr; L = math.hypot(dx, dz) or 1; tx, tz = dx / L, dz / L
    # lado de la parada respecto a la carretera (si el nodo está en el eje, a la derecha del sentido del tramo)
    side = 1 if (x - px) * (-tz) + (z - pz) * tx >= 0 else -1
    off = w / 2 + 2.2
    bx, bz = px + (-tz) * side * off, pz + tx * side * off
    # ángulo de la normal que mira a la calzada (la marquesina abre hacia la carretera)
    bus.append([round(bx, 1), round(bz, 1), round(math.atan2(px - bx, pz - bz), 3), sh, name])

# entradas de población: zonas de src/territory.js que son núcleos (no urbanizaciones, campos de golf ni barrios)
src = open('src/territory.js', encoding='utf8').read()
Z = [(m.group(1), float(m.group(2)), float(m.group(3)), float(m.group(4))) for m in re.finditer(r"\['([^']+)', (-?\d+), (-?\d+), (\d+), FAM\.\w+\]", src)]
SKIP = re.compile(r'urbanizaci|golf|barrios|ensanche|casco|calle mayor|franja|santa luc|club|villa nanitos|colonia', re.I)
entries = []
for name, cx, cz, r in Z:
    if SKIP.search(name): continue
    label = name.split(' (')[0].split(':')[0]
    label = {'El Carmolí y Punta Brava': 'El Carmolí', 'Los Narejos y Punta Calera': 'Los Narejos', 'Cala Flores y Cala Reona': 'Cala Flores', 'La Manga Club y Atamaría': 'Atamaría', 'El Mojón': 'El Mojón'}.get(label, label)
    if name.startswith('La Unión:'): continue
    for kd, pts, w in roads:
        if kd not in ('primary', 'secondary', 'tertiary', 'trunk', 'unclassified'): continue
        for j in range(len(pts) - 1):
            a, b = pts[j], pts[j + 1]
            da, db = math.hypot(a[0] - cx, a[1] - cz), math.hypot(b[0] - cx, b[1] - cz)
            if (da - r) * (db - r) >= 0: continue
            t = (da - r) / (da - db); px, pz = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            # sentido de entrada: del exterior al interior
            ox, oz = (a, b) if da > db else (b, a)
            dx, dz = oz[0] - ox[0], oz[1] - ox[1]; L = math.hypot(dx, dz) or 1; tx, tz = dx / L, dz / L
            off = w / 2 + 1.8
            sx, sz = px + (-tz) * off, pz + tx * off  # a la derecha de quien entra (con z al sur, la derecha de (tx, tz) es (-tz, tx))
            if any(math.hypot(sx - e[0], sz - e[1]) < 60 for e in entries): continue
            entries.append([round(sx, 1), round(sz, 1), round(math.atan2(-tx, -tz), 3), label])
out = dict(chimneys=[[c[0], c[1]] for c in ch], shafts=h.sh, headframes=h.hf, bus=bus, recycling=h.rec, entries=entries,
           about='OpenStreetMap contributors (ODbL 1.0)')
json.dump(out, open('data/territory.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print({k: len(v) for k, v in out.items() if isinstance(v, list)})
