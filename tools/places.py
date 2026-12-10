"""Clasificación de los 449 nombres de lugar del mapa (herramienta permanente, fase 3).

Uso:  python3 tools/places.py            → escribe data/places.json y muestra el resumen
      python3 tools/places.py --check    → solo comprueba (sale con código 1 si hay incoherencias)

Entradas:
  data/world.json               nombres de lugar de OpenStreetMap (x, z, nombre, tipo place=*) y edificios
  data/landmarks.json           lugares emblemáticos modelados (para asignar cada uno a un único núcleo)
  data/place_municipality.json  municipio de cada nombre según los límites municipales de OSM (admin_level=8);
                                null cuando el punto cae fuera de todos los polígonos (La Manga, encañizadas)

Reglas (en este orden; cada lugar recibe una sola clase):
  1. espacio o accidente geográfico: nombre de sierra, cabezo, punta, playa, isla, salinas… con < 100 edificios
  2. zona industrial, portuaria o militar: por el nombre (Escombreras, polígono, arsenal…)
  3. núcleo de población: place=city/town/village/hamlet de OSM, salvo que sea un duplicado (regla 7)
  4. urbanización: por el nombre (urbanización, residencial, golf, resort…)
  5. barrio de un núcleo: suburb/neighbourhood/quarter/locality a menos de R del centro de una ciudad o villa del
     mismo municipio (R = 4 km para Cartagena, 2 km para las demás). Antes se miraba solo la «zona» del sistema de
     familias, y varios barrios de Cartagena (Barriada San Cristóbal, Torre Mínguez…) y de San Pedro (Los Cuarteros,
     Villa Nanitos) salían como núcleos por tener más de 300 edificios en su radio
  6. núcleo de población: ≥ 300 edificios en 500 m y ningún núcleo mayor a menos de 2 km
  7. duplicados: el mismo nombre repetido a menos de 3 km se queda en el de más edificios; los demás se marcan
     «duplicado de …» (OSM pone varios puntos «La Manga del Mar Menor» a lo largo de la franja)
  8. el resto: núcleo menor (≥ 150 edificios), núcleo menor o barrio aislado (suburb/neighbourhood con ≥ 60) o
     paraje o caserío
Municipio: el de los límites de OSM; si falta, el del núcleo más cercano marcado «(sin comprobar)». La Manga
se marca «Cartagena / San Javier (sin comprobar)»: la franja pertenece a los dos y el límite no está verificado.
Emblemáticos: cada uno se asigna solo al núcleo de población más cercano (antes, a todos los que lo tenían en su
radio: el Molino de Quintín aparecía en Lo Pagán, Los Cuarteros y Villa Nanitos, y La Encarnación en La Manga).
"""
import json, math, re, sys, collections, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
W = json.load(open(f'{ROOT}/data/world.json'))
LM = json.load(open(f'{ROOT}/data/landmarks.json'))
MUN = json.load(open(f'{ROOT}/data/place_municipality.json'))

NAT = re.compile(r'^(Cabezo|Cabecico|Monte|Sierra|Punta|Cabo |Playa|Cala |Isla|Islote|Loma|Rambla|Barranco|Peña|Cerro|Salinas|Charca|Calblanque|Calnegre|Marina del|Collado|Llano de|Valle de|Saladar)', re.I)
IND = re.compile(r'(Polígono|Industrial|Escombreras|Dársena|Refinería|Vertedero|Depuradora|Base |Aeropuerto|Arsenal)', re.I)
URB = re.compile(r'(Urbanizaci|Residencial|Resort|Golf|Club|Hacienda|Villas|Mar de Cristal|Los Altos|Lomas|Veneziola|Oasis|Princess|Puerto Bello|Bahía|Bello Horizonte|Camposol|Torre Golf|Altaona)', re.I)
CORES = {'city', 'town', 'village', 'hamlet'}

# centroides de los edificios en una rejilla de 250 m
def dec(arr, counts):
    out, i = [], 0
    for n in counts:
        x = z = 0; sx = sz = 0
        for _ in range(n): x += arr[i]; z += arr[i + 1]; i += 2; sx += x / 10; sz += z / 10
        out.append((sx / n, sz / n))
    return out
