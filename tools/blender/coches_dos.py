"""Escúter de 125 y bicicleta urbana con su conductor. Volúmenes suaves (uniones redondeadas) mallados y simplificados,
con el mismo esquema de piezas y materiales que coches.py. Uso: python coches_dos.py [MOTO BICI]"""
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, taller
from coches import *
CHAQ, PANT, PIEL, CASCO, ZAPATO, PELO = range(24, 30)
A = lambda *p: np.array(p, float)

def cap(P, a, b, r0, r1=None, ex=1.0, ez=1.0):
    """tramo de a a b con radio de r0 a r1; ex, ez ensanchan la sección"""
    r1 = r0 if r1 is None else r1; S = A(1 / ex, 1, 1 / ez); P, a, b = P * S, a * S, b * S; d = b - a; t = np.clip((P - a) @ d / (d @ d + 1e-9), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (r0 + (r1 - r0) * t)
def bola(P, c, r): q = (P - c) / r; k = np.linalg.norm(q, axis=1); return (k - 1) * min(r)
def bloque(P, c, h, r): q = np.abs(P - c) - (np.array(h) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def perfil(P, pts, w, r): return smax(dseg(P[:, 2], P[:, 1], rpoly(pts), True), np.abs(P[:, 0]) - (w(P) if callable(w) else w), r)
def arruga(P, k=26, a=.0035): return a * (np.sin(P[:, 1] * k + 2.1 * np.sin(P[:, 0] * 17 + P[:, 2] * 9)) * np.sin(P[:, 2] * k * .7 + P[:, 0] * 11) + .5 * np.sin(P[:, 0] * k * 1.3 - P[:, 1] * 19))
def une_s(k, *f):
    c = f[0]
    for g in f[1:]: c = smin(c, g, k)
    return c

def mallar(F, caja, h, tri, mats=None, mat=0):
    """superficie F = 0 dentro de la caja; mats: [(material, campo)] pinta zonas recortadas"""
    from skimage.measure import marching_cubes
    ej = [np.arange(a, b + h, h) for a, b in caja]; g = np.stack(np.meshgrid(*ej, indexing='ij'), -1); v = F(g.reshape(-1, 3)).reshape(g.shape[:3]).astype(np.float32); V, T, _, _ = marching_cubes(v, 0, spacing=(h, h, h)); V += [e[0] for e in ej]
    G = lambda P: np.stack([F(P + E3[i] * .001) - F(P - E3[i] * .001) for i in range(3)], 1) / .002
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T[:, ::-1] if np.sum(n * G(V[T].mean(1))) < 0 else T; M = Malla(V, T); M.mat[:] = mat
    for m, c in mats or []: d = cortar(M, c(M.V)); M.mat[d] = m
    for _ in range(3): k = G(M.V); M.V = M.V - (F(M.V) / (np.sum(k * k, 1) + 1e-9))[:, None] * k
    N = G(M.V); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; V, N, T, m, _ = simplificar(M, N, tri, w=.03, err=.12); mv = np.zeros(len(V), int); mv[T.ravel()] = np.repeat(m, 3); return V, N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9), T, mv

def tubo(L, pts, r, mat, n=7):
    P = np.array(pts, float); V, N, F = [], [], []
    for i in range(len(P)):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t); u = np.cross(t, A(1, 0, 0) if abs(t[0]) < .9 else A(0, 1, 0)); u /= np.linalg.norm(u); w = np.cross(t, u)
        for k in range(n + 1): a = k / n * 2 * np.pi; q = u * np.cos(a) + w * np.sin(a); V.append(P[i] + q * r); N.append(q)
    for i in range(len(P) - 1):
        for k in range(n): p = i * (n + 1) + k; F += [(p, p + 1, p + n + 2), (p, p + n + 2, p + n + 1)]
    V, N, F = map(np.array, (V, N, F)); L.pon(V, N, orienta(V, N, F), mat)

