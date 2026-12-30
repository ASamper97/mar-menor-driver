"""Coches del tráfico y aparcados. Uso: python coches.py UTIL [BERLINA TODO ...]  (Blender como módulo + meshoptimizer, scikit-image, opencv)
La carrocería sale de coches_forma.py/coches_tipos.py; aquí se recortan lunas, faros y bocas por su contorno, se montan
en Blender ruedas, interior, retrovisores y tiradores, y se dibuja en metros la lámina de relieve (juntas, pliegues).
Salida: assets/models/coche_<tipo>.glb con las piezas `cuerpo`, `rueda` (derecha, centrada) y `lejos` (aparcado), y
coche_<tipo>.jpg (R, G relieve tangente; B oclusión y juntas). El atributo _mat de cada vértice es su material."""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, cv2
import taller, coches_tipos
from coches_forma import *

PINTURA, PLAST, NEGRO, GOMA, LUNA, LUNAT, LENTE, FARO, DRL, PILOTO, PILUZ, AMBAR, MARCHA, CROMO, TELA, NEUM, LLANTA, BAJOS, MATRI, SOMBRA, ESPEJO, REJA, DISCO, MOLDE = range(24)
AW, AH, PAD = 2048, 1024, 6
E3 = np.eye(3)

class Lamina:
    """reparto de las vistas (costado, planta, frente, zaga) en la lámina y paso de metros a uv"""
    def __init__(s, f):
        L, W, H = f.L + .06, f.W / 2 + .04, f.H + .04; s.hf = min(H, f.par_y[0] + .22); s.k = k = min((AW - 4 * PAD) / (L + W), (AH - 34) / (H + W), (AH - 34) / (s.hf + H)); s.f = f
        s.org = {0: (PAD, PAD), 1: (PAD, 2 * PAD + H * k), 2: (3 * PAD + L * k, PAD), 3: (3 * PAD + L * k, 2 * PAD + s.hf * k)}; s.tam = {0: (L, H), 1: (L, W), 2: (W, s.hf), 3: (W, H)}
    def uv(s, vista, P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; L2 = s.f.L / 2 + .03; out = np.zeros((len(P), 2))
        for v, (a, b) in {0: (z + L2, s.f.H + .04 - y), 1: (z + L2, x), 2: (x, s.hf - y), 3: (x, s.f.H + .04 - y)}.items():
            m = vista == v; out[m, 0] = (s.org[v][0] + a[m] * s.k) / AW; out[m, 1] = (s.org[v][1] + b[m] * s.k) / AH
        out[vista > 3] = ((PAD + 8) / AW, (AH - 8) / AH); return out
    def pixeles(s, v):
        (x0, y0), (w, h) = s.org[v], s.tam[v]; i0, j0, i1, j1 = int(x0) - 3, int(y0) - 3, int(x0 + w * s.k) + 4, int(y0 + h * s.k) + 4; i0, j0 = max(0, i0), max(0, j0); i1, j1 = min(AW, i1), min(AH, j1)
        a, b = np.meshgrid((np.arange(i0, i1) + .5 - x0) / s.k, (np.arange(j0, j1) + .5 - y0) / s.k); L2 = s.f.L / 2 + .03
        return (slice(j0, j1), slice(i0, i1)), {0: (a - L2, s.f.H + .04 - b), 1: (a - L2, b), 2: (a, s.hf - b), 3: (a, s.f.H + .04 - b)}[v]

# ------------------------------------------------------------------ carrocería
def busca(f, P, d, a, b, n=40):
    """primer punto de la chapa sobre P + t·d, de fuera (t = a) hacia dentro (t = b)"""
    P = np.atleast_2d(P).astype(float); d = np.array(d, float); t0, t1 = np.full(len(P), a, float), np.full(len(P), b, float)
    ts = np.linspace(a, b, 60); g = np.stack([f.F(P + d * t) for t in ts]); i = np.argmax(g < 0, 0); i = np.maximum(i, 1); t0, t1 = ts[i - 1].copy(), ts[i].copy()
    for _ in range(18): m = (t0 + t1) / 2; k = f.F(P + d * m[:, None]) < 0; t1 = np.where(k, m, t1); t0 = np.where(k, t0, m)
    return P + d * t1[:, None]

def contornos(f):
    """campos (negativo dentro) de cada hueco, en función de la posición"""
    zf, zr = f.morro(.55), f.zaga(.55); dlo = rpoly(f.dlo); faro, pil = rpoly(f.faro), rpoly(f.piloto)
    sf = lambda P: P[:, 0] + (zf - P[:, 2]); sr = lambda P: P[:, 0] + (P[:, 2] - zr)
    C = dict(dlo=lambda P: dseg(P[:, 2], P[:, 1], dlo, True), faro=lambda P: dseg(sf(P), P[:, 1], faro, True), piloto=lambda P: dseg(sr(P), P[:, 1], pil, True))
    def ventana(y0, y1, m, r, rec):  # luna delantera o trasera: sigue los montantes
        return lambda P: smax(smax((np.abs(P[:, 0]) - f.ancho_h(P[:, 1], P[:, 2]) + m) * .95, P[:, 1] - y1 + rec * P[:, 0] ** 2, r), y0 - P[:, 1] - rec * .6 * P[:, 0] ** 2, r)
    C['par'] = ventana(*f.par_y, f.par_m, .05, .04); C['lun'] = ventana(*f.lun_y, f.lun_m, .05, .04)
    C['div'] = lambda P: np.min([np.abs(P[:, 2] - (a + (b - a) * (P[:, 1] - f.dlo[0][1]) / .4)) - w for a, b, w in f.div], 0) if f.div else np.full(len(P), 1.)
    C['bocas'] = [(t, (lambda q: lambda P: dseg(P[:, 0], P[:, 1], q, True))(rpoly(p))) for t, p in f.bocas]; return C

def carroceria(f):
    M = base(f, .0115); C = contornos(f)
    def geo():
        c = M.V[M.T]; n = np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]); return c.mean(1), n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
    def region(mat, campo, puerta=None, desde=(PINTURA,)):
        c, n = geo(); sel = np.isin(M.mat, desde)
        if puerta is not None: sel &= puerta(c, n)
        d = cortar(M, campo(M.V), sel); M.mat[d] = mat
    ab = lambda P: (np.abs(P[:, 0]), P[:, 1], P[:, 2])
    # vista de cada zona: por la cara del campo que manda, para que los cortes de uv caigan en el centro de los cantos
    cab = lambda P: f.cabina(*ab(P)) - f.cuerpo(*ab(P))
    d = cortar(M, cab(M.V)); en_cab = d.copy(); M.vis[:] = np.where(en_cab, 10, 0)
    def ext(P): a, t, m, r, b = f.lados(*ab(P)); return np.maximum(a, t) - np.maximum(m, r)
    d = cortar(M, ext(M.V), M.vis == 0); M.vis[d] = np.where(M.V[M.T[d]].mean(1)[:, 2] > 0, 2, 3)
    d = cortar(M, (lambda a, t, *_: a - t)(*f.lados(*ab(M.V))), M.vis == 0); M.vis[d] = 1
    def tras(P): a, q, r, t = f.habit(*ab(P)); return np.maximum(np.maximum(a, q), t) - r
    if not f.p.get('luneta_planta'): d = cortar(M, tras(M.V), M.vis == 10); M.vis[d] = 3
    def lat(P): a, q, r, t = f.habit(*ab(P)); return np.maximum(np.maximum(q, r), t) - a
    d = cortar(M, lat(M.V), M.vis == 10); M.vis[d] = 0; M.vis[M.vis == 10] = 1
    # pasos de rueda: se quita la chapa de dentro
    for zc in f.ejes: 
        c, n = geo(); d = cortar(M, np.hypot(M.V[:, 2] - zc, M.V[:, 1] - f.R - .01) - f.Ra, c[:, 0] > f.W / 2 - .22); M.T, M.mat, M.vis = M.T[~d], M.mat[~d], M.vis[~d]
    lado = lambda c, n: (n[:, 0] > .45) & (c[:, 1] > f.dlo[0][1] - .12)
    region(NEGRO, lambda P: C['dlo'](P) - .015, lado); region(LUNAT, C['dlo'], lado, (NEGRO,))
    region(NEGRO, C['div'], lado, (LUNAT,)); zb = f.div[0][0] if f.div else -9
    c, n = geo(); M.mat[(M.mat == LUNAT) & (c[:, 2] > zb)] = LUNA
    dela = lambda c, n: (n[:, 2] > .15) & (c[:, 1] > f.par_y[0] - .2) & (c[:, 2] < f.parab(f.par_y[0]) + .1)
    region(PLAST, lambda P: np.maximum(C['par'](P) - .05, np.maximum(f.par_y[0] + .02 - .1 - P[:, 1], P[:, 1] - f.par_y[0] - .012)), dela)
    region(NEGRO, lambda P: C['par'](P) - .012, dela); region(LUNA, lambda P: C['par'](P) + .012, dela, (NEGRO,))
    detr = lambda c, n: (n[:, 2] < -.12) & (c[:, 1] > f.lun_y[0] - .1)
    region(NEGRO, lambda P: C['lun'](P) - .008, detr); region(LUNAT, lambda P: C['lun'](P) + .016, detr, (NEGRO,))
    fr = lambda c, n: c[:, 2] > f.ejes[0] + .12; re = lambda c, n: c[:, 2] < f.ejes[1] - .12
    region(NEGRO, lambda P: C['faro'](P) - .006, fr); region(LENTE, C['faro'], fr, (NEGRO,))
    region(NEGRO, lambda P: C['piloto'](P) - .005, re); region(PILOTO, C['piloto'], re, (NEGRO,))
    ys = [p[1] for p in f.piloto]; yb, yt = min(ys), max(ys); xi = f.piloto[0][0]; zr = f.zaga(.55); h = yt - yb
    if h < .3:
        region(PILUZ, lambda P: np.maximum(C['piloto'](P) + .012, np.abs(C['piloto'](P) + .022) - .009), re, (PILOTO,))
        region(MARCHA, lambda P: np.maximum(np.abs(P[:, 1] - yb - h * .5) - h * .13, np.abs(P[:, 0] - xi - .13) - .055), re, (PILOTO,)); region(AMBAR, lambda P: np.maximum(np.abs(P[:, 1] - yb - h * .5) - h * .13, np.abs(P[:, 0] - xi - .245) - .055), re, (PILOTO,))
    else:
        for m, a, b in ((PILUZ, .70, .97), (AMBAR, .42, .64), (MARCHA, .20, .37)): region(m, lambda P: np.maximum(C['piloto'](P) + .008, np.maximum(yb + a * h - P[:, 1], P[:, 1] - yb - b * h)), re, (PILOTO,))
    for t, q in C['bocas']:
        if t in 'cp': region(CROMO if t == 'c' else NEGRO, lambda P: q(P) - .016, fr)
        else: region(PLAST, lambda P: q(P) - (.03 if t == 'f' else .008), fr)
        region(REJA, q, fr, (CROMO, NEGRO, PLAST))
    # bajos y taloneras de plástico
    tal = f.talon; plas = f.p.get('plastico')
    region(PLAST, lambda P: P[:, 1] - tal - .05 * paso(f.ejes[0] + .3, f.L / 2, np.abs(P[:, 2])), None)
    if plas:
        region(PLAST, lambda P: np.minimum(np.min([np.hypot(P[:, 2] - z, P[:, 1] - f.R - .01) for z in f.ejes], 0) - f.Ra - .055, P[:, 1] - plas - .10 * paso(f.ejes[0] + .2, f.L / 2 - .1, np.abs(P[:, 2]))), None)
    dif = rpoly([(-.1, f.talon - .1), (.70, f.talon - .1, .02), (.66, f.talon + .13, .06), (-.1, f.talon + .13)])
    region(PLAST, lambda P: dseg(P[:, 0], P[:, 1], dif, True), re); cat = rpoly([(.60, f.talon + .150, .01), (.77, f.talon + .150, .01), (.77, f.talon + .182, .01), (.60, f.talon + .182, .01)]); region(PILOTO, lambda P: dseg(P[:, 0], P[:, 1], cat, True), re)
    if f.p.get('van'): region(NEGRO, lambda P: P[:, 0] - .055, detr, (LUNAT,))
    c, n = geo(); M.mat[np.isin(M.mat, (PINTURA, PLAST)) & (n[:, 1] < -.6) & (c[:, 1] < tal + .1)] = BAJOS
    ac = f.p.get('accesorio'); 
    if ac: ac(f, region, C)
    limpiar(M); return M, C

