"""Aceras en 3D: franja alrededor de las calles urbanas, sin la calzada de ninguna vía rodada,
sin edificios. Sale por trozos de 500 m (los mismos del juego) para que el navegador solo
triangule lo que tiene cerca.

Las reglas de qué calles llevan acera son las mismas que usa src/world.js al pintar el suelo.
"""
import math
import shapely
from shapely.geometry import LineString, box, Polygon, MultiPolygon
from shapely.strtree import STRtree

URBAN = {'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified',
         'primary_link', 'secondary_link', 'tertiary_link'}
UNPAVED = ('unpaved', 'dirt', 'gravel', 'ground', 'sand', 'compacted')
SIDE = 2.8   # ancho de acera a cada lado (el suelo pinta r.width + 5.6)
REACH = 7.0  # hasta dónde puede llegar la acera si hay una fachada cerca
FACADE = 4.5 # distancia a la fachada que se pavimenta
CHUNK = 500


def build(roads, rwidth, drive_set, buildings, X0, Z0, X1, Z1, log):
    urb, drv = [], []
    for r in roads:
        if len(r['pts']) < 2 or r['tunnel']: continue
        L = LineString(r['pts'])
        if r['kind'] in drive_set and r['kind'] != 'track':
            drv.append(L.buffer(rwidth(r) / 2, quad_segs=4, cap_style='flat' if r['bridge'] else 'round'))
        if r['kind'] in URBAN and r['surface'] not in UNPAVED and not r['bridge']:
            urb.append((L, rwidth(r), r['kind'] in ('residential', 'living_street')))
    utree = STRtree([u[0] for u in urb])
    dtree = STRtree(drv)
    btree = STRtree(buildings)
    # edificios por trozo (por el centro de su caja, como src/data.js)
    dens = {}
    for b in buildings:
        x0, z0, x1, z1 = b.bounds
        k = (int(math.floor(((x0 + x1) / 2 - X0) / CHUNK)), int(math.floor(((z0 + z1) / 2 - Z0) / CHUNK)))
        dens[k] = dens.get(k, 0) + 1
    out = {}
    nx, nz = int(math.ceil((X1 - X0) / CHUNK)), int(math.ceil((Z1 - Z0) / CHUNK))
    total_area = 0
    for j in range(nz):
        for i in range(nx):
            bx = box(X0 + i * CHUNK, Z0 + j * CHUNK, X0 + (i + 1) * CHUNK, Z0 + (j + 1) * CHUNK)
            urban_chunk = dens.get((i, j), 0) > 25
            idx = utree.query(bx.buffer(20))
            sel = [urb[q] for q in idx if urban_chunk or urb[q][2]]
            if not sel: continue
            outer = shapely.union_all([L.buffer(w / 2 + SIDE, quad_segs=4) for L, w, _ in sel])
            # entre la calle y una fachada cercana la acera llega hasta la pared
            wide = shapely.union_all([L.buffer(w / 2 + REACH, quad_segs=4) for L, w, _ in sel])
            near_b = [buildings[q] for q in btree.query(wide)]
            if near_b:
                outer = shapely.union_all([outer, wide.intersection(shapely.union_all(near_b).buffer(FACADE, quad_segs=2))])
            outer = outer.intersection(bx)
            if outer.is_empty: continue
            cut = [drv[q] for q in dtree.query(outer)]
            if cut: outer = outer.difference(shapely.union_all(cut))
            bl = [buildings[q] for q in btree.query(outer)]
            if bl: outer = outer.difference(shapely.union_all(bl))
            outer = outer.simplify(0.12)
            polys = [g for g in getattr(outer, 'geoms', [outer]) if isinstance(g, Polygon) and g.area > 2.0]
            if not polys: continue
            enc = []
            for p in polys:
                p = shapely.make_valid(p)
                for g in getattr(p, 'geoms', [p]):
                    if not isinstance(g, Polygon) or g.area < 2.0: continue
                    rings = [g.exterior] + [h for h in g.interiors if Polygon(h).area > 1.0]
                    enc.append([ring_enc(r) for r in rings])
                    total_area += g.area
            if enc: out[f'{i},{j}'] = enc
    log('aceras: trozos', len(out), 'superficie', round(total_area / 1e6, 2), 'km²')
    return out


def ring_enc(ring):
    """Anillo en decímetros, el primer punto absoluto y el resto como diferencias (sin repetir el cierre)."""
    pts = list(ring.coords)[:-1]
    res, lx, lz = [], 0, 0
    for x, z in pts:
        ix, iz = int(round(x * 10)), int(round(z * 10))
        res += [ix - lx, iz - lz]; lx, lz = ix, iz
    return res