def rueda2(L, z, R, w, lod, radios=0):
    """rueda de dos caras"""
    n = (20, 12)[1 - lod]; h = w / 2; r0 = R - w * (1.05 if not radios else 1.0); ps = [(r0, h * .55), (R - h * .55, h), (R, h * .35), (R, -h * .35), (R - h * .55, -h), (r0, -h * .55)] if lod else [(r0, h * .6), (R, h * .5), (R, -h * .5), (r0, -h * .6)]
    pon = lambda q: [L.pon(V + [0, R, z], N, orienta(V, N, T), m) for V, N, T, m in q]; pon(torno(ps, n, [NEUM] * (len(ps) - 1)))
    if radios:
        pon(torno([(r0, h * .5), (r0 - .016, h * .35), (r0 - .016, -h * .35), (r0, -h * .5)], n, [LLANTA] * 3)); tubo(L, [(-.03, R, z), (.03, R, z)], .022, LLANTA, 6)
        for i in range(radios if lod else 0):
            a = i / radios * 2 * np.pi; c, s = np.cos(a), np.sin(a); x = .022 * (1 if i % 2 else -1); V = np.array([(x, R + s * .02 - c * .0012, z + c * .02 + s * .0012), (x, R + s * .02 + c * .0012, z + c * .02 - s * .0012), (0, R + s * r0, z + c * r0)]); L.pon(V, np.tile([[1., 0, 0]], (3, 1)), np.array([[0, 1, 2]]), LLANTA)
        return
    pon(torno([(r0, h * .5), (r0 * .9, h * .3), (r0 * .9, -h * .3), (r0, -h * .5)], n, [LLANTA] * 3)); tubo(L, [(-h * .8, R, z), (h * .8, R, z)], .045, LLANTA, 8)
    for i in range(5):
        a = i / 5 * 2 * np.pi; c, s = np.cos(a), np.sin(a); q = [(x, r, t) for r, t in ((.04, .020), (r0 * .92, .014)) for x, t in ((-.016, -t), (.016, -t), (.016, t), (-.016, t))]; V = np.array([(x, R + s * r + c * t, z + c * r - s * t) for x, r, t in q]); m = V - V.mean(0); N = np.array([(np.sign(x), c * np.sign(t) * .4, -s * np.sign(t) * .4) for x, r, t in q]); N /= np.linalg.norm(N, axis=1, keepdims=True)
        F = np.array([t for k in range(4) for t in ((k, (k + 1) % 4, (k + 1) % 4 + 4), (k, (k + 1) % 4 + 4, k + 4))]); L.pon(V, N, orienta(V, N, F), LLANTA)
    if lod: pon([(V + [h * .75, 0, 0], N, T, m) for V, N, T, m in torno([(R * .5, 0), (R * .3, 0)], 16, [DISCO])])