# ------------------------------------------------------------------ piezas sueltas
class Lote:
    """acumula piezas (posición, normal, uv, material); espejo = repetir en el otro costado"""
    def __init__(s): s.V, s.N, s.U, s.T, s.M, s.n = [], [], [], [], [], 0
    def pon(s, V, N, T, mat, uv=None, espejo=False):
        V, N, T = np.asarray(V, float), np.asarray(N, float), np.asarray(T, int); mat = np.full(len(V), mat) if np.isscalar(mat) else mat; uv = np.tile([[(PAD + 8) / AW, (AH - 8) / AH]], (len(V), 1)) if uv is None else uv
        s.V.append(V); s.N.append(N); s.U.append(uv); s.T.append(T + s.n); s.M.append(mat); s.n += len(V)
        if espejo: s.pon(V * [-1, 1, 1], N * [-1, 1, 1], T[:, ::-1], mat, uv)
    def tri(s): return sum(len(t) for t in s.T)
    def malla(s): return [np.concatenate(a) for a in (s.V, s.N, s.U, s.T, s.M)]

def de_blender(o, liso=40):
    """objeto de Blender → (V, N, T) en ejes del juego, con normales por esquina"""
    taller.aplicar(o); bpy.ops.object.shade_smooth_by_angle(angle=np.radians(liso)); taller.aplicar(o); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); m = o.data; m.calc_loop_triangles(); L = np.array([t.loops[:] for t in m.loop_triangles]); vi = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', vi)
    V = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', V); V = V.reshape(-1, 3)[vi]; N = np.array([n.vector[:] for n in m.corner_normals]); k = np.round(np.hstack([V, N]) * 1e4).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True)
    V, N, T = V[i], N[i], inv.ravel()[L]; bpy.data.objects.remove(o); return V[:, [0, 2, 1]] * [1, 1, -1], N[:, [0, 2, 1]] * [1, 1, -1], T

