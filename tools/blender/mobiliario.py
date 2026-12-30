"""Mobiliario urbano: farola, semáforo, papelera, banco, bolardo, hidrante, aire, silla, mesa y jardinera.

Las piezas detalladas se modelan aquí o salen de Poly Haven (CC0); cada una tiene su malla ligera y todas se
hornean juntas a un único atlas: assets/models/mob.glb + mob_col/nor/orm.jpg.
Uso: PH=<carpeta con <id>/<id>.gltf> python mobiliario.py [mallas] [horno]
"""
import bpy, bmesh, os, sys, math, numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import taller as T
from PIL import Image
PH = os.environ['PH']; PI = math.pi

def malla(n, V, F, mat=None, liso=True):
    me = bpy.data.meshes.new(n); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update(); o = bpy.data.objects.new(n, me); bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    for p in me.polygons: p.use_smooth = liso
    return o

def tubo(n, pts, radios, lados=8, mat=None, tapas=(False, True), fase=0.0):
    """Tubo por una línea de puntos con radio variable; sin giros raros porque el marco se transporta."""
    P = np.array(pts, float); V, F = [], []; t0 = P[1] - P[0]; t0 /= np.linalg.norm(t0); u = np.cross(t0, (0, 1, 0)); u /= np.linalg.norm(u)
    for i, p in enumerate(P):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t); u = u - t * u.dot(t); u /= np.linalg.norm(u); w = np.cross(t, u)
        V += [p + (u * math.cos(a) + w * math.sin(a)) * radios[i] for a in (np.arange(lados) + fase) / lados * 2 * PI]
    for i in range(len(P) - 1):
        for k in range(lados): a, b = i * lados + k, i * lados + (k + 1) % lados; F.append((a, b, b + lados, a + lados))
    if tapas[0]: F.append(tuple(range(lados))[::-1])
    if tapas[1]: F.append(tuple((len(P) - 1) * lados + k for k in range(lados)))
    return malla(n, V, F, mat)

def giro(n, perfil, lados=12, mat=None, pos=(0, 0, 0)):
    return tubo(n, [(pos[0], pos[1], pos[2] + z) for r, z in separa(perfil)], [max(r, 1e-4) for r, z in separa(perfil)], lados, mat, (perfil[0][0] > .001, perfil[-1][0] > .001))
def separa(p):   # dos aros a la misma altura se separan lo justo para que el eje no se anule
    q = [list(p[0])]
    for r, z in p[1:]: q.append([r, z if abs(z - q[-1][1]) > 1e-4 else q[-1][1] + 1.5e-4])
    return q

def curva(pts, n):
    P = np.array(pts, float); P = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); r = []
    for i in range(1, len(P) - 2):
        for t in np.arange(n) / n: a, b, c, d = P[i - 1:i + 3]; r.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(r + [P[-2]])

def unico(o):   # un solo mapa de UV, con el mismo nombre en todas: si no, al unir se pierde cuál se pinta
    u = o.data.uv_layers
    while len(u) > 1: u.remove(u[-1])
    if u: u[0].name = 'UVMap'; u[0].active = True; u[0].active_render = True
    return o

def importa(i, nombres=None):
    antes = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/{i}/{i}.gltf'); nuevos = [o for o in bpy.data.objects if o not in antes]; r = []
    for o in nuevos:
        if o.type == 'MESH' and (nombres is None or o.name in nombres): o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix(); r.append(unico(o))
    for o in nuevos:
        if o not in r: bpy.data.objects.remove(o)
    return r

def piezas(o):
    """Conjuntos sueltos de una malla: lista de (vértices, caras)."""
    me = o.data; V = np.array([v.co for v in me.vertices]); par = list(range(len(V))); cl = {}
    for i, v in enumerate(V): par[i] = cl.setdefault(tuple(np.round(v, 5)), i)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for p in me.polygons:
        for v in p.vertices[1:]: par[f(v)] = f(p.vertices[0])
    g = {}
    for p in me.polygons: g.setdefault(f(p.vertices[0]), []).append(tuple(p.vertices))
    return [(V[sorted({v for q in F for v in q})], F, V) for F in g.values()]

