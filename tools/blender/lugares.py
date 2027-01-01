"""Lugares reales de los pueblos (iglesias, ayuntamientos, mercado), a partir de fotos libres de Wikimedia
Commons y de la huella catastral de data/world.json. Uso: python lugares.py <obra|mosaicos|todo>

Cada obra se levanta en metros sobre su huella (x este, y arriba, z sur, como el juego) y sale en un solo .glb ligero:
  TEXCOORD_0 metros para el mosaico de material, TEXCOORD_1 mapa horneado de la obra (lugar_<obra>_uso.jpg),
  COLOR_0 color de la pintura (sRGB) y _M = (capa, oclusión por vértice, luz nocturna, rugosidad).
Mosaicos (Poly Haven, CC0): lugar_mos_<capa>_{col,nor}.jpg; _col guarda color relativo a la media y _nor = (nx, ny, rugosidad).
"""
import sys, os, json, math, struct, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from taller import bpy, nueva, RAIZ, SAL
from mathutils import Vector, geometry
from mathutils.bvhtree import BVHTree
from PIL import Image

ENLUCIDO, SILLAR, MARMOL, TEJA, TABLA, PLANA, ESCAMA, LISO, VIDRIO, LADRILLO, MAMPUESTO = range(11)      # capas del mosaico (LISO y VIDRIO, sin textura)
MOSAICO = {ENLUCIDO: ('enlucido', 'painted_plaster_wall', 2.0), SILLAR: ('sillar', 'marble_01', 1.5), MARMOL: ('marmol', 'marble_rock_02', 2.0),
           TEJA: ('teja', 'clay_roof_tiles_02', 2.5), TABLA: ('tabla', 'distressed_painted_planks', 1.6), PLANA: ('plana', 'roof_tiles', 4.0), ESCAMA: ('escama', 'grey_roof_tiles_02', 1.5), LADRILLO: ('ladrillo', 'medieval_red_brick', 2.0), MAMPUESTO: ('mampuesto', 'old_stone_wall', 2.0)}
