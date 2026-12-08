"""Tipo de orilla: arena, muelle (pared vertical de hormigón) o roca, a partir de OpenStreetMap.

Uso: python3 tools/shores.py <murcia.osm.pbf> <data/>

Escribe:
- data/shore.png  — misma rejilla de 10 m que data/coast.png; canal R: 0 arena, 1 muelle, 2 roca, 3 canto rodado.
- data/quays.json — líneas de muelle (tramos de natural=coastline dentro de puertos), con la tierra a la izquierda.

Fuentes: leisure=marina, landuse=harbour/port/industrial junto al mar, man_made=quay/breakwater/groyne/pier,
natural=beach (y su surface), natural=bare_rock/cliff, y la pendiente del MDT junto a la costa.
"""
import json, math, sys
import numpy as np
import osmium
from PIL import Image
from shapely.geometry import Point, LineString, Polygon, MultiLineString
from shapely.ops import unary_union
from shapely import prepared
from shapely.strtree import STRtree

LAT0, LON0 = 37.705, -0.855
KX = 111320.0 * math.cos(math.radians(LAT0)); KZ = 110574.0
def proj(lat, lon): return ((lon - LON0) * KX, (LAT0 - lat) * KZ)

SAND_SURF = {'', 'sand', 'fine_gravel', 'dirt', 'ground', 'unpaved', 'mud'}
PEBBLE_SURF = {'pebblestone', 'gravel', 'shingle', 'stone', 'stones', 'pebbles'}
ROCK_SURF = {'rock', 'bare_rock', 'rocks', 'concrete'}