def cajas(o, n, minimo=0.07, grueso=0.0, curvo=40):
    """Una caja orientada por cada listón o barra: la malla ligera de sillas, mesas y bancos."""
    Vs, Fs, curvas = [], [], []
    for P, F, V in piezas(o):
        c = P.mean(0); _, _, A = np.linalg.svd(P - c, full_matrices=False); q = (P - c) @ A.T; lo, hi = q.min(0), q.max(0)
        # la descomposición baila en secciones casi cuadradas: se prefiere el eje del mundo si ya está alineado
        for k in range(3):
            if np.linalg.norm(hi - lo) < minimo: break
        if np.linalg.norm(hi - lo) < minimo: continue
        ar = sum(np.linalg.norm(np.cross(V[q[k]] - V[q[0]], V[q[k + 1]] - V[q[0]])) / 2 for q in F for k in range(1, len(q) - 1)); d = hi - lo
        if ar < 1.1 * (d[0] * d[1] + d[1] * d[2] + d[0] * d[2]):
            ix = sorted({v for q in F for v in q}); m = {v: k for k, v in enumerate(ix)}; curvas.append(reduce_(malla('c', V[ix], [[m[v] for v in q] for q in F]), curvo)); continue
        lo, hi = np.minimum(lo, -grueso), np.maximum(hi, grueso); b = len(Vs)
        if np.linalg.det(A) < 0: A = A.copy(); A[2] *= -1; lo[2], hi[2] = -hi[2], -lo[2]
        Vs += [c + np.array([(lo, hi)[x][0], (lo, hi)[y][1], (lo, hi)[z][2]]) @ A for z in (0, 1) for y in (0, 1) for x in (0, 1)]
        Fs += [tuple(b + i for i in q) for q in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5))]
    print(n, len(Fs) // 6, 'cajas y', len(curvas), 'curvas'); return une([malla(n, Vs, Fs, liso=False)] + curvas, n)

def copia(o, n): c = o.copy(); c.data = o.data.copy(); c.name = n; bpy.context.scene.collection.objects.link(c); return c
def reduce_(o, tris):
    T.activar(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0004); bpy.ops.object.mode_set(mode='OBJECT')
    n = sum(len(p.vertices) - 2 for p in o.data.polygons); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); T.aplicar(o); return o
def limpia(o): o.data.materials.clear(); return o
def une(L, n):
    for o in L: T.aplicar(o)
    return T.unir(L, n) if len(L) > 1 else (setattr(L[0], 'name', n) or L[0])
def apoya(L):   # centra en planta y apoya en el suelo un grupo de mallas
    P = np.array([o.matrix_world @ v.co for o in L for v in o.data.vertices]); c = (P.min(0) + P.max(0)) / 2; c[2] = P[:, 2].min()
    for o in L: o.data.transform(Matrix.Translation(-Vector(c)))
def coloca(L, m):
    for o in L: o.data.transform(m)