def caja(tam, pos, bis=.02, seg=2, fn=None, giro=0, liso=50):
    """caja biselada (x, y, z del juego) deformada por fn(V) antes de biselar"""
    o = taller.caja('c', (tam[0], tam[2], tam[1]), (0, 0, 0), 0)
    if fn:
        for v in o.data.vertices: q = fn(np.array([v.co.x, v.co.z, -v.co.y])); v.co = (q[0], -q[2], q[1])
    if bis: taller.biselar(o, bis, seg)
    V, N, T = de_blender(o, liso); c, s = np.cos(giro), np.sin(giro); R = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); return V @ R.T + pos, N @ R.T, T

def torno(perfil, n, mats, eje0=0.0):
    """revolución alrededor de x: perfil [(r, x)], un material por banda"""
    out = []; a = np.arange(n + 1) / n * 2 * np.pi + eje0; P = np.array(perfil, float)
    d = np.diff(P, axis=0); nb = np.stack([d[:, 1], -d[:, 0]], 1); nb /= np.linalg.norm(nb, axis=1, keepdims=True) + 1e-9
    for i, m in enumerate(mats):
        ns = []
        for j, q in ((i, i - 1), (i + 1, i + 1)):
            v = nb[i].copy()
            if 0 <= q < len(nb) and mats[q] == m and nb[q] @ nb[i] > .5: v = v + nb[q]
            ns.append(v / np.linalg.norm(v))
        V, N = [], []
        for (r, x), (nr, nx) in zip(P[i:i + 2], ns): V.append(np.stack([np.full(n + 1, x), np.sin(a) * r, np.cos(a) * r], 1)); N.append(np.stack([np.full(n + 1, nx), np.sin(a) * nr, np.cos(a) * nr], 1))
        k = np.arange(n); T = np.vstack([np.stack([k, k + n + 1, k + 1], 1), np.stack([k + 1, k + n + 1, k + n + 2], 1)]); V = np.vstack(V)
        ar = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1) > 1e-8; out.append((V, np.vstack(N), T[ar], m))
    return out

def orienta(V, N, T): # triángulos acordes con sus normales
    g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); m = np.sum(g * N[T].mean(1), 1) < 0; T = T.copy(); T[m] = T[m][:, ::-1]; return T

def rueda(R, w, tipo, lod):
    """rueda derecha (cara vista en +x) centrada en su eje"""
    L = Lote(); n = 24 if lod else 12; h = w / 2; r0 = R * .685; pon = lambda ps: [L.pon(V, N, orienta(V, N, T), m) for V, N, T, m in ps]
    if not lod:
        pon(torno([(R, -h), (R, h - .012), (r0, h)], n, [NEUM, NEUM])); pon(torno([(r0, h - .004), (0, h - .02)], n, [LLANTA if tipo == 'tapa' else DISCO])); k = 0 if tipo == 'tapa' else 5
        for i in range(k): a = i / k * 2 * np.pi; c, s = np.cos(a), np.sin(a); q = np.array([(.05, -.05), (.05, .05), (r0 * .98, .034), (r0 * .98, -.034)]); V = np.stack([np.full(4, h + .001), q[:, 0] * s + q[:, 1] * c, q[:, 0] * c - q[:, 1] * s], 1); N = np.tile([[1., 0, 0]], (4, 1)); T = np.array([[0, 1, 2], [0, 2, 3]]); L.pon(V, N, orienta(V, N, T), LLANTA)
        return L
    pon(torno([(R * .975, -h + .004), (R, -h + .025), (R, h - .025), (R * .975, h - .004), (R * .83, h + .005), (r0, h - .007)], n, [NEUM] * 5))
    al = LLANTA; pon(torno([(r0 * 1.005, h - .008), (r0 * .955, h - .012), (r0 * .90, h - .06), (r0 * .89, -.035)], n, [al, al, BAJOS]))
    if tipo == 'tapa':  # tapacubos: disco abombado con ranuras
        pon(torno([(r0 * .95, h - .016), (r0 * .80, h - .006), (r0 * .45, h + .004), (0, h + .008)], n, [al] * 3))
        for i in range(9):
            a = i / 9 * 2 * np.pi; q = np.array([(.50, -.13), (.80, -.10), (.80, .10), (.50, .13)]); V = np.stack([[h + .0062, h - .001, h - .001, h + .0062], q[:, 0] * r0 * np.sin(a + q[:, 1]), q[:, 0] * r0 * np.cos(a + q[:, 1])], 1); N = np.tile([[1., 0, 0]], (4, 1)); L.pon(V, N, orienta(V, N, np.array([[0, 1, 2], [0, 2, 3]])), BAJOS)
        return L
    pon(torno([(r0 * .91, -.03), (0, -.03)], n, [BAJOS])); pon(torno([(R * .47, -.012), (R * .19, -.012)], 16, [DISCO]))
    k, dob, w0, w1 = (5, (-1, 1), .019, .015) if tipo == 'y5' else (10, (0,), .017, .012)
    for i in range(k):
        for o in dob:
            a = i / k * 2 * np.pi; sec = [(.045, h - .035, w0), (r0 * .5, h - .018, (w0 + w1) / 2), (r0 * .95, h - .022, w1)]; V, N = [], []; F = []
            for r, x, q in sec:
                off = o * (r * .20 + .010); 
                for t, dx, nz in ((-q, -.035, -.8), (-q * .72, 0, -.45), (q * .72, 0, .45), (q, -.035, .8)): V.append((x + dx, r, off + t)); N.append((.8 if dx == 0 else .25, 0, nz))
            for j in range(2):
                for e in range(3): p = j * 4 + e; F += [(p, p + 1, p + 5), (p, p + 5, p + 4)]
            V, N = np.array(V), np.array(N, float); N /= np.linalg.norm(N, axis=1, keepdims=True); c, s = np.cos(a), np.sin(a); G = np.array([[1, 0, 0], [0, c, -s], [0, s, c]]); V, N = V @ G.T, N @ G.T; L.pon(V, N, orienta(V, N, np.array(F)), al)
    pon(torno([(r0 * .26, h - .055), (r0 * .22, h - .026), (0, h - .020)], 12, [al, al])); return L

