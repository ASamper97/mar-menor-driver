"""Árboles y matorral de la comarca: ficus, naranjo, morera, datilera, washingtonia, pino carrasco y matas de solar.

    python arboles.py [ramitas] [cortezas] [mallas] [lejos]      (sin argumentos, todo)

ramitas   modela ramas pequeñas con hojas escaneadas de Poly Haven (o acículas y foliolos modelados) y las retrata
          desde arriba: arbol_col.webp (color y alfa) y arbol_nor.jpg (relieve), el atlas de follaje.
cortezas  arbol_corteza_col/nor.jpg: seis cortezas en columna que se repiten.
mallas    esqueleto por colonización del espacio, tubos y tarjetas de follaje: arbol.glb, una malla por especie.
lejos     retrato de cada árbol desde ocho lados: arbol_lejos_col.webp y arbol_lejos_nor.jpg.

Todo lo de Poly Haven es CC0 y se baja a $PH (por omisión, una carpeta temporal).
"""
import bpy, os, sys, json, subprocess, tempfile, math
import numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import nueva, SAL
PH = os.environ.get('PH', os.path.join(tempfile.gettempdir(), 'ph_arboles')); TMP = os.path.join(PH, 'tmp'); os.makedirs(TMP, exist_ok=True)
TAU = math.tau

def ph(ident, mapa, res='1k'):
    f = os.path.join(PH, f'{ident}__{mapa.lower()}_{res}.jpg')
    if not os.path.exists(f):
        j = os.path.join(PH, ident + '_files.json')
        if not os.path.exists(j): subprocess.run(['curl', '-sf', '-o', j, 'https://api.polyhaven.com/files/' + ident], check=True)
        d = json.load(open(j)); k = next(x for x in d if x.lower() == mapa.lower())
        subprocess.run(['curl', '-sf', '-o', f, d[k][res]['jpg']['url']], check=True)
    return f

# ---------------------------------------------------------------- taller de mallas en numpy
class Malla:
    """Acumula piezas (vértices, caras de 3 o 4, uv y color por vértice, material) y las vuelca en un objeto."""
    def __init__(s): s.v, s.f, s.uv, s.c, s.m, s.n = [], [], [], [], [], 0
    def pon(s, v, f, uv=None, c=(1, 1, 1), m=0):
        v = np.asarray(v, float); k = len(v); s.v.append(v); s.uv.append(np.zeros((k, 2)) if uv is None else np.asarray(uv, float))
        s.c.append(np.broadcast_to(np.asarray(c, float), (k, 3))); s.f += [tuple(i + s.n for i in q) for q in f]; s.m += [m] * len(f); s.n += k
    def tubo(s, P, R, lados=4, c=(1, 1, 1), m=0):
        P = np.asarray(P, float); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; V = []
        for p, t, r in zip(P, T, np.broadcast_to(R, len(P))):
            a = np.cross(t, (0, 0, 1) if abs(t[2]) < 0.9 else (1, 0, 0)); a /= np.linalg.norm(a); b = np.cross(t, a)
            V += [p + r * (math.cos(TAU * k / lados) * a + math.sin(TAU * k / lados) * b) for k in range(lados)]
        s.pon(V, [(i * lados + k, i * lados + (k + 1) % lados, (i + 1) * lados + (k + 1) % lados, (i + 1) * lados + k) for i in range(len(P) - 1) for k in range(lados)], None, c, m)
    def objeto(s, mats):
        me = bpy.data.meshes.new('m'); me.from_pydata(np.concatenate(s.v).tolist(), [], s.f)
        li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li)
        me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.concatenate(s.uv)[li].astype(np.float32).ravel())
        a = me.color_attributes.new('tono', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[np.concatenate(s.c), np.ones(s.n)].astype(np.float32).ravel())
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.m); me.polygons.foreach_set('use_smooth', [True] * len(s.f))
        o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o

def mat_foto(img=None, modo='col', ao=0.12, fuerza=0.75):
    """Material de retrato (solo emisión): 'col' color por tono y oclusión; 'nor' normal hacia la cámara, que mira a -Z."""
    m = bpy.data.materials.new('foto'); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear()
    out = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); K.new(e.outputs[0], out.inputs[0])
    if modo == 'nor':
        g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeVectorTransform'); s.vector_type = 'NORMAL'; s.convert_from = 'WORLD'; s.convert_to = 'CAMERA'; K.new(g.outputs['Normal'], s.inputs[0])
        a = N.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'; K.new(s.outputs[0], a.inputs[0]); a.inputs[1].default_value = (0.5, 0.5, -0.5); a.inputs[2].default_value = (0.5,) * 3; K.new(a.outputs[0], e.inputs[0]); return m
    t = N.new('ShaderNodeVertexColor'); t.layer_name = 'tono'; mu = N.new('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; K.new(t.outputs[0], mu.inputs[0]); mu.inputs[1].default_value = (1, 1, 1)
    if img is not None: i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(img, check_existing=True); K.new(i.outputs[0], mu.inputs[1])
    o = N.new('ShaderNodeAmbientOcclusion'); o.samples = 8; o.inputs['Distance'].default_value = ao
    x = N.new('ShaderNodeMath'); x.operation = 'MULTIPLY_ADD'; K.new(o.outputs['AO'], x.inputs[0]); x.inputs[1].default_value = fuerza; x.inputs[2].default_value = 1 - fuerza
    f = N.new('ShaderNodeVectorMath'); f.operation = 'SCALE'; K.new(mu.outputs[0], f.inputs[0]); K.new(x.outputs[0], f.inputs['Scale']); K.new(f.outputs[0], e.inputs[0]); return m

def camara(centro, mira, ancho, alto, px, py):
    """Cámara ortográfica en `centro` mirando a lo largo de `mira` (arriba: +Y si mira abajo, +Z si mira de lado)."""
    from mathutils import Vector
    s = bpy.context.scene; c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'
    c.data.ortho_scale = max(ancho, alto) if px >= py and ancho >= alto else max(ancho * max(1, py / px), alto); c.data.sensor_fit = 'AUTO'; c.data.clip_end = 200
    c.rotation_euler = Vector(mira).to_track_quat('-Z', 'Y').to_euler(); c.location = centro; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = px, py, 100
    s.render.film_transparent = True; s.render.pixel_aspect_x = s.render.pixel_aspect_y = 1; s.render.filter_size = 1.1; s.cycles.use_denoising = False; return c

def foto(nombre, crudo=False, muestras=24):
    s = bpy.context.scene; s.view_settings.view_transform = 'Raw' if crudo else 'Standard'; s.cycles.samples = muestras; s.cycles.max_bounces = 0; s.cycles.transparent_max_bounces = 64
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = os.path.join(TMP, nombre + '.png'); bpy.ops.render.render(write_still=True)
    return np.asarray(Image.open(s.render.filepath).convert('RGBA')).astype(np.float32)

# ---------------------------------------------------------------- hojas escaneadas
def hojas(ident, difuso, alfa, res, elige=None, minimo=0.004, borde=0.8):
    """Recorta cada hoja escaneada y la convierte en una tira de 3×n vértices que sigue su contorno (nervio en el centro)."""
    A = cv2.imread(ph(ident, alfa, res), 0); H, W = A.shape; n, lab, st, _ = cv2.connectedComponentsWithStats((A > 140).astype(np.uint8)); out = []
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a < minimo * W * H or h < w * 1.1: continue
        if elige is not None and not elige((x + w / 2) / W, (y + h / 2) / H): continue
        M = lab[y:y + h, x:x + w] == i; filas = np.linspace(h - 1 - borde * 1.5, borde * 1.5, 10); V, UV = [], []
        for q in filas:
            xs = np.nonzero(M[int(q)])[0]; l, r = (xs.min(), xs.max()) if len(xs) else (w / 2, w / 2); l, r = min(l + borde, (l + r) / 2), max(r - borde, (l + r) / 2); c = (l + r) / 2
            for p in (l, c, r): V.append(((p - w / 2) / h, (h - 1 - q) / h, 0)); UV.append(((x + p + 0.5) / W, 1 - (y + q + 0.5) / H))
        out.append((np.array(V), np.array(UV)))
    print(ident, len(out), 'hojas'); return out
F_HOJA = [(r * 3 + k, r * 3 + k + 1, r * 3 + k + 4, r * 3 + k + 3) for r in range(9) for k in range(2)]

def orto(d, up):
    d = d / np.linalg.norm(d); x = np.cross(d, up); x /= np.linalg.norm(x) + 1e-9; return np.stack([x, d, np.cross(x, d)])   # filas: ancho, largo, haz

def pon_hoja(M, h, p, d, up, L, rng, tono, m=1, pliegue=0.25, cae=0.25, lim=None):
    q = p + d / np.linalg.norm(d) * L
    if lim and (max(abs(q[0]), abs(p[0])) > lim * 0.485 or not 0 < q[1] < lim * 0.985): return   # nada toca el borde de la celda
    V, UV = h; V = V.copy() * L; t = V[:, 1] / L; V[:, 2] = np.abs(V[:, 0]) * pliegue - cae * L * t * t; V[:, 0] *= rng.uniform(0.85, 1.1)
    M.pon(p + V @ orto(d, up), F_HOJA, UV, tono, m)

def rama(rng, p, d, L, n, curva, sube=0.0):
    P = [np.array(p, float)]; d = np.array(d, float)
    for _ in range(n): d = d / np.linalg.norm(d); d = d + rng.normal(0, curva, 3) * (1, 1, 0.6) + (0, 0, sube); P.append(P[-1] + d / np.linalg.norm(d) * L / n)
    return np.array(P)

def gira(d, a): c, s = math.cos(a), math.sin(a); return np.array([d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]])