def persona(L, lod, o):
    """conductor: o da cadera, rodillas, pies, hombros, codos, manos y cabeza (lado derecho e izquierdo)"""
    h = .011 if lod else .02; q = lambda n: int(n * (1 if lod else .25)); hip, sh, hd = A(*o['cadera']), A(*o['hombro']), A(*o['cabeza']); mid = (hip + sh) / 2 + A(0, .02, -.03)
    lados = [(1, 0), (-1, 1)]; J = lambda k, i, s: A(*o[k][i]) * A(s, 1, 1)
    def piernas(P): return une_s(.05, bola(P, hip + A(0, .03, -.02), (.185, .15, .165)), *[une_s(.035, cap(P, hip + A(s * .09, .01, .0), J('rodilla', i, s), .092, .066), cap(P, J('rodilla', i, s), J('tobillo', i, s) + A(0, .04, 0), .064, .050)) for s, i in lados]) + arruga(P, 24, .004)
    def torso(P): return une_s(.05, cap(P, hip + A(0, .10, 0), mid, .118, .125, 1.28), cap(P, mid, sh + A(0, -.06, 0), .125, .118, 1.42), cap(P, sh + A(-.12, -.015, 0), sh + A(.12, -.015, 0), .072), cap(P, sh, sh + A(0, .08, .015), .058), *[une_s(.03, cap(P, sh + A(s * .165, -.02, 0), J('codo', i, s), .064, .052), cap(P, J('codo', i, s), J('mano', i, s) + (J('codo', i, s) - J('mano', i, s)) * .22, .051, .038)) for s, i in lados]) + arruga(P)
    def zap(P): return np.minimum(*[une_s(.02, cap(P, J('tobillo', i, s) + A(0, -.035, -.045), J('tobillo', i, s) + A(s * .015, -.055, .14), .040, .036, 1.05), cap(P, J('tobillo', i, s) + A(0, .05, 0), J('tobillo', i, s) + A(0, -.03, -.01), .043)) for s, i in lados])
    def manos(P): return np.minimum(*[une_s(.015, bola(P, J('mano', i, s), (.046, .034, .044)), cap(P, J('mano', i, s), J('mano', i, s) + (J('codo', i, s) - J('mano', i, s)) * .24, .030, .028)) for s, i in lados])
    B = [(-.55, .55), (.0, 2.0), (-.75, .85)]
    def caj(*p, m=.2): p = np.array(p); return [(a, b) for a, b in zip(p.min(0) - m, p.max(0) + m)]
    pts = lambda *k: [J(j, i, s) for j in k for s, i in lados]
    L.pon(*mallar(piernas, caj(hip, *pts('rodilla', 'tobillo')), h, q(760), mat=PANT)); L.pon(*mallar(torso, caj(hip, sh, *pts('codo', 'mano')), h, q(1000), mat=o.get('torso', CHAQ)))
    L.pon(*mallar(zap, caj(*pts('tobillo')), h * .8, q(300), mat=ZAPATO)); L.pon(*mallar(manos, caj(*pts('mano')), h * .7, q(220), mat=ZAPATO if o.get('guantes') else PIEL))
    c = hd
    if o['casco'] == 'integral':
        F = lambda P: une_s(.03, bola(P, c + A(0, .015, -.01), (.128, .135, .152)), bola(P, c + A(0, -.06, .055), (.095, .07, .095)))
        vis = lambda P: smax(np.abs(P[:, 1] - c[1] - .012 + .05 * np.abs(P[:, 0])) - .046, c[2] + .012 - P[:, 2], .02)
        L.pon(*mallar(F, caj(c, m=.24), h, q(480), [(NEGRO, lambda P: vis(P) - .007), (NEGRO, vis)], CASCO))
    else:
        F = lambda P: une_s(.02, bola(P, c + A(0, .02, -.012), (.077, .098, .096)), bola(P, c + A(0, -.045, .022), (.058, .066, .070)), cap(P, c + A(0, -.05, -.015), c + A(0, -.13, -.035), .050), bola(P, c + A(0, -.018, .098), (.014, .024, .016)))
        L.pon(*mallar(F, caj(c, m=.24), h * .8, q(420), mat=PIEL))
        K = lambda P: smax(bola(P, c + A(0, .055, -.012), (.106, .092, .138)), c[1] + .035 - P[:, 1] + .10 * (P[:, 2] - c[2]), .01); L.pon(*mallar(K, caj(c, m=.26), h * .8, q(300), [(NEGRO, lambda P: np.minimum(np.abs(np.abs(P[:, 0]) - .042) - .010, np.abs(P[:, 0]) - .008) + .8 * np.maximum(c[1] + .075 - P[:, 1], 0))], CASCO))