def tiraje(f, pts, ancho, alto, mat, L, nseg=1):
    """tira pegada a la chapa (escobillas, barras): sección triangular"""
    P = np.array(pts, float); N = f.normal(P); V, NN, F = [], [], []
    for i in range(len(P)):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; b = np.cross(N[i], t); b /= np.linalg.norm(b)
        for q, h in ((-1, 0), (0, 1), (1, 0)): V.append(P[i] + b * q * ancho / 2 + N[i] * (alto * h)); NN.append(b * q * .8 + N[i] * (.3 + h))
    for i in range(len(P) - 1):
        for e in (0, 1): p = i * 3 + e; F += [(p, p + 1, p + 4), (p, p + 4, p + 3)]
    V, NN = np.array(V), np.array(NN); NN /= np.linalg.norm(NN, axis=1, keepdims=True); L.pon(V, NN, orienta(V, NN, np.array(F)), mat)

def hundir(L, lam, V, N, T, vista, vec, fondo, canto):
    """hueco: baja el parche según vec, con paredes en el contorno"""
    uu, ii = np.unique(T, return_inverse=True); T2 = ii.reshape(-1, 3); P, Q = V[uu], N[uu]; vec = np.broadcast_to(np.asarray(vec, float), P.shape); D = P + vec; L.pon(D, Q, T2, fondo, lam.uv(np.full(len(D), vista), D))
    B = bordes(P, T2); B = B[~((P[B[:, 0], 0] < 1e-5) & (P[B[:, 1], 0] < 1e-5))]
    if len(B):
        a, b = P[B[:, 0]], P[B[:, 1]]; va, vb = vec[B[:, 0]], vec[B[:, 1]]; n = np.cross(b - a, va + vb); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; k = len(B); W = np.vstack([a, b, b + vb, a + va]); i = np.arange(k); L.pon(W, np.tile(n, (4, 1)), np.vstack([np.stack([i, i + 3 * k, i + k], 1), np.stack([i + k, i + 3 * k, i + 2 * k], 1)]), canto)

def montar(f, M, C, lam, lod):
    """cuerpo completo sin ruedas; lod 1 cercano, 0 aparcado"""
    p = f.p; N = f.normal(M.V); L = Lote(); obj = f.p.get('tri', (1290, 580))[1 - lod]
    V, NN, T, mat, vis = simplificar(M, N, obj, w=.12 if lod else .06, err=.03 if lod else .08); V[V[:, 0] < 2e-4, 0] = 0
    NN[V[:, 0] == 0, 0] = 0; NN /= np.linalg.norm(NN, axis=1, keepdims=True)
    fx = np.zeros(len(V), int); fx[T.ravel()] = np.repeat(vis, 3); mv = np.zeros(len(V), int); mv[T.ravel()] = np.repeat(mat, 3); uv = lam.uv(fx, V)
    trans = np.isin(mat, (LENTE, LUNA, LUNAT)); hueco = mat == REJA if lod else np.zeros(len(mat), bool); G = Lote()  # lo transparente va al final
    def saca(dest, m, mm=None):
        if not m.any(): return
        uu, ii = np.unique(T[m], return_inverse=True); dest.pon(V[uu], NN[uu], ii.reshape(-1, 3), mv[uu] if mm is None else mm, uv[uu], True)
    saca(L, ~trans & ~hueco)
    if lod:
        H = Lote()
        for t, b in f.bocas:  # antiniebla redondo en su alojamiento
            if t != 'f': continue
            x, y = np.mean([q[:2] for q in b], 0); c = busca(f, [(x + .02, y + .005, 0)], (0, 0, 1), f.L / 2 + .1, .5)[0] - [0, 0, .030]
            for W, NW, F, m in torno([(.040, .0), (.033, .012), (0, .018)], 12, [CROMO, MARCHA]): W, NW = W[:, [2, 1, 0]] + c, NW[:, [2, 1, 0]]; H.pon(W, NW, orienta(W, NW, F), m)
        if hueco.any(): hundir(H, lam, V, NN, T[hueco], 2, (0, 0, -.035), REJA, BAJOS)
        m = mat == LENTE
        if m.any(): faro(f, H, lam, V, NN, T[m], C)
        v, n, u, t, mm = H.malla(); L.pon(v, n, t, mm, u, True)
    else: m = mat == LENTE; saca(L, m, FARO); trans &= ~m
    interior(f, L, lod); accesorios(f, L, C, lod)
    # forro de los pasos de rueda
    for zc in f.ejes:
        n = 14 if lod else 6; a = np.linspace(-.35, np.pi + .35, n + 1); r = f.Ra + .007; q = np.stack([zc + np.cos(a) * r, f.R + .01 + np.sin(a) * r], 1); q[:, 1] = np.maximum(q[:, 1], f.bajo(q[:, 0]) + .012); xe = busca(f, np.stack([np.zeros(n + 1), np.maximum(q[:, 1], f.bajo(q[:, 0]) + .03), q[:, 0]], 1), (1, 0, 0), 1.2, .3)[:, 0] - .004; xi = f.W / 2 - .34
        A = np.stack([xe, q[:, 1], q[:, 0]], 1); B = A.copy(); B[:, 0] = xi; nn = np.stack([np.zeros(n + 1), f.R - q[:, 1], zc - q[:, 0]], 1); nn /= np.linalg.norm(nn, axis=1, keepdims=True); W = np.vstack([A, B]); i = np.arange(n); F = np.vstack([np.stack([i, i + 1, i + n + 1], 1), np.stack([i + 1, i + n + 2, i + n + 1], 1)]); NW = np.vstack([nn, nn]); L.pon(W, NW, orienta(W, NW, F), BAJOS, None, True)
        W = np.vstack([B, [[xi, f.R, zc]]]); NW = np.tile([[1., 0, 0]], (len(W), 1)); L.pon(W, NW, orienta(W, NW, np.stack([i, i + 1, np.full(n, n + 1)], 1)), BAJOS, None, True)
    saca(G, trans); return L, G

