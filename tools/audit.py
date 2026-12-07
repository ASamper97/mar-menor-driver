#!/usr/bin/env python3
"""Auditoría de colocación sobre data/: cuenta objetos encima de calzadas, dentro de edificios o en el agua.
Uso: python3 tools/audit.py data/"""
import sys, json
import numpy as np
from PIL import Image
from shapely.geometry import LineString, Polygon, Point
from shapely.strtree import STRtree
d = sys.argv[1].rstrip('/')
W = json.load(open(f'{d}/world.json'))
meta = json.load(open(f'{d}/terrain.json'))
coast = np.array(Image.open(f'{d}/coast.png'))[..., 0].astype(np.int16) - 128
cm, em = meta['coast'], meta['elevation']
def feats(arr, counts):
    i = 0
    for n in counts:
        x = z = 0; pts = []
        for _ in range(n): x += arr[i]; z += arr[i + 1]; i += 2; pts.append((x / 10, z / 10))
        yield pts
DRIVE = set(W['roadKinds'][:15])
R = W['roads']
roads = []
for pts, k, w in zip(feats(R['p'], R['n']), R['kind'], R['w']):
    if W['roadKinds'][k] in DRIVE and len(pts) > 1: roads.append((LineString(pts), w / 20))
rt = STRtree([g for g, _ in roads])
B = W['buildings']
bl, proc = [], []
for pts, pr in zip(feats(B['p'], B['n']), B['proc']):
    try:
        g = Polygon(pts)
        if not g.is_valid: g = g.buffer(0)
        bl.append(g); proc.append(pr)
    except Exception: pass
bt = STRtree(bl)
def on_road(x, z, m):
    p = Point(x, z)
    return any(roads[i][0].distance(p) < roads[i][1] + m for i in rt.query(p.buffer(14)))
def in_bld(x, z, m=0.0):
    p = Point(x, z)
    return any(bl[i].distance(p) <= m for i in bt.query(p.buffer(m + 0.5)))
def water(x, z):
    i = int((x - em['x0']) / cm['step']); j = int((z - em['z0']) / cm['step'])
    return not (0 <= i < cm['nx'] and 0 <= j < cm['nz']) or coast[j, i] <= 0
def pts2(arr, n):
    x = z = 0
    for k in range(n): x += arr[k * 2]; z += arr[k * 2 + 1]; yield x / 10, z / 10
trees = list(pts2(W['trees']['p'], len(W['trees']['k'])))
lamps = list(pts2(W['lamps'], len(W['lamps']) // 2))
rep = {}
rep['árboles'] = len(trees)
rep['árboles en calzada'] = sum(on_road(x, z, 0.3) for x, z in trees)
rep['árboles en edificio'] = sum(in_bld(x, z) for x, z in trees)
rep['árboles en el agua'] = sum(water(x, z) for x, z in trees)
rep['farolas'] = len(lamps)
rep['farolas en calzada'] = sum(on_road(x, z, 0.0) for x, z in lamps)
rep['farolas en edificio'] = sum(in_bld(x, z) for x, z in lamps)
rep['farolas en el agua'] = sum(water(x, z) for x, z in lamps)
for code, label in ((1, 'generados'), (2, 'del Catastro')):
    pb = [g for g, p in zip(bl, proc) if p == code]
    rep['edificios ' + label] = len(pb)
    rep[label + ' sobre calzada'] = sum(any(roads[i][0].distance(g) < roads[i][1] - 0.05 for i in rt.query(g.buffer(14))) for g in pb)
ob = [g for g, p in zip(bl, proc) if p == 0]
rep['edificios OSM sobre calzada (dato de OSM)'] = sum(any(roads[i][0].distance(g) < roads[i][1] * 0.6 for i in rt.query(g.buffer(14))) for g in ob)
print(json.dumps(rep, ensure_ascii=False, indent=1, default=int))
