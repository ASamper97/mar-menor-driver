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
       conf=dict(pos='media-alta: la manzana la confirman tres fuentes independientes (agenda municipal de San Pedro del Pinatar: «Avda. de Orihuela s/n»; Guía Repsol, ficha del museo: «calle Escultor Sánchez Lozán, 28»; ruta de itrem.carm.es que sale del museo hacia la calle Víctor Pradera), y el edificio de world.json bajo el nodo de OSM 13173349871 está entre esas calles. La planta exacta y la fachada de las torres no se han podido contrastar con Catastro', h='media (dos alturas)',
                 color='media (ladrillo visto neomudéjar)', torres='alta (dos torres almenadas en los extremos)'),
       refs=['https://www.guiarepsol.com/es/fichas/museo/museo-municipal-palacio-del-baron-de-benifayo-14513',
             'https://www.sanpedrodelpinatar.es/wp-content/uploads/2023/03/Agenda-Semanal-del-13-al-19-de-marzo-de-2023.pdf',
             'https://itrem.carm.es/en/route_san_pedro_paraiso_salado//',
             'https://www.regmurcia.com/docs/nayades/N010/N10-007.pdf']),
  dict(id='encarnacion', name='Hotel Balneario La Encarnación', place='Los Alcázares', at=(548, -3752), maxd=8,
       floors=2, floorH=4.0, wall='#f0ece2', trim='#dcd6c8', cornice=True, courses=True,
       conf=dict(pos='alta (nodo de OSM 1509962841, calle Condesa 6, sobre la planta de world.json)', h='media (planta baja y primera)',
                 color='baja (no documentado; encalado neutro)', patio='documentado pero no modelado (patio interior)'),
       refs=['https://itrem.carm.es/en/interesting_place/balneario-de-la-encarnacion-6878/', 'https://balneariolaencarnacion.com/']),
  # ---- cierre de la fase 3 (10/12 tarde)
  dict(id='museo_naval', name='Sala Isaac Peral - Museo Naval', place='Cartagena', at=(-11753, 11797), maxd=4,
       floors=2, floorH=5.0, wall='#ccb48d', trim='#e3d5b8', courses=True, cornice=True,
       conf=dict(pos='alta (edificio con nombre en world.json, OSM)', h='media (10 m de OSM, dos plantas altas de cuartel)',
                 color='media: sillería arenisca y cubierta gris del conjunto del antiguo CIM (foto «CIM Cartagena.jpg», CC BY 2.0); esta sala concreta no tiene foto propia'),
       refs=['https://commons.wikimedia.org/wiki/File:CIM_Cartagena.jpg']),
  dict(id='villa_llagostera', name='Torre Llagostera (villa)', place='El Bohío', at=(-13430.9, 6171.6), maxd=20,
       floors=2, floorH=4.2, wall='#b65a3f', trim='#efe2c4', base='#efe2c4', courses=True, cornice=True,
       conf=dict(pos='alta (OSM, historic: «Torre Llagostera»)', h='media (planta baja y primera; galería en la planta baja)',
                 color='media: planta baja crema y piso alto rojizo con recercados claros, tejado de teja a cuatro aguas (fotos «Torre Llagostera o Huertos de las Bolas.jpg», «Torre llagostera.jpg», CC BY-SA 4.0); la torre-mirador va en data/localkit.json'),
       refs=['https://commons.wikimedia.org/wiki/File:Torre_Llagostera_o_Huertos_de_las_Bolas.jpg']),
  dict(id='casa_pueblo_llano', name='Casa del Pueblo', place='Llano del Beal', at=(1755, 8814), maxd=4,
       floors=1, floorH=4.8, wall='#f1ede4', trim='#a5553a', cornice=True,
       conf=dict(pos='alta (edificio con nombre en world.json, OSM)', h='media (una planta alta; OSM da 11,6 m, que no casa con la foto)',
                 color='media: encalada con recercados de arco color teja y tejado de teja (foto «Casa del Pueblo de El Llano del Beal (20220107 100102).jpg», CC BY-SA 4.0)'),
       refs=['https://commons.wikimedia.org/wiki/File:Casa_del_Pueblo_de_El_Llano_del_Beal_(20220107_100102).jpg']),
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
    if s.get('poly') == 'osm':
        # planta del templo de OSM (data/localfeatures.json) cuando el edificio de world.json es solo una parte
        LF = json.load(open(os.path.join(ROOT, 'data/localfeatures.json')))
        t = min((f for f in LF if f['c'] == 'templo' and f.get('p')), key=lambda f: math.hypot(f['x'] - s['osm'][0], f['z'] - s['osm'][1]))
        p = [tuple(q) for q in t['p']]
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