# ---------------------------------------------------------------- piezas: cada función devuelve {nombre: (detallada, ligera, escala en el atlas)}
def farola(M):
    eje = curva([(0, 0, 6.4), (-0.03, 0, 6.9), (-0.16, 0, 7.28), (-0.52, 0, 7.56), (-1.12, 0, 7.655)], 7); gz = M['galva']
    A = [tubo('a', [(0, 0, .03), (0, 0, 1.05)], [.118, .114], 32, gz), tubo('a', [(0, 0, 1.05), (0, 0, 1.16), (0, 0, 6.4)], [.114, .083, .058], 32, gz), tubo('a', eje, np.linspace(.058, .04, len(eje)), 24, gz),
         T.caja('a', (.4, .4, .03), (0, 0, .015), .006, 2, gz), tubo('a', [(0, 0, 1.03), (0, 0, 1.07)], [.121, .121], 32, gz), T.caja('a', (.13, .012, .46), (0, -.112, .6), .004, 3, M['galva']), cil(.011, .012, (.045, -.12, .74), 'Y', M['negro']), cil(.011, .012, (.045, -.12, .46), 'Y', M['negro']),
         T.caja('a', (.1, .004, .055), (0, -.1115, 1.75 - .4), .001, 1, M['placa'])]
    for x in (-.15, .15):
        for y in (-.15, .15): A += [cil(.022, .024, (x, y, .042), 'Z', M['galva2'], 6), cil(.012, .05, (x, y, .055), 'Z', M['oxido'], 12)]
    B = [tubo('b', [(0, 0, 0), (0, 0, 1.03), (0, 0, 1.16), (0, 0, 6.4), eje[14], eje[21], eje[-1]], [.124, .120, .086, .060, .055, .049, .042], 8, None, (False, False), .5), sincara(T.caja('b', (.4, .4, .03), (0, 0, .015), 0))]
    sec = lambda x, w, z0, z1, n: [(x, w * np.sign(math.cos(a)) * abs(math.cos(a)) ** .55, (z0 + z1) / 2 + (z1 - z0) / 2 * np.sign(math.sin(a)) * abs(math.sin(a)) ** (.8 if math.sin(a) > 0 else .25)) for a in np.arange(n) / n * 2 * PI]
    def loft(S, m=None):
        n = len(S[0]); return malla('l', [p for s in S for p in s], [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(S) - 1) for k in range(n)] + [tuple(range(n))[::-1], tuple((len(S) - 1) * n + k for k in range(n))], m)
    prof = curva([(-1.04, .055, 7.60, 7.70), (-1.16, .10, 7.592, 7.735), (-1.4, .175, 7.585, 7.755), (-1.66, .165, 7.588, 7.70), (-1.84, .10, 7.60, 7.635)], 5); s2 = [prof[i] for i in (0, 5, 10, 15, 20)]
    A += [loft([sec(*p, 32) for p in prof], M['carcasa']), T.caja('a', (.02, .30, .012), (-1.3, 0, 7.75), .004, 2, M['carcasa'])] + [T.caja('a', (.26, .006, .02), (-1.42, y, 7.75 - abs(y) * .16), .002, 1, M['carcasa']) for y in np.linspace(-.1, .1, 7)]
    B += [loft([sec(*p, 8) for p in s2])]
    # difusor: vidrio curvado con la lámpara marcada
    vid = lambda n, k: loft([[(-1.52 + (.225 * c) * math.cos(a), .125 * c * math.sin(a), 7.588 - .085 * s) for a in np.arange(n) / n * 2 * PI] for c, s in [(math.cos(t), math.sin(t)) for t in np.linspace(0, 1.35, k)]])
    v = vid(28, 8); v.data.materials.append(M['vidrio']); w = vid(8, 3)
    voltea(v); voltea(w)
    return {'farola': (une(A, 'ha'), une(B, 'farola'), .42), 'farola_luz': (v, w, 1.2)}

def cil(r, h, p, eje, m, l=16): return T.cilindro('c', r, h, p, eje, l, 0, m)
def voltea(o):
    for p in o.data.polygons: p.flip()
def sincara(o):   # quita la cara de abajo, que nunca se ve
    b = bmesh.new(); b.from_mesh(o.data); b.normal_update(); bmesh.ops.delete(b, geom=[f for f in b.faces if f.normal.z < -.9], context='FACES'); b.to_mesh(o.data); b.free(); return o

