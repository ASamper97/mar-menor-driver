"""San Pedro del Pinatar: Palacio-museo del Barón de Benifayó y Teatro Cine Moderno. Uso: python lugares.py sanpedro_palacio | sanpedro_cine"""
from lugares import *

def tono(t, k): return tuple(min(255, int(c * k)) for c in (hexa(t) if isinstance(t, str) else t))
class Fabrica:
    """Labores de ladrillo visto sobre una Obra: hiladas de canto, dientes de sierra, dovelas, rombos, saeteras y almenas."""
    def __init__(f, s, la): f.s, f.la = s, la; f.k = len(s.cartas); s.cartas.append((.3, .3))   # carta neutra: sin oclusión por vértice, las piezas repetidas comparten vértices
    def giro(f, n):
        """Pone de pie los ladrillos de las caras añadidas desde n (sardineles)."""
        F = f.s.F
        for i in range(n, len(F)): F[i] = (F[i][0], [(v, u) for u, v in F[i][1]], *F[i][2:])
    def menudo(f, k):
        """Achica el aparejo: hiladas de 5,8 cm en vez de 6,7."""
        F = f.s.F
        for i, c in enumerate(F):
            if c[4] == LADRILLO: F[i] = (c[0], [(u * k, v * k) for u, v in c[1]], *c[2:])
    def moldura(f, pts, y, perfil, tinte=None, cerrado=False, pie=False):
        n = len(f.s.F); f.s.barrido(SUELO(y), [(p[0], -p[1]) for p in pts], perfil, tinte or f.la, LADRILLO, cerrado)
        if pie: f.giro(n)
    def linea(f, pts, y, e=.05, h=.07, cerrado=False): f.moldura(pts, y, [(0, 0), (e, 0), (e, h), (0, h)], None, cerrado)
    def sierra(f, M, u0, u1, v, h=.09, paso=.2, w=0.0, e=.075, tinte=None):
        """Picos de gorrión: ladrillos a 45° que asoman en punta."""
        s = f.s; n = max(1, round((u1 - u0) / paso)); p = (u1 - u0) / n; fi, s.fino = s.fino, True; t = tinte or f.la; som = tono(t, .3); N = (n_(M.ez * .25 - M.ey), n_(M.ez + M.ey * .3)); k = (f.k, [(.15, .15)] * 4)
        P = [(u0 + i * p / 2, w + e * (i % 2)) for i in range(2 * n + 1)]   # la normal mira abajo en los rincones y afuera en las puntas: el claroscuro sale con la mitad de vértices
        for i, (q, r) in enumerate(zip(P, P[1:])): c, d = N[i % 2], N[1 - i % 2]; s.cara([M(q[0], v, q[1]), M(r[0], v, r[1]), M(r[0], v + h, r[1]), M(q[0], v + h, q[1])], tono(t, 1.04), LADRILLO, [(q[0], v), (r[0], v), (r[0], v + h), (q[0], v + h)], [c, d, d, c], k)
        s.fino = fi; s.cara([M(u0, v - .035, w + .006), M(u1, v - .035, w + .006), M(u1, v + .012, w + .006), M(u0, v + .012, w + .006)], som, LISO)   # rendija en sombra: de lejos queda la raya
    def hilada(f, M, u0, u1, v, h, w, tinte=None, tapa=True):
        """Sardinel: hilada de ladrillos de pie, saliente w."""
        n = len(f.s.F); f.s.caja(M, u0, u1, v, v + h, 0, w, tinte or f.la, LADRILLO, 't' if tapa else 'tb'); f.giro(n)
    def dovelas(f, M, c, a0, a1, v0, v1, w=.055, n=9, motivo=1, tinte=None):
        """Dintel adovelado: abanico de ladrillos de pie, de medio ancho a0 abajo y a1 arriba, con la clave colgante."""
        s = f.s; t = tinte or f.la; H = v1 - v0
        for i in range(n):
            x0, x1 = i / n * 2 - 1, (i + 1) / n * 2 - 1; q = [(c + x0 * a0, v0), (c + x1 * a0, v0), (c + x1 * a1, v1), (c + x0 * a1, v1)]; ww = w * (1 if i % 2 else .8)
            s.cara([M(*p, ww) for p in q], tono(t, (1.06, .92, 1.0)[i % 3]), LADRILLO, [(0, x0 * a1), (0, x1 * a1), (H, x1 * a1), (H, x0 * a1)])
        for sg in (-1, 1): q = [M(c + sg * a0, v0, 0), M(c + sg * a1, v1, 0), M(c + sg * a1, v1, w), M(c + sg * a0, v0, w)]; s.cara(q if sg < 0 else q[::-1], tono(t, .8), LADRILLO)
        s.cara([M(c - a0, v0, 0), M(c + a0, v0, 0), M(c + a0, v0, w), M(c - a0, v0, w)], tono(t, .7), LADRILLO)
        if motivo:
            k = H / .87; fi, s.fino = s.fino, True
            for (b, y0, y1) in ((.17, .64, .84), (.08, .4, .64)): f.resalte(M, c - b * motivo, c + b * motivo, v0 + y0 * k, v0 + y1 * k, w, .06, tono(t, 1.02))
            s.fino = fi
    def resalte(f, M, a, b, c, d, w, e, t):
        """Ladrillo suelto que asoma: la cara y su sombra en el muro."""
        f.s.cara([M(a, c, w + e), M(b, c, w + e), M(b, d, w + e), M(a, d, w + e)], t, LADRILLO); f.s.cara([M(a + .01, c - .032, w + .006), M(b + .012, c - .032, w + .006), M(b + .012, c + .02, w + .006), M(a + .01, c + .02, w + .006)], tono(f.la, .36), LISO)
    def rombo(f, M, u, v, a=.36, b=.26, w=0.0, tinte=None, n=3):
        """Rombo de ladrillo en resalte, escalonado hilada a hilada."""
        s = f.s; t = tono(tinte or f.la, 1.03); h = 2 * b / (2 * n + 1); g = a / n * .62; fi, s.fino = s.fino, True
        for k in range(-n, n + 1):
            x = a * (1 - abs(k) / n) ; y = v + k * h
            for sg in ((-1, 1) if abs(k) < n else (0,)): f.resalte(M, u + sg * x - g, u + sg * x + g, y - h * .5, y + h * .5, w, .055, t)
        s.fino = fi
    def saetera(f, u, v, h, a=.17):
        """Contorno de saetera de ladrillo: estrecha abajo, ensanchada a media altura y rematada en escalones."""
        return [(u + x * a, v + y * h) for x, y in ((-.5, 0), (.5, 0), (.5, .4), (1, .46), (1, .6), (.6, .62), (.3, 1), (-.3, 1), (-.6, .62), (-1, .6), (-1, .46), (-.5, .4))]
    def almenas(f, M, L, y, n, a=.57, h=.68, g=.42, tinte=None):
        """n almenas de esquina a esquina; la última la pone el lienzo siguiente."""
        for i in range(n - 1): u = i * (L - a) / (n - 1); f.s.caja(M, u, u + a, y, y + h, -g, 0, tono(tinte or f.la, f.s.rnd.uniform(.95, 1.07)), LADRILLO, 'a')
    def cresta(f, M, L, y, n, calada=False, g=.24, tinte=None):
        """Crestería de triángulos escalonados con almenilla; calada: con rombos abiertos entre ellos."""
        s = f.s; p = L / n; cont = [(0, 0), (L, 0)]; hs = []; U = []
        for i in range(n):
            x = i * p
            if calada: U += [(x, .5), (x + .08, .5), (x + .08, .36), (x + .2, .3), (x + .36, .54), (x + p - .36, .54), (x + p - .2, .3), (x + p - .08, .36), (x + p - .08, .5)]; c = x + p / 2; hs.append([(c - .2, .28), (c - .1, .16), (c + .1, .16), (c + .2, .28), (c + .1, .42), (c - .1, .42)])
            else: U += [(x, .1), (x + p * .38, .38), (x + p * .38, .55), (x + p * .62, .55), (x + p * .62, .38)]
        U.append((L, U[0][1])); m = M.mover(0, y, 0); cont += U[::-1]; s.pared(m, cont, hs, tinte or f.la, LADRILLO); at = Marco(m(L, 0, -g), -m.ex, m.ey, -m.ez)
        s.pared(at, [(L - u, v) for u, v in cont][::-1], [[(L - u, v) for u, v in q][::-1] for q in hs], tinte or f.la, LADRILLO)
        for a, b in zip(U, U[1:]): s.cara([m(*a, 0), m(*b, 0), m(*b, -g), m(*a, -g)], tinte or f.la, LADRILLO)
        for q in hs: s.jambas(m, q, g, tono(tinte or f.la, .9), LADRILLO)