def ramita(rng, pon, S, brazos, paso, subs=0, tallo=(0.17, 0.13, 0.09), abre=(0.6, 1.05), largo=0.52):
    """Rama plana que arranca abajo en el centro de un cuadro S×S: eje, brazos alternos y, si se piden, ramillas."""
    M = Malla(); eje = rama(rng, (0, 0.0, 0), (rng.normal(0, 0.1), 1, 0), S * 0.80, 14, 0.055); M.tubo(eje, np.linspace(0.0075, 0.002, 15) * S, 5, tallo)
    todas = [(eje, 0.3)]
    for i in range(brazos):
        t = 0.14 + 0.80 * (i + rng.uniform(-0.3, 0.3)) / brazos; k = t * 14; j = min(13, int(k)); p = eje[j] + (eje[j + 1] - eje[j]) * (k - j); d = eje[j + 1] - eje[j]; lado = 1 if i % 2 else -1
        l = S * largo * (0.42 + 0.58 * math.sin(math.pi * min(1, t * 0.85 + 0.2))) * rng.uniform(0.7, 1.1)
        r = rama(rng, p, gira(d / np.linalg.norm(d), lado * rng.uniform(*abre)) + (0, 0, rng.normal(0, 0.28)), l, 8, 0.10); M.tubo(r, np.linspace(0.004, 0.0012, 9) * S, 4, tallo); todas.append((r, 0.12))
        for q in range(subs):
            u = rng.integers(2, 7); d2 = r[u + 1] - r[u]; r2 = rama(rng, r[u], gira(d2 / np.linalg.norm(d2), (1 if q % 2 else -1) * rng.uniform(0.5, 1.0)) + (0, 0, rng.normal(0, 0.3)), l * rng.uniform(0.25, 0.5), 5, 0.1)
            M.tubo(r2, np.linspace(0.0025, 0.001, 6) * S, 3, tallo); todas.append((r2, 0.0))
    for r, desde in todas:
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(r, axis=0), axis=1))]; n = int(s[-1] / paso)
        for i in range(n + 1):
            t = i * paso; 
            if t < desde * s[-1]: continue
            j = min(len(r) - 2, np.searchsorted(s, t, 'right') - 1); d = r[j + 1] - r[j]; p = r[j] + d * (t - s[j]) / (s[j + 1] - s[j]); d /= np.linalg.norm(d); pon(M, p, d, 1 if i % 2 else -1, i >= n, t / s[-1])
    return M

def verde(rng, a, b, seco=0.0, sec=(1.5, 1.05, 0.5)):
    if rng.random() < seco: return np.array(sec) * rng.uniform(0.6, 1.0)
    return (np.array(a) + (np.array(b) - a) * rng.random()) * rng.uniform(0.8, 1.2)

CELDAS = dict(ficusA=(0, 0, 512, 512), ficusB=(512, 0, 512, 512), naranjoA=(1024, 0, 512, 512), naranjoB=(1536, 0, 512, 512), moreraA=(0, 512, 512, 512), moreraB=(512, 512, 512, 512), pinoA=(1024, 512, 512, 512), pinoB=(1536, 512, 512, 512),
    abanico=(0, 1024, 1024, 512), palmaA=(1024, 1024, 1024, 256), palmaB=(1024, 1280, 1024, 256), mataA=(0, 1536, 512, 512), mataB=(512, 1536, 512, 512), hierba=(1024, 1536, 512, 512), verde=(1536, 1536, 512, 512))
LADO = dict(ficusA=0.95, ficusB=0.95, naranjoA=0.85, naranjoB=0.85, moreraA=1.15, moreraB=1.15, pinoA=0.95, pinoB=0.95, abanico=2.3, palmaA=4.4, palmaB=4.4, mataA=0.9, mataB=0.9, hierba=0.7, verde=0.6)   # metros del lado horizontal

