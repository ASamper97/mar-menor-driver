"""Revisión individual de los núcleos de población (cierre de la fase 3): reúne para cada núcleo de data/places.json lo
que tiene cartografiado (data/localfeatures.json), lo que el juego le pone de propio (iglesias y edificios documentados de
data/landmarks.json, piezas de data/localkit.json, molinos, carteles de entrada de data/territory.json) y le asigna un
estado de revisión. Escribe data/nucleos.json y docs/nucleos.md (la tabla que se copia en TERRITORIAL_PLAN.md).

  python3 tools/nucleos.py

Estados (cierre de la fase 3, 11/12):
  intervención específica  tiene al menos un elemento propio modelado a partir de fotos o fuentes citadas (confianza
                           media o alta). Un templo genérico de OSM NO cuenta como identidad propia.
  aproximación             solo tiene elementos de confianza baja (templo de OSM con alzado sencillo, fuente genérica)
  identidad paisajística   sin elementos construidos propios; su carácter es el paisaje ya representado (frente litoral,
                           playa y paseo; o casas bajas entre cultivos, vía del tren, sierra minera). Se justifica por núcleo
                           y se aporta captura (docs/img/f3g_paisaje_nucleos.jpg)
  bloqueo                  sin elementos cartografiados ni referencia visual libre y localizada: se mantiene la
                           representación rural genérica y se anota lo que falta
"""
import json, math, os, collections
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
P = json.load(open(f'{ROOT}/data/places.json')); F = json.load(open(f'{ROOT}/data/localfeatures.json'))
L = json.load(open(f'{ROOT}/data/landmarks.json')); K = json.load(open(f'{ROOT}/data/localkit.json'))['items']
T = json.load(open(f'{ROOT}/data/territory.json')); W = json.load(open(f'{ROOT}/data/world.json'))
cores = [p for p in P if p['cls'] == 'núcleo de población']
PZ = json.load(open(f'{ROOT}/data/plazas.json'))
R = lambda p: 1800 if p['nb'] > 8000 else 1200 if p['nb'] > 2500 else 900 if p['nb'] > 800 else 600
def owner(x, z):
    best = None
    for p in cores:
        d = math.hypot(p['x'] - x, p['z'] - z)
        if d < R(p) and (best is None or d < best[0]): best = (d, p)
    return best[1]['name'] if best else None
def owner_p(x, z):
    best = None
    for p in cores:
        d = math.hypot(p['x'] - x, p['z'] - z)
        if d < R(p) and (best is None or d < best[0]): best = (d, p)
    return best[1] if best else None
# lo que ya había antes de esta tanda (fichas de nivel C del 10/12 por la mañana), por núcleo
EARLIER = {'Cartagena': ['Gran Hotel', 'Palacio de Aguirre', 'Casa Cervantes', 'Palacio Consistorial (cúpulas)', 'Teatro Romano', 'murallas'],
           'La Unión': ['Casa del Piñón', 'Mercado Público'], 'San Pedro del Pinatar': ['Palacio del Barón de Benifayó', 'molinos salineros'],
           'Los Alcázares': ['Balneario La Encarnación'], 'La Manga del Mar Menor': ['Puente del Estacio'], 'Cabo de Palos': ['faro', 'puerto y pantalanes', 'roca del cabo']}
railpts = []
for r in W['rails']:
    x = z = 0
    for k in range(0, len(r['p']), 2): x += r['p'][k]; z += r['p'][k + 1]; railpts.append((x / 10, z / 10))