def faro(f, H, lam, V, N, T, C):
    """fondo del faro: cubeta oscura con luz diurna en el borde, dos proyectores y aro"""
    B = Malla(V[np.unique(T)].copy(), np.unique(T, return_inverse=True)[1].reshape(-1, 3))
    ys = [q[1] for q in f.faro]; ym = (min(ys) + max(ys)) / 2; d = cortar(B, np.maximum(np.abs(C['faro'](B.V) + .017) - .0065, B.V[:, 1] - ym)); NB = f.normal(B.V); vec = NB * -.048; hundir(H, lam, B.V, NB, B.T, 2, vec, BAJOS, BAJOS)
    if d.any(): u, i = np.unique(B.T[d], return_inverse=True); H.pon(B.V[u] + vec[u] * .45, NB[u], i.reshape(-1, 3), DRL)
    zf = f.morro(.55); h = max(ys) - min(ys); x0 = f.faro[0][0]; yc = ym - h * .02
    for k, (s, r) in enumerate(((x0 + .17, h * .36), (x0 + .34, h * .39))):
        y = yc + (s - x0 - .25) * .10; q = busca(f, [(s, y, 0)], (0, 0, 1), f.L / 2 + .1, .5)[0]; c = q + [-.012, 0, -.045]; nq = f.normal(q[None])[0]; an = np.linspace(0, 6.283, 13)[:-1]; aro = np.stack([np.cos(an) * r * 1.12, np.sin(an) * r * 1.12, np.full(12, .006)], 1)
        while max(f.F(aro + c).max(), f.F((c + [0, 0, .03])[None])[0]) > -.007: c = c - nq * .004
        for W, NW, F, m in torno([(r * 1.10, .006), (r * .84, .002)], 12, [CROMO]) + torno([(r * .84, .002), (r * .55, .020), (0, .028)], 12, [FARO] * 2): # el eje de giro pasa de x a z
            W, NW = W[:, [2, 1, 0]] + c, NW[:, [2, 1, 0]]; H.pon(W, NW, orienta(W, NW, F), m)

def interior(f, L, lod):
    za, ya = f.asiento; b = .05 if lod else 0; hb = f.cint(0) - ya; yh = f.techoint - .10
    def asiento(x, z, w, atras=0):
        lean = lambda q: np.array([q[0] * (1 - .12 * (q[1] > 0)), q[1], q[2] - (q[1] + .3) * .30])
        L.pon(*caja((w, .60 + max(0, hb - .62), .15), (x, ya + .34, z - .10), b, 1, lean), TELA)
        if lod: L.pon(*caja((w, .15, .50), (x, ya + .02, z + .18), b, 1), TELA); 
        for q in ((0,) if w < .7 else (-.36, .36)): L.pon(*caja((.25, .17, .09), (x + q, min(yh, f.cint(0) + .235), z - .345), .035 if lod else 0, 1), TELA)
    for x in (-.37, .37): asiento(x, za, .49)
    if f.p.get('van'): h = f.H - f.bajo(0) - .25; L.pon(*caja((f.W - .24, h, .03), (0, f.bajo(0) + .06 + h / 2, za - .50), 0, 1, lambda q: np.array([q[0] * (.86 if q[1] > 0 else 1), q[1], q[2]])), PLAST)  # mampara
    if f.tras: asiento(0, f.tras + .12, 1.22, 1)
    zp = f.parab(f.par_y[0]) - .06; yt = f.par_y[0] - .035
    L.pon(*caja((f.W - .30, .22, .46), (0, yt - .13, zp - .30), .05 if lod else 0, 1, lambda q: np.array([q[0], q[1] + (q[2] > 0) * .05 * (q[1] > 0), q[2]])), TELA)
    if lod:
        L.pon(*caja((.42, .09, .22), (.37, yt - .02, zp - .42), .03, 1), TELA); yv, zv = yt - .05, zp - .66
        a = np.linspace(0, 2 * np.pi, 15)[:-1]; V, N = [], []
        for t in a:
            c = np.array([np.cos(t) * .18, np.sin(t) * .18, 0])
            for q in (0, 2.1, 4.2): V.append(c * (1 + np.cos(q) * .075) + [0, 0, np.sin(q) * .014]); N.append(c / .18 * np.cos(q) + [0, 0, np.sin(q)])
        F = [t for i in range(14) for j in range(3) for t in ((i * 3 + j, (i * 3 + 3) % 42 + j, (i * 3 + 3) % 42 + (j + 1) % 3), (i * 3 + j, (i * 3 + 3) % 42 + (j + 1) % 3, i * 3 + (j + 1) % 3))]
        g = .42; G = np.array([[1, 0, 0], [0, np.cos(g), np.sin(g)], [0, -np.sin(g), np.cos(g)]]); V, N = np.array(V) @ G.T + [.37, yv, zv], np.array(N) @ G.T; L.pon(V, N, orienta(V, N, np.array(F)), PLAST)
        L.pon(*caja((.34, .05, .02), (.37, yv, zv + .01), 0), PLAST); L.pon(*caja((.22, .06, .03), (0, f.par_y[1] - .055, f.parab(f.par_y[1]) - .10), .01, 1), PLAST)

