"""Kit de identidad local (fase 3, cierre): piezas pequeñas y documentadas que se colocan en cada núcleo a partir de
OpenStreetMap (data/localfeatures.json, tools/localfeatures.py) y de las fichas de abajo. Escribe data/localkit.json.

  python3 tools/localkit.py

Piezas:
  fuente     amenity=fountain de OSM dentro de un núcleo: pilón redondo con surtidor. Posición de OSM; la forma es
             genérica (confianza baja en la forma, alta en la posición). Radio: el del polígono si lo hay, si no 2,2 m.
  banderas   amenity=townhall: tres mástiles inclinados en el balcón de la fachada que da a la calle, con las banderas
             de España, de la Región de Murcia y de la Unión Europea (uso habitual en los ayuntamientos españoles; los
             escudos no se dibujan). Fachada: el lado del edificio más cercano a una calle.
  avion      «Avión Casa C-101» (OSM, tourism=artwork, Los Narejos): silueta del CASA C-101 a escala real (12,25 m
             de largo, 10,6 m de envergadura) sobre un pedestal. Sin foto: la peana, la orientación y la librea se
             desconocen (gris claro sin emblemas).
  torre      Torre Llagostera (Huertos de las Bolas, El Bohío): torre-mirador cuadrada, esbelta, de cinco cuerpos,
             con remate de almenas, junto a la villa (fotos de Commons citadas).
  bancos     Plaza Bohemia (La Manga): bancos a lo largo del bulevar peatonal (documentado: renovación de 2023 con
             bancos, gradas y aparcabicis).
"""
import json, math, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
W = json.load(open(f'{ROOT}/data/world.json')); F = json.load(open(f'{ROOT}/data/localfeatures.json'))
def decode(Fe):
    out, i = [], 0
    for c in Fe['n']:
        x = z = 0; pts = []
        for _ in range(c): x += Fe['p'][i]; z += Fe['p'][i + 1]; i += 2; pts.append((x / 10, z / 10))
        out.append(pts)
    return out
bp = decode(W['buildings']); rp = decode(W['roads']); rk = [W['roadKinds'][k] for k in W['roads']['kind']]
def pip(x, z, p):
    c = False; j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
        j = i
    return c