def moto(lod):
    L = Lote(); h = .010 if lod else .018; t = lambda n: int(n * (1 if lod else .24)); zf, zr, R = .665, -.655, .275
    esc = lambda P: smax(perfil(P * A(1, 1, 1) + np.stack([0 * P[:, 0], 0 * P[:, 0], P[:, 0] ** 2 * 1.5], 1), [(.46, .44, .05), (.60, .52, .1), (.70, .74, .15), (.655, .98, .06), (.55, 1.07, .05), (.47, .99, .04), (.40, .72, .1), (.32, .44, .04)], lambda P: .245 - .10 * paso(.80, 1.08, P[:, 1]) - .05 * paso(.62, .42, P[:, 1]), .035), -(np.hypot(P[:, 2] - zf, P[:, 1] - R) - .34), .01)
    far = lambda P: bola(P, A(0, .845, .655), (.125, .062, .06)) 
    L.pon(*mallar(esc, [(-.32, .32), (.36, 1.16), (.2, .8)], h, t(700), [(NEGRO, lambda P: smax(np.abs(P[:, 0]) - .135 + .55 * np.abs(P[:, 1] - .85), np.maximum(np.abs(P[:, 1] - .85) - .07, .52 - P[:, 2]), .02)), (DRL, lambda P: smax(np.abs(P[:, 0]) - .085, np.maximum(np.abs(P[:, 1] - .885) - .006, .52 - P[:, 2]), .004)), (FARO, lambda P: smax(np.abs(P[:, 0]) - .118 + .55 * np.abs(P[:, 1] - .85), np.maximum(np.abs(P[:, 1] - .85) - .052, .52 - P[:, 2]), .02)), (PLAST, lambda P: P[:, 2] - .43 - .30 * np.abs(P[:, 1] - .8) + 1.0 * P[:, 0] ** 2)], PINTURA))
    tras = lambda P: une_s(.03, perfil(P, [(-.12, .43, .05), (-.30, .46, .1), (-.62, .60, .1), (-.96, .80, .05), (-.94, .90, .04), (-.55, .86, .1), (-.14, .76, .06)], lambda P: .175 - .06 * paso(-.5, -.95, P[:, 2]) - .05 * paso(.62, .44, P[:, 1]), .045), perfil(P, [(.30, .37, .03), (.28, .44, .03), (-.15, .45, .05), (-.25, .34, .03)], .17, .03))
    L.pon(*mallar(tras, [(-.26, .26), (.28, 1.0), (-1.05, .4)], h, t(620), [(PLAST, lambda P: P[:, 1] - .475 - .55 * np.maximum(-.25 - P[:, 2], 0)), (NEGRO, lambda P: np.maximum(P[:, 2] + .885, np.abs(P[:, 1] - .835) - .045)), (PILUZ, lambda P: np.maximum(P[:, 2] + .895, np.abs(P[:, 1] - .835) - .033))], PINTURA))
    asi = lambda P: perfil(P, [(-.08, .76, .04), (-.10, .82, .05), (-.40, .845, .1), (-.46, .885, .04), (-.80, .915, .06), (-.90, .90, .02), (-.86, .855, .02), (-.5, .82, .1)], lambda P: .135 + .02 * paso(-.2, -.5, P[:, 2]) - .05 * paso(-.6, -.95, P[:, 2]), .035)
    L.pon(*mallar(asi, [(-.22, .22), (.68, 1.0), (-1.0, .02)], h, t(300), mat=TELA))
    gb = lambda P: smax(smax(np.abs(np.hypot(P[:, 2] - zf, P[:, 1] - R) - .305) - .012, np.abs(P[:, 0]) - .07, .012), np.maximum(R + .06 - P[:, 1], .0) + np.maximum(np.abs(P[:, 2] - zf + .02) - .24, 0) - .001, .004)
    L.pon(*mallar(gb, [(-.12, .12), (.25, .66), (.3, 1.0)], h * .8, t(200), mat=PINTURA))
    man = lambda P: une_s(.03, perfil(P, [(.42, 1.06, .02), (.44, 1.14, .03), (.54, 1.16, .03), (.60, 1.09, .03), (.55, 1.03, .02)], lambda P: .15 - .05 * paso(1.08, 1.16, P[:, 1]), .025))
    L.pon(*mallar(man, [(-.2, .2), (.98, 1.22), (.36, .68)], h * .8, t(180), mat=PINTURA))
    for s in (1, -1):
        tubo(L, [(s * .10, 1.10, .50), (s * .22, 1.115, .47), (s * .34, 1.10, .42)], .015, PLAST, 6); tubo(L, [(s * .075, R, zf + .01), (s * .075, .52, zf - .07)], .021, CROMO, 7)
        if lod: tubo(L, [(s * .20, 1.12, .49), (s * .27, 1.27, .47)], .006, PLAST, 5)
        L.pon(*caja((.125, .075, .035), (s * .30, 1.30, .465), .016 if lod else 0, 1), PLAST); V = np.array([(-.052, -.028, 0), (.052, -.028, 0), (.052, .028, 0), (-.052, .028, 0)]) + [s * .30, 1.30, .446]; L.pon(V, np.tile([[0, 0, -1.]], (4, 1)), np.array([[0, 2, 1], [0, 3, 2]]), ESPEJO)
        L.pon(*caja((.07, .035, .03), (s * .165, .80, -.80), .008 if lod else 0, 1), AMBAR)
    mot = lambda P: une_s(.03, bloque(P, A(-.09, .33, -.35), (.075, .085, .24), .04), cap(P, A(-.10, .285, -.45), A(-.10, .285, zr), .07, .06)); L.pon(*mallar(mot, [(-.25, .02), (.15, .5), (-.8, -.02)], h, t(180), mat=PLAST))
    esq = lambda P: une_s(.02, cap(P, A(.12, .30, -.30), A(.135, .335, -.52), .024, .03), cap(P, A(.14, .345, -.55), A(.155, .43, -.88), .050, .044)); L.pon(*mallar(esq, [(.02, .26), (.2, .52), (-1.0, -.2)], h, t(180), [(NEGRO, lambda P: P[:, 2] + .905)], PLAST)); L.pon(*caja((.02, .05, .24), (.198, .40, -.72), .008 if lod else 0, 1), CROMO)
    if lod: tubo(L, [(.13, .36, zr), (.12, .62, -.55)], .018, CROMO, 6)
    w, a = .13, .034; y, z = .66, -.955; V = np.array([(w, y - a, z), (-w, y - a, z), (-w, y + a, z), (w, y + a, z)]); L.pon(V, np.tile([[0, 0, -1.]], (4, 1)), orienta(V, np.tile([[0, 0, -1.]], (4, 1)), np.array([[0, 1, 2], [0, 2, 3]])), MATRI, np.array([(0, 1.), (1, 1), (1, 0), (0, 0)])); L.pon(*caja((.275, .083, .012), (0, y, z + .009), 0), PLAST)
    if lod: L.pon(*caja((.05, .16, .10), (0, .74, -.90), .01, 1), PLAST)
    rueda2(L, zf, R, .10, lod); rueda2(L, zr, R, .115, lod)
    persona(L, lod, dict(cadera=(0, .955, -.34), rodilla=[(.20, .86, .10), (.20, .86, .10)], tobillo=[(.13, .505, .10), (.13, .505, .10)], hombro=(0, 1.44, -.24), codo=[(.33, 1.22, .02), (.33, 1.22, .02)], mano=[(.30, 1.135, .40), (.30, 1.135, .40)], cabeza=(0, 1.655, -.175), casco='integral', guantes=1)); return L