def semaforo(M):
    gz, pl = M['galva'], M['negro']
    A = [tubo('a', [(0, 0, .02), (0, 0, 3.9)], [.062, .058], 32, gz), T.caja('a', (.3, .3, .03), (0, 0, .015), .006, 2, gz), giro('a', [(.066, 3.88), (.066, 3.93), (.02, 3.96), (0, 3.962)], 24, pl)]
    B = [tubo('b', [(0, 0, 0), (0, 0, 3.9), (0, 0, 3.96)], [.063, .059, .02], 8, None, (False, True)), sincara(T.caja('b', (.3, .3, .03), (0, 0, .015), 0))]
    for x in (-.11, .11):
        for y in (-.11, .11): A += [cil(.018, .03, (x, y, .042), 'Z', M['oxido'], 6)]
    A += [T.caja('a', (.66, .012, 1.25), (0, -.004, 3.3), .003, 2, pl), marco(.66, 1.25, .03, (0, -.012, 3.3), M['blanco'])]; B += [T.caja('b', (.66, .014, 1.25), (0, -.004, 3.3), 0)]
    for z in (3.0, 3.3, 3.6):
        A += [T.caja('a', (.30, .17, .292), (0, -.055, z), .028, 4, pl), T.caja('a', (.018, .06, .05), (.156, -.05, z), .004, 2, pl), T.caja('a', (.018, .06, .05), (.156, -.05, z + .1), .004, 2, pl), aro(z, .104, .122, .014, M['negro'], 32)]
        A += [visera(z, .118, .124, 20, pl)]; B += [visera(z, .116, .124, 5)]
    B += [T.caja('b', (.32, .172, .9), (0, -.055, 3.3), 0)]
    for z in (2.88, 3.72): A += [T.caja('a', (.09, .1, .05), (0, .06, z), .008, 2, gz)]
    # pulsador de peatones
    A += [T.caja('a', (.11, .07, .19), (0, -.088, 1.12), .014, 3, M['amarillo']), cil(.028, .02, (0, -.126, 1.09), 'Y', M['negro'], 24), cil(.019, .03, (0, -.128, 1.09), 'Y', M['blanco'], 24), T.caja('a', (.07, .004, .045), (0, -.124, 1.165), .001, 1, M['placa'])]; B += [T.caja('b', (.11, .075, .19), (0, -.09, 1.12), 0)]
    return {'semaforo': (une(A, 'ha'), une(B, 'semaforo'), .72)}

def marco(w, h, g, p, m): return une([T.caja('m', t, tuple(np.add(p, q)), .001, 1, m) for t, q in (((w, .006, g), (0, 0, h / 2 - g / 2)), ((w, .006, g), (0, 0, -h / 2 + g / 2)), ((g, .006, h), (w / 2 - g / 2, 0, 0)), ((g, .006, h), (-w / 2 + g / 2, 0, 0)))], 'marco')
def aro(z, r0, r1, g, m, n): return malla('aro', [(r * math.cos(a), y, z + r * math.sin(a)) for r, y in ((r0, -.13), (r0, -.146), (r1, -.146), (r1, -.13)) for a in np.arange(n) / n * 2 * PI], [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(3) for i in range(n)], m)
def visera(z, r0, r1, n, m=None):
    V, F = [], []; A = np.linspace(-.5, PI + .5, n + 1)
    for a in A:
        y1 = -.19 - .13 * max(0, math.sin(a)); V += [(r * math.cos(a), y, z + r * math.sin(a)) for r, y in ((r1, -.135), (r1, y1), (r0, y1), (r0, -.135))]
    for i in range(n): F += [(i * 4 + k, i * 4 + 4 + k, i * 4 + 5 + k, i * 4 + 1 + k) for k in range(3)]
    return malla('visera', V, F, m)

def papelera(M):
    v, R = M['verde'], lambda z: .185 + (z - .2) * .055; c = lambda z: (0, 0, z)
    A = [tubo('a', [c(.2), c(.94)], [R(.2), R(.94)], 48, v, (True, False)), tubo('a', [c(.93), c(.36)], [R(.94) - .008, R(.36) - .008], 48, M['bolsa'], (False, True)), malla('t', *toro(R(.94), .013, .945, 48, 10), v), malla('t', *toro(R(.2), .01, .205, 48, 8), v)]
    n, V, F = 30, [], []        # perforaciones: discos oscuros sobre la chapa
    for j, z in enumerate(np.arange(.29, .83, .034)):
        for i in range(n):
            a0 = (i + .5 * (j % 2)) / n * 2 * PI; b = len(V); r = R(z) + .0012; V += [((r) * math.cos(a0 + math.cos(t) * .0095 / r), r * math.sin(a0 + math.cos(t) * .0095 / r), z + math.sin(t) * .0095) for t in np.arange(8) / 8 * 2 * PI]; F.append(tuple(range(b, b + 8)))
    A += [malla('h', V, F, M['agujero'])]
    A += [tubo('a', [(0, .262, 0), (0, .262, 1.12)], [.03, .03], 24, v), giro('a', [(.036, 1.11), (.036, 1.13), (.02, 1.15), (0, 1.152)], 24, v, (0, .262, 0)), giro('a', [(.075, 0), (.075, .012), (.036, .03), (.031, .06)], 24, v, (0, .262, 0))]
    for z in (.42, .84): A += [T.caja('a', (.1, .05, .045), (0, .225, z), .006, 2, v), cil(.009, .012, (.036, .2, z), 'Y', M['galva2'], 6)]
    A += [T.caja('a', (.17, .004, .11), (0, -R(.7) - .004, .64), .001, 1, M['placa'])]
    B = [tubo('b', [c(.2), c(.94)], [R(.2) + .002, R(.94) + .004], 14, None, (True, False)), tubo('b', [c(.94), c(.95)], [R(.94) + .012, R(.94) - .012], 14, None, (False, False)), tubo('b', [c(.95), c(.36)], [R(.94) - .012, R(.36) - .01], 10, None, (False, True)),
         tubo('b', [(0, .262, 0), (0, .262, 1.12), (0, .262, 1.15)], [.032, .032, .018], 6, None), T.caja('b', (.1, .06, .045), (0, .225, .84), 0), T.caja('b', (.1, .06, .045), (0, .225, .42), 0)]
    return {'papelera': (une(A, 'ha'), une(B, 'papelera'), 1.0)}