def celosia(s, M, u0, u1, v0, v1, w, tinte='#7a4b32', hojas=4, lamas=True):
    """Mallorquinas cerradas de varias hojas: bastidores y lamas sueltas."""
    osc = tono(tinte, .55); s.cara([M(u0, v0, w - .03), M(u1, v0, w - .03), M(u1, v1, w - .03), M(u0, v1, w - .03)], osc, LISO); q = lambda a, b, c, d, z=0: s.cara([M(a, c, w + z), M(b, c, w + z), M(b, d, w + z), M(a, d, w + z)], tinte, LISO); A = (u1 - u0) / hojas
    for k in range(hojas): q(u0 + k * A, u0 + k * A + .045, v0, v1); q(u0 + (k + 1) * A - .045, u0 + (k + 1) * A - .008, v0, v1)
    for v in (v0, v0 + (v1 - v0) * .48, v1 - .07): q(u0, u1, v, v + .07, .002)
    n = int((v1 - v0) / .11) if lamas else 0; f, s.fino = s.fino, True
    for i in range(n): v = v0 + (i + .5) * (v1 - v0) / n; s.cara([M(u0, v - .05, w - .004), M(u1, v - .05, w - .004), M(u1, v + .04, w - .026), M(u0, v + .04, w - .026)], tono(tinte, .86), LISO)
    s.fino = f