def seg_d(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1e-9
    t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return math.hypot(px - ax - dx * t, pz - az - dz * t)
cent = [(sum(a for a, b in p) / len(p), sum(b for a, b in p) / len(p)) for p in bp]
def building_at(x, z):
    near = [i for i, c in enumerate(cent) if abs(c[0] - x) < 60 and abs(c[1] - z) < 60]
    for i in near:
        if pip(x, z, bp[i]): return i
    return min(near, key=lambda i: math.hypot(cent[i][0] - x, cent[i][1] - z)) if near else None

items = []
# fuentes
for f in F:
    if f['c'] != 'fuente' or not f.get('nucleo'): continue
    r = 2.2
    if f.get('p'): r = max(1.2, min(7, max(math.hypot(a - f['x'], b - f['z']) for a, b in f['p'])))
    items.append(dict(t='fuente', x=f['x'], z=f['z'], r=round(r, 1), n=f['n'], nucleo=f['nucleo']))
# banderas en los ayuntamientos
for f in F:
    if f['c'] != 'ayuntamiento' or f['k'] != 'n': continue
    i = building_at(f['x'], f['z'])
    if i is None: continue
    p = bp[i]; best = None
    for q in range(len(p) - 1 if p[0] == p[-1] else len(p)):
        (ax, az), (bx, bz) = p[q], p[(q + 1) % len(p)]; L = math.hypot(bx - ax, bz - az)
        if L < 6: continue
        mx, mz = (ax + bx) / 2, (az + bz) / 2
        d = min((seg_d(mx, mz, *r[k], *r[k + 1]) for j, r in enumerate(rp) if rk[j] not in ('path', 'track') for k in range(len(r) - 1)
                 if abs(r[k][0] - mx) < 70 and abs(r[k][1] - mz) < 70), default=99)
        if best is None or d < best[0]: best = (d, mx, mz, ax, az, bx, bz)
    d, mx, mz, ax, az, bx, bz = best
    cx, cz = cent[i]; nx, nz = (bz - az), -(bx - ax); l = math.hypot(nx, nz); nx /= l; nz /= l
    if (mx - cx) * nx + (mz - cz) * nz < 0: nx, nz = -nx, -nz
    items.append(dict(t='banderas', x=round(mx, 1), z=round(mz, 1), nx=round(nx, 3), nz=round(nz, 3), n=f['n'], nucleo=f['nucleo']))
# avión C-101
for f in F:
    if f['n'] == 'Avión Casa C-101': items.append(dict(t='avion', x=f['x'], z=f['z'], ang=0.6, n=f['n'], nucleo=f['nucleo']))
# Torre Llagostera: junto al edificio del patrimonio de OSM
for f in F:
    if f['n'] == 'Torre Llagostera':
        i = building_at(f['x'], f['z']); p = bp[i]
        # la torre está en un extremo de la villa: el vértice más al oeste (fotos: torre a la derecha de la fachada al jardín)
        v = min(p, key=lambda q: q[0])
        items.append(dict(t='torre', x=round(v[0] + 2.6, 1), z=round(v[1], 1), w=4.6, h=18, n=f['n'], nucleo='El Bohío'))
# Plaza Bohemia: bancos cada ~9 m a los dos lados del eje largo del bulevar (área de OSM «Plaza Bohemia»)
ap = decode(W['areas']); an = W['names']
for i, k in enumerate(W['areas']['name']):
    if k and an[k] == 'Plaza Bohemia':
        p = ap[i]; cx = sum(a for a, b in p) / len(p); cz = sum(b for a, b in p) / len(p)
        # eje largo: la dirección del par de vértices más alejados
        a0, b0 = max(((a, b) for a in p for b in p), key=lambda ab: math.hypot(ab[0][0] - ab[1][0], ab[0][1] - ab[1][1]))
        L = math.hypot(b0[0] - a0[0], b0[1] - a0[1]); ux, uz = (b0[0] - a0[0]) / L, (b0[1] - a0[1]) / L
        k = int(L * 0.8 / 9)
        for j in range(k):
            t = (j + 0.5) / k * 0.8 + 0.1 - 0.5
            for sg in (-1, 1):
                x, z = cx + ux * t * L - uz * sg * 4.5, cz + uz * t * L + ux * sg * 4.5
                if pip(x, z, p): items.append(dict(t='banco', x=round(x, 1), z=round(z, 1), ang=round(math.atan2(ux, uz), 3), n='Plaza Bohemia', nucleo='La Manga del Mar Menor'))
# «Vagoneta» (OSM, tourism=artwork, El Palmeral): vagoneta minera sobre un tramo de vía. Sin foto: forma genérica de
# vagoneta de mina (confianza baja en la forma; la posición es la de OSM)
for f in F:
    if f['n'] == 'Vagoneta': items.append(dict(t='vagoneta', x=f['x'], z=f['z'], ang=0.0, n=f['n'], nucleo=f['nucleo']))
# tramos de la muralla de Carlos III (OSM, historic con ese nombre): monuments.js les da el perfil de talud, cordón y
# parapeto en lugar de almenas
for f in F:
    if f['n'] == 'Muralla de Carlos III': items.append(dict(t='c3', x=f['x'], z=f['z'], n=f['n'], nucleo='Cartagena'))
json.dump(dict(about='Kit de identidad local (tools/localkit.py). Posiciones de OpenStreetMap (ODbL).', items=items),
          open(f'{ROOT}/data/localkit.json', 'w'), ensure_ascii=False, separators=(',', ':'))
import collections
print(collections.Counter(i['t'] for i in items))
print([ (i['n'], i['nucleo'], i['x'], i['z']) for i in items if i['t'] in ('banderas', 'avion', 'torre')])