def toro(R, r, z, n, m): return [((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), z + r * math.sin(b)) for a in np.arange(n) / n * 2 * PI for b in np.arange(m) / m * 2 * PI], [(i * m + k, ((i + 1) % n) * m + k, ((i + 1) % n) * m + (k + 1) % m, i * m + (k + 1) % m) for i in range(n) for k in range(m)]

def banco(M):
    o = {p.name: p for p in importa('modular_street_seating', ('seat', 'seat_back', 'back_support_l', 'back_support_r', 'legs_double', 'crossbar'))}; cx = -1.16
    g = o.pop('legs_double'); L = list(o.values()); coloca(L, Matrix.Translation((-cx, 0, 0)))
    pies = [copia(g, 'p'), g]
    for q, x in zip(pies, (-.79, .79)): coloca([q], Matrix.Translation((x, 0, 0)))
    ap = [o['back_support_l'], o['back_support_r']]
    for q, x in zip(ap, (.79, -.79)): P = np.array([v.co for v in q.data.vertices]); coloca([q], Matrix.Translation((x - (P[:, 0].min() + P[:, 0].max()) / 2, 0, 0)))
    A = [o['seat'], o['seat_back'], o['crossbar'], *pies, *ap]
    # el asiento de la escena mira a -Y: respaldo en +Y, como el original
    B = [cajas(o['seat'], 'b'), cajas(o['seat_back'], 'b'), cajas(o['crossbar'], 'b')] + [reduce_(limpia(copia(q, 'b')), n) for q, n in [(p, 60) for p in pies] + [(p, 40) for p in ap]]
    A = une(A, 'ha'); B = une(B, 'banco'); s = Matrix.Diagonal((.93, .93, .97, 1)); coloca([A, B], s); return {'banco': (A, B, .85)}

def bolardo(M):
    p = [(.085, 0), (.085, .03), (.062, .05), (.055, .09), (.052, .72), (.06, .735), (.06, .765), (.05, .78), (.05, .80), (.064, .83), (.068, .87), (.055, .92), (.03, .945), (0, .95)]
    A = [giro('a', p, 32, M['fundicion']), giro('a', [(.0535, .6), (.0535, .68)], 32, M['blanco'])]
    B = [giro('b', [(.086, 0), (.06, .06), (.053, .72), (.062, .75), (.05, .79), (.068, .85), (.055, .92), (0, .95)], 9)]
    return {'bolardo': (une(A, 'ha'), une(B, 'bolardo'), 1.0)}

def hidrante(M):
    L = importa('fire_hydrant', ('fire_hydrant', 'fire_hydrant_cap_01', 'fire_hydrant_cap_02', 'fire_hydrant_cap_03')); apoya(L)
    B = [reduce_(limpia(copia(o, 'b')), n) for o, n in zip(sorted(L, key=lambda o: o.name), (430, 70, 45, 45))]
    return {'hidrante': (une(L, 'ha'), une(B, 'hidrante'), 1.0)}