# ------------------------------------------------------------------ iglesias (nivel B de cada pueblo)
# Observadas en fotos públicas de Wikimedia Commons (solo observación; ninguna se usa como textura). Las alturas no están
# publicadas: se estiman por las fotos (número de cuerpos de la torre, proporción con la fachada) y se marcan como tales.
COMMONS = 'https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search='
CHURCHES = [
  dict(id='iglesia_roldan', name='Iglesia de San José', place='Roldán', osm=(-13532, -10256), H=9, wall='#e2b74c', trim='#f1ede2', door='#8c2a22',
       rose=True, tower=dict(pos='center', w=3.6, h=19, cap='pyramid', clock=True, levels=3), conf='fachada amarilla con pilastras blancas, óculo y puerta roja, torre centrada sobre la fachada con reloj y cuerpo de campanas (fotos); alturas estimadas',
       refs=[COMMONS + 'Roldán+Torre-Pacheco+iglesia']),
  dict(id='iglesia_san_javier', name='Iglesia de San Francisco Javier', place='San Javier', osm=(1762, -11188), H=12, wall='#efe9dc', trim='#d9c9a8', door='#5d3b24',
       rose=False, tower=dict(pos='corner', side=1, w=4.6, h=27, cap='dome', clock=False, levels=4), dome=dict(r=4.2, col='#b4523a', at=0.3),
       conf='iglesia blanca con un campanario en un lado de la fachada y cúpulas de teja roja con linterna (fotos «Església de sant Francesc Xavier de San Javier»); la torre se terminó en el último cuarto del siglo XVIII (es.wikipedia); lado de la torre y alturas estimados',
       refs=[COMMONS + 'San+Javier+Murcia+iglesia', 'https://es.wikipedia.org/wiki/San_Javier_(Murcia)']),
  dict(id='iglesia_san_pedro', name='Iglesia de San Pedro Apóstol', place='San Pedro del Pinatar', osm=(5585, -14383), H=11, wall='#efe4cc', trim='#d6c39c', door='#5d3b24',
       rose=False, tower=dict(pos='corner', side=-1, w=4.2, h=22, cap='pyramid', clock=True, levels=3),
       conf='fachada crema con torre de campanas en una esquina, con reloj, y plaza con palmeras delante (fotos «Iglesia de San Pedro Apóstol en San Pedro del Pinatar»); lado de la torre y alturas estimados',
       refs=[COMMONS + 'Iglesia+San+Pedro+Apóstol+San+Pedro+del+Pinatar']),
  dict(id='iglesia_rosario_tp', name='Iglesia de Nuestra Señora del Rosario', place='Torre-Pacheco', osm=(-8680, -4198), H=6, wall='#d8d1c3', trim='#cbc3b4', roof='tent', roofH=12, roofCol='#8a8378',
       rose=False, tower=dict(pos='free', at=(-8661, -4185), w=3.2, h=30, cap='spire', col='#cfc8bb', slender=True, levels=1),
       conf='iglesia moderna con cubierta en forma de tienda y torre exenta de hormigón, alta y esbelta (fotos «Iglesia de Nuestra Señora del Rosario, Torre-Pacheco»); la torre se sitúa en el nodo «Torre de la Iglesia» de OSM; alturas estimadas',
       refs=[COMMONS + 'Iglesia+Rosario+Torre+Pacheco+Murcia']),
  dict(id='iglesia_loreto', name='Parroquia Castrense de Nuestra Señora de Loreto', place='Santiago de la Ribera', osm=(5023, -11941), H=9, wall='#f3f0e9', trim='#e2ddd2', door='#7a3424',
       rose=False, espadana=True, conf='fachada blanca a dos aguas con espadaña y puerta rojiza (foto «Parroquia Castrense de Nuestra Señora de Loreto»); alturas estimadas',
       refs=[COMMONS + 'Santiago+de+la+Ribera+iglesia']),
  dict(id='iglesia_pozo_estrecho', name='Parroquia de San Fulgencio', place='Pozo Estrecho', osm=(-12119, -754), H=10, wall='#e8c4a6', trim='#e9d9c2', plinth='#4b4f55', door='#5d3b24',
       rose=False, dome=dict(r=4.0, col='#b56a4a', at=0.35), conf='muros rosados con aleros de teja y zócalo de piedra oscura (vista del ábside en Google Street View, solo observación); cúpula de media naranja (es.wikipedia: Pozo Estrecho); torre no modelada por falta de referencia; color de la cúpula estimado',
       refs=['https://es.wikipedia.org/wiki/Pozo_Estrecho']),
  # ---- cierre de la fase 3 (10/12 tarde): iglesias de los núcleos grandes que no tenían nada propio. Posición: el
  # templo de OSM (data/localfeatures.json); forma y color observados en las fotos de Commons citadas; alturas estimadas.
  dict(id='iglesia_el_algar', name='Parroquia de Nuestra Señora de los Llanos', place='El Algar', osm=(-1059.7, 6280.5), maxd=15, H=8, wall='#a8a397', trim='#ddd4c2', door='#7a5a3a',
       rose=False, tower=dict(pos='corner', side=-1, w=4.4, h=24, cap='pyramid', clock=True, levels=3, col='#d5ad6c'),
       conf='nave baja de mampostería gris y torre alta en la esquina de los pies: cuerpo bajo claro con esquinas de sillar y óculo, cuerpo alto ocre con reloj y campanas, chapitel corto (foto «Iglesia de El Algar (Cartagena, España).jpg», CC BY-SA 4.0); el cuerpo bajo claro de la torre se simplifica al ocre; alturas y lado estimados',
       refs=['https://commons.wikimedia.org/wiki/File:Iglesia_de_El_Algar_(Cartagena,_España).jpg']),
  dict(id='iglesia_los_urrutias', name='Iglesia de Nuestra Señora del Carmen', place='Los Urrutias', osm=(2234.7, 2680.4), maxd=15, poly='osm', H=7, wall='#a39d92', trim='#efebe3', door='#e9e6df',
       rose=False, tower=dict(pos='corner', side=1, w=3.6, h=15, cap='pyramid', levels=2, col='#d9b66d'),
       conf='fachada a dos aguas de piedra gris con arco de medio punto enmarcado en blanco y puerta blanca; torre detrás a un lado con pilastras ocres y tejado de teja a cuatro aguas con veleta; plaza de solería roja con fuente delante (foto «Iglesia de Los Urrutias.jpg», CC BY-SA 4.0); la torre se coloca en la esquina de los pies; alturas estimadas',
       refs=['https://commons.wikimedia.org/wiki/File:Iglesia_de_Los_Urrutias.jpg']),
  dict(id='iglesia_los_belones', name='Parroquia de San Isidro Labrador', place='Los Belones', osm=(6954.7, 9080.1), maxd=15, poly='osm', H=8, wall='#f1eee6', trim='#e3dccd', door='#6b4a2e',
       rose=False, tower=dict(pos='corner', side=1, w=4.0, h=20, cap='pyramid', clock=True, levels=3),
       conf='iglesia blanca con torre blanca de reloj y cuerpo de campanas en arco que se ve al final de la calle principal, portada de arco (fotos «Los Belones.jpg» e «Iglesia de Los Belones.jpg», CC BY-SA 2.0); lado y alturas estimados',
       refs=['https://commons.wikimedia.org/wiki/File:Iglesia_de_Los_Belones.jpg', 'https://commons.wikimedia.org/wiki/File:Los_Belones.jpg']),
  dict(id='iglesia_los_nietos', name='Iglesia de Los Nietos', place='Los Nietos', osm=(6202.7, 6267.6), maxd=15, H=7, wall='#f2eee4', trim='#dcd4c4', door='#8d969b',
       rose=False, conf='templo moderno sencillo: fachada blanca a dos aguas, sin torre, con un gran panel en arco sobre la puerta y una cruz alta al lado (foto «Iglesia de Los Nietos.jpg», CC BY-SA 4.0); el panel decorativo no se modela; alturas estimadas',
       refs=['https://commons.wikimedia.org/wiki/File:Iglesia_de_Los_Nietos.jpg']),
  dict(id='iglesia_dolores', name='Iglesia de Dolores de Pacheco', place='Dolores', osm=(-1285.9, -8085.6), maxd=15, H=7, wall='#e8d9bb', trim='#f1e9d8', door='#6b4a2e',
       rose=False, tower=dict(pos='corner', side=1, w=3.2, h=14, cap='pyramid', levels=2, col='#e3cfa4'),
       conf='nave crema con tejado de teja y torre pequeña en una esquina, con cuerpo de campanas en arco y chapitel (foto «Streets of Dolores de Pacheco, Torre-Pacheco, Murcia 06.jpg», CC BY 4.0); lado y alturas estimados',
       refs=['https://commons.wikimedia.org/w/index.php?title=Special:MediaSearch&type=image&search=Streets+of+Dolores+de+Pacheco']),
  dict(id='iglesia_alumbres', name='Iglesia de San Roque', place='Alumbres', osm=(-5357.6, 11124.9), maxd=15, H=9, wall='#eee5d0', trim='#a4553a', door='#7a3424',
       rose=False, tower=dict(pos='corner', side=1, w=3.8, h=17, cap='pyramid', clock=True, levels=2, col='#a65d40'),
       conf='fachada crema con el hastial y los recercados de ladrillo rojo, tres ventanas de arco y puerta de arco rojiza sobre escalinata; torre de ladrillo a la derecha con reloj y campanas (foto «Iglesia de San Roque (20240912 183812).jpg», CC0); el remate real de la torre es plano con cruz y aquí lleva chapitel corto: simplificación; alturas estimadas',
       refs=['https://commons.wikimedia.org/wiki/File:Iglesia_de_San_Roque_(20240912_183812).jpg']),
  dict(id='iglesia_la_aparecida', name='Iglesia de Nuestra Señora de los Dolores', place='La Aparecida', osm=(-8851.9, 4385.9), maxd=15, H=8, wall='#d9b264', trim='#f2ecdf', door='#6b4a2e',
       rose=False, tower=dict(pos='corner', side=1, w=3.6, h=20, cap='pyramid', levels=3, col='#d9b264'),
       conf='fachada ocre con impostas y esquinas blancas y torre alta ocre con cornisas blancas, cuerpo de campanas en arco y chapitel (foto «La Aparecida.jpg», CC BY-SA 3.0); lado y alturas estimados',
       refs=['https://commons.wikimedia.org/wiki/File:La_Aparecida.jpg']),
  dict(id='iglesia_la_palma', name='Parroquia de Santa Florentina', place='La Palma', osm=(-9458.9, 1789.2), maxd=15, H=10, wall='#eadbbd', trim='#f5efe2', door='#6b4a2e',
       rose=True, tower=dict(pos='corner', side=-1, w=4.0, h=28, cap='pyramid', clock=True, levels=4, col='#d89b86'),
       conf='fachada crema con frontón y óculo y torre muy alta y esbelta de color salmón con bandas blancas, reloj y cuerpo de campanas (foto «Iglesia de La Palma (Cartagena, España).jpg», CC BY-SA 4.0); lado y alturas estimados',
       refs=['https://commons.wikimedia.org/wiki/File:Iglesia_de_La_Palma_(Cartagena,_España).jpg']),
]


