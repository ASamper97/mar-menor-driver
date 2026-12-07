"""Objetos detectados por Mapillary en sus fotos a pie de calle (imágenes y datos CC BY-SA 4.0).

Entrada: el paquete que genera tools/fetch-mapillary.html (teselas vectoriales z14 de las capas
mly_map_feature_point y mly_map_feature_traffic_sign). Necesita `pip install mapbox-vector-tile`.
"""
import math, struct

SPEEDS = [20, 30, 40, 50, 60, 70, 80, 90, 100, 120]
# caras del atlas de señales (src/streetprops.js usa el mismo orden)
FACES = ['stop', 'yield', 'noentry', 'crossing', 'roundabout', 'noparking', 'noovertaking', 'warning', 'warnround',
         'info', 'direction', 'ahead', 'keepright', 'prohibition'] + [f'speed{v}' for v in SPEEDS] + ['parking', 'oneway'] + \
        ['w_bump', 'w_merge_r', 'w_junc_r', 'w_junc_l', 'w_cross', 'w_curve_r', 'w_curve_l', 'w_bike', 'w_children', 'w_animals', 'w_twoway', 'w_works', 'w_ped', 'w_signals', 'w_dcurve_r', 'w_dcurve_l', 'w_narrow', 'noleft', 'noright', 'bikes', 'priority', 'giveway_onc', 'turnright', 'turnleft', 'straight_right', 'straight_left', 'end_noovertake', 'weight', 'nohgv', 'nopeds', 'nomotor', 'noturn', 'motorway', 'end_motorway', 'deadend', 'disabled']


def read_pak(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'PAK1', 'no es un paquete PAK1'
    n = struct.unpack('<I', b[4:8])[0]; o = 8
    for _ in range(n):
        ln = struct.unpack('<H', b[o:o + 2])[0]; o += 2
        name = b[o:o + ln].decode(); o += ln
        sz = struct.unpack('<I', b[o:o + 4])[0]; o += 4
        yield name, b[o:o + sz]; o += sz


def load(path, proj):
    import mapbox_vector_tile as mvt
    seen, out = set(), []
    for name, data in read_pak(path):
        _, z, x, y = name[:-4].split('/'); z, x, y = int(z), int(x), int(y)
        for L in mvt.decode(data).values():
            ext = L.get('extent', 4096)
            for f in L['features']:
                if f['geometry']['type'] != 'Point': continue
                fid = f['properties'].get('id')
                if fid in seen: continue
                seen.add(fid)
                px, py = f['geometry']['coordinates']
                fx = (x + px / ext) / 2 ** z; fy = (y + 1 - py / ext) / 2 ** z
                lon = fx * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * fy))))
                gx, gz = proj(lat, lon)
                out.append((gx, gz, f['properties'].get('value') or ''))
    return out


def sign_face(v):
    """Índice de la cara de la señal, o None si no se dibuja (traseras, sin clasificar, paneles complementarios)."""
    if v.startswith('regulatory--maximum-speed-limit-'):
        try: n = int(v.split('--')[1].rsplit('-', 1)[1])
        except ValueError: return None
        return FACES.index('speed%d' % min(SPEEDS, key=lambda s: abs(s - n)))
    rules = [('warning--road-bump', 'w_bump'), ('warning--traffic-merges-right', 'w_merge_r'),
             ('warning--junction-with-a-side-road-perpendicular-right', 'w_junc_r'), ('warning--junction-with-a-side-road-perpendicular-left', 'w_junc_l'),
             ('warning--crossroads', 'w_cross'), ('warning--curve-right', 'w_curve_r'), ('warning--curve-left', 'w_curve_l'),
             ('warning--bicycles-crossing', 'w_bike'), ('warning--children', 'w_children'), ('warning--wild-animals', 'w_animals'),
             ('warning--domestic-animals', 'w_animals'), ('warning--two-way-traffic', 'w_twoway'), ('warning--roadworks', 'w_works'),
             ('warning--pedestrians-crossing', 'w_ped'), ('warning--traffic-signals', 'w_signals'),
             ('warning--double-curve-first-right', 'w_dcurve_r'), ('warning--double-curve-first-left', 'w_dcurve_l'), ('warning--road-narrows', 'w_narrow'),
             ('regulatory--no-left-turn', 'noleft'), ('regulatory--no-right-turn', 'noright'), ('regulatory--no-u-turn', 'noturn'),
             ('regulatory--bicycles-only', 'bikes'), ('regulatory--priority-over-oncoming', 'priority'),
             ('regulatory--give-way-to-oncoming', 'giveway_onc'), ('regulatory--turn-right', 'turnright'), ('regulatory--turn-left', 'turnleft'),
             ('regulatory--go-straight-or-turn-right', 'straight_right'), ('regulatory--go-straight-or-turn-left', 'straight_left'),
             ('regulatory--end-of-no-overtaking', 'end_noovertake'), ('regulatory--weight-limit', 'weight'), ('regulatory--no-heavy-goods', 'nohgv'),
             ('regulatory--no-pedestrians', 'nopeds'), ('regulatory--no-motor-vehicles', 'nomotor'),
             ('information--motorway--', 'motorway'), ('information--end-of-motorway', 'end_motorway'), ('information--dead-end', 'deadend'),
             ('information--disabled-persons', 'disabled'),
             ('regulatory--stop--', 'stop'), ('regulatory--yield--', 'yield'), ('regulatory--no-entry--', 'noentry'),
             ('information--pedestrians-crossing--', 'crossing'), ('regulatory--roundabout--', 'roundabout'),
             ('regulatory--no-parking', 'noparking'), ('regulatory--no-stopping', 'noparking'),
             ('regulatory--no-overtaking', 'noovertaking'), ('warning--roundabout--', 'warnround'), ('warning--', 'warning'),
             ('information--general-directions', 'direction'), ('information--parking', 'parking'),
             ('regulatory--one-way-straight', 'oneway'), ('information--', 'info'), ('object--traffic-sign--direction-front', 'direction'),
             ('regulatory--keep-right', 'keepright'), ('regulatory--go-straight', 'ahead'), ('regulatory--turn-', 'ahead'),
             ('regulatory--keep-left', 'ahead'), ('regulatory--pass-on-either-side', 'ahead'), ('regulatory--', 'prohibition')]
    for p, f in rules:
        if v.startswith(p): return FACES.index(f)
    return None


PROPS = ['pole', 'bin', 'bench', 'hydrant']


def prop_kind(v):
    m = {'object--support--utility-pole': 'pole', 'object--trash-can': 'bin', 'object--bench': 'bench', 'object--fire-hydrant': 'hydrant'}
    return PROPS.index(m[v]) if v in m else None