def accesorios(f, L, C, lod):
    p = f.p; z0, y0 = f.dlo[0][0], f.dlo[0][1]
    # retrovisores: carcasa pintada, base negra y espejo
    xs = busca(f, [(0, y0 - .01, z0 - .06)], (1, 0, 0), 1.3, .3)[0, 0]; e = f.p.get('espejo', 1.0); c = np.array([xs + .125, y0 + .065 * e, z0 - .10])
    def form(q): k = .74 if q[2] > 0 else 1; a = .86 if q[0] < 0 else 1; return np.array([q[0] * k + (.01 if q[2] > 0 else 0), q[1] * k * a, q[2] - q[0] * .30 + .012])
    L.pon(*caja((.19, .135 * e, .115), c, .036 if lod else 0, 2, form), PINTURA if not p.get('van') else PLAST, None, True)
    q = np.array([(-.078, -.050 * e, 0), (.078, -.054 * e, 0), (.078, .054 * e, 0), (-.078, .050 * e, 0)]); V = q + c + np.stack([np.zeros(4), np.zeros(4), -.0585 - q[:, 0] * .30 + .012], 1); N = np.tile([[-.28, 0, -.96]], (4, 1)); L.pon(V, N, orienta(V, N, np.array([[0, 1, 2], [0, 2, 3]])), ESPEJO, None, True)
    if lod: L.pon(*caja((.12, .035, .07), (xs + .02, y0 + .012, z0 - .08), .01, 1), PLAST, None, True)
    # tiradores
    for z, y in p.get('tirador') or [(f.div[0][0] + .13, f.pliegue(f.div[0][0]) - .015), (f.div[1][0] + .02, f.pliegue(f.div[1][0]) - .015)]:
        x = busca(f, [(0, y, z)], (1, 0, 0), 1.3, .3)[0, 0]
        if lod: L.pon(*caja((.034, .026, .20), (x + .012, y, z), .010, 1), PINTURA if not p.get('van') else PLAST, None, True)
    # matrículas
    for s, y in ((1, f.mat_y[0]), (-1, f.mat_y[1])):
        a = busca(f, [(0, y + d, 0) for d in (-.055, 0, .055)] + [(.2, y, 0)], (0, 0, s), f.L / 2 + .2, .3); dz = max(s * a[:, 2]) - s * a[:3, 2]; ang = (a[2, 2] - a[0, 2]) / .11 * .8; zc = s * max(s * (a[0, 2] + ang * .055), s * a[1, 2], s * (a[2, 2] - ang * .055)) + s * .010
        V = np.array([(-s * .26, y - .055, zc - ang * .055), (s * .26, y - .055, zc - ang * .055), (s * .26, y + .055, zc + ang * .055), (-s * .26, y + .055, zc + ang * .055)]); nn = np.array([0, -ang * s, s]) / np.hypot(ang, 1); N = np.tile(nn, (4, 1)); L.pon(V, N, orienta(V, N, np.array([[0, 1, 2], [0, 2, 3]])), MATRI, np.array([(0, 1.), (1, 1), (1, 0), (0, 0)]))
        if lod: b = .012; W = V + np.array([(-s * b, -b, 0), (s * b, -b, 0), (s * b, b, 0), (-s * b, b, 0)]) - nn * .004; B = np.vstack([W, W - nn * .03]); F = np.array([[0, 1, 2], [0, 2, 3]] + [t for i in range(4) for t in ((i, i + 4, (i + 1) % 4), ((i + 1) % 4, i + 4, (i + 1) % 4 + 4))]); NN = (B - B.mean(0)); NN = NN / np.linalg.norm(NN, axis=1, keepdims=True) * .3 + nn; NN /= np.linalg.norm(NN, axis=1, keepdims=True); L.pon(B, NN, F if s > 0 else F, PLAST)
    if lod:
        # escobillas, tercera luz de freno, antena y barras del techo
        for a, b in (((.60, f.par_y[0] + .005), (-.02, f.par_y[0] + .035)), ((-.10, f.par_y[0] + .0), (-.62, f.par_y[0] + .05))): P = [(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0) for t in np.linspace(0, 1, 4)]; tiraje(f, busca(f, P, (0, 0, 1), f.L / 2, -.2) + [0, .004, .004], .02, .014, GOMA, L)
        za = f.techo.d and (f.p.get('antena') or f.luneta(f.lun_y[1]) + .22); ya = f.techo(za); ya = busca(f, [(0, 0, za)], (0, 1, 0), f.H + .1, f.H - .6)[0, 1]; p.get('van') or L.pon(*caja((.035, .055, .11), (0, ya + .022, za), .012, 1, lambda q: np.array([q[0] * (.45 if q[1] > 0 else 1), q[1], q[2] * (.5 if q[1] > 0 else 1) - (.03 if q[1] > 0 else 0)])), PINTURA)
        yh = f.mat_hueco[1] + .004; q = busca(f, [(0, yh, 0)], (0, 0, -1), f.L / 2 + .2, .3)[0]
        if not p.get('van'): L.pon(*caja((.46, .026, .03), (0, yh, q[2] - .004), .008, 1), CROMO if p.get('cromo') else NEGRO)
        if p.get('barras'):
            zs = np.linspace(f.luneta(1.45) + .25, f.parab(f.par_y[1]) - .15, 7); xb = f.ancho_h(f.techo(zs) - .06, zs) - .075; P = busca(f, np.stack([xb, np.zeros(7), zs], 1), (0, 1, 0), f.H + .2, f.H - .5); h = np.array([0, .035, .04, .04, .04, .035, 0]); P[:, 1] += h
            G = Lote(); tiraje(f, P, .035, .018, CROMO, G); v, n, u, t, m = G.malla(); L.pon(v, n, t, CROMO, None, True)
    if p.get('extra'): p['extra'](f, L, lod)