def modelos():
    """Devuelve {celda: (Malla, [texturas])}; la primera ranura es color liso (tallos, acículas)."""
    out = {}; isla = hojas('island_tree_01', 'leaves_diff', 'leaves_alpha', '2k'); fi = ph('island_tree_01', 'leaves_diff', '2k'); verdes = [isla[i] for i in range(len(isla))]
    mor = hojas('shrub_01', 'Diffuse', 'Alpha', '1k', lambda x, y: x > 0.4 and y < 0.86 or 0.2 < x); fm = ph('shrub_01', 'Diffuse')
    # ficus de hoja pequeña: denso, oscuro, brotes claros en la punta
    for k, cel in enumerate(('ficusA', 'ficusB')):
        rng = np.random.default_rng(11 + k)
        def pon(M, p, d, s, fin, t):
            for _ in range(2 if rng.random() < 0.45 else 1):
                h = verdes[rng.integers(len(verdes))]; dd = gira(d, 0 if fin else s * rng.uniform(0.5, 1.15)) + (0, 0, rng.uniform(-0.45, 0.55)); up = np.array([rng.normal(0, 0.35), rng.normal(0, 0.35), 1])
                pon_hoja(M, h, p, dd, up, rng.uniform(0.062, 0.092), rng, verde(rng, (0.42, 0.62, 0.42), (0.62, 0.86, 0.52), 0.01) * (1 + 0.35 * max(0, t - 0.75) * 4 * rng.random()), lim=0.95)
        out[cel] = (ramita(rng, pon, 0.95, 13, 0.024, 3), [fi])
    # naranjo: hoja mayor y lustrosa, con algún fruto
    for k, cel in enumerate(('naranjoA', 'naranjoB')):
        rng = np.random.default_rng(31 + k)
        def pon(M, p, d, s, fin, t):
            h = verdes[rng.integers(len(verdes))]; dd = gira(d, 0 if fin else s * rng.uniform(0.5, 1.2)) + (0, 0, rng.uniform(-0.5, 0.45)); up = np.array([rng.normal(0, 0.4), rng.normal(0, 0.4), 1])
            pon_hoja(M, h, p, dd, up, rng.uniform(0.085, 0.125), rng, verde(rng, (0.40, 0.66, 0.30), (0.66, 0.95, 0.42), 0.01), lim=0.85)
        M = ramita(rng, pon, 0.85, 12, 0.031, 2)
        for p in ([(-0.13, 0.42), (0.17, 0.60)] if k == 0 else [(0.10, 0.36)]):   # naranjas
            u, v = np.meshgrid(np.linspace(0, TAU, 17), np.linspace(0, math.pi, 9)); V = np.stack([np.sin(v) * np.cos(u), np.sin(v) * np.sin(u), np.cos(v)], -1).reshape(-1, 3) * 0.036 + (*p, 0.03)
            M.pon(V, [(r * 17 + c, r * 17 + c + 1, (r + 1) * 17 + c + 1, (r + 1) * 17 + c) for r in range(8) for c in range(16)], None, (0.80, 0.27, 0.025))
        out[cel] = (M, [fi])
    # morera: hoja ancha y dentada, clara, en ramas largas y poco ramificadas
    for k, cel in enumerate(('moreraA', 'moreraB')):
        rng = np.random.default_rng(51 + k)
        def pon(M, p, d, s, fin, t):
            for _ in range(2 if rng.random() < 0.35 else 1):
                h = mor[rng.integers(len(mor))]; dd = gira(d, 0 if fin else s * rng.uniform(0.6, 1.3)) + (0, 0, rng.uniform(-0.6, 0.25)); up = np.array([rng.normal(0, 0.35), rng.normal(0, 0.35), 1])
                pon_hoja(M, h, p + dd * 0.02, dd, up, rng.uniform(0.10, 0.165), rng, verde(rng, (0.42, 0.52, 0.42), (0.66, 0.74, 0.52), 0.015), 1, 0.2, 0.35, 1.15)
        out[cel] = (ramita(rng, pon, 1.15, 11, 0.045, 1, (0.20, 0.16, 0.11)), [fm])
    # pino carrasco: pinceles de acículas finas, verde claro, sobre ramillas grises
    for k, cel in enumerate(('pinoA', 'pinoB')):
        rng = np.random.default_rng(71 + k)
        def pon(M, p, d, s, fin, t):
            for _ in range(9 if t > 0.40 or fin else 1):
                a = rng.uniform(-0.85, 0.85) * (0.6 if fin else 1)
                if abs(p[0]) > 0.41 or p[1] > 0.86: continue
                dd = gira(d, a) + (0, 0, rng.normal(0.05, 0.45)); L = rng.uniform(0.045, 0.085); dd /= np.linalg.norm(dd); x = np.cross(dd, (0, 0, 1)); x /= np.linalg.norm(x) + 1e-9
                w = 0.0011; m = p + dd * L * 0.55 + (0, 0, L * 0.05); e = p + dd * L - (0, 0, L * 0.06); q = verde(rng, (0.070, 0.115, 0.048), (0.145, 0.195, 0.078), 0.03, (0.33, 0.2, 0.08)); M.pon([p - x * w, p + x * w, m - x * w, m + x * w, e], [(0, 1, 3, 2), (2, 3, 4)], None, [q * 0.75, q * 0.75, q, q, q * 1.15])
        out[cel] = (ramita(rng, pon, 0.95, 11, 0.0125, 2, (0.21, 0.17, 0.13), (0.55, 1.05)), [])
    # hoja de datilera, tumbada a lo largo de x: raquis y dos filas de foliolos rígidos, los de la base espinas
    for k, cel in enumerate(('palmaA', 'palmaB')):
        rng = np.random.default_rng(91 + k); M = Malla(); L = 4.3; n = 118; M.tubo([(x, 0, 0) for x in np.linspace(0, L, 14)], np.linspace(0.034, 0.004, 14), 6, [0.30, 0.31, 0.13]) 
        for i in range(n):
            t = 0.05 + 0.945 * i / n
            for s in (-1, 1):
                if rng.random() < 0.03: continue
                esp = t < 0.13; l = 0.09 if esp else 0.60 * min(1, 0.45 + (t - 0.13) * 5) * (1 - max(0, t - 0.55) * 1.35) * rng.uniform(0.88, 1.08); a = (1.12 - 0.62 * t) * rng.uniform(0.86, 1.14)
                d = np.array([math.cos(a), s * math.sin(a), rng.uniform(0.05, 0.5)]); d /= np.linalg.norm(d); w = np.cross(d, (0, 0, 1)); w /= np.linalg.norm(w); w = w * 0.92 + np.array([0, 0, rng.uniform(-0.6, 0.6)]); w /= np.linalg.norm(w); up = np.cross(w, d)
                p = np.array([t * L, 0, 0.0]); W = 0.006 if esp else 0.0165; q = verde(rng, (0.085, 0.135, 0.055), (0.17, 0.22, 0.10), 0.02, (0.42, 0.33, 0.15)); V, C = [], []
                for u, g in ((0, 0.5), (0.3, 1), (0.7, 0.75), (1, 0.05)):
                    c = p + d * l * u - np.array([0, 0, 1]) * 0.10 * l * u * u
                    for z, h in ((-1, 0.35), (0, 0), (1, 0.35)): V.append(c + w * z * W * g + up * h * W * g); C.append(q * (0.72 + 0.45 * u) * (0.8 if z == 0 else 1.0))
                M.pon(V, [(r * 3 + z, r * 3 + z + 1, r * 3 + z + 4, r * 3 + z + 3) for r in range(3) for z in range(2)], None, C)
        out[cel] = (M, [])
    # hoja de washingtonia: pecíolo con espinas y abanico plegado, partido hasta la mitad y con hilos en las puntas
    rng = np.random.default_rng(121); M = Malla(); hx = 1.18; M.tubo([(x, 0, 0) for x in np.linspace(0, hx + 0.05, 8)], np.linspace(0.026, 0.017, 8), 6, (0.23, 0.26, 0.09))
    for i in range(34):
        for s in (-1, 1): x = 0.05 + i * 0.03; M.pon([(x, s * 0.02, 0), (x + 0.012, s * 0.02, 0), (x + 0.004, s * 0.042, 0)], [(0, 1, 2)], None, (0.30, 0.17, 0.05))
    N = 46
    for i in range(N):
        f = (i + 0.5) / N * 2 - 1; a = f * 2.25; R = rng.uniform(0.93, 1.0) / math.hypot(math.cos(a) / 0.98, math.sin(a) / 0.56); da = 2.25 / N; q = verde(rng, (0.10, 0.155, 0.045), (0.19, 0.26, 0.085), 0.03, (0.40, 0.31, 0.13)); V, C = [], []; cae = rng.uniform(0.1, 0.45)
        for u, g in ((0.02, 1), (0.25, 1), (0.5, 0.95), (0.75, 0.5), (0.92, 0.2), (1, 0.03)):
            for z in (-1, 0, 1):
                b = a + z * da * g * (1 if u < 0.55 else 0.9) ; r = u * R; V.append((hx + math.cos(b) * r, math.sin(b) * r, (0.022 if z else -0.012) * g * min(1, u * 3) - max(0, u - 0.6) ** 2 * cae)); C.append(q * (0.75 + 0.4 * u) * (0.72 if z == 0 else 1.0))
        M.pon(V, [(r * 3 + z, r * 3 + z + 1, r * 3 + z + 4, r * 3 + z + 3) for r in range(5) for z in range(2)], None, C)
    out['abanico'] = (M, [])
    # matas de solar vistas de lado: barrilla y bolina secas, tallos en abanico muy ramificados con restos de hoja y semilla
    for k, cel in enumerate(('mataA', 'mataB')):
        rng = np.random.default_rng(141 + k); M = Malla(); S = 0.9
        def crece(p, d, l, r, nivel):
            r = max(r, 0.0011)
            t = rama(rng, p, d, l, 6, 0.13, 0.0); g = rng.uniform(0.8, 1.15); c = np.array((0.36, 0.255, 0.16) if k == 0 else (0.44, 0.35, 0.23)) * g; t[:, 1] = np.maximum(t[:, 1], 0.0); M.tubo(t, np.linspace(r, r * 0.45, 7), 3, c)
            if nivel < 4:
                for i in range([8, 7, 6, 4][nivel]):
                    j = rng.integers(1, 6); dd = t[j + 1] - t[j]; dd /= np.linalg.norm(dd); crece(t[j], gira(dd, rng.uniform(0.35, 0.95) * (1 if i % 2 else -1)) + (0, 0.12, rng.normal(0, 0.4)), l * rng.uniform(0.36, 0.62), r * 0.55, nivel + 1)
            if nivel >= 3:
                for _ in range(5):   # cálices y hojillas secas
                    j = rng.integers(1, 7); w = rng.uniform(0.0035, 0.008); a = rng.uniform(0, TAU); q = t[j]; ax = np.array([math.cos(a), math.sin(a), rng.normal(0, 0.4)]) * w; bx = np.array([-math.sin(a), math.cos(a), 0.2]) * w * 0.6
                    M.pon([q - ax, q + bx, q + ax, q - bx], [(0, 1, 2, 3)], None, np.array((0.50, 0.40, 0.25) if rng.random() < 0.6 else (0.33, 0.21, 0.13) if k == 0 or rng.random() < 0.8 else (0.25, 0.28, 0.12)) * rng.uniform(0.7, 1.25))
        for i in range(13): a = (i + rng.uniform(-0.3, 0.3)) / 12 * 2.7 - 1.35; crece((rng.normal(0, 0.03), 0, 0), (math.sin(a), max(0.25, math.cos(a)), rng.normal(0, 0.3)), S * rng.uniform(0.30, 0.46) * (1.0 if abs(a) < 0.8 else 0.8), 0.0046, 1)
        out[cel] = (M, [])
    # gramíneas agostadas con espigas
    rng = np.random.default_rng(161); M = Malla()
    for i in range(330):
        a = rng.normal(0, 0.42); L = rng.uniform(0.25, 0.60) * (1 - 0.25 * abs(a)); b = rng.uniform(0.3, 1.1) * np.sign(a + rng.normal(0, 0.2)); x0 = rng.normal(0, 0.07); z = rng.uniform(-0.05, 0.05); w = rng.uniform(0.0013, 0.0032); q = np.array((0.62, 0.50, 0.28) if rng.random() < 0.7 else (0.44, 0.33, 0.18)) * rng.uniform(0.7, 1.15); V, C = [], []
        for u in np.linspace(0, 1, 6): th = a + b * u * u; c = np.array([x0 + math.sin((a + th) / 2) * L * u, math.cos((a + th) / 2) * L * u, z]); V += [c - (w * (1.05 - u), 0, 0), c + (w * (1.05 - u), 0, 0)]; C += [q * (0.55 + 0.6 * u)] * 2
        M.pon(V, [(r * 2, r * 2 + 1, r * 2 + 3, r * 2 + 2) for r in range(5)], None, C)
        if rng.random() < 0.4:
            for _ in range(14): u = rng.uniform(-0.06, 0.012); e = c + (math.sin(th) * u + rng.normal(0, 0.004), math.cos(th) * u, 0.001); g = th + rng.normal(0, 0.5); M.pon([e, e + (math.cos(g) * 0.003, -math.sin(g) * 0.003, 0), e + (math.sin(g) * 0.014, math.cos(g) * 0.014, 0)], [(0, 1, 2)], None, q * rng.uniform(0.9, 1.25))
    out['hierba'] = (M, [])
    # hierba verde de bordillo: acedera y malva, hojas escaneadas en roseta
    rng = np.random.default_rng(181); M = Malla(); hv = hojas('weed_plant_02', 'Diffuse', 'Alpha', '1k', minimo=0.01, borde=5) + hojas('shrub_01', 'Diffuse', 'Alpha', '1k', lambda x, y: x > 0.4)
    nw = 2
    for i in range(190):
        a = rng.normal(0, 0.75); L = rng.uniform(0.08, 0.36) * (1 - 0.3 * min(1, abs(a))); p = np.array([rng.normal(0, 0.05), 0, rng.normal(0, 0.05)]); d = np.array([math.sin(a), max(0.12, math.cos(a)), rng.normal(0, 0.35)]); t = rama(rng, p, d, L, 5, 0.09); M.tubo(t, 0.0022, 3, (0.14, 0.17, 0.05))
        j = rng.integers(len(hv)); pon_hoja(M, hv[j], t[-1], t[-1] - t[-2] + (rng.normal(0, 0.02), 0, rng.normal(0, 0.02)), np.array([rng.normal(0, 0.8), 0.6, 1.0]), rng.uniform(0.035, 0.085), rng, verde(rng, (0.5, 0.62, 0.55), (0.8, 0.85, 0.7), 0.12, (1.2, 0.9, 0.6)), 1 if j < nw else 2)
    out['verde'] = (M, [ph('weed_plant_02', 'Diffuse'), fm]); return out

