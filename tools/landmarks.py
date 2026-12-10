"""Lugares emblemáticos (fase 3, nivel C): fichas documentadas de edificios singulares y su geometría de detalle.

  python3 tools/landmarks.py            # lee data/world.json y escribe data/landmarks.json

Cada ficha identifica un edificio de data/world.json por el centroide de su planta (coordenadas del juego,
calculadas a partir de la vía de OpenStreetMap del edificio) y describe solo lo que dicen las fuentes citadas:
altura aproximada por número de plantas, materiales, torreón y cúpula, miradores, balcones, balaustradas,
pináculos. Lo que las fuentes no dicen (el color exacto de una fachada, por ejemplo) se marca con
confianza «baja» y un valor neutro, y queda anotado en docs/TERRITORIAL_PLAN.md.

El script decide, con la red viaria de world.json, qué lados de la planta dan a la calle (fachadas), en qué
esquina va el torreón (la esquina convexa entre dos fachadas más cercana a la referencia de la ficha) y cuál es
la fachada principal (la más próxima a la calle nombrada en la ficha). El resultado lleva la planta copiada,
para que src/landmarks.js no dependa del orden de los edificios.
"""
import json, math, os

ROOT = os.path.join(os.path.dirname(__file__), '..')
LAT0, LON0 = 37.705, -0.855
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
def xz(lat, lon): return ((lon - LON0) * KX, (LAT0 - lat) * KZ)

BRICK, STONE, ZINC, IRON, WHITE = '#9b4c37', '#e3d8c2', '#8e979b', '#2b2d2f', '#f2efe7'