def aire(M):
    L = importa('exterior_aircon_unit', ('exterior_aircon_unit',)); P = [np.array(q[0]) for q in piezas(L[0])]; o = L[0]
    # solo el aparato: fuera la escuadra de pared y los tubos que cuelgan por debajo de la carcasa
    big = max(P, key=lambda p: np.prod(p.max(0) - p.min(0))); lo, hi = big.min(0) - .02, big.max(0) + .02
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z < lo[2] or v.co.y > hi[1] or v.co.y < lo[1] - .05], context='VERTS'); b.to_mesh(o.data); b.free(); apoya(L)
    Q = np.array([v.co for v in o.data.vertices]); s, h = Q.max(0) - Q.min(0), .045; coloca(L, Matrix.Translation((0, 0, h))); print('aire', np.round(s, 2))
    A = L + [T.caja('a', (.05, .44, h), (x, 0, h / 2), .004, 2, M['galva']) for x in (-.27, .27)]
    y0 = Q[:, 1].min(); B = [T.caja('b', (big[:, 0].max() - big[:, 0].min(), big[:, 1].max() - big[:, 1].min(), s[2]), (0, 0, h + s[2] / 2), 0)] + [sincara(T.caja('b', (.05, .44, h), (x, 0, h / 2), 0)) for x in (-.27, .27)]
    return {'aire': (une(A, 'ha'), une(B, 'aire'), 1.0)}

def terraza(M):
    o = {p.name.split('_')[-2] + p.name.split('_')[-1]: p for p in importa('outdoor_table_chair_set_01')}; si = o['chair01']; me = next(v for k, v in o.items() if 'table' in k); r = {}
    bpy.data.objects.remove(o['chair02']); apoya([si]); apoya([me])
    # de qué lado queda el respaldo: la silla del juego mira a +Z, que aquí es -Y
    V = np.array([v.co for v in si.data.vertices]); al = V[V[:, 2] > V[:, 2].max() * .85].mean(0); ang = math.atan2(al[1], al[0]); print('respaldo hacia', round(math.degrees(ang))); coloca([si], Matrix.Rotation(PI / 2 - round(ang / (PI / 2)) * PI / 2, 4, 'Z'))
    for n, q, e in (('silla', si, .95), ('mesa', me, .95)): r[n] = (q, cajas(q, n, .13 if n == 'silla' else .12, .004, 14), e)
    return r

def jardinera(M):
    L = importa('planter_box_01'); apoya(L); s = Matrix.Diagonal((1.15, 1.05, 1.2, 1)); coloca(L, s); Q = np.array([v.co for v in L[0].data.vertices]); w, d, h = (Q.max(0) - Q.min(0)); g = .04
    n, V = 14, []; rng = np.random.default_rng(4)
    for j in range(n):
        for i in range(n): x, y = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1; V.append((x * (w / 2 - g), y * (d / 2 - g), h * .84 + .035 * (1 - x * x) * (1 - y * y) + rng.uniform(-.008, .008)))
    A = L + [malla('t', V, [(j * n + i, j * n + i + 1, j * n + n + i + 1, j * n + n + i) for j in range(n - 1) for i in range(n - 1)], M['tierra'])]
    f = lambda ww, dd, z: [(-ww / 2, -dd / 2, z), (ww / 2, -dd / 2, z), (ww / 2, dd / 2, z), (-ww / 2, dd / 2, z)]; V = f(w, d, 0) + f(w, d, h) + f(w - 2 * g, d - 2 * g, h) + f(w - 2 * g, d - 2 * g, h * .86)
    B = malla('b', V, [(k * 4 + i, k * 4 + (i + 1) % 4, k * 4 + 4 + (i + 1) % 4, k * 4 + 4 + i) for k in range(3) for i in range(4)] + [(12, 13, 14, 15)], liso=False)
    return {'jardinera': (une(A, 'ha'), une([B], 'jardinera'), .85)}