# ------------------------------------------------------------------ lámina de relieve
def lamina(f, lam, C):
    H = np.zeros((AH, AW), np.float32); B = np.ones((AH, AW), np.float32); gx, gy = np.zeros_like(H), np.zeros_like(H); k = lam.k
    def junta(sl, d, w=.0032, prof=.0036, osc=.88):
        H[sl] -= prof * np.exp(-(d / w) ** 2); B[sl] *= (1 - osc * np.exp(-(d / (w * .8)) ** 2)) * (1 - .10 * np.exp(-(d / .014) ** 2))
    def linea(sl, a, b, L, **q): junta(sl, dseg(a, b, np.array(L)), **q)
    def curvado(P, n=8): # polilínea suavizada por las esquinas
        return rpoly([(*P[0], 0)] + [(*q, .06) for q in P[1:-1]] + [(*P[-1], 0)], n)
    zf, zr = f.L / 2, -f.L / 2; dlo = rpoly(f.dlo); ys = [q[1] for q in f.faro]; yp = [q[1] for q in f.piloto]; mz, my = f.morro(.55), f.zaga(.55)
    # costado
    sl, (z, y) = lam.pixeles(0)
    for q in f.puertas: linea(sl, z, y, curvado(q))
    d = dseg(z, y, dlo, True); dentro = (z < f.puertas[0][0][0]) & (z > f.p.get('marco', f.dlo[-2][0] - .02)) & (y > f.dlo[0][1] + .015); junta(sl, np.where(dentro, np.abs(d - .036), 1), osc=.75)
    B[sl] *= 1 - .25 * np.exp(-np.maximum(d - .012, 0) / .006) * (d > .012)
    for zc in f.ejes: d = np.hypot(z - zc, y - f.R - .01) - f.Ra; H[sl] += .004 * np.exp(-((d - .010) / .007) ** 2); B[sl] *= 1 - .45 * np.exp(-np.maximum(d, 0) / .012)
    a = f.ejes[0] + f.Ra * .80; linea(sl, z, y, rpoly([(f.ejes[0] + np.sqrt(f.Ra ** 2 - .1 ** 2) - .01, f.R + .11, 0), (f.ejes[0] + f.Ra + .10, ys[0] - .06, .08), (zf - .1, ys[0] - .05, 0)])); linea(sl, z, y, rpoly([(f.ejes[1] - np.sqrt(f.Ra ** 2 - .1 ** 2) + .01, f.R + .11, 0), (f.ejes[1] - f.Ra - .08, f.porton - .02, .08), (zr, f.porton, 0)]))
    if f.deposito: zz, yy = f.deposito; linea(sl, z, y, np.vstack([(r := rpoly([(zz - .075, yy - .07, .03), (zz + .075, yy - .07, .03), (zz + .075, yy + .07, .03), (zz - .075, yy + .07, .03)])), r[:1]]), w=.0026)
    for zz, yy in f.p.get('tirador') or [(f.div[0][0] + .13, f.pliegue(f.div[0][0]) - .015), (f.div[1][0] + .02, f.pliegue(f.div[1][0]) - .015)]: e = np.hypot((z - zz) / .085, (y - yy) / .036); H[sl] -= .012 * np.clip(1 - e ** 2, 0, 1) ** 1.5; B[sl] *= 1 - .5 * np.clip(1 - e ** 2, 0, 1)
    for q in f.p.get('juntas_lado', []): linea(sl, z, y, q)
    for z0, y0, z1, y1 in f.p.get('estampado', []): e = np.maximum(np.maximum(z0 - z, z - z1), np.maximum(y0 - y, y - y1)); e = smax(np.maximum(z0 - z, z - z1), np.maximum(y0 - y, y - y1), .05); H[sl] -= .009 * paso(.012, -.012, e)
    tal = f.p.get('plastico') or f.talon; H[sl] += .003 * paso(tal + .012, tal, y); H[sl] += np.where((y < tal), .0004 * np.sin(y * 900) * 0, 0)
    # planta: capó, techo, maletero
    sl, (z, x) = lam.pixeles(1); linea(sl, z, x, [(b, a) for a, b in curvado(f.capo_x)])
    zc = f.parab(f.par_y[0]) + .02; e = np.abs(x - .42 - (z - 1.0) * -.10); H[sl] += .006 * np.exp(-(e / .03) ** 2) * paso(zc + .05, zc + .3, z) * paso(zf - .15, zf - .5, z)
    zt0, zt1 = f.luneta(f.lun_y[1]) - .02, f.parab(f.par_y[1]) - .02; xt = f.ancho_h(f.techo(z) - .05, z) - .045; ct = (z > zt0) & (z < zt1); d = np.abs(x - xt); H[sl] -= np.where(ct, .006 * np.exp(-(d / .008) ** 2), 0); B[sl] *= np.where(ct, 1 - .7 * np.exp(-(d / .006) ** 2), 1)
    if not f.p.get('luneta_planta') and not f.p.get('van'): junta(sl, np.where(x < xt, np.abs(z - zt0 - .055 - .03 * x * x), 1))
    if f.p.get('luneta_planta'): linea(sl, z, x, curvado([(f.zaga(.95) - .1, .70), (f.zaga(.95) + .02, .735), (f.luneta(f.lun_y[0]) - .06, .715), (f.luneta(f.lun_y[0]) - .035, .60), (f.luneta(f.lun_y[0]) - .035, -.1)]))
    for q in f.p.get('nervios_techo', []): H[sl] += .006 * np.exp(-((x - q) / .018) ** 2) * paso(zt0 + .15, zt0 + .25, z) * paso(zt1 - .15, zt1 - .25, z)
    # luna: el polvo queda fuera del arco de las escobillas (canal B = limpio)
    # frente
    sl, (x, y) = lam.pixeles(2); linea(sl, x, y, curvado([(-.1, f.capo_y), (f.faro[0][0] - .04, f.capo_y), (f.faro[0][0] + .12, f.capo_y - .012), (.75, max(ys) - .01)]))
    for t, p in f.bocas:
        d = dseg(x, y, rpoly(p), True); y0 = min(q[1] for q in p); n = .024 if t != 'c' else .030; fase = (y - y0) / n
        rej = .5 + .5 * np.cos(2 * np.pi * fase)
        rej = paso(.35, .85, rej)
        if t == 'r':  # panal: dos familias de barras al tresbolillo
            u, v = x / .030, (y - y0) / .017; v2 = np.floor(v); du, dv = np.abs((u + .5 * (v2 % 2)) % 1 - .5), np.abs(v % 1 - .5); rej = paso(.34, .42, np.maximum(du, dv))
        m = d < 0; H[sl] = np.where(m, .0013 * rej, H[sl]); B[sl] = np.where(m, .12 + .88 * rej, B[sl] * (1 - .35 * np.exp(-np.maximum(d, 0) / .008)))
    dm = np.maximum(np.abs(x) - .285, np.abs(y - f.mat_y[0]) - .078); H[sl] += .004 * paso(.006, -.006, dm)
    # zaga
    sl, (x, y) = lam.pixeles(3); by = f.porton; xi = f.piloto[0][0]
    if f.p.get('van'): linea(sl, x, y, [(0, by), (0, f.H)], w=.004); linea(sl, x, y, curvado([(-.1, by), (f.W / 2 - .16, by), (f.W / 2 - .115, by + .06), (f.W / 2 - .115, f.H - .16), (f.W / 2 - .18, f.H - .09), (-.1, f.H - .07)]), w=.004)
    elif f.p.get('luneta_planta'): linea(sl, x, y, curvado([(-.1, by), (.62, by), (.70, by + .05), (.72, max(yp) + .1)]))
    else: linea(sl, x, y, curvado([(-.1, by), (.62, by), (.70, by + .06), (.715, min(yp) + .02), (f.gb(-1.9) - .02, f.cint(-1.9) + .06), (.56, f.H - .13)]))
    linea(sl, x, y, [(-.1, by + .002), (1, by + .002)], osc=.8)
    a, b = f.mat_hueco; e = smax(np.abs(x) - .32, np.maximum(a - y, y - b), .03); H[sl] -= .016 * paso(.012, -.008, e); B[sl] *= 1 - .22 * paso(.01, -.02, e) * paso(a, b, y)
    ct = f.talon + .12; H[sl] += .002 * np.exp(-((y - ct) / .006) ** 2)
    m = dseg(x + 0, y, rpoly(f.piloto), True); H[sl] += np.where(m < -.003, .0006 * np.sin(x * 420), 0)
    # hilos térmicos de la luneta
    w = (y > f.lun_y[0] + .03) & (y < f.lun_y[1] - .03) & (x < .52); B[sl] = np.where(w, 1 - .35 * (np.abs(((y - f.lun_y[0]) / .028) % 1 - .5) > .44), B[sl])
    H[sl] += 0
    Hm = H; dx = (np.roll(Hm, -1, 1) - np.roll(Hm, 1, 1)) * k / 2; dy = (np.roll(Hm, -1, 0) - np.roll(Hm, 1, 0)) * k / 2; n = np.stack([-dx, -dy, np.ones_like(dx)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); n[np.abs(n[..., :2]).max(-1) < .02, :2] = 0
    im = np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, B], -1); im[AH - 16:, :60] = (.5, .5, 1); im = np.round(np.clip(im, 0, 1) * 255); im[..., :2][np.abs(im[..., :2] - 127.5) < 1] = 128; return im.astype(np.uint8)