@obra('sanpedro_palacio', 35232)
def palacio(s):
    """Palacio-museo del Barón de Benifayó (1892), neomudéjar de ladrillo visto."""
    LA, ZO, MA, GR = '#e8b47c', '#dccbae', '#714a35', '#8b9499'
    s.extra |= dict(mugre=[.8, .66, .46], foco=1.0, quita=[35233]); f = Fabrica(s, LA); H = huella(35232) - s.ancla; W_, N_ = H[3], H[2]; B = fachada(W_, N_); LT = largo(W_, N_)
    G = lambda u, d: B(u, 0, d)[[0, 2]]; P3 = lambda u, d, y: B(u, y, d); cara = lambda a, b: (fachada(G(*a), G(*b)), largo(G(*a), G(*b)))
    U1, U2, DT, DF, DC, PL = 7.7, 28.0, 10.0, 16.0, 12.4, 1.4     # torres [0,U1] y [U2,LT] entre DT y DF; fachada central en DC; andén a PL
    s.extra['apoyo'] = [list(map(float, G(u, 18.4))) for u in (9, 18, 27)]
    YC = 4.95                                                     # arranque de la cornisa del cuerpo bajo
    TS = [(0, DT), (0, DF), (U1, DF), (U1, DT)]; TN = [(LT, DF), (LT, DT), (U2, DT), (U2, DF)]; CU = [(LT, DT), (LT, 0), (0, 0), (0, DT)]; FR = [(U1, DC), (U2, DC)]
    g = lambda q: [G(*p) for p in q]
    # ---------------------------------------------------------------- piezas repetidas
    def ventana(M, c, v0, v1, a=.53, ab=None, alto=.87, abierta=False, motivo=1, simple=False):
        q = rect(c - a, c + a, v0, v1); s.jambas(M, q, .24, tono(LA, .93), LADRILLO); f.dovelas(M, c, a + .1, a + (.1 + .22 * alto / .87), v1, v1 + alto, n=6 if simple else 9, motivo=0 if simple else motivo)
        s.caja(M, c - a - .1, c + a + .1, v0 - .05, v0, -.2, .1, '#8d8f8c', SILLAR, 't'); f.hilada(M, c - a - .08, c + a + .08, v0 - .19, .14, .05, tapa=False)
        if abierta:
            s.ventana(M, q, .2, '#5d3a26', 2, (.25, .5, .75), .05, cristal(s))
            for sg in (-1, 1): x = c + sg * (a + .02); celosia(s, M, min(x, x + sg * a * .95), max(x, x + sg * a * .95), v0 + .02, v1 - .02, .07, MA, 2)
        else: celosia(s, M, c - a, c + a, v0, v1, -.15, MA, lamas=not simple)
    def puerta(M, c, v0, v1, a, alto=.6):
        q = rect(c - a, c + a, v0, v1); s.jambas(M, q, .3, tono(LA, .9), LADRILLO); f.dovelas(M, c, a + .1, a + .28, v1, v1 + alto, motivo=1.2)
        for sg in (0, 1): tablas(s, M, c - a + sg * a, c + sg * a - .012 * (1 - sg), v0, v1, -.2, '#6a3d26', (1, 3), False)
        s.caja(M, c - .035, c + .035, v0, v1, -.2, -.15, '#5a3420', TABLA, 'tab')
    def cornisa(pts, y, cerrado=False, k=1.0):
        """Cornisa de ladrillo: listel, dientes de sierra, sardinel y tapa."""
        p = g(pts); f.moldura(p, y, [(0, 0), (.05, 0), (.05, .06), (.03, .07), (.03, .19), (.11, .19), (.11, .25)], None, cerrado); f.moldura(p, y + .25, [(.09, 0), (.09, .15)], tono(LA, .97), cerrado, True); f.moldura(p, y + .4, [(.09, 0), (.16, 0), (.16, .06), (0, .06)], None, cerrado)
        for a, b in zip(p, p[1:] + (p[:1] if cerrado else [])): f.sierra(fachada(a, b), 0, largo(a, b), y + .09, .1, .45 if largo(a, b) > 30 else .26, .03, .08)
        return y + .46
    def pilastra(M, u0, u1, v0, v1): s.caja(M, u0, u1, v0, v1, 0, .045, LA, LADRILLO, 'tab')
    def zocalo(pts, cerrado=False): p = g(pts); s.zoc(p, 1.15, ZO, ENLUCIDO, .03, cerrado=cerrado); f.moldura(p, 1.2, [(0, 0), (.045, 0), (.045, .15), (0, .15)], None, cerrado, True)
    # ---------------------------------------------------------------- cuerpo bajo: testeros y fachada trasera
    def panos(M, L, cs, puertas=()):
        qs = [rect(c - .53, c + .53, 1.95, 3.85) for c in cs]; s.pared(M, rect(0, L, -1.5, YC + .1), qs + [rect(c - .75, c + .75, 1.2, 3.95) for c in puertas], LA, LADRILLO)
        for c in cs: ventana(M, c, 1.95, 3.85, simple=L > 20)   # la trasera, sin fotos, va más sencilla
        t = sorted(list(cs) + list(puertas)); m = [(a + b) / 2 for a, b in zip(t, t[1:])]
        for c in m: f.rombo(M, c, 4.28, n=2 if L > 20 else 3); L > 20 or f.rombo(M, c, 3.3)
        pilastra(M, 0, .62, 1.35, YC); pilastra(M, L - .62, L, 1.35, YC)
    M, L = cara((0, 0), (0, DT)); panos(M, L, (2.4, 5.2, 8.0)); f.cresta(M, L, YC + .46, 9)
    M, L = cara((LT, DT), (LT, 0)); panos(M, L, (2.0, 4.8, 7.6)); f.cresta(M, L, YC + .46, 9)
    M, L = cara((LT, 0), (0, 0)); pu = L / 2; cs = [pu + sg * (2.9 + 2.75 * k) for sg in (-1, 1) for k in range(5)]; panos(M, L, cs, (pu,)); puerta(M, pu, 1.2, 3.95, .75); f.cresta(M, L, YC + .46, 23)
    for i in range(6): s.caja(M, pu - 1.1, pu + 1.1, -1.5, 1.2 - i * .2, 0, .4 + i * .3, '#b9a98c', SILLAR, 'ta')
    p = g(CU); f.linea(p, 3.85); f.linea(p, 4.72); cornisa(CU, YC); zocalo(CU)
    # ---------------------------------------------------------------- fachada central, con el remate escalonado
    M, L = cara(*FR); c = L / 2; cs = [c - 8.05, c - 5.45, c - 2.85, c + 2.85, c + 5.45, c + 8.05]
    s.pared(M, rect(0, L, .5, YC + .1), [rect(x - .53, x + .53, 1.95, 3.85) for x in cs] + [rect(c - .78, c + .78, PL, 4.12)], LA, LADRILLO)
    for x in cs: ventana(M, x, 1.95, 3.85)
    puerta(M, c, PL, 4.12, .78)
    for x in (c - 6.75, c - 4.15, c + 4.15, c + 6.75): f.rombo(M, x, 4.28); f.rombo(M, x, 3.35); f.rombo(M, x, 1.86, b=.2, n=2)
    for sg in (-1, 1): pilastra(M, c + sg * 1.18 - .36, c + sg * 1.18 + .36, PL, YC); s.caja(M, c + sg * 1.88 - .34, c + sg * 1.88 + .34, 3.98, 4.32, 0, .03, '#e4e2da', MARMOL, 't')
    for a, b in ((0, c - 1.55), (c + 1.55, L)): p = [M(a, 0)[[0, 2]], M(b, 0)[[0, 2]]]; f.linea(p, 3.85); f.linea(p, 4.72)
    yk = cornisa(FR, YC)
    R0 = 1.72; n1 = 7; Lc = c - R0
    for a in (0, c + R0): f.cresta(M.mover(a), Lc, yk, n1, True)
    # frontón: tres gradas con piñoncitos y pirámide escalonada
    med = [(R0, 0), (R0, .55), (R0 - .2, .74), (1.31, .58), (1.31, 1.02), (1.1, 1.2), (.9, 1.05), (.9, 1.5), (.67, 1.67), (.45, 1.52), (.45, 1.77), (.31, 1.77), (.31, 1.87), (.18, 1.87), (.18, 1.97), (.06, 1.97), (.06, 2.14)]
    con = [(c - u, v) for u, v in med] ; con = [(c + u, v) for u, v in med] + con[::-1]; m = M.mover(0, yk, .05); s.pared(m, con, [], LA, LADRILLO); s.pared(Marco(m(0, 0, -.45), -m.ex, m.ey, -m.ez), [(-u, v) for u, v in con][::-1], [], LA, LADRILLO)
    for a, b in zip(con, con[1:]): s.cara([m(*a, -.45), m(*b, -.45), m(*b, 0), m(*a, 0)][::1], tono(LA, 1.03), LADRILLO)
    for a, y in ((R0, .16), (1.31, .58), (.9, 1.0), (.45, 1.42)): f.sierra(m, c - a + .02, c + a - .02, y, .09, .19)
    esc = [(0, -.42), (.18, -.3), (.27, -.1), (.27, .26), (.3, .4), (-.3, .4), (-.27, .26), (-.27, -.1), (-.18, -.3)]; e = [(c + u, .82 + v) for u, v in esc]
    s.barrido(m, e, [(.0, 0), (.0, .12), (-.06, .13), (-.09, .07)], '#b98a3a', LISO, True); s.fondo(m, e, .075, '#dcd3bb', MARMOL); s.torno(m(c, .62, .06), [(0, 0), (.13, .06), (.15, .16), (.09, .3), (0, .34)], '#c9c1ab', LISO, 8); s.caja(m, c - .22, c + .22, 1.24, 1.36, .02, .12, '#b98a3a', LISO, 't')
    # ---------------------------------------------------------------- torre sur, de dos plantas y franjas de sierra
    ya, yb = 5.42, 9.2
    caras = [cara(TS[i], TS[(i + 1) % 4]) for i in range(4)]
    for i, (M, L) in enumerate(caras):
        ce = {0: (L / 2,), 1: (L * .34, L * .68), 2: (1.95,), 3: ()}[i]; y0 = 5.0 if i == 3 else -1.5
        baja = [] if i > 1 else [rect(x - .5, x + .5, 1.95, 3.83) for x in ce]; pt = [rect(1.4, 2.5, PL, 3.75)] if i == 2 else []
        alta = [rect(x - .5, x + .5, 6.3, 8.3) for x in ce]; sa = {0: np.linspace(1.0, L - 1.0, 6), 1: np.linspace(1.05, L - 1.05, 9), 2: (1.35, 1.95, 2.55), 3: ()}[i]; sat = [f.saetera(x, 5.44, .74, .11) for x in sa]
        s.pared(M, rect(0, L, y0, 5.2), baja + pt, LA, LADRILLO); s.pared(M, rect(0, L, 5.2, yb + .3), alta + sat, LA, LADRILLO)
        for q in sat: s.jambas(M, q, .2, tono(LA, .7), LADRILLO); s.fondo(M, q, -.2, '#2a2019', LISO)
        for x in ce:
            if i < 2: ventana(M, x, 1.95, 3.83, .5, alto=.62, abierta=i == 1, motivo=1)
            ventana(M, x, 6.3, 8.3, .5, alto=.5)
        if pt: puerta(M, 1.95, PL, 3.75, .55, .8); s.caja(M, .55, .85, 2.75, 3.1, 0, .02, '#23262a', LISO, 't')
        pilastra(M, 0, .62, max(1.35, y0), yb); pilastra(M, L - .62, L, max(1.35, y0), yb)
        # franjas entre huecos
        def franjas(ys, huecos_):
            t = [.72] + [v for x in huecos_ for v in (x - .82, x + .82)] + [L - .72]
            for a, b in zip(t[::2], t[1::2]):
                if b - a > .3: [f.sierra(M, a, b, y, .085, .2, 0, .07) for y in ys]
        franjas((6.32, 6.9, 7.48, 8.05, 8.62), ce)
        if i < 2:
            franjas((1.62, 2.3, 2.88, 3.46), ce)
            for a, b in zip((0,) + ce, ce + (L,)): f.rombo(M, (a + b) / 2 + (.3 if a == 0 else -.3 if b == L else 0), 4.35, .3, .2, n=2)
    cornisa(TS, YC, True); yt = cornisa(TS, yb, True); zocalo([(0, DT), (0, DF), (U1, DF), (U1, DC)])
    def corona(T, y, h, ns):
        p = g(T); f.moldura(p, y, [(.0, 0), (.0, .22), (-.42, .22), (-.42, -.6)], None, True)
        for i, n in enumerate(ns): M, L = cara(T[i], T[(i + 1) % 4]); f.almenas(M, L, y + .22, n, h=h)
    corona(TS, yt, .7, (8, 10, 8, 10))
    cx = [P3(u, d, yt - .05) for u, d in ((.4, DT + .4), (.4, DF - .4), (U1 - .4, DF - .4), (U1 - .4, DT + .4))]; r1, r2 = P3(3.0, 13, yt + .75), P3(U1 - 3.0, 13, yt + .75)
    TJ = '#96604c'
    s.tejado([cx[0], cx[1], r1], TJ); s.tejado([cx[1], cx[2], r2, r1], TJ); s.tejado([cx[2], cx[3], r2], TJ); s.tejado([cx[3], cx[0], r1, r2], TJ)
    # ---------------------------------------------------------------- torre norte, con azotea y ático calado
    yb = 7.3; YA = 6.1
    for i in range(4):
        M, L = cara(TN[i], TN[(i + 1) % 4]); ce = {0: (3.4,), 1: (), 2: (), 3: (2.3, 5.4)}[i]; y0 = 5.0 if i == 1 else -1.5
        qs = [rect(x - .53, x + .53, 1.95, 3.95) for x in ce]; pt = [rect(L - 2.5, L - 1.4, PL, 3.85)] if i == 2 else []; sat = [f.saetera(x, 6.22, .92) for x in np.linspace(.85, L - .85, 8 if L > 7 else 6)]
        M2 = M
        s.pared(M, rect(0, L, y0, 5.8), qs + pt, LA, LADRILLO); s.pared(M, rect(0, L, 5.8, yb + .3), sat, LA, LADRILLO)
        at = Marco(M(L, 0, -.42), -M.ex, M.ey, -M.ez); s.pared(at, rect(.42, L - .42, YA, yb + .6), [[(L - u, v) for u, v in q][::-1] for q in sat], LA, LADRILLO)
        for q in sat: s.jambas(M, q, .42, tono(LA, .88), LADRILLO)
        for x in ce: ventana(M, x, 1.95, 3.95); f.sierra(M, x - .55, x + .55, 5.02, .09, .16)
        if pt: puerta(M, L - 1.95, PL, 3.85, .55, .87)
        if y0 < 0:
            pilastra(M, 0, .62, 1.35, 5.77); pilastra(M, L - .62, L, 1.35, 5.77)
            for x in [.3, L - .3] + list(np.linspace(1.5, L - 1.5, 4 if L > 7 else 3)): f.rombo(M, x, 5.42, .22 if x in (.3, L - .3) else .28, .19, .03, n=2 if x in (.3, L - .3) else 3)
            for x in ((3.85,) if i == 3 else (1.55, 5.0) if i == 0 else ()):
                for y in (4.42, 3.3, 1.72): f.rombo(M, x, y, .38, .26 if y > 2 else .22)
    p = g(TN); al = [G(LT, DF), G(LT, DT)]
    for q in ([G(U2, DC), G(U2, DF), G(LT, DF), G(LT, DT)],): f.linea(q, 3.95); f.linea(q, 4.83); f.linea(q, 5.38, .035, .05); f.linea(q, 5.77, .05, .06); f.linea(q, 5.89, .07, .06)
    yt = cornisa(TN, yb, True); zocalo([(U2, DC), (U2, DF), (LT, DF), (LT, DT)]); corona(TN, yt, .72, (8, 9, 8, 9)); s.cara([P3(u, d, YA) for u, d in ((U2 + .4, DT + .4), (U2 + .4, DF - .4), (LT - .4, DF - .4), (LT - .4, DT + .4))], '#9d8672', PLANA)
    # ---------------------------------------------------------------- tejado a cuatro aguas
    y0, y1 = YC + .32, 7.5; k = [P3(u, d, y0) for u, d in ((.22, .22), (.22, DC - .22), (LT - .22, DC - .22), (LT - .22, .22))]; rr = DC / 2; a, b = P3(rr, rr, y1), P3(LT - rr, rr, y1)
    for q in ([k[0], k[1], a], [k[1], k[2], b, a], [k[2], k[3], b], [k[3], k[0], a, b]): s.tejado(q, TJ)
    for u, v in ((a, b), (k[0], a), (k[1], a), (k[2], b), (k[3], b)): s.barra(u, v, .18, '#94604c', lados=6)
    # ---------------------------------------------------------------- andén, escalera, rampa y barandilla
    DA, A0, A1, RF = 17.5, 6.0, 29.4, 37.4; LC, PI = '#eccb9b', '#a3a9aa'
    M = Marco(B(0, 0, DA), B.ex, B.ey, B.ez); re = PL / (RF - A1) ; ES = 8; hu = .27
    s.pared(M, [(A0 - ES * hu, -1.5), (RF, -1.5), (RF, .0), (A1, PL), (A0, PL), (A0 - ES * hu, .0)], [], LC, LADRILLO)
    s.caja(M, A0, A1, PL - .13, PL + .02, -.35, .03, PI, SILLAR, 't'); s.cara([P3(u, d, PL) for u, d in ((A0, DC), (A0, DA - .3), (A1, DA - .3), (A1, DC))], '#cbb795', SILLAR)
    s.cara([P3(A1, 16, PL), P3(A1, DA, PL), P3(RF, DA, 0), P3(RF, 16, 0)], '#b8a88c', SILLAR); s.caja(Marco(B(A1, PL, DA), n_(B.ex * (RF - A1) - np.array([0, PL, 0])), n_(np.array([0, RF - A1, 0]) + B.ex * PL), B.ez), 0, math.hypot(RF - A1, PL), -.1, .02, -.2, .03, PI, SILLAR, 't')
    ii = cara((LT, DF), (LT + 1.7, DF))[0]; q = [(LT, 16), (RF, 16)]; s.cara([P3(RF, 16, -1.5), P3(LT, 16, -1.5), P3(LT, 16, re * (RF - LT)), P3(RF, 16, 0)], LC, LADRILLO)
    for i in range(ES): x = A0 - (i + 1) * hu; y = PL * (1 - (i + 1) / (ES + 1)); s.caja(M, x, x + hu, y - PL / (ES + 1), y, -1.5, -.18, '#b9b2a2', SILLAR, 'tad')
    s.cara([P3(A0 - ES * hu, 16, -1.5), P3(A0 - ES * hu, DA, -1.5), P3(A0 - ES * hu, DA, .16), P3(A0 - ES * hu, 16, .16)], LC, LADRILLO)
    z = .06; Q = lambda u, y: M(u, y, z); alt = .98; n = 11; us = np.linspace(A0 + .1, A1 - .1, n)
    for u in us: s.caja(M, u - .03, u + .03, PL - .45, PL + alt, .03, .09, GR, LISO, 't')
    s.barra(Q(us[0], PL + alt), Q(us[-1], PL + alt), .055, GR); s.barra(Q(A0 + .1, PL + alt), Q(A0 - ES * hu, .16 + alt), .05, GR); s.barra(Q(A0 + .1, PL + .5), Q(A0 - ES * hu, .16 + .5), .035, GR); u = A0 - ES * hu; s.caja(M, u - .03, u + .03, -.3, .16 + alt, .03, .09, GR, LISO, 't')
    hr = lambda u: (RF - u) * re
    for u in np.linspace(A1 + .15, RF - .1, 5): s.caja(M, u - .03, u + .03, hr(u) - .4, hr(u) + .95, .03, .09, GR, LISO, 't')
    for h_ in (.95, .62, .1): s.barra(Q(A1 + .15, hr(A1 + .15) + h_), Q(RF - .1, hr(RF - .1) + h_), .045 if h_ > .9 else .032, GR)
    f.menudo(1.15)