# ---- templos de OSM sin referencia fotográfica (cierre de la fase 3): se dibuja solo lo que dice OSM (planta y uso de
# templo católico o sin dato) con un alzado sencillo y neutro: nave encalada, tejado de teja a dos aguas y portada, SIN
# torre ni espadaña (no se inventan). Confianza baja en el alzado. Fuera: Cartagena (su casco tiene fachadas propias),
# Cabo de Palos (Santa María del Mar está bloqueada por falta de referencias) y los templos evangélicos o de otros cultos
# (salas sin rasgos de iglesia).
def _auto_churches():
    LF = json.load(open(os.path.join(ROOT, 'data/localfeatures.json')))
    have = [c['osm'] for c in CHURCHES]
    out = []
    for f in LF:
        if f['c'] != 'templo' or not f.get('nucleo') or f['nucleo'] in ('Cartagena', 'Cabo de Palos'): continue
        if f['k'] == 'n':
            # templo como punto: la planta es la del edificio del mapa que lo contiene
            def inside(x, z, p):
                c = False; j = len(p) - 1
                for i in range(len(p)):
                    if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]: c = not c
                    j = i
                return c
            hit = [k for k in range(len(cents)) if abs(cents[k][0] - f['x']) < 40 and abs(cents[k][1] - f['z']) < 40 and inside(f['x'], f['z'], bpolys[k])]
            if not hit: continue
            f = dict(f, p=[list(q) for q in bpolys[hit[0]]], x=cents[hit[0]][0], z=cents[hit[0]][1], k='a', _node=True)
        elif f['k'] != 'a': continue
        if f.get('denomination') not in (None, 'catholic', 'roman_catholic'): continue
        p = f['p']; a = abs(sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))) / 2
        if a < 120 or a > 1700: continue   # los polígonos mayores incluyen patios o recintos
        if any(math.hypot(f['x'] - h[0], f['z'] - h[1]) < 40 for h in have): continue
        nm = f['n'] or 'Templo'
        out.append(dict(id='templo_' + str(len(out)), name=nm, place=f['nucleo'], osm=(f['x'], f['z']), maxd=40, poly=None if f.get('_node') else 'osm', H=min(9, 5 + a ** 0.5 * 0.12),
                        wall='#efe9dc', trim='#ddd3c0', door='#6b4a2e', rose=False, generic=True,
                        conf='baja en el alzado: solo la planta y el uso de templo de OSM; nave encalada, teja y portada sencillas, sin torre (no documentada)',
                        refs=['OSM (amenity=place_of_worship)']))
    return out
