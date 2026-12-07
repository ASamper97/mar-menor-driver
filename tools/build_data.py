#!/usr/bin/env python3
"""
Mar Menor Driver — generador de datos del mundo.

Lee un extracto de OpenStreetMap (.osm.pbf, p. ej. murcia-latest.osm.pbf de Geofabrik)
y una rejilla de elevación (elevacion-marmenor.bin, ver tools/elevation.md) y produce:

  data/world.json        calles, edificios, zonas, árboles, farolas, lugares...
  data/terrain.json      cabecera de las rejillas
  data/elevation.png     relieve a 20 m (decímetros + 32768 en 16 bits: R alto, G bajo)
  data/coast.png         distancia con signo a la costa a 10 m (R = medios metros + 128) y Mar Menor (G)

Uso:
  pip install osmium shapely numpy scipy pillow
  python3 tools/build_data.py murcia-latest.osm.pbf elevacion-marmenor.bin data/

Datos © OpenStreetMap contributors (ODbL 1.0). Código MIT.
"""
import sys, os, json, gzip, math, struct, random, time
from collections import defaultdict
import numpy as np
import osmium
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box
from shapely.ops import linemerge, unary_union, polygonize
from shapely.strtree import STRtree
from shapely import prepared

# ---------------------------------------------------------------- región
S, N, W, E = 37.55, 37.86, -1.03, -0.68
LAT0, LON0 = 37.705, -0.855
KX = 111320.0 * math.cos(math.radians(LAT0))
KZ = 110574.0

def proj(lat, lon):
    return ((lon - LON0) * KX, (LAT0 - lat) * KZ)

X0, Z0 = proj(N, W)   # esquina noroeste (x mínima, z mínima)
X1, Z1 = proj(S, E)
BOUNDS = box(X0, Z0, X1, Z1)
def inb(lat, lon): return S - 0.01 <= lat <= N + 0.01 and W - 0.01 <= lon <= E + 0.01

DRIVE = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
         'living_street', 'service', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link',
         'tertiary_link', 'road']
WALK = ['pedestrian', 'footway', 'path', 'cycleway', 'track', 'steps', 'bridleway']
ROAD_KINDS = DRIVE + WALK

AREA_CLASSES = ['water', 'saltpond', 'beach', 'sand', 'park', 'forest', 'scrub', 'farmland', 'orchard',
                'greenhouse', 'industrial', 'pitch', 'pool', 'parking', 'plaza', 'golf', 'cemetery',
                'rock', 'wetland', 'marina', 'bare', 'residential', 'pier']

def area_class(t):
    g = t.get
    if g('natural') == 'water' or g('landuse') in ('reservoir', 'basin') or g('waterway') == 'riverbank':
        return 'water'
    if g('landuse') == 'salt_pond': return 'saltpond'
    if g('natural') == 'beach': return 'beach'
    if g('natural') in ('sand', 'dune'): return 'sand'
    if g('leisure') in ('park', 'garden', 'dog_park') or g('landuse') in ('grass', 'village_green', 'recreation_ground'):
        return 'park'
    if g('landuse') == 'forest' or g('natural') == 'wood': return 'forest'
    if g('natural') in ('scrub', 'heath', 'grassland') or g('landuse') == 'meadow': return 'scrub'
    if g('landuse') in ('farmland', 'farmyard', 'greenfield', 'allotments'): return 'farmland'
    if g('landuse') in ('orchard', 'vineyard', 'plant_nursery'): return 'orchard'
    if g('landuse') == 'greenhouse_horticulture': return 'greenhouse'
    if g('landuse') in ('industrial', 'commercial', 'retail', 'port', 'railway', 'garages'): return 'industrial'
    if g('leisure') in ('pitch', 'track'): return 'pitch'
    if g('leisure') == 'swimming_pool': return 'pool'
    if g('amenity') == 'parking' and g('parking') in (None, 'surface'): return 'parking'
    if (g('highway') == 'pedestrian' and g('area') == 'yes') or g('place') == 'square' or g('amenity') == 'marketplace':
        return 'plaza'
    if g('leisure') == 'golf_course': return 'golf'
    if g('landuse') == 'cemetery' or g('amenity') == 'grave_yard': return 'cemetery'
    if g('natural') in ('bare_rock', 'scree', 'cliff', 'shingle'): return 'rock'
    if g('natural') == 'wetland': return 'wetland'
    if g('leisure') == 'marina': return 'marina'
    if g('landuse') in ('construction', 'brownfield', 'landfill', 'quarry'): return 'bare'
    if g('landuse') == 'residential': return 'residential'
    if g('man_made') in ('pier', 'breakwater', 'groyne'): return 'pier'
    return None

POI_KEYS = {
    'restaurant': ('amenity', 'restaurant'), 'cafe': ('amenity', 'cafe'), 'bar': ('amenity', 'bar'),
    'fast_food': ('amenity', 'fast_food'), 'ice_cream': ('amenity', 'ice_cream'), 'fuel': ('amenity', 'fuel'),
    'hospital': ('amenity', 'hospital'), 'police': ('amenity', 'police'), 'pharmacy': ('amenity', 'pharmacy'),
    'hotel': ('tourism', 'hotel'), 'museum': ('tourism', 'museum'), 'attraction': ('tourism', 'attraction'),
    'viewpoint': ('tourism', 'viewpoint'), 'bakery': ('shop', 'bakery'), 'supermarket': ('shop', 'supermarket'),
    'church': ('amenity', 'place_of_worship'), 'townhall': ('amenity', 'townhall'),
}

def poi_kind(t):
    for k, (key, val) in POI_KEYS.items():
        if t.get(key) == val: return k
    return None

def parse_float(v, d=None):
    if v is None: return d
    try: return float(str(v).replace(',', '.').split(';')[0].split()[0].rstrip('m'))
    except Exception: return d