# ------------------------------------------------------------------ salida
def objeto(nombre, L):
    V, N, U, T, M = L.malla() if isinstance(L, Lote) else L; m = bpy.data.meshes.new(nombre); B = lambda A: np.stack([A[:, 0], -A[:, 2], A[:, 1]], 1)
    g = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[g > 1e-9]; _, i = np.unique(np.sort(T, 1), axis=0, return_index=True); T = T[np.sort(i)]
    m.from_pydata(B(V).tolist(), [], T.tolist()); u = m.uv_layers.new(name='UVMap'); vi = T.ravel(); W = U[vi].copy(); W[:, 1] = 1 - W[:, 1]; u.data.foreach_set('uv', W.astype(np.float32).ravel()); a = m.attributes.new('_mat', 'FLOAT', 'POINT'); a.data.foreach_set('value', M.astype(np.float32)); m.polygons.foreach_set('use_smooth', [True] * len(m.polygons)); m.normals_split_custom_set_from_vertices(B(N).tolist())
    o = bpy.data.objects.new(nombre, m); bpy.context.collection.objects.link(o); print('  ', nombre, len(T), 'triángulos', len(V), 'vértices'); return o

def une(*Ls):
    R = Lote()
    for L in Ls:
        V, N, U, T, M = L.malla(); R.pon(V, N, T, M, U)
    return R

def hacer(nombre):
    from PIL import Image
    taller.nueva(); p = getattr(coches_tipos, nombre); f = Forma(p); f.p = p
    for k in ('dlo', 'div', 'puertas', 'faro', 'piloto', 'bocas', 'capo_x'): setattr(f, k, p[k])
    lam = Lamina(f); M, C = carroceria(f); objs = []; w = p.get('neumatico', .20); via = f.W / 2 - w / 2 - .022
    c, g = montar(f, M, C, lam, 1); objs.append(objeto('cuerpo', une(c, g))); r = rueda(f.R, w, f.llanta, 1); objs.append(objeto('rueda', r)); print('   cercano', c.tri() + g.tri() + 4 * r.tri() + 2)
    c, g = montar(f, M, C, lam, 0); r = rueda(f.R, w, f.llanta, 0); V, N, U, T, m = r.malla()
    for z in f.ejes:
        for s in (1, -1): c.pon(V * [s, 1, 1] + [s * via, f.R, z], N * [s, 1, 1], T[:, ::s], m, U)
    objs.append(objeto('lejos', une(c, g))); id = nombre.lower(); os.makedirs(taller.SAL, exist_ok=True)
    Image.fromarray(lamina(f, lam, C)).save(os.path.join(taller.SAL, f'coche_{id}.jpg'), quality=91, subsampling=0)
    objs[0]['medidas'] = json.dumps(dict(L=f.L, W=f.W, R=f.R, ejes=list(f.ejes), via=via, tinte=f.tinte))
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; fn = os.path.join(taller.SAL, f'coche_{id}.glb')
    bpy.ops.export_scene.gltf(filepath=fn, use_selection=True, export_format='GLB', export_materials='NONE', export_yup=True, export_attributes=True, export_extras=True, export_apply=False); print('GLB', id, os.path.getsize(fn) // 1024, 'KB', os.path.getsize(fn.replace('.glb', '.jpg')) // 1024, 'KB')

if __name__ == '__main__':
    for n in sys.argv[1:] or ['UTIL', 'BERLINA', 'TODO']: print(n); hacer(n)