# ------------------------------------------------------------------ fichas
SPECS = [
  dict(id='gran_hotel', name='Gran Hotel', place='Cartagena', at=(-11574, 11445),
       floors=7, floorH=3.45, wall=BRICK, trim=STONE, quoins=True, courses=True, cornice=True,
       tower=dict(near='Calle del Aire', v=8, w=6.0, up=4.2, dome=ZINC, domeH=1.3, needle=2.2),
       balconies=dict(floors=[1, 2, 3, 4, 5], col=IRON),
       conf=dict(pos='alta (OSM vía 56061902)', h='media (7 plantas sobre rasante × 3,45 m)',
                 color='media (bicromía piedra artificial y ladrillo rojo visto)', torre='alta (torreón con cúpula de cinc en el chaflán Jara-Aire)'),
       refs=['https://es.wikipedia.org/wiki/Gran_Hotel_de_Cartagena',
             'https://core.ac.uk/download/132572342.pdf (Serrano Hidalgo, ruta de Beltrí, ficha Gran Hotel)']),
  dict(id='palacio_aguirre', name='Palacio de Aguirre', place='Cartagena', at=(-11079, 11273),
       floors=5, floorH=3.5, wall=BRICK, trim=STONE, quoins=True, courses=True, cornice=True, ceramic='#3f8f8a',
       tower=dict(near='Plaza de la Merced', w=5.4, up=4.0, dome='#6b8783', domeH=1.45, needle=1.6, scales=True),
       conf=dict(pos='alta (OSM vía 83250587)', h='media (semisótano, entresuelo, planta noble, segunda y ático)',
                 color='alta para los materiales (ladrillo rojo, piedra blanca labrada, cerámica de colores); tono exacto estimado',
                 torre='alta (torre en la esquina con cúpula de escamas de reflejos metálicos); color de las escamas estimado'),
       refs=['https://core.ac.uk/download/132572342.pdf (ficha Palacio Aguirre)', 'https://es.wikipedia.org/wiki/Palacio_de_Aguirre']),
  dict(id='casa_cervantes', name='Casa Cervantes', place='Cartagena', at=(-11574, 11610),
       floors=4, floorH=3.8, wall='#dccdb0', trim=STONE, courses=True, cornice=True, lintels=True,
       miradores=dict(street='Calle Mayor', floors=[1, 2, 3], col=WHITE, w=2.6),
       conf=dict(pos='media (centroide de OSM, el edificio de world.json más próximo a 2 m)', h='media (planta baja comercial y tres alturas)',
                 color='baja (la fuente dice «piedra, madera y forja»; tono estimado)', miradores='alta (miradores blancos de madera en los extremos de la fachada a la calle Mayor)'),
       refs=['https://core.ac.uk/download/132572342.pdf (ficha Casa Cervantes)', 'https://www.guiarepsol.com/es/viajar/vamos-de-excursion/ruta-modernista-cartagena-murcia/']),
  dict(id='casa_pinon', name='Casa del Piñón', place='La Unión', at=(-2039.2, 9695.7), maxd=3,
       floors=3, floorH=4.0, wall=BRICK, trim=STONE, base=STONE, courses=True, cornice=True, balustrade=True,
       tower=dict(near='Calle Mayor', w=6.0, up=3.6, dome=ZINC, domeH=1.6, needle=5.5),
       balconies=dict(floors=[2], col=IRON), stoneBalc=dict(floors=[1]),
       conf=dict(pos='media (planta en L de world.json, 46 × 44 m, a 10 m del centroide de la vía 216256722 de OSM, de 51 × 44 m)', h='media (baja, dos alturas y terraza)',
                 color='media (planta baja de piedra labrada, pisos altos de ladrillo visto)',
                 torre='alta (torreón con cúpula de cinc y gran aguja sobre la terraza)'),
       refs=['https://es.wikipedia.org/wiki/Casa_del_Piñón', 'https://core.ac.uk/download/132572342.pdf (ficha Casa del Piñón)']),
  dict(id='mercado_union', name='Mercado Público de La Unión', place='La Unión', at=(-1807, 9806), maxd=8,
       floors=2, floorH=4.6, wall='#d9c3a0', trim=STONE, cornice=True, pinnacles=True, lantern=dict(r=6.0, h=3.6, dome=ZINC),
       conf=dict(pos='alta (edificio con nombre en world.json, OSM vía 216256725)', h='media (nave de una altura con fachadas de mampostería)',
                 color='baja (las fuentes no lo dicen; tono neutro de piedra)', cupula='alta (cúpula octogonal sobre muros acristalados en el crucero)'),
       refs=['https://es.wikipedia.org/wiki/Mercado_público_de_La_Unión', 'https://core.ac.uk/download/132572342.pdf (ficha Antiguo Mercado)']),
  dict(id='palacio_benifayo', name='Palacio del Barón de Benifayó (Museo Municipal)', place='San Pedro del Pinatar', at=None,
       near_osm=(37.837821, -0.792941), maxd=10, floors=2, floorH=4.2, wall='#a65a3e', trim='#c9805f', courses=True, cornice=True,
       crenel=True, endTowers=dict(street='Avenida El Pilar', up=3.0, w=5.0),
       conf=dict(pos='baja (nodo de OSM 13173349871 sin dirección, sobre una planta de world.json; la dirección publicada, avenida del Pilar 7, queda a unos 60 m: pendiente de comprobar con Catastro)', h='media (dos alturas)',
                 color='media (ladrillo visto neomudéjar)', torres='alta (dos torres almenadas en los extremos)'),
       refs=['https://www.guiarepsol.com/es/fichas/museo/museo-municipal-palacio-del-baron-de-benifayo-14513',
             'https://www.regmurcia.com/docs/nayades/N010/N10-007.pdf']),
  dict(id='encarnacion', name='Hotel Balneario La Encarnación', place='Los Alcázares', at=(548, -3752), maxd=8,
       floors=2, floorH=4.0, wall='#f0ece2', trim='#dcd6c8', cornice=True, courses=True,
       conf=dict(pos='alta (nodo de OSM 1509962841, calle Condesa 6, sobre la planta de world.json)', h='media (planta baja y primera)',
                 color='baja (no documentado; encalado neutro)', patio='documentado pero no modelado (patio interior)'),
       refs=['https://itrem.carm.es/en/interesting_place/balneario-de-la-encarnacion-6878/', 'https://balneariolaencarnacion.com/']),
]

# ------------------------------------------------------------------ datos
W = json.load(open(os.path.join(ROOT, 'data/world.json')))
names = W['names']
def decode(F):
    out, i = [], 0
    for c in F['n']:
        x = z = 0; pts = []
        for _ in range(c): x += F['p'][i]; z += F['p'][i + 1]; i += 2; pts.append((x / 10, z / 10))
        out.append(pts)
    return out
bpolys = decode(W['buildings'])
rpolys = decode(W['roads'])
rkinds = [W['roadKinds'][k] for k in W['roads']['kind']]
rnames = [names[k] for k in W['roads']['name']]

def centroid(p): return (sum(a for a, b in p) / len(p), sum(b for a, b in p) / len(p))
cents = [centroid(p) for p in bpolys]

def seg_d(px, pz, ax, az, bx, bz):
    dx, dz = bx - ax, bz - az; L2 = dx * dx + dz * dz or 1e-9
    t = max(0, min(1, ((px - ax) * dx + (pz - az) * dz) / L2))
    return math.hypot(px - ax - dx * t, pz - az - dz * t)