CHURCHES += _auto_churches()

def obb(pts):
    import itertools
    best = None
    for i in range(len(pts)):
        (ax, az), (bx, bz) = pts[i], pts[(i + 1) % len(pts)]
        L = math.hypot(bx - ax, bz - az)
        if L < 0.5: continue
        ux, uz = (bx - ax) / L, (bz - az) / L
        us = [x * ux + z * uz for x, z in pts]; vs = [-x * uz + z * ux for x, z in pts]
        a = (max(us) - min(us)) * (max(vs) - min(vs))
        if best is None or a < best[0]: best = (a, ux, uz, min(us), max(us), min(vs), max(vs))
    _, ux, uz, u0, u1, v0, v1 = best
    if u1 - u0 < v1 - v0: ux, uz, u0, u1, v0, v1 = -uz, ux, v0, v1, -u1, -u0
    cu, cv = (u0 + u1) / 2, (v0 + v1) / 2
    return dict(cx=cu * ux - cv * uz, cz=cu * uz + cv * ux, ux=ux, uz=uz, L=u1 - u0, W=v1 - v0)

churches = []
for s in CHURCHES:
    j = min(range(len(cents)), key=lambda k: math.hypot(cents[k][0] - s['osm'][0], cents[k][1] - s['osm'][1]))
    d = math.hypot(cents[j][0] - s['osm'][0], cents[j][1] - s['osm'][1])
    if d > s.get('maxd', 6): raise SystemExit(f"{s['id']}: edificio a {d:.1f} m")
    p = bpolys[j][:]
    if s.get('poly') == 'osm':
        # planta del templo de OSM (data/localfeatures.json) cuando el edificio de world.json es solo una parte
        LF = json.load(open(os.path.join(ROOT, 'data/localfeatures.json')))
        t = min((f for f in LF if f['c'] == 'templo' and f.get('p')), key=lambda f: math.hypot(f['x'] - s['osm'][0], f['z'] - s['osm'][1]))
        p = [tuple(q) for q in t['p']]
    if p[0] == p[-1]: p = p[:-1]
    area = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
    if area < 0: p = p[::-1]
    O = obb(p); cx, cz = centroid(p)
    # fachada de los pies: el extremo del eje largo más cercano a una calle (o plaza)
    def gap(sg):
        x, z = O['cx'] + O['ux'] * sg * (O['L'] / 2 + 6), O['cz'] + O['uz'] * sg * (O['L'] / 2 + 6)
        return min((seg_d(x, z, *rp[k], *rp[k + 1]) for i, rp in enumerate(rpolys) if rkinds[i] not in ('path', 'track') for k in range(len(rp) - 1)
                    if abs(rp[k][0] - x) < 80 and abs(rp[k][1] - z) < 80), default=99)
    if gap(1) < gap(-1): O['ux'], O['uz'] = -O['ux'], -O['uz']
    fx, fz = O['cx'] - O['ux'] * O['L'] / 2, O['cz'] - O['uz'] * O['L'] / 2
    fe = min(range(len(p)), key=lambda q: math.hypot((p[q][0] + p[(q + 1) % len(p)][0]) / 2 - fx, (p[q][1] + p[(q + 1) % len(p)][1]) / 2 - fz))
    rec = {k: v for k, v in s.items() if k not in ('osm', 'maxd', 'poly')}
    rec.update(c=[round(cx, 1), round(cz, 1)], p=[[round(a, 2), round(b, 2)] for a, b in p], obb={k: round(v, 3) for k, v in O.items()}, facade=fe, matchD=round(d, 1))
    churches.append(rec)
    print(f"{s['id']:22s} edificio {j} a {d:.1f} m · {O['L']:.0f}×{O['W']:.0f} m · fachada {fe}")

json.dump(dict(about='Lugares emblemáticos documentados (tools/landmarks.py). Fuentes en cada ficha; planta de OpenStreetMap (ODbL).',
               landmarks=result, churches=churches), open(os.path.join(ROOT, 'data/landmarks.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('data/landmarks.json:', len(result), 'fichas')