out = []
for p in sorted(cores, key=lambda p: -p['nb']):
    n = p['name']
    # por nombre y cerca (hay dos «El Mojón»: San Pedro del Pinatar y Cartagena)
    fs = [f for f in F if f.get('nucleo') == n and math.hypot(f['x'] - p['x'], f['z'] - p['z']) < 2 * R(p)]
    rasgos = collections.Counter(f['c'] for f in fs)
    doc, low = list(EARLIER.get(n, [])), []
    for c in L['churches']:
        if c['place'] == n or (owner(*c['c']) == n and c['place'] not in [q['name'] for q in cores]):
            (low if c.get('generic') else doc).append(c['name'] + (' (alzado sencillo)' if c.get('generic') else ''))
    for lm in L['landmarks']:
        if lm['place'] == n and lm['name'] not in doc and not any(lm['name'].startswith(e.split(' (')[0]) for e in doc): doc.append(lm['name'])
    kit = collections.Counter(i['t'] for i in K if i.get('nucleo') == n and i['t'] != 'c3')
    if kit.get('fuente'): low.append(f"{kit['fuente']} fuente{'s' if kit['fuente'] > 1 else ''} de OSM")
    if kit.get('banderas'): doc.append('banderas del ayuntamiento')
    if kit.get('avion'): doc.append('C-101 (silueta)')
    if kit.get('torre'): doc.append('Torre Llagostera')
    if kit.get('banco'): doc.append('bancos de la Plaza Bohemia')
    if kit.get('vagoneta'): low.append('vagoneta de la escultura de OSM (forma genérica)')
    # cierre de la fase 3 (data/plazas.json, tools/plazas.py)
    if n == 'Cartagena': doc += ['Calle Mayor (pavimento)', 'Plaza de San Francisco (ficus, bancos de azulejo, Máiquez)', 'Paseo de Alfonso XII (losas, Washingtonia, Colón, Carlos III)']
    if n == 'La Manga del Mar Menor': doc += ['Zoco (encalado, arcos, torre)', 'boyas del canal del Estacio y bocana de Tomás Maestre']
    for pv in PZ['pav']:
        # el paseo es del núcleo que lleva su nombre (Playa Honda y Playa Paraíso son contiguos); si hay dos homónimos, del más cercano
        if pv['k'] == 'promenade' and pv.get('name') == n and min((q for q in cores if q['name'] == n), key=lambda q: math.hypot(q['x'] - pv['r'][0][0], q['z'] - pv['r'][0][1])) is p: doc.append('paseo marítimo (pavimento y farolas)')
    for pl in PZ.get('platforms', []):
        if owner_p(*pl['p'][0]) is p: doc.append('andén de la estación de Balsicas-Mar Menor')
    mills = [w for w in W['windmills'] if owner(w[0], w[1]) == n]
    if mills: doc.append(f"{len(mills)} molino{'s' if len(mills) > 1 else ''}")
    entradas = sum(1 for e in T['entries'] if e[3] == n)
    ya = [k for k in ('puerto', 'pantalan', 'playa', 'paseo', 'parque', 'plaza') if rasgos.get(k)]
    if any(abs(x - p['x']) < 700 and abs(z - p['z']) < 700 for x, z in railpts): ya.append('vía del tren'); rasgos['vía del tren'] = 1
    st = 'intervención específica' if doc else 'aproximación' if low else 'identidad paisajística' if ya or entradas else 'bloqueo'
    # por qué basta el paisaje, o qué falta
    costa = any(k in ya for k in ('playa', 'paseo', 'puerto', 'pantalan')) or rasgos.get('balneario')
    why = ''
    if st == 'identidad paisajística':
        why = ('frente litoral: ' + ', '.join(k for k in ('playa', 'paseo', 'pantalan', 'balneario', 'puerto') if rasgos.get(k)) + ' ya representados; casas bajas y bloques de veraneo genéricos' if costa
               else 'núcleo del campo: casas bajas entre cultivos' + (', junto a la vía del tren' if 'vía del tren' in ya else '') + (', con ' + ', '.join(k for k in ('parque', 'plaza', 'museo', 'monumento') if rasgos.get(k)) + ' de OSM' if any(rasgos.get(k) for k in ('parque', 'plaza', 'museo', 'monumento')) else ''))
    elif st == 'bloqueo':
        why = 'falta: elementos cartografiados (OSM no tiene templo, plaza ni equipamiento con nombre) y una referencia visual libre y localizada'
    elif st == 'aproximación':
        why = 'solo elementos genéricos de OSM; falta una referencia visual libre del templo o del elemento singular'
    out.append(dict(name=n, mun=p['mun'], nb=p['nb'], x=p['x'], z=p['z'], rasgos=dict(rasgos), doc=doc, low=low, entradas=entradas, ya=ya, estado=st, porque=why))
json.dump(out, open(f'{ROOT}/data/nucleos.json', 'w'), ensure_ascii=False, indent=0)
rows = ['| Núcleo | Municipio | Edificios | Estado | Elementos propios (documentados) | Aproximados (confianza baja) | Rasgos de OSM ya representados | Justificación o lo que falta |', '|---|---|---|---|---|---|---|---|']
for o in out:
    rs = ', '.join(f'{k} {v}' for k, v in sorted(o['rasgos'].items())) or '—'
    rows.append(f"| {o['name']} | {o['mun']} | {o['nb']} | {o['estado']} | {', '.join(o['doc']) or '—'} | {', '.join(o['low']) or '—'} | {rs}{'; entrada' + ('s' if o['entradas'] > 1 else '') + ' señalizada' + ('s' if o['entradas'] > 1 else '') if o['entradas'] else ''} | {o['porque'] or '—'} |")
open(f'{ROOT}/docs/nucleos.md', 'w').write('\n'.join(rows) + '\n')
print(collections.Counter(o['estado'] for o in out))
print([o['name'] for o in out if o['estado'] in ('bloqueo', 'identidad paisajística')])