def bici(lod):
    L = Lote(); zf, zr, R = .545, -.51, .345; bb, st, ht, hb = A(0, .29, -.02), A(0, .82, -.19), A(0, .90, .37), A(0, .76, .415); n = 7 if lod else 4
    for a, b, r in ((bb, st, .016), (st - (st - bb) * .06, ht - A(0, .04, -.01), .016), (bb, hb, .019), (ht, hb, .020), (st, st + (st - bb) * .30, .013)): tubo(L, [a, b], r, PINTURA if r > .0135 else CROMO, n)
    for s in (1, -1): tubo(L, [st + A(s * .012, -.03, 0), A(s * .055, R, zr)], .008, PINTURA, n - 1); tubo(L, [bb + A(s * .02, 0, 0), A(s * .055, R, zr)], .009, PINTURA, n - 1); tubo(L, [hb + A(s * .045, -.03, .01), A(s * .05, R, zf)], .011, PINTURA, n - 1)
    tubo(L, [hb + A(-.05, -.03, .01), hb + A(.05, -.03, .01)], .014, PINTURA, 5); tubo(L, [ht, ht + A(0, .09, -.03), ht + A(0, .10, .04)], .014, NEGRO, n); y, z = 1.0, .41
    tubo(L, [(-.30, y + .02, z - .06), (-.12, y, z), (.12, y, z), (.30, y + .02, z - .06)], .011, NEGRO, n)
    sil = lambda P: smax(bola(P, A(0, .985, -.27), (.085, .035, .15)), P[:, 1] - 1.0, .01); L.pon(*mallar(sil, [(-.12, .12), (.93, 1.04), (-.45, -.08)], .008 if lod else .014, 160 if lod else 40, mat=NEGRO))
    for V, N, T, m in torno([(.10, 0), (.085, .004), (.02, .004)], 18 if lod else 8, [PLAST, PLAST]): L.pon(V + [.045, .29, -.02], N, orienta(V, N, T), m)
    a = .5; m1, m2 = bb + A(.07, np.sin(a) * -.17, np.cos(a) * .17), bb + A(-.07, np.sin(a) * .17, -np.cos(a) * .17)
    tubo(L, [bb + A(.06, 0, 0), m1], .010, PLAST, 5); tubo(L, [bb - A(.06, 0, 0), m2], .010, PLAST, 5); [L.pon(*caja((.09, .02, .07), m + A(np.sign(m[0]) * .05, 0, 0), 0), PLAST) for m in (m1, m2)]
    if lod:
        c = [bb + A(.045, .098, .0), A(.045, R + .04, zr), A(.045, R - .04, zr), bb + A(.045, -.098, 0)]; tubo(L, c[:2], .004, PLAST, 4); tubo(L, c[2:], .004, PLAST, 4); L.pon(*caja((.04, .035, .03), (0, .90, -.25), .008, 1), PILUZ); L.pon(*caja((.04, .035, .05), (0, 1.0, .46), .008, 1), DRL)
        for z0, a0, a1 in ((zf, .5, 2.4), (zr, .7, 3.0)):
            g = np.linspace(a0, a1, 9); P = np.stack([0 * g, R + np.sin(g) * (R + .022), z0 + np.cos(g) * (R + .022)], 1); V = np.vstack([P - [.024, 0, 0], P + [0, .008, 0], P + [.024, 0, 0]]); N = np.vstack([np.stack([0 * g, np.sin(g), np.cos(g)], 1)] * 3); i = np.arange(8); F = np.vstack([np.stack([i + k * 9, i + 1 + k * 9, i + 10 + k * 9], 1) for k in (0, 1)] + [np.stack([i + k * 9, i + 10 + k * 9, i + 9 + k * 9], 1) for k in (0, 1)]); L.pon(V, N, orienta(V, N, F), PLAST)
    rueda2(L, zf, R, .035, lod, 28); rueda2(L, zr, R, .035, lod, 28)
    persona(L, lod, dict(cadera=(0, 1.055, -.25), rodilla=[(.115, .70, .165), (.115, .925, .13)], tobillo=[(.12, float(m1[1]) + .085, float(m1[2]) - .05), (.12, float(m2[1]) + .10, float(m2[2]) - .05)], hombro=(0, 1.475, .045), codo=[(.285, 1.235, .15), (.285, 1.235, .15)], mano=[(.285, 1.035, .37), (.285, 1.035, .37)], cabeza=(0, 1.685, .125), casco='abierto')); return L

def hacer2(id, fn, med):
    from PIL import Image
    taller.nueva(); objs = [objeto('cuerpo', fn(1)), objeto('lejos', fn(0))]; objs[0]['medidas'] = json.dumps(dict(med, dos=1, tinte=.7)); Image.new('RGB', (16, 16), (128, 128, 255)).save(os.path.join(taller.SAL, f'coche_{id}.jpg'), quality=95)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; f = os.path.join(taller.SAL, f'coche_{id}.glb'); bpy.ops.export_scene.gltf(filepath=f, use_selection=True, export_format='GLB', export_materials='NONE', export_yup=True, export_attributes=True, export_extras=True); print('GLB', id, os.path.getsize(f) // 1024, 'KB')

if __name__ == '__main__':
    for n in sys.argv[1:] or ['MOTO', 'BICI']:
        if n == 'MOTO': hacer2('moto', moto, dict(L=2.0, W=.62, R=.275, ejes=[.665, -.655], via=0))
        else: hacer2('bici', bici, dict(L=1.75, W=.5, R=.345, ejes=[.545, -.51], via=0))
