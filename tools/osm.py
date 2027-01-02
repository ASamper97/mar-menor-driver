#!/usr/bin/env python3
"""Bancos, papeleras y especies de árbol de OpenStreetMap que no traía world.json.

    python3 tools/osm.py region_de_murcia-latest.osm.pbf

Escribe data/osm.json: {"fecha", "piezas": [x, z, tipo, grados…] con coordenadas en decímetros (1 papelera, 2 banco), "arboles": [x, z, tipo, porte…]},
donde el árbol corrige al del mismo sitio (1 palmera, 2 pino; porte en centésimas). Necesita osmium, numpy, scipy y shapely.
Un banco sin dirección en el mapa se pone paralelo al camino más cercano y mirando hacia él: es una suposición, como lo haría un jardinero.
Lo que caiga en la calzada, dentro de una casa o junto a lo que ya puso la ficha de un pueblo no se añade.
"""
import glob, json, math, os, sys
import numpy as np, osmium, shapely
from scipy.spatial import cKDTree
import pueblo as P
from orto_fina import D, KX, KZ, LA0, LO0

W = P.W; d10 = lambda p: np.cumsum(np.array(p, float).reshape(-1, 2), 0) / 10
PALMA, PINO = ('phoenix', 'washingtonia', 'palmera', 'trachycarpus', 'livistona', 'syagrus'), ('pinus', 'pino ', 'araucaria', 'casuarina')
xz = lambda lo, la: ((lo - LO0) * KX, (LA0 - la) * KZ); (X0, Z0), (X1, Z1) = W['bounds']
SENDA = {'footway', 'path', 'pedestrian', 'living_street', 'residential', 'service', 'cycleway', 'steps', 'tertiary', 'secondary', 'primary', 'unclassified', 'track'}

def main(pbf):
    piezas, arb, sendas = [], [], []
    for o in osmium.FileProcessor(pbf).with_locations():
        if o.is_node():
            t = o.tags; a = t.get('amenity')
            if a not in ('bench', 'waste_basket') and t.get('natural') != 'tree': continue
            x, z = xz(o.lon, o.lat)
            if not (X0 < x < X1 and Z0 < z < Z1): continue
            if a: piezas.append((x, z, 2 if a == 'bench' else 1, t.get('direction')))
            else:
                s = ' '.join(t.get(k, '') for k in ('species', 'genus', 'species:es', 'taxon')).lower() + ' '
                k = (1, 30) if 'chamaerops' in s else (1, 100) if any(e in s for e in PALMA) else (2, 100) if any(e in s for e in PINO) else None
                if k: arb.append((x, z, *k))
        elif o.is_way() and o.tags.get('highway') in SENDA:
            q = [xz(n.lon, n.lat) for n in o.nodes if n.location.valid()]
            if len(q) > 1 and X0 < q[0][0] < X1 and Z0 < q[0][1] < Z1: sendas.append(shapely.LineString(q))
    fecha = osmium.io.Reader(pbf).header().get('osmosis_replication_timestamp') or osmium.io.Reader(pbf).header().get('timestamp')
    ts = shapely.STRtree(sendas); ca = [(shapely.LineString(P.RP[P.ro[i]:P.ro[i + 1]]), P.R['w'][i] / 20) for i in range(len(P.rn)) if P.rn[i] > 1]; tc = shapely.STRtree([c for c, _ in ca])
    cerca = np.unique(np.concatenate(cKDTree(P.C).query_ball_point([p[:2] for p in piezas], 90)).astype(int)); casas = [shapely.Polygon(P.poly(i)).buffer(0) for i in cerca]; tb = shapely.STRtree(casas)
    puesto = [(a[0], a[1]) for f in glob.glob(D('pueblos', '*.json')) for k, l in json.load(open(f)).get('adornos', {}).items() if k.startswith('banco') for a in l]
    ya = cKDTree(np.vstack([np.array(W['mly']['props'], float).reshape(-1, 4)[:, :2] / 10, puesto])); fi = cKDTree(puesto); out, c = [], dict(calzada=0, casa=0, repetido=0)
    for x, z, k, dr in piezas:
        p = shapely.Point(x, z)
        if ya.query((x, z))[0] < 4 or (k == 2 and fi.query((x, z))[0] < 14): c['repetido'] += 1; continue
        if any(ca[i][0].distance(p) < ca[i][1] + .45 for i in tc.query(p.buffer(14))): c['calzada'] += 1; continue
        if len(tb.query(p.buffer(.4), 'intersects')): c['casa'] += 1; continue
        try: g = float(dr); ux, uz = math.sin(math.radians(g)), -math.cos(math.radians(g))
        except (TypeError, ValueError):
            n = ts.query_nearest(p); L = sendas[n[0]]; s = L.project(p); q = L.interpolate(s); ux, uz = q.x - x, q.y - z
            if math.hypot(ux, uz) < .3: a, b = L.interpolate(max(0, s - 1)), L.interpolate(min(L.length, s + 1)); ux, uz = b.y - a.y, a.x - b.x      # encima del camino: de lado a él
        out += [round(x * 10), round(z * 10), k, round(math.degrees(math.atan2(ux, uz)))]
    A = d10(W['trees']['p']); K = np.array(W['trees']['k']); t = cKDTree(A); ar = []
    for x, z, k, porte in arb:
        d, i = t.query((x, z))
        if d < 2 and (K[i] != k or porte != 100): ar += [round(A[i][0] * 10), round(A[i][1] * 10), k, porte]
    json.dump(dict(fecha=str(fecha), piezas=out, arboles=ar), open(D('osm.json'), 'w'), separators=(',', ':'))
    print('mapa del', fecha, '·', len(piezas), 'piezas en el mapa,', len(out) // 4, 'puestas, sin poner', c, '·', len(arb), 'árboles con especie,', len(ar) // 4, 'corregidos ·', os.path.getsize(D('osm.json')) // 1024, 'KB')

if __name__ == '__main__': main(sys.argv[1])