def roads_near(x, z, r):
    out = []
    for i, p in enumerate(rpolys):
        if rkinds[i] in ('path', 'track', 'steps', 'bridleway'): continue
        for q in range(len(p) - 1):
            if seg_d(x, z, *p[q], *p[q + 1]) < r: out.append(i); break
    return out

result = []
for s in SPECS:
    at = s['at'] or xz(*s['near_osm'])
    j = min(range(len(cents)), key=lambda k: math.hypot(cents[k][0] - at[0], cents[k][1] - at[1]))
    d = math.hypot(cents[j][0] - at[0], cents[j][1] - at[1])
    if d > s.get('maxd', 6): raise SystemExit(f"{s['id']}: ningún edificio a menos de {s.get('maxd', 6)} m (el más próximo a {d:.1f} m)")
    p = bpolys[j][:]
    if p[0] == p[-1]: p = p[:-1]
    area = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
    if area < 0: p = p[::-1]                 # antihorario en (x, z)
    n = len(p); cx, cz = centroid(p)
    local = roads_near(cx, cz, 120)
    edges = []
    for q in range(n):
        (ax, az), (bx, bz) = p[q], p[(q + 1) % n]
        L = math.hypot(bx - ax, bz - az)
        if L < 0.05: edges.append(dict(L=L, street=None)); continue
        nx, nz = (bz - az) / L, -(bx - ax) / L        # normal exterior (misma convención que world.js)
        mx, mz = (ax + bx) / 2 + nx * 6, (az + bz) / 2 + nz * 6
        best, bd = None, 9.0
        for i in local:
            rp = rpolys[i]
            for k in range(len(rp) - 1):
                dd = seg_d(mx, mz, *rp[k], *rp[k + 1])
                if dd < bd: bd, best = dd, i
        edges.append(dict(L=round(L, 2), street=(rnames[best] or rkinds[best]) if best is not None else None))
    def convex(q):
        (ax, az), (bx, bz), (ccx, ccz) = p[q - 1], p[q], p[(q + 1) % n]
        return (bx - ax) * (ccz - bz) - (bz - az) * (ccx - bx) > 0
    rec = dict(id=s['id'], name=s['name'], place=s['place'], c=[round(cx, 1), round(cz, 1)], p=[[round(a, 2), round(b, 2)] for a, b in p],
               H=round(s['floors'] * s['floorH'], 1), floors=s['floors'], floorH=s['floorH'], wall=s['wall'], trim=s['trim'],
               facades=[q for q, e in enumerate(edges) if e['street'] and e['L'] > 2], streets=[e['street'] for e in edges],
               conf=s['conf'], refs=s['refs'], matchD=round(d, 1), brick=s['wall'] in (BRICK, '#a65a3e'))
    for k in ('quoins', 'courses', 'cornice', 'balustrade', 'pinnacles', 'crenel', 'lintels', 'ceramic', 'base', 'balconies', 'stoneBalc', 'lantern'):
        if k in s: rec[k] = s[k]
    if 'tower' in s:
        t = dict(s['tower'])
        if 'v' in t: rec['tower'] = t; result.append(rec); print(s['id'], 'torreón fijado en el vértice', t['v']); continue
        cand = [q for q in range(n) if convex(q) and edges[q - 1]['street'] and edges[q]['street']]
        named = [q for q in cand if t['near'] in (edges[q - 1]['street'], edges[q]['street'])]
        pick = (named or cand or [max(range(n), key=lambda q: edges[q - 1]['L'] + edges[q]['L'])])
        # entre las candidatas, la esquina con lados más largos (la principal)
        q = max(pick, key=lambda q: edges[q - 1]['L'] + edges[q]['L'])
        t['v'] = q; rec['tower'] = t
    for key in ('miradores', 'endTowers'):
        if key in s:
            m = dict(s[key]); cand = [q for q in rec['facades'] if edges[q]['street'] == m['street']]
            if not cand: cand = sorted(rec['facades'], key=lambda q: -edges[q]['L'])[:1]
            m['edge'] = max(cand, key=lambda q: edges[q]['L']) if cand else max(range(n), key=lambda q: edges[q]['L'])
            rec[key] = m
    result.append(rec)
    print(f"{s['id']:18s} edificio {j} a {d:4.1f} m · {n} vértices · fachadas {[(q, edges[q]['street']) for q in rec['facades']]}"
          + (f" · torreón en el vértice {rec['tower']['v']}" if 'tower' in rec else ''))

json.dump(dict(about='Lugares emblemáticos documentados (tools/landmarks.py). Fuentes en cada ficha; planta de OpenStreetMap (ODbL).',
               landmarks=result), open(os.path.join(ROOT, 'data/landmarks.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('data/landmarks.json:', len(result), 'fichas')