class H(osmium.SimpleHandler):
    def __init__(self, box):
        super().__init__(); self.box = box
        self.quay_weak, self.quay_src, self.sand, self.pebble, self.rock, self.coast, self.breakwater = [], [], [], [], [], [], []
        self.quay_land = []  # polígonos industriales, militares y ferroviarios: muelle solo fuera del Mar Menor
        self.slip_lines, self.slip_nodes = [], []
    def inb(self, pts):
        x0, z0, x1, z1 = self.box
        return any(x0 <= x <= x1 and z0 <= z <= z1 for x, z in pts)
    def node(self, n):
        t = n.tags
        if t.get('leisure') == 'slipway' or t.get('seamark:small_craft_facility:category') == 'slipway':
            x, z = proj(n.location.lat, n.location.lon)
            if self.inb([(x, z)]): self.slip_nodes.append((x, z))
        if t.get('leisure') == 'marina' or t.get('harbour') in ('yes', 'marina') or t.get('seamark:type') == 'harbour':
            x, z = proj(n.location.lat, n.location.lon)
            if self.inb([(x, z)]): self.quay_weak.append(Point(x, z).buffer(230))
    def way(self, w):
        t = w.tags
        tags = {k: t.get(k) for k in ('natural', 'man_made', 'leisure', 'landuse', 'surface', 'harbour', 'industrial')}
        if t.get('leisure') == 'slipway': tags['leisure'] = 'slipway'
        if not any(tags.values()): return
        try: pts = [proj(n.location.lat, n.location.lon) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if len(pts) < 2 or not self.inb(pts): return
        closed = len(pts) > 3 and w.nodes[0].ref == w.nodes[-1].ref
        poly = Polygon(pts).buffer(0) if closed else None
        nat, mm = tags['natural'], tags['man_made']
        if nat == 'coastline': self.coast.append(LineString(pts)); return
        if t.get('leisure') == 'slipway' and not closed: self.slip_lines.append(pts); return
        if closed and (tags['leisure'] == 'marina' or tags['landuse'] or nat in ('beach', 'bare_rock', 'cliff', 'rock', 'stone')):
            return  # los polígonos se tratan en area() (también los de relaciones)
        if mm == 'quay': self.quay_src.append(LineString(pts).buffer(15))
        elif mm in ('breakwater', 'groyne'): self.breakwater.append((poly or LineString(pts)).buffer(14))
        elif nat == 'beach': self.add_beach(LineString(pts).buffer(25), tags['surface'])
        elif nat in ('cliff',): self.rock.append(LineString(pts).buffer(20))
    def add_beach(self, g, surf):
        s = (surf or '').lower()
        (self.pebble if s in PEBBLE_SURF else self.rock if s in ROCK_SURF else self.sand).append(g)
    def area(self, a):
        t = a.tags
        lu, nat = t.get('landuse'), t.get('natural')
        kind = None
        if t.get('leisure') == 'marina': kind = ('q', 40)
        elif lu in ('harbour', 'port'): kind = ('q', 30)
        elif lu in ('industrial', 'military', 'railway'): kind = ('l', 30)
        elif t.get('man_made') in ('quay', 'pier') : kind = ('q', 12)
        elif nat == 'beach': kind = ('b', 25)
        elif nat in ('bare_rock', 'cliff', 'rock', 'stone'): kind = ('r', 20)
        if not kind: return
        polys = []
        try:
            for outer in a.outer_rings():
                ring = [proj(n.lat, n.lon) for n in outer]
                if len(ring) >= 4 and self.inb(ring): polys.append(Polygon(ring).buffer(0))
        except osmium.InvalidLocationError:
            return
        if not polys: return
        g = unary_union(polys).buffer(kind[1])
        if kind[0] == 'q': self.quay_src.append(g)
        elif kind[0] == 'l': self.quay_land.append(g)
        elif kind[0] == 'b': self.add_beach(g, t.get('surface'))
        else: self.rock.append(g)


def main():
    pbf, out = sys.argv[1], sys.argv[2]
    meta = json.load(open(f'{out}/terrain.json'))
    em, cm = meta['elevation'], meta['coast']
    C = np.array(Image.open(f'{out}/coast.png').convert('RGB'))
    E = np.array(Image.open(f'{out}/elevation.png').convert('RGB')).astype(np.int32)
    elev = ((E[..., 0] << 8) | E[..., 1]) - 32768  # decímetros
    sd = (C[..., 0].astype(np.int32) - 128) * cm['scale']
    lagoon = C[..., 1] > 127
    nz, nx = sd.shape; x0, z0, st = em['x0'], em['z0'], cm['step']
    h = H((x0, z0, x0 + nx * st, z0 + nz * st)); h.apply_file(pbf, locations=True, idx='flex_mem')
    print('puertos', len(h.quay_src), 'escolleras', len(h.breakwater), 'playas arena', len(h.sand), 'canto', len(h.pebble), 'roca', len(h.rock), 'costa', len(h.coast))
    U = lambda L: prepared.prep(unary_union(L)) if L else None
    quay, weak, brk, sand, peb, rock = U(h.quay_src), U(h.quay_weak), U(h.breakwater), U(h.sand), U(h.pebble), U(h.rock)
    qland = U(h.quay_land)
    out_t = np.zeros((nz, nx), np.uint8)
    band = np.abs(sd) <= 45
    js, is_ = np.nonzero(band)
    n_q = n_r = n_p = 0
    for j, i in zip(js, is_):
        x, z = x0 + (i + 0.5) * st, z0 + (j + 0.5) * st
        p = Point(x, z)
        if quay is not None and quay.contains(p): out_t[j, i] = 1; n_q += 1; continue
        if brk is not None and brk.contains(p): out_t[j, i] = 2; n_r += 1; continue
        if sand is not None and sand.contains(p): continue
        if weak is not None and weak.contains(p): out_t[j, i] = 1; n_q += 1; continue
        # suelo industrial, militar o ferroviario junto al mar: muelle en la costa mediterránea (Escombreras,
        # Cartagena), pero no en el Mar Menor, cuya orilla es de playa y paseo (p. ej. la Academia General del Aire)
        if qland is not None and not lagoon[j, i] and qland.contains(p): out_t[j, i] = 1; n_q += 1; continue
        if peb is not None and peb.contains(p): out_t[j, i] = 3; n_p += 1; continue
        if rock is not None and rock.contains(p): out_t[j, i] = 2; n_r += 1; continue
        if lagoon[j, i]: continue
        # costa mediterránea sin playa cartografiada: roca si el terreno sube deprisa tierra adentro
        if sd[j, i] > -45:
            j0, j1, i0, i1 = max(0, j - 4), min(nz, j + 5), max(0, i - 4), min(nx, i + 5)
            if (elev[j0:j1, i0:i1].max() / 10.0) > 7.0: out_t[j, i] = 2; n_r += 1
    print('celdas: muelle', n_q, 'roca', n_r, 'canto', n_p)
    rgb = np.zeros((nz, nx, 3), np.uint8); rgb[..., 0] = out_t
    Image.fromarray(rgb, 'RGB').save(f'{out}/shore.png', optimize=True)
    # tramos de muelle: la línea de costa dentro de los puertos
    lines = []
    if h.quay_src or h.quay_weak or h.quay_land:
        sandg = unary_union(h.sand) if h.sand else None
        qgeom = unary_union(h.quay_src + [g.difference(sandg) if sandg is not None else g for g in h.quay_weak + h.quay_land])
        def in_lagoon(part):
            mx, mz = part.interpolate(0.5, normalized=True).coords[0]
            i, j = int((mx - x0) / st), int((mz - z0) / st)
            return 0 <= i < nx and 0 <= j < nz and lagoon[j, i]
        land = unary_union(h.quay_land) if h.quay_land else None
        for L in h.coast:
            g = L.intersection(qgeom)
            parts = [g] if g.geom_type == 'LineString' else list(getattr(g, 'geoms', []))
            for part in parts:
                if part.geom_type != 'LineString' or part.length < 4: continue
                # en el Mar Menor, los tramos que solo deben su muelle a suelo industrial o militar se quedan en playa
                if land is not None and in_lagoon(part) and not unary_union(h.quay_src + h.quay_weak).buffer(0).intersects(part.interpolate(0.5, normalized=True).buffer(1)): continue
                pts = [c for c in part.simplify(0.6).coords]
                lines.append([round(v, 1) for c in pts for v in c])
    # rampas de varada: tramo de tierra hasta el agua, prolongado 8 m bajo el agua
    def sd_at(x, z):
        i, j = int((x - x0) / st), int((z - z0) / st)
        return float(sd[j, i]) if 0 <= i < nx and 0 <= j < nz else -63.5
    slips = []
    for pts in h.slip_lines:
        a, b = pts[0], pts[-1]
        if sd_at(*a) < sd_at(*b): a, b = b, a  # a en tierra, b hacia el agua
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        e = (b[0] + d[0] * 8, b[1] + d[1] * 8)
        if sd_at(*e) < 0: slips.append([round(a[0], 1), round(a[1], 1), round(e[0], 1), round(e[1], 1), 4.5])
    for x, z in h.slip_nodes:
        if abs(sd_at(x, z)) > 25 or any(math.hypot(x - s_[0], z - s_[1]) < 30 for s_ in slips): continue
        # hacia el agua: gradiente de la distancia a la costa
        gx, gz = sd_at(x + 5, z) - sd_at(x - 5, z), sd_at(x, z + 5) - sd_at(x, z - 5); g = math.hypot(gx, gz) or 1
        d = (-gx / g, -gz / g)
        a = (x - d[0] * 10, z - d[1] * 10); e = (x + d[0] * 10, z + d[1] * 10)
        if sd_at(*a) > 0 and sd_at(*e) < 0: slips.append([round(a[0], 1), round(a[1], 1), round(e[0], 1), round(e[1], 1), 4.0])
    print('rampas de varada', len(slips))
    json.dump({'quays': lines, 'slipways': slips}, open(f'{out}/quays.json', 'w'), separators=(',', ':'))
    print('muelles', len(lines), 'longitud', round(sum(LineString(list(zip(l[0::2], l[1::2]))).length for l in lines)), 'm')


if __name__ == '__main__':
    main()