def sangra(rgb, a, vueltas=10):
    """Extiende el color bajo los huecos para que los mipmaps no saquen halos."""
    m = (a > 8).astype(np.float32); c = rgb * m[..., None]; niveles = [(c, m)]
    while min(niveles[-1][1].shape) > 2: c, m = niveles[-1]; niveles.append((cv2.resize(c, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA), cv2.resize(m, None, fx=0.5, fy=0.5, interpolation=cv2.INTER_AREA)))
    c, m = niveles[-1]; f = c / np.maximum(m, 1e-4)[..., None]
    for c, m in niveles[::-1][1:]: f = cv2.resize(f, m.shape[::-1], interpolation=cv2.INTER_LINEAR); k = np.clip(m, 0, 1)[..., None]; f = np.where(k > 1e-3, c / np.maximum(k, 1e-4), f)
    return np.where((a > 8)[..., None], rgb, f)

# etalonaje por celda: (saturación, ganancia). Las hojas escaneadas salen más ácidas de lo que se ven al sol de Murcia
TINTE = dict(ficus=(0.62, 1.0), naranjo=(0.72, 1.0), morera=(0.70, 1.0), verde=(0.68, 0.95), pino=(0.9, 1.05))
def etalona(cel, rgb):
    s, g = next((v for k, v in TINTE.items() if cel.startswith(k)), (1, 1)); l = rgb @ np.array([0.3, 0.6, 0.1]); return np.clip((l[..., None] + (rgb - l[..., None]) * np.where((rgb[..., :1] > rgb[..., 1:2] * 1.25), min(1, s + 0.2), s)) * g, 0, 255)

