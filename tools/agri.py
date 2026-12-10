"""Estado de las parcelas agrícolas a partir de la ortofoto PNOA del juego (fase 3).

  python3 tools/agri.py        # lee data/world.json y data/ortho/*.jpg; escribe data/agri.json

Para cada zona «farmland» de OpenStreetMap se mide, con los píxeles de la ortofoto que caen dentro (unos 2 m por
píxel), el color medio y el índice de verdor ExG = 2G − R − B. No se identifica ningún cultivo concreto: solo el
estado visible en la ortofoto.
  verde  : cubierta vegetal clara (ExG alto)            → cultivo herbáceo u hortícola genérico, en hileras
  labrado: suelo pardo o rojizo, oscuro o medio         → tierra labrada (surcos, como hasta ahora)
  seco   : suelo claro y poco saturado                  → barbecho o rastrojo (matas secas dispersas)
  plastico: muy claro y casi blanco                     → acolchado o cubierta de plástico (sin cambios)
La salida es {índice de zona: [clase, ExG, brillo]} para las parcelas de más de 400 m².
"""
import json, os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W = json.load(open(os.path.join(ROOT, 'data/world.json')))
(X0, Z0), (X1, Z1) = W['bounds']
O = W['ortho']; PER, RES, CHUNK = O['per'], O['res'], 500
A = W['areas']; cls = [W['areaClasses'][c] for c in A['cls']]

def decode(F):
    out, i = [], 0
    for c in F['n']:
        x = z = 0; pts = []
        for _ in range(c): x += F['p'][i]; z += F['p'][i + 1]; i += 2; pts.append((x / 10, z / 10))
        out.append(pts)
    return out
polys = decode(A)
tiles = {}
def tile(key):
    if key not in tiles:
        f = os.path.join(ROOT, f'data/ortho/{key}.jpg')
        tiles[key] = Image.open(f).convert('RGB') if os.path.exists(f) else None
    return tiles[key]

out = {}; stats = {}; blocks = {}; BS = 16
import math
for idx, (c, p) in enumerate(zip(cls, polys)):
    if c != 'farmland' or len(p) < 3: continue
    xs = [a for a, b in p]; zs = [b for a, b in p]
    area = abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2
    if area < 400: continue
    cx, cz = sum(xs) / len(xs), sum(zs) / len(zs)
    ci, cj = int((cx - X0) // CHUNK), int((cz - Z0) // CHUNK)
    key = f'{ci // PER}_{cj // PER}'; im = tile(key)
    if im is None: continue
    ox, oz = X0 + (ci // PER) * PER * CHUNK, Z0 + (cj // PER) * PER * CHUNK; s = RES / CHUNK
    pts = [((x - ox) * s, (z - oz) * s) for x, z in p]
    x0, y0 = max(0, int(min(a for a, b in pts)) - 1), max(0, int(min(b for a, b in pts)) - 1)
    x1, y1 = min(im.width, int(max(a for a, b in pts)) + 2), min(im.height, int(max(b for a, b in pts)) + 2)
    if x1 - x0 < 2 or y1 - y0 < 2: continue
    mask = Image.new('L', (x1 - x0, y1 - y0), 0)
    ImageDraw.Draw(mask).polygon([(a - x0, b - y0) for a, b in pts], fill=255)
    # se recorta 1 px el borde (lindes, caminos)
    from PIL import ImageFilter
    mask = mask.filter(ImageFilter.MinFilter(3))
    crop = im.crop((x0, y0, x1, y1)); px = [crop.getpixel((i, j)) for j in range(crop.height) for i in range(crop.width) if mask.getpixel((i, j)) > 128]
    if len(px) < 6: continue
    r = sum(q[0] for q in px) / len(px); g = sum(q[1] for q in px) / len(px); b = sum(q[2] for q in px) / len(px)
    exg = 2 * g - r - b; bri = (r + g + b) / 3; sat = max(r, g, b) - min(r, g, b)
    if bri > 200 and sat < 25: k = 'plastico'
    elif exg > 14: k = 'verde'
    elif bri > 150 and sat < 45: k = 'seco'
    else: k = 'labrado'
    out[idx] = [k, round(exg, 1), round(bri)]
    # bloques de 16 m en el marco del eje largo de la parcela: los que se ven verdes en la ortofoto llevan hileras
    best = (0, 0)
    for i in range(len(p)):
        (ax, az), (bx, bz) = p[i], p[(i + 1) % len(p)]; L = math.hypot(bx - ax, bz - az)
        if L > best[0]: best = (L, math.atan2(bz - az, bx - ax))
    ang = best[1]; ca, sa = math.cos(ang), math.sin(ang)
    us = [(x - cx) * ca + (z - cz) * sa for x, z in p]; vs = [-(x - cx) * sa + (z - cz) * ca for x, z in p]
    from shapely.geometry import Polygon, Point
    poly = Polygon(p)
    if not poly.is_valid: poly = poly.buffer(0)
    gb = []
    for iu in range(int(min(us) // BS), int(max(us) // BS) + 1):
        for iv in range(int(min(vs) // BS), int(max(vs) // BS) + 1):
            u, v = (iu + 0.5) * BS, (iv + 0.5) * BS
            x, z = cx + u * ca - v * sa, cz + u * sa + v * ca
            if not poly.contains(Point(x, z)) or poly.exterior.distance(Point(x, z)) < BS * 0.45: continue
            qx, qz = (x - ox) * s, (z - oz) * s; h = BS * s / 2
            cr = im.crop((int(qx - h), int(qz - h), int(qx + h) + 1, int(qz + h) + 1)); n = cr.width * cr.height
            if n < 4: continue
            rr = sum(q[0] for q in cr.getdata()) / n; gg = sum(q[1] for q in cr.getdata()) / n; bb = sum(q[2] for q in cr.getdata()) / n
            if 2 * gg - rr - bb > 12 and (rr + gg + bb) / 3 < 150: gb += [iu, iv]
    if gb: blocks[idx] = [round(ang, 4), round(cx, 1), round(cz, 1), gb]
    stats[k] = stats.get(k, 0) + area
json.dump(dict(about='Estado visible de las parcelas agrícolas según la ortofoto PNOA (tools/agri.py); no identifica cultivos concretos.', plots=out, block=BS, green=blocks),
          open(os.path.join(ROOT, 'data/agri.json'), 'w'), separators=(',', ':'))
print(len(out), 'parcelas;', sum(len(v[3]) // 2 for v in blocks.values()), 'bloques verdes;', {k: f'{v / 1e6:.1f} km²' for k, v in stats.items()})
