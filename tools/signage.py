"""Señalización con texto real: placas de nombre de calle en las esquinas y paneles de autovía.

Uso: python3 tools/signage.py <murcia.osm.pbf> <data/world.json> <data/signage.json>

- Placas de calle: se colocan en la fachada del edificio de cada esquina, a 0,95 m de la arista y con el
  centro a 3,5 m de la acera, como piden las instrucciones técnicas del Ayuntamiento de Cartagena
  (placa azul ultramar RAL 5002, rótulo blanco, escudo arriba a la izquierda). Fuera del término de
  Cartagena se usa una placa blanca genérica.
- Paneles de autovía: salidas (motorway_link con destination) con su número de salida (motorway_junction),
  destinos y referencias de carretera de OpenStreetMap; preaviso a 500 m y cartel flecha en la bifurcación.
"""
import json, math, sys
from collections import defaultdict
import osmium
from shapely.geometry import Polygon, MultiPolygon, Point
from shapely.ops import unary_union

LAT0, LON0 = 37.705, -0.855
KX = 111320.0 * math.cos(math.radians(LAT0))
KZ = 110574.0
def proj(lat, lon): return ((lon - LON0) * KX, (LAT0 - lat) * KZ)

URBAN = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian'}
FAST = {'motorway', 'trunk', 'motorway_link', 'trunk_link'}