def hexa(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
n_ = lambda v: v / (np.linalg.norm(v) or 1)

class Marco:
    """Plano de trabajo: origen y ejes (a lo largo, arriba, hacia fuera)."""
    def __init__(s, o, ex, ey, ez): s.o, s.ex, s.ey, s.ez = (np.array(v, float) for v in (o, ex, ey, ez))
    def __call__(s, u, v, w=0.0): return s.o + s.ex * u + s.ey * v + s.ez * w
    def mover(s, u=0, v=0, w=0): return Marco(s(u, v, w), s.ex, s.ey, s.ez)
    def dentro(s): return Marco(s.o, -s.ex, s.ey, -s.ez)
    def lado(s, u, w=0, dcha=True):  # plano perpendicular (jambas, costados)
        return Marco(s(u, 0, w), -s.ez, s.ey, s.ex) if dcha else Marco(s(u, 0, w), s.ez, s.ey, -s.ex)
def fachada(a, b, y=0.0):
    """De a hasta b (x, z) vista desde fuera, de izquierda a derecha."""
    ex = n_(np.array([b[0] - a[0], 0, b[1] - a[1]], float)); return Marco((a[0], y, a[1]), ex, (0, 1, 0), np.cross(ex, (0, 1, 0)))
SUELO = lambda y=0.0: Marco((0, y, 0), (1, 0, 0), (0, 0, -1), (0, 1, 0))   # planta: (x, -z), altura hacia arriba
largo = lambda a, b: math.hypot(b[0] - a[0], b[1] - a[1])

# contornos en sentido antihorario
rect = lambda u0, u1, v0, v1: [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
def arco(u0, u1, v0, v1, flecha=None, n=10):
    """Hueco con dintel en arco: v1 es la clave; flecha = medio ancho → medio punto."""
    r = (u1 - u0) / 2; f = r if flecha is None else flecha; R = (r * r + f * f) / (2 * f); cy = v1 - R; a = math.asin(min(1, r / R)); a = a if f <= r else math.pi - a
    return [(u0, v0), (u1, v0)] + [((u0 + u1) / 2 + R * math.sin(t), cy + R * math.cos(t)) for t in np.linspace(a, -a, n + 1)]
ovalo = lambda u, v, ru, rv, n=24: [(u + ru * math.cos(t), v + rv * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]

class Obra:
    def __init__(s, nombre, ancla, res=1024):
        s.n, s.ancla, s.res = nombre, ancla, res; s.F = []; s.cartas = []; s.fino = False; s.rug = None; s.rnd = random.Random(7); s.extra = {}
    def cara(s, P, tinte, capa, uv=None, N=None, carta=None, luz=0.0):
        P = [np.asarray(p, float) for p in P]
        n = np.zeros(3)
        for i in range(len(P)): n += np.cross(P[i] - P[0], P[(i + 1) % len(P)] - P[0])
        if np.linalg.norm(n) < 1e-9: return
        n = n_(n)
        if uv is None:
            t = np.cross((0, 1, 0), n); t = n_(t) if np.linalg.norm(t) > 0.05 else np.array([1., 0, 0]); b = np.cross(n, t); uv = [(p @ t, p @ b) for p in P]
        s.F.append((P, uv, N or [n] * len(P), hexa(tinte) if isinstance(tinte, str) else tinte, capa, luz, carta, s.fino, s.rug if s.rug is not None else {LISO: .55, VIDRIO: .07}.get(capa, 1.0)))
    def rejilla(s, G, tinte, capa, uv=None, suave=True, cerrada=False):
        """Malla G[i][j] (i a lo largo, j perfil); normales suaves salvo en aristas de más de 40°."""
        G = np.asarray(G, float); ni, nj = G.shape[:2]; mi = ni if cerrada else ni - 1
        fn = np.zeros((mi, nj - 1, 3))
        for i in range(mi):
            for j in range(nj - 1):
                a, b, c, d = G[i, j], G[(i + 1) % ni, j], G[(i + 1) % ni, j + 1], G[i, j + 1]; fn[i, j] = n_(np.cross(c - a, d - b))
        L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([G, G[:1]]) if cerrada else G, axis=0), axis=2).max(1))]); H = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=1), axis=2).max(0))])
        for i in range(mi):
            for j in range(nj - 1):
                P, N, U = [], [], []
                for (di, dj) in ((0, 0), (1, 0), (1, 1), (0, 1)):
                    m = np.zeros(3)
                    for ii in (i + di - 1, i + di):
                        for jj in (j + dj - 1, j + dj):
                            if (cerrada or 0 <= ii < mi) and 0 <= jj < nj - 1 and fn[ii % mi, jj] @ fn[i, j] > 0.76: m += fn[ii % mi, jj]
                    P.append(G[(i + di) % ni, j + dj]); N.append(n_(m) if suave else fn[i, j]); U.append((L[i + di], H[j + dj]))
                if np.linalg.norm(P[0] - P[1]) < 1e-6: P, N, U = P[1:], N[1:], U[1:]
                elif np.linalg.norm(P[2] - P[3]) < 1e-6: P, N, U = P[:3], N[:3], U[:3]
                s.cara(P, tinte, capa, U, N)
    # ---------------------------------------------------------------- piezas
    def caja(s, M, u0, u1, v0, v1, w0, w1, tinte, capa=LISO, sin='', dentro=False):
        """Caja en el marco; sin: caras que no se ven (i d a b f t = izquierda, derecha, abajo, arriba, frente, trasera)."""
        A = {'f': ((u0, v0, w1), (u1, v0, w1), (u1, v1, w1), (u0, v1, w1)), 't': ((u1, v0, w0), (u0, v0, w0), (u0, v1, w0), (u1, v1, w0)), 'i': ((u0, v0, w0), (u0, v0, w1), (u0, v1, w1), (u0, v1, w0)),
             'd': ((u1, v0, w1), (u1, v0, w0), (u1, v1, w0), (u1, v1, w1)), 'b': ((u0, v1, w1), (u1, v1, w1), (u1, v1, w0), (u0, v1, w0)), 'a': ((u0, v0, w0), (u1, v0, w0), (u1, v0, w1), (u0, v0, w1))}
        for k, q in A.items():
            if k not in sin: s.cara([M(*p) for p in (q[::-1] if dentro else q)], tinte, capa)
    def barra(s, a, b, g, tinte, capa=LISO, lados=4, g2=None):
        """Barra redonda o cuadrada entre dos puntos del mundo."""
        a, b = np.asarray(a, float), np.asarray(b, float); d = n_(b - a); x = np.cross(d, (0, 1, 0)); x = n_(x) if np.linalg.norm(x) > 0.02 else np.array([1., 0, 0]); y = np.cross(d, x)
        ang = [math.pi / 4 + 2 * math.pi * k / lados for k in range(lados)]; k = math.sqrt(2) if lados == 4 else 1
        an = lambda p, r: [p + (x * math.cos(t) + y * math.sin(t)) * r * k for t in ang]
        G = np.array([an(a, g / 2), an(b, (g2 or g) / 2)]).transpose(1, 0, 2); s.rejilla(G[::-1] if False else G, tinte, capa, suave=lados > 4, cerrada=True)
    def pared(s, M, cont, huecos, tinte, capa=ENLUCIDO, luz=0.0):
        """Paño plano con huecos de verdad; lleva carta propia en el mapa de uso."""
        c = np.array(cont, float); u0, v0 = c.min(0); w, h = c.max(0) - (u0, v0); k = len(s.cartas); s.cartas.append((w, h))
        V = [Vector(p) for p in cont]; E = [(i, (i + 1) % len(cont)) for i in range(len(cont))]
        for q in huecos: b = len(V); V += [Vector(p) for p in q]; E += [(b + i, b + (i + 1) % len(q)) for i in range(len(q))]
        # líneas auxiliares: triángulos menos afilados y oclusión estable
        vs, _, fs, *_ = geometry.delaunay_2d_cdt(V, E, [], 0, 1e-5)
        din = lambda p, q: sum(((a[1] > p[1]) != (b[1] > p[1])) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(q, q[1:] + q[:1])) % 2
        for f in fs:
            p = [vs[i] for i in f]; m = (sum(q[0] for q in p) / 3, sum(q[1] for q in p) / 3)
            if not din(m, list(cont)) or any(din(m, list(q)) for q in huecos): continue
            if (p[1] - p[0]).cross(p[2] - p[0]) < 0: p.reverse()
            s.cara([M(*q) for q in p], tinte, capa, [tuple(q) for q in p], carta=(k, [(q[0] - u0, q[1] - v0) for q in p]), luz=luz)
    def jambas(s, M, q, prof, tinte, capa=ENLUCIDO, w=0.0, suelo=True):
        for (a, b) in zip(q, q[1:] + q[:1]):
            if not suelo and abs(a[1] - b[1]) < 1e-6 and a[1] == min(p[1] for p in q): continue
            s.cara([M(*a, w), M(*a, w - prof), M(*b, w - prof), M(*b, w)][::-1], tinte, capa)
    def fondo(s, M, q, w, tinte, capa=VIDRIO, luz=0.0): s.cara([M(*p, w) for p in q], tinte, capa, [tuple(p) for p in q], luz=luz)
    def barrido(s, M, cam, perfil, tinte, capa=ENLUCIDO, cerrado=False, tapas=True):
        """Moldura: perfil [(vuelo, alto)] a lo largo de cam (en el plano del marco), con ingletes. El vuelo va a la derecha del avance."""
        c = [np.array(p, float) for p in cam]; n = len(c); G = []
        for i in range(n):
            t0 = n_(c[i] - c[i - 1]) if cerrado or i else None; t1 = n_(c[(i + 1) % n] - c[i]) if cerrado or i < n - 1 else None
            t0 = t1 if t0 is None else t0; t1 = t0 if t1 is None else t1
            na, nb = np.array([t0[1], -t0[0]]), np.array([t1[1], -t1[0]]); m = na + nb; m = m / max(0.25, m @ na)
            G.append([M(*(c[i] + m * a), b) for a, b in perfil])
        s.rejilla(G, tinte, capa, cerrada=cerrado)
        if tapas and not cerrado: s.cara(G[0][::-1], tinte, capa); s.cara(G[-1], tinte, capa)
    def marco(s, M, q, ancho, sal, tinte, capa=ENLUCIDO, abierto=False, moldura=False):
        """Recercado de un hueco (contorno antihorario). abierto: sin tramo inferior (puertas)."""
        p = [(ancho, 0), (ancho, sal), (0, sal), (0, 0)] if not moldura else [(ancho, 0), (ancho, sal), (ancho * .75, sal * 1.25), (ancho * .62, sal * .8), (ancho * .15, sal * .7), (0, sal * .45), (0, 0)]
        s.barrido(M, (list(q[1:]) + [q[0]]) if abierto else q, p, tinte, capa, cerrado=not abierto)
    def torno(s, c, perfil, tinte, capa=LISO, seg=12, a0=0.0, a1=2 * math.pi, esc=(1, 1)):
        """Revolución de [(radio, altura)] de abajo arriba alrededor de la vertical de c."""
        c = np.asarray(c, float); lleno = abs(a1 - a0 - 2 * math.pi) < 1e-6; A = np.linspace(a0, a1, seg + 1)[:seg if lleno else None]
        s.rejilla([[c + (r * math.cos(t) * esc[0], y, -r * math.sin(t) * esc[1]) for r, y in perfil] for t in A], tinte, capa, cerrada=lleno)
    # ---------------------------------------------------------------- conjuntos
    def ventana(s, M, q, prof=0.22, tinte='#6b5a48', hojas=2, trav=(0.5,), g=0.06, vidrio='#1b2023', luz=0.0, capa=LISO, gm=0.028):
        """Carpintería y cristal dentro de un hueco rectangular (u0,u1,v0,v1) o contorno en arco."""
        us, vs = [p[0] for p in q], [p[1] for p in q]; u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs); w = -prof
        s.fondo(M, q, w - 0.02, vidrio, luz=luz)
        imp = v1 if len(q) == 4 else sorted(vs)[2] if False else q[2][1]     # arranque del arco
        s.barrido(M, q, [(-0.0, w - 0.02), (0, w + 0.03), (-g, w + 0.03), (-g, w - 0.02)][::-1], tinte, capa, cerrado=True)
        W = u1 - u0
        for k in range(1, hojas): u = u0 + W * k / hojas; s.caja(M, u - g * .8, u + g * .8, v0 + g, v1 - g * .5, w - 0.02, w + 0.045, tinte, capa, 'tab')
        if imp < v1: s.caja(M, u0 + g, u1 - g, imp - g * .6, imp + g * .6, w - 0.02, w + 0.05, tinte, capa, 'tid')
        f, s.fino = s.fino, True
        for t in trav: v = v0 + (imp - v0) * t; s.caja(M, u0 + g, u1 - g, v - gm / 2, v + gm / 2, w - 0.02, w + 0.02, tinte, capa, 'tid')
        s.fino = f
    def persiana(s, M, u0, u1, v0, v1, w, tinte, g=0.05, paso=0.055, capa=LISO):
        """Contraventana de lamas (mallorquina)."""
        for a, b, c, d in ((u0, u0 + g, v0, v1), (u1 - g, u1, v0, v1), (u0 + g, u1 - g, v0, v0 + g * 1.4), (u0 + g, u1 - g, v1 - g, v1), (u0 + g, u1 - g, (v0 + v1) / 2 - g / 2, (v0 + v1) / 2 + g / 2)): s.caja(M, a, b, c, d, w, w + 0.035, tinte, capa, 't')
        n = int((v1 - v0) / paso); s.cara([M(u0, v0, w), M(u1, v0, w), M(u1, v1, w), M(u0, v1, w)], tuple(int(c * .45) for c in hexa(tinte)), capa)
        f, s.fino = s.fino, True
        for i in range(n): v = v0 + (i + .5) * (v1 - v0) / n; s.cara([M(u0 + g, v - paso * .45, w + 0.03), M(u1 - g, v - paso * .45, w + 0.03), M(u1 - g, v + paso * .4, w + 0.004), M(u0 + g, v + paso * .4, w + 0.004)], tinte, capa)
        s.fino = f
    def reja(s, M, u0, u1, v0, v1, w, tinte='#23262a', paso=0.12, g=0.016, vuelta=0.0, horiz=()):
        """Barandilla o reja de barrotes; vuelta: retorno lateral hasta la pared."""
        tr = [(M(u0, 0, w), M(u1, 0, w))] + ([(M(u0, 0, w - vuelta), M(u0, 0, w)), (M(u1, 0, w), M(u1, 0, w - vuelta))] if vuelta else [])
        up = M.ey
        for a, b in tr:
            L = np.linalg.norm(b - a); s.barra(a + up * v1, b + up * v1, 0.045, tinte); s.barra(a + up * v0, b + up * v0, 0.03, tinte)
            f, s.fino = s.fino, True
            for h in horiz: s.barra(a + up * h, b + up * h, 0.02, tinte)
            n = max(1, round(L / paso))
            for i in range(n + 1): p = a + (b - a) * i / n; s.barra(p + up * v0, p + up * v1, g, tinte, lados=4 if g > .02 else 3)
            s.fino = f
    def balaustrada(s, a, b, y, h, tinte, capa=ENLUCIDO, paso=0.24, seg=6, fondo=0.26):
        """Zócalo, balaustres torneados y pasamanos entre a y b (x, z)."""
        M = fachada(a, b, y); L = largo(a, b)
        s.caja(M, 0, L, 0, h * .14, -fondo / 2, fondo / 2, tinte, capa, 'a'); s.barrido(Marco(M(0, h * .84, 0), M.ex, M.ez * -1, M.ey), [(0, fondo * .4), (0, -fondo * .4)][::-1] if False else [(0, 0), (L, 0)], [(-fondo * .5, 0), (fondo * .4, 0), (fondo * .5, h * .05), (fondo * .5, h * .11), (fondo * .35, h * .16), (-fondo * .35, h * .16), (-fondo * .5, h * .11), (-fondo * .5, 0)], tinte, capa)
        n = max(1, round(L / paso)); r = paso * .36; f, s.fino = s.fino, True
        for i in range(n):
            c = M((i + .5) * L / n, h * .14); H = h * .7
            s.torno(c, [(r * .85, 0), (r * .85, H * .08), (r * .5, H * .14), (r * .95, H * .34), (r * .8, H * .5), (r * .42, H * .74), (r * .42, H * .82), (r * .8, H * .9), (r * .8, H)], tinte, capa, seg)
        s.fino = f
    def columna(s, c, y, h, r, tinte, capa=MARMOL, seg=16, tinte2=None):
        """Columna con basa ática, éntasis y capitel moldurado con ábaco."""
        c = np.array([c[0], y, c[1]]); t2 = tinte2 or tinte
        s.torno(c, [(r * 1.38, 0), (r * 1.38, r * .22), (r * 1.42, r * .3), (r * 1.42, r * .42), (r * 1.2, r * .55), (r * 1.18, r * .68), (r * 1.28, r * .76), (r * 1.26, r * .9), (r, r)], t2, capa, seg)
        s.torno(c, [(r, r), (r, h * .35), (r * .86, h - r * 2.1)], tinte, capa, seg)
        s.torno(c, [(r * .86, h - r * 2.1), (r, h - r * 2), (r * .95, h - r * 1.9), (r * 1.02, h - r * 1.1), (r * 1.45, h - r * .35), (r * 1.4, h - r * .3)], t2, capa, seg)
        s.caja(Marco(c, (1, 0, 0), (0, 1, 0), (0, 0, 1)), -r * 1.45, r * 1.45, h - r * .3, h, -r * 1.45, r * 1.45, t2, capa, 'b')
    def tejado(s, P, tinte='#b0694a', luz=0): s.cara(P, tinte, TEJA)
    def alero(s, a, b, dentro, tinte='#b0694a', caida=0.32, r=0.075, paso=0.2, largo_=0.42):
        """Hilada de tejas curvas sobre el borde de a hasta b (puntos 3D); dentro: vector horizontal hacia el tejado."""
        a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); e = (b - a) / L; d = n_(np.asarray(dentro, float)); q = n_(d + np.array([0, caida, 0])); up = n_(np.cross(e, -q)); up = up if up[1] > 0 else -up
        n = max(1, round(L / paso)); f, s.fino = s.fino, True; s.rug = .92
        for i in range(n):
            c = a + e * (i + .5) * L / n; k = s.rnd.uniform(.72, 1.12); t = tuple(min(255, int(x * k)) for x in hexa(tinte)); o = c - q * s.rnd.uniform(.05, .09)
            A = [(math.cos(x), math.sin(x)) for x in np.linspace(0, math.pi, 4)]
            G = [[p + (e * x * r + up * (y * r + .01)) * z for p, z in ((o, 1), (o + q * largo_, .85))] for x, y in A]
            if np.cross(G[1][0] - G[0][0], G[0][1] - G[0][0]) @ (e + up) < 0: G = G[::-1]
            s.rejilla(G, t, LISO)
            T_ = [o + (e * x * r + up * (y * r + .01)) for x, y in A]; s.cara(T_ if np.cross(T_[1] - T_[0], T_[2] - T_[0]) @ q < 0 else T_[::-1], tuple(int(x * .35) for x in t), LISO)
        s.fino = f; s.rug = None
    def cruz(s, c, h, g=0.05, tinte='#1d1f21', eje=(1, 0, 0)):
        c, e = np.asarray(c, float), np.asarray(eje, float); u = np.array([0, 1., 0]); s.barra(c, c + u * h, g, tinte); s.barra(c + u * h * .66 - e * h * .27, c + u * h * .66 + e * h * .27, g, tinte)
        for p in (c + u * h, c + u * h * .66 - e * h * .27, c + u * h * .66 + e * h * .27): s.torno(p - u * g, [(0, 0), (g, g * .5), (g, g * 1.5), (0, g * 2)], tinte, LISO, 6)
    def corn(s, pts, y, e, h, tinte, capa=ENLUCIDO, cerrado=False, perfil=None):
        """Cornisa horizontal en planta (puntos x, z con el exterior a la derecha del avance)."""
        s.barrido(SUELO(y), [(p[0], -p[1]) for p in pts], [(a * e, b * h) for a, b in (perfil or [(0, 0), (.35, .12), (.45, .4), (.8, .55), (1, .7), (1, .92), (0, 1)])], tinte, capa, cerrado)
    def zoc(s, pts, h, tinte, capa=MARMOL, e=.07, bajo=1.5, cerrado=False): s.barrido(SUELO(-bajo), [(p[0], -p[1]) for p in pts], [(0, 0), (e, 0), (e, h + bajo - .05), (e * .6, h + bajo), (0, h + bajo)], tinte, capa, cerrado)
    def hueco(s, M, q, prof=.3, marco=.15, sal=.045, jamba='#ddd6c6', carp='#4a3a2c', hojas=None, trav=(.33, .66), luz=0.0, capa=ENLUCIDO, moldura=False):
        s.jambas(M, q, prof, jamba, capa)
        if marco: s.marco(M, q, marco, sal, jamba, capa, moldura=moldura)
        s.ventana(M, q, prof - .04, carp, hojas or (2 if q[1][0] - q[0][0] > .9 else 1), trav, luz=luz, vidrio=cristal(s))
    def texto(s, pos, t, alto, tinte, capa=LISO, sep=1.0):
        """Rótulo de letras planas; pos(x, y) lleva cada punto (metros, centrado) a su sitio en el mundo."""
        c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = alto / .7; c.resolution_u = 2; c.align_x = 'CENTER'; c.space_character = sep; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); f, s.fino = s.fino, True; s.rug = .551   # .551: no da sombra de contacto
        for p in me.polygons:
            v = [me.vertices[i].co for i in p.vertices]
            if (v[1] - v[0]).cross(v[2] - v[0]).z < 0: v.reverse()
            s.cara([pos(q.x, q.y) for q in v], tinte, capa)
        s.fino = f; s.rug = None; bpy.data.objects.remove(o)
    # ---------------------------------------------------------------- salida
    def acabar(s):
        R = s.res; F = s.F; print(s.n, 'caras', len(F), 'cartas', len(s.cartas))
        # empaquetado de cartas por estantes, con la densidad más alta que quepa
        orden = sorted(range(len(s.cartas)), key=lambda k: -s.cartas[k][1])
        def meter(D):
            x = y = 4; alto = 0; P = {}
            for k in orden:
                w, h = (math.ceil(v * D) + 6 for v in s.cartas[k])
                if x + w > R: x = 4; y += alto; alto = 0
                if x + w > R or y + h > R: return None
                P[k] = (x + 3, y + 3); x += w; alto = max(alto, h)
            return P
        a, b = 1.0, 200.0
        for _ in range(30): m = (a + b) / 2; a, b = (m, b) if meter(m) else (a, m)
        D = a; pos = meter(D) or {}
        # malla de Blender: paños (con carta) y resto
        bl = lambda p: (p[0], -p[2], p[1])
        def malla(sel, nom):
            V, I = [], []
            for f in sel: b0 = len(V); V += [bl(p) for p in f[0]]; I.append(tuple(range(b0, len(V))))
            me = bpy.data.meshes.new(nom); me.from_pydata(V, [], I); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o
        nueva(); os.environ.setdefault('HILOS', '1'); esc = bpy.context.scene
        op, od = malla([f for f in F if f[6]], 'panos'), malla([f for f in F if not f[6]], 'detalle')
        uv = op.data.uv_layers.new(name='uso'); i = 0
        for f in F:
            if f[6]:
                k, q = f[6]
                for u, v in q: uv.data[i].uv = ((pos[k][0] + u * D) / R, 1 - (R - (pos[k][1] + v * D)) / R); i += 1
        suelo = bpy.data.meshes.new('suelo'); suelo.from_pydata([(-200, -200, -.02), (200, -200, -.02), (200, 200, -.02), (-200, 200, -.02)], [], [(0, 1, 2, 3)]); esc.collection.objects.link(bpy.data.objects.new('suelo', suelo))
        boceto = bool(os.environ.get('BOCETO')); uso = np.ones((8, 8, 3)) * (1, 0, .42) if boceto or not s.cartas else None if os.environ.get('REUSO') else s.hornear_uso(op, R)   # BOCETO=1: sin hornear, para probar formas; REUSO=1: vale el mapa ya horneado (solo cambian tintas)
        if uso is not None: Image.fromarray((np.clip(uso, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(SAL, f'lugar_{s.n}_uso.jpg'), quality=82)
        # oclusión por vértice en las piezas pequeñas
        V, I = [], []
        for f in F:
            if f[8] != .551: b0 = len(V); V += [tuple(p) for p in f[0]]; I.append(tuple(range(b0, len(V))))
        V += [(-300, -.02, -300), (300, -.02, -300), (300, -.02, 300), (-300, -.02, 300)]; I.append(tuple(range(len(V) - 4, len(V)))); bvh = BVHTree.FromPolygons(V, I)
        rs = np.random.RandomState(1); dirs = rs.normal(size=(20, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]; memo = {}
        def oc(p, n):
            if boceto: return 1.0
            k = (tuple(np.round(p, 2)), tuple(np.round(n, 1)))
            if k not in memo:
                o = Vector(p + n * .015); t = 0
                for d in dirs:
                    d = n_(d + n * 1.02); h = bvh.ray_cast(o, Vector(d), 1.2)
                    if h[0] is not None: t += 1 - h[3] / 1.2
                memo[k] = max(0.3, 1 - 1.05 * t / len(dirs))
            return memo[k]
        rec, idx, fino = [], [], []
        for P, U, N, t, capa, luz, carta, fi, ru in F:
            b0 = len(rec); c = np.mean(P, 0); mz = 0.0
            if not carta and not boceto:   # en caras largas la sombra de las puntas no se arrastra por todo el tramo
                mz = min(1.0, max(0.0, max(np.linalg.norm(p - c) for p in P) - .45) / 1.0); me_ = np.mean([oc(c + (p - c) * .45, N[0]) for p in P]) if mz else 1.0
            for i, p in enumerate(P):
                q = (0.5 / R, 0.5 / R) if not carta else ((pos[carta[0]][0] + carta[1][i][0] * D) / R, (R - (pos[carta[0]][1] + carta[1][i][1] * D)) / R)
                ao = 1.0 if carta else oc(p + (c - p) * .06, N[i]) * (1 - mz) + me_ * mz if not boceto else 1.0; rec.append((*p, *N[i], *U[i], *q, *(x / 255 for x in t), capa, ao, luz, ru))
            for j in range(1, len(P) - 1): idx.append((b0, b0 + j, b0 + j + 1)); fino.append(fi)
        glb(s.n, np.array(rec), np.array(idx), np.array(fino), s.extra | dict(ancla=[float(v) for v in s.ancla])); return s
    def hornear_uso(s, o, R):
        """R oclusión, G chorretones y mugre bajo los resaltes, B variación amplia y humedad junto al suelo."""
        m = bpy.data.materials.new('uso'); m.use_nodes = True; t = m.node_tree; N, K = t.nodes, t.links; N.clear()
        def nd(k, **p):
            x = N.new(k)
            for a, v in p.items(): setattr(x, a, v)
            return x
        def mt(op, a, b=0.0, cl=True):
            x = nd('ShaderNodeMath', operation=op, use_clamp=cl)
            for q, v in zip(x.inputs, (a, b)): K.new(v, q) if hasattr(v, 'is_output') else setattr(q, 'default_value', v)
            return x.outputs[0]
        geo = nd('ShaderNodeNewGeometry'); pos = geo.outputs['Position']
        def ruido(esc, d=5):
            mp = nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value = esc; K.new(pos, mp.inputs[0]); x = nd('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = 1; x.inputs['Detail'].default_value = d; K.new(mp.outputs[0], x.inputs['Vector']); return x.outputs[0]
        ao = nd('ShaderNodeAmbientOcclusion', samples=24); ao.inputs['Distance'].default_value = 1.4
        # «techo»: qué parte del cielo tapa algo justo encima; con ruido estirado en vertical da los regueros
        def techo(dist, incl):
            a = nd('ShaderNodeAmbientOcclusion', samples=24); a.inputs['Distance'].default_value = dist; v = nd('ShaderNodeVectorMath', operation='ADD'); K.new(geo.outputs['Normal'], v.inputs[0]); v.inputs[1].default_value = (0, 0, incl)
            w = nd('ShaderNodeVectorMath', operation='NORMALIZE'); K.new(v.outputs[0], w.inputs[0]); K.new(w.outputs[0], a.inputs['Normal']); return mt('SUBTRACT', 1.0, a.outputs['AO'])
        reg = mt('MULTIPLY', mt('SUBTRACT', ruido((2.6, 2.6, .10), 6), .44), 5.0); fin = mt('MULTIPLY', mt('SUBTRACT', ruido((11, 11, .22), 3), .42), 3.0)
        g = mt('MULTIPLY', mt('MULTIPLY', techo(4.5, 2.2), 2.6), mt('ADD', mt('MULTIPLY', reg, .75), mt('MULTIPLY', fin, .35)))
        g = mt('ADD', g, mt('MULTIPLY', mt('SUBTRACT', 1.0, ao.outputs['AO']), .35))
        z = nd('ShaderNodeSeparateXYZ'); K.new(pos, z.inputs[0]); hum = mt('MULTIPLY', mt('SUBTRACT', 1.0, mt('DIVIDE', z.outputs[2], 1.7)), ruido((.9, .9, 1.6)))
        b = mt('ADD', mt('MULTIPLY', ruido((.35, .35, .3), 7), .8), mt('MULTIPLY', hum, .7)); b = mt('ADD', b, 0.0)
        c = nd('ShaderNodeCombineColor'); K.new(ao.outputs['AO'], c.inputs[0]); K.new(g, c.inputs[1]); K.new(b, c.inputs[2]); e = nd('ShaderNodeEmission'); K.new(c.outputs[0], e.inputs[0]); out = nd('ShaderNodeOutputMaterial'); K.new(e.outputs[0], out.inputs[0])
        im = bpy.data.images.new('uso', R, R, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (1, 0, .4, 1); tn = nd('ShaderNodeTexImage'); tn.image = im; N.active = tn; o.data.materials.append(m)
        px = np.tile(np.array([1, 0, .4, 1], np.float32), R * R); im.pixels.foreach_set(px); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        esc = bpy.context.scene; esc.cycles.samples = int(os.environ.get('MUESTRAS', 12)); esc.render.bake.margin = 6; esc.render.bake.use_clear = False; bpy.ops.object.bake(type='EMIT', use_clear=False)
        a = np.empty(R * R * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(R, R, 4)[::-1, :, :3]

def glb(nombre, rec, idx, fino, extra={}):
    """GLB compacto a mano: normales y colores en bytes, UV en enteros (1/256 m); los triángulos finos van al final del índice."""
    q = np.zeros(len(rec), np.dtype([('p', '<f4', 3), ('n', 'i1', 4), ('u', '<i2', 2), ('w', '<u2', 2), ('c', 'u1', 4), ('m', 'u1', 4)]))
    q['p'] = np.round(rec[:, :3], 3); q['n'][:, :3] = np.round(np.clip(rec[:, 3:6], -1, 1) * 127); q['u'] = np.clip(np.round(rec[:, 6:8] * 256), -32767, 32767); q['w'] = np.round(np.clip(rec[:, 8:10], 0, 1) * 65535)
    q['c'][:, :3] = np.round(rec[:, 10:13] * 255); q['c'][:, 3] = 255; q['m'][:, 0] = rec[:, 13]; q['m'][:, 1] = np.round(rec[:, 14] * 255); q['m'][:, 2] = np.round(rec[:, 15] * 255); q['m'][:, 3] = np.round(rec[:, 16] * 255)
    un, inv = np.unique(q, return_inverse=True); idx = inv.reshape(-1)[idx]; idx = np.concatenate([idx[~fino], idx[fino]]); base = int((~fino).sum()) * 3
    ok = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2]); base -= int((~ok[:base // 3]).sum()) * 3; idx = idx[ok]
    T = '<u2' if len(un) < 65535 else '<u4'; bi = idx.astype(T).tobytes(); bi += b'\0' * (-len(bi) % 4); bv = un.tobytes(); st = un.dtype.itemsize; ct = {'<u2': 5123, '<u4': 5125}[T]; n = len(un)
    A = lambda off, c, t, nm=False, **k: dict(bufferView=0, byteOffset=off, componentType=c, count=n, type=t, **({'normalized': True} if nm else {}), **k)
    g = dict(asset=dict(version='2.0', generator='lugares.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=nombre)],
             meshes=[dict(name=nombre, extras=dict(base=base, **extra), primitives=[dict(attributes=dict(POSITION=0, NORMAL=1, TEXCOORD_0=2, TEXCOORD_1=3, COLOR_0=4, _M=5), indices=6)])], buffers=[dict(byteLength=len(bv) + len(bi))],
             bufferViews=[dict(buffer=0, byteOffset=0, byteLength=len(bv), byteStride=st, target=34962), dict(buffer=0, byteOffset=len(bv), byteLength=len(bi), target=34963)],
             accessors=[A(0, 5126, 'VEC3', min=un['p'].min(0).tolist(), max=un['p'].max(0).tolist()), A(12, 5120, 'VEC3', True), A(16, 5122, 'VEC2'), A(20, 5123, 'VEC2', True), A(24, 5121, 'VEC4', True), A(28, 5121, 'VEC4'), dict(bufferView=1, componentType=ct, count=idx.size, type='SCALAR')])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); B = bv + bi; os.makedirs(SAL, exist_ok=True); f = os.path.join(SAL, f'lugar_{nombre}.glb')
    open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(B)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + B)
    print('GLB', nombre, len(idx), 'tris (base', base // 3, ')', n, 'vértices', os.path.getsize(f) // 1024, 'KB; uso', os.path.getsize(f[:-4] + '_uso.jpg') // 1024, 'KB')

def mosaicos(origen, tam=1024):
    """Pasa los mapas de Poly Haven (origen/<id>_{Diffuse,nor_gl,Rough}_1k.jpg) a lugar_mos_*."""
    for nom, i, _ in MOSAICO.values():
        if not os.path.exists(f'{origen}/{i}_Diffuse_1k.jpg'): continue
        L = lambda m: np.asarray(Image.open(f'{origen}/{i}_{m}_1k.jpg').convert('RGB').resize((tam, tam), Image.LANCZOS), np.float32) / 255
        c = L('Diffuse') ** 2.2; c = c / c.mean((0, 1)); c = c.mean(2, keepdims=True) * .45 + c * .55 if nom not in ('teja', 'plana') else c   # color relativo: el tono lo pone la obra
        if nom in ('enlucido', 'plana', 'tabla'):   # sin manchas grandes: no se nota que el mosaico se repite
            g = c.mean(2); f = np.fft.fft2(g); y, x = np.meshgrid(np.fft.fftfreq(tam) * tam, np.fft.fftfreq(tam) * tam, indexing='ij'); g = np.real(np.fft.ifft2(f * np.exp(-(x * x + y * y) / 50))); c = c / np.clip(g, .3, 3)[..., None]
        c = np.clip(c * .5, 0, 1) ** (1 / 2.2); n = L('nor_gl'); n[..., 2] = L('Rough')[..., 0]
        for a, k, q in ((c, 'col', 74), (n, 'nor', 74)): Image.fromarray((a * 255 + .5).astype(np.uint8)).save(os.path.join(SAL, f'lugar_mos_{nom}_{k}.jpg'), quality=q - 14 * (nom == 'plana'), subsampling=0 if k == 'nor' else 2)

# ================================================================ obras
OBRAS = {}
def obra(nombre, indice, res=1024):
    """Registra una obra sobre el edificio `indice` del catastro (posición en data/world.json)."""
    def d(f): OBRAS[nombre] = (f, indice, res); return f
    return d
def huella(i, mem={}):
    if not mem:
        b = json.load(open(os.path.join(RAIZ, 'data', 'world.json')))['buildings']; n = np.array(b['n']); mem['a'] = np.concatenate([[0], np.cumsum(n)]); mem['p'] = np.array(b['p'], float).reshape(-1, 2)
    a, b = mem['a'][i], mem['a'][i + 1]; return np.cumsum(mem['p'][a:b], 0) / 10

def cristal(s): return s.rnd.choice(['#14181b', '#1b2023', '#23292c', '#2f3433', '#4a473f'])
def campana(s, c, r, tinte='#4c4a3c'):
    f, s.fino = s.fino, True
    s.torno(np.asarray(c, float), [(0, r * .2), (r * .72, r * .25), (r, 0), (r * .93, r * .14), (r * .74, r * .5), (r * .6, r * 1.1), (r * .5, r * 1.45), (r * .25, r * 1.62), (0, r * 1.66)], tinte, LISO, 10); s.fino = f
def reloj(s, M, r, hora=(7, 15), tinte='#e9e6dc', aro='#ded8ca'):
    """Esfera con aro moldurado, números romanos de verdad y agujas."""
    O = lambda k, n=28: ovalo(0, 0, r * k, r * k, n)
    s.barrido(M, O(1), [(r * .3, 0), (r * .3, .07), (r * .2, .12), (r * .08, .1), (0, .05), (0, .0)], aro, ENLUCIDO, True); s.fondo(M, O(1), 0.03, tinte, LISO, luz=.5)
    f, s.fino = s.fino, True; neg = '#1c1c1e'
    def trazo(a, b, g, w=.036): a, b = np.array(a), np.array(b); t = n_(b - a); q = np.array([-t[1], t[0]]) * g / 2; s.cara([M(*(a - q), w), M(*(b - q), w), M(*(b + q), w), M(*(a + q), w)], neg, LISO)
    ROM = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']
    for h, txt in enumerate(ROM):
        a = h * math.pi / 6; rad = np.array([math.sin(a), math.cos(a)]); tan = np.array([math.cos(a), -math.sin(a)]); an = {'I': .055, 'V': .11, 'X': .12}; W = sum(an[c] for c in txt); x = -W / 2
        for c in txt:
            w = an[c]; P = lambda q, k: rad * r * k + tan * r * (x + w * q)
            if c == 'I': trazo(P(.5, .66), P(.5, .86), r * .028)
            elif c == 'V': trazo(P(.12, .86), P(.5, .66), r * .034); trazo(P(.88, .86), P(.5, .66), r * .018)
            else: trazo(P(.1, .86), P(.9, .66), r * .034); trazo(P(.9, .86), P(.1, .66), r * .018)
            x += w
    for m in range(0, 60, 1 if r > .75 else 5): a = m * math.pi / 30; q = np.array([math.sin(a), math.cos(a)]); trazo(q * r * .9, q * r * (.95 if m % 5 else .97), r * (.012 if m % 5 else .03))
    for a, l, g in (((hora[0] + hora[1] / 60) * math.pi / 6, .5, .06), (hora[1] * math.pi / 30, .74, .04)): q = np.array([math.sin(a), math.cos(a)]); trazo(-q * r * .12, q * r * l, r * g, .05)
    s.fino = f

@obra('sanpedro', 5044)
def san_pedro(s):
    """Iglesia de San Pedro Apóstol. Foto: Anidae, CC BY-SA 4.0; color actual, por una foto municipal de julio de 2025."""
    s.extra |= dict(mugre=[.86, .77, .62], foco=1.0)
    H = huella(5044); A, B = H[1], H[2]; C = s.ancla; F = fachada(A - C, B - C); W = largo(A, B); s.extra['apoyo'] = [list(map(float, F(W / 2, 0, 1)[[0, 2]]))]
    AM, BL, PL, NE = '#ead8b8', '#efebe1', '#54575f', '#26292c'
    SK = -0.085; X = lambda u, d: F(u + SK * d, 0, -d)[[0, 2]]          # planta: a lo largo y hacia el fondo (la huella va sesgada)
    pro = lambda e, h: [(0, 0), (e * .35, h * .12), (e * .45, h * .4), (e * .8, h * .55), (e, h * .7), (e, h * .92), (0, h)]
    def cornisa(pts, y, e=.2, h=.3, cerrado=False): s.barrido(SUELO(y), [(p[0], -p[1]) for p in pts], pro(e, h), BL, ENLUCIDO, cerrado)
    def zocalo(pts, h=1.1): s.barrido(SUELO(-1.5), [(p[0], -p[1]) for p in pts], [(0, 0), (.07, 0), (.07, h + 1.46), (.05, h + 1.5), (0, h + 1.5)], PL, MARMOL)
    def hueco(M, q, prof=.32, luz=0.0, reja=True, marco=.15, vent=True):
        s.jambas(M, q, prof, BL); s.marco(M, q, marco, .045, BL)
        if vent: s.ventana(M, q, prof - .04, '#3a2a20', 2 if q[1][0] - q[0][0] > .9 else 1, (.33, .66), luz=luz, vidrio=cristal(s))
    u1, u2 = 5.65, 11.25; T = W - u2     # cuerpo izquierdo | portada | torre
    h1, h2, h3, h4 = 6.1, 11.6, 17.15, 22.3
    # ------------------------------------------------ portada con remate mixtilíneo
    uc = (u1 + u2) / 2; ap = 12.5; hb = 10.9
    cur = [(u2, hb), (u2 - .45, hb + .05), (u2 - .75, hb + .42)] + [(uc + x, ap - 1.05 * (abs(x) / 2.05) ** 1.7) for x in np.linspace(2.0, -2.0, 11)] + [(u1 + .75, hb + .42), (u1 + .45, hb + .05), (u1, hb)]
    puerta = arco(uc - 1.42, uc + 1.42, 0, 4.15, .55, 8); vent = rect(uc - .82, uc + .82, 5.5, 8.6)
    s.pared(F, [(u1, -1.5), (u2, -1.5)] + cur, [puerta, vent], AM); s.jambas(F, puerta, .9, BL, suelo=False); s.marco(F, puerta, .24, .06, BL, abierto=True); hueco(F, vent); s.cara([F(u2 - .12, 0, -.02), F(u2 + .12, 0, -.02), F(u2 + .12, h2, -.02), F(u2 - .12, h2, -.02)], AM, ENLUCIDO)   # tapa la junta con la torre
    s.barrido(F, [(u, v) for u, v in cur], [(0, -.35), (0, .1), (.1, .16), (.2, .24), (.26, .24), (.3, .1), (.3, -.35)], BL)
    for a, b in zip(cur, cur[1:]):
        if abs(a[0] - uc) < 2.4 and abs(b[0] - uc) < 2.4: s.alero(F(*a, .28) + (0, .3, 0), F(*b, .28) + (0, .3, 0), -F.ez, caida=.05, largo_=.6)
    s.cruz(F(uc, ap + .3, -.1), 1.35, .06, eje=F.ex)
    # portón abierto hacia dentro y cancela al fondo, casi a oscuras
    for sg in (-1, 1): s.caja(F, uc + sg * 1.36 - .05, uc + sg * 1.36 + .05, 0, 3.9, -2.1, -.75, '#33241a', TABLA)
    s.caja(F, uc - 1.6, uc + 1.6, 0, 4.3, -3.4, -.9, '#3a2f26', ENLUCIDO, 'f', True)
    s.fondo(F, arco(uc - 1.0, uc + 1.0, 0, 3.3, .5, 8), -3.38, '#0b0908', LISO); s.cara([F(uc - 1.42, .02, 0), F(uc + 1.42, .02, 0), F(uc + 1.6, .02, -3.4), F(uc - 1.6, .02, -3.4)], '#5b564f', MARMOL)
    s.caja(F, uc - 1.32, uc - 1.0, 1.55, 2.05, -.02, .02, '#c9b23a', LISO)
    # ------------------------------------------------ cuerpo izquierdo, de dos alturas
    hl = 8.7; vb = rect(3.25, 4.05, 2.15, 3.75); arr = arco(3.3, 4.2, 6.35, 8.0, n=8); pb = rect(.55, 1.4, 4.35, 6.0) if False else rect(.5, 1.3, 2.0, 3.7)
    s.pared(F, rect(0, u1, -1.5, hl), [vb, arr, pb], AM)
    for q in (vb, pb): hueco(F, q)
    hueco(F, arr)
    lat = fachada(X(0, 24.4), X(0, 0)); Ls = largo(X(0, 24.4), X(0, 0)); vl = [rect(k, k + .9, 2.2, 3.8) for k in (4, 9, 14)] + [arco(k - .1, k + 1.0, 6.2, 7.9, n=8) for k in (4, 9, 14, 19)]; bp = rect(Ls - 1.75, Ls - .75, 4.4, 6.0) if False else None
    s.pared(lat, rect(0, Ls, -1.5, hl), vl, AM)
    for q in vl: hueco(lat, q)
    cornisa([X(0, 24.4), X(0, 0), X(u1, 0)], h1 - .3); cornisa([X(0, 24.4), X(0, 0), X(u1, 0)], hl - .28, .24, .3); zocalo([X(0, 24.4), X(0, 0), X(uc - 1.66, 0)])
    # balcón de la esquina
    bm = F.mover(.15, 3.95); s.caja(bm, 0, 1.5, 0, .16, 0, .62, BL, ENLUCIDO, 't'); s.barrido(bm, [(0, 0), (1.5, 0)], [(-.02, 0), (.0, .5), (.18, .4), (.3, .12), (.3, 0)][::-1], BL); s.reja(bm, .04, 1.46, .2, 1.1, .58, vuelta=.56, tinte='#cfcabd')
    # ------------------------------------------------ torre
    e = .035; TW = [X(u2, 0), X(W, 0), X(W, T), X(u2, T)]
    tf = [(fachada(X(u2, 0), X(W, 0)), T), (fachada(X(W, 0), X(W, T)), T), (fachada(X(W, T), X(u2, T)), T), (fachada(X(u2, T), X(u2, 0)), T)]
    for i, (M, L) in enumerate(tf):
        c = L / 2; q1 = [rect(c - .4, c + .4, 2.3, 3.8)] if i == 0 else []; q2 = [rect(c - .4, c + .4, 8.2, 9.8)] if i == 0 else []
        cam_ = arco(c - .82, c + .82, h3 + .5, h3 + 4.0, n=12)
        y0 = -1.5 if i < 2 else 5.5
        s.pared(M, rect(0, L, y0, h1), q1, AM); s.pared(M, rect(0, L, h1, h2), q2, AM); s.pared(M, rect(0, L, h2, h3), [], AM); s.pared(M, rect(0, L, h3, h4), [cam_], AM)
        for q in q1 + q2: hueco(M, q)
        s.jambas(M, cam_, .55, BL); s.marco(M, cam_, .22, .06, BL)
        # balconcillo curvo del campanario
        ar = [(c + .98 * math.cos(t), .55 * math.sin(t)) for t in np.linspace(math.pi, 0, 9)]; P = Marco(M(0, h3 + .5, 0), M.ex, M.ez, -M.ey)
        for k, (y, z) in enumerate(((0, 1.0), (.09, 1.0), (.09, .93), (.2, .8), (.42, .5), (.62, .12))):
            if k: s.rejilla([[M(c + (u - c) * zz, h3 + .5 - yy, v * zz) for yy, zz in (ant, (y, z))] for u, v in ar][::-1], BL, ENLUCIDO, suave=True)
            ant = (y, z)
        s.cara([M(u, h3 + .5, v) for u, v in ar][::-1], BL, ENLUCIDO)
        if True:
            f, s.fino = s.fino, True
            for k, (u, v) in enumerate(ar):
                uu, vv = c + (u - c) * .95, v * .95
                s.barra(M(uu, h3 + .5, vv), M(uu, h3 + 1.45, vv), .018, NE, lados=3)
                if k: s.barra(M(*pp[:1], h3 + 1.45, pp[1]), M(uu, h3 + 1.45, vv), .035, NE)
                if k: um, vm = (uu + pp[0]) / 2, (vv + pp[1]) / 2; s.barra(M(um, h3 + .5, vm), M(um, h3 + 1.45, vm), .018, NE, lados=3)
                pp = (uu, vv)
            s.fino = f
        if i in (0, 1): campana(s, M(c, h3 + 1.55, -.75), .55); s.barra(M(c - .82, h3 + 2.62, -.75), M(c + .82, h3 + 2.62, -.75), .14, '#3a3128')
        for yy in (h1, h2, h3): pass
    s.cara([(p[0], h3 + .3, p[1]) for p in TW], '#4a443b', LISO)
    for y in (h1 - .3, h2 - .3, h3 - .3): cornisa(TW, y, .2, .3, True)
    cornisa(TW, h4 - .25, .3, .32, True); zocalo([X(uc + 1.66, 0), X(W, 0), X(W, 24.5)]); reloj(s, tf[0][0].mover(T / 2 - .1, 13.95), .82)
    # cubierta a cuatro aguas con teja, bola y veleta
    ctr = np.mean([(p[0], p[1]) for p in TW], 0); vo = .42; E_ = [np.array(p) + n_(np.array(p) - ctr) * vo * 1.41 for p in TW]; cu = np.array([ctr[0], h4 + 1.55, ctr[1]])
    for a, b in zip(E_, E_[1:] + E_[:1]):
        a3, b3 = np.array([a[0], h4 + .1, a[1]]), np.array([b[0], h4 + .1, b[1]]); s.tejado([a3, b3, cu]); m = (a3 + b3) / 2; s.alero(a3, b3, (cu - m) * (1, 0, 1), caida=.5); s.barra(a3, cu, .17, '#a4614a', lados=6)
        s.cara([a3 - (0, .06, 0), (ctr[0], h4 + .04, ctr[1]), b3 - (0, .06, 0)], '#8d6a52', LISO)
    s.torno(cu - (0, .15, 0), [(.3, 0), (.22, .25), (.1, .32), (.05, .45), (.05, 2.0), (0, 2.02)], '#2c2d2e', LISO, 8)
    s.cruz(cu + (0, 1.5, 0), .95, .035, eje=F.ex); s.caja(Marco(cu + (0, 1.05, 0), F.ex, F.ey, F.ez), -.5, .5, -.02, .02, -.01, .01, NE); s.caja(Marco(cu + (0, 1.05, 0), F.ex, F.ey, F.ez), -.62, -.2, -.12, .14, -.008, .008, NE); s.barra(cu + (0, .7, 0) - F.ez * .4, cu + (0, .7, 0) + F.ez * .4, .025, NE)
    # placas de fundición
    for u, v in ((W - T * .37, 4.65), (2.2, 4.3)):
        q = [(u + (.42 + .06 * math.cos(6 * t)) * math.cos(t), v + (.42 + .06 * math.cos(6 * t)) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
        s.barrido(F, q, [(0, 0), (0, .05), (-.05, .06), (-.09, .035)], '#1f2022', LISO, True); s.fondo(F, q, .036, '#242628', LISO); s.barrido(F, ovalo(u, v, .22, .27, 14), [(0, .03), (0, .075), (-.2, .09)], '#2b2d2f', LISO, True)
    # ------------------------------------------------ nave, costado de levante y cabecera
    D0, D1 = 24.4, 28.7; fondo_ = lambda u: D0 + (D1 - D0) * u / W; yn, yc = 10.2, 11.9
    dch = fachada(X(W, T), X(W, D1)); Ld = largo(X(W, T), X(W, D1)); vd = [arco(k, k + 1.1, 4.2, 6.0, n=8) for k in (4, 10, 16)]; hr = 7.0
    s.pared(dch, rect(0, Ld, -1.5, hr), vd, AM); [hueco(dch, q) for q in vd]; cornisa([X(W, T), X(W, D1)], hr - .28)
    tr = fachada(X(W, D1), X(0, D0)); Lt = largo(X(W, D1), X(0, D0)); k = Lt / W; s.pared(tr, [(0, -1.5), (Lt, -1.5), (Lt, hl), ((W - u1) * k, hl + .9), ((W - u1) * k, yn), ((W - uc) * k, yc), ((W - u2) * k, yn), ((W - u2) * k, hr + 1.1), (0, hr)], [], AM)
    P3 = lambda u, d, y: np.array([*X(u, d)[:1], y, X(u, d)[1]])
    for (ua, ub, ya, yb, d0) in ((-.35, u1, hl, hl + .95, .15), (W + .35, u2, hr, hr + 1.15, T)):
        q = [P3(ua, d0, ya), P3(ub, d0, yb), P3(ub, fondo_(ub) + .3, yb), P3(ua, fondo_(ub if ua < 0 else W) + .3, ya)]; s.tejado(q if ua > 0 else q[::-1]); s.alero(q[0], q[3], X(uc, 5)[[0, 0]] * 0 @ np.eye(2) if False else F.ex * (1 if ua < 0 else -1), caida=.2)
    s.tejado([P3(0, .15, hl + .02), P3(u1, .15, hl + .02), P3(u1, .2, hl + .95), P3(0, .2, hl + .05)])
    s.alero(P3(-.2, -.25, hl + .02), P3(u1, -.25, hl + .02), -F.ez, caida=.12, largo_=.7)
    for ua, sg in ((u1, 1), (u2, -1)):
        m = fachada(X(ua, D0 + 1.5), X(ua, .3)) if sg > 0 else fachada(X(ua, .3), X(ua, D0 + 3)); L = largo(X(ua, .3), X(ua, D0 + (1.5 if sg > 0 else 3))); vs = [arco(j, j + 1, 9.95 - .9, 10.0, .3, 5) for j in ()]
        s.pared(m, rect(0, L, hr, yn), vs, AM); q = [P3(ua - sg * .3, .3, yn - .1), P3(uc, .3, yc), P3(uc, fondo_(uc) + .3, yc), P3(ua - sg * .3, fondo_(ua) + .3, yn - .1)]; s.tejado(q[::-1] if sg > 0 else q); s.alero(q[0], q[3], F.ex * sg, caida=.4)
    s.barra(P3(uc, .3, yc), P3(uc, fondo_(uc) + .3, yc), .2, '#a4614a', lados=6)

def tablas(s, M, u0, u1, v0, v1, w, tinte, paneles=(2, 4), clavos=True):
    """Hoja de portón de madera con cuarterones y clavos."""
    s.caja(M, u0, u1, v0, v1, w - .07, w, tinte, TABLA); nu, nv = paneles; W, H = (u1 - u0) / nu, (v1 - v0) / nv; osc = tuple(int(c * .72) for c in hexa(tinte)); f, s.fino = s.fino, True
    for i in range(nu):
        for j in range(nv): a, b, c, d = u0 + i * W + W * .14, u0 + (i + 1) * W - W * .14, v0 + j * H + H * .1, v0 + (j + 1) * H - H * .1; s.barrido(M, rect(a, b, c, d), [(0, w), (-.03, w + .025), (-.06, w + .004)], osc, TABLA, True)
    s.rug = .45
    if clavos:
        for i in range(nu * 2 + 1):
            for j in range(nv + 1): u, v = u0 + .06 + i * (u1 - u0 - .12) / (nu * 2), v0 + .06 + j * (v1 - v0 - .12) / nv; s.cara([M(u - .022, v, w + .003), M(u, v - .022, w + .003), M(u, v, w + .025)], '#2a2622', LISO); s.cara([M(u, v - .022, w + .003), M(u + .022, v, w + .003), M(u, v, w + .025)], '#2a2622', LISO); s.cara([M(u + .022, v, w + .003), M(u, v + .022, w + .003), M(u, v, w + .025)], '#2a2622', LISO); s.cara([M(u, v + .022, w + .003), M(u - .022, v, w + .003), M(u, v, w + .025)], '#2a2622', LISO)
    s.rug = None; s.fino = f

def cimborrio(s, M, u, d, y, r, alto, flecha, tw, tt, lados=8, giro=math.pi / 8, linterna=True, huecos=0, corn='#ddd2b8'):
    """Tambor poligonal con cornisa y cúpula de teja a gajos; u, d en el plano del marco M (d hacia el fondo)."""
    c = M(u, 0, -d); P = lambda rr, yy, k: c + M.ex * rr * math.cos(giro + 2 * math.pi * k / lados) - M.ez * rr * math.sin(giro + 2 * math.pi * k / lados) + np.array([0, yy, 0])
    V = [P(r, 0, k)[[0, 2]] for k in range(lados)]
    for k in range(lados):
        F_ = fachada(V[k], V[(k + 1) % lados]); L = largo(V[k], V[(k + 1) % lados]); q = [arco(L / 2 - .38, L / 2 + .38, y + alto * .22, y + alto * .74, n=6)] if huecos else []
        s.pared(F_, rect(0, L, y - 1.2, y + alto), q, tw)
        for h in q: s.jambas(F_, h, .35, tw); s.fondo(F_, h, -.34, '#4a3a30', VIDRIO)
    s.corn(V, y + alto - .32, .28, .34, corn, cerrado=True, perfil=[(0, 0), (.3, .1), (.3, .3), (.65, .42), (.65, .6), (1, .72), (1, .95), (0, 1)])
    A = np.linspace(0, math.pi / 2, 9); R = r + .42; s.rug = .92
    for k in range(lados):
        G = [[P(R * math.cos(a) ** .9 if a < math.pi / 2 - .01 else .12, y + alto + .02 + flecha * math.sin(a), kk) for a in A] for kk in (k, k + 1)]
        L0 = np.linalg.norm(G[0][0] - G[1][0]); H = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.array(G[0]), axis=0), axis=1))])
        for j in range(len(A) - 1):
            lj = np.linalg.norm(G[0][j] - G[1][j]), np.linalg.norm(G[0][j + 1] - G[1][j + 1])
            s.cara([G[0][j], G[1][j], G[1][j + 1], G[0][j + 1]], tt, TEJA, [(-lj[0] / 2, H[j]), (lj[0] / 2, H[j]), (lj[1] / 2, H[j + 1]), (-lj[1] / 2, H[j + 1])])
            s.barra(G[0][j], G[0][j + 1], .15, tuple(int(x * .9) for x in hexa(tt)), lados=6)
        m = (G[0][0] + G[1][0]) / 2; s.alero(G[0][0], G[1][0], (c - m) * (1, 0, 1), tt, caida=1.0, paso=.22)
    s.rug = None; top = c + np.array([0, y + alto + flecha, 0]); return top

@obra('sanjavier', 64708)
def san_javier(s):
    """Iglesia de San Francisco Javier. Fotos: Nurialsl (fachada) y Joanbanjo (cabecera), CC BY-SA 4.0."""
    H = huella(64708); A, B = H[5], H[0]; C = s.ancla; F = fachada(A - C, B - C); W = largo(A, B); X = lambda u, d: F(u, 0, -d)[[0, 2]]; P3 = lambda u, d, y: F(u, y, -d)
    CR, SA, TE, LA = '#e6dcc0', '#e3c09c', '#9d5b46', '#a5876f'; s.extra |= dict(mugre=[.74, .7, .58], foco=1.0, apoyo=[list(map(float, X(W / 2, -1)))])
    e1, e2, e3, e4 = .62, 5.1, 13.0, W - .62; pw = .72; yc, y1, y2, ye = 6.15, 12.05, 16.5, 21.1; D = 43.0; c = (e2 + pw + e3) / 2
    # ------------------------------------------------ fachada pantalla
    puerta = rect(c - 1.18, c + 1.18, 0, 3.62); nicho = arco(c - .62, c + .62, 6.55, 8.55, n=12); ven = rect(e3 + 2.35, e3 + 2.82, 6.72, 7.25); vt = rect(e3 + 2.0, e3 + 2.62, 12.3, 12.95); oj = ovalo(e3 + 2.4, 13.75, .62, .62, 24)
    sil = [(0, -1.5), (W, -1.5), (W, y1), (c + 3.6, y1), (c + 3.6, 13.6), (c - 3.6, 13.6), (c - 3.6, y1), (0, y1)]
    s.pared(F, sil, [puerta, nicho, ven], CR)
    for u0 in (0, e2, e3 + .1, W - pw): s.caja(F, u0, u0 + pw, -1.5, y1 - .3, -.02, .09, SA, ENLUCIDO, 'tab')
    for a, b in ((c - 3.6, c - 2.0), (c + 2.0, c + 3.6)): s.caja(F, a, b, y1 - .55, 13.4, -.02, .07, SA, ENLUCIDO, 't')
    s.caja(F, c - 2.0, c + 2.0, 12.75, 13.4, -.02, .07, SA, ENLUCIDO, 't'); s.caja(F, e2 + pw, c - 3.5, y1 - .55, y1, -.02, .07, SA, ENLUCIDO, 't'); s.caja(F, c + 3.5, e3 + .1, y1 - .55, y1, -.02, .07, SA, ENLUCIDO, 't')
    s.caja(F, 0, W, -1.5, 1.0, -.02, .12, '#d8cbb0', ENLUCIDO, 't') if False else None
    s.zoc([X(0, D), X(0, 0), X(c - 1.5, 0)], 1.0, '#d3c8ae', ENLUCIDO, .11); s.zoc([X(c + 1.5, 0), X(W, 0), X(W, 38)], 1.0, '#d3c8ae', ENLUCIDO, .11)
    co = [(0, 0), (.4, .1), (.4, .3), (.75, .45), (.75, .6), (1, .7), (1, .93), (0, 1)]
    s.corn([X(0, 20), X(0, 0), X(c - 2.35, 0)], yc, .2, .36, SA, perfil=co); s.corn([X(c + 2.35, 0), X(W, 0), X(W, 4.75)], yc, .2, .36, SA, perfil=co)
    s.corn([X(0, .5), X(0, 0), X(c - 3.6, 0)], y1 - .32, .24, .4, SA, perfil=co); s.corn([X(c + 3.6, 0), X(W, 0), X(W, 4.75), X(W - 4.9, 4.75)], y1 - .32, .24, .4, SA, perfil=co); s.corn([X(c - 3.6, .5), X(c - 3.6, 0), X(c + 3.6, 0), X(c + 3.6, .5)], 13.36, .2, .34, SA, perfil=co)
    s.cara([P3(0, 0, y1), P3(c - 3.6, 0, y1), P3(c - 3.6, .5, y1), P3(0, .5, y1)], SA, ENLUCIDO); s.cara([P3(c - 3.6, 0, 13.69), P3(c + 3.6, 0, 13.69), P3(c + 3.6, .5, 13.69), P3(c - 3.6, .5, 13.69)], SA, ENLUCIDO)
    f, s.fino = s.fino, True
    # festón bajo la cornisa intermedia y crestería de florones arriba
    for u in np.arange(e2 + pw + .12, e3, .33):
        if abs(u - c) > 2.3: s.rejilla([[F(u + .13 * math.cos(t), yc + .02 - .19 * math.sin(t), w) for w in (.09, 0)] for t in np.linspace(math.pi, 0, 6)][::-1], SA, ENLUCIDO); s.cara([F(u + .13 * math.cos(t), yc + .02 - .19 * math.sin(t), .09) for t in np.linspace(math.pi, 0, 6)], SA, ENLUCIDO)
    def floron(p, k=1.0): s.torno(p, [(.05 * k, 0), (.05 * k, .08 * k), (.1 * k, .14 * k), (.115 * k, .21 * k), (.06 * k, .29 * k), (.05 * k, .33 * k), (.02 * k, .4 * k), (0, .41 * k)], SA, ENLUCIDO, 6)
    for u in np.arange(1.0, 4.95, .36): floron(P3(u, .12, y1 + .05), .8)
    for u in np.arange(e3 + 1.0, W - .8, .33): floron(P3(u, .0, y1 + .05) + F.ez * .1, .55)
    s.fino = f
    def pinaculo(u, y, h, w=.52, ab=0.0):
        s.caja(F, u - w / 2, u + w / 2, y - ab, y + h * .62, -.3, .2, SA, ENLUCIDO); s.caja(F, u - w * .62, u + w * .62, y + h * .62, y + h * .7, -.36, .26, SA, ENLUCIDO); s.torno(F(u, y + h * .7, -.05), [(w * .42, 0), (w * .3, h * .06), (w * .16, h * .1), (w * .26, h * .16), (w * .24, h * .22), (.03, h * .3), (0, h * .31)], SA, ENLUCIDO, 8)
        if ab: s.torno(F(u, y - ab - .35, .02), [(0, 0), (.09, .1), (w * .3, .25), (w * .5, .36)], SA, ENLUCIDO, 8, esc=(1, 1))
    for u in (pw / 2, e2 + pw / 2, e3 + .1 + pw / 2, W - pw / 2): pinaculo(u, y1 - .35, .95, .66, .05)
    for u in (c - 2.95, c + 2.95): pinaculo(u, 12.75, 1.75, .6, 1.0); s.barrido(F, ovalo(u, 13.0, .12, .12, 10), [(.05, .2), (.05, .24), (0, .24), (0, .2)], SA, ENLUCIDO, True)
    for sg in (-1, 1):  # volutas en cuarto de círculo
        q = [(c + sg * 3.6, y1 + .05)] + [(c + sg * (3.6 + 1.15 * math.cos(t)), y1 + .05 + 1.2 * math.sin(t)) for t in np.linspace(0, math.pi / 2, 9)]; q = q if sg > 0 else [q[0]] + q[1:][::-1]
        s.fondo(F, q, .06, SA, ENLUCIDO); s.fondo(F.mover(w=-.35).dentro(), [(-a, b) for a, b in q[::-1]], 0, SA, ENLUCIDO); g = q[1:]; s.barrido(F, g if True else g, [(-.16, .06), (-.16, .13), (.04, .16), (.04, -.35)][::-1] if False else [(.04, -.35), (.04, .16), (-.16, .13), (-.16, .06)], SA)
    # cruz de remate con brazos trebolados
    cr = P3(c, .15, 13.7); s.caja(Marco(cr, F.ex, F.ey, F.ez), -.45, .45, 0, .32, -.18, .18, SA, ENLUCIDO); K = Marco(cr, F.ex, F.ey, F.ez); s.caja(K, -.11, .11, .3, 2.1, -.09, .09, SA, ENLUCIDO); s.caja(K, -.62, .62, 1.35, 1.57, -.09, .09, SA, ENLUCIDO)
    for u, v in ((0, 2.13), (-.66, 1.46), (.66, 1.46)):
        for a, b in ((0, .08), (.12, 0), (-.12, 0), (0, -.1)): q = ovalo(u + a, v + b, .12, .12, 10); s.fondo(K, q, .09, SA, ENLUCIDO); s.fondo(K.dentro(), [(-x, y) for x, y in q[::-1]], .09, SA, ENLUCIDO); s.barrido(K, q, [(0, -.09), (0, .09)], SA, ENLUCIDO, True)
    for sg in (-1, 1): s.torno(P3(c + sg * .85, .15, 13.69), [(.34, 0), (.36, .1), (.16, .16), (.2, .28), (0, .36)], SA, ENLUCIDO, 8)
    # gran aro lobulado y hornacina del santo
    O = ovalo(c, 7.9, 1.62, 1.62, 40); s.barrido(F, O, [(.56, 0), (.56, .12), (.5, .2), (.38, .2), (.34, .11), (.16, .11), (.12, .18), (0, .16), (0, 0)], SA, ENLUCIDO, True)
    f, s.fino = s.fino, True
    for t in np.linspace(0, 2 * math.pi, 28, endpoint=False): q = ovalo(c + 1.55 * math.cos(t), 7.9 + 1.55 * math.sin(t), .1, .1, 6); s.barrido(F, q, [(0, 0), (0, .08), (-.05, .1)], SA, ENLUCIDO, True)
    for t in np.linspace(0, 2 * math.pi, 8, endpoint=False) + math.pi / 8: p = (c + 1.92 * math.cos(t), 7.9 + 1.92 * math.sin(t)); s.barrido(F, ovalo(*p, .2, .2, 8), [(0, .1), (0, .22), (-.08, .25)], SA, ENLUCIDO, True); s.fondo(F, ovalo(*p, .12, .12, 8), .25, SA, ENLUCIDO)
    s.fino = f
    s.jambas(F, nicho, .55, SA); s.marco(F, nicho, .12, .08, SA); s.fondo(F, nicho, -.5, '#2b3136'); s.torno(F(c, 6.6, -.3), [(.18, 0), (.2, .1), (.24, .3), (.2, .7), (.24, 1.05), (.13, 1.2), (.07, 1.25), (.11, 1.34), (.1, 1.48), (0, 1.54)], '#d9d6cc', ENLUCIDO, 10, esc=(1, 1))
    for sg in (-1, 1): s.columna(F(c + sg * .86, 0, .14)[[0, 2]], 6.55, 1.5, .08, SA, ENLUCIDO, 8)
    s.caja(F, c - 1.05, c + 1.05, 6.4, 6.55, 0, .26, SA, ENLUCIDO, 't'); s.barrido(F, arco(c - .98, c + .98, 8.0, 9.02, n=12)[1:] + [(c - .98, 8.0)] if False else [(c + 1.0 * math.cos(t), 8.02 + 1.0 * math.sin(t)) for t in np.linspace(0, math.pi, 13)], [(.1, 0), (.1, .16), (0, .2), (-.12, .1), (-.12, 0)], SA)
    # portada: jambas, impostas y frontón con pinjantes
    s.jambas(F, puerta, .55, SA, suelo=False)
    for sg in (-1, 1): a, b = sorted((c + sg * 1.18, c + sg * 1.58)); s.caja(F, a, b, 0, 3.75, 0, .16, SA, ENLUCIDO, 'ta'); s.caja(F, a - .05, b + .05, 3.3, 3.42, 0, .22, SA, ENLUCIDO, 't'); s.caja(F, a - .09, b + .09, 3.75, 3.95, 0, .34, SA, ENLUCIDO, 't')
    fr = [(c - 2.05, 3.9), (c, 5.35), (c + 2.05, 3.9)][::-1]; s.fondo(F, [(c - 1.75, 3.95), (c + 1.75, 3.95), (c, 5.15)], .1, SA, ENLUCIDO); s.caja(F, c - 1.6, c + 1.6, 3.62, 3.95, 0, .12, SA, ENLUCIDO, 't')
    s.barrido(F, fr, [(.1, 0), (.1, .5), (0, .52), (-.08, .42), (-.22, .36), (-.26, .12), (-.26, 0)], SA); s.rug = None
    f, s.fino = s.fino, True
    for k in range(9): t = k / 8; u = c - 1.35 + 2.7 * t; v = 4.98 - abs(u - c) * .71; s.barrido(F, ovalo(u, v - .1, .13, .15, 8), [(0, .1), (0, .2), (-.07, .22)], SA, ENLUCIDO, True)
    s.fino = f
    for u, v in ((c, 5.42), (c - 1.7, 4.2), (c + 1.7, 4.2)): s.torno(F(u, v, .22), [(.16, 0), (.18, .1), (.08, .18), (.13, .3), (.1, .4), (0, .52)], SA, ENLUCIDO, 8)
    tablas(s, F, c - 1.18, c, .02, 3.6, -.42, '#9a5f2e', (3, 6)); MD = Marco(F(c + 1.1, 0, -.45), F.ez * -1, F.ey, F.ex * -1); tablas(s, MD, 0, 1.15, .02, 3.6, .02, '#7c4a24', (3, 6), False)
    s.caja(F, c - .3, c + 1.7, 0, 3.8, -4, -.55, '#5a3a22', TABLA, 'f', True); s.caja(F, c + .2, c + .62, .5, 2.0, -3.98, -3.9, '#8a6a34', LISO)
    s.caja(F, c - 1.25, c + 1.25, -.6, .06, -.5, .42, '#cfcabc', MARMOL, 't')
    # escudos, placa y ventanucos
    def escudo(u, v, col, k=1.0):
        q = [(u + a * k, v + b * k) for a, b in ((0, -.62), (.3, -.45), (.4, -.1), (.42, .4), (.2, .34), (0, .42), (-.2, .34), (-.42, .4), (-.4, -.1), (-.3, -.45))]; s.barrido(F, q, [(.05, 0), (.05, .07), (-.04, .1), (-.1, .06)], '#5c4a34', LISO, True); s.fondo(F, q, .06, col, LISO)
        for a, b, w_, h_, t in ((-.18, .12, .28, .34, '#6e5a3a'), (.18, .12, .28, .34, '#8a7440'), (0, -.24, .4, .26, '#4d4a42')): s.caja(F, u + (a - w_ / 2) * k, u + (a + w_ / 2) * k, v + (b - h_ / 2) * k, v + (b + h_ / 2) * k, .06, .1, t, LISO, 't')
        s.torno(F(u, v + .42 * k, .06), [(.2 * k, 0), (.26 * k, .12 * k), (.24 * k, .2 * k), (.1 * k, .3 * k), (0, .32 * k)], '#4a4034', LISO, 8, esc=(1, .5))
    escudo(2.9, 9.5, '#8c4328', 1.05); escudo(e3 + 2.55, 8.95, '#7d7350', 1.0)
    s.hueco(F, ven, .3, .12, .05, SA, '#2a2a2a', 1, ()); s.caja(F, e3 + 1.95, e3 + 3.1, 3.65, 4.45, 0, .06, SA, ENLUCIDO, 't'); s.caja(F, e3 + 2.1, e3 + 2.95, 3.8, 4.3, .05, .08, '#e9e7e0', LISO, 't')
    s.caja(F, c - 2.45, c - 2.0, 1.35, 2.1, 0, .09, '#2f3327', LISO, 't'); s.caja(F, c - 2.38, c - 2.07, 1.42, 1.95, .08, .1, '#b9bba8', LISO, 't'); s.cruz(F(c - 2.22, 2.1, .05), .25, .02, eje=F.ex)
    # ------------------------------------------------ torre
    T = 4.75; u0 = W - T; TW = lambda k: [X(u0 + k, k), X(W - k, k), X(W - k, T - k), X(u0 + k, T - k)]; Q = TW(0)
    for i in range(4):
        M = fachada(Q[i], Q[(i + 1) % 4]); q = [[(a - u0, b) for a, b in z] for z in (oj, vt)] if i == 0 else []
        if i in (1, 3): s.pared(M, rect(0, T, (-1.5 if i == 1 else 8), y1), [], CR)
        s.pared(M, rect(0, T, y1, y2), q, CR)
        for a in (0, T - pw): s.caja(M, a, a + pw, (y1 if i in (0, 2) else (0 if i == 1 else 8)), y2 - .3, -.02, .08, SA, ENLUCIDO, 'tab')
        if i == 0:
            s.jambas(M, q[0], .3, SA); s.fondo(M, q[0], -.28, '#1d2124'); s.barrido(M, q[0], [(.36, 0), (.36, .1), (.28, .15), (.1, .13), (.06, .18), (0, .14), (0, 0)], SA, ENLUCIDO, True); s.hueco(M, q[1], .3, .1, .04, SA, '#23211f', 1, ())
            for r in (.2, .42): s.barrido(M, ovalo(2.4 + e3 - u0, 13.75, r, r, 16), [(.015, -.26), (.015, -.2), (-.015, -.2), (-.015, -.26)], '#3b4043', LISO, True)
            for t in np.linspace(0, math.pi, 6, endpoint=False): d_ = np.array([math.cos(t), math.sin(t)]) * .62; m = np.array([2.4 + e3 - u0, 13.75]); s.barra(M(*(m - d_), -.22), M(*(m + d_), -.22), .03, '#3b4043')
        k = .32; M2 = fachada(TW(k)[i], TW(k)[(i + 1) % 4]); L = T - 2 * k; cc = L / 2; ar = arco(cc - .62, cc + .62, y2 + .95, y2 + 3.55, n=12)
        s.pared(M2, rect(0, L, y2 - .1, ye), [ar], CR); s.jambas(M2, ar, .6, CR); s.marco(M2, ar, .13, .07, SA)
        for a in (.0, .78, L - 1.28, L - .5): s.caja(M2, a, a + .5, y2, ye - .75, -.02, .1, SA, ENLUCIDO, 'tab'); s.caja(M2, a - .04, a + .54, ye - 1.15, ye - 1.0, 0, .16, SA, ENLUCIDO, 't')
        s.caja(M2, cc - .85, cc + .85, y2 + .72, y2 + .95, 0, .3, SA, ENLUCIDO, 't'); s.reja(M2, cc - .6, cc + .6, y2 + 1.0, y2 + 1.95, .12, tinte='#5d5a52')
        for sg in (-1, 1): s.caja(M2, cc + sg * .8 - .15, cc + sg * .8 + .15, y2 + 2.7, y2 + 2.85, 0, .12, SA, ENLUCIDO, 't')
        campana(s, M2(cc, y2 + 1.75, -.75), .5); s.caja(M2, cc - .62, cc + .62, y2 + 2.6, y2 + 2.8, -.85, -.65, '#4a3a2a', LISO); s.caja(M2, cc - .42, cc + .42, y2 + 2.75, y2 + 3.2, -.85, -.65, '#6a5b48', LISO)
    s.cara([(p[0], y2 + .25, p[1]) for p in TW(.3)], '#5a5348', LISO); s.cara([(p[0], y2 + .3, p[1]) for p in TW(.3)][::-1], '#5a5348', LISO)
    s.corn(Q, y2 - .32, .25, .42, SA, cerrado=True, perfil=co); s.cara([(p[0], y2 + .08, p[1]) for p in Q], SA, ENLUCIDO)
    for p in Q: s.torno((p[0], y2 - .95, p[1]), [(0, 0), (.12, .1), (.3, .4), (.36, .6)], SA, ENLUCIDO, 8); s.torno((p[0], y2 + .08, p[1]), [(.34, 0), (.34, .2), (.2, .26), (0, .3)], SA, ENLUCIDO, 8)
    s.corn(TW(.32), ye - .75, .12, .2, SA, cerrado=True, perfil=co); s.corn(TW(.32), ye - .3, .62, .55, SA, cerrado=True, perfil=[(0, 0), (.15, .08), (.2, .3), (.5, .42), (.55, .6), (.95, .72), (1, .95), (0, 1)])
    ce = np.array([*F(u0 + T / 2, 0, -T / 2)]); ap = ce + (0, ye + 1.7, 0); E_ = [np.array([p[0], ye + .27, p[1]]) for p in TW(-.42)]
    for a, b in zip(E_, E_[1:] + E_[:1]): s.tejado([a, b, ap], TE); m = (a + b) / 2; s.alero(a, b, (ce - m) * (1, 0, 1), TE, caida=.5); s.barra(a, ap, .16, TE, lados=6)
    s.torno(ap - (0, .35, 0), [(.42, 0), (.42, .22), (.34, .3), (.16, .5), (.13, .8), (.16, .95), (.08, 1.4), (.02, 1.75), (0, 1.76)], SA, ENLUCIDO, 10); v = ap + (0, 1.35, 0); s.cruz(v, 1.1, .035, eje=F.ex); s.caja(Marco(v, F.ex, F.ey, F.ez), -.45, .15, .28, .46, -.008, .008, '#1d1f21'); s.barra(v + (0, .25, 0) - F.ez * .35, v + (0, .25, 0) + F.ez * .35, .025, '#1d1f21')
    # ------------------------------------------------ naves, crucero, cabecera y capilla
    na, nb, uc = 5.0, 13.4, 9.2; hn, hc = 10.0, 11.9
    def muro(a, b, y0, y1_, q=(), t=CR): M = fachada(X(*a), X(*b)); s.pared(M, rect(0, largo(X(*a), X(*b)), y0, y1_), list(q), t); return M
    def cubo(ua, ub, da, db, y, y0=-1.5, lados='idf', q={}):
        if 'i' in lados: M = muro((ua, db), (ua, da), y0, y, q.get('i', ())); [s.hueco(M, z, jamba='#e4e0d4') for z in q.get('i', ())]
        if 'd' in lados: M = muro((ub, da), (ub, db), y0, y, q.get('d', ())); [s.hueco(M, z, jamba='#e4e0d4') for z in q.get('d', ())]
        if 'f' in lados: M = muro((ub, db), (ua, db), y0, y, q.get('f', ())); [s.hueco(M, z, jamba='#e4e0d4') for z in q.get('f', ())]
    def cadena(u, d, y0, y1_, M, n_u=(-1, 1)):  # cadenas de ladrillo en las esquinas
        h = .62; k = 0
        for y in np.arange(y0, y1_ - .1, h): w = .62 if k % 2 else .92; s.caja(M, u - (w if n_u[0] < 0 else 0), u + (w if n_u[0] >= 0 else 0), y, min(y1_, y + h), -.02, .03, LA, SILLAR, 't'); k += 1
    TV = '#a58a6c'
    def agua(q, al=True, sg=None): s.tejado(q, TV); m = (q[0] + q[1]) / 2; r_ = (q[2] + q[3]) / 2; al and s.alero(q[0], q[1], (r_ - m) * (1, 0, 1), TV, caida=.35, paso=.42, r=.145)
    oval = lambda u, y: ovalo(u, y, .42, .62, 16)
    cubo(0, 5.0, 0, 24, 7.6, q={'i': [oval(4 + 5 * k, 4.2) for k in range(4)]}, lados='i'); cubo(e3, W, T, 15.5, 7.6, lados='d', q={'d': [oval(5, 4.2)]})
    agua([P3(-.35, 24, 7.6), P3(-.35, .5, 7.6), P3(na, .5, 9.0), P3(na, 24, 9.0)]); agua([P3(W + .35, T, 7.6), P3(W + .35, 15.5, 7.6), P3(nb, 15.5, 9.0), P3(nb, T, 9.0)])
    s.corn([X(0, 24), X(0, 6)], 7.25, .22, .34, CR, perfil=co)
    muro((na, 24), (na, .5), 7.5, hn); muro((nb, T), (nb, 24), 7.5, hn); s.pared(fachada(X(c + 3.6, .5), X(c - 3.6, .5)), rect(0, 7.2, hn - 2, 13.6), [], CR); s.pared(fachada(X(W - T, .5), X(0, .5)), rect(0, W - T, 7, y1), [], CR)
    agua([P3(na - .35, 24, hn), P3(na - .35, .5, hn), P3(uc, .5, hc), P3(uc, 24, hc)]); agua([P3(nb + .35, .5, hn), P3(nb + .35, 24, hn), P3(uc, 24, hc), P3(uc, .5, hc)])
    # crucero
    za, zb, zc = 23.0, 32.5, 27.75; ui, ud = .9, W - .1
    for (u, sg) in ((ui, -1), (ud, 1)):
        a, b = ((u, zb), (u, za)) if sg < 0 else ((u, za), (u, zb)); M = fachada(X(*a), X(*b)); L = zb - za; q = [rect(L / 2 - .5, L / 2 + .5, 7.4, 9.3)]
        s.pared(M, [(0, -1.5), (L, -1.5), (L, hn), (L / 2, hc + .1), (0, hn)], q, CR); s.hueco(M, q[0], marco=.28, jamba=LA, capa=SILLAR); cadena(0, 0, 0, hn - .2, M, (1,)); cadena(L, 0, 0, hn - .2, M, (-1,))
        M1, M2 = (fachada(X(u, za), X(uc, za)), fachada(X(uc, zb), X(u, zb))) if sg < 0 else (fachada(X(uc, za), X(u, za)).mover() if False else fachada(X(uc, za), X(u, za)), fachada(X(u, zb), X(uc, zb)))
        lo = abs(uc - u); s.pared(M1.dentro() if False else (fachada(X(u, za), X(uc, za)) if sg < 0 else fachada(X(uc, za), X(u, za))), rect(0, lo, 6, hn), [], CR); s.pared(fachada(X(uc, zb), X(u, zb)) if sg < 0 else fachada(X(u, zb), X(uc, zb)), rect(0, lo, -1.5, hn), [], CR)
        r0, r1 = P3(u + sg * .3, zc, hc), P3(uc, zc, hc)
        for d, k in ((za, -1), (zb, 1)): q = [P3(u + sg * .3, d + k * .35, hn), P3(uc, d + k * .35, hn), r1, r0]; q = q if (sg * k) > 0 else [q[1], q[0], q[3], q[2]]; agua(q)
    top = cimborrio(s, F, uc, zc, 11.2, 4.75, 1.75, 3.55, CR, TE); s.torno(top - (0, .25, 0), [(.8, 0), (.8, .25), (.62, .35), (.58, 1.7), (.7, 1.8), (.7, 1.95), (0, 2.1)], SA, ENLUCIDO, 8); s.barra(top + (0, 1.8, 0), top + (0, 4.5, 0), .05, '#23262a')
    f, s.fino = s.fino, True
    for a, b in ((F.ex, F.ey), (F.ex, F.ez), (F.ey, F.ez)): z = top + np.array([0, 3.3, 0]); G = [z + (a * math.cos(t) + b * math.sin(t)) * .62 for t in np.linspace(0, 2 * math.pi, 15)]; [s.barra(p, q, .035, '#23262a') for p, q in zip(G, G[1:])]
    s.fino = f; z = top + np.array([0, 3.3, 0]); s.barra(z - F.ex * 1.15, z + F.ex * 1.15, .045, '#23262a')
    # cabecera con hastial y sacristía baja
    ka, kb = 4.9, 13.5; M = fachada(X(kb, D), X(ka, D)); L = kb - ka; q = [rect(L / 2 - .55, L / 2 + .55, 7.2, 9.2)]; s.pared(M, [(0, -1.5), (L, -1.5), (L, hn), (L / 2, hc), (0, hn)], q, CR); s.hueco(M, q[0], marco=.28, jamba=LA, capa=SILLAR); cadena(0, 0, 0, hn - .2, M, (1,)); cadena(L, 0, 0, hn - .2, M, (-1,))
    M = muro((kb, zb), (kb, D), -1.5, hn); cadena(D - zb, 0, 0, hn - .2, M, (-1,)); M = muro((ka, D), (ka, zb), -1.5, hn); cadena(0, 0, 0, hn - .2, M, (1,))
    agua([P3(ka - .35, D + .3, hn), P3(ka - .35, zb, hn), P3(uc, zb, hc), P3(uc, D + .3, hc)]); agua([P3(kb + .35, zb, hn), P3(kb + .35, D + .3, hn), P3(uc, D + .3, hc), P3(uc, zb, hc)]); s.barra(P3(uc, .5, hc + .02), P3(uc, D + .3, hc + .02), .2, TE, lados=6)
    pz = rect(5.6, 6.35, .1, 2.2); cubo(kb, W, zb, D - 1.2, 4.6, lados='df', q={'d': [rect(2.2, 2.9, 1.7, 2.9), pz]}); agua([P3(W + .35, zb, 4.6), P3(W + .35, D - .9, 4.6), P3(kb, D - .9, 6.1), P3(kb, zb, 6.1)]); s.cara([P3(W, D - 1.2, 4.6), P3(kb, D - 1.2, 4.6), P3(kb, D - 1.2, 6.05)], CR, ENLUCIDO); cubo(0, ka, zb, D, 6.4, lados='if', q={'i': [rect(3.2, 4.1, 2, 3.6)]}); agua([P3(-.35, D + .3, 6.4), P3(-.35, zb, 6.4), P3(ka, zb, 7.8), P3(ka, D + .3, 7.8)]); s.cara([P3(ka, D, 6.4), P3(0, D, 6.4), P3(ka, D, 7.75)], CR, ENLUCIDO)
    # capilla de la cúpula pequeña, con fajas de ladrillo
    ca, cb, da, db = 11.6, W + .05, 15.5, 22.9; hq = 9.3; q = [oval((db - da) / 2, 4.3)]
    M = fachada(X(cb, da), X(cb, db)); s.pared(M, rect(0, db - da, -1.5, hq), q, CR); s.hueco(M, q[0], marco=.34, jamba=LA, capa=SILLAR); cadena(0, 0, 0, hq - .3, M, (1,)); cadena(db - da, 0, 0, hq - .3, M, (-1,))
    for y in (2.4, 5.9, 7.5): s.caja(M, .92, db - da - .92, y, y + .12, -.02, .025, LA, SILLAR, 't')
    s.pared(fachada(X(ca, da), X(cb, da)), rect(0, cb - ca, 6, hq), [], CR); s.pared(fachada(X(cb, db), X(ca, db)), rect(0, cb - ca, 6, hq), [], CR); R_ = [X(ca, da), X(cb, da), X(cb, db), X(ca, db)]; s.corn(R_, hq - .34, .3, .4, '#e4dcc4', perfil=co)
    m = (P3((ca + cb) / 2, (da + db) / 2, hq + 1.25)); O_ = [P3(ca - .3, da - .5, hq + .05), P3(cb + .5, da - .5, hq + .05), P3(cb + .5, db + .5, hq + .05), P3(ca - .3, db + .5, hq + .05)]
    for a, b in zip(O_, O_[1:] + O_[:1]): agua([a, b, m, m + (b - a) * 1e-3][:3] + [m]) if False else (s.tejado([a, b, m], TV), s.alero(a, b, (m - (a + b) / 2) * (1, 0, 1), TV, caida=.35, paso=.42, r=.145))
    top = cimborrio(s, F, (ca + cb) / 2, (da + db) / 2, hq + .4, 2.65, 2.2, 1.85, CR, TE, huecos=1); s.torno(top - (0, .2, 0), [(.42, 0), (.42, .2), (.32, .3), (.36, .6), (.2, .75), (0, .8)], SA, ENLUCIDO, 8); s.cruz(top + (0, .55, 0), .7, .035, eje=F.ex)

@obra('alcazares', 57051)
def los_alcazares(s):
    """Casa Consistorial de Los Alcázares. Foto: Keith Williamson, CC BY 2.0."""
    H = huella(57051) - s.ancla; RO, PI, CO, BL, MA = '#cd7a67', '#e7d6b2', '#e5c1a5', '#ece6d8', '#70492a'; s.extra |= dict(mugre=[.82, .75, .66], foco=.9, quita=[57052, 57053, 57055])
    B0, HC, HA, HT = 1.55, 8.7, 15.4, 18.3
    def paño(a, b, vanos, corto=False):   # corto: caras traseras, sin tondos
        M = fachada(a, b); L = largo(a, b); q1 = [rect(u - .72, u + .72, 2.35, 4.0) for u in vanos]; q2 = [arco(u - .68, u + .68, 6.45, 7.9, .3, 6) for u in vanos]; q3 = [rect(u - .62, u + .62, 9.15, 11.35) for u in vanos]; q4 = [rect(u - .62, u + .62, 12.9, 14.25) for u in vanos]; q0 = [rect(u - .75, u + .75, .3, 1.05) for u in vanos]
        s.pared(M, rect(0, L, -1.5, HC), q0 + q1 + q2, PI, SILLAR); s.pared(M, rect(0, L, HC, HA), q3 + q4, RO)
        for q in q1 + q2 + q4: s.hueco(M, q, .22, .13, .04, BL, MA, 2, (.5,))
        for q in q3: s.hueco(M, q, .22, .16, .05, BL, MA, 2, (.3, .75)); u = (q[0][0] + q[1][0]) / 2; s.cara([M(u - .85, 11.52, .05), M(u + .85, 11.52, .05), M(u, 11.8, .05)], BL, ENLUCIDO); s.reja(M, u - .6, u + .6, 9.2, 10.15, -.06, tinte='#2c2a28')
        for q in q0: s.jambas(M, q, .2, PI, SILLAR); s.fondo(M, q, -.19, '#3b3328', LISO)
        for u in [] if corto else vanos:  # entrepaño blanco con tondo y recuadros bajo las ventanas
            s.barrido(M, rect(u - .7, u + .7, 4.45, 6.2), [(0, 0), (0, .03)], BL, ENLUCIDO, True); s.fondo(M, rect(u - .7, u + .7, 4.45, 6.2), .03, BL, ENLUCIDO); s.barrido(M, ovalo(u, 5.35, .46, .46, 20), [(.05, .03), (.05, .06), (-.05, .06), (-.05, .03)], '#d8d2c4', ENLUCIDO, True); s.caja(M, u - .72, u + .72, 1.72, 2.12, 0, .03, BL, ENLUCIDO, 't')
            s.caja(M, u - .07, u + .07, HC - .75, HC - .5, 0, .16, '#2b2b2b', LISO, 't')
        return M
    alas = [((H[19], H[20]), [2.1 + 4.05 * k for k in range(5)][::-1]), ((H[4], H[5]), [2.1 + 4.05 * k for k in range(5)])]
    for (a, b), v in alas: L = largo(a, b); paño(a, b, [L - x for x in v] if a is H[19] else v)
    otras = [(H[5], H[6]), (H[6], H[7]), (H[17], H[18]), (H[18], H[19])]
    for a, b in otras: L = largo(a, b); n = int(L // 4.05); paño(a, b, [L / 2 + (k - (n - 1) / 2) * 4.05 for k in range(n)], True)
    s.pared(fachada(H[7], H[17]), rect(0, largo(H[7], H[17]), -1.5, HA), [], RO)
    pts = [H[17], H[18], H[19], H[20]]; pts2 = [H[4], H[5], H[6], H[7]]
    for p in (pts, pts2):
        s.zoc(p, B0, '#c9a37e', SILLAR, .08); s.corn(p, HC - .12, .14, .26, BL); s.corn(p, HA - .55, .7, .62, '#d9cdb6', perfil=[(0, 0), (.15, .05), (.18, .3), (.45, .38), (.5, .6), (.95, .7), (1, .95), (0, 1)])
        r = [np.array([*q]) for q in p]; e = []
        for i, q in enumerate(r):
            d = []; [d.append(fachada(r[j], r[j + 1]).ez[[0, 2]]) for j in (i - 1, i) if 0 <= j < 3]; v = sum(d); e.append(q + v * .72 / (max(.5, (v @ d[0]))))
        ce = (r[0] + r[1] + r[2] + r[3]) / 4; la = n_((r[2] + r[1]) / 2 - (r[3] + r[0]) / 2) if largo(r[0], r[1]) > largo(r[1], r[2]) else n_((r[1] + r[2] - r[0] - r[3]) / 2)
        up = lambda q, h: np.array([q[0], h, q[1]]); c1, c2 = ce + la * 2.5, ce - la * 2.5; E4 = [up(q, HA + .08) for q in e]; R1, R2 = up(c1, HA + 2.6), up(c2, HA + 2.6)
        for i in range(4):
            a, b = E4[i], E4[(i + 1) % 4]; f = lambda q: R1 if np.linalg.norm(q - R1) < np.linalg.norm(q - R2) else R2; q = [a, b, f(b)] + ([f(a)] if f(a) is not f(b) else []); s.tejado(q, '#a5684a'); i < 3 and s.alero(a, b, (up(ce, 0) - (a + b) / 2) * (1, 0, 1), '#a5684a', caida=.3, paso=.26, r=.09)
    # ------------------------------------------------ cuerpo central: dos tambores, paño con arco y muros cortina
    a, b = H[19] * 0 + H[20], H[4]; F = fachada(a, b); W = largo(a, b); c = W / 2; zc = .9; X = lambda u, w: F(u, 0, w)[[0, 2]]
    cur = [X(c + 6.2 * math.sin(t) * 1.17, zc - 2.6 * (1 - math.cos(t)) * 1.6) for t in np.linspace(-1.25, 1.25, 13)]; tam_ = cur; cur = [X(-.7, -.6)] + cur + [X(W + .7, -.6)]
    uA, uB = ((F.ex @ (np.array([p[0], 0, p[1]]) - F.o)) for p in (tam_[2], tam_[-3])); zA = F.ez @ (np.array([tam_[2][0], 0, tam_[2][1]]) - F.o)
    s.pared(fachada(X(uB, -5.5), X(uA, -5.5)), rect(0, uB - uA, HA - .5, HT), [], CO); s.pared(fachada(tam_[-3], X(uB, -5.5)), rect(0, 5.5 + zA, HA - .5, HT), [], CO); s.pared(fachada(X(uA, -5.5), tam_[2]), rect(0, 5.5 + zA, HA - .5, HT), [], CO); s.cara([(p[0], HT - .35, p[1]) for p in (X(uA, -5.5), tam_[2], tam_[-3], X(uB, -5.5))][::-1], '#8b8478', LISO); s.cara([(p[0], HA, p[1]) for p in (H[20], H[4], H[7], H[17])], '#8b8478', LISO)
    for p, q in zip(cur, cur[1:]):
        M = fachada(p, q); L = largo(p, q); u = (F.ex @ (M(L / 2, 0) - F.o)) - c
        if abs(u) < 4.9 and abs(u) > 2.6:  # muro cortina verde
            s.pared(M, rect(0, L, -1.5, 1.6), [], CO); s.pared(M, rect(0, L, 14.6, HT), [], CO)
            for k in range(9):
                y0, y1 = 1.6 + k * 1.445, 1.6 + (k + 1) * 1.445
                for j in range(2): s.cara([M(L * j / 2, y0, -.12), M(L * (j + 1) / 2, y0, -.12), M(L * (j + 1) / 2, y1, -.12), M(L * j / 2, y1, -.12)], s.rnd.choice(['#1d4a40', '#225548', '#1a4139', '#2a5f52']), VIDRIO, luz=.25 if s.rnd.random() < .2 else .03)
                s.caja(M, 0, L, y0 - .03, y0 + .03, -.12, -.05, '#23362f', LISO, 'tid')
            for u_ in (0, L / 2): s.caja(M, u_ - .03, u_ + .03, 1.6, 14.6, -.12, -.04, '#23362f', LISO, 'tab')
            s.caja(M, 0, L, 14.6, 14.85, -.12, .12, BL, ENLUCIDO, 't'); s.caja(M, 0, L, 1.35, 1.6, -.12, .12, BL, ENLUCIDO, 't')
        else: s.pared(M, rect(0, L, HT - 2.4 if abs(u) < 2.2 else -1.5, HT if abs(u) < uB - c else HA + .7), [], CO)
    s.barrido(SUELO(HT - .02), [(p[0], -p[1]) for p in tam_[2:-2]], [(0, 0), (.1, .04), (.1, .28), (-.35, .28), (-.35, -.4)], BL); s.cara([(p[0], HT - .35, p[1]) for p in tam_[2:-2]], '#8b8478', LISO)
    s.zoc(cur, 1.45, '#d9b496', ENLUCIDO, .06)
    P = F.mover(c, 0, zc + .55); w = 2.55; ah = arco(-1.95, 1.95, 1.3, HT - 1.75, n=16); pr = arco(-1.0, 1.0, 1.3, 4.35, .55, 8); vs = [rect(-.42, .42, 8.9, 11.0), rect(-.42, .42, 12.2, 14.2), arco(-.45, .45, 6.25, 7.5, .35, 6)]
    fr = [(-w, -1.5), (w, -1.5), (w, HT - .45)] + [(w * math.cos(t), HT - .45 + .75 * math.sin(t)) for t in np.linspace(.35, math.pi - .35, 9)] + [(-w, HT - .45)]
    s.pared(P, fr, [ah], CO); s.jambas(P, ah, .4, CO, suelo=False); s.marco(P, ah, .16, .06, BL, abierto=True); s.barrido(P, [(w, -1.5), (w, HT - .45)] + fr[3:-1] + [(-w, HT - .45), (-w, -1.5)], [(0, -1.2), (0, .05), (-.14, .05), (-.14, 0)], CO)
    I = P.mover(w=-.4); s.pared(I, ah, [pr] + vs, CO)
    for q in vs: s.hueco(I, q, .2, .0, 0, CO, '#2d5c4e', 2, (.25, .5, .75))
    s.jambas(I, pr, .45, CO, suelo=False); s.fondo(I, pr, -.42, '#17120f', VIDRIO, luz=.4); s.reja(I, -.97, .97, 1.35, 3.8, -.3, '#241d18', .16, .025, horiz=(2.6,)); reloj(s, I.mover(0, HT - 3.15, .03), .55, (12, 29), '#eceae2', '#3a3a38')
    s.torno(P(0, HT + .28, -.2), [(.22, 0), (.16, .12), (.05, .2), (0, .5)], BL, ENLUCIDO, 8)
    for sg in (-1, 1): s.caja(F, c + sg * 5.35 - .55, c + sg * 5.35 + .55, 12.6, 14.1, .1 - 1.3, .35 - 1.0, CO, ENLUCIDO, 't')
    # marquesina circular rotulada sobre dos columnas amarillas, y escalinata
    R = 2.45; am = np.linspace(math.pi, 0, 17); arc = lambda r, y: [P(r * math.cos(t), y, r * math.sin(t) * .95 - .1) for t in am]
    s.rejilla([[p, q] for p, q in zip(arc(R, 5.1), arc(R, 6.6))], '#d58a72', ENLUCIDO); s.cara(arc(R, 6.6), '#c9bfae', ENLUCIDO); s.cara(arc(R, 5.1)[::-1], CO, ENLUCIDO)
    for y in (5.05, 6.55): s.rejilla([[a_, b_, c_] for a_, b_, c_ in zip(arc(R, y), arc(R + .07, y + .02), arc(R + .07, y + .12))], BL, ENLUCIDO); s.cara(arc(R + .07, y + .12), BL, ENLUCIDO)
    def enarco(y0): return lambda x, y: P((R + .03) * math.sin(x / R), y0 + y, (R + .03) * math.cos(x / R) * .95 - .1)
    s.texto(enarco(5.95), 'CASA CONSISTORIAL', .36, '#2a2420'); s.texto(enarco(5.42), 'AÑO MMIV', .3, '#2a2420')
    for sg in (-1, 1): p = P(sg * 1.55, 0, 1.55); s.torno(p, [(.42, 1.3), (.42, 1.42), (.32, 1.5), (.3, 4.9), (.36, 5.0), (.36, 5.1)], '#d9a92c', LISO, 14)
    nE = 8
    for k in range(nE):
        y = 1.3 - k * 1.3 / nE; r = 3.0 + k * .34; q = [P(r * 1.32 * math.cos(t), 0, r * math.sin(t) * .9 - .4) for t in np.linspace(math.pi, 0, 15)]
        s.rejilla([[p + (0, y - 1.3 / nE - .02, 0), p + (0, y, 0)] for p in q], '#9c8d7b', ENLUCIDO); s.cara([p + (0, y, 0) for p in q], '#b0a08c', MARMOL)
    # cubiertas metálicas a los lados del remate
    for sg in (-1, 1):
        q = [[F(c + sg * (1.9 + 2.7 * t), HT + .2 + 1.05 * math.cos(t * 1.45), z) for z in ((-1.2, -4.2) if sg > 0 else (-4.2, -1.2))] for t in np.linspace(0, 1, 7)]; s.rejilla(q[::-1] if sg > 0 else q[::-1], '#4a4750', LISO); s.rejilla([x[::-1] for x in (q[::-1])], '#4a4750', LISO)
        for a_, b_ in zip(q, q[1:]): s.barra(a_[0], b_[0], .07, '#5b5866'); s.barra(a_[0], a_[1], .05, '#5b5866')
        s.fino, f = True, s.fino; [s.barra(x[0], x[0] * (1, 0, 1) + (0, HT, 0), .045, '#5b5866') for x in q]; s.fino = f
    # banderas
    for k, col in enumerate((('#8f1f2c',) * 3, ('#a3222c', '#e0b325', '#a3222c'), ('#4f9ac0', '#e6e6e2', '#4f9ac0'))):
        o = P(-1.15 + 1.15 * k, 6.6, 1.0); t = o + P.ey * 1.9 + P.ez * .75; s.barra(o, t, .035, '#d6d6d2'); d = P.ex * .42 - P.ey * .5
        for j in range(3):
            g = [[t + d * (i / 4) + (P.ey * -1) * (.95 * (j + z) / 3) + P.ez * .06 * math.sin(i * 1.7 + k) for z in (1, 0)] for i in range(5)]; s.rejilla(g, col[j], LISO); s.rejilla([x[::-1] for x in g], col[j], LISO)

@obra('torrepacheco', 1217)
def torre_pacheco(s):
    """Iglesia de Nuestra Señora del Rosario: pirámide de teja, vidriera de hormigón y torre exenta. Fotos: Anidae, CC BY 4.0."""
    C = s.ancla; HO, TJ, NG, PI = '#a59479', '#756454', '#35363a', '#b9b19c'; s.extra |= dict(mugre=[.42, .36, .28], foco=.75, quita=[10009])
    Q = [np.array(p) - C for p in ((-8695.2, -4204.0), (-8689.4, -4190.6), (-8672.6, -4179.4), (-8664.6, -4192.6), (-8665.6, -4206.6), (-8679.8, -4211.9))]
    ap2 = np.array([-8679.0, -4196.4]) - C; HE, HP = 3.1, 20.5; up = lambda q, h: np.array([q[0], h, q[1]]); ap = up(ap2, HP); n = len(Q); VI = 0   # VI: paño de la vidriera
    ce = np.mean(Q, 0)
    # muros de hormigón encofrado, con las juntas de las tablas
    for i in range(n):
        a, b = Q[i], Q[(i + 1) % n]; M = fachada(a, b); L = largo(a, b); q = [rect(L / 2 - 1.5, L / 2 + 1.5, 0, 2.55)] if i in (3, 5) else []
        s.pared(M, rect(0, L, -1.5, HE + .5), q, HO); f, s.fino = s.fino, True
        for y in np.arange(.55, HE, .62): s.caja(M, .0, L, y - .012, y + .012, -.01, .012, '#99845f', ENLUCIDO, 'tid') if not q else None
        for u in np.arange(1.2, L, 2.44): s.caja(M, u - .01, u + .01, 0 if not (q and abs(u - L / 2) < 1.6) else 2.6, HE, -.01, .012, '#99845f', ENLUCIDO, 'tab')
        s.fino = f; s.caja(M, 0, L, -1.5, .22, 0, .12, '#a9a59c', MARMOL, 't') if not q else None
        for z in q:
            s.jambas(M, z, .4, HO, suelo=False)
            for sg in (-1, 1): tablas(s, M.mover(L / 2 + (.75 if sg > 0 else -.75)), -.73, .73, .02, 2.5, -.3, '#5d3d25', (2, 3), False)
    # faldones con hiladas de verdad: cada una monta sobre la de abajo
    E_ = []
    for i in range(n): d = Q[i] - ap2; E_.append(up(ap2 + d * (1 + .95 / np.linalg.norm(d)), HE - .28))
    for i in range(n):
        a, b = E_[i], E_[(i + 1) % n]; m = (a + b) / 2
        if i == VI: continue
        nn = n_(np.cross(b - a, ap - a)); nn = nn if nn[1] > 0 else -nn; L0 = np.linalg.norm(b - a); S0 = np.linalg.norm(ap - m); k = round(S0 / .36)
        for j in range(k):
            t0, t1 = j / k, min(.985, (j + 1) / k); P = [a + (ap - a) * t0 + nn * .055, b + (ap - b) * t0 + nn * .055, b + (ap - b) * t1 + nn * .012, a + (ap - a) * t1 + nn * .012]; h0 = S0 * t0; v = s.rnd.uniform(.9, 1.08); tt = tuple(int(x * v) for x in hexa(TJ)); o = s.rnd.uniform(0, 2)
            s.cara(P, tt, PLANA, [(o - L0 * (1 - t0) / 2, j / 3), (o + L0 * (1 - t0) / 2, j / 3), (o + L0 * (1 - t1) / 2, (j + 1) / 3), (o - L0 * (1 - t1) / 2, (j + 1) / 3)])
            s.cara([P[0] - nn * .055, P[1] - nn * .055, P[1], P[0]], tuple(int(x * .5) for x in tt), PLANA)
        s.cara([a - (0, .02, 0), up(ce, HE + .4), b - (0, .02, 0)][::1], '#5a5047', ENLUCIDO); q = n_(m - ap); s.cara([a - (0, .12, 0), b - (0, .12, 0), b + (0, .06, 0), a + (0, .06, 0)], NG, LISO)
    s.rug = .8
    for i in range(n): s.barra(E_[i] + (0, .05, 0), ap, .2, '#5b4d40' if i not in (VI, VI + 1) else NG, lados=6)
    s.rug = None
    # vidriera: triángulo de hormigón calado con dalles de vidrio
    a, b = E_[VI], E_[VI + 1]; a, b = a + (ap - a) * .03, b + (ap - b) * .03; s.cara([a, b, ap], '#b8a583', ENLUCIDO); L = np.linalg.norm(b - a); e = (b - a) / L; m = (a + b) / 2; v = ap - m; Hh = np.linalg.norm(v); v /= Hh; nn = n_(np.cross(e, v)); s.barra(a, b, .3, NG, lados=6)
    K = Marco(m, e, v, nn); COL = ['#1c2c4a', '#14304a', '#23424a', '#27303a', '#3a2a24', '#1e3a34', '#4a3620', '#20264a']; y = .5
    while y < Hh - 1.2:
        h = s.rnd.choice([.22, .32, .5, .62]); w = L / 2 * (1 - (y + h) / Hh) - .35; x = -w; mode = s.rnd.random()
        while x < w - .12:
            g = s.rnd.choice([.09, .1, .12]) if mode < .35 else s.rnd.uniform(.16, .5); g = min(g, w - x)
            if s.rnd.random() < .86: sk = s.rnd.uniform(-.05, .05); s.cara([K(x, y, .015), K(x + g, y + sk, .015), K(x + g + sk, y + h, .015), K(x + sk * .6, y + h - sk, .015)], s.rnd.choice(COL), VIDRIO, luz=s.rnd.choice([.1, .35, .6]))
            x += g + s.rnd.uniform(.07, .16)
        y += h + s.rnd.uniform(.08, .16)
    s.cruz(ap - (0, .2, 0), 1.9, .07, '#2a2623', eje=n_(np.array([Q[4][0] - Q[3][0], 0, Q[4][1] - Q[3][1]])))
    # ------------------------------------------------ torre exenta: losas de cuarcita, tramo de cinc y jaula de vidrio
    T = [np.array(p) - C for p in ((-8662.0, -4188.0), (-8662.9, -4183.9), (-8658.9, -4183.0), (-8658.0, -4187.0))]; H1, H2, H3 = 16.8, 25.6, 31.0
    for i in range(4):
        M = fachada(T[i], T[(i + 1) % 4]); L = largo(T[i], T[(i + 1) % 4]); s.pared(M, rect(0, L, -1.5, H1), [], '#6e675b'); y, j = -.1, i
        while y < H1 - .1:
            h = min(H1 - y, [1.55, 1.2, .95][j % 3]); r = L * [.38, .62, .5, .3, .7][(j * 3 + i) % 5]
            for u0, u1 in ((0, r), (r, L)):
                c = np.array(hexa(s.rnd.choice(['#a7a79f', '#9fa39f', '#aeaa9e', '#a3a49b', '#b3a88f', '#b7a27d'] if y > 5 else ['#a7a79f', '#9fa39f', '#a3a49b']))) * s.rnd.uniform(.9, 1.06); o = np.array([s.rnd.uniform(0, 9), s.rnd.uniform(0, 9)]); q = [(u0 + .008, y + .008), (u1 - .008, y + .008), (u1 - .008, y + h - .008), (u0 + .008, y + h - .008)]
                s.cara([M(*p, .02) for p in q], tuple(c.clip(0, 255)), MARMOL, [tuple((np.array(p) * (.8, .5)) + o) for p in q])
            y += h; j += 1
        cu = rect(L / 2 - .62, L / 2 + .62, H1 + .75, H1 + 2.2); s.pared(M, rect(0, L, H1, H2), [cu], '#a9b5b2', LISO); s.jambas(M, cu, .5, '#d9dcda', LISO); s.marco(M, cu, .09, .04, '#e2e5e3', LISO); f, s.fino = s.fino, True
        for y in np.arange(H1 + .02, H2, .4): s.caja(M, 0, L, y, y + .025, 0, .018, '#7f8b89', LISO, 'tid') if not (cu[0][1] - .05 < y < cu[2][1] + .05) else [s.caja(M, p, q_, y, y + .025, 0, .018, '#7f8b89', LISO, 'tid') for p, q_ in ((0, L / 2 - .72), (L / 2 + .72, L))]
        s.fino = f; campana(s, M(L / 2, H1 + 1.05, -.8), .4); s.caja(M, L / 2 - .62, L / 2 + .62, H1 + 1.95, H1 + 2.1, -.9, -.7, '#4a4c4c', LISO)
        for u in (0, L / 2, L): s.barra(M(u, H2, -.06), M(u, H3, -.06), .08 if u != L / 2 else .05, '#c9d3d0')
        for k, y in enumerate(np.linspace(H2 + .1, H3, 13)): s.barra(M(0, y, -.06), M(L, y, -.06), .055 if k in (0, 9) else .035, '#c9d3d0')
        s.fino = True
        for u in np.linspace(0, L, 9)[1:-1]: s.barra(M(u, H2, -.03), M(u, H3, -.03), .02, '#b4c2be', lados=3)
        s.fino = f
        for k in range(4): y0 = H2 + .1 + k * .95; s.cara([M(L * .06, y0, -.1), M(L * .94, y0, -.1), M(L * .94, y0 + .18, -.1), M(L * .06, y0 + .18, -.1)], '#a9c2bd', VIDRIO, luz=.5)
    s.cara([up(t, H2 + .02) for t in T][::-1], '#7a8583', LISO); s.cara([up(t, H1 + .4) for t in T][::-1], '#3a3d3d', LISO); s.torno(up(np.mean(T, 0), H2), [(.05, 0), (.05, 5.0), (0, 5.01)], '#8d9895', LISO, 6)
    s.extra['apoyo'] = [list(map(float, (Q[3] + Q[4]) / 2 * 1.03))]

@obra('launion', 318)
def la_union(s):
    """Antiguo Mercado Público de La Unión (1907). Foto: Nanosanchez, dominio público; interior: Juan Sáez, CC BY-SA 2.0."""
    H = huella(318) - s.ancla; AM, LA, BL, GR, HI = '#f1ddb4', '#bd7c55', '#ddd8c8', '#8b8274', '#dfe3e0'; s.extra |= dict(mugre=[.68, .55, .38], foco=1.0)
    F = fachada(H[3], H[4]); W = largo(H[3], H[4]); c = W / 2; X = lambda u, d: F(u, 0, -d)[[0, 2]]; P3 = lambda u, d, y: F(u, y, -d); DF = 10.4; s.extra['apoyo'] = [list(map(float, X(c, -4)))]
    co = [(0, 0), (.35, .1), (.35, .28), (.75, .42), (.75, .58), (1, .68), (1, .93), (0, 1)]
    def ojival(u, w, v0, v1): return [(u - w / 2, v0), (u + w / 2, v0), (u + w / 2, v1 - w * .55), (u, v1), (u - w / 2, v1 - w * .55)]
    def vano(M, u, w, v0, v1, fino=True, prof=.22, romb=(.62,)):
        """Ventana apuntada con cerco de ladrillo, repisa y persiana de lamas."""
        q = ojival(u, w, v0, v1); s.jambas(M, q, prof, BL); s.barrido(M, [q[1], q[2], q[3], q[4], q[0]], [(.17, 0), (.17, .07), (0, .07)], LA, SILLAR, tapas=False); s.caja(M, u - w / 2 - .17, u + w / 2 + .17, v0 - .16, v0, 0, .13, LA, SILLAR, 't')
        s.fondo(M, q, -prof, '#5a5548', LISO); s.caja(M, u - .03, u + .03, v0, v1 - w * .3, -prof, -prof + .06, HI, LISO, 'tab'); f, s.fino = s.fino, True
        for y in np.arange(v0 + .12, v1 - w * .62, .2): s.cara([M(u - w / 2, y - .08, -prof + .05), M(u + w / 2, y - .08, -prof + .05), M(u + w / 2, y + .09, -prof + .01), M(u - w / 2, y + .09, -prof + .01)], '#b7b3a3', LISO)
        for y in (v0 + (v1 - v0) * r for r in romb): s.barrido(M, [(u, y - .28), (u + w * .36, y), (u, y + .28), (u - w * .36, y)], [(.03, -prof + .07), (-.03, -prof + .07)], '#f0efe8', LISO, True)
        s.fino = f
    def triple(M, u, v0, v1, w=.78, paso=1.32): [vano(M, u + k * paso, w, v0, v1) for k in (-1, 0, 1)]; return [ojival(u + k * paso, w, v0, v1) for k in (-1, 0, 1)]
    def pinaculo(p, k=1.0, t=LA): s.torno(p, [(.34 * k, 0), (.4 * k, .4 * k), (.17 * k, .6 * k), (.28 * k, .95 * k), (.23 * k, 1.15 * k), (.08 * k, 1.4 * k), (0, 1.72 * k)], t, ENLUCIDO, 8 if k > 1 else 5)
    def escalinata(F, W, DF, dy):
        """Fachada de la plaza de Joaquín Costa: cuerpo con pretil, portada con reloj y escalinata."""
        c = W / 2; X = lambda u, d: F(u, 0, -d)[[0, 2]]; P3 = lambda u, d, y: F(u, y, -d); fa = lambda a, b: fachada(a, b, dy)
        # ------------------------------------------------ cuerpo de entrada
        a, b = c - 5.1, c + 5.1; hc, hp, hh, hg = 12.1, 13.7, 16.7, 20.0; sal = .55; TT = [rect(0, 0, 0, 0)]
        for (u0, u1) in ((0, a), (b, W)):
            m = (u0 + u1) / 2; M = F; v = [ojival(m + k * 1.32, .78, y0, y1) for k in (-1, 0, 1) for y0, y1 in ((4.3, 7.2), (9.1, 11.6))]; s.pared(M, rect(u0, u1, -1.5, hc), v, AM); triple(M, m, 4.3, 7.2); triple(M, m, 9.1, 11.6)
        for M, L in ((fa(X(0, DF), X(0, 0)), DF), (fa(X(W, 0), X(W, DF)), DF)): v = [ojival(L / 2 + k * 1.32, .78, y0, y1) for k in (-1, 0, 1) for y0, y1 in ((4.3, 7.2), (9.1, 11.6))]; s.pared(M, rect(0, L, -1.5, hc), v, AM); triple(M, L / 2, 4.3, 7.2); triple(M, L / 2, 9.1, 11.6)
        s.pared(fa(X(W, DF + 1), X(0, DF + 1)), rect(0, W, 10, hc), [], AM); s.cara([P3(*q, hc) for q in ((0, 0), (W, 0), (W, DF + 1), (0, DF + 1))], GR, ENLUCIDO)
        for p in ([X(0, DF), X(0, 0), X(a, 0)], [X(b, 0), X(W, 0), X(W, DF)]): s.corn(p, hc - .5 + dy, .5, .62, BL, perfil=co)
        def pretil(u0, u1, d0, d1):
            M = fa(X(u0, d0), X(u1, d1)); L = largo(X(u0, d0), X(u1, d1)); n = max(1, round(L / 2.9)); s.caja(M, 0, L, hc + .1, hc + .32, -.3, 0, LA, SILLAR); s.caja(M, 0, L, hp - .22, hp, -.34, .04, LA, SILLAR); s.cara([M(0, hc + .3, -.2), M(L, hc + .3, -.2), M(L, hp - .2, -.2), M(0, hp - .2, -.2)], '#7c5433', ENLUCIDO)
            f, s.fino = s.fino, True
            for u in np.arange(.15, L, .3): s.caja(M, u - .05, u + .05, hc + .32, hp - .22, -.2, -.05, LA, SILLAR, 'tab')
            s.fino = f
            for k in range(n + 1): u = min(L - .3, max(.3, L * k / n)); s.caja(M, u - .32, u + .32, hc + .05, hp + .12, -.42, .1, AM, ENLUCIDO, 'a'); pinaculo(M(u, hp + .12, -.16), .62)
        pretil(0, a, 0, 0); pretil(b, W, 0, 0); pretil(0, 0, DF, 0); pretil(W, W, 0, DF)
        # ------------------------------------------------ portada central con remate mixtilíneo
        Z = F.mover(0, 0, sal); ar = arco(c - 2.45, c + 2.45, 2.1, 8.6, 2.1, 14); gr = [(k, 11.3 + .0, 12.9 + 2.35 * (1 - abs(k) / 3.5) + 1.0) for k in (-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3)]
        q8 = [ojival(c + k, .66, y0 + .35, y1) for k, y0, y1 in gr]
        cur = [(b, hh), (b - .85, hh + .55), (b - 1.6, hh + 1.0), (c + 2.4, hh + 1.75), (c + 1.9, hh + 2.05)] + [(c + 1.65 * math.cos(t), hg - 1.35 + 1.75 * math.sin(t)) for t in np.linspace(.15, math.pi - .15, 11)] + [(c - 1.9, hh + 2.05), (c - 2.4, hh + 1.75), (a + 1.6, hh + 1.0), (a + .85, hh + .55), (a, hh)]
        s.pared(Z, [(a, -1.5), (b, -1.5)] + cur, [ar] + q8, AM)
        for k, y0, y1 in gr: vano(Z, c + k, .66, y0 + .35, y1)
        for M_, L in ((fa(X(a, 1.6), X(a, -sal)), 1.6 + sal), (fa(X(b, -sal), X(b, 1.6)), 1.6 + sal)): s.pared(M_, rect(0, L, -1.5 if False else 0, hh), [], AM)
        s.pared(fa(X(b, 1.6), X(a, 1.6)), [(b - u, v) for u, v in [(b, hc), (a, hc)][::1]] + [(b - u, v) for u, v in cur[::-1]] if False else [(0, hc), (b - a, hc)] + [(b - u, v) for u, v in cur[::-1]], [], AM)
        s.rejilla([[Z(u, v, 0), Z(u, v, -1.6 - sal)] for u, v in cur], LA, ENLUCIDO)
        s.barrido(Z, cur, [(.12, -.2), (.12, .3), (.05, .3), (-.2, .24), (-.3, .1), (-.42, .1), (-.55, .06), (-.55, 0)], LA)
        for u in (a + .45, b - .45): s.caja(Z, u - .55, u + .55, hh - .9, hh + .55, -1.3, .12, AM, ENLUCIDO); s.caja(Z, u - .65, u + .65, hh + .4, hh + .65, -1.35, .22, LA, SILLAR); pinaculo(Z(u, hh + .65, -.6), 1.45)
        # templete de remate con cupulín
        t0 = Z(c, hg + .35, -.5); s.caja(Marco(t0, F.ex, F.ey, F.ez), -.6, .6, 0, .55, -.5, .5, LA, SILLAR); s.torno(t0 + (0, .55, 0), [(.52, 0), (.52, .1), (.36, .16)], LA, ENLUCIDO, 8)
        for k in range(6): t = k * math.pi / 3; s.barra(t0 + (.33 * math.cos(t), .7, .33 * math.sin(t)), t0 + (.33 * math.cos(t), 1.65, .33 * math.sin(t)), .1, BL, ENLUCIDO, 6)
        s.torno(t0 + (0, 1.65, 0), [(.44, 0), (.5, .08), (.44, .16), (.42, .35), (.33, .62), (.17, .82), (.05, .9), (.05, 1.25), (0, 1.27)], LA, ENLUCIDO, 10)
        reloj(s, Z.mover(c, hg - 1.3, .05), .78, (4, 38), '#3d5553', LA); [s.barrido(Z, ovalo(c, hg - 1.3, r, r, 26), [(.06, .06), (.06, .14), (-.06, .14), (-.06, .06)], BL, ENLUCIDO, True) for r in (1.2,)]
        s.torno(Z(c, hg + .05, .1), [(0, 0), (.22, .1), (.3, .4), (.18, .6), (.25, .8), (0, 1.0)], LA, ENLUCIDO, 8, esc=(1, .6))
        # gran arco: rótulo, reja de entrada y montante de abanico
        s.jambas(Z, ar, .5, BL, suelo=False); s.barrido(Z, ar[1:] + [ar[0]], [(.42, 0), (.42, .05), (.36, .09), (.3, .05), (0, .05), (0, 0)], BL); q = [(c + 4.38 * math.sin(k), 5.6 + 4.38 * math.cos(k)) for k in np.linspace(.9, -.9, 15)]; s.barrido(Z, q, [(.14, 0), (.14, .07), (0, .07), (0, 0)], LA, ENLUCIDO)
        R = 3.72; cy = 9.32 - R; s.texto(lambda x, y: Z(c + (R + y) * math.sin(x / R), cy + (R + y) * math.cos(x / R), .02), 'MERCADO PÚBLICO', .52, '#8a5a30', sep=1.12)
        s.fondo(Z, ar, -.52, '#1c1a18', VIDRIO, luz=.25); s.caja(Z, c - 2.45, c + 2.45, 6.0, 6.35, -.5, -.3, HI, LISO, 'ti'); 
        for r in (.75, 1.5, 2.1): s.barrido(Z, [(c + r * math.cos(t), 6.4 + r * .86 * math.sin(t)) for t in np.linspace(0, math.pi, 13)], [(.03, -.42), (-.03, -.42)], HI, LISO, tapas=False)
        for t in np.linspace(.2, math.pi - .2, 9): s.barra(Z(c + .75 * math.cos(t), 6.4 + .65 * math.sin(t), -.42), Z(c + 2.4 * math.cos(t), 6.4 + 2.05 * math.sin(t), -.42), .045, HI)
        s.reja(Z, c - 2.42, c + 2.42, 2.15, 5.95, -.36, '#26231f', .17, .03, horiz=(3.4, 5.1)); s.caja(Z, c - 2.42, c + 2.42, 2.12, 3.2, -.42, -.38, '#5a5148', LISO, 't')
        for u in (c - 1.0, c + 1.0): s.caja(Z, u - .05, u + .05, 2.1, 6.0, -.4, -.3, '#26231f', LISO, 'tab')
        # escalinata entre dos casetas de ladrillo y verja
        n = 14; hp_ = 2.1 / n
        for k in range(n): y = 2.1 - k * hp_; s.caja(Z, c - 2.9 - .04 * k, c + 2.9 + .04 * k, -1.5, y, k * .3 - .1, .35 + k * .3, '#a59885', MARMOL, 't')
        s.caja(Z, c - 2.9, c + 2.9, 2.0, 2.1, -.5, .1, '#a59885', MARMOL, 't')
        for sg in (-1, 1):
            u = c + sg * 4.05; s.caja(Z, u - .95, u + .95, -1.5, 4.55, .0, 2.5, '#dcc79c', ENLUCIDO, 't'); s.caja(Z, u - 1.15, u + 1.15, 4.35, 4.6, -.0, 2.7, LA, SILLAR, 't'); s.caja(Z, u - 1.0, u + 1.0, 4.6, 5.0, .0, 2.55, '#dcc79c', ENLUCIDO, 't')
            for x in (u - .85, u + .85): s.caja(Z, x - .17, x + .17, 0, 4.35, 2.45, 2.6, LA, SILLAR, 't')
            s.caja(Z, u - .66, u + .66, .9, 3.0, 2.5, 2.52, '#2a2724', LISO, 't'); s.reja(Z, u - .62, u + .62, .95, 2.95, 2.56, '#4c4a45', .14, .02, horiz=(1.9,)); s.caja(Z, u - .75, u + .75, 3.2, 3.4, 2.45, 2.62, LA, SILLAR, 't')
            s.barra(Z(c + sg * 1.0, 2.1, .3), Z(c + sg * 1.0, .1, 4.2), .05, '#a9adad'); s.barra(Z(c + sg * 1.0, 3.0, .3), Z(c + sg * 1.0, 1.0, 4.2), .05, '#c5c9c9'); [s.barra(Z(c + sg * 1.0, 2.1 - 2 * t, .3 + 3.9 * t), Z(c + sg * 1.0, 3.0 - 2 * t, .3 + 3.9 * t), .04, '#c5c9c9') for t in (0, .5, 1)]
            L_ = F.mover(c + sg * 6.0, 6.9); s.barra(L_(0, 0, 0), L_(0, .15, .55), .05, '#26262a'); s.torno(L_(0, -.35, .6), [(.05, 0), (.13, .08), (.2, .5), (.22, .54), (.1, .68), (0, .85)], '#d8d2bb', VIDRIO, 6); s.caja(L_, -.12, .12, -.3, .3, 0, .05, '#26262a', LISO, 't')
        s.caja(F, a - 6.9 + .0, a - 5.6, 5.0, 9.0, .02, .06, '#a32036', LISO, 't') if False else None
    def a_ras(F, W, DF):
        """Fachada sur, a ras de calle (foto: mercado de La Unión desde la calle Pintor Dalí): celosías de cinco luces, arco con reja y piñón retranqueado."""
        c = W / 2; hc = 10.2; X = lambda u, d: F(u, 0, -d)[[0, 2]]; P3 = lambda u, d, y: F(u, y, -d); ar = arco(c - 2.47, c + 2.47, 0, 8.1, 2.47, 16); hu = []; lu = []
        for m in (5.2, W - 5.2):
            for k in range(-2, 3):
                lu.append((m + k * 1.37, 5.3, 8.5)); hu.append(ojival(m + k * 1.37, .95, 5.3, 8.5))
                if k: hu.append(rect(m + k * 1.37 - .47, m + k * 1.37 + .47, 3.3, 4.75))
        s.pared(F, rect(0, W, -1.5, hc), [ar] + hu, AM); [vano(F, u, .95, y0, y1, romb=(.24, .74)) for u, y0, y1 in lu]
        for m in (5.2, W - 5.2):
            for k in (-2, -1, 1, 2):
                q = rect(m + k * 1.37 - .47, m + k * 1.37 + .47, 3.3, 4.75); s.jambas(F, q, .2, BL); s.fondo(F, q, -.2, '#b7b3a3', LISO); s.barrido(F, [(m + k * 1.37, 3.4), (m + k * 1.37 + .42, 4.02), (m + k * 1.37, 4.65), (m + k * 1.37 - .42, 4.02)], [(.03, -.12), (-.03, -.12)], HI, LISO, True)
            for k in range(-3, 3): s.caja(F, m + (k + .5) * 1.37 - .2, m + (k + .5) * 1.37 + .2, 3.3, 7.75, 0, .06, '#a06a48', SILLAR, 't')
            s.caja(F, m - 3.52, m + 3.52, 4.95, 5.25, 0, .16, LA, SILLAR, 't'); s.caja(F, m - 3.52, m + 3.52, 2.85, 3.1, 0, .2, LA, SILLAR, 't'); s.caja(F, m - .64, m + .64, 3.1, 4.7, .0, .1, LA, SILLAR, 't'); s.caja(F, m - .44, m + .44, 3.15, 4.4, .1, .14, '#e9d6ac', ENLUCIDO, 't')
            for k in range(-3, 3): s.barrido(F, [(m + (k + .5) * 1.37, 7.6), (m + (k + .5) * 1.37 + .16, 7.8), (m + (k + .5) * 1.37, 8.0), (m + (k + .5) * 1.37 - .16, 7.8)], [(.06, .07), (0, .1)], BL, ENLUCIDO, True)
        s.corn([X(0, DF), X(0, 0), X(W, 0), X(W, DF)], hc - .55, .42, .7, LA, perfil=co); s.zoc([X(0, DF), X(0, 0), X(c - 3.3, 0)], 1.05, '#d3b08c', ENLUCIDO); s.zoc([X(c + 3.3, 0), X(W, 0), X(W, DF)], 1.05, '#d3b08c', ENLUCIDO)
        for M, L in ((fachada(X(0, DF), X(0, 0)), DF), (fachada(X(W, 0), X(W, DF)), DF)): v = [ojival(L / 2 + k * 1.32, .78, 5.3, 8.5) for k in (-2, -1, 0, 1, 2)]; s.pared(M, rect(0, L, -1.5, hc), v, AM); [vano(M, L / 2 + k * 1.32, .78, 5.3, 8.5, romb=(.24, .74)) for k in (-2, -1, 0, 1, 2)]
        s.pared(fachada(X(W, DF + 1), X(0, DF + 1)), rect(0, W, 9, hc), [], AM); s.cara([P3(*q, hc) for q in ((0, 0), (W, 0), (W, DF + 1), (0, DF + 1))], GR, ENLUCIDO)
        # pilastras con agujas
        for u, g, n in ((.85, 1.5, 2), (9.2, 1.05, 1), (W - 9.2, 1.05, 1), (W - .85, 1.5, 2)):
            s.caja(F, u - g / 2, u + g / 2, -1.5, hc - .5, 0, .24, AM, ENLUCIDO, 't'); s.caja(F, u - g / 2 - .12, u + g / 2 + .12, hc - .5, hc + .45, -.9, .55, LA, SILLAR); s.caja(F, u - g / 2 + .15, u + g / 2 - .15, hc + .45, hc + .8, -.75, .35, LA, SILLAR)
            s.caja(F, u - .2, u + .2, hc - 1.2, hc - .5, .24, .4, LA, SILLAR, 't'); [pinaculo(F(u + (i - (n - 1) / 2) * .75, hc + .8, -.2), 1.25, BL) for i in range(n)]
        # portada: rótulo en arco, resalto escalonado con la fecha y reja
        s.jambas(F, ar, .6, BL, suelo=False); s.barrido(F, ar[1:] + [ar[0]], [(.3, 0), (.3, .08), (.05, .1), (0, 0)], LA); s.pared(F.mover(0, 0, .16), [(c - 2.7, hc - .2), (c + 2.7, hc - .2), (c + 2.7, hc + .75), (c + 1.1, hc + .75), (c + 1.1, hc + 1.5), (c - 1.1, hc + 1.5), (c - 1.1, hc + .75), (c - 2.7, hc + .75)], [], AM)
        for u0, u1, y in ((c - 2.85, c - 1.0, hc + .7), (c + 1.0, c + 2.85, hc + .7), (c - 1.25, c + 1.25, hc + 1.45)): s.caja(F, u0, u1, y, y + .35, -.5, .38, LA, SILLAR)
        for u in (c - 2.6, c - 1.0, c + 1.0, c + 2.6): s.caja(F, u - .15, u + .15, hc - .7, hc + .7, .1, .32, LA, SILLAR, 't')
        pinaculo(F(c, hc + 1.8, 0), 1.0, BL); s.texto(lambda x, y: F(c + x, hc + .55 + y, .18), '1907', .38, LA); R = 3.25; cy = 5.63; s.texto(lambda x, y: F(c + (R + y) * math.sin(x / R), cy + (R + y) * math.cos(x / R), .03), 'MERCADO PÚBLICO', .55, '#9c6a45', sep=1.15)
        s.fondo(F, ar, -.62, '#1c1e1e', VIDRIO, luz=.2); s.caja(F, c - 2.47, c + 2.47, 4.75, 5.25, -.6, -.1, LA, SILLAR, 'i')
        f, s.fino = s.fino, True
        for x in np.arange(-2.1, 2.2, .35): h = 5.63 + math.sqrt(max(0, 2.47 ** 2 - x * x)); s.barra(F(c + x, 5.25, -.5), F(c + x, h, -.5), .03, HI)
        for y in np.arange(5.6, 8.0, .35): h = math.sqrt(max(0, 2.47 ** 2 - max(0, y - 5.63) ** 2)); s.barra(F(c - h, y, -.5), F(c + h, y, -.5), .03, HI)
        s.fino = f; s.reja(F, c - 2.44, c + 2.44, 1.05, 4.7, -.35, '#b9c0c4', .16, .025, horiz=(2.6, 4.1)); s.caja(F, c - 2.44, c + 2.44, 0, 1.05, -.4, -.33, '#aab4ba', LISO, 't')
        for u in (c - .9, c, c + .9): s.caja(F, u - .04, u + .04, 0, 4.7, -.36, -.28, '#a5aeb3', LISO, 'tb')
        # piñón retranqueado, con siete luces escalonadas, agujas y volutas
        Z = F.mover(0, 0, -1.5); a, b = c - 4.6, c + 4.6; cu = [(b, 14.0), (b - .9, 14.0), (c + 1.25, 15.7), (c + 1.25, 16.3), (c - 1.25, 16.3), (c - 1.25, 15.7), (a + .9, 14.0), (a, 14.0)]; gr = [(k * .98, 10.6, 13.5 - abs(k) * .55) for k in range(-3, 4)]
        s.pared(Z, [(a, hc), (b, hc)] + cu, [ojival(c + k, .66, y0, y1) for k, y0, y1 in gr], AM); [vano(Z, c + k, .66, y0, y1) for k, y0, y1 in gr]; s.pared(Z.mover(0, 0, -1.4).dentro(), [(-u, v) for u, v in ([(a, hc), (b, hc)] + cu)][::-1], [], AM)
        s.rejilla([[Z(u, v, 0), Z(u, v, -1.4)] for u, v in cu], LA, ENLUCIDO); s.barrido(Z, cu, [(.12, -.2), (.12, .3), (.05, .32), (-.2, .24), (-.42, .1), (-.55, 0)], LA)
        for M, L in ((fachada(X(a, 2.9), X(a, 1.5)), 1.4), (fachada(X(b, 1.5), X(b, 2.9)), 1.4)): s.pared(M, rect(0, L, hc, 14.0), [], AM)
        for u in (a + .5, b - .5): s.caja(Z, u - .6, u + .6, 13.6, 15.0, -1.3, .25, LA, SILLAR); pinaculo(Z(u, 15.0, -.4), 1.25, BL)
        pinaculo(Z(c, 16.3, -.5), .75, BL)
        for sg, e in ((-1, a), (1, b)):
            q = [(e, hc), (e + sg * 2.2, hc), (e + sg * 1.5, hc + .75), (e + sg * .75, hc + 1.25), (e + sg * .55, hc + 1.9), (e + sg * .35, hc + 2.6), (e + sg * .6, hc + 3.1), (e, hc + 3.5)]; q = q if sg > 0 else q[::-1]
            s.pared(Z.mover(0, 0, -.1), q, [], AM); s.pared(Z.mover(0, 0, -.5).dentro(), [(-u, v) for u, v in q][::-1], [], AM); s.rejilla([[Z(u, v, .06), Z(u, v, -.56)] for u, v in (q[1:] if sg > 0 else q[:-1])], LA, ENLUCIDO); s.barrido(Z, ovalo(e + sg * .8, hc + 1.5, .42, .42, 14), [(.12, 0), (.1, .1), (-.06, .1), (-.1, 0)], LA, ENLUCIDO, True)
    a_ras(F, W, DF); AN = largo(H[7], H[0]); WN = 22.4; Fn = fachada(H[7], H[0]); u0 = (AN - WN) / 2; escalinata(Fn.mover(u0, -2.05, .9), WN, 6.5, -2.05)
    # ------------------------------------------------ alas: tiendas con toldo, galería de ventanas y lucernario
    D = 33.4; w0 = largo(H[1], H[2]) + 0.0; UL, UR = -12.1, W + 11.7
    cota = [-1.96, -.58, -.45, -.15, -.1, -.44, -.48, -2.15]   # acera en cada vértice de la huella respecto a la entrada
    def ala(p, q, tiendas=True):
        zp, zq = (cota[min(range(8), key=lambda k: largo(H[k], z))] for z in (p, q)); pie = lambda u, L: min(0, zp + (zq - zp) * u / L)
        M = fachada(p, q); L = largo(p, q); n = max(1, int(L // 3.6)); g = L / n; hu, t8 = [], []
        for k in range(n): u0 = k * g + .45; hu.append(rect(u0, u0 + g - .9, pie(u0 + g / 2, L), 3.55))
        m = int((L - .8) / 1.22); us = [L / 2 + (k - (m - 1) / 2) * 1.22 for k in range(m)]; t8 = [ojival(u, .74, 7.1, 9.6) for u in us]
        s.pared(M, rect(0, L, -3.4, 10.2), hu + t8, AM)
        for u in us: vano(M, u, .74, 7.1, 9.6)
        for q_ in hu:
            s.jambas(M, q_, .28, AM, suelo=False); u0, u1 = q_[0][0], q_[1][0]; s.fondo(M, q_, -.27, '#8f938e', LISO); f, s.fino = s.fino, True
            for y in np.arange(q_[0][1] + .12, 3.5, .17): s.cara([M(u0, y - .06, -.23), M(u1, y - .06, -.23), M(u1, y + .06, -.262), M(u0, y + .06, -.262)], '#9da19b', LISO)
            s.fino = f; s.caja(M, u0 - .45, u0, -3.4, 3.9, 0, .1, LA, SILLAR, 'tb') 
        s.caja(M, L - .45, L, -3.4, 3.9, 0, .1, LA, SILLAR, 'tb'); s.caja(M, 0, L, 3.75, 4.35, 0, .12, '#d8c78f', ENLUCIDO, 't')
        if tiendas:
            s.cara([M(.1, 4.5, 2.1), M(L - .1, 4.5, 2.1), M(L - .1, 5.75, .1), M(.1, 5.75, .1)], '#a9a596', ESCAMA); s.cara([M(.1, 4.5, 2.1), M(L - .1, 4.5, 2.1), M(L - .1, 5.72, .1), M(.1, 5.72, .1)][::-1], '#77746a', LISO); s.caja(M, .1, L - .1, 4.35, 4.52, 2.04, 2.12, '#c9c5b6', LISO)
            for u in np.linspace(.3, L - .3, n + 1): s.barra(M(u, 4.0, .1), M(u, 4.5, 2.0), .06, '#6d6a62')
        s.corn([M(0, 0)[[0, 2]], M(L, 0)[[0, 2]]], 6.05, .22, .35, BL, perfil=co); s.corn([M(0, 0)[[0, 2]], M(L, 0)[[0, 2]]], 9.95, .35, .4, LA, perfil=co)
        for k in range(0, n + 1, 2): pinaculo(M(min(L - .3, max(.3, k * g)), 6.4, .22), .6, BL)
        return M, L
    # planta de las alas: contorno del catastro sin el cuerpo de entrada
    N = [H[4], H[5], H[6], H[7], H[0], H[1], H[2], H[3]]
    ala(H[1], H[2]); ala(H[5], H[6]); ala(H[6], H[7]); ala(H[0], H[1]); ala(H[7], Fn(u0, 0)[[0, 2]]); ala(Fn(u0 + WN, 0)[[0, 2]], H[0])
    # cubiertas: faldón bajo, lucernario de arcos con tracería y faldón alto hasta el tambor
    R0 = [H[7], H[0], H[1], H[6]]; ctr = np.mean(R0, 0); up = lambda q, h: np.array([q[0], h, q[1]]); ins = lambda q, k: ctr + (np.asarray(q) - ctr) * k; ku = '#87939a'
    def abanico(M, L, y0, y1, n):
        """Vidriera de arco rebajado con radios y anillos de hierro blanco."""
        s.cara([M(0, y0, -.05), M(L, y0, -.05), M(L, y1, -.05), M(0, y1, -.05)], '#39505e', VIDRIO, luz=.1); g = L / n; s.barra(M(0, y0, 0), M(L, y0, 0), .12, HI); s.barra(M(0, y1, 0), M(L, y1, 0), .14, HI)
        for k in range(n):
            u = (k + .5) * g; h = y1 - y0; s.barra(M(k * g, y0, 0), M(k * g, y1, 0), .16, HI); 
            cin = lambda P_, g_: s.barrido(M, P_, [(g_, .02), (-g_, .02)], HI, LISO, tapas=False); xy = lambda r, t: (u + g / 2 * r * math.cos(t), y0 + h * .96 * r * math.sin(t))   # tracería plana: el cristal va justo detrás
            for r in (.98, .7, .42): cin([xy(r, t) for t in np.linspace(0, math.pi, 11 if h > 4 else 8)], .07 if r > .9 else .04)
            f, s.fino = s.fino, True; [cin([xy(.42, t), xy(.98, t)], .03) for t in np.linspace(0, math.pi, 9)[1:-1]]; [cin([xy(.98, t), (u + g / 2 * (1 if math.cos(t) > 0 else -1), y1 if abs(math.sin(t)) > .75 else y0 + h * (.55 + abs(math.sin(t)) * .4))], .035) for t in (.5, .8, 1.1, math.pi - .5, math.pi - .8, math.pi - 1.1)]; [cin([(u - g / 2, y0 + h * .3 * q), (u + g / 2, y0 + h * .3 * q)], .025) for q in (1,)]; s.fino = f
    for i in range(4):
        a_, b_ = R0[i], R0[(i + 1) % 4]; e = lambda q, y: up(ctr + (np.asarray(q) - ctr) * 1.018, y); s.tejado([e(a_, 10.25), e(b_, 10.25), up(ins(b_, .8), 11.7), up(ins(a_, .8), 11.7)], ku); s.cara([e(a_, 10.1), e(b_, 10.1), e(b_, 10.27), e(a_, 10.27)], '#6b655a', LISO)
        M = fachada(ins(a_, .8), ins(b_, .8)); L = largo(ins(a_, .8), ins(b_, .8)); abanico(M, L, 11.6, 13.6, max(2, round(L / 5.6))); s.tejado([up(ins(a_, .85), 13.65), up(ins(b_, .85), 13.65), up(ins(b_, .42), 16.4), up(ins(a_, .42), 16.4)], ku)
    rr = 13.2; V = [ctr + rr * np.array([math.cos(t), math.sin(t)]) for t in (np.arange(8) + .5) * -math.pi / 4 + math.atan2(F.ez[2], F.ez[0])]; V = V[::1]
    ar_ = sum(V[i][0] * V[(i + 1) % 8][1] - V[(i + 1) % 8][0] * V[i][1] for i in range(8)); V = V if ar_ < 0 else V[::-1]
    for i in range(8):
        a_, b_ = V[i], V[(i + 1) % 8]; M = fachada(a_, b_); L = largo(a_, b_); s.pared(M, rect(0, L, 13.4, 15.6), [], '#d9d2ba'); abanico(M, L, 15.6, 21.4, 1); o = lambda q, k, h: up(ctr + (q - ctr) * k, h); s.cara([o(a_, 1.09, 21.3), o(b_, 1.09, 21.3), o(b_, .13, 26.3), o(a_, .13, 26.3)], '#8c9ba5', ESCAMA); s.cara([o(a_, 1.09, 21.3), o(b_, 1.09, 21.3), o(b_, 1, 21.5), o(a_, 1, 21.5)][::-1], '#6d6a62', LISO); s.caja(M.mover(0, 0, 1.05), -.45, L + .45, 21.1, 21.32, 0, .08, '#5e5a52', LISO)
        s.barra(up(a_, 13.4), up(a_, 21.4), .32, HI, lados=6); M2 = fachada(o(a_, .15, 0)[[0, 2]], o(b_, .15, 0)[[0, 2]]); L2 = largo(o(a_, .15, 0)[[0, 2]], o(b_, .15, 0)[[0, 2]]); s.cara([M2(0, 26.1), M2(L2, 26.1), M2(L2, 27.3), M2(0, 27.3)], '#4a5860', VIDRIO, luz=.3); s.barra(M2(0, 26.0), M2(0, 27.4), .1, LA, lados=4)
    s.torno(up(ctr, 27.3), [(2.1, 0), (2.1, .14), (1.4, .35), (.75, .75), (.4, .95), (.42, 1.1), (.4, 1.8), (.55, 1.9), (.3, 2.2), (.05, 2.5), (.04, 3.1), (0, 3.12)], '#937a5e', LISO, 8)

@obra('cartagena', 0)
def palacio_consistorial(s):
    """Palacio Consistorial de Cartagena (1907). Fotos: amaianos (CC BY 2.0), Robert Bovington, Rafa Esteve (CC BY-SA 4.0) y Manuel Ramallo (CC BY-SA 3.0)."""
    H = huella(0) - s.ancla; BL, OR, GR, RO, ZN, HI, NE = '#e8e1d3', '#e0d5c0', '#a3a39f', '#d6b9a9', '#7d8184', '#f0efe9', '#23272b'; s.extra |= dict(mugre=[.5, .43, .33], foco=1.15, quita=[143946])
    up = lambda q, h: np.array([q[0], h, q[1]]); ZO, PB, PA, HW, HP = 1.35, 6.1, 11.9, 13.1, 15.2
    co = [(0, 0), (.25, .08), (.25, .3), (.4, .36), (.4, .5), (.85, .62), (.85, .8), (1, .88), (1, 1), (0, 1.04)]
    def relieve(M, c, w0, w1, t=OR): s.barrido(M, c, [(0, w0), (0, w1)][::1], t, MARMOL, True); s.fondo(M, c, w1, t, MARMOL)
    def palmeta(M, u, v, k=1.0, w0=0.0, w1=.2, t=OR): relieve(M, [(u + x * k, v + y * k) for x, y in ((-.62, 0), (.62, 0), (.56, .26), (.3, .3), (.24, .56), (0, .76), (-.24, .56), (-.3, .3), (-.56, .26))], w0, w1, t)
    def mensula(M, u, v0, v1, g, d, t=OR): s.rejilla([[M(u - g, v1 - (v1 - v0) * a, d * b), M(u + g, v1 - (v1 - v0) * a, d * b)] for a, b in ((0, 1), (.25, 1.0), (.55, .55), (1, .12))], t, MARMOL); [s.cara([M(u + x, v1, 0), M(u + x, v1, d), M(u + x, v1 - (v1 - v0) * .25, d), M(u + x, v1 - (v1 - v0) * .55, d * .55), M(u + x, v0, d * .12), M(u + x, v0, 0)][::k], t, MARMOL) for x, k in ((-g, -1), (g, 1))]
    def balaustres(M, u0, u1, v, h, w, paso=.4, t=OR):
        """Antepecho de balaustres sencillos (cinco caras)."""
        s.caja(M, u0, u1, v, v + h * .16, w - .13, w + .13, t, MARMOL, 'a'); s.caja(M, u0, u1, v + h * .84, v + h, w - .14, w + .15, t, MARMOL); n = max(1, round((u1 - u0) / paso)); f, s.fino = s.fino, True; r = .1
        for i in range(n): s.torno(M(u0 + (i + .5) * (u1 - u0) / n, v + h * .16, w), [(r * .85, 0), (r * 1.0, h * .24), (r * .55, h * .68)], t, MARMOL, 4)
        s.fino = f
    def columna(c, y, h, r, t, *_):   # la misma traza que Obra.columna con menos anillos
        s.torno((c[0], y, c[1]), [(r * 1.4, 0), (r * 1.4, r * .5), (r, r * .9), (r * .86, h - r * 2.1), (r * 1.02, h - r * 1.7), (r * 1.45, h - r * .4), (r * 1.45, h)], t, MARMOL, 6)
    def reja_arco(M, u, a, v0, v1, imp):
        s.reja(M, u - a, u + a, v0 + .1, imp, -.12, NE, .24, .02, horiz=(v0 + .55, imp - .5)); f, s.fino = s.fino, True; [s.barra(M(u, imp, -.12), M(u + a * math.cos(t), imp + (v1 - imp) * math.sin(t), -.12), .022, NE, lados=3) for t in np.linspace(.3, math.pi - .3, 4)]; s.fino = f
    qb = lambda u, a=.64: arco(u - a, u + a, 1.95, 4.95, n=6); qa = lambda u: rect(u - .6, u + .6, 7.15, 10.0)
    def bajo(M, u, a=.64, r=True):
        q = qb(u, a); s.jambas(M, q, .4, BL, MARMOL); s.fondo(M, q, -.39, cristal(s), VIDRIO, luz=.25); r and s.barrido(M, q[2:], [(.3, 0), (.3, .1), (0, .1), (0, 0)], OR, MARMOL); s.caja(M, u - a - .22, u + a + .22, 1.62, 1.95, 0, .16, OR, MARMOL, 't'); r and mensula(M, u, 4.75, 5.85, .17, .36)
        if r: reja_arco(M, u, a, 1.95, 4.95, 4.3)
    def alto(M, u, fronton=False, bal=True):   # bal=False: patios y balcones con antepecho propio
        q = qa(u); s.jambas(M, q, .34, BL, MARMOL); s.ventana(M, q, .3, HI, 2, (), g=.07, vidrio='#5c6468', luz=.4) if bal or fronton else (s.fondo(M, q, -.3, '#5c6468', VIDRIO, luz=.4), s.caja(M, u - .05, u + .05, 7.15, 10, -.3, -.24, HI, LISO, 'tab')); s.caja(M, u - .53, u + .53, 9.1, 9.2, -.32, -.24, HI, LISO, 'tid')
        for sg in (-1, 1): s.caja(M, *sorted((u + sg * .7, u + sg * .98)), 6.5, 10.15, 0, .14, OR, MARMOL, 'tab'); bal and s.caja(M, *sorted((u + sg * .66, u + sg * 1.04)), 9.75, 10.2, 0, .24, OR, MARMOL, 't')
        s.caja(M, u - 1.06, u + 1.06, 10.2, 10.45, 0, .2, OR, MARMOL, 'ta'); s.caja(M, u - 1.32, u + 1.32, 10.45, 10.68, 0, .52, OR, MARMOL, 't')
        if fronton: relieve(M, [(u - 1.3, 10.68), (u + 1.3, 10.68), (u, 11.45)], 0, .45)
        elif bal: palmeta(M, u, 10.68, .95, 0, .26)
        if bal: balaustres(M, u - .68, u + .68, 6.5, .72, .06, .45)
        s.caja(M, u - .6, u + .6, 6.5, 7.15, -.3, -.1, BL, MARMOL, 'tid') if False else None
    def juntas(M, a, b, ys, vanos, ocupa, t='#aaa395'):
        """Llagas del aplacado, cortadas en los huecos."""
        f, s.fino = s.fino, True
        for y in ys:
            c = [a] + sorted(x for u in vanos for x in (u - ocupa, u + ocupa)) + [b]
            for p, q in zip(c[::2], c[1::2]):
                if q - p > .1: s.cara([M(p, y - .011, .008), M(q, y - .011, .008), M(q, y + .011, .008), M(p, y + .011, .008)], t, MARMOL)
        s.fino = f
    def gris(M, a, b, vanos, hu=.64, y1=4.05):
        """Zócalo rosado, aplacado gris entre huecos e imposta."""
        c = [a] + [x for u in vanos for x in (u - hu, u + hu)] + [b]
        for p, q in zip(c[::2], c[1::2]):
            if q - p < .08: continue
            s.caja(M, p, q, 1.95, y1, 0, .05, GR, MARMOL, 'tab'); s.caja(M, p, q, y1, y1 + .26, 0, .13, OR, MARMOL, 't'); f, s.fino = s.fino, True; [s.cara([M(p, y - .012, .056), M(q, y - .012, .056), M(q, y + .012, .056), M(p, y + .012, .056)], '#84847f', MARMOL) for y in (2.65, 3.35)]; s.fino = f
        s.caja(M, a, b, 1.35, 1.95, 0, .03, GR, MARMOL, 'tab')
    def tramo(M, a, b, vanos, det=True):
        """Lienzo corrido de dos plantas con sus huecos."""
        s.pared(M, rect(a, b, -1.5, HW - .6), [qb(u) for u in vanos] + [qa(u) for u in vanos], BL, MARMOL); [(bajo(M, u, r=det), alto(M, u, bal=det)) for u in vanos]; gris(M, a, b, vanos); s.caja(M, a, b, PB - .02, PB + .4, 0, .14, OR, MARMOL, 't'); det and juntas(M, a, b, (5.35, 7.4, 8.15, 8.9, 9.65, 11.2), vanos, 1.08)
    def cornisa(M, a, b, y=HW, e=.95, h=1.0, det=True, rem=False, corrida=True):
        corrida and s.corn([M(a, 0)[[0, 2]], M(b, 0)[[0, 2]]], y - h, e, h, OR, MARMOL, perfil=co); f, s.fino = s.fino, True; n = round((b - a) / 1.7)
        for i in range(n if det or rem else 0): u = a + (i + .5) * (b - a) / n; s.caja(M, u - .13, u + .13, y - h * .62, y - h * .36, 0, e * .78, OR, MARMOL, 'tb'); det and i % 5 == 2 and palmeta(M, u, y + .04, .62, -.1, .1)
        s.fino = f
    def extremo(M, a, b, rem=True):
        """Cuerpo de esquina: machones grises almohadillados, balcón, frontón y óculo."""
        u = (a + b) / 2; W = b - a; oc = ovalo(u, 12.35, .52, .62, 16); s.pared(M, rect(a, b, -1.5, HP - .9), [qb(u), qa(u), oc], BL, MARMOL); bajo(M, u); alto(M, u, True, False); s.jambas(M, oc, .3, OR, MARMOL); s.fondo(M, oc, -.28, '#4b5257', VIDRIO, luz=.4); s.barrido(M, oc, [(.34, 0), (.34, .12), (.18, .2), (0, .1), (0, 0)], OR, MARMOL, True); gris(M, a, b, [u])
        for sg in (-1, 1):
            m = u + sg * (W / 2 - .52); v0, v1 = sorted((u + sg * (W / 2 - 1.0), u + sg * W / 2))
            for k in range(4): s.caja(M, v0, v1, 1.42 + k * 1.16, 1.42 + k * 1.16 + 1.1, 0, .14, GR, MARMOL, 't')
            s.caja(M, m - .36, m + .36, PB + .4, 11.75, 0, .2, OR, MARMOL, 'tab'); s.caja(M, m - .42, m + .42, 8.9, 9.25, 0, .25, OR, MARMOL, 't'); mensula(M, m, 11.75, 13.5, .32, .5); s.torno(M(m, 12.7, .42), [(0, 0), (.26, .12), (.32, .42), (.24, .7), (0, .8)], OR, MARMOL, 7); mensula(M, u + sg * 1.0, 5.1, PB, .16, .85)
        s.caja(M, a, b, PB - .02, PB + .4, 0, .16, OR, MARMOL, 't'); s.caja(M, u - 1.5, u + 1.5, PB, PB + .3, 0, 1.05, OR, MARMOL, 't'); balaustres(M, u - 1.45, u + 1.45, PB + .3, .95, .9); f = Marco(M(u + 1.33, 0, 0), -M.ez, M.ey, M.ex); [balaustres(q, -.95, -.1, PB + .3, .95, 0) for q in (f, f.mover(w=-2.66))]; cornisa(M, a, b, HP, .8, 1.1, False, True, rem); juntas(M, a + 1.05, b - 1.05, (7.4, 8.15, 8.9, 9.65), [u], 1.08)
        rem and s.caja(M, a, b, HP, HP + .55, -.4, .1, OR, MARMOL); palmeta(M, u, HP + .5, 1.6, -.2, .12)
    def zinc(ctr, ex, ez, rx, rz, y0, h, corte, n=16, pot=.62, remate=True):
        """Cúpula de planta cuadrada con escamas de cinc, nervios y crestería."""
        se = lambda t: (math.copysign(abs(math.cos(t)) ** pot, math.cos(t)), math.copysign(abs(math.sin(t)) ** pot, math.sin(t))); P = [(math.cos(a), math.sin(a)) for a in np.linspace(0, math.acos(corte), 6)]
        pt = lambda t, r, y: up(ctr + ex * se(t)[0] * rx * r + ez * se(t)[1] * rz * r, y); T = [2 * math.pi * k / n + math.pi / n for k in range(n)]; G = [[pt(t, r, y0 + h * z) for r, z in P] for t in T]; g = np.array(G); s.rejilla(G if np.cross(g[1, 0] - g[0, 0], g[0, 1] - g[0, 0]) @ (g[0, 0] - up(ctr, y0)) > 0 else G[::-1], ZN, ESCAMA, cerrada=True)
        for sx, sz in ((1, 1), (1, -1), (-1, 1), (-1, -1)): q = [pt(math.atan2(sz, sx), r * 1.005, y0 + h * z) for r, z in P]; [s.barra(a, b, .16, '#5f6366', lados=3) for a, b in zip(q, q[1:])]
        yt = y0 + h * P[-1][1]; M = Marco(up(ctr, yt), up(ex, 0), (0, 1, 0), up(ez, 0)); a, b = rx * corte, rz * corte; M = M if np.cross(M.ex, M.ey) @ M.ez > 0 else Marco(M.o, -M.ex, M.ey, M.ez)
        s.caja(M, -a - .1, a + .1, -.1, .45, -b - .1, b + .1, '#54585b', LISO, 'a'); s.caja(M, -a - .45, a + .45, .45, .65, -b - .45, b + .45, '#4c5053', LISO); f, s.fino = s.fino, True
        if remate:
            for c0, c1 in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))): p, q = (M(c[0] * (a + .35), 1.15, c[1] * (b + .35)) for c in (c0, c1)); s.barra(p, q, .04, NE); [s.barra(p + (q - p) * k / 8 - (0, .5, 0), p + (q - p) * k / 8 + (0, .3 if k % 2 == 0 else 0, 0), .03, NE, lados=3) for k in range(8)]
        s.fino = f; return M(0, .65, 0)
    # ------------------------------------------------ calle Real (sur): esquina, cuatro vanos, portada, cuatro vanos, esquina
    F = fachada(H[1], H[2]); W = largo(H[1], H[2]); e = 5.1; pc = W / 2; pw = 2.45; g = (pc - pw - e) / 4; v1 = [e + g * (k + .5) for k in range(4)]; v2 = [pc + pw + g * (k + .5) for k in range(4)]
    tramo(F, e, pc - pw, v1); tramo(F, pc + pw, W - e, v2); extremo(F, 0, e, False); extremo(F, W - e, W); cornisa(F, e, pc - pw); cornisa(F, pc + pw, W - e)
    q = arco(pc - .95, pc + .95, .0, 5.0, n=10); s.pared(F, rect(pc - pw, pc + pw, -1.5, HW + .1), [q, qa(pc)], BL, MARMOL); s.jambas(F, q, .5, BL, MARMOL, suelo=False); s.fondo(F, q, -.48, '#1a1c1d', VIDRIO, luz=.4); s.reja(F, pc - .92, pc + .92, .15, 4.0, -.3, NE, .14, .028, horiz=(1.5, 3.4)); s.caja(F, pc - .92, pc + .92, .1, 1.4, -.36, -.32, '#2e3336', LISO, 't'); alto(F, pc, True, False)
    s.barrido(F, q[2:], [(.32, 0), (.32, .12), (0, .12), (0, 0)], OR, MARMOL); mensula(F, pc, 4.8, PB, .2, .8); s.caja(F, pc - 1.7, pc + 1.7, PB, PB + .32, 0, 1.15, OR, MARMOL, 't'); balaustres(F, pc - 1.65, pc + 1.65, PB + .32, .95, 1.0); f = Marco(F(pc + 1.53, 0, 0), -F.ez, F.ey, F.ex); [balaustres(z, -1.05, -.1, PB + .32, .95, 0) for z in (f, f.mover(w=-3.06))]
    for sg in (-1, 1): p = F(pc + sg * 1.5, 0, .3); columna(p[[0, 2]], .9, 3.5, .17, OR, MARMOL, 8); s.caja(F, pc + sg * 1.5 - .28, pc + sg * 1.5 + .28, -.5, .9, 0, .58, RO, MARMOL, 'ta'); s.caja(F, pc + sg * 1.5 - .3, pc + sg * 1.5 + .3, 4.4, 4.75, 0, .6, OR, MARMOL, 't'); mensula(F, pc + sg * 1.5, 4.75, PB, .2, .95); s.caja(F, pc + sg * 1.9 - .3, pc + sg * 1.9 + .3, PB + .4, 13.0, 0, .3, OR, MARMOL, 'ta'); mensula(F, pc + sg * 1.9, 11.4, 12.9, .3, .6)
    cornisa(F, pc - pw, pc + pw, HW + .1, 1.05, 1.0, False); z = arco(pc - 2.2, pc + 2.2, HW + .1, HW + 2.3, 1.45, 10); s.barrido(F, z, [(0, -.5), (0, .5), (-.25, .5), (-.25, .3)], OR, MARMOL, True); s.fondo(F, z, .3, BL, MARMOL); s.fondo(F.dentro().mover(-2 * pc), [(2 * pc - (2 * pc - u) + 0, v) for u, v in z], .5, BL, MARMOL) if False else None
    s.barrido(F, ovalo(pc, HW + 1.1, .62, .75, 12), [(.12, .3), (.12, .5), (-.12, .5), (-.12, .3)], OR, MARMOL, True); palmeta(F, pc, HW + 2.25, .8, 0, .45)
    # ------------------------------------------------ pabellón del suroeste con cúpula cuadrada
    A0 = fachada(H[0], H[1]); La = largo(H[0], H[1]); s.pared(A0, rect(0, La, -1.5, HP - .9), [], GR, MARMOL); [s.cara([A0(0, y - .016, .01), A0(La, y - .016, .01), A0(La, y + .016, .01), A0(0, y + .016, .01)], '#7e7e7a', MARMOL) for y in np.arange(1.95, 14, .6)]
    n_a = arco(La / 2 - .7, La / 2 + .7, 7.6, 10.4, n=8); s.fondo(A0, n_a, .02, '#a3a39f', MARMOL); s.barrido(A0, n_a[2:], [(.34, 0), (.34, .3), (0, .3), (0, 0)], OR, MARMOL); palmeta(A0, La / 2, 10.6, .7, 0, .35); mensula(A0, La / 2, 5.0, PB, .5, .6); s.caja(A0, 0, La, PB - .02, PB + .4, 0, .16, OR, MARMOL, 't'); cornisa(A0, 0, La, HP, .8, 1.1, False, True, False); palmeta(A0, La / 2, HP + .5, 1.6, -.2, .12)
    Wo = fachada(H[13], H[0]); Lw = largo(H[13], H[0]); extremo(Wo, Lw - e, Lw, False); g = (Lw - e) / 8; vw = [g * (k + .5) for k in range(8)]; tramo(Wo, 0, Lw - e, vw, False)
    c0 = (F(e / 2, 0, -3.4) + Wo(Lw - e / 2, 0, -3.4))[[0, 2]] / 2; ex2, ez2 = F.ex[[0, 2]], F.ez[[0, 2]]; c0 = c0 - ex2 * .0; zinc(c0, ex2, ez2, 3.9, 3.7, HP + .3, 4.6, .42)
    bx = [F(0, 0, 0), F(e, 0, 0), F(e, 0, -8), Wo(Lw - e, 0, -.1), Wo(Lw, 0, 0)]; s.cara([p * (1, 0, 1) + (0, HP + .3, 0) for p in bx], '#a09a8e', MARMOL); s.pared(fachada(F(e, 0, 0)[[0, 2]], F(e, 0, -8)[[0, 2]]), rect(0, 8, HW - 1, HP + .3), [], BL, MARMOL); s.pared(fachada(F(e, 0, -8)[[0, 2]], Wo(Lw - e, 0, 0)[[0, 2]]), rect(0, largo(F(e, 0, -8)[[0, 2]], Wo(Lw - e, 0, 0)[[0, 2]]), HW - 1, HP + .3), [], BL, MARMOL)
    esq = [Wo(Lw - e, 0)[[0, 2]], H[0], H[1], F(e, 0)[[0, 2]]]; s.corn(esq, HP - 1.1, .8, 1.1, OR, MARMOL, perfil=co); s.barrido(SUELO(HP), [(p[0], -p[1]) for p in esq], [(.1, 0), (.1, .55), (-.35, .55), (-.35, 0)], OR, MARMOL)
    # buhardilla
    M = F.mover(e / 2, HP + .5, -.45); s.caja(M, -.7, .7, 0, 1.9, -1.5, 0, '#6d7174', LISO, 'at'); s.fondo(M, rect(-.45, .45, .2, 1.6), .02, '#59636a', VIDRIO, luz=.3); s.barrido(M, rect(-.45, .45, .2, 1.6), [(.1, 0), (.1, .06), (0, .06), (0, 0)], HI, LISO, True); relieve(M, [(-.95, 1.9), (.95, 1.9), (0, 2.5)], -1.4, .15, '#5f6366')
    # ------------------------------------------------ fachada de levante y cuerpo saliente de columnas
    E1 = fachada(H[7], H[8]); L1 = largo(H[7], H[8]); extremo(E1, .3, .3 + e); g = (L1 - e - .3) / 3; v = [e + .3 + g * (k + .5) for k in range(3)]; tramo(E1, e + .3, L1, v); cornisa(E1, e + .3, L1)
    N1 = fachada(H[11], H[12]); L2 = largo(H[11], H[12]); v = [L2 / 3 * (k + .5) for k in range(3)]; tramo(N1, 0, L2, v, False); s.corn([H[11], H[12], H[13], Wo(Lw - e, 0)[[0, 2]]], HW - 1.0, .95, 1.0, OR, MARMOL, perfil=co); N2 = fachada(H[12], H[13]); L3 = largo(H[12], H[13]); tramo(N2, 0, L3, [L3 / 2], False)
    Q = fachada(H[9], H[10]); L = largo(H[9], H[10]); m = L / 2; dv = 3.55; us = [m - dv, m, m + dv]; pu = [arco(u - .95, u + .95, .3, 4.9, n=8) for u in us]; ga = [arco(u - .75, u + .75, 6.75, 10.3, n=8) for u in us]
    s.pared(Q, rect(0, L, -1.5, HP - .9), pu + ga, BL, MARMOL)
    for q in pu: s.jambas(Q, q, .6, BL, MARMOL, suelo=False); s.fondo(Q, q, -.58, '#17191a', VIDRIO, luz=.5); s.barrido(Q, q[2:], [(.25, 0), (.25, .1), (0, .1), (0, 0)], OR, MARMOL)
    for q in ga: s.jambas(Q, q, .35, BL, MARMOL); s.ventana(Q, q, .3, HI, 2, (.75,), g=.07, vidrio='#5c6468', luz=.45); s.barrido(Q, q[2:], [(.25, 0), (.25, .12), (0, .12), (0, 0)], OR, MARMOL); palmeta(Q, (q[0][0] + q[1][0]) / 2, 10.45, .5, 0, .22)
    for sg in (-1, 1):
        u0, u1 = sorted((m + sg * 6.0, m + sg * L / 2)); s.caja(Q, u0, u1, 1.95, PB, 0, .12, GR, MARMOL, 'tab'); [s.cara([Q(u0, y - .014, .13), Q(u1, y - .014, .13), Q(u1, y + .014, .13), Q(u0, y + .014, .13)], '#7e7e7a', MARMOL) for y in np.arange(2.0, 6, .6)]
        for u in (u0 + .55, u1 - .55): s.caja(Q, u - .42, u + .42, PB + .4, 11.0, 0, .22, OR, MARMOL, 'tab'); s.caja(Q, u - .5, u + .5, 10.95, 11.6, 0, .36, OR, MARMOL, 't')
        juntas(Q, u0, u1, np.arange(7.2, 11, .75), [], 0); s.zoc([Q(u0, 0)[[0, 2]], Q(u1, 0)[[0, 2]]], ZO, RO, MARMOL, .16)
    for u in (m - 5.35, m - dv / 2, m + dv / 2, m + 5.35):
        columna(Q(u, 0, 1.55)[[0, 2]], .45, 4.9, .3, OR, MARMOL, 10); columna(Q(u, 0, .5)[[0, 2]], PB + 1.35, 10.95 - PB - 1.35, .27, OR, MARMOL, 10); s.caja(Q, u - .42, u + .42, PB + .4, PB + 1.35, .05, .95, OR, MARMOL, 'ta')
    s.caja(Q, m - 6.1, m + 6.1, 5.35, PB + .35, .02, 2.0, OR, MARMOL, 't'); s.caja(Q, m - 6.3, m + 6.3, PB + .15, PB + .4, .02, 2.2, OR, MARMOL, 't')
    for a, b in zip((m - 6.1, m - dv / 2 + .3, m + dv / 2 + .3), (m - dv / 2 - .3, m + dv / 2 - .3, m + 6.1)): balaustres(Q, a, b, PB + .4, .95, 1.95, .32)
    for k in range(3): s.caja(Q, m - 6.6 - .3 * k, m + 6.6 + .3 * k, -1.5 if k == 2 else -.0, .45 - .15 * k, 0, 2.4 + .34 * k, '#c9beb0', MARMOL, 't')
    s.corn([Q(0, 0)[[0, 2]], Q(L, 0)[[0, 2]]], 10.95, .75, .75, OR, MARMOL, perfil=co)
    Qa, Qb = fachada(H[8], H[9]), fachada(H[10], H[11])
    for M, l in ((Qa, largo(H[8], H[9])), (Qb, largo(H[10], H[11]))): s.pared(M, rect(0, l, -1.5, HP - .9), [], BL, MARMOL); gris(M, 0, l, []); s.caja(M, 0, l, PB - .02, PB + .4, 0, .16, OR, MARMOL, 't'); juntas(M, 0, l, np.arange(7.2, 13.5, .75), [], 0); s.caja(M, l / 2 - .5, l / 2 + .5, PB + .4, 11, 0, .16, OR, MARMOL, 'tab')
    s.corn([H[8], H[9], H[10], H[11]], HP - 1.1, .85, 1.1, OR, MARMOL, perfil=co); s.barrido(SUELO(HP), [(p[0], -p[1]) for p in (H[8], H[9], H[10], H[11])], [(0, 0), (.0, 1.0), (-.35, 1.0), (-.35, 0)], OR, MARMOL)
    for u in (.4, 4, 7.3, L - 7.3, L - 4, L - .4): s.torno(Q(u, HP + 1.0, -.2), [(.3, 0), (.3, .12), (.14, .25), (.28, .6), (.2, .85), (.06, .98), (0, 1.1)], OR, MARMOL, 7)
    db = 9.0; bk = [Q(0, 0, 0), Q(L, 0, 0), Q(L, 0, -db), Q(0, 0, -db)]; s.cara([p + (0, HP + .2, 0) for p in bk], '#a09a8e', MARMOL)
    for a, b in ((1, 2), (2, 3), (3, 0)): a, b = bk[a][[0, 2]], bk[b][[0, 2]]; s.pared(fachada(a, b), rect(0, largo(a, b), HW - 1, HP + .2), [], BL, MARMOL)
    # templete central con frontón y la cúpula alta detrás
    s.caja(Q, m - 2.4, m + 2.4, HP, HP + 3.6, -1.2, .25, BL, MARMOL, 'a'); relieve(Q, [(m - 2.9, HP + 3.6), (m + 2.9, HP + 3.6), (m, HP + 5.0)], -1.3, .6); s.caja(Q, m - 1.0, m + 1.0, HP + .6, HP + 3.0, .25, .3, '#4e565b', VIDRIO, 't'); [columna(Q(m + sg * 1.6, 0, .55)[[0, 2]], HP + .3, 3.1, .2, OR, MARMOL, 8) for sg in (-1, 1)]; [s.torno(Q(u, HP + 3.6 + y, -.2), [(.25, 0), (.12, .2), (.26, .5), (0, .95)], OR, MARMOL, 7) for u, y in ((m - 2.7, .1), (m + 2.7, .1), (m, 1.35))]
    t = zinc(Q(m, 0, -5.0)[[0, 2]], Q.ex[[0, 2]], Q.ez[[0, 2]], 5.0, 4.3, HP + .4, 7.4, .34); s.torno(t, [(.85, 0), (.8, .35), (.35, .9), (.42, 1.3), (.14, 1.6), (.16, 2.4), (.05, 2.7), (.03, 4.6), (0, 4.7)], '#4c5053', LISO, 8); s.cruz(t + (0, 4.0, 0), .5, .03, NE, eje=Q.ex)
    # ------------------------------------------------ torreón redondo de la plaza
    C = np.array([23.4, 22.0]); R = 4.65; am = math.radians(35.8); Tm = up(C, 0); cir = lambda pf, t, n=16, capa=MARMOL: s.torno(Tm, pf, t, capa, n); pol = lambda a, r=R: C + r * np.array([math.cos(a), math.sin(a)]); paso = math.radians(40)
    s.torno(Tm, [(R + .0, -1.5), (R + .16, -1.5), (R + .16, ZO - .08), (R - .1, ZO)], RO, MARMOL, 18, -am + .235, -am + 2 * math.pi - .235)   # zócalo abierto en la puerta
    for k in (1, 0, -1):
        M = fachada(pol(am + paso * (k + .5)), pol(am + paso * (k - .5))); l = 2 * R * math.sin(paso / 2); c = l / 2; hb = rect(c - .98, c + .98, -.0, 5.5) if k == 0 else rect(c - .48, c + .48, 1.95, 4.25); hv = arco(c - .78, c + .78, 6.75, 9.95, n=10)
        s.pared(M, rect(0, l, -1.5, PA), [hb, hv], BL, MARMOL); s.jambas(M, hb, .45, OR, MARMOL, suelo=k != 0); s.fondo(M, hb, -.44, '#141617', VIDRIO, luz=.5); s.jambas(M, hv, .4, OR, MARMOL); s.ventana(M, hv, .34, HI, 2, (), g=.08, vidrio='#6a7276', luz=.45); s.barrido(M, hv[2:], [(.34, 0), (.34, .1), (0, .1), (0, 0)], OR, MARMOL); mensula(M, c, 9.85, 10.75, .16, .3); [s.barra(M(c, 9.17, -.28), M(c + .72 * math.cos(t), 9.17 + .72 * math.sin(t), -.28), .05, HI, lados=3) for t in np.linspace(.4, math.pi - .4, 5)]
        if k == 0:
            s.reja(M, c - .95, c + .95, .1, 4.3, -.2, NE, .13, .026, horiz=(1.5, 3.6)); s.caja(M, c - .95, c + .95, .05, 1.35, -.26, -.22, '#30363a', LISO, 't'); s.caja(M, c - .05, c + .05, 0, 4.3, -.26, -.14, NE, LISO, 'tab'); s.caja(M, c - .95, c + .95, 4.25, 4.4, -.26, -.14, NE, LISO, 'ti'); f, s.fino = s.fino, True
            for r in (.28, .55): [s.barra(M(c + sx * .42 + r * .62 * math.cos(a), 4.95 + r * .85 * math.sin(a), -.2), M(c + sx * .42 + r * .62 * math.cos(a + .7854), 4.95 + r * .85 * math.sin(a + .7854), -.2), .03, NE, lados=3) for sx in (-1, 1) for a in np.arange(0, 6.2, .7854)]
            s.fino = f; [s.caja(M, c - 1.25 - .3 * j, c + 1.25 + .3 * j, -1.5 if j == 1 else -.02, .16 - .16 * j + .02, -.4, .5 + .35 * j, '#c9beb0', MARMOL, 't') for j in range(1)]
        else: s.marco(M, hb, .16, .08, OR, MARMOL); s.reja(M, c - .46, c + .46, 2.0, 4.2, -.1, NE, .12, .024, horiz=(2.6, 3.6)); s.caja(M, c - .75, c + .75, 4.42, 4.62, 0, .2, OR, MARMOL, 't'); s.barrido(M, ovalo(c, 5.12, .3, .3, 14), [(.07, 0), (.07, .1), (-.05, .06), (-.05, 0)], OR, MARMOL, True)
    at = [am + paso * (k + .5) for k in range(-5, 4)]
    for a in at:
        M = Marco(up(pol(a, R - .1), 0), np.cross((0, 1, 0), up((math.cos(a), math.sin(a)), 0)), (0, 1, 0), up((math.cos(a), math.sin(a)), 0)); ve = abs((a - am + math.pi) % (2 * math.pi) - math.pi) < 1.25
        if ve:
            for u in (-.36, .36): s.caja(M, u - .24, u + .24, ZO, 5.0, 0, .34, OR, MARMOL, 'tab'); s.caja(M, u - .28, u + .28, 4.85, 5.3, 0, .44, OR, MARMOL, 't'); mensula(M, u, 5.3, PB, .17, .95)
            s.caja(M, -.45, .45, PB + .4, PB + 1.4, .1, .75, OR, MARMOL, 'ta'); columna(pol(a, R + .3), PB + 1.4, 10.75 - PB - 1.4, .27, OR, MARMOL, 10)
        s.caja(M, -.42, .42, 11.6, 13.0, 0, .5, OR, MARMOL, 'ta'); mensula(M, 0, 12.6, 14.1, .3, .62)
        M = fachada(pol(a + paso), pol(a)); l = 2 * R * math.sin(paso / 2); c = l / 2; ve2 = abs((a + paso / 2 - am + math.pi) % (2 * math.pi) - math.pi) < 1.2; vs = [rect(c + x - .27, c + x + .27, 12.0, 13.3) for x in (-.78, 0, .78)] if ve2 else []; s.pared(M, rect(0, l, PA, 14.2), vs, BL, MARMOL)
        for q in vs: s.jambas(M, q, .22, OR, MARMOL); s.fondo(M, q, -.2, '#6d767b', VIDRIO, luz=.35); s.barrido(M, q, [(0, -.2), (0, -.13), (-.05, -.13), (-.05, -.2)][::-1], HI, LISO, True)
        if ve2:
            f, s.fino = s.fino, True; [s.barrido(M, [(c + x - .13, 13.72), (c + x, 13.56), (c + x + .13, 13.72), (c + x, 13.88)], [(.025, .0), (.025, .06), (-.025, .06)], OR, MARMOL, True) for x in np.arange(-1.17, 1.2, .39)]; s.fino = f
            # antepecho del balcón
            M = fachada(pol(a + paso - .13, R + .68), pol(a + .13, R + .68)); balaustres(M, 0, largo(pol(a + paso - .13, R + .68), pol(a + .13, R + .68)), PB + .4, .95, 0)
    cir([(R - .2, 5.25), (R + .12, 5.3), (R + .12, PB - .2), (R + .55, PB - .1), (R + .7, PB + .05), (R + .92, PB + .15), (R + .92, PB + .4), (R - .2, PB + .42)], OR)
    cir([(R - .3, 10.7), (R + .3, 10.75), (R + .3, 11.1), (R + .5, 11.2), (R + .72, 11.45), (R + .72, 11.62), (R - .3, 11.72)], OR); cir([(R - .3, 13.95), (R + .1, 14.0), (R + .3, 14.2), (R + .35, 14.5), (R + .85, 14.75), (R + .95, 15.0), (R + .95, 15.15), (R + .1, 15.2), (R + .1, 15.75), (R - .05, 15.8), (R - .4, 15.8)], OR)
    pf = [(4.42, 15.7), (4.42, 16.3), (4.32, 17.0), (4.05, 18.2), (3.6, 19.4), (2.95, 20.6), (2.3, 21.5), (1.85, 22.0)]; cir(pf, ZN, 20, ESCAMA); cir([(4.5, 15.7), (4.55, 16.1), (4.42, 16.35)], '#54585b', 20, LISO)
    for k in range(10): a = am + (k + .5) * math.pi / 5; q = [up(pol(a, r), y) for r, y in pf]; [s.barra(x, y, .1, '#5f6366', lados=3) for x, y in zip(q, q[1:])]
    IR = '#43474a'; cir([(1.85, 22.0), (2.0, 22.1), (2.05, 22.5), (2.5, 22.75), (2.6, 22.95), (2.6, 23.05), (1.2, 23.1)], IR, 20, LISO)
    for k in range(10): a = am + k * math.pi / 5; q = pol(a, 2.2); s.barra(up(pol(a, 2.0), 22.2), up(pol(a, 2.5), 22.8), .16, IR)
    f, s.fino = s.fino, True; G = [pol(2 * math.pi * k / 14, 2.62) for k in range(14)]; [(s.barra(up(p, 23.75), up(q, 23.75), .035, NE, lados=3), s.barra(up(p, 23.05), up(p, 23.8), .025, NE, lados=3), s.barra(up(p, 23.1), up((p + q) / 2, 23.7), .02, NE, lados=3)) for p, q in zip(G, G[1:] + G[:1])]; s.fino = f
    cir([(1.5, 23.05), (1.45, 23.5), (1.05, 23.8), (.95, 24.4), (1.15, 24.6), (1.15, 24.75), (.95, 24.8)], IR, 12, LISO); cir([(.55, 24.7), (.55, 26.9)], '#2b2e30', 8, LISO)
    for k in range(4):
        a = am + k * math.pi / 2; p = pol(a, 1.25); s.torno(up(p, 23.9), [(0, 0), (.3, .3), (.55, .55), (.6, .7), (0, .72)], IR, LISO, 8); s.fino = True; [s.torno(up(p + .5 * np.array([math.cos(b), math.sin(b)]), 24.6), [(.05, 0), (.09, .2), (.04, .45), (.06, .55)], IR, LISO, 4) for b in np.linspace(a - 1.3, a + 1.3, 3)]; s.fino = f; s.torno(up(p, 25.12), [(.52, 0), (.58, .03), (.58, .12), (.45, .13)], IR, LISO, 10)
        for d in (.35, -.35): s.barra(up(pol(a + math.pi / 4 + d, .95), 24.75), up(pol(a + math.pi / 4 + d, .95), 26.9), .2, IR, lados=6)
    cir([(1.0, 26.85), (1.15, 26.95), (1.15, 27.25), (1.45, 27.45), (1.45, 27.6), (.95, 27.7), (.85, 27.9)], IR, 12, LISO); cir([(.8, 27.85), (.95, 28.1), (.85, 28.5), (.5, 28.85), (.2, 29.05), (.24, 29.25), (.1, 29.4), (.12, 30.0), (.05, 30.15), (.03, 32.3), (0, 32.35)], IR, 10, LISO); s.cruz(up(C, 30.9), .7, .04, NE, eje=(math.sin(am), 0, -math.cos(am)))
    # reloj con peineta de piedra
    M = Marco(up(pol(am, R + .15), 16.75), np.cross((0, 1, 0), up((math.cos(am), math.sin(am)), 0)), (0, 1, 0), up((math.cos(am), math.sin(am)), 0)); pn = [(-2.3, -1.2), (2.3, -1.2), (1.75, -.6), (1.45, .1), (1.5, .75), (1.05, 1.05), (.75, 1.45), (.4, 1.5), (.3, 1.85), (-.3, 1.85), (-.4, 1.5), (-.75, 1.45), (-1.05, 1.05), (-1.5, .75), (-1.45, .1), (-1.75, -.6)]; s.barrido(M, pn, [(0, -1.6), (0, .1)], BL, MARMOL, True); s.pared(M.mover(0, 0, .1), pn, [], BL, MARMOL); s.barrido(M, [(1.25 * math.cos(t), 1.2 * math.sin(t) + .05) for t in np.linspace(-.2, math.pi + .2, 12)], [(.1, .1), (.1, .28), (-.1, .28), (-.1, .1)], OR, MARMOL); reloj(s, M.mover(0, 0, .1), .72, (10, 52), '#e6e6e0', '#54585b')
    # zócalos y cubierta general
    for p in ([F(0, 0)[[0, 2]], F(pc - 1.75, 0)[[0, 2]]], [F(pc + 1.75, 0)[[0, 2]], F(W, 0)[[0, 2]]], [H[7], H[8]], [H[11], H[12], H[13], H[0], H[1]]): s.zoc(p, ZO, RO, MARMOL, .12)
    s.cara([up(p, HW - .15) for p in H], '#a3745c', PLANA)
    s.extra['apoyo'] = [list(map(float, pol(am, R + 1))), list(map(float, F(pc, 0, 1)[[0, 2]])), list(map(float, Q(m, 0, 3)[[0, 2]]))]

#OBRAS#
if __name__ == '__main__':
    # el resto de obras va en lugares_*.py, que empiezan por `from lugares import *`
    import glob, importlib
    sys.modules['lugares'] = sys.modules['__main__']
    for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lugares_*.py'))):
        try: importlib.import_module(os.path.basename(f)[:-3])
        except Exception as e: print('NO SE PUEDE LEER', os.path.basename(f), repr(e))   # un pueblo a medias no para a los demás
    q = sys.argv[1] if len(sys.argv) > 1 else 'todo'; os.makedirs(SAL, exist_ok=True)
    if q in ('mosaicos', 'todo') and len(sys.argv) > 2: mosaicos(sys.argv[2])
    datos = {}
    for n, (f, i, res) in OBRAS.items():
        if q not in (n, 'todo', 'planta'): continue
        h = huella(i); c = np.round((h.min(0) + h.max(0)) / 2, 1); nueva(); s = Obra(n, c, res); s.extra['edificio'] = i; f(s); s.acabar()