def curva(P, n=5):
    """Catmull-Rom por los puntos de un trazo."""
    P = [np.array(p, float) for p in P]; Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; R = []
    for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:]): R += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in np.linspace(0, 1, n, endpoint=False)]
    return R + [P[-1]]
elipse = lambda u, v, a, b, t0, t1, n: [(u + a * math.cos(t), v + b * math.sin(t)) for t in np.linspace(math.radians(t0), math.radians(t1), n)]
# trazos de pluma del rótulo (altura de la x = 1, mayúsculas 2) y ancho de avance
PLUMA = {'C': ([elipse(.85, 1.0, .72, 1.02, 48, 318, 8)], 1.45), 'i': ([[(0, 1), (0, .3), (.12, 0), (.34, .14)], [(.03, 1.4), (.09, 1.56)]], .46), 'n': ([[(0, 1), (.02, 0)], [(.02, .55), (.2, .92), (.42, .95), (.52, .7), (.52, .25), (.64, 0), (.84, .14)]], .95),
         'e': ([[(.06, .48), (.5, .6), (.54, .88), (.32, 1.0), (.08, .72), (.05, .3), (.24, .0), (.5, .06), (.74, .3)]], .82), 'M': ([[(-.2, .1), (-.02, .06), (.16, .7), (.42, 2.0)], [(.42, 2.0), (.52, .9), (.66, .1)], [(.66, .1), (.9, 1.0), (1.22, 2.0)], [(1.22, 2.0), (1.26, .8), (1.4, .02), (1.62, .16)]], 1.72),
         'o': ([elipse(.34, .5, .31, .5, 80, 440, 9)], .78), 'd': ([elipse(.32, .5, .3, .5, 60, 420, 9), [(.66, 2.0), (.62, 1.0), (.62, .25), (.74, 0), (.92, .14)]], 1.0), 'r': ([[(0, 1), (.02, 0)], [(.02, .55), (.18, .9), (.46, .94)]], .6)}