class H(osmium.SimpleHandler):
    def __init__(self, bounds):
        super().__init__()
        self.b = bounds; self.ways = []; self.junctions = {}; self.munis = {}
    def inb(self, x, z):
        (x0, z0), (x1, z1) = self.b
        return x0 - 3000 <= x <= x1 + 3000 and z0 - 3000 <= z <= z1 + 3000
    def node(self, n):
        if n.tags.get('highway') == 'motorway_junction':
            x, z = proj(n.location.lat, n.location.lon)
            if self.inb(x, z): self.junctions[n.id] = (n.tags.get('ref') or '', n.tags.get('name') or '', x, z)
    def way(self, w):
        t = w.tags; hw = t.get('highway')
        if hw not in FAST: return
        try: pts = [proj(n.location.lat, n.location.lon) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if not any(self.inb(x, z) for x, z in pts): return
        nodes = [n.ref for n in w.nodes]
        if t.get('oneway') == '-1': pts, nodes = pts[::-1], nodes[::-1]
        self.ways.append(dict(kind=hw, pts=pts, nodes=nodes, ref=t.get('ref', ''), lanes=int(float(t.get('lanes', '0') or 0)) if (t.get('lanes', '') or '').replace('.', '').isdigit() else 0,
                              dest=t.get('destination', ''), dref=t.get('destination:ref', ''), jref=t.get('junction:ref', ''),
                              colour=t.get('ref:colour', '')))
    def area(self, a):
        t = a.tags
        if a.from_way() or t.get('boundary') != 'administrative' or t.get('admin_level') != '8': return
        polys = []
        try:
            for outer in a.outer_rings():
                ring = [proj(n.lat, n.lon) for n in outer]
                holes = [[proj(n.lat, n.lon) for n in inner] for inner in a.inner_rings(outer)]
                if len(ring) >= 4: polys.append(Polygon(ring, holes))
        except osmium.InvalidLocationError:
            return
        if polys:
            g = unary_union([p.buffer(0) for p in polys])
            if any(self.inb(*c) for c in (g.centroid.coords[0],)) or g.intersects(Polygon([(self.b[0][0], self.b[0][1]), (self.b[1][0], self.b[0][1]), (self.b[1][0], self.b[1][1]), (self.b[0][0], self.b[1][1])])):
                self.munis[t.get('name', '')] = g


def decode(flat, counts):
    out, o = [], 0
    for n in counts:
        x = z = 0; pts = []
        for k in range(n):
            x += flat[2 * (o + k)]; z += flat[2 * (o + k) + 1]; pts.append((x / 10, z / 10))
        out.append(pts); o += n
    return out


# ---------------------------------------------------------------- placas de calle
def split_name(name):
    """'Calle del Carmen' → ('Calle del', 'Carmen'): tipo de vía pequeño y nombre principal."""
    types = ['Avenida', 'Calle', 'Plaza', 'Paseo', 'Callejón', 'Travesía', 'Camino', 'Carretera', 'Glorieta', 'Rambla',
             'Ronda', 'Alameda', 'Bulevar', 'Pasaje', 'Plazuela', 'Cuesta', 'Explanada', 'Muelle', 'Urbanización', 'Vía', 'Senda', 'Gran Vía']
    w = name.split(' ')
    for t in sorted(types, key=len, reverse=True):
        tw = t.split(' ')
        if [s.lower() for s in w[:len(tw)]] == [s.lower() for s in tw] and len(w) > len(tw):
            rest = w[len(tw):]; pre = []
            while rest and rest[0].lower() in ('de', 'del', 'la', 'las', 'los', 'el') and len(rest) > 1:
                pre.append(rest.pop(0))
            return ' '.join(w[:len(tw)] + pre), ' '.join(rest)
    return '', name


def street_plates(W, munis):
    R, B = W['roads'], W['buildings']
    kinds, names = W['roadKinds'], W['names']
    roads = decode(R['p'], R['n'])
    nodes, o = [], 0
    for n in R['n']: nodes.append(R['nodes'][o:o + n]); o += n
    bl = decode(B['p'], B['n'])
    bh = [h / 10 for h in B['h']]
    # aristas de fachada en una rejilla de 16 m
    G = 16.0; grid = defaultdict(list)
    for bi, pts in enumerate(bl):
        if len(pts) < 3: continue
        for k in range(len(pts)):
            a, b = pts[k], pts[(k + 1) % len(pts)]
            L = math.hypot(b[0] - a[0], b[1] - a[1])
            if L < 1.6: continue
            for gx in range(int(min(a[0], b[0]) // G), int(max(a[0], b[0]) // G) + 1):
                for gz in range(int(min(a[1], b[1]) // G), int(max(a[1], b[1]) // G) + 1):
                    grid[(gx, gz)].append((a, b, bi, L))
    # centro del polígono de cada edificio, para saber qué lado de la arista es la calle
    inc = defaultdict(set)
    for i, ns in enumerate(nodes):
        for nd in ns: inc[nd].add(i)

    def wall_near(px, pz, d, maxd=8.0):
        best = None
        for gx in range(int((px - maxd) // G), int((px + maxd) // G) + 1):
            for gz in range(int((pz - maxd) // G), int((pz + maxd) // G) + 1):
                for a, b, bi, L in grid.get((gx, gz), ()):
                    ex, ez = (b[0] - a[0]) / L, (b[1] - a[1]) / L
                    if abs(ex * d[0] + ez * d[1]) < 0.85: continue
                    t = max(0.0, min(L, (px - a[0]) * ex + (pz - a[1]) * ez))
                    qx, qz = a[0] + ex * t, a[1] + ez * t
                    dd = math.hypot(px - qx, pz - qz)
                    if dd < maxd and (best is None or dd < best[0]): best = (dd, a, b, bi, L, ex, ez, qx, qz)
        return best

    def muni_of(x, z):
        p = Point(x, z)
        for nm, g in munis.items():
            if g.contains(p): return nm
        return ''

    plates, pnames, pidx, byname = [], [], {}, defaultdict(list)
    def add_plate(name, x, z, nx, nz, y, style):
        for (ox, oz) in byname[name]:
            if (ox - x) ** 2 + (oz - z) ** 2 < 22 ** 2: return False
        byname[name].append((x, z))
        if name not in pidx:
            pidx[name] = len(pnames); pnames.append(split_name(name))
        plates.append([round(x, 2), round(z, 2), round(math.atan2(nx, nz), 3), round(y, 2), pidx[name], style])
        return True

    def try_side(name, nx_, nz_, d, side, w, along, style_fn, junction=None):
        # punto en la acera de ese lado, unos metros más allá del cruce
        px = nx_ + d[0] * along + (-d[1]) * side * (w / 2 + 2.2)
        pz = nz_ + d[1] * along + d[0] * side * (w / 2 + 2.2)
        hit = wall_near(px, pz, d)
        if not hit: return False
        dd, a, b, bi, L, ex, ez, qx, qz = hit
        # junto a la esquina más cercana al cruce: 0,95 m desde la arista del edificio
        if junction is not None:
            ca = math.hypot(a[0] - junction[0], a[1] - junction[1]); cb = math.hypot(b[0] - junction[0], b[1] - junction[1])
            c, sgn = (a, 1) if ca < cb else (b, -1)
            if L > 2.2 and math.hypot(c[0] - junction[0], c[1] - junction[1]) < 25:
                qx, qz = c[0] + ex * sgn * 0.95, c[1] + ez * sgn * 0.95
        # normal de la fachada hacia la calle
        nx, nz = -ez, ex
        if nx * (px - qx) + nz * (pz - qz) < 0: nx, nz = -nx, -nz
        h = bh[bi]
        y = 3.5 if h >= 4.25 else max(2.2, h - 0.75)
        return add_plate(name, qx + nx * 0.045, qz + nz * 0.045, nx, nz, y, style_fn(qx, qz))

    muni_cache = {}
    def style_fn(x, z):
        k = (int(x // 400), int(z // 400))
        if k not in muni_cache: muni_cache[k] = 0 if muni_of(x, z) == 'Cartagena' else 1
        return muni_cache[k]

    for i, pts in enumerate(roads):
        name = names[R['name'][i]]
        if not name or kinds[R['kind'][i]] not in URBAN or len(pts) < 2: continue
        w = R['w'][i] / 10; ns = nodes[i] if len(nodes[i]) == len(pts) else [None] * len(pts)
        # vértices de cruce (o extremos) de esta calle
        marks = [k for k in range(len(pts)) if k in (0, len(pts) - 1) or (ns[k] is not None and len(inc[ns[k]]) > 1)]
        for k in marks:
            for dirn in (1, -1):
                j = k + dirn
                if j < 0 or j >= len(pts): continue
                # dirección a unos metros del cruce
                acc, m = 0.0, k
                while 0 <= m + dirn < len(pts) and acc < 6:
                    acc += math.hypot(pts[m + dirn][0] - pts[m][0], pts[m + dirn][1] - pts[m][1]); m += dirn
                dx, dz = pts[m][0] - pts[k][0], pts[m][1] - pts[k][1]; L = math.hypot(dx, dz)
                if L < 3: continue
                d = (dx / L, dz / L)
                # al empezar la calle, a la derecha; al acabar, a la izquierda (si no hay pared, el otro lado)
                for side in (-1, 1):
                    if try_side(name, pts[k][0], pts[k][1], d, side, w, 7.0, style_fn, junction=pts[k]): break
        # calles largas: una placa cada 100 m alternando lados
        acc, nxt, side = 0.0, 100.0, 1
        for k in range(len(pts) - 1):
            a, b = pts[k], pts[k + 1]; L = math.hypot(b[0] - a[0], b[1] - a[1])
            while L > 0 and acc + L >= nxt:
                t = (nxt - acc) / L; x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
                try_side(name, x, z, d, side, w, 0.0, style_fn); side = -side; nxt += 100.0
            acc += L
    return plates, pnames


# ---------------------------------------------------------------- paneles de autovía
def ref_colour(ref, kind=''):
    r = ref.upper().replace(' ', '')
    if r.startswith('E-'): return 'e'
    if r.startswith(('A-', 'AP-', 'CT-', 'MU-')): return 'a'
    if r.startswith('N-'): return 'n'
    if r.startswith('RM-F') or r.startswith('RM-E') or r.startswith('RM-D'): return 'y'
    return 'o'


def motorway_panels(ways, junctions):
    node_main = defaultdict(list)  # nodo → [(way, índice)] de calzadas principales
    ends = {}
    for wi, w in enumerate(ways):
        if w['kind'] in ('motorway', 'trunk'):
            for k, nd in enumerate(w['nodes']): node_main[nd].append((wi, k))
            ends[w['nodes'][-1]] = wi
    def upstream(wi, k, dist):
        """punto y dirección `dist` metros aguas arriba por la calzada principal."""
        w = ways[wi]; pts = w['pts']; acc = 0.0
        for _ in range(60):
            while k > 0:
                a, b = pts[k - 1], pts[k]; L = math.hypot(b[0] - a[0], b[1] - a[1])
                if acc + L >= dist:
                    t = (dist - acc) / L; d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
                    return (b[0] - (b[0] - a[0]) * t, b[1] - (b[1] - a[1]) * t), d, w
                acc += L; k -= 1
            prev = ends.get(w['nodes'][0])
            if prev is None: return None
            w = ways[prev]; pts = w['pts']; k = len(pts) - 1
        return None
    panels = []
    seen = set()
    for w in ways:
        if w['kind'] not in ('motorway_link', 'trunk_link') or not (w['dest'] or w['dref']): continue
        n0 = w['nodes'][0]
        if n0 not in node_main or n0 in seen: continue
        seen.add(n0)
        mwi, mk = node_main[n0][0]; m = ways[mwi]
        if mk == 0 or len(m['pts']) < 2: continue
        a, b = m['pts'][mk - 1], m['pts'][mk]; L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        dmain = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        ex = w['jref'] or (junctions.get(n0) or ('',))[0]
        if not ex:
            best = None
            for jid, (jr, jn, jx, jz) in junctions.items():
                dd = math.hypot(jx - b[0], jz - b[1])
                if jr and dd < 600 and (best is None or dd < best[0]): best = (dd, jr)
            ex = best[1] if best else ''
        dests = [s.strip() for s in w['dest'].split(';') if s.strip()][:3]
        refs = [s.strip() for s in w['dref'].split(';') if s.strip()]
        lanes = m['lanes'] or 2
        rows = [[d, refs[i] if i < len(refs) else '', ref_colour(refs[i] if i < len(refs) else '')] for i, d in enumerate(dests)] or [[r, r, ref_colour(r)] for r in refs[:2]]
        kind = 'a' if m['kind'] == 'motorway' else 't'
        for dist, typ in ((1000, 'pre'), (500, 'pre')):
            up = upstream(mwi, mk, dist)
            if not up: continue
            (px, pz), d, mw = up
            r = (-d[1], d[0])  # derecha de la marcha (x al este, z al sur)
            o2 = (mw['lanes'] or lanes) * 3.6 / 2 + 3.2
            panels.append(dict(x=round(px + r[0] * o2, 1), z=round(pz + r[1] * o2, 1), a=round(math.atan2(-d[0], -d[1]), 3),
                               t=typ, k=kind, ex=ex, dist=dist, rows=rows))
        # cartel flecha en la nariz de la salida: 60 m por el ramal
        lp = w['pts']; acc = 0.0
        for k in range(1, len(lp)):
            L = math.hypot(lp[k][0] - lp[k - 1][0], lp[k][1] - lp[k - 1][1]); acc += L
            if acc >= 70:
                d = ((lp[k][0] - lp[k - 1][0]) / L, (lp[k][1] - lp[k - 1][1]) / L); l = (d[1], -d[0])
                panels.append(dict(x=round(lp[k][0] + l[0] * 4.5, 1), z=round(lp[k][1] + l[1] * 4.5, 1), a=round(math.atan2(-dmain[0], -dmain[1]), 3),
                                   t='gore', k=kind, ex=ex, dist=0, rows=rows))
                break
    return panels


# ---------------------------------------------------------------- flechas de dirección urbanas
def direction_signs(W):
    """Las señales de dirección que Mapillary detecta (sin texto legible) se rotulan con los núcleos reales
    que quedan en el sentido de la marcha: carteles flecha blancos con letra negra, como en las carreteras
    convencionales y travesías."""
    m = (W.get('mly') or {}).get('signs') or []
    places = [(x, z, n, k) for x, z, n, k in W['places'] if k in ('city', 'town', 'village', 'suburb', 'hamlet', 'neighbourhood', 'quarter')]
    imp = {'city': 4.0, 'town': 3.0, 'village': 2.0, 'suburb': 1.4, 'quarter': 1.0, 'hamlet': 0.8, 'neighbourhood': 0.7}
    out = []
    for i in range(0, len(m), 4):
        if m[i + 2] != 10: continue
        x, z, a = m[i] / 10, m[i + 1] / 10, math.radians(m[i + 3])
        d = (-math.sin(a), -math.cos(a)); r = (-d[1], d[0])
        cand = []
        for px, pz, n, k in places:
            vx, vz = px - x, pz - z; L = math.hypot(vx, vz)
            if L < 500 or L > 22000: continue
            c = (vx * d[0] + vz * d[1]) / L
            if c < 0.25: continue
            near = 1.0 if k in ('city', 'town', 'village') else (1.0 if L < 4000 else 0.0)
            if not near: continue
            cand.append((imp[k] * (0.5 + c) / math.sqrt(L / 1000 + 1), n, 1 if vx * r[0] + vz * r[1] > 0 else -1))
        cand.sort(reverse=True)
        picked = []
        for sc, n, side in cand:
            if n not in [p[0] for p in picked]: picked.append((n, side))
            if len(picked) == 2: break
        if picked: out.append([round(x, 1), round(z, 1), round(a, 3)] + [v for p in picked for v in p])
    return out


def main():
    pbf, wj, out = sys.argv[1:4]
    W = json.load(open(wj, encoding='utf-8'))
    h = H(W['bounds']); h.apply_file(pbf, locations=True, idx='flex_mem')
    print('vías rápidas', len(h.ways), 'salidas', len(h.junctions), 'municipios', sorted(h.munis))
    plates, pnames = street_plates(W, h.munis)
    print('placas de calle', len(plates), 'nombres', len(pnames), 'cartageneras', sum(1 for p in plates if p[5] == 0))
    panels = motorway_panels(h.ways, h.junctions)
    (x0, z0), (x1, z1) = W['bounds']
    panels = [p for p in panels if x0 <= p['x'] <= x1 and z0 <= p['z'] <= z1]
    print('paneles de autovía', len(panels))
    dirs = direction_signs(W)
    print('flechas de dirección', len(dirs))
    plates.sort(key=lambda p: (int(p[1] // 500), int(p[0] // 500)))
    json.dump(dict(plates=plates, plateNames=pnames, panels=panels, dirs=dirs), open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