def ramitas(solo=None):
    COL, NOR = [np.load(os.path.join(TMP, f'{n}.npy')) if solo and os.path.exists(os.path.join(TMP, f'{n}.npy')) else np.zeros((2048, 2048, 4), np.float32) for n in ('col', 'nor')]
    nueva(); todo = modelos()
    for cel, (M, tex) in todo.items():
        if solo and cel not in solo: continue
        x, y, w, h = CELDAS[cel]; W = LADO[cel]; H = W * h / w
        for modo, A in (('col', COL), ('nor', NOR)):
            nueva(); o = M.objeto([mat_foto(None, modo)] + [mat_foto(t, modo) for t in tex]); horiz = w > h; camara((W / 2, 0, 5) if horiz else (0, H / 2, 5), (0, 0, -1), W * 1.01, H * 1.01, w, h)
            A[y:y + h, x:x + w] = foto(f'{cel}_{modo}', modo == 'nor')
        a = COL[y:y + h, x:x + w, 3]; a[:2] = a[-1:] = 0; a[:, :2] = a[:, -2:] = 0; print(cel, 'cobertura', round(float((a > 115).mean()), 2), flush=True)
    np.save(os.path.join(TMP, 'col.npy'), COL); np.save(os.path.join(TMP, 'nor.npy'), NOR)
    os.makedirs(SAL, exist_ok=True); a = COL[..., 3]; c = np.zeros_like(COL)
    for cel, (x, y, w, h) in CELDAS.items():
        s = np.s_[y:y + h, x:x + w]; c[s] = np.dstack([sangra(etalona(cel, COL[s][..., :3]), a[s]), a[s]]); n = NOR[s]; k = (n[..., 3:] / 255); NOR[s] = np.dstack([n[..., :3] * k + np.array([128, 128, 255]) * (1 - k), n[..., 3]])
    Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(SAL, 'arbol_col.webp'), quality=82, alpha_quality=80, method=6, exact=True)
    Image.fromarray(np.clip(NOR[..., :3], 0, 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(os.path.join(SAL, 'arbol_nor.jpg'), quality=84)

# ---------------------------------------------------------------- cortezas
# capa: (id, saturación, brillo medio lineal-sRGB 0…1, tinte, giros). Capa 4, datilera: tabalas modeladas
CORTEZAS = [('sakura_bark', 0.35, 0.46, (1.0, 0.985, 0.95)), ('bark_willow_02', 0.75, 0.42, (1.0, 0.95, 0.87)), ('pine_bark', 0.42, 0.42, (1.03, 0.98, 0.93)), ('palm_tree_bark', 0.8, 0.52, (1.0, 0.97, 0.92))]
def tabalas():
    """Estípite de datilera: bases de hoja cortadas en espiral, cada una con su corte claro, fibras y sombra; se repite."""
    rng = np.random.default_rng(7); M = Malla(); nx, ny = 6, 6; cw, ch = 1 / nx, 1 / ny; var = [[(rng.uniform(0.8, 1.15), rng.uniform(-0.03, 0.03), rng.uniform(0.9, 1.15)) for _ in range(nx)] for _ in range(ny)]
    M.pon([(-1, -1, -0.02), (2, -1, -0.02), (2, 2, -0.02), (-1, 2, -0.02)], [(0, 1, 2, 3)], None, (0.09, 0.065, 0.045))
    for j in range(ny, -2, -1):
        for i in range(-2, nx + 1):
            g, dx, al = var[j % ny][i % nx]; x = (i + 0.5 * (j % 2) + 0.5) * cw + dx * cw; y = (j + 0.4) * ch; V, C, UV = [], [], []; m = 9; r2 = np.random.default_rng((j % ny) * 31 + i % nx)
            dy = r2.normal(0, 0.05) * ch; gi = r2.normal(0, 0.10); o = r2.random(2); k = 0
            for r in range(9):
                t = r / 8; w = cw * (0.60 - 0.24 * t) * var[j % ny][i % nx][0] ** 0.5; z = 0.012 + 0.07 * t ** 1.6 * al
                for c in range(m): u = c / (m - 1) * 2 - 1; V.append((x + u * w + gi * t * ch, y + dy - ch * 0.62 + t * ch * 1.12 + 0.012 * u * u + r2.normal(0, 0.003) * (r > 6), z * (1 - 0.55 * abs(u) ** 2.4) + r2.normal(0, 0.0022))); C.append(np.array((0.95, 0.83, 0.68)) * g * (0.42 + 0.6 * t) * r2.uniform(0.75, 1.25)); UV.append((o[0] + t * 0.22, o[1] + u * 0.08))
            for c in range(m): u = c / (m - 1) * 2 - 1; w = cw * 0.34; V.append((x + u * w + gi * ch, y + dy + ch * 0.60 - 0.02 * u * u, 0.0)); C.append(np.array((1.7, 1.45, 1.1)) * g * r2.uniform(0.6, 1.1)); UV.append((o[0] + 0.3, o[1] + u * 0.08))
            M.pon(V, [(r * m + c, r * m + c + 1, (r + 1) * m + c + 1, (r + 1) * m + c) for r in range(9) for c in range(m - 1)], UV, C, 1)
            for _ in range(34): u = r2.uniform(-0.6, 0.6); a = r2.normal(0, 0.3); q = np.array([x + u * cw * 0.6, y - ch * r2.uniform(0, 0.5), 0.05]); M.tubo([q, q + (0.05 * a, 0.05, 0.012), q + (0.12 * a, 0.085, 0.0)], 0.0011, 3, np.array((0.34, 0.26, 0.17)) * r2.uniform(0.35, 1.1))
    res = []
    for modo in ('col', 'nor'): nueva(); M.objeto([mat_foto(None, modo, 0.05, 0.85), mat_foto(ph('palm_bark', 'Diffuse'), modo, 0.05, 0.85)]); camara((0.5, 0.5, 3), (0, 0, -1), 1, 1, 512, 512); res.append(foto('tabalas_' + modo, modo == 'nor', 48)[..., :3])
    return res
def cortezas():
    T = 512; C, N = [], []
    for ident, sat, luz, tin in CORTEZAS:
        c = cv2.imread(ph(ident, 'Diffuse'))[..., ::-1]; n = cv2.imread(ph(ident, 'nor_gl'))[..., ::-1]; h, w = c.shape[:2]
        if h > w * 1.5: c, n = c[:w * 2:], n[:w * 2:]
        lado = min(c.shape[:2]); c = cv2.resize(c, (T, T * c.shape[0] // c.shape[1]), interpolation=cv2.INTER_AREA).astype(np.float32); n = cv2.resize(n, (T, T * n.shape[0] // n.shape[1]), interpolation=cv2.INTER_AREA)
        if c.shape[0] > T: c, n = [cv2.resize(q, (T, T), interpolation=cv2.INTER_AREA) for q in (c, n)]
        baja = cv2.GaussianBlur(np.tile(c, (3, 3, 1)), (0, 0), 70)[T:2 * T, T:2 * T]; c = c * (0.35 + 0.65 * c.mean((0, 1)) / np.maximum(baja, 1)); l = c @ np.array([0.3, 0.59, 0.11], np.float32)   # quita manchas grandes: no se ve la repetición
        c = (l[..., None] + (c - l[..., None]) * sat) * np.array(tin) * (luz * 255 / l.mean()); C.append(np.clip(c, 0, 255)); N.append(n.astype(np.float32))
    c, n = tabalas(); l = c.mean(-1, keepdims=True); C.append((l + (c - l) * 0.8) * (0.42 * 255 / c.mean())); N.append(n)
    Image.fromarray(np.clip(np.concatenate(C), 0, 255).astype(np.uint8)).save(os.path.join(SAL, 'arbol_corteza_col.jpg'), quality=82); Image.fromarray(np.clip(np.concatenate(N), 0, 255).astype(np.uint8)).save(os.path.join(SAL, 'arbol_corteza_nor.jpg'), quality=80)

# ---------------------------------------------------------------- árboles
# papel de cada vértice (_MAT.w): 0-4 corteza, 5 hoja ancha, 6 fronda, 7 fronda seca, 8 dátiles, 9 acícula
LISO, SURCO, PINO, ANILLO, TABALA, HOJA, FRONDA, SECA, DATIL, ACICULA = range(10); NOMBRES = ['ficus', 'naranjo', 'morera', 'datilera', 'washingtonia', 'pino', 'ficusG', 'ficusM']
nrm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
class Arbol:
    def __init__(s): s.p, s.n, s.uv, s.k, s.ao, s.tono, s.mece, s.f, s.tar = [], [], [], [], [], [], [], [], []
    def vert(s, p, n, uv, k, tono=1.0, mece=0.0, ao=1.0): s.p.append(p); s.n.append(n); s.uv.append(uv); s.k.append(k); s.tono.append(tono); s.mece.append(mece); s.ao.append(ao); return len(s.p) - 1
    def tubo(s, P, R, lados, capa, metros=1.0, vuelta=None, bulto=0.0, v0=0.0, mece=0.0, fase=0.0):
        """Tubo con corteza repetida: `metros` por loseta; un número entero de losetas alrededor."""
        P = np.asarray(P, float); T = nrm(np.gradient(P, axis=0)); R = np.broadcast_to(R, len(P)); n = vuelta or max(1, round(TAU * R[0] / metros)); a = nrm(np.cross(T[0], (0, 1, 0) if abs(T[0][1]) < 0.9 else (1, 0, 0))); ant = None; L = 0; esc = TAU * R[0] / n
        for i, (p, t, r) in enumerate(zip(P, T, R)):
            a = nrm(a - t * (a @ t)); b = np.cross(t, a); L += np.linalg.norm(p - P[i - 1]) if i else 0; fila = []
            for k in range(lados + 1):
                th = TAU * k / lados; d = math.cos(th) * a + math.sin(th) * b; rr = r * (1 + bulto * (math.sin(th * 3 + fase + p[2] * 1.1) + 0.6 * math.sin(th * 5 + fase * 2 - p[2] * 2)))
                fila.append(s.vert(p + d * rr, d, (k / lados * n, -(v0 + L / max(0.25, esc))), capa, 1.0, mece * i / len(P)))
            if ant: s.f += [q for k in range(lados) for q in ((ant[k], ant[k + 1], fila[k + 1]), (ant[k], fila[k + 1], fila[k]))]
            ant = fila
    def tarjeta(s, p, d, n, lado, cel, papel, tono, voltea, mece):
        """Ramita plana: nace en `p`, crece hacia `d`; `n` es el haz."""
        d = nrm(d); x = nrm(np.cross(d, n)); q = []
        for u, v in ((-0.5, 0), (0.5, 0), (0.5, 1), (-0.5, 1)): q.append(s.vert(p + x * u * lado + d * (v - 0.04) * lado, None, uvc(cel, (u if voltea else -u) + 0.5, 1 - v), papel, tono, mece * (0.6 + 0.4 * v)))
        s.f += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]; s.tar.append((p + d * lado * 0.5, lado))
    def fronda(s, o, az, el, cae, L, W, cel, papel, segs, tono, pliegue=0.16, giro=0.0, curva=1.3, ao=(0.55, 1.0), mece=0.4):
        h = np.array([math.cos(az), math.sin(az), 0]); lat = np.array([-math.sin(az), math.cos(az), 0]); p = np.array(o, float); ant = None
        for i in range(segs + 1):
            t = i / segs; th = el - cae * t ** curva; d = h * math.cos(th) + np.array([0, 0, math.sin(th)]); up = np.cross(d, lat); up = -up if up[2] * math.cos(th) < 0 or abs(math.cos(th)) < 1e-3 and up @ h > 0 else up; g = giro * t; w = lat * math.cos(g) + up * math.sin(g); u2 = up * math.cos(g) - lat * math.sin(g); fila = []
            for z in (-1, 0, 1): fila.append(s.vert(p + w * z * W / 2 + u2 * abs(z) * pliegue * W, nrm(u2 * 0.9 + np.array([h[0] * 0.35, h[1] * 0.35, 0.35]) - w * z * 0.35), uvc(cel, t, (1 - z) / 2), papel, tono, mece * t, ao[0] + (ao[1] - ao[0]) * min(1, t * 2.2)))
            if ant: s.f += [q for k in range(2) for q in ((ant[k], fila[k], fila[k + 1]), (ant[k], fila[k + 1], ant[k + 1]))]
            ant = fila; p = p + d * L / segs
    def sombra(s, centro):
        """Normales y oclusión de la copa a partir de la densidad de follaje en una rejilla: huecos claros, interior oscuro."""
        from scipy.ndimage import gaussian_filter, map_coordinates
        C = np.array([c for c, _ in s.tar]); h = 0.2; lo = C.min(0) - 1.6; N = np.ceil((C.max(0) + 1.6 - lo) / h).astype(int); D = np.zeros(N)
        for c, l in s.tar: i = tuple(((c - lo) / h).astype(int)); D[i] += l * l * 0.36
        den = gaussian_filter(D / h ** 3, 1.7); G = np.stack(np.gradient(gaussian_filter(D, 3.2)), -1); idx = [i for i, k in enumerate(s.k)]; P = np.array(s.p)
        q = ((P - lo) / h - 0.5).T; g = np.stack([map_coordinates(G[..., a], q, order=1, mode='nearest') for a in range(3)], -1); gn = np.linalg.norm(g, axis=1, keepdims=True); rad = nrm(P - centro)
        fuera = nrm(-g / (gn + 1e-6) * np.clip(gn / np.quantile(gn, 0.5), 0, 1) + rad * 0.45 + (0, 0, 0.18)); luz = np.zeros(len(P)); peso = 0; r2 = np.random.default_rng(3)
        for i in range(26):
            z = 1 - (i + 0.5) / 26 * 1.25; a = i * 2.39996; d = np.array([math.sqrt(max(0, 1 - z * z)) * math.cos(a), math.sqrt(max(0, 1 - z * z)) * math.sin(a), z]); w = 0.35 + max(0, z); tau = np.zeros(len(P))
            for t in np.arange(0.25, 3.6, 0.25): tau += map_coordinates(den, q + d[:, None] * t / h, order=1, cval=0) * 0.25
            luz += w * np.exp(-tau * 0.42); peso += w
        luz /= peso; hoja = np.array([k >= HOJA for k in s.k]); L = luz[hoja]; luz = np.clip((luz - np.quantile(L, 0.03)) / (np.quantile(L, 0.93) - np.quantile(L, 0.03)), 0, 1)
        for i in idx:
            if s.n[i] is None: s.n[i] = fuera[i]; s.ao[i] = 0.34 + 0.66 * luz[i] ** 0.8
            else: s.ao[i] = min(s.ao[i], 0.42 + 0.58 * min(1, luz[i] * 1.5))

def coloniza(rng, tronco, atra, paso=0.3, ve=1.6, mata=0.55, tope=60, tropismo=0.12, cimales=()):
    """Colonización del espacio (Runions): cada nodo crece hacia los atractores que tiene más cerca."""
    P = [np.array(p, float) for p in tronco]; pa = [-1] + list(range(len(tronco) - 1)); A = np.array(atra)
    for c in cimales:   # ramas principales dadas: salen todas del final del tronco
        for i, q in enumerate(c): pa.append(len(tronco) - 1 if i == 0 else len(P) - 1); P.append(np.array(q, float))
    for _ in range(tope):
        Q = np.array(P); D = np.linalg.norm(A[:, None] - Q[None], axis=2); c = D.argmin(1); m = D[np.arange(len(A)), c]; sel = m < ve
        if not sel.any(): ve *= 1.5; continue
        nuevo = 0
        for i in np.unique(c[sel]):
            if i < len(tronco) - 2: continue
            v = nrm(A[sel & (c == i)] - P[i]).sum(0) + rng.normal(0, 0.25, 3) + (0, 0, tropismo); q = P[i] + nrm(v) * paso
            if np.linalg.norm(np.array(P) - q, axis=1).min() > paso * 0.35: P.append(q); pa.append(i); nuevo += 1
        D = np.linalg.norm(A[:, None] - np.array(P)[None], axis=2).min(1); A = A[D > mata]
        if not len(A) or not nuevo: break
    return np.array(P), np.array(pa)

def frondosa(semilla, capa, tronco, r0, lobulos, cel, lado, cartas, papel=HOJA, expo=2.35, atr=520, mira=0.55, base=1.35, minr=0.016, bulto=0.035, pisos=0.0, cimales=()):
    rng = np.random.default_rng(semilla); A = Arbol(); at = []
    vol = np.array([a * b * c for _, (a, b, c) in lobulos]); vol = vol / vol.sum()
    for (c, r), k in zip(lobulos, (vol * atr).astype(int)):
        u = nrm(rng.normal(size=(k, 3))) * rng.uniform(0.25, 1, (k, 1)) ** (1 / 2.2); at.append(np.array(c) + u * np.array(r))
    P, pa = coloniza(rng, tronco, np.concatenate(at), cimales=cimales); n = len(P); hijos = [[] for _ in range(n)]
    for i in range(1, n): hijos[pa[i]].append(i)
    R = np.zeros(n)
    for i in range(n - 1, -1, -1): R[i] = sum(R[j] ** expo for j in hijos[i]) ** (1 / expo) if hijos[i] else 0.011
    k = r0 / R[len(tronco) - 1]; R = R * k; nt = len(tronco)
    for i in range(nt): t = 1 - i / (nt - 1); R[i] = r0 * (1 + (base - 1) * t ** 5 + 0.10 * t)
    P0 = P.copy()   # suaviza los quiebros sin separar las horquillas
    for i in range(2, n):
        if hijos[i]: P[i] = P0[i] * 0.5 + (P0[pa[i]] + P0[max(hijos[i], key=lambda j: R[j])]) * 0.25
    # cadenas: en cada horquilla sigue la rama gruesa y las demás arrancan nuevas
    pila = [(0, None)]
    while pila:
        i, desde = pila.pop(); cad = ([desde] if desde is not None else []) + [i]
        while hijos[i]:
            h = sorted(hijos[i], key=lambda j: -R[j]); pila += [(j, i) for j in h[1:]]; i = h[0]; cad.append(i)
        cad = [c for q, c in enumerate(cad) if R[c] > minr or q == 0]
        if len(cad) < 3: continue
        r = R[cad].copy()
        if desde is not None: r[0] = min(r[0], r[1] * 1.25)
        Q = P[cad].copy(); sel = [0] + [q for q in range(1, len(cad) - 1) if desde is None and q < nt or q % 3 == 0 or any(R[j] > minr for j in hijos[cad[q]] if j != cad[q + 1])] + [len(cad) - 1]; Q, r = Q[sel], r[sel]
        if cimales: r[-1] *= 0.3   # sin muñones
        L = 10 if r[0] > 0.13 else 6 if r[0] > 0.06 else 4 if r[0] > 0.03 else 3; A.tubo(Q, r, L, capa, 0.9 if desde is None else 0.6, None, bulto if desde is None else 0, rng.random(), 0.2 if desde is not None else 0.0, rng.random() * 6)
    fin = np.array([i for i in range(nt, n) if R[i] < 0.055]); centro = np.array(P[nt:].mean(0)); orden = np.argsort([R[i] for i in fin]); prob = 1 / (0.012 + R[fin]); prob /= prob.sum()
    for q in range(cartas):
        i = fin[orden[q]] if q < min(len(fin), cartas * 0.6) else rng.choice(fin, p=prob); d = nrm(P[i] - P[pa[i]]); az = rng.uniform(0, TAU); l = rng.normal(size=3); l = nrm(l - d * (l @ d)); fu = nrm(P[i] - centro)
        dd = nrm(d * 0.8 + l * rng.uniform(0.3, 1.0) + fu * 0.45 + (0, 0, 0.12 - pisos)); ha = nrm(fu * mira + (0, 0, 0.5 + pisos) + rng.normal(0, 0.45, 3)); ha = nrm(ha - dd * (ha @ dd)); s = lado * rng.uniform(0.78, 1.18)
        A.tarjeta(P[i] - dd * s * 0.12, dd, ha, s, cel[int(rng.random() < 0.6)], papel, rng.uniform(0.86, 1.14), rng.random() < 0.5, 1.0)
    A.sombra(centro); return A

def lobs(rng, centro, R, n, tam, aplana=0.8, alto=0.0):
    """Lóbulos repartidos por un elipsoide, de tamaño desigual: dejan entrantes y huecos."""
    out = [(centro, tuple(np.array(R) * 0.52))]
    for i in range(n): z = 1 - (i + 0.5) / n * 1.7; a = i * 2.39996 + rng.uniform(-0.4, 0.4); q = math.sqrt(max(0, 1 - z * z)); k = rng.uniform(0.62, 0.85); t = tam * rng.uniform(0.72, 1.25); out.append((np.array(centro) + np.array([q * math.cos(a) * R[0], q * math.sin(a) * R[1], z * R[2] + alto]) * k, (t, t, t * aplana)))
    return out

def recta(rng, h, n, dx, dy, amp=0.05): t = np.linspace(0, 1, n); return np.stack([dx * t ** 1.5 + amp * np.sin(t * 5 + rng.uniform(0, 6)) * t, dy * t ** 1.5 + amp * np.sin(t * 4 + rng.uniform(0, 6)) * t, t * h], 1)

def especies():
    r = np.random.default_rng
    ficus = frondosa(3, LISO, recta(r(1), 2.35, 7, 0.10, -0.06), 0.17, [((0.1, 0, 4.55), (1.75, 1.7, 1.3))] + [((0.1 + 1.42 * math.cos(a), 1.38 * math.sin(a), 4.05 + 0.12 * (k % 3)), (0.92, 0.92, 0.72)) for k, a in enumerate(np.arange(7) / 7 * TAU)] + [((0.1 + 0.95 * math.cos(a), 0.9 * math.sin(a), 5.05), (0.95, 0.95, 0.8)) for a in np.arange(4) / 4 * TAU + 0.4], ('ficusA', 'ficusB'), 0.90, 760, base=1.7, minr=0.030, mira=0.8)
    naranjo = frondosa(5, LISO, recta(r(2), 1.35, 6, -0.05, 0.04, 0.03), 0.085, lobs(r(6), (0, 0, 2.6), (1.4, 1.35, 1.15), 9, 0.72, 0.9), ('naranjoA', 'naranjoB'), 0.74, 560, base=1.45, minr=0.011)
    morera = frondosa(7, SURCO, recta(r(3), 2.2, 6, 0.06, 0.1, 0.05), 0.19, lobs(r(8), (0, 0, 4.35), (2.85, 2.7, 1.6), 12, 1.0, 0.75, 0.15), ('moreraA', 'moreraB'), 1.16, 560, base=1.5, bulto=0.07, expo=2.0)
    q = r(9); pisos = [((0.8, 0.0, 8.25), (1.9, 1.8, 0.95))] + [((0.8 + 1.85 * math.cos(a), 1.8 * math.sin(a), 7.45 + 0.22 * (k % 2)), (1.25, 1.2, 0.62)) for k, a in enumerate(np.arange(7) / 7 * TAU)] + [((-1.0, 1.4, 6.5), (0.8, 0.75, 0.32))]
    pino = frondosa(10, PINO, np.array([(0, 0, 0), (0.03, 0.02, 0.7), (0.14, 0.05, 1.6), (0.36, 0.05, 2.6), (0.62, 0.0, 3.6), (0.78, -0.05, 4.5), (0.80, -0.05, 5.3)]), 0.165, pisos, ('pinoA', 'pinoB'), 0.80, 760, ACICULA, atr=430, pisos=0.08, mira=0.35, minr=0.036, base=1.5, bulto=0.05)
    # datilera
    g = r(21); D = Arbol(); H = 7.6; z = np.linspace(0, H, 15); eje = np.stack([0.32 * (z / H) ** 2.2, 0.05 * np.sin(z * 0.6), z], 1); D.tubo(eje, [0.31, 0.24] + [0.205 + 0.012 * math.sin(i * 2.1) for i in range(10)] + [0.23, 0.29, 0.20], 12, TABALA, 0.62, 2, 0.02); o = eje[-1] - (0, 0, 0.12)
    for i in range(54):
        f = i / 53; az = i * 2.39996 + g.normal(0, 0.12); el = 1.42 - 1.75 * f ** 0.9 + g.normal(0, 0.07); D.fronda(o + np.array([math.cos(az), math.sin(az), 0]) * (0.05 + 0.10 * f) + (0, 0, 0.22 * (1 - f)), az, el, 0.72 + 0.50 * math.sin(f * 2.4) + g.normal(0, 0.10), (2.9 + 1.5 * math.sin(min(1, 0.25 + f * 1.3) * 1.57)) * g.uniform(0.93, 1.06), 1.08, ('palmaA', 'palmaB')[i % 2], FRONDA, 6, (0.82 + 0.3 * g.random()) * (1.06 - 0.2 * f), 0.20 - 0.10 * f, g.normal(0, 0.5), 1.35, (0.38, 1.0 - 0.22 * f), 0.9)
    for i in range(9): az = i * 2.39996 + 1; D.fronda(o + np.array([math.cos(az), math.sin(az), 0]) * 0.17 - (0, 0, 0.15), az, -0.75 - 0.5 * g.random(), 0.45, 3.0 * g.uniform(0.8, 1.05), 0.85, 'palmaA', SECA, 3, g.uniform(0.8, 1.1), -0.12, g.normal(0, 0.6), 1.2, (0.45, 0.8), 0.6)
    for i in range(6): az = i * TAU / 6 + g.normal(0, 0.2); D.fronda(o + np.array([math.cos(az), math.sin(az), 0]) * 0.18, az, 0.25, 2.1, 1.35, 0.62, 'hierbaV', DATIL, 4, 1.0, 0.1, 0, 0.8, (0.6, 0.85), 0.3)
    # washingtonia
    g = r(31); W = Arbol(); H = 10.2; z = np.linspace(0, H, 16); eje = np.stack([0.42 * (z / H) ** 2, -0.12 * (z / H) ** 2 + 0.03 * np.sin(z), z], 1); W.tubo(eje, [0.36, 0.27, 0.215] + [0.185 - 0.004 * i for i in range(12)] + [0.12], 12, ANILLO, 0.95, 1, 0.012); o = eje[-1]
    for i in range(46):
        f = i / 45; az = i * 2.39996 + g.normal(0, 0.15); el = 1.40 - 1.65 * f + g.normal(0, 0.10); W.fronda(o + np.array([math.cos(az), math.sin(az), 0]) * 0.08 + (0, 0, 0.15 - 0.35 * f), az, el, 0.55 + 0.45 * f + g.normal(0, 0.10), 2.45 * g.uniform(0.86, 1.06), 1.28, 'abanico', FRONDA, 5, g.uniform(0.84, 1.14) * (1.05 - 0.15 * f), 0.13 - 0.05 * f, g.normal(0, 0.55), 2.4, (0.45, 1.0 - 0.18 * f), 0.9)
    for i in range(58):
        f = i / 57; az = i * 2.39996 + g.normal(0, 0.3); b = o - (0, 0, 0.25 + 1.75 * f) - (eje[-1] - eje[-3]) * 0.2 * f; W.fronda(b + np.array([math.cos(az), math.sin(az), 0]) * 0.13, az, -0.75 - 0.55 * f - g.random() * 0.2, 0.55, 1.5 * g.uniform(0.8, 1.15), 0.78, 'abanico', SECA, 3, g.uniform(0.62, 1.1), -0.10, g.normal(0, 0.5), 0.8, (0.35, 0.8 - 0.2 * f), 0.25)
    # ficus monumental de parque, en metros reales: fuste grueso con raíces tabulares que se abre en cimales y copa en sombrilla. Se modela a un tercio y se amplía
    q = r(41); E = 3.0; anillo = lambda n, R, z, t, g=0.0: [((R * math.cos(a), R * 0.94 * math.sin(a), z + 0.1 * (i % 3)), t) for i, a in enumerate(np.arange(n) / n * TAU + g)]
    cim = []
    for i in range(5):
        a = i / 5 * TAU + q.normal(0, 0.18); R_, Z_ = q.uniform(0.95, 1.3), q.uniform(2.1, 2.45); cim.append([(0.06 + R_ * t ** 1.25 * math.cos(a + 0.25 * math.sin(4 * t + i)), -0.04 + R_ * t ** 1.25 * math.sin(a + 0.25 * math.sin(4 * t + i)), 0.95 + (Z_ - 0.95) * t ** 0.9) for t in np.linspace(0.16, 1, 7)])
    grande = frondosa(12, LISO, recta(r(4), 0.95, 7, 0.06, -0.04, 0.03), 0.21, [((0, 0, 2.95), (1.5, 1.45, 0.62))] + anillo(9, 1.75, 2.45, (0.78, 0.78, 0.52)) + anillo(5, 1.0, 3.05, (0.8, 0.8, 0.5), 0.5), ('ficusA', 'ficusB'), 0.46, 2300, base=1.75, minr=0.018, bulto=0.09, atr=700, cimales=cim)
    grande.p = [np.array(p) * E for p in grande.p]; grande.uv = [(u * (E if k < HOJA else 1), v * (E if k < HOJA else 1)) for (u, v), k in zip(grande.uv, grande.k)]
    grande.tono = [t * (1.22 if k >= HOJA else 1) for t, k in zip(grande.tono, grande.k)]
    for i in range(8):   # contrafuertes
        a = i / 8 * TAU + q.normal(0, 0.2); d = np.array([math.cos(a), math.sin(a), 0]); L = q.uniform(1.0, 1.7); grande.tubo([d * 0.34 + (0, 0, 1.25), d * 0.56 + (0, 0, 0.55), d * (0.56 + L * 0.45) + (0, 0, 0.2), d * (0.56 + L) + (0, 0, -0.08)], [0.16, 0.24, 0.17, 0.05], 6, LISO, 0.9)
    while len(grande.ao) < len(grande.p): grande.ao.append(0.6)
    # ficus de calle podado en mesa: copa plana y cerrada sobre un fuste limpio de dos metros
    mesa = frondosa(14, LISO, recta(r(5), 1.85, 7, 0.05, 0.04), 0.115, [((0, 0, 2.9), (1.2, 1.2, 0.62))] + anillo(9, 1.35, 2.82, (0.66, 0.66, 0.58)) + anillo(5, 0.75, 3.12, (0.66, 0.66, 0.46), 0.4), ('ficusA', 'ficusB'), 0.58, 1350, base=1.5, minr=0.022, pisos=0.12)
    return dict(zip(NOMBRES, (ficus, naranjo, morera, D, W, pino, grande, mesa)))
def uvc(cel, u, v):   # 'hierbaV': la espiga puesta a lo largo de la fronda
    if cel == 'hierbaV': u, v, cel = v, 1 - u, 'hierba'
    x, y, w, h = CELDAS[cel]; return (x + 2 + u * (w - 4)) / 2048, (y + 2 + v * (h - 4)) / 2048

def matas():
    """Matas de solar: tarjetas cruzadas y algo tumbadas, con la normal hacia arriba. Una malla por celda."""
    out = {}
    for j, (cel, lado, alto, n) in enumerate((('mataA', 0.95, 0.95, 5), ('mataB', 0.95, 0.95, 5), ('hierba', 0.7, 0.7, 4), ('verde', 0.42, 0.42, 4))):
        A = Arbol(); g = np.random.default_rng(j + 40)
        for i in range(n):
            a = i / n * math.pi + g.normal(0, 0.15); x = np.array([math.cos(a), math.sin(a), 0]); nn = np.array([-math.sin(a), math.cos(a), 0]); o = nn * g.normal(0, 0.10) * lado; inc = g.normal(0, 0.22); q = []
            for u, v in ((-0.5, 0), (0.5, 0), (0.5, 1), (-0.5, 1)): p = o + x * u * lado + np.array([0, 0, v * alto - 0.03]) + nn * inc * v * alto; q.append(A.vert(p, nrm(np.array([p[0], p[1], 0.45 + 0.5 * v])), uvc(cel, u + 0.5, 1 - v), HOJA, 1.0, v, 0.45 + 0.55 * v))
            A.f += [(q[0], q[1], q[2]), (q[0], q[2], q[3])]
        out[cel] = A
    return out

def glb(ruta, arboles):
    """GLB propio y compacto: posición y uv en coma flotante, normal en 3 bytes, _MAT en 4 (oclusión, tono, balanceo, papel)."""
    bn = b''; vistas, acc, mallas, nodos = [], [], [], []
    def mete(a, tipo, comp, destino, norm=False, lim=False):
        nonlocal bn
        bn += b'\0' * (-len(bn) % 4); vistas.append(dict(buffer=0, byteOffset=len(bn), byteLength=a.nbytes, target=destino, **({'byteStride': a.strides[0]} if destino == 34962 else {}))); bn += a.tobytes()
        d = dict(bufferView=len(vistas) - 1, componentType=comp, count=len(a), type=tipo); d.update(normalized=True) if norm else None
        if lim: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(d); return len(acc) - 1
    for nom, A in arboles.items():
        J = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); p = J(np.array(A.p)).astype('<f4'); n = np.c_[np.round(J(nrm(np.array(A.n, float))) * 127), np.zeros(len(p))].astype('i1')
        m = np.c_[np.array(A.ao) * 255, np.array(A.tono) * 127, np.array(A.mece) * 255, np.array(A.k)]; m = np.clip(np.round(m), 0, 255).astype('u1')
        at = dict(POSITION=mete(p, 'VEC3', 5126, 34962, lim=True), NORMAL=mete(n, 'VEC3', 5120, 34962, True), TEXCOORD_0=mete(np.array(A.uv).astype('<f4'), 'VEC2', 5126, 34962), _MAT=mete(m, 'VEC4', 5121, 34962))
        mallas.append(dict(name=nom, primitives=[dict(attributes=at, indices=mete(np.array(A.f).ravel().astype('<u2'), 'SCALAR', 5123, 34963))])); nodos.append(dict(name=nom, mesh=len(mallas) - 1, extras=dict(cuadro=cuadro(A)))); print(nom, len(A.f), 'tris', len(p), 'vértices, alto', round(float(p[:, 1].max()), 1), 'ancho', round(float(np.ptp(p[:, 0])), 1))
    bn += b'\0' * (-len(bn) % 4); g = dict(asset=dict(version='2.0', generator='tools/blender/arboles.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=list(range(len(nodos))))], nodes=nodos, meshes=mallas, accessors=acc, bufferViews=vistas, buffers=[dict(byteLength=len(bn))])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); import struct
    open(ruta, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(bn)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(bn), b'BIN\0') + bn); print(os.path.basename(ruta), os.path.getsize(ruta) // 1024, 'KB')

LADOS, TL = 8, 256
def cuadro(A):
    """Ancho y alto en metros del cuadro que encierra el árbol visto desde cualquier lado; viaja en el GLB (extras)."""
    p = np.array(A.p); return round(float(np.quantile(np.hypot(p[:, 0], p[:, 1]), 0.998)) * 2 + 0.1, 2), round(float(p[:, 2].max()) + 0.1, 2)
def lejos(arboles, solo=None):
    from mathutils import Vector
    cz = Image.open(os.path.join(SAL, 'arbol_corteza_col.jpg'))
    for i in range(5): cz.crop((0, i * 512, 512, i * 512 + 512)).save(os.path.join(TMP, f'cz{i}.png'))
    Image.open(os.path.join(SAL, 'arbol_col.webp')).save(os.path.join(TMP, 'atlas.png')); COL, NOR = [np.zeros((TL * len(NOMBRES), TL * LADOS, 4), np.float32) for _ in range(2)]
    def mat(img, modo, papel):
        m = bpy.data.materials.new('l'); m.use_nodes = True; N, K = m.node_tree.nodes, m.node_tree.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); t = N.new('ShaderNodeVertexColor'); t.layer_name = 'tono'; i = N.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(img, check_existing=True); i.image.alpha_mode = 'CHANNEL_PACKED'
        if modo == 'nor': K.new(t.outputs[0], e.inputs[0])
        else:
            mu = N.new('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; K.new(t.outputs[0], mu.inputs[0]); K.new(i.outputs[0], mu.inputs[1]); K.new(mu.outputs[0], e.inputs[0])
        if papel < HOJA: K.new(e.outputs[0], out.inputs[0]); return m
        tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); g = N.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = 0.42; K.new(i.outputs[1], g.inputs[0]); K.new(g.outputs[0], mx.inputs[0]); K.new(tr.outputs[0], mx.inputs[1]); K.new(e.outputs[0], mx.inputs[2]); K.new(mx.outputs[0], out.inputs[0]); return m
    for fila, nom in enumerate(NOMBRES):
        if solo and nom not in solo: continue
        A = arboles[nom]; W, H = cuadro(A); P, NN, UV, k = np.array(A.p), nrm(np.array(A.n, float)), np.array(A.uv), np.array(A.k); UV = np.c_[UV[:, 0], 1 - UV[:, 1]]
        for lado in range(LADOS):
            az = lado * TAU / LADOS; cam = np.array([math.cos(az), math.sin(az), 0]); der = np.array([-math.sin(az), math.cos(az), 0])
            for modo, D in (('col', COL), ('nor', NOR)):
                nueva(); M = Malla(); t = np.stack([NN @ der, NN[:, 2], NN @ cam], 1) * 0.5 + 0.5 if modo == 'nor' else (np.array(A.ao) * np.array(A.tono))[:, None] * np.where((k == SECA)[:, None], (1.75, 1.32, 0.92), np.where((k == DATIL)[:, None], (1.3, 0.62, 0.16), (1, 1, 1)))
                M.v, M.uv, M.c, M.n = [P], [UV], [t], len(P); M.f = A.f; M.m = [int(k[f[0]]) for f in A.f]
                M.objeto([mat(os.path.join(TMP, f'cz{q}.png' if q < HOJA else 'atlas.png'), modo, q) for q in range(10)]); c = camara(tuple(cam * 30 + np.array([0, 0, H / 2])), tuple(-cam), W, H, TL, TL); c.data.ortho_scale = max(W, H); R = bpy.context.scene.render; R.pixel_aspect_x, R.pixel_aspect_y = max(1, W / H), max(1, H / W)
                D[fila * TL:(fila + 1) * TL, lado * TL:(lado + 1) * TL] = foto(f'{nom}{lado}_{modo}', modo == 'nor', 20)
        print(nom, 'retratado', flush=True)
    a = COL[..., 3]; a[::TL] = a[TL - 1::TL] = 0; a[:, ::TL] = a[:, TL - 1::TL] = 0
    for f in range(len(NOMBRES)):
        for l in range(LADOS): s = np.s_[f * TL:(f + 1) * TL, l * TL:(l + 1) * TL]; COL[s][..., :3] = sangra(COL[s][..., :3], a[s]); NOR[s][..., :3] = sangra(NOR[s][..., :3], a[s])
    ic, im = Image.fromarray(np.clip(COL, 0, 255).astype(np.uint8), 'RGBA'), Image.fromarray(np.clip(NOR[..., :3], 0, 255).astype(np.uint8)).resize((TL * LADOS // 2, TL * len(NOMBRES) // 2), Image.LANCZOS)
    if solo:   # las demás filas, tal como estaban
        vc, vn = Image.open(os.path.join(SAL, 'arbol_lejos_col.webp')).convert('RGBA'), Image.open(os.path.join(SAL, 'arbol_lejos_nor.jpg')).convert('RGB')
        for f, nom in enumerate(NOMBRES):
            if nom not in solo: ic.paste(vc.crop((0, f * TL, TL * LADOS, f * TL + TL)), (0, f * TL)); im.paste(vn.crop((0, f * TL // 2, TL * LADOS // 2, (f * TL + TL) // 2)), (0, f * TL // 2))
    ic.save(os.path.join(SAL, 'arbol_lejos_col.webp'), quality=80, alpha_quality=80, method=6, exact=True)
    im.save(os.path.join(SAL, 'arbol_lejos_nor.jpg'), quality=84)

if __name__ == '__main__':
    pasos = [a for a in sys.argv[1:] if '=' not in a] or ['ramitas', 'cortezas', 'mallas', 'lejos']; solo = next((a[5:].split(',') for a in sys.argv if a.startswith('solo=')), None)
    if 'ramitas' in pasos: ramitas(solo)
    if 'cortezas' in pasos: cortezas()
    if 'mallas' in pasos or 'lejos' in pasos:
        A = especies()
        if 'mallas' in pasos: glb(os.path.join(SAL, 'arbol.glb'), {**A, **matas()})
        if 'lejos' in pasos: lejos(A, solo)