B = W['buildings']; bc = dec(B['p'], B['n'])
G = collections.defaultdict(list)
for i, (x, z) in enumerate(bc): G[(int(x // 250), int(z // 250))].append(i)
def count(x, z, r):
    n = 0
    for gx in range(int((x - r) // 250), int((x + r) // 250) + 1):
        for gz in range(int((z - r) // 250), int((z + r) // 250) + 1):
            for i in G.get((gx, gz), ()):
                if (bc[i][0] - x) ** 2 + (bc[i][1] - z) ** 2 < r * r: n += 1
    return n

P = []
for x, z, name, typ in W['places']:
    r = {'city': 2500, 'town': 1500, 'suburb': 800}.get(typ, 500)
    mun = MUN.get(f'{name}|{x}|{z}')
    P.append(dict(name=name, osm=typ, x=x, z=z, r=r, nb=count(x, z, r), nb500=count(x, z, 500), mun=mun))
dist = lambda a, b: math.hypot(a['x'] - b['x'], a['z'] - b['z'])
towns = [p for p in P if p['osm'] in ('city', 'town', 'village')]

# 7. duplicados
for p in P:
    twins = [q for q in P if q is not p and q['name'] == p['name'] and dist(p, q) < 3000]
    best = max([p] + twins, key=lambda q: (q['nb'], -q['x']))
    if best is not p: p['dup'] = f"duplicado de {best['name']} ({best['x']}, {best['z']})"

for p in P:
    n, typ = p['name'], p['osm']
    if p.get('dup'): c = 'duplicado'
    elif NAT.search(n) and p['nb'] < 100: c = 'espacio o accidente geográfico'
    elif IND.search(n): c = 'zona industrial, portuaria o militar'
    elif typ in CORES: c = 'núcleo de población'
    elif URB.search(n): c = 'urbanización'
    else:
        host = None
        for t in towns:
            R = 4000 if t['osm'] == 'city' else 2000
            if t is not p and dist(p, t) < R and (p['mun'] is None or t['mun'] is None or p['mun'] == t['mun']) and (host is None or dist(p, t) < dist(p, host)): host = t
        if host and typ in ('suburb', 'neighbourhood', 'quarter', 'locality'): c = 'barrio de un núcleo'; p['de'] = host['name']
        elif p['nb500'] >= 300 and not any(dist(p, t) < 2000 for t in towns): c = 'núcleo de población'
        elif typ in ('suburb', 'neighbourhood'): c = 'núcleo menor o barrio aislado' if p['nb'] >= 60 else 'paraje o caserío'
        else: c = 'núcleo menor' if p['nb'] >= 150 else 'paraje o caserío'
    p['cls'] = c

inManga = lambda x, z: -9800 < z < 6400 and x > 8600 + max(0, (z + 2000) * 0.08) and x < 12700
cores = [p for p in P if p['cls'] == 'núcleo de población']
for p in P:
    if p['mun'] is None:
        if p['name'].startswith('La Manga') or inManga(p['x'], p['z']): p['mun'] = 'Cartagena / San Javier (sin comprobar)'
        else:
            near = min((q for q in cores if q['mun']), key=lambda q: dist(p, q))
            p['mun'] = near['mun'] + ' (sin comprobar)'

# emblemáticos → el núcleo más cercano (uno solo)
pts = [(l['name'], l['c'][0], l['c'][1], None) for l in LM['landmarks']] + [(c['name'], c['c'][0], c['c'][1], c['place']) for c in LM.get('churches', [])]
pts += [(n, x, z, None) for x, z, n in W['windmills'] if n] + [('Puente del Estacio', 10685, -4621, None), ('Faro de Cabo de Palos', 14508.7, 7774.6, None)]
for p in P: p['lm'] = []
inManga = lambda x, z: -9800 < z < 6400 and x > 8600 + max(0, (z + 2000) * 0.08) and x < 12700
manga = max((p for p in cores if p['name'] == 'La Manga del Mar Menor'), key=lambda p: p['nb'])
for name, x, z, place in pts:
    # los de la franja (Estacio, molino salinero de La Manga) van a La Manga, no al punto de OSM más cercano
    named = [c for c in P if place and c['name'] == place and c['cls'] in ('núcleo de población', 'barrio de un núcleo')]  # la ficha dice su localidad
    q = named[0] if named else manga if inManga(x, z) else min(cores, key=lambda c: math.hypot(c['x'] - x, c['z'] - z))
    q['lm'].append(name)

# comprobaciones
errs = []
for p in P:
    if p['cls'] == 'núcleo de población' and p.get('de'): errs.append(f"{p['name']}: núcleo y barrio a la vez")
names = collections.Counter((p['name'], p['mun']) for p in P if p['cls'] == 'núcleo de población')
errs += [f'núcleo repetido: {n}' for n, k in names.items() if k > 1]
if '--check' in sys.argv:
    print('\n'.join(errs) or 'sin incoherencias'); sys.exit(1 if errs else 0)
out = [{k: p[k] for k in ('name', 'osm', 'x', 'z', 'nb', 'mun', 'cls', 'lm') } | ({'de': p['de']} if p.get('de') else {}) | ({'dup': p['dup']} if p.get('dup') else {}) for p in P]
json.dump(out, open(f'{ROOT}/data/places.json', 'w'), ensure_ascii=False, indent=0)
print(collections.Counter(p['cls'] for p in P).most_common())
print('incoherencias:', errs or 'ninguna')