def pluma(s, M, t, u, v, alto, giro, tinte, w=.03, g=.075):
    """Rótulo de letras sueltas de trazo inclinado, con canto; alto es el de la mayúscula."""
    k = alto / 2; ca, sa = math.cos(giro), math.sin(giro); f, s.fino = s.fino, False; x0 = 0
    for ch in t:
        for tr in PLUMA[ch][0]:
            c = [np.array((x0 + x + y * .24, y)) * k for x, y in curva(tr, 3)]; c = [np.array((u + p[0] * ca - p[1] * sa, v + p[0] * sa + p[1] * ca)) for p in c]; L = []
            for i, p in enumerate(c): d = n_(c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]); q = np.array([-d[1], d[0]]); L.append((p + q * g / 2, p - q * g / 2))
            for (a, b), (e, h) in zip(L, L[1:]):
                s.cara([M(*b, w), M(*h, w), M(*e, w), M(*a, w)], tinte, LISO)
                s.cara([M(*b, .004), M(*h, .004), M(*h, w), M(*b, w)], tono(tinte, .66), LISO)
        x0 += PLUMA[ch][1]
    s.fino = f

@obra('sanpedro_cine', 37742)
def cine(s):
    """Teatro Cine Moderno (Pedro Cerdán, 1935): revoco almagra y ladrillo visto."""
    RO, LA, CR, GRA = '#a5524a', '#dcab7e', '#e6cfa6', '#823f39'
    s.extra |= dict(mugre=[.74, .62, .5], foco=.8); f = Fabrica(s, LA); H = huella(37742) - s.ancla; O, E_ = H[9], H[4]; ex = n_(E_ - O); dn = np.array([-ex[1], ex[0]]); LT = largo(O, E_)
    G = lambda u, d: O + ex * u + dn * d; P3 = lambda u, d, y: np.array([G(u, d)[0], y, G(u, d)[1]]); cara = lambda a, b: (fachada(G(*a), G(*b)), largo(G(*a), G(*b))); g = lambda q: [G(*p) for p in q]
    s.extra['apoyo'] = [list(map(float, G(u, -1.6))) for u in (3, 16, 30, 42)] + [list(map(float, G(-1.5, 6)))]
    # planta a pie de calle, de levante (izquierda en la foto) a poniente: aletas | cuerpo B | paño rehundido | cuerpo A | puerta
    UE, UB, UC, UD, UA = 31.2, 25.2, 13.6, 6.7, 0.0; DV, DR, DP, DS = -.3, .3, .32, 14.4   # vuelo de los cuerpos, paño rehundido, paño de la puerta, fondo por la plaza
    HB = [(3.16, 3.57), (4.02, 4.47), (4.94, 5.38), (5.88, 6.3)]; YC, YE = 6.3, 7.5         # bandas de ladrillo, cornisa y alero
    perf = lambda h, e: [(0, 0), (e, 0), (e, h), (0, h)]
    def banda(q, k, e=.055): f.moldura(g(q), HB[k][0], perf(HB[k][1] - HB[k][0], e))
    def lista(M, a, b, v0, v1, w=.03, t=CR): s.caja(M, a, b, v0, v1, 0, w, t, ENLUCIDO, 't')
    def desconche(M, u, v, a, b, w=.006, t='#d9b99a'):
        """Mancha de revoco saltado, de borde irregular."""
        fi, s.fino = s.fino, True; k = s.rnd.randint(9, 13); s.cara([M(u + a * r * math.cos(x), v + b * r * math.sin(x), w) for x, r in ((2 * math.pi * i / k, s.rnd.uniform(.62, 1.1)) for i in range(k))], t, ENLUCIDO); s.fino = fi
    def saltados(M, u0, u1, v0, v1, n):
        for _ in range(n):
            u, v, a = s.rnd.uniform(u0, u1), s.rnd.uniform(v0, v1), s.rnd.uniform(.03, .1); desconche(M, u, v, a, a * s.rnd.uniform(1, 3.2))
    def zocalo(q): s.barrido(SUELO(-1.5), [(p[0], -p[1]) for p in g(q)], [(0, 0), (.15, 0), (.15, 1.68), (.07, 1.95), (.055, 2.93), (0, 2.96)], GRA, ENLUCIDO)
    def cornisa(q):
        """Cornisa taqueada: sardinel, modillones de tres gradas, repisa, sardinel y cobija."""
        p = g(q); f.moldura(p, YC, perf(.13, .07), None, False, True)
        f.moldura(p, YC + .13, [(0, 0), (.04, 0), (.04, .5)], tono(LA, .86)); f.moldura(p, YC + .63, [(.04, 0), (.33, 0), (.33, .07), (.28, .07)], None); f.moldura(p, YC + .7, [(.28, 0), (.28, .19)], None, False, True); f.moldura(p, YC + .89, [(.28, 0), (.43, .02), (.43, .09), (0, .2), (-.3, .2), (-.3, -.8)], '#a87a64')
        for a, b in zip(p, p[1:]):
            M, L = fachada(a, b), largo(a, b); n = max(1, round(L / .5))
            for i in range(n):
                u = (i + .5) * L / n
                for h0, h1, e, w in ((.14, .3, .13, .08), (.3, .46, .2, .12), (.46, .63, .28, .16)): s.caja(M, u - w, u + w, YC + h0, YC + h1, .04, e, tono(LA, 1.03), LADRILLO, 'tb')
            f.sierra(M, 0, L, YC + .02, .1, .2, .07, .05)
    def cuerpo(M, L, xs, ciego=False, y0=-1.5, a=.475):
        """Paño de ladrillo de la planta alta con ventanas en arco rebajado entre machones."""
        v0, v1 = HB[1][1], 5.88; qs = [arco(c - a, c + a, v0, v1, .2, 6) for c in xs]; xl, xr = min(xs) - a - .5, max(xs) + a + .5
        s.pared(M, rect(0, L, y0, YC + .1), qs, RO)
        for q in qs: s.jambas(M, q, .1 if ciego else .24, tono(LA, .92), LADRILLO, w=.06)
        # fábrica alrededor de los huecos: antepecho, machones y arcos taqueados
        lim = [xl] + [v for c in xs for v in (c - a, c + a)] + [xr]
        for u0, u1 in zip(lim[::2], lim[1::2]): s.caja(M, u0, u1, v0, 5.68, 0, .06, LA, LADRILLO, 'ta')
        for c, q in zip(xs, qs):
            A = q[2:]
            for p, r in zip(A, A[1:]): s.cara([M(p[0], YC, .06), M(r[0], YC, .06), M(*r, .06), M(*p, .06)], LA, LADRILLO)
            # dovelas alternas en resalte, abiertas en abanico
            for j, x in enumerate(np.linspace(-1, 1, 9)):
                w = .13 if j % 2 == 0 else .095; b = .058; vy = v1 - .2 * x * x; r0, r1 = c + x * a, c + x * (a + .1); top = vy + (.36 if j % 2 else .42); n = len(s.F); s.caja(Marco(M(0, 0, 0), M.ex, M.ey, M.ez), r0 - b, r0 + b, vy, top, .06, w, tono(LA, 1.05 if j % 2 else .95), LADRILLO, 'tb'); f.giro(n)
            if ciego: s.fondo(M, q, -.04, RO, ENLUCIDO)
            else: s.ventana(M, q, .17, '#8a7f69', 2, (.4,), .055, s.rnd.choice(['#1b2023', '#2f3433', '#59615f']), luz=.1)
        for u0, u1 in zip(lim[:1] + lim[2:-1:2], lim[1:2] + lim[3::2]): m = (u0 + u1) / 2; (u0 > xl and u1 < xr) and s.caja(M, u0 + .12, u1 - .12, HB[0][0], YC, .05, .15, tono(LA, 1.03), LADRILLO, 'tab')
        return xl, xr
    def retorno(a, b, y0=-1.5):
        M, L = cara(a, b); s.pared(M, rect(0, L, y0, YC + .1), [], RO); return M, L
    def salon(q, i, xs, **k):
        """Cuerpo avanzado: q = polilínea (retorno, frente, retorno)."""
        retorno(q[0], q[1]); retorno(q[2], q[3]); M, L = cara(q[1], q[2]); xl, xr = cuerpo(M, L, xs(L), **k); banda(q, 0); banda(q, 1); a, b = q[1], q[2]; w = lambda u: (a[0] + (b[0] - a[0]) * u / L, a[1])
        for j in (2, 3): banda([q[0], a, w(xl)], j); banda([w(xr), b, q[3]], j)
        zocalo(q); lista(M, 0, L, 2.79, 3.1); lista(M, 0, L, 1.92, 2.2); return M, L
    qB = [(UE, 0), (UE, DV), (UB, DV), (UB, DR)]; qA = [(UC, DR), (UC, DV), (UD, DV), (UD, DP)]
    M, L = salon(qB, 0, lambda L: [L / 2], ciego=True); saltados(M, .2, L - .2, 1.6, 2.8, 5)
    M, L = salon(qA, 1, lambda L: [L - 1.42, L - 3.2, L - 4.98][::-1]); saltados(M, .2, L - .2, 2.3, 4.0, 8)
    # ---------------------------------------------------------------- paño rehundido con dos ventanas ciegas recercadas
    M, L = cara((UB, DR), (UC, DR)); s.pared(M, rect(0, L, -1.5, YC + .1), [], RO); zocalo([(UB, DR), (UC, DR)]); m = M.mover(0, 0, .03); cs = (L - 9.2, L - 2.25)
    for c in cs:
        A = arco(c - .58, c + .58, 4.7, 5.72, .16, 6); s.pared(m, [(c - .95, 4.7), (c - .58, 4.7)] + A[2:][::-1] + [(c + .58, 4.7), (c + .95, 4.7), (c + .95, YC), (c - .95, YC)], [], CR); lista(M, c - .06, c + .06, 5.74, YC, .06, tono(CR, .96))
    for a, b in ((0, cs[0] - .95), (cs[0] + .95, cs[1] - .95), (cs[1] + .95, L)): lista(M, a, b, 4.7, 5.0)
    lista(M, 0, L, 2.83, 3.17); lista(M, 0, L, 1.94, 2.28); lista(M, L - 7.4, L - 5.7, -.5, 2.83, .035); lista(M, L - 6.6, L - 6.5, 2.4, 3.05, .06, tono(CR, .95))
    saltados(M, .3, L - .3, 3.2, 4.3, 30); saltados(M, L - 3, L - .2, 4.4, 5.5, 4); saltados(M, .3, L, 1.5, 2.8, 8)
    # ---------------------------------------------------------------- paño de la puerta, con el rótulo
    M, L = cara((UD, DP), (UA, DP)); a, b = 2.4, 4.62; pd = rect(a, b, .02, 2.55); vt = rect(2.57, 5.1, 4.42, 5.85); s.pared(M, rect(0, L, -1.5, YC + .1), [pd, vt], RO); PI = '#dcc8a4'
    m = M.mover(0, 0, .05); s.pared(m, rect(0, L, -1.5, 2.85), [pd], PI, ENLUCIDO); s.jambas(M, pd, .42, '#c9bba4', ENLUCIDO, w=.05, suelo=False); s.caja(M, 0, L, 2.85, 3.15, 0, .07, '#a39a8c', ENLUCIDO, 't')
    for u in (a - .2, b): s.caja(M, u, u + .2, -.3, 2.55, .05, .1, tono(PI, .95), ENLUCIDO, 'ta')
    s.caja(M, a - .42, b + .42, 2.55, 2.82, .05, .15, tono(PI, 1.03), ENLUCIDO, 't')
    s.caja(M, L - .3, L + .18, -1.5, 2.85, -.35, .09, tono(PI, .98), ENLUCIDO, 'a')
    fi, s.fino = s.fino, True   # despiece del aplacado
    for u0, u1 in ((0, a - .2), (b + .2, L)):
        for i, v in enumerate((.1, .6, 1.1, 1.6, 2.1, 2.6)):
            s.caja(m, u0, u1, v - .006, v + .006, 0, .003, '#a8987c', LISO, 'tidab')
            for u in np.arange(u0 + (.45 if i % 2 else .95), u1, 1.0): i < 5 and s.caja(m, u - .006, u + .006, v, v + .5, 0, .003, '#a8987c', LISO, 'tidab')
    s.fino = fi; h = (b - a) / 2
    for k in range(2): tablas(s, M, a + k * (h + .006), a + h * (k + 1) - .006 * (1 - k), .02, 2.55, -.33, '#8c6040', (2, 3), False)
    s.caja(M, a + h + .06, a + h + .1, 1.0, 1.25, -.33, -.27, '#5b5a57', LISO, 't')
    s.caja(M, a - .1, b + .1, -1.5, .06, -.42, .22, '#a9a196', SILLAR, 'ta')
    pluma(s, m, 'Cine', .24, 2.02, .6, math.radians(13), '#8a5734', g=.055); pluma(s, m, 'Moderno', .22, 1.16, .58, math.radians(20), '#8a5734', g=.055)
    s.jambas(M, vt, .16, '#cbb48f'); s.ventana(M, vt, .12, '#77705d', 3, (.62,), .06, '#5f6b6e', luz=.12); lista(M, 2.15, L, 4.13, 4.36, .08); lista(M, 0, 2.2, 4.95, 5.27); s.caja(M, 1.45, 1.75, 3.55, 3.95, 0, .14, '#93443c', LISO, 't')
    saltados(M, 1.2, 2.4, 3.2, 4.6, 10); saltados(M, 2.2, 6, 3.2, 4.0, 8)
    for u, v, w_, h_ in ((1.95, 3.95, .1, .42), (1.6, 3.38, .11, .24), (2.15, 3.5, .09, .28), (2.75, 3.42, .13, .2), (3.7, 3.45, .3, .16), (.9, 4.6, .05, .12)): desconche(M, u, v, w_, h_)
    fi, s.fino = s.fino, True; hilo = lambda M, pts, g_: [s.barra(M(*p), M(*q), g_, '#1f2022', lados=3) for p, q in zip(pts, pts[1:])]
    hilo(M, [(0, 3.2, .1), (1.2, 3.32, .12), (1.7, 3.5, .1), (3, 3.55, .1), (4.4, 3.85, .1), (L, 3.95, .1)], .035); hilo(cara((UC, DV), (UD, DV))[0], [(0, 3.02, .09), (2.2, 3.1, .09), (4.6, 3.06, .1), (6.9, 3.14, .1)], .05); hilo(cara((UB, DR), (UC, DR))[0], [(0, 3.2, .06), (4, 3.27, .06), (8, 3.2, .06), (11.5, 3.1, .06)], .035); s.fino = fi
    # ---------------------------------------------------------------- frente a la plaza (sin foto: mismo lenguaje)
    M, L = cara((UA, DP), (UA, DS)); xs = [L / 2 - 1.95, L / 2, L / 2 + 1.95]; xl, xr = cuerpo(M, L, xs); q = [(UA, DP), (UA, DS)]; zocalo(q); w = lambda u: (UA, DP + (DS - DP) * u / L)
    for k in (0, 1): banda(q, k)
    for k in (2, 3): banda([q[0], w(xl)], k); banda([w(xr), q[1]], k)
    lista(M, 0, L, 2.79, 3.1); lista(M, 0, L, 1.92, 2.2); saltados(M, .3, L - .3, 1.6, 2.8, 14)
    for c in (2.4, L - 2.4): lista(M, c - .75, c + .75, -.3, 2.79, .16); tablas(s, M, c - .55, c + .55, .05, 2.4, .18, '#96643a', (2, 3), False)
    cornisa([(UE, 0), (UE, DV), (UB, DV), (UB, DR), (UC, DR), (UC, DV), (UD, DV), (UD, DP), (UA, DP), (UA, DS)])
    # ---------------------------------------------------------------- tramo de levante: aletas de ladrillo bajo la losa volada
    M, L = cara((LT, 0), (UE, 0)); s.pared(M, rect(0, L, -1.5, 7.3), [], RO); zocalo([(LT, 0), (UE, 0)]); n = 5
    for i in range(n): u = .25 + i * (L - .9) / (n - 1); s.caja(M, u - .24, u + .24, -1.5, 7.2, 0, .5, '#c08a68', LADRILLO, 'tab')
    s.caja(M, -.35, L + .1, 7.2, 7.42, -.3, .95, '#dccaa8', ENLUCIDO, 't'); saltados(M, .5, L - .5, 1.6, 4, 10)
    # ---------------------------------------------------------------- hastiales, medianera del solar y cubierta de chapa
    DM = 8.75; YR = 10.0; pend = (YR - YE) / (DM + .75); alt = lambda d: YR - pend * abs(d - DM); tras = lambda u: 15.9 + 1.65 * (u - .9) / 43.1
    M, L = cara((LT, tras(LT)), (LT, 0)); s.pared(M, [(0, -1.5), (L, -1.5), (L, 7.75), (L - DM, YR + .3), (0, 7.75)], [], RO); zocalo([(LT, tras(LT)), (LT, 0)]); lista(M, 0, L, 2.83, 3.17)
    for u in (0, L * .25, L * .5, L * .75, L - .5): s.caja(M, u, u + .5, -1.5, alt(L - u - .25) - .25, 0, .14, LA, LADRILLO, 'tab')
    for k in range(4): c = L * (.125 + .25 * k) + .25; q = arco(c - .55, c + .55, 4.5, 6.1, .2, 6); s.marco(M, q, .16, .05, LA, LADRILLO)
    cp = [(tras(LT), 7.75), (DM, YR + .3), (-.35, 7.66)]
    for a, b in zip(cp, cp[1:]): s.barra(P3(LT - .12, *a), P3(LT - .12, *b), .26, '#d8cbb4', ENLUCIDO)
    M, L = cara((UD + .1, 0), (UD + .1, tras(UD))); s.pared(M, [(0, 6), (L, 6), (L, alt(L)), (DM, YR), (0, alt(0))], [], '#d6bd98')
    M, L = cara((.9, tras(.9)), (LT, tras(LT))); s.pared(M, rect(0, L, -1.5, 7.45), [], '#c9b08f'); [desconche(M, s.rnd.uniform(2, L - 2), s.rnd.uniform(.3, 5), s.rnd.uniform(.3, 1.1), s.rnd.uniform(.2, .7), t=s.rnd.choice(['#bba488', '#d0b999', '#b79a80'])) for _ in range(12)]
    M, L = cara((UA, DS), (.9, tras(.9))); s.pared(M, rect(0, L, -1.5, 7.2), [], '#c9b08f')
    s.cara([P3(*p, 6.95) for p in ((UA, DP), (UA, DS), (.9, tras(.9)), (UD + .1, tras(UD)), (UD + .1, DP))], '#b99c84', PLANA)
    q = [(-3.3, 14.5), (-3.1, 19.1), (.85, 18.9), (.85, 14.5)]
    for a, b in zip(q, q[1:]): M, L = cara(a, b); s.pared(M, rect(0, L, -1.5, 3.3), [], '#d3bb96')
    M, L = cara((UA, 14.5), q[0]); s.pared(M, rect(0, L, -1.5, 3.3), [], '#d3bb96'); s.cara([P3(*p, 3.25) for p in q], '#b99c84', PLANA)
    # chapa ondulada: la onda va en las normales y comparte vértices
    kn = (f.k, [(.15, .15)] * 4); FC = '#a3927a'; up = np.array([0, 1., 0]); e3 = np.array([ex[0], 0, ex[1]]); d3 = np.array([dn[0], 0, dn[1]])
    for u0, u1, de in ((UD - .1, UC + .1, DV - .45), (UC + .1, UB - .1, DR - .5), (UB - .1, UE, DV - .45), (UE, LT - .1, -.1)):
        n = 2 * round((u1 - u0) / .42 / 2 * 2) // 2 * 2
        for lado in (0, 1):
            b_ = n_(up - d3 * pend) if lado == 0 else n_(up + d3 * pend); N = (n_(b_ + e3 * .42), n_(b_ - e3 * .42))
            for i in range(n):
                a, b = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n; na, nb = N[i % 2], N[1 - i % 2]; ea, eb = (de, de) if lado == 0 else (tras(a) + .3, tras(b) + .3); z = lambda d: YR - pend * (DM - d) if lado == 0 else YR - (YR - 7.5) * (d - DM) / (17.0 - DM)
                p = [P3(a, ea, z(ea)), P3(b, eb, z(eb)), P3(b, DM, YR), P3(a, DM, YR)]; uv = [(a, 0), (b, 0), (b, 9), (a, 9)]; nn = [na, nb, nb, na]
                if lado: p, uv, nn = p[::-1], uv[::-1], nn[::-1]
                if np.cross(p[1] - p[0], p[2] - p[0])[1] < 0: p, uv, nn = p[::-1], uv[::-1], nn[::-1]
                s.cara(p, FC, ENLUCIDO, uv, nn, kn)
        # canalón y testa del alero
        y = YR - pend * (DM - de); s.barra(P3(u0, de - .05, y - .08), P3(u1, de - .05, y - .08), .2, '#a39784', lados=6)
        dw = {UD - .1: DV, UC + .1: DR, UB - .1: DV}.get(u0)
        if dw is not None: M, L = cara((u1, dw - .02), (u0, dw - .02)); s.caja(M, 0, L, YC + .95, y + .06, -.1, .16, '#d9bb92', ENLUCIDO, 'tb')
    s.barra(P3(UD - .1, DM, YR + .03), P3(LT - .2, DM, YR + .03), .22, '#a99c86', lados=6)
    f.menudo(1.15)