class Handler(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.roads, self.coast, self.rails, self.piers_l, self.tree_rows = [], [], [], [], []
        self.areas, self.buildings = [], []
        self.trees, self.lamps, self.signals, self.windmills, self.lighthouses = [], [], [], [], []
        self.places, self.pois, self.peaks, self.stops = [], [], [], []
        self.crossings = []
        self.walls = []

    def _pts(self, nodes):
        pts = []
        for n in nodes:
            if not n.location.valid(): return None
            pts.append(proj(n.location.lat, n.location.lon))
        return pts

    def node(self, n):
        if not n.location.valid(): return
        la, lo = n.location.lat, n.location.lon
        if not (S <= la <= N and W <= lo <= E): return
        t = n.tags
        if len(t) == 0: return
        p = proj(la, lo)
        nat, hw, mm = t.get('natural'), t.get('highway'), t.get('man_made')
        if nat == 'tree':
            sp = (t.get('species') or t.get('genus') or t.get('taxon') or '').lower()
            kind = 'palm' if any(k in sp for k in ('phoenix', 'washingtonia', 'arecaceae', 'palm', 'palmera')) else \
                   'pine' if 'pinus' in sp or 'pino' in sp else ''
            self.trees.append((p, kind))
        elif hw == 'street_lamp': self.lamps.append(p)
        elif hw == 'traffic_signals' or t.get('crossing') == 'traffic_signals': self.signals.append(p)
        if hw == 'crossing' and t.get('crossing') not in ('unmarked', 'no', 'informal'): self.crossings.append(p)
        elif hw == 'bus_stop' and t.get('name'): self.stops.append((p, t.get('name')))
        if mm == 'windmill': self.windmills.append((p, t.get('name', '')))
        if mm == 'lighthouse': self.lighthouses.append((p, t.get('name', ''), parse_float(t.get('height'), 0)))
        if nat == 'peak' and t.get('name'): self.peaks.append((p, t.get('name'), parse_float(t.get('ele'), 0)))
        pl = t.get('place')
        if pl in ('city', 'town', 'village', 'suburb', 'hamlet', 'neighbourhood', 'quarter', 'locality') and t.get('name'):
            self.places.append((p, t.get('name'), pl))
        k = poi_kind(t)
        if k and t.get('name'):
            self.pois.append((p, t.get('name'), k))

    def way(self, w):
        t = w.tags
        hw, nat, rw, mm = t.get('highway'), t.get('natural'), t.get('railway'), t.get('man_made')
        wall = t.get('barrier') == 'city_wall' or t.get('historic') == 'citywalls'
        if not (hw in ROAD_KINDS or nat in ('coastline', 'tree_row') or rw in ('rail', 'narrow_gauge', 'light_rail')
                or mm in ('pier', 'breakwater', 'groyne') or wall):
            return
        try:
            l = w.nodes[0].location
            if not l.valid(): return
        except Exception:
            return
        pts = self._pts(w.nodes)
        if not pts or len(pts) < 2: return
        if nat == 'coastline':
            if any(X0 - 3000 <= x <= X1 + 3000 and Z0 - 3000 <= z <= Z1 + 3000 for x, z in pts): self.coast.append(pts)
            return
        if not any(X0 - 50 <= x <= X1 + 50 and Z0 - 50 <= z <= Z1 + 50 for x, z in pts): return
        if False:
            self.coast.append(pts); return
        if wall:
            self.walls.append((pts, parse_float(t.get('height'), 0))); return
        if nat == 'tree_row':
            self.tree_rows.append(pts); return
        if rw:
            if t.get('tunnel') in ('yes',): return
            self.rails.append((pts, rw)); return
        if mm and w.nodes[0].ref != w.nodes[-1].ref:
            self.piers_l.append((pts, mm)); return
        if hw in ROAD_KINDS:
            if t.get('area') == 'yes': return
            lanes = parse_float(t.get('lanes'))
            ow = t.get('oneway') in ('yes', '1', 'true') or t.get('junction') in ('roundabout', 'circular') or hw in ('motorway',)
            if t.get('oneway') == '-1':
                pts = pts[::-1]; ow = True
            self.roads.append(dict(
                pts=pts, nodes=[n.ref for n in w.nodes], kind=hw, name=t.get('name', ''),
                lanes=int(lanes) if lanes else 0, oneway=ow,
                bridge=t.get('bridge') not in (None, 'no'), tunnel=t.get('tunnel') not in (None, 'no'),
                layer=int(parse_float(t.get('layer'), 0) or 0),
                ring=t.get('junction') in ('roundabout', 'circular'),
                maxspeed=parse_float(t.get('maxspeed'), 0), surface=t.get('surface', ''),
                access=t.get('access', '') in ('no', 'private') or t.get('motor_vehicle') in ('no', 'private'),
            ))

    def area(self, a):
        t = a.tags
        isb = 'building' in t and t.get('building') != 'no'
        isp = 'building:part' in t
        cls = None if isb else area_class(t)
        if not (isb or cls): return
        try:
            for outer in a.outer_rings():
                pts = []
                for n in outer:
                    if not n.location.valid(): raise ValueError
                    pts.append(proj(n.lat, n.lon))
                if len(pts) < 4: continue
                if not any(X0 <= x <= X1 and Z0 <= z <= Z1 for x, z in pts): continue
                holes = []
                for inner in a.inner_rings(outer):
                    hp = [proj(n.lat, n.lon) for n in inner]
                    if len(hp) >= 4: holes.append(hp)
                if isb:
                    lv = parse_float(t.get('building:levels'))
                    h = parse_float(t.get('height'))
                    self.buildings.append(dict(
                        pts=pts, holes=holes, kind=t.get('building'), levels=lv, height=h,
                        roof=t.get('roof:shape', ''), color=t.get('building:colour', ''),
                        roofcolor=t.get('roof:colour', ''), name=t.get('name', ''),
                        amenity=t.get('amenity', ''), part=False))
                else:
                    self.areas.append(dict(pts=pts, holes=holes, cls=cls, name=t.get('name', '')))
        except Exception:
            return

DRIVE_SET = set(DRIVE)

def rwidth(r):
    """Ancho de calzada en metros. Una vía de sentido único suele ser una de las dos calzadas de una avenida
    con mediana: sin carriles etiquetados se le da un ancho menor, para no invadir la mediana."""
    if r.get('wfit'): return r['wfit']
    k = r['kind'].replace('_link', '')
    two = {'motorway': 11, 'trunk': 10, 'primary': 9, 'secondary': 8, 'tertiary': 7, 'residential': 6,
           'living_street': 5, 'unclassified': 5.5, 'service': 4, 'road': 5, 'pedestrian': 6, 'footway': 2, 'path': 1.6,
           'cycleway': 2.2, 'track': 3.2, 'steps': 2, 'bridleway': 2}.get(k, 4)
    one = {'motorway': 8.5, 'trunk': 7.5, 'primary': 7, 'secondary': 6.5, 'tertiary': 6, 'residential': 4.5,
           'living_street': 4, 'unclassified': 4.5, 'service': 3.5, 'road': 4.5}.get(k, two)
    w = one if (r['oneway'] and r['kind'] in DRIVE_SET) else two
    if r['lanes'] and r['kind'] in DRIVE_SET:
        w = r['lanes'] * 3.3 + (0.8 if r['oneway'] else 1.0)
    if r['kind'].endswith('_link'): w = min(w, 5 if r['oneway'] else 7)
    if r.get('ring') and not r['lanes']: w = min(w, 7.5)
    return w

def dedupe_pts(pts, d):
    out, grid = [], {}
    for x, z in pts:
        k = (int(x // d), int(z // d))
        if any(abs(x - a) < d and abs(z - b) < d for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in grid.get((k[0] + i, k[1] + j), [])): continue
        grid.setdefault(k, []).append((x, z)); out.append((x, z))
    return out

def log(*a):
    print(f'[{time.strftime("%H:%M:%S")}]', *a, flush=True)

# ---------------------------------------------------------------- costa
def build_land(coast, elev_fn):
    """Polígonos de tierra a partir de las líneas natural=coastline (tierra a la izquierda)."""
    big = BOUNDS.buffer(200)
    lines = [LineString(p) for p in coast]
    merged = linemerge(lines)
    # El extracto regional corta la costa en la frontera con Alicante: se prolongan
    # los extremos sueltos que quedan dentro del recuadro en la dirección de su último tramo.
    ext = []
    for g in (merged.geoms if hasattr(merged, 'geoms') else [merged]):
        c = list(g.coords)
        if not g.is_closed:
            for end, prev in ((c[-1], c[max(0, len(c) - 6)]), (c[0], c[min(len(c) - 1, 5)])):
                if big.contains(Point(end)):
                    dx, dz = end[0] - prev[0], end[1] - prev[1]; L = math.hypot(dx, dz) or 1
                    far = (end[0] + dx / L * 60000, end[1] + dz / L * 60000)
                    if end is c[-1]: c = c + [far]
                    else: c = [far] + c
                    log('costa prolongada desde', [round(v) for v in end])
        ext.append(LineString(c))
    merged = unary_union(ext).intersection(big.buffer(100))
    segs = list(merged.geoms) if hasattr(merged, 'geoms') else [merged]
    segs = [g for g in segs if g.geom_type == 'LineString']
    pieces = list(polygonize(unary_union(segs + [big.exterior])))
    pieces = [p for p in pieces if p.area > 1]
    tree = STRtree(pieces)
    votes = np.zeros(len(pieces))
    for ls in segs:
        c = list(ls.coords)
        for i in range(0, len(c) - 1, 3):
            (ax, az), (bx, bz) = c[i], c[i + 1]
            dx, dz = bx - ax, bz - az
            L = math.hypot(dx, dz)
            if L < 0.5: continue
            mx, mz = (ax + bx) / 2, (az + bz) / 2
            # coordenadas con z hacia el sur: la "izquierda" geográfica es (dz, -dx) en (x, z)
            nx, nz = dz / L, -dx / L
            for sgn in (1, -1):
                q = Point(mx + nx * 0.4 * sgn, mz + nz * 0.4 * sgn)
                for idx in tree.query(q):
                    if pieces[idx].contains(q):
                        votes[idx] += sgn
    land = []
    for p, v in zip(pieces, votes):
        if v > 0: land.append(p)
        elif v == 0:
            c = p.representative_point()
            if elev_fn(c.x, c.y) > 1.5: land.append(p)
    u = unary_union(land).intersection(big)
    log('tierra:', round(u.area / 1e6, 1), 'km² de', round(big.area / 1e6, 1))
    return u

# ---------------------------------------------------------------- elevación
def load_elev(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'ELV1'
    nx, nz = struct.unpack('<ii', b[4:12])
    lat0, lon0, dlat, dlon = struct.unpack('<dddd', b[16:48])
    a = np.frombuffer(b[48:48 + nx * nz * 2], dtype='<i2').reshape(nz, nx).astype(np.float32) / 10.0
    return a, lat0, lon0, dlat, dlon

def main():
    pbf, elvpath, outdir = sys.argv[1], sys.argv[2], sys.argv[3].rstrip('/')
    opt = dict(a.split('=', 1) for a in sys.argv[4:] if '=' in a)  # catastro=carpeta mdt=carpeta pnoa=carpeta
    random.seed(7)
    log('leyendo elevación')
    ea, elat0, elon0, edlat, edlon = load_elev(elvpath)

    # rejilla de salida del relieve en coordenadas del juego, paso 20 m
    from scipy import ndimage
    if opt.get('mdt'):
        # Modelo Digital del Terreno MDT05 del IGN (obtenido de vuelos LiDAR PNOA), servido por WCS a 10 m en ETRS89 UTM 30N
        import tifffile, glob
        from pyproj import Transformer
        tiles = []
        for f in glob.glob(os.path.join(opt['mdt'], '*.tif')):
            pg = tifffile.TiffFile(f).pages[0]
            sx = pg.tags['ModelPixelScaleTag'].value[0]; tp = pg.tags['ModelTiepointTag'].value
            tiles.append((tp[3], tp[4], sx, pg.asarray().astype(np.float32)))
        e0 = min(t[0] for t in tiles); n1 = max(t[1] for t in tiles); st = tiles[0][2]
        e1 = max(t[0] + t[3].shape[1] * st for t in tiles); n0 = min(t[1] - t[3].shape[0] * st for t in tiles)
        W_, H_ = int(round((e1 - e0) / st)), int(round((n1 - n0) / st))
        mos = np.full((H_, W_), np.nan, np.float32)
        for E_, N_, sx, a in tiles:
            c0 = int(round((E_ - e0) / st)); r0 = int(round((n1 - N_) / st))
            mos[r0:r0 + a.shape[0], c0:c0 + a.shape[1]] = a
        mos[mos < -50] = np.nan
        mos = np.where(np.isnan(mos), 0, mos)
        mos = ndimage.gaussian_filter(mos, 1.1)  # quita los escalones de 1 m del servicio
        ES = 10.0
        enx, enz = int((X1 - X0) / ES) + 2, int((Z1 - Z0) / ES) + 2
        GX, GZ = np.meshgrid(X0 + np.arange(enx) * ES, Z0 + np.arange(enz) * ES)
        lon = GX / KX + LON0; lat = LAT0 - GZ / KZ
        tr = Transformer.from_crs(4326, 25830, always_xy=True)
        UE, UN = tr.transform(lon, lat)
        elev = ndimage.map_coordinates(mos, [(n1 - UN) / st - 0.5, (UE - e0) / st - 0.5], order=1, mode='nearest').astype(np.float32)
        log('relieve MDT05 del IGN:', enx, 'x', enz, 'a 10 m, máximo', round(float(elev.max()), 1), 'm')
    else:
        ES = 20.0
        enx, enz = int((X1 - X0) / ES) + 2, int((Z1 - Z0) / ES) + 2
        gx = X0 + np.arange(enx) * ES
        gz = Z0 + np.arange(enz) * ES
        GX, GZ = np.meshgrid(gx, gz)
        lon = GX / KX + LON0
        lat = LAT0 - GZ / KZ
        fi = (lon - elon0) / edlon
        fj = (elat0 - lat) / edlat
        elev = ndimage.map_coordinates(ea, [fj, fi], order=1, mode='nearest').astype(np.float32)
        # suavizado: llanura muy suave (quita ruido del SRTM), monte con detalle
        smooth = ndimage.gaussian_filter(elev, 2.5)
        med = ndimage.median_filter(elev, 5)
        w = np.clip((med - 25) / 40, 0, 1)
        elev = smooth * (1 - w) + ndimage.gaussian_filter(med, 0.8) * w

    def elev_fn(x, z):
        i = int(np.clip((x - X0) / ES, 0, enx - 1)); j = int(np.clip((z - Z0) / ES, 0, enz - 1))
        return float(elev[j, i])

    log('leyendo OSM')
    h = Handler()
    h.apply_file(pbf, locations=True)
    log('calles', len(h.roads), 'edificios', len(h.buildings), 'zonas', len(h.areas), 'costa', len(h.coast),
        'árboles', len(h.trees), 'farolas', len(h.lamps), 'lugares', len(h.places), 'pois', len(h.pois))

    land = build_land(h.coast, elev_fn)
    land_p = prepared.prep(land)

    # ------------------------------------------------ distancia con signo a la costa (5 m -> 10 m)
    log('rasterizando costa')
    from PIL import Image, ImageDraw
    RS = 5.0
    rw, rh = int((X1 - X0) / RS) + 2, int((Z1 - Z0) / RS) + 2
    img = Image.new('L', (rw, rh), 0)
    dr = ImageDraw.Draw(img)
    def ring_px(c): return [((x - X0) / RS, (z - Z0) / RS) for x, z in c]
    geoms = land.geoms if hasattr(land, 'geoms') else [land]
    for g in geoms:
        if g.is_empty or g.geom_type != 'Polygon': continue
        dr.polygon(ring_px(g.exterior.coords), fill=255)
        for r in g.interiors: dr.polygon(ring_px(r.coords), fill=0)
    mask = np.array(img) > 127
    del img
    log('distancias')
    din = ndimage.distance_transform_edt(mask).astype(np.float32) * RS
    dout = ndimage.distance_transform_edt(~mask).astype(np.float32) * RS
    sd = np.where(mask, din - RS / 2, -(dout - RS / 2))
    del din, dout
    sd10 = sd[::2, ::2]
    del sd
    sdq = np.clip(np.round(sd10 * 2), -127, 127).astype(np.int8)
    snz, snx = sdq.shape
    # máscara del Mar Menor: mar erosionado (las golas, estrechas, quedan cortadas) conectado al centro de la laguna
    sea_er = sd10 < -48
    lab, nl = ndimage.label(sea_er)
    mx_, mz_ = proj(37.725, -0.795)
    li = lab[int((mz_ - Z0) / 10), int((mx_ - X0) / 10)]
    lagoon = (lab == li) if li > 0 else np.zeros_like(sea_er)
    lagoon = ndimage.binary_dilation(lagoon, iterations=60) & (sd10 < 0)
    log('Mar Menor:', round(lagoon.sum() * 100 / 1e6, 1), 'km²')
    # el mar no tiene relieve: profundidad según distancia (fondo suave)
    elev_land = np.maximum(elev, 0.4)

    # ------------------------------------------------ calles
    names = {'': 0}
    def nid(s):
        if s not in names: names[s] = len(names)
        return names[s]
    def q(v): return int(round(v * 10))

    def flat_pts(pts):
        out = []; lx = lz = 0
        for x, z in pts:
            ix, iz = q(x), q(z)
            out += [ix - lx, iz - lz]; lx, lz = ix, iz
        return out

    roads_out = dict(kind=[], name=[], lanes=[], flags=[], speed=[], n=[], p=[], nodes=[], w=[])
    exported = []
    node_ids = {}
    for r in h.roads:
        if not any(X0 <= x <= X1 and Z0 <= z <= Z1 for x, z in r['pts']): continue
        roads_out['kind'].append(ROAD_KINDS.index(r['kind']))
        roads_out['name'].append(nid(r['name']))
        roads_out['lanes'].append(r['lanes'])
        roads_out['flags'].append(int(r['oneway']) | int(r['bridge']) << 1 | int(r['tunnel']) << 2 |
                                  int(r['ring']) << 3 | int(r['access']) << 4 | (1 << 5 if r['surface'] in ('unpaved', 'dirt', 'gravel', 'ground', 'sand', 'compacted') else 0))
        roads_out['speed'].append(int(r['maxspeed'] or 0))
        roads_out['w'].append(int(round(rwidth(r) * 10))); exported.append(r)
        roads_out['n'].append(len(r['pts']))
        roads_out['p'] += flat_pts(r['pts'])
        for nref in r['nodes']:
            if nref not in node_ids: node_ids[nref] = len(node_ids)
            roads_out['nodes'].append(node_ids[nref])
    log('calles exportadas', len(roads_out['n']))

    # ------------------------------------------------ edificios OSM
    def bheight(b, area):
        if b['height']: return max(3.0, b['height'])
        if b['levels'] is not None: return max(3.0, b['levels'] * 3.1 + 0.8)
        k = b['kind']
        if k in ('house', 'detached', 'semidetached_house', 'terrace', 'bungalow'): return random.choice([4.5, 6.5, 6.8, 7.0])
        if k in ('apartments', 'residential'): return random.choice([9.9, 13.0, 16.1, 13.0]) if area > 300 else 7.0
        if k in ('church', 'cathedral', 'chapel'): return 14.0
        if k in ('industrial', 'warehouse', 'hangar', 'greenhouse', 'farm_auxiliary', 'shed', 'barn'): return 7.0 if area > 150 else 3.5
        if k in ('garage', 'garages', 'kiosk', 'hut', 'roof', 'carport', 'service', 'toilets'): return 3.0
        if k in ('commercial', 'retail', 'office', 'hotel', 'school', 'public', 'hospital', 'university'): return 10.0 + random.random() * 6
        if area < 60: return 3.5
        if area < 200: return random.choice([4.5, 7.0])
        return random.choice([7.0, 10.0, 13.0])

    BK = ['generic', 'house', 'apartments', 'industrial', 'commercial', 'church', 'small', 'greenhouse', 'hotel', 'civic', 'tower']
    def bkind(b, h_):
        k = b['kind']
        if k in ('church', 'cathedral', 'chapel'): return 'church'
        if k == 'greenhouse': return 'greenhouse'
        if k in ('industrial', 'warehouse', 'hangar', 'farm_auxiliary', 'shed', 'barn', 'storage_tank', 'silo'): return 'industrial'
        if k in ('garage', 'garages', 'kiosk', 'hut', 'roof', 'carport', 'service', 'toilets'): return 'small'
        if k in ('house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'farm'): return 'house'
        if k in ('hotel',): return 'hotel'
        if k in ('commercial', 'retail', 'office', 'supermarket'): return 'commercial'
        if k in ('school', 'public', 'hospital', 'university', 'civic', 'government', 'train_station', 'college'): return 'civic'
        if h_ > 30: return 'tower'
        if k in ('apartments', 'residential'): return 'apartments'
        return 'generic'

    bpolys = []
    bout = dict(kind=[], h=[], n=[], pl=[], roof=[], col=[], name=[], proc=[])
    def color_idx(s):
        return nid(s) if s else 0
    def add_building(pts, height, kind, roof, col, name, proc):
        bout['kind'].append(BK.index(kind)); bout['h'].append(int(round(height * 10)))
        bout['n'].append(len(pts)); bout['pl'].append(pts)
        bout['roof'].append(roof); bout['col'].append(color_idx(col)); bout['name'].append(nid(name))
        bout['proc'].append(proc)

    for b in h.buildings:
        pts = b['pts'][:-1] if b['pts'][0] == b['pts'][-1] else b['pts']
        try:
            poly = Polygon(pts)
            if not poly.is_valid: poly = poly.buffer(0)
            if poly.is_empty or poly.area < 6: continue
        except Exception:
            continue
        if poly.geom_type != 'Polygon':
            poly = max(poly.geoms, key=lambda g: g.area)
        hh = bheight(b, poly.area)
        k = bkind(b, hh)
        if k == 'greenhouse': hh = min(hh, 4.0)
        simp = poly.simplify(0.25)
        c = list(simp.exterior.coords)[:-1]
        if len(c) < 3: continue
        rs = b['roof']
        roof = 1 if (rs in ('hipped', 'gabled', 'pyramidal') or (k == 'house' and len(c) <= 6 and poly.area < 260 and random.random() < 0.55)) else 0
        add_building(c, hh, k, roof, b['color'], b['name'], 0)
        bpolys.append(poly)
    log('edificios OSM', len(bout['h']))

    # ------------------------------------------------ edificios del Catastro (plantas reales)
    covered = None
    if opt.get('catastro'):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import catastro
        parts = catastro.load(opt['catastro'], proj)
        groups = defaultdict(list)
        for pr in parts:
            if pr['floors'] <= 0 or len(pr['pts']) < 4: continue
            try:
                g = Polygon(pr['pts']).buffer(0)
            except Exception:
                continue
            if g.is_empty or g.area < 8: continue
            groups[(pr['ref'], pr['floors'])].append((g, pr['use'], pr['year']))
        cpolys, cinfo = [], []
        for (ref, fl), lst in groups.items():
            u = unary_union([g for g, _, _ in lst])
            for g in (u.geoms if hasattr(u, 'geoms') else [u]):
                if g.geom_type == 'Polygon' and g.area >= 8:
                    cpolys.append(g); cinfo.append((fl, lst[0][1], lst[0][2]))
        # zona cubierta por el Catastro: celdas de 100 m con algún edificio (y sus vecinas)
        cells = set()
        for g in cpolys:
            c = g.centroid; ci, cj = int(c.x // 100), int(c.y // 100)
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1): cells.add((ci + di, cj + dj))
        class _Cov:
            def contains(self, pt): return (int(pt.x // 100), int(pt.y // 100)) in cells
        covered = _Cov()
        ctree = STRtree(cpolys)
        def overlap(g):
            a = 0.0
            for i in ctree.query(g):
                try: a += g.intersection(cpolys[i]).area
                except Exception: pass
            return a
        names_list = list(names.keys())
        import re as _re
        LAND = _re.compile(r'palacio|castillo|puerta|teatro|catedral|iglesia|museo|muralla|ayuntamiento|torre|casino|gran hotel|estación|faro|basílica|ermita|convento|cuartel|hospital|mercado', _re.I)
        named = set(i for i in range(len(bpolys)) if names_list[bout['name'][i]] and (BK[bout['kind'][i]] in ('civic', 'church', 'hotel') or LAND.search(names_list[bout['name'][i]])))
        keep_idx = [i for i, g in enumerate(bpolys) if i in named or not (covered.contains(g.centroid) and overlap(g) > 0.4 * g.area)]
        ntree = STRtree([bpolys[i] for i in named]) if named else None
        named_polys = [bpolys[i] for i in named]
        removed = len(bpolys) - len(keep_idx)
        for key in bout: bout[key] = [bout[key][i] for i in keep_idx]
        bpolys = [bpolys[i] for i in keep_idx]
        log('edificios OSM sustituidos por el Catastro', removed)
        for g, (fl, use, year) in zip(cpolys, cinfo):
            if ntree is not None and any(g.intersection(named_polys[j]).area > 0.4 * g.area for j in ntree.query(g)): continue
            simp = g.simplify(0.2)
            c = list(simp.exterior.coords)[:-1]
            if len(c) < 3: continue
            hh = fl * 3.05 + 0.7
            if use in ('industrial', 'agriculture'): k = 'industrial' if g.area > 120 else 'small'; hh = max(hh, 4.5 if g.area > 120 else 3.0)
            elif use in ('retail', 'office'): k = 'commercial'
            elif use == 'publicServices': k = 'civic'
            elif use == '' and fl <= 2 and g.area > 600: k = 'industrial'; hh = max(hh, 5.5)  # partes del WFS sin uso: naves
            elif fl >= 8: k = 'tower'
            elif fl <= 2 and g.area < 320: k = 'house'
            else: k = 'apartments'
            roof = 1 if (k == 'house' and len(c) == 4 and random.random() < 0.55) else 0
            add_building(c, hh, k, roof, '', '', 2)
            bpolys.append(simp)
        log('edificios del Catastro', len(cpolys))

    # ------------------------------------------------ relleno procedural de edificios
    log('relleno procedural')
    btree = STRtree(bpolys) if bpolys else None
    res_areas = [Polygon(a['pts']).buffer(0) for a in h.areas if a['cls'] == 'residential' and len(a['pts']) > 3]
    blockers = [Polygon(a['pts']).buffer(0) for a in h.areas if a['cls'] in ('water', 'saltpond', 'beach', 'sand', 'park',
                'pitch', 'golf', 'cemetery', 'parking', 'plaza', 'marina', 'wetland', 'pool', 'industrial') and len(a['pts']) > 3]
    blockers = [g for g in blockers if not g.is_empty]
    restree = STRtree(res_areas) if res_areas else None
    bltree = STRtree(blockers) if blockers else None
    road_lines, road_w = [], []
    for r in h.roads:
        if r['kind'] in ('footway', 'path', 'track', 'steps', 'bridleway', 'cycleway'): continue
        road_lines.append(LineString(r['pts'])); road_w.append(r)
    rtree = STRtree(road_lines)
    places_by_kind = [(p, n, k) for p, n, k in h.places if k in ('city', 'town', 'village')]
    cart = proj(37.6, -0.986)
    def zone_style(x, z):
        # La Manga: franja estrecha al este
        if x > 8500 and z < 9000 and z > -10500: return 'manga'
        if math.hypot(x - cart[0], z - cart[1]) < 1600: return 'city'
        dmin = min((math.hypot(x - p[0], z - p[1]) for p, n, k in places_by_kind if k in ('town', 'city')), default=9e9)
        return 'town' if dmin < 1300 else 'urb'

    road_width = rwidth

    proc = 0
    taken = []  # polígonos procedurales para no solaparse
    ttree_dirty = True
    for r in h.roads:
        if r['kind'] not in ('residential', 'living_street', 'tertiary', 'secondary', 'unclassified'): continue
        pts = r['pts']
        L = LineString(pts)
        if L.length < 30: continue
        mid = L.interpolate(0.5, normalized=True)
        if not BOUNDS.contains(mid): continue
        if not land_p.contains(mid): continue
        in_res = restree is not None and any(res_areas[i].contains(mid) for i in restree.query(mid))
        if r['kind'] in ('tertiary', 'secondary', 'unclassified') and not in_res: continue
        if covered is not None and covered.contains(mid): continue
        # zonas ya cartografiadas: no rellenar
        if btree is not None and len(btree.query(mid.buffer(70))) >= 8: continue
        if not in_res and r['kind'] == 'residential':
            # calles residenciales fuera de zonas residenciales: solo si hay casas cerca
            near = btree.query(mid.buffer(120)) if btree is not None else []
            if len(near) < 3 and random.random() < 0.5: continue
        style = zone_style(mid.x, mid.y)
        hw = road_width(r) / 2 + 2.6
        d = 6.0
        while d < L.length - 6:
            p0 = L.interpolate(d); p1 = L.interpolate(min(d + 1, L.length))
            dx, dz = p1.x - p0.x, p1.y - p0.y
            ll = math.hypot(dx, dz) or 1
            tx, tz = dx / ll, dz / ll
            nx_, nz_ = -tz, tx
            if style == 'manga':
                wid, dep, hgt, gap = random.uniform(18, 30), random.uniform(14, 22), random.choice([6, 9, 12, 15, 22, 28, 34, 40, 48]) * 3.1 / 3, random.uniform(14, 30)
            elif style == 'city':
                wid, dep, hgt, gap = random.uniform(8, 16), random.uniform(12, 18), random.choice([3, 4, 4, 5, 5, 6, 7]) * 3.1 + 0.8, 0.0
            elif style == 'town':
                wid, dep, hgt, gap = random.uniform(6, 12), random.uniform(9, 15), random.choice([1, 2, 2, 2, 3, 3, 4]) * 3.1 + 0.8, random.choice([0, 0, 0.5, 2])
            else:
                wid, dep, hgt, gap = random.uniform(9, 14), random.uniform(8, 12), random.choice([1, 2, 2]) * 3.1 + 0.6, random.uniform(6, 12)
            for side in (1, -1):
                off = hw + (random.uniform(3, 6) if style in ('urb', 'manga') else random.uniform(0, 1))
                cx, cz = p0.x + nx_ * side * (off + dep / 2) + tx * wid / 2, p0.y + nz_ * side * (off + dep / 2) + tz * wid / 2
                hx, hz = tx * wid / 2, tz * wid / 2
                vx, vz = nx_ * dep / 2, nz_ * dep / 2
                quad = Polygon([(cx - hx - vx, cz - hz - vz), (cx + hx - vx, cz + hz - vz), (cx + hx + vx, cz + hz + vz), (cx - hx + vx, cz - hz + vz)])
                if not land_p.contains(quad): continue
                gq = quad.buffer(1.0)
                if btree is not None and any(bpolys[i].intersects(gq) for i in btree.query(gq)): continue
                if any(road_lines[i].distance(quad) < road_width(road_w[i]) / 2 + 1.5 for i in rtree.query(quad.buffer(12))): continue
                if bltree is not None and any(blockers[i].intersects(quad) for i in bltree.query(quad)): continue
                if any(t.intersects(gq) for t in taken[-80:]): continue
                taken.append(quad)
                kind = 'tower' if hgt > 30 else ('house' if hgt < 8 and style == 'urb' else 'apartments')
                roof = 1 if kind == 'house' and random.random() < 0.6 else 0
                add_building(list(quad.exterior.coords)[:-1], hgt, kind, roof, '', '', 1)
                proc += 1
            d += wid + gap
    log('edificios procedurales', proc)

    # ------------------------------------------------ zonas
    aout = dict(cls=[], n=[], p=[], hole=[], name=[])
    for a in h.areas:
        pts = a['pts']
        if a['cls'] == 'residential': continue
        aout['cls'].append(AREA_CLASSES.index(a['cls'])); aout['n'].append(len(pts)); aout['p'] += flat_pts(pts)
        aout['hole'].append(0); aout['name'].append(nid(a['name']))
        for hp in a['holes'][:20]:
            aout['cls'].append(AREA_CLASSES.index(a['cls'])); aout['n'].append(len(hp)); aout['p'] += flat_pts(hp)
            aout['hole'].append(1); aout['name'].append(0)
    # espigones lineales como zonas de 6 m
    for pts, mm in h.piers_l:
        g = LineString(pts).buffer(3.5 if mm == 'pier' else 5, cap_style=2)
        if g.geom_type != 'Polygon': continue
        c = list(g.exterior.coords)
        aout['cls'].append(AREA_CLASSES.index('pier')); aout['n'].append(len(c)); aout['p'] += flat_pts(c)
        aout['hole'].append(0); aout['name'].append(0)
    log('zonas', len(aout['n']))

    # ------------------------------------------------ árboles
    trees = []
    for (x, z), kind in h.trees: trees.append((x, z, kind))
    for pts in h.tree_rows:
        L = LineString(pts); d = 0
        while d < L.length:
            p = L.interpolate(d); trees.append((p.x, p.y, '')); d += 8
    # paseos marítimos: palmeras junto a calles a menos de 60 m de la costa
    pal = 0
    for r in h.roads:
        if r['kind'] not in ('residential', 'tertiary', 'secondary', 'pedestrian', 'living_street', 'primary'): continue
        L = LineString(r['pts'])
        if L.length < 40: continue
        d = 5
        while d < L.length:
            p = L.interpolate(d)
            i = int((p.x - X0) / 10); j = int((p.y - Z0) / 10)
            if 0 <= i < snx and 0 <= j < snz and 0 < sdq[j, i] / 2 < 50:
                p1 = L.interpolate(min(d + 1, L.length)); dx, dz = p1.x - p.x, p1.y - p.y; ll = math.hypot(dx, dz) or 1
                side = 1 if random.random() < .5 else -1
                off = road_width(r) / 2 + 2.2
                trees.append((p.x - dz / ll * off * side, p.y + dx / ll * off * side, 'palm')); pal += 1
            d += 11
    # pinares en zonas forestales
    for a in h.areas:
        if a['cls'] not in ('forest', 'park', 'golf', 'scrub'): continue
        try: g = Polygon(a['pts']).buffer(0)
        except Exception: continue
        if g.is_empty or g.area < 200: continue
        dens = {'forest': 1 / 140, 'park': 1 / 260, 'golf': 1 / 900, 'scrub': 1 / 1600}[a['cls']]
        nmax = min(int(g.area * dens), 2500)
        minx, minz, maxx, maxz = g.bounds
        gp = prepared.prep(g)
        k = 0; tries = 0
        while k < nmax and tries < nmax * 4:
            tries += 1
            x, z = random.uniform(minx, maxx), random.uniform(minz, maxz)
            if gp.contains(Point(x, z)):
                trees.append((x, z, 'pine' if a['cls'] in ('forest', 'scrub') else ('palm' if random.random() < .25 else ''))); k += 1
    log('árboles', len(trees), 'palmeras de paseo', pal)
    # ---- ancho ajustado a las fachadas: en calles estrechas la calzada no puede invadir los edificios
    fb = bpolys + taken
    fbt = STRtree(fb)
    narrowed = 0
    for idx, r in enumerate(exported):
        if r['kind'] not in DRIVE_SET or r['kind'] == 'track': continue
        w = rwidth(r); L = LineString(r['pts'])
        if L.length < 2: continue
        cand = fbt.query(L.buffer(w / 2 + 1.5))
        if len(cand) == 0: continue
        ds = []
        dd = 0.0
        while dd <= L.length:
            pt = L.interpolate(dd); m = min(fb[i].distance(pt) for i in cand)
            if m > 0.6: ds.append(m)
            dd += 4
        if not ds: continue
        ds.sort(); lim = 2 * ds[max(0, int(len(ds) * 0.1) - 1)] - 0.4
        if lim < w:
            r['wfit'] = max(3.2, lim); roads_out['w'][idx] = int(round(r['wfit'] * 10)); narrowed += 1
    log('calles estrechadas para no invadir fachadas', narrowed)

    # ---- nada encima de la calzada: se aparta a la acera o se descarta
    drv = [(LineString(r['pts']), rwidth(r) / 2) for r in h.roads if r['kind'] in DRIVE_SET and r['kind'] != 'track' and len(r['pts']) > 1]
    dtree = STRtree([g for g, _ in drv])
    def clear(x, z, margin):
        pt = Point(x, z)
        for i in dtree.query(pt.buffer(14)):
            g, hw = drv[i]
            if g.distance(pt) < hw + margin: return g, hw
        return None
    def settle_point(x, z, margin):
        for _ in range(3):
            hit = clear(x, z, margin)
            if hit is None: return (x, z)
            g, hw = hit
            pt = Point(x, z); q = g.interpolate(g.project(pt))
            dx, dz = x - q.x, z - q.y; d = math.hypot(dx, dz)
            if d < 0.05: return None
            x, z = q.x + dx / d * (hw + margin + 0.3), q.y + dz / d * (hw + margin + 0.3)
        return None
    # edificios (OSM y generados) para no plantar nada dentro
    allb = bpolys + taken
    btree2 = STRtree(allb)
    def in_building(x, z, m):
        pt = Point(x, z)
        return any(allb[i].distance(pt) < m for i in btree2.query(pt.buffer(m + 1)))
    def in_water(x, z):
        i = int((x - X0) / 10); j = int((z - Z0) / 10)
        return not (0 <= i < snx and 0 <= j < snz) or sdq[j, i] <= 2
    kept, moved, dropped = [], 0, 0
    for x, z, k in trees:
        if in_building(x, z, 0.8) or in_water(x, z): dropped += 1; continue
        r = settle_point(x, z, 1.0)
        if r is None or in_building(r[0], r[1], 0.8) or in_water(r[0], r[1]): dropped += 1; continue
        if r != (x, z): moved += 1
        kept.append((r[0], r[1], k))
    trees = kept
    log('árboles fuera de la calzada: movidos', moved, 'descartados', dropped)
    # edificios de OSM que pisan el eje de una calzada (marquesinas de gasolineras, pasajes, soportales):
    # se dibujan, pero el coche puede pasar
    bout['pass'] = [int(any(drv[j][0].distance(g) < 1.0 for j in dtree.query(g.buffer(1.0)))) for i, g in enumerate(bpolys)] + [0] * proc
    log('edificios transitables (cruzan una calzada)', sum(bout['pass']))
    # aceras en 3D (fichero aparte: el navegador solo triangula los trozos cercanos)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import sidewalks
    sw = sidewalks.build(h.roads, rwidth, DRIVE_SET, allb, X0, Z0, X1, Z1, log)
    with open(f'{outdir}/sidewalks.json', 'w') as f: json.dump(dict(format=1, h=0.15, chunks=sw), f, separators=(',', ':'))
    log('sidewalks.json', round(os.path.getsize(f'{outdir}/sidewalks.json') / 1e6, 2), 'MB')
    TK = ['', 'palm', 'pine']
    tout = dict(p=[], k=[])
    lx = lz = 0
    for x, z, k in sorted(trees, key=lambda t: (int(t[1] // 500), t[0])):
        ix, iz = q(x), q(z); tout['p'] += [ix - lx, iz - lz]; lx, lz = ix, iz; tout['k'].append(TK.index(k))

    # farolas: OSM + generadas a lo largo de calles urbanas
    lamps = list(h.lamps)
    for r in h.roads:
        if r['kind'] not in ('primary', 'secondary', 'tertiary', 'residential', 'living_street', 'trunk', 'pedestrian'): continue
        L = LineString(r['pts'])
        if L.length < 30: continue
        mid = L.interpolate(0.5, normalized=True)
        if btree is None or len(btree.query(mid.buffer(80))) < 4:
            if r['kind'] not in ('trunk', 'primary'): continue
        d = 12; side = 1
        while d < L.length:
            p = L.interpolate(d); p1 = L.interpolate(min(d + 1, L.length)); dx, dz = p1.x - p.x, p1.y - p.y; ll = math.hypot(dx, dz) or 1
            off = road_width(r) / 2 + 0.7
            lamps.append((p.x - dz / ll * off * side, p.y + dx / ll * off * side))
            side = -side if r['kind'] in ('residential', 'living_street', 'pedestrian') else side
            d += 28 if r['kind'] in ('residential', 'living_street', 'pedestrian') else 34
    # Mapillary: objetos detectados en fotos a pie de calle (farolas, señales, postes, papeleras, bancos)
    mly_signs, mly_props, mly_lights, mly_cross = [], [], [], []
    if opt.get('mly'):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import mapillary
        pts = mapillary.load(opt['mly'], proj)
        real = [(x, z) for x, z, v in pts if v == 'object--street-light']
        if real:
            rt = STRtree([Point(x, z) for x, z in real])
            n_osm = len(h.lamps)
            gen = lamps[n_osm:]
            gen = [(x, z) for x, z in gen if not len(rt.query(Point(x, z).buffer(18)))]
            log('farolas generadas sustituidas por reales de Mapillary', len(lamps) - n_osm - len(gen))
            lamps = lamps[:n_osm] + real + gen
        def facing(x, z):
            pt = Point(x, z); best = None
            for i in dtree.query(pt.buffer(25)):
                g = drv[i][0]; dd = g.distance(pt)
                if best is None or dd < best[0]: best = (dd, g)
            if best is None: return None
            g = best[1]; s0 = g.project(pt); a = g.interpolate(max(0, s0 - 1)); b = g.interpolate(min(g.length, s0 + 1)); q0 = g.interpolate(s0)
            tx, tz = b.x - a.x, b.y - a.y; tl = math.hypot(tx, tz) or 1; tx, tz = tx / tl, tz / tl
            sx, sz = x - q0.x, z - q0.y
            # circulación por la derecha: el coche que llega tiene la señal a su derecha (derecha de (dx,dz) = (-dz, dx))
            dx, dz = (tx, tz) if (-tz * sx + tx * sz) > 0 else (-tx, -tz)
            return (-dx, -dz, sx, sz)
        # semáforos reales (orientados al tráfico que llega) y pasos de cebra
        LIGHTS = ('object--traffic-light--general-upright', 'object--traffic-light--general-upright-front', 'object--traffic-light--general-horizontal', 'object--traffic-light--general-horizontal-front')
        for x, z, v in pts:
            if v in LIGHTS:
                r = settle_point(x, z, 0.4)
                if r is None or in_building(r[0], r[1], 0.3): continue
                f = facing(*r)
                if f is None: continue
                if any(abs(r[0] - a) < 2 and abs(r[1] - b) < 2 for a, b, _ in mly_lights): continue
                mly_lights.append((r[0], r[1], round(math.degrees(math.atan2(f[0], f[1])))))
            elif v == 'marking--discrete--crosswalk-zebra':
                mly_cross.append((x, z))
        log('Mapillary: semáforos', len(mly_lights), 'pasos de cebra', len(mly_cross))
        nsk = 0
        for x, z, v in pts:
            face = mapillary.sign_face(v)
            kind = mapillary.prop_kind(v)
            if face is None and kind is None: continue
            r = settle_point(x, z, 0.35)
            if r is None or in_building(r[0], r[1], 0.3) or in_water(r[0], r[1]): nsk += 1; continue
            f = facing(*r)
            if face is not None:
                if f is None: nsk += 1; continue
                mly_signs.append((r[0], r[1], face, round(math.degrees(math.atan2(f[0], f[1])))))
            else:
                ang = round(math.degrees(math.atan2(-f[2], -f[3]))) if f else 0  # bancos mirando a la calle
                mly_props.append((r[0], r[1], kind, ang))
        # la misma señal detectada varias veces en el mismo sitio: una sola
        ded, seen = [], set()
        for t in mly_signs:
            kk = (round(t[0] / 0.8), round(t[1] / 0.8), t[2])
            if kk in seen: continue
            seen.add(kk); ded.append(t)
        mly_signs = ded
        log('Mapillary: señales', len(mly_signs), 'mobiliario', len(mly_props), 'descartados', nsk)
    kept = []
    for x, z in lamps:
        r = settle_point(x, z, 0.4)
        if r is not None and not in_building(r[0], r[1], 0.4) and not in_water(r[0], r[1]): kept.append(r)
    log('farolas descartadas (calzada, edificio o agua)', len(lamps) - len(kept))
    lamps = kept
    lout = []
    lx = lz = 0
    for x, z in sorted(lamps, key=lambda t: (int(t[1] // 500), t[0])):
        ix, iz = q(x), q(z); lout += [ix - lx, iz - lz]; lx, lz = ix, iz
    log('farolas', len(lamps))

    def pl(pts): return [[round(x, 1), round(z, 1)] for x, z in pts]
    rails = [dict(k=k, p=flat_pts(pts), n=len(pts)) for pts, k in h.rails]

    # ------------------------------------------------ ortofoto PNOA: suelo real y color de los tejados
    ortho_index = None
    if opt.get('pnoa'):
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import ortho
        import shapely
        unproj = lambda x, z: (LAT0 - z / KZ, x / KX + LON0)
        O = ortho.Ortho(opt['pnoa'], unproj)
        allpolys = bpolys + taken
        assert len(allpolys) == len(bout['h']), (len(allpolys), len(bout['h']))
        rc = []; tiles_n = 0
        for i, g in enumerate(allpolys):
            inner = g.buffer(-0.8)
            if inner.is_empty: inner = g
            minx, minz, maxx, maxz = inner.bounds
            n = 4 if inner.area < 150 else 7
            xs, zs = np.meshgrid(np.linspace(minx, maxx, n), np.linspace(minz, maxz, n))
            xs, zs = xs.ravel(), zs.ravel()
            m = shapely.contains_xy(inner, xs, zs)
            if not m.any(): c = inner.representative_point(); xs, zs = np.array([c.x]), np.array([c.y])
            else: xs, zs = xs[m], zs[m]
            lat, lon = unproj(xs, zs); px, py = ortho.merc_px(lat, lon)
            cols = []
            for a, b in zip(px, py):
                t = O.tile(int(a // 256), int(b // 256))
                if t is not None: cols.append(t[int(b % 256), int(a % 256)])
            if not cols: rc.append(0); continue
            col = np.median(np.array(cols, np.float32), axis=0)
            r_, g_, b_ = [int(v) for v in col]
            rc.append((r_ << 16) | (g_ << 8) | b_ | (1 << 24))
            # teja árabe: tonos rojizos; en casas de cuatro lados, cubierta a cuatro aguas
            reddish = r_ > g_ * 1.12 and r_ > b_ * 1.25 and r_ > 90
            if reddish and bout['n'][i] == 4 and BK[bout['kind'][i]] in ('house', 'generic', 'small'): bout['roof'][i] = 1
            elif not reddish and bout['roof'][i] == 1 and bout['proc'][i] != 0: bout['roof'][i] = 0
        bout['rc'] = rc
        log('colores de tejado de la ortofoto', sum(1 for v in rc if v))
        # atlas del suelo: 8 × 8 trozos de 500 m, 256 píxeles por trozo
        CH, PER, RES = 500.0, 8, 256
        nxc, nzc = int(math.ceil((X1 - X0) / CH)), int(math.ceil((Z1 - Z0) / CH))
        os.makedirs(f'{outdir}/ortho', exist_ok=True)
        lst = []
        for aj in range(int(math.ceil(nzc / PER))):
            for ai in range(int(math.ceil(nxc / PER))):
                x0a, z0a = X0 + ai * PER * CH, Z0 + aj * PER * CH
                # solo si hay tierra en el bloque
                i0, i1 = int((x0a - X0) / 10), int((x0a + PER * CH - X0) / 10); j0, j1 = int((z0a - Z0) / 10), int((z0a + PER * CH - Z0) / 10)
                blk = sdq[max(0, j0):min(snz, j1), max(0, i0):min(snx, i1)]
                if blk.size == 0 or (blk > -40).mean() < 0.002: continue
                img, cov = O.render(x0a, z0a, PER * CH, PER * RES)
                if img is None or cov < 0.01: continue
                Image.fromarray(img).save(f'{outdir}/ortho/{ai}_{aj}.jpg', quality=80, optimize=True, progressive=True)
                lst.append(f'{ai}_{aj}')
        ortho_index = dict(per=PER, res=RES, list=lst)
        log('atlas de ortofoto', len(lst))
    bout['p'] = [v for pts in bout.pop('pl') for v in flat_pts(pts)]
    world = dict(
        format=1,
        about='Mar Menor Driver. Datos © OpenStreetMap contributors (ODbL 1.0). Edificios: © Dirección General del Catastro. Relieve MDT05 y ortofoto PNOA: © Instituto Geográfico Nacional (CC BY 4.0). Señales y mobiliario urbano detectados en fotos de Mapillary (CC BY-SA 4.0).',
        origin=[LAT0, LON0], bbox=[S, W, N, E], bounds=[[round(X0, 1), round(Z0, 1)], [round(X1, 1), round(Z1, 1)]],
        names=list(names.keys()), roadKinds=ROAD_KINDS, areaClasses=AREA_CLASSES, buildingKinds=BK, treeKinds=TK,
        roads=roads_out, buildings=bout, areas=aout, trees=tout, lamps=lout, rails=rails,
        signals=pl(h.signals), windmills=[[round(p[0], 1), round(p[1], 1), n] for p, n in h.windmills],
        lighthouses=[[round(p[0], 1), round(p[1], 1), n, hgt] for p, n, hgt in h.lighthouses],
        places=[[round(p[0]), round(p[1]), n, k] for p, n, k in h.places],
        walls=[dict(p=flat_pts(pts), n=len(pts), h=hh) for pts, hh in h.walls],
        peaks=[[round(p[0]), round(p[1]), n, e] for p, n, e in h.peaks],
        pois=[[round(p[0], 1), round(p[1], 1), n, k] for p, n, k in h.pois],
        ortho=ortho_index,
        lights=[[round(x, 1), round(z, 1), a] for x, z, a in mly_lights],
        crossings=[[round(x, 1), round(z, 1)] for x, z in dedupe_pts(list(h.crossings) + mly_cross, 7.0)],
        mly=dict(signs=[v for x, z, k, a in sorted(mly_signs, key=lambda t: (int(t[1] // 500), t[0])) for v in (q(x), q(z), k, a)],
                 props=[v for x, z, k, a in sorted(mly_props, key=lambda t: (int(t[1] // 500), t[0])) for v in (q(x), q(z), k, a)]) if mly_signs or mly_props else None,
    )
    s = json.dumps(world, ensure_ascii=False, separators=(',', ':'))
    with open(f'{outdir}/world.json', 'w', encoding='utf-8') as f: f.write(s)
    log('world.json', round(len(s) / 1e6, 2), 'MB')

    # ------------------------------------------------ terreno en PNG (sin pérdidas)
    from PIL import Image
    ev = (np.round(elev_land * 10).astype(np.int32) + 32768).clip(0, 65535).astype(np.uint16)
    rgb = np.zeros((enz, enx, 3), np.uint8); rgb[..., 0] = ev >> 8; rgb[..., 1] = ev & 255
    Image.fromarray(rgb, 'RGB').save(f'{outdir}/elevation.png', optimize=True)
    rgb = np.zeros((snz, snx, 3), np.uint8); rgb[..., 0] = (sdq.astype(np.int16) + 128).astype(np.uint8); rgb[..., 1] = lagoon.astype(np.uint8) * 255
    Image.fromarray(rgb, 'RGB').save(f'{outdir}/coast.png', optimize=True)
    meta = dict(elevation=dict(nx=enx, nz=enz, x0=X0, z0=Z0, step=ES), coast=dict(nx=snx, nz=snz, step=10.0, scale=0.5))
    with open(f'{outdir}/terrain.json', 'w') as f: json.dump(meta, f)
    log('terreno en PNG listo')

if __name__ == '__main__':
    main()
