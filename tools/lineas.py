#!/usr/bin/env python3
"""Tendidos eléctricos de OpenStreetMap: cada torre en su sitio y los cables entre ellas.

    python3 tools/lineas.py region_de_murcia-latest.osm.pbf

Escribe data/lineas.json: {"apoyos": [x, z, tipo, rumbo…] (decímetros y grados; tipo 0 poste de hormigón, 1 torre de 66 kV o sin dato,
2 de 132 kV, 3 de 220 kV, 4 de 400 kV), "vanos": [apoyo, apoyo, conductores…]}. La altura y la forma de cada tipo son las corrientes
para su tensión, no las de esa torre en concreto.
"""
import json, math, sys
import osmium
from orto_fina import D, KX, KZ, LA0, LO0, W

(X0, Z0), (X1, Z1) = W['bounds']; M = 1500


def main(pbf):
    P, L = {}, []
    for o in osmium.FileProcessor(pbf).with_locations():
        if o.is_node() and o.tags.get('power') in ('tower', 'pole', 'portal', 'terminal'):
            x, z = (o.lon - LO0) * KX, (LA0 - o.lat) * KZ
            if X0 - M < x < X1 + M and Z0 - M < z < Z1 + M: P[o.id] = [x, z, o.tags['power'] == 'pole', 0, []]
        elif o.is_way() and o.tags.get('power') in ('line', 'minor_line'):
            v = max((int(q) for q in o.tags.get('voltage', '').split(';') if q.strip().isdigit()), default=0)
            L.append(([n.ref for n in o.nodes], v, 6 if o.tags.get('cables') == '6' else 3))
    V = set()
    for refs, v, c in L:
        r = [i for i in refs if i in P]; t = 4 if v >= 400000 else 3 if v >= 220000 else 2 if v >= 110000 else 1
        for i in r: P[i][3] = max(P[i][3], t)
        for a, b in zip(r, r[1:]):
            if a == b or math.dist(P[a][:2], P[b][:2]) > 1200: continue
            V.add((min(a, b), max(a, b), c)); g = math.atan2(P[b][0] - P[a][0], P[a][1] - P[b][1])
            for i in (a, b): P[i][4].append(g)
    usa = sorted({i for a, b, _ in V for i in (a, b)}); num = {i: k for k, i in enumerate(usa)}; A = []
    for i in usa:
        x, z, palo, t, G = P[i]; g = math.atan2(sum(math.sin(2 * a) for a in G), sum(math.cos(2 * a) for a in G)) / 2   # rumbo medio de la línea, sin sentido
        A += [round(x * 10), round(z * 10), 0 if palo else max(1, t), round(math.degrees(g)) % 180]
    f = D('lineas.json'); json.dump(dict(apoyos=A, vanos=[q for a, b, c in sorted(V) for q in (num[a], num[b], c)]), open(f, 'w'), separators=(',', ':'))
    print(len(usa), 'apoyos,', len(V), 'vanos'); import collections; print(collections.Counter(A[2::4]))


if __name__ == '__main__': main(sys.argv[1])
