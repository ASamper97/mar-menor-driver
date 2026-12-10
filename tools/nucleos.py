"""Revisión individual de los núcleos de población (cierre de la fase 3): reúne para cada núcleo de data/places.json lo
que tiene cartografiado (data/localfeatures.json), lo que el juego le pone de propio (iglesias y edificios documentados de
data/landmarks.json, piezas de data/localkit.json, molinos, carteles de entrada de data/territory.json) y le asigna un
estado de revisión. Escribe data/nucleos.json y docs/nucleos.md (la tabla que se copia en TERRITORIAL_PLAN.md).

  python3 tools/nucleos.py

Estados:
  documentado   tiene al menos un elemento propio modelado a partir de fotos o fuentes citadas (confianza media o alta)
  aproximado    solo tiene elementos de confianza baja (templo de OSM con alzado sencillo, fuente genérica) y rasgos ya
                presentes (molino, puerto, playa, paseo)
  paisaje       sin elementos construidos propios; su rasgo es el paisaje ya representado (costa, puerto, campo, sierra)
  bloqueado     sin referencias ni elementos cartografiados que permitan una intervención sin inventar
"""
import json, math, os, collections
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
P = json.load(open(f'{ROOT}/data/places.json')); F = json.load(open(f'{ROOT}/data/localfeatures.json'))
L = json.load(open(f'{ROOT}/data/landmarks.json')); K = json.load(open(f'{ROOT}/data/localkit.json'))['items']
T = json.load(open(f'{ROOT}/data/territory.json')); W = json.load(open(f'{ROOT}/data/world.json'))
cores = [p for p in P if p['cls'] == 'núcleo de población']
R = lambda p: 1800 if p['nb'] > 8000 else 1200 if p['nb'] > 2500 else 900 if p['nb'] > 800 else 600
def owner(x, z):
    best = None
    for p in cores:
        d = math.hypot(p['x'] - x, p['z'] - z)
        if d < R(p) and (best is None or d < best[0]): best = (d, p)
    return best[1]['name'] if best else None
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
    fs = [f for f in F if f.get('nucleo') == n]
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
    mills = [w for w in W['windmills'] if owner(w[0], w[1]) == n]
    if mills: doc.append(f"{len(mills)} molino{'s' if len(mills) > 1 else ''}")
    entradas = sum(1 for e in T['entries'] if e[3] == n)
    ya = [k for k in ('puerto', 'pantalan', 'playa', 'paseo', 'parque', 'plaza') if rasgos.get(k)]
    if any(abs(x - p['x']) < 700 and abs(z - p['z']) < 700 for x, z in railpts): ya.append('vía del tren'); rasgos['vía del tren'] = 1
    st = 'documentado' if doc else 'aproximado' if low else 'paisaje' if ya or entradas else 'bloqueado'
    out.append(dict(name=n, mun=p['mun'], nb=p['nb'], rasgos=dict(rasgos), doc=doc, low=low, entradas=entradas, ya=ya, estado=st))
json.dump(out, open(f'{ROOT}/data/nucleos.json', 'w'), ensure_ascii=False, indent=0)
rows = ['| Núcleo | Municipio | Edificios | Estado | Elementos propios (documentados) | Aproximados (confianza baja) | Rasgos de OSM ya representados |', '|---|---|---|---|---|---|---|']
for o in out:
    rs = ', '.join(f'{k} {v}' for k, v in sorted(o['rasgos'].items())) or '—'
    rows.append(f"| {o['name']} | {o['mun']} | {o['nb']} | {o['estado']} | {', '.join(o['doc']) or '—'} | {', '.join(o['low']) or '—'} | {rs}{'; entrada' + ('s' if o['entradas'] > 1 else '') + ' señalizada' + ('s' if o['entradas'] > 1 else '') if o['entradas'] else ''} |")
open(f'{ROOT}/docs/nucleos.md', 'w').write('\n'.join(rows) + '\n')
print(collections.Counter(o['estado'] for o in out))
print([o['name'] for o in out if o['estado'] in ('bloqueado', 'paisaje')])