def main(pasos):
    T.nueva(); m = T.material; W = (.30, .31, .31)
    M = dict(galva=m('galva', (.40, .415, .42), .42, .75, .15, .55, .5, (.5, .51, .51), .004, .25), galva2=m('galva2', (.33, .345, .35), .5, .7, .5, .6, .5, grano=.004), oxido=m('oxido', (.16, .085, .045), .85, .2, .2, .5, 0),
             carcasa=m('carcasa', (.36, .375, .38), .5, .1, .25, .5, 0), vidrio=m('vidrio', (.80, .79, .72), .22, 0, 0, .15, 0), negro=m('negro', (.022, .024, .026), .55, 0, .35, .30, 0, (.10, .10, .10), .003), blanco=m('blanco', (.62, .62, .58), .5, 0, .1, .4, 0),
             placa=m('placa', (.50, .48, .36), .5, 0, .2, .3, 0), amarillo=m('amarillo', (.52, .30, .03), .5, 0, .4, .4, 0, (.2, .13, .04)), verde=m('verde', (.030, .033, .036), .42, .1, .55, .45, .25, (.12, .11, .10), .004), bolsa=m('bolsa', (.012, .012, .013), .45, 0, 0, .2, 0, rel=.4, grano=.02),
             agujero=m('agujero', (.004, .005, .004), .9, 0, 0, 0, 0), fundicion=m('fundicion', (.020, .024, .023), .48, .3, .6, .45, .3, (.13, .10, .08), .006, .3), tierra=m('tierra', (.045, .030, .020), .95, 0, 0, .3, 0, rel=1.0, grano=.06))
    P = {}
    for f in (farola, semaforo, papelera, banco, bolardo, hidrante, aire, terraza, jardinera): P.update(f(M))
    N = list(P); altos, bajos, sep = [], [], {}
    for i, n in enumerate(N):
        a, b, e = P[n]; limpia(b); sep[n] = i * 3.0; coloca([a, b], Matrix.Translation((sep[n], 0, 0)))
        T.activar(b); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False) if n not in ('papelera', 'farola_luz', 'semaforo') else None; bpy.ops.object.mode_set(mode='OBJECT')
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50)); T.desplegar(b, .002)
        # escala propia: un poste de farola no merece los mismos píxeles que una papelera
        ar = sum(p.area for p in b.data.polygons); uv = b.data.uv_layers.active.data; X = np.empty(len(uv) * 2, np.float32); uv.foreach_get('uv', X); X = X.reshape(-1, 2); au = 0
        for p in b.data.polygons: q = X[list(p.loop_indices)]; r = np.roll(q, -1, 0); au += abs((q[:, 0] * r[:, 1] - r[:, 0] * q[:, 1]).sum()) / 2
        uv.foreach_set('uv', (X * math.sqrt(ar / au) * e).ravel()); g = b.vertex_groups.new(name=n); g.add(range(len(b.data.vertices)), 1, 'REPLACE'); print(n, sum(len(p.vertices) - 2 for p in b.data.polygons), 'tris; detallada', len(a.data.polygons), np.round(np.array(b.dimensions), 2)); altos.append(a); bajos.append(b)
    for o in altos: unico(o)
    alto, bajo = unico(T.unir(altos, 'alto')), T.unir(bajos, 'bajo')
    T.activar(bajo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.0025); bpy.ops.object.mode_set(mode='OBJECT')
    if 'horno' in pasos or 'prueba' in pasos:
        T.hornear(bajo, 'mob', 2048 if 'horno' in pasos else 512, alto, .022, 86); f = lambda k: os.path.join(T.SAL, f'mob_{k}.jpg')
        a = Image.open(f('nor')).convert('RGB'); a.save(f('nor'), quality=80); a = Image.open(f('orm')).convert('RGB'); a.resize((1024, 1024) if a.width > 1024 else a.size, Image.LANCZOS).save(f('orm'), quality=82, subsampling=0)
    if 'ver' in pasos: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PH, 'mob.blend'))
    limpia(bajo); bpy.data.objects.remove(alto); S = []
    for n in N:
        c = copia(bajo, n); k = c.vertex_groups[n].index; b = bmesh.new(); b.from_mesh(c.data); d = b.verts.layers.deform.active; bmesh.ops.delete(b, geom=[v for v in b.verts if k not in v[d]], context='VERTS'); b.to_mesh(c.data); b.free()
        c.vertex_groups.clear(); coloca([c], Matrix.Translation((-sep[n], 0, 0))); S.append(c)
        c.data.validate()
    bpy.data.objects.remove(bajo); T.exportar(S, 'mob')

if __name__ == '__main__': main(sys.argv[1:] or ['horno'])
