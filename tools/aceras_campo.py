#!/usr/bin/env python3
"""Quita las aceras que discurren por campo abierto.

    python3 tools/aceras_campo.py

tools/sidewalks.py pone acera a toda calle por su tipo en el mapa, también a las que cruzan kilómetros de huerta. Aquí se deja solo la que
tiene cerca (R metros) un núcleo de al menos N edificios; los invernaderos no cuentan. Reescribe data/sidewalks.json; repetirlo no cambia nada más.
Es un criterio, no una medición: alguna carretera de las afueras con acera de verdad puede haberla perdido. Necesita numpy y shapely.
"""
import json, os
import numpy as np, shapely
from shapely.geometry import Polygon
from orto_fina import W, D, C as CEN, P as VER, n as NV

R, N, F = 38, 8, D('sidewalks.json')
S = json.load(open(F)); C = S['chunks']; B = W['buildings']; K = W['buildingKinds']


def anillo(a): return np.cumsum(np.array(a, float).reshape(-1, 2), 0) / 10
def codifica(r):
    q = np.round(np.array(r.coords)[:-1] * 10).astype(int); return np.diff(q, axis=0, prepend=np.zeros((1, 2), int)).ravel().tolist()


def main():
    si = np.array(B['kind']) != K.index('greenhouse'); t = shapely.STRtree(shapely.points(CEN[si]))
    u = shapely.unary_union(shapely.buffer(shapely.points(np.unique(np.round(VER[np.repeat(si, NV)] / 6) * 6, axis=0)), R, quad_segs=3))   # desde las fachadas
    g = [Polygon(p.exterior) for p in shapely.get_parts(u) if len(t.query(p, 'contains')) >= N]; L = shapely.STRtree(shapely.get_parts(shapely.unary_union(g))); G = L.geometries; shapely.prepare(G)
    igual = corta = fuera = 0; m0 = m1 = 0
    for k in list(C):
        sal = []
        for an in C[k]:
            r = [anillo(a) for a in an]; p = Polygon(r[0], r[1:]); m0 += p.area
            v = L.query(p, 'intersects'); u = None if not len(v) else G[v[0]] if len(v) == 1 else shapely.union_all(G[v])
            if u is None: fuera += 1; continue
            if u.contains(p): sal.append(an); igual += 1; m1 += p.area; continue
            q = shapely.intersection(p if p.is_valid else p.buffer(0), u.buffer(0), grid_size=0.05); z = [x for x in shapely.get_parts(q) if x.geom_type == 'Polygon' and x.area > 12]
            if not z: fuera += 1; continue
            if abs(q.area - p.area) < 1: sal.append(an); igual += 1; m1 += p.area; continue
            corta += 1
            for x in z: m1 += x.area; sal.append([codifica(x.exterior)] + [codifica(i) for i in x.interiors])
        C[k] = sal
    json.dump(S, open(F, 'w'), separators=(',', ':')); print(f'{igual} iguales, {corta} recortadas, {fuera} quitadas; de {m0/1e4:.0f} a {m1/1e4:.0f} ha; {os.path.getsize(F)/1e6:.2f} MB')


if __name__ == '__main__': main()
