"""La Manga, plaza Bohemia y Galúa: antiguo Banco Popular (la cápsula blanca), casas blancas y edificio azul de la plaza,
letrero con gradas, torre crema, bloques terracota y hotel Galúa. Fotos, medidas y estimaciones: docs/pueblos/lamanga.md."""
from lugares import *
from lugares_cartagena import cota

XZ = lambda p: np.array([p[0], p[2]])
up = lambda q, h: np.array([q[0], h, q[1]], float)

def orden(P):
    """Contorno en el sentido de fachada(): cada lado se ve desde fuera de izquierda a derecha."""
    a = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(P, list(P[1:]) + [P[0]])); P = [np.array(p, float) for p in P]; return P if a < 0 else P[::-1]
def losa(s, P, y, tinte, capa=ENLUCIDO): s.pared(SUELO(y), [(p[0], -p[1]) for p in orden(P)], [], tinte, capa)
def techo(s, P, y, tinte, capa=ENLUCIDO):
    """Cara inferior de un vuelo."""
    s.pared(Marco((0, y, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)), [(p[0], p[1]) for p in orden(P)][::-1], [], tinte, capa)
def paño(s, M, cont, H, tinte, prof=.2, carp='#e8e8e4', jamba=None, trav=(), hojas=2, capa=ENLUCIDO, luz=.0, g=.05):
    """Pared con sus huecos ya cerrados con carpintería y cristal."""
    s.pared(M, cont, H, tinte, capa)
    for q in H:
        s.jambas(M, q, prof, jamba or tinte, capa); w = q[1][0] - q[0][0]
        s.ventana(M, q, prof - .03, carp, 1 if w < .9 else hojas if w < 2.6 else max(2, round(w / 1.2)), trav, g, cristal(s), luz)
def petos(s, P, y, h, g, tinte, remate=None):
    """Peto de cubierta: cara exterior aparte; aquí el interior y la albardilla."""
    P = orden(P); c = [(p[0], -p[1]) for p in P]; s.barrido(SUELO(y), c, [(0, h), (-g, h), (-g, 0)], tinte, ENLUCIDO, True)
    if remate: s.barrido(SUELO(y + h), c, [(0, -.06), (.05, -.06), (.05, .05), (-g - .04, .05), (-g - .04, -.06)], remate, ENLUCIDO, True)

# ---------------------------------------------------------------- antiguo Banco Popular (1970): cápsula de mortero blanco
PB = [(-1.5, .95), (0, .95), (.35, .7), (.85, .36), (1.5, .1), (2.2, 0), (2.9, .07), (3.5, .28), (3.72, .4), (4.1, .68), (4.45, 1.05), (4.75, 1.55), (4.9, 1.9), (5.05, 2.4), (5.15, 3.0), (5.2, 3.8)]
def rayos(s, M, q, foco, w, tinte='#3b3f3d', g=.022):
    """Reja de rayos desde un punto: la de los óculos del banco."""
    f, s.fino = s.fino, True
    for p in q:
        if math.hypot(p[0] - foco[0], p[1] - foco[1]) > .12: s.barra(M(*foco, w), M(*p, w), g, tinte, lados=3)
    s.fino = f
def piel(s, a, b, huecos, bandas, lineas={}):
    """Cara curva de la cápsula entre las esquinas a y b: el contorno se retranquea con la altura (ingletes), con huecos de verdad."""
    L = largo(a, b); F = fachada(a, b); cum = [0]
    for p, q in zip(PB, PB[1:]): cum.append(cum[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    ys, ins = [p[0] for p in PB], [p[1] for p in PB]
    v_de = lambda y: float(np.interp(y, ys, cum))
    def S(u, v): d = float(np.interp(v, cum, ins)); return F(d + (L - 2 * d) * u / L, float(np.interp(v, cum, ys)), -d)
    def Nn(u, v):
        e = .12; a_, b_ = max(0, v - e), min(cum[-1], v + e); t = S(u, b_) - S(u, a_); return n_(np.cross(F.ex, t))
    Q = [[(u, v_de(y)) for u, y in q] for q in huecos]; nu = round(L / .8); us = np.linspace(0, L, nu + 1)
    cont = [(u, 0) for u in us] + [(L, v) for v in cum[1:]] + [(u, cum[-1]) for u in us[::-1][1:]] + [(0, v) for v in cum[::-1][1:-1]]
    din = lambda p, q: sum(((a[1] > p[1]) != (b[1] > p[1])) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(q, q[1:] + q[:1])) % 2
    cerca = lambda p: any(din(p, q) or min(math.hypot(p[0] - a[0], p[1] - a[1]) for a in q) < .16 for q in Q)
    V = [Vector(p) for p in cont]; E = [(i, (i + 1) % len(cont)) for i in range(len(cont))]
    for q in Q: k = len(V); V += [Vector(p) for p in q]; E += [(k + i, k + (i + 1) % len(q)) for i in range(len(q))]
    for y in lineas: k = len(V); V += [Vector((lineas[y][0], v_de(y))), Vector((lineas[y][1], v_de(y)))]; E.append((k, k + 1))
    V += [Vector((u, v)) for u in us[1:-1] for v in cum[1:-1] if not cerca((u, v))]
    vs, _, fs, *_ = geometry.delaunay_2d_cdt(V, E, [], 0, 1e-5)
    for f in fs:
        p = [tuple(vs[i]) for i in f]; m = (sum(q[0] for q in p) / 3, sum(q[1] for q in p) / 3)
        if any(din(m, q) for q in Q): continue
        if (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]) < 0: p.reverse()
        s.cara([S(*q) for q in p], bandas(m[0], float(np.interp(m[1], cum, ys)), L), ENLUCIDO, p, [Nn(*q) for q in p])
    return F, lambda u, y: S(u, v_de(y)), L

@obra('lamanga_banco', 172958)
def banco(s):
    BL, GR, CU, HI = '#ddd3c8', '#a39c90', '#b2a999', '#3b3f3d'; s.extra |= dict(mugre=[.55, .5, .42], foco=1.0)
    NO, SO, SE, NE = huella(172958) - s.ancla
    def bandas(tira): return lambda u, y, L: GR if tira and 3.72 < y < 4.6 and 1.7 < u < L - 1.5 else CU if y > 4.75 else BL
    luna = lambda u, a, y0, y1, n=12: [(u, y0), (u, y1)] + [(u - a * math.sin(t), (y0 + y1) / 2 + (y1 - y0) / 2 * math.cos(t)) for t in np.linspace(0, math.pi, n + 1)[1:-1]]
    def hoja(u0, u1, y0, y1, n=9):   # media hoja: cuerda inclinada a la izquierda y panza a la derecha
        a, b = np.array((u0, y0)), np.array((u1 - .5, y1)); c = (a + b) / 2; d = b - a; k = np.array((d[1], -d[0])) / np.linalg.norm(d) * 1.15
        return [tuple(c - d / 2 * math.cos(t) + k * math.sin(t)) for t in np.linspace(0, math.pi, n + 1)]
    o1, o2 = ovalo(10.1, 1.72, 2.32, 1.5, 28), ovalo(15.1, 1.72, 2.3, 1.5, 28); l1, l2 = luna(3.45, 1.15, .32, 2.95), luna(5.05, 1.15, .32, 2.95)
    F, S, L = piel(s, SE, NE, [o1, o2, l1, l2], bandas(True), {3.74: (1.7, 18.2), 4.6: (1.7, 18.2), 4.75: (0, 19.7)}); W = -1.55
    for q, c in ((o1, 10.1), (o2, 15.1)):      # embudo hasta el paño del fondo
        d = [(c + (u - c) * .8, 1.5 + (y - 1.72) * .84) for u, y in q]; d = [(u, max(.06, y)) for u, y in d]
        for (a, b), (a2, b2) in zip(zip(q, q[1:] + q[:1]), zip(d, d[1:] + d[:1])): s.cara([S(*a), S(*b), F(*b2, W), F(*a2, W)], '#cbc3b8', ENLUCIDO)
        if c < 12: cs = [ovalo(c + x, 1.5, .78, .86, 20) for x in (-.95, .95)]
        else: cs = [[(c - .95, .1), (c - .02, .1), (c - .02, 2.28), (c - .3, 2.2), (c - .6, 1.95), (c - .82, 1.55), (c - .95, .9)]]
        s.pared(F.mover(0, 0, W), d, cs, '#cfc8bd')
        for k, h in enumerate(cs):
            M = F.mover(0, 0, W); s.jambas(M, h, .18, '#bdb6aa'); s.fondo(M, h, -.17, '#20272a', VIDRIO, luz=.25); s.barrido(M, h, [(0, -.02), (0, .03), (-.05, .03), (-.05, -.02)][::-1], HI, LISO, True)
            rayos(s, M, h, (c - .2, .35) if c > 12 else (h[0][0] - (1.5 if k else .1), .7), 0)
        if c > 12: s.caja(F, c + .03, c + .95, .08, 2.25, W, W + .06, '#c6c8c4', LISO, 't'); s.caja(F, c + .78, c + .84, 1.0, 1.2, W, W + .11, HI, LISO, 't')
    for q in (l1, l2):
        g = [F(u, y, -1.25) for u, y in q]; n = len(q)
        for i in range(n): j = (i + 1) % n; s.cara([S(*q[i]), S(*q[j]), g[j], g[i]], '#c9c1b5', ENLUCIDO)
        s.cara(g, '#20272a', VIDRIO, q, luz=.25); rayos(s, F.mover(0, 0, -1.1), q[1:-1:1], (q[0][0] - .1, .5), 0)
    N_, Sn, Ln = piel(s, NE, NO, hs := [hoja(2.4, 5.5, .35, 2.75), hoja(7.8, 10.3, .35, 2.7), hoja(13.0, 15.3, .35, 2.6)], bandas(False))
    for q in hs:
        g = [N_(u, y, -1.25) for u, y in q]; n = len(q)
        for i in range(n): j = (i + 1) % n; s.cara([Sn(*q[i]), Sn(*q[j]), g[j], g[i]][::-1] if (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0 else [Sn(*q[i]), Sn(*q[j]), g[j], g[i]], '#c9c1b5', ENLUCIDO)
        a = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]); s.cara(g if a > 0 else g[::-1], '#20272a', VIDRIO, q if a > 0 else q[::-1], luz=.25); rayos(s, N_.mover(0, 0, -1.1), q[1:-1], q[0], 0)
    piel(s, NO, SO, [], bandas(False))
    # cara sur: cuatro óvalos tumbados que menguan desde la arista hacia el oeste, los dos últimos casi rendijas (foto de la esquina sureste)
    la = largo(SO, SE); gota = lambda c, a, h, k, y=1.62, n=22: [(c + a * math.cos(t) - k * h * math.sin(t), y + h * math.sin(t)) for t in [2 * math.pi * i / n for i in range(n)]]
    os_ = [gota(la - 3.4, .78, 1.12, .32), gota(la - 6.2, .6, 1.06, .36), gota(la - 8.6, .36, 1.02, .42), gota(la - 10.5, .24, .98, .46)]; O_, So, Lo = piel(s, SO, SE, os_, bandas(False))
    for q in os_:
        g = [O_(u, y, -1.2) for u, y in q]; n = len(q); ar = sum(q[i][0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * q[i][1] for i in range(n))
        for i in range(n): j = (i + 1) % n; w_ = [So(*q[i]), So(*q[j]), g[j], g[i]]; s.cara(w_ if ar < 0 else w_[::-1], '#c9c1b5', ENLUCIDO)
        s.cara(g if ar > 0 else g[::-1], '#20272a', VIDRIO, q if ar > 0 else q[::-1], luz=.25); rayos(s, O_.mover(0, 0, -1.05), q[:n // 2 + 1], (q[0][0] - .3, .55), 0)
    cen = (NO + SE) / 2; d = PB[-1][1]; T = [p + n_(a - p) * d + n_(b - p) * d for p, a, b in ((NO, SO, NE), (SO, SE, NO), (SE, NE, SO), (NE, NO, SE))]; losa(s, T, 5.2, CU)
    e1, e2 = n_(NE - NO), n_(SO - NO); R = lambda u, v: NO + e1 * u + e2 * v; K = [R(1.2, 9.2), R(12.0, 9.2), R(12.0, 13.6), R(1.2, 13.6)]     # lucernario largo de la cubierta
    for a, b in zip(orden(K), orden(K)[1:] + orden(K)[:1]): s.pared(fachada(a, b), rect(0, largo(a, b), 4.2, 5.75), [], '#c8bfb0')
    petos(s, K, 5.45, .3, .22, '#b9b0a1'); losa(s, K, 5.45, '#8d887d')
    for u in (3.0, 10.4): s.torno(up(R(u, 11.4), 5.45), [(.42, 0), (.42, .28), (.3, .36), (0, .36)], '#7c786e', LISO, 10)
    # acera pintada de verde, plataforma y bolas negras del bordillo
    s.caja(F, -.5, L + 1.0, -.6, .05, -1.0, 1.15, '#5d7266', ENLUCIDO, 'at'); s.caja(N_, -1.15, Ln, -.6, .045, -1.0, 2.0, '#5d7266', ENLUCIDO, 'at'); s.caja(F, 7.4, 18.4, -.6, .11, -1.6, 2.2, '#c3bfb5', ENLUCIDO, 'at')
    for u in (8.4, 11.4, 14.4, 17.6): s.torno(F(u, .11, 1.8), [(.1, 0), (.24, .1), (.31, .3), (.24, .52), (.12, .6), (0, .62)], '#2b2c2c', LISO, 12)
    s.extra['apoyo'] = [list(map(float, XZ(F(u, 0, 1.5)))) for u in (2, L / 2, L - 2)]

# ---------------------------------------------------------------- plaza Bohemia: casas blancas de tres plantas con tejado
@obra('lamanga_plaza', 173282)
def plaza(s):
    BL, ZO, TE, CA, SO_ = '#eeeae2', '#cfc6b8', '#c79a76', '#5b5650', '#d8d3c8'; s.extra |= dict(mugre=[.78, .74, .68], foco=1.1, quita=[173132, 173289, 173278, 173279, 173280, 173281, 173276, 173277, 173283, 173284, 173285, 173286, 173287, 173288])
    W = lambda x, z: np.array((x, z), float) - s.ancla; A, B, C, D, E, G = W(11581.4, 4601.6), W(11629.2, 4597.3), W(11630.9, 4617.9), W(11648.2, 4616.2), W(11645.3, 4577.2), W(11579.6, 4583.3); HA = 9.0; toldos = ['#4a6a88', '#ddd8ca', '#93504a', '#ddd8ca', '#55788f', '#cfc6b0']
    def frente(a, b, plaza_, k0=0):
        """Bajo comercial con toldo, primera planta con terraza de peto blanco y segunda retranqueada bajo el alero."""
        M = fachada(a, b); L = largo(a, b); n = max(2, round(L / 5.6)); p = L / n; PT = 3.5; v = 1.7 if plaza_ else 1.15
        hs = [rect(i * p + .55, (i + 1) * p - .55, .12, 2.95) for i in range(n)]; paño(s, M, rect(0, L, -1.5, PT), hs, BL, .35, '#4a4d4e' if plaza_ else '#8f9294', trav=(.78,), luz=.55)
        h1 = []; [h1.extend([rect((i + .5) * p - 1.9, (i + .5) * p - .2, PT + .12, PT + 2.35), rect((i + .5) * p + .75, (i + .5) * p + 1.75, PT + 1.0, PT + 2.3)]) for i in range(n)]
        paño(s, M, rect(0, L, PT, 6.35), h1, BL, .18, '#e9e9e6', luz=.3)
        h2 = [rect((i + .5) * p + x, (i + .5) * p + x + w, y0, 8.35) for i in range(n) for x, w, y0 in ((-1.7, 1.5, 6.5), (.7, 1.0, 7.2))]; M2 = M.mover(0, 0, -.9); paño(s, M2, rect(0, L, 6.3, HA + .25), h2, BL, .18, '#e9e9e6', luz=.25); s.cara([M(0, 6.35, 0), M(L, 6.35, 0), M(L, 6.35, -.9), M(0, 6.35, -.9)], SO_, ENLUCIDO)
        for i in range(n):       # terrazas: losa, peto macizo y peto calado alternos
            u0, u1 = i * p + .25, (i + 1) * p - .25; s.caja(M, u0, u1, PT - .2, PT + .02, 0, v, BL, ENLUCIDO, 't')
            if (i + k0) % 3 != 1: s.caja(M, u0, u1, PT + .02, PT + .95, v - .12, v, BL, ENLUCIDO, 'a')
            else: s.caja(M, u0, u1, PT + .02, PT + .35, v - .12, v, BL, ENLUCIDO, 'a'); s.reja(M, u0, u1, PT + .4, PT + .95, v - .06, '#e4e4e0', .14, .018)
            for u in (u0, u1 - .12): s.caja(M, u, u + .12, PT + .02, PT + .95, 0, v - .12, BL, ENLUCIDO, 'at')
            s.caja(M, u0 + .5, u1 - .5, 6.3, 6.35 + .6, -.14, -.02, BL, ENLUCIDO, 'a')    # peto de la segunda planta
            if plaza_: t = toldos[(i + k0) % 6]; w0, w1 = v - .05, v + 1.5; s.cara([M(u0 + .1, 2.55, w1), M(u1 - .1, 2.55, w1), M(u1 - .1, 3.2, w0), M(u0 + .1, 3.2, w0)], t, LISO); s.cara([M(u0 + .1, 3.19, w0), M(u1 - .1, 3.19, w0), M(u1 - .1, 2.54, w1), M(u0 + .1, 2.54, w1)], t, LISO); s.caja(M, u0 + .1, u1 - .1, 2.3, 2.55, w1 - .02, w1, t, LISO, ''); [s.barra(M(u, 2.56, w1), M(u, 3.2, w0), .03, '#d8d8d4') for u in (u0 + .1, u1 - .1)]; s.caja(M, u0 + .2, u1 - .2, 2.98, 3.28, 0, .1, ['#3c4f63', '#e8e5dc', '#7a5a42'][(i + k0) % 3], LISO, 't')
            else: s.caja(M, u0 + .4, u0 + 1.1, 7.1, 7.6, -.9, -.62, '#dcdcd8', LISO, 't')
        for i in range(n + 1): u = min(max(i * p, .14), L - .14); s.caja(M, u - .14, u + .14, 0, PT - .2, v - .3, v - .02, BL, ENLUCIDO, 'ab') if plaza_ else None
        return M, L
    frente(A, B, True); frente(B, C, True, 3); frente(G, A, True, 1); frente(E, G, False); frente(D, E, False); frente(C, D, False, 1)
    # tejados: barra de la plaza a cuatro aguas y ala este con piñón; teja mixta clara
    def faldon(q, t=TE):
        q = [np.array(p, float) for p in q]; q = q if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else q[::-1]; s.tejado(q, t)
    v = .35; ex, ez = n_(B - A), n_(A - G); a, g = A - ex * v + ez * (v - .9), G - ex * v - ez * (v - .9); h = HA + .22; e_ = E + n_(E - G) * v - ez * (v - .9); b_ = a + ex * largo(A, B) + ex * 17.2; r0, r1 = (a + g) / 2 + ex * 9.4, (b_ + e_) / 2 - ex * 2.5; hr = h + 2.35
    faldon([up(a, h), up(b_, h), up(r1, hr), up(r0, hr)]); faldon([up(e_, h), up(g, h), up(r0, hr), up(r1, hr)], '#bd8f6c'); faldon([up(g, h), up(a, h), up(r0, hr)], '#cfa47e'); faldon([up(b_, h), up(e_, h), up(r1, hr)], '#c4946f')
    c0, d0 = C + ex * (.9 - v) + ez * v, D + ex * (v - .9) + ez * v; c1, d1 = B + ex * (.9 - v) - ez * 6, d0 - ez * 24; m0, m1 = (c0 + d0) / 2, (c1 + d1) / 2
    faldon([up(c1, h), up(c0, h), up(m0, hr - .35), up(m1, hr - .35)], '#c39672'); faldon([up(d0, h), up(d1, h), up(m1, hr - .35), up(m0, hr - .35)], '#cba07b'); s.cara([up(c0 - ez * .4, h - .2), up(d0 - ez * .4, h - .2), up(m0 - ez * .4, hr - .42)], BL, ENLUCIDO)
    for p, q, dn in ((a, b_, -ez), (e_, g, ez), (g, a, ex), (c1, c0, ex), (d0, d1, -ex)): s.alero(up(p, h + .02), up(q, h + .02), up(dn, 0), TE, caida=.25, paso=.3, r=.1); M = fachada(p, q, h); L = largo(p, q); s.caja(M, 0, L, -.16, -.02, -.6, 0, BL, ENLUCIDO, 'b')
    for i, (p, k) in enumerate(((r0 + ex * 3, .0), (r0 + ex * 14, 3.0), (r0 + ex * 25, -3.0), (r0 + ex * 33, 1.5), ((m0 + m1) / 2, 2.0))): q = p + ez * k; M = Marco(up(q, 0), (*ex[:1], 0, ex[1]), (0, 1, 0), (ez[0], 0, ez[1])); s.caja(M, -.45, .45, h + .6, hr + .9, -.35, .35, BL, ENLUCIDO, 'a'); s.caja(M, -.55, .55, hr + .9, hr + 1.0, -.45, .45, '#b98a68', LISO, '')
    s.extra['apoyo'] = [list(map(float, p)) for p in (A, B, C, E)]

# ---------------------------------------------------------------- edificio azul y gris con el paso de la calle por debajo
@obra('lamanga_azul', 173273)
def azul(s):
    AZ, GR, GC, BL = '#566ea6', '#a4a8ac', '#bfc2c3', '#e6e6e2'; s.extra |= dict(mugre=[.7, .68, .64], foco=1.1, quita=[173271, 173272, 173275])
    W = lambda x, z: np.array((x, z), float) - s.ancla; NO, SO, SE, NE = W(11630.5, 4618.0), W(11634.5, 4661.0), W(11643.4, 4660.2), W(11641.3, 4617.1); M = fachada(NO, SO); L = largo(NO, SO); PA0, PA1, HP, Y1, Y2 = 8.0, 17.6, 4.55, 4.75, 7.3; YA = 8.5
    ho = rect(PA0, PA1, 0, HP); tr = [x for x in np.arange(18.1, L - 4, 4.15)]; hb = [rect(x, x + 3.6, .1, 3.0) for x in tr] + [rect(.6, 3.7, .1, 3.0), rect(4.3, 7.4, .1, 3.0)]
    cb = [(0, -1.5), (PA0, -1.5), (PA0, HP), (PA1, HP), (PA1, -1.5), (L, -1.5), (L, Y1), (0, Y1)]; paño(s, M, cb, hb, GC, .5, '#5a5f63', trav=(.8,), luz=.6)
    hv = [rect(x, x + w, y, y + h_) for x, w, y, h_ in [(1.2, 1.3, 5.3, 1.35), (4.6, 1.3, 5.3, 1.35), (9.2, 2.2, 5.15, 1.5), (13.6, 2.2, 5.15, 1.5)] + [(x + .5 + d, 1.25, 5.3, 1.35) for x in tr for d in (0, 1.6)] if x + w < L - .5]
    paño(s, M, rect(0, L, Y1, Y2), hv, AZ, .2, BL, luz=.3)
    ct = [(0, Y2), (L, Y2), (L, YA), (16.0, YA), (16.0, 9.3), (14.9, 9.3), (14.9, 11.1), (5.6, 9.2), (5.6, YA), (0, YA)]; oj = ovalo(12.2, 9.1, .55, .55, 18); s.pared(M, ct, [oj], GR); s.jambas(M, oj, .2, GC); s.ventana(M, oj, .17, BL, 1, (), .05, '#7f97a6'); s.barrido(M, oj, [(.09, 0), (.09, .05), (0, .05)], BL, LISO, True)
    s.caja(M, 5.6, 16.0, Y2, 9.0, -.3, -.28, GR, ENLUCIDO, 'f'); s.cara([M(14.9, 11.1, -.3), M(14.9, 11.1, 0), M(5.6, 9.2, 0), M(5.6, 9.2, -.3)][::-1], GC, ENLUCIDO); s.cara([M(14.9, 9.3, 0), M(14.9, 9.3, -.3), M(14.9, 11.1, -.3), M(14.9, 11.1, 0)], GC, ENLUCIDO); s.cara([M(5.6, 9.0, -.3), M(14.9, 9.0, -.3), M(14.9, 11.1, -.3), M(5.6, 9.2, -.3)][::-1], GR, ENLUCIDO)
    for y, e, t in ((Y1, .1, GC), (Y2, .12, GC), (YA, .1, GC)): s.caja(M, 0 if y < YA else 16, L, y - .09, y + .09, 0, e, t, ENLUCIDO, 't')
    for q in hv: u0, v0 = q[0]; u1, v1 = q[2]; s.caja(M, u0 - .05, u1 + .05, v1 - .02, v1 + .22, 0, .12, BL, LISO, 't'); (s.rnd.random() < .5) and s.caja(M, u0, u1, v0 + (v1 - v0) * s.rnd.uniform(.1, .6), v1, -.13, -.1, '#dadad4', LISO, 't')
    for i, q in enumerate(hb): u0, u1 = q[0][0], q[1][0]; s.caja(M, u0 - .15, u1 + .15, 3.15, 3.85, 0, .14, ['#e6e2d6', '#2f4674', '#7b2f2c', '#3a3d40', '#dfe3e2', '#2d5c52'][i % 6], LISO, 't'); i % 2 and [s.cara(P if k else P[::-1], t, LISO) for k in (0, 1) for j, t in enumerate(('#f0ede4', '#4c5f8a', '#f0ede4', '#4c5f8a', '#f0ede4')) for P in [[M(u0 + (u1 - u0) * j / 5, 2.5, 1.7), M(u0 + (u1 - u0) * (j + 1) / 5, 2.5, 1.7), M(u0 + (u1 - u0) * (j + 1) / 5, 3.1, .1), M(u0 + (u1 - u0) * j / 5, 3.1, .1)]]]
    for u in np.arange(18, L, 8.3): s.caja(M, u - .22, u + .22, -1.5, Y1, 0, .18, GC, ENLUCIDO, 't')
    # paso: costados y techo; el testero este lleva el mismo hueco
    ME = fachada(SE, NE); LE = largo(SE, NE); ue = lambda u: LE - u * LE / L; P2 = lambda u: XZ(ME(ue(u), 0, 0)); P1 = lambda u: XZ(M(u, 0, 0))
    for u, inv in ((PA0, 0), (PA1, 1)): a, b = (P1(u), P2(u)) if not inv else (P2(u), P1(u)); s.pared(fachada(a, b), rect(0, largo(a, b), -1.5, HP), [], GC)
    techo(s, [P1(PA0), P1(PA1), P2(PA1), P2(PA0)], HP, '#d7d6d0'); [s.caja(Marco(up(P1(u) + (P2(u) - P1(u)) * .5, HP), (1, 0, 0), (0, 1, 0), (0, 0, 1)), -.5, .5, -.08, 0, -.1, .1, '#fff3d8', LISO, 'b') for u in (10.5, 15)]
    eh = [rect(x, x + 1.3, y, y + 1.3) for x in np.arange(1.6, LE - 2, 3.4) for y in (1.2, 5.3) if y > 3 or not (ue(PA1) - 1.8 < x < ue(PA0) + .5)]; paño(s, ME, [(0, -1.5), (ue(PA1), -1.5), (ue(PA1), HP), (ue(PA0), HP), (ue(PA0), -1.5), (LE, -1.5), (LE, YA), (0, YA)], eh, '#b4b9be', .2, BL, luz=.3)
    for a, b in ((SO, SE), (NE, NO)): N = fachada(a, b); l = largo(a, b); paño(s, N, rect(0, l, -1.5, Y2), [rect(x, x + 1.3, y, y + 1.3) for x in (1.6, l - 2.9) for y in (1.3, 5.3)], AZ, .2, BL, luz=.3); s.pared(N, rect(0, l, Y2, YA), [], GR)
    Q = [NO, SO, SE, NE]; losa(s, Q, YA - .75, '#a99c8c'); petos(s, Q, YA - .75, .75, .2, GC)
    f = s.fino
    for i, u in enumerate((2.5, 7, 17.5, 20, 23.5, 27, 29.5, 33, 36.5, 40)): d = 3.2 + 2.2 * (i % 2); s.caja(M, u, u + .55, YA - .75, 10.0 + .25 * (i % 3), -d - .5, -d, GC, ENLUCIDO, 'a'); s.caja(M, u - .06, u + .61, 10.0 + .25 * (i % 3), 10.1 + .25 * (i % 3), -d - .56, -d + .06, '#8d9194', LISO, '')
    for u in (22, 31.5, 38.5): s.caja(M, u, u + 3.0, YA - .75, 9.7, -7.2, -4.4, GC, ENLUCIDO, 'a')
    s.extra['apoyo'] = [list(map(float, XZ(M(u, 0, 2)))) for u in (3, 13, 30, L - 1)]

# ---------------------------------------------------------------- letrero de la plaza con gradas de hormigón
def letras(s, M, t, alto, fondo_, tinte, sep=1.0, peso=.02):
    """Letras corpóreas apoyadas en v=0 del marco, centradas en u=0."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = alto / .7; c.resolution_u = 3; c.align_x = 'CENTER'; c.space_character = sep; c.extrude = fondo_ / 2; c.offset = peso; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); s.rug = .3
    for p in me.polygons: v = [me.vertices[i].co for i in p.vertices]; s.cara([M(q.x, q.y, q.z) for q in v], tinte, LISO)
    s.rug = None; bpy.data.objects.remove(o)

@obra('lamanga_letrero', 173077)
def letrero(s):
    HO, HC, RJ = '#b9b6af', '#cfccc5', '#a5302b'; s.extra |= dict(mugre=[.8, .78, .74], foco=.9); W = lambda x, z: np.array((x, z), float) - s.ancla; s.ancla = np.array((11588.0, 4641.6)); s.extra['quita'] = [173077]; s.extra.pop('edificio', None)
    a, b = W(11601.5, 4640.3), W(11574.5, 4643.0); M = fachada(a, b); L = largo(a, b); u0, u1 = 5.6, L - 5.6     # se lee desde el paseo, al norte
    s.caja(M, 0, L, -.5, 1.12, -.35, 0, HO, ENLUCIDO, 'a'); [s.caja(M, u - .008, u + .008, 0, 1.12, 0, .006, '#8e8b85', LISO, 't') for u in np.arange(u0 + 1.4, u1, 2.4)]
    for p, q in ((0, u0), (u1, L)):        # dos gradas corridas a cada lado
        for h, w in ((.45, 1.5), (.88, .75)): s.caja(M, p, q, -.5, h, 0, w, HC, ENLUCIDO, 'at')
        s.fino = True; [s.caja(M, u - .006, u + .006, 0, h, w, w + .004, '#8e8b85', LISO, 't') for h, w in ((.45, 1.5), (.88, .75)) for u in np.arange(p + 1.4, q, 1.4)]; s.fino = False
    letras(s, Marco(M(L / 2, 1.13, -.17), M.ex, M.ey, M.ez), 'PLAZA BOHEMIA', 1.3, .32, RJ, 1.06, .035)
    s.extra['apoyo'] = [list(map(float, XZ(M(L / 2, 0, 1))))]

# ---------------------------------------------------------------- bloque terracota tras el banco: balcones de tambor
def prisma(s, P, y0, y1, f, tinte, capa=ENLUCIDO):
    """Levanta un contorno: f(M, L, i) devuelve los huecos de cada lado y añade lo que sobresale."""
    P = orden(P)
    for i, (a, b) in enumerate(zip(P, P[1:] + P[:1])):
        M = fachada(a, b); L = largo(a, b)
        if L > .05: s.pared(M, rect(0, L, y0, y1), f(M, L, i) or [], tinte, capa)
def simple(s, M, q, prof, marco='#eceae4', vidrio=None, jamba='#b9a28c', persiana=None, hojas=1):
    """Ventana barata para torres: jambas, cristal, un cerco y, a veces, la persiana medio echada."""
    (u0, v0), _, (u1, v1), _ = q; s.jambas(M, q, prof, jamba); s.fondo(M, q, -prof, vidrio or cristal(s), VIDRIO, luz=.45 if s.rnd.random() < .4 else 0)
    f, s.fino = s.fino, True; s.barrido(M, q, [(0, -prof), (0, -prof + .05), (-.05, -prof + .05), (-.05, -prof)][::-1], marco, LISO, True); [s.caja(M, u - .03, u + .03, v0, v1, -prof, -prof + .05, marco, LISO, 'tab') for u in np.linspace(u0, u1, hojas + 1)[1:-1]]; s.fino = f
    if persiana and s.rnd.random() < .6: s.caja(M, u0, u1, v1 - (v1 - v0) * s.rnd.choice((.35, .6, 1.0)), v1, -prof, -prof + .07, persiana, LISO, 'tid')

@obra('lamanga_terracota', 172953)
def terracota(s):
    TR, CL, CT, TE = '#c9a48c', '#d6b9a4', '#bd8a70', '#a87263'; s.extra |= dict(mugre=[.74, .62, .5], foco=1.0, quita=[172952, 172954, 172955, 172956, 172957]); W = lambda l: [np.array(p, float) - s.ancla for p in l]; HP = 2.95
    def balcon(M, u, y):   # hueco hondo, peto escalonado claro con trozo de baranda y medio tambor a la derecha
        q = rect(u - 2.0, u + 2.0, y + .1, y + 2.45); s.jambas(M, q, 1.3, CL); g = rect(u - 2.0, u + 2.0, y + .1, y + 2.45); s.fondo(M, g, -1.3, '#c08a68', ENLUCIDO)
        s.fondo(M, rect(u - 1.5, u + .3, y + .15, y + 2.2), -1.27, cristal(s), VIDRIO, luz=.4); s.caja(M, u - .63, u - .57, y + .15, y + 2.2, -1.27, -1.22, '#eceae4', LISO, 'tab'); s.fondo(M, rect(u + .9, u + 1.6, y + .9, y + 2.1), -1.27, '#dfe0dc', LISO)
        s.caja(M, u - 2.1, u + 1.2, y - .14, y + .1, 0, .95, TR, ENLUCIDO, 't'); s.caja(M, u - 2.1, u - 1.0, y + .1, y + .62, .8, .95, CL, ENLUCIDO, 'a'); s.caja(M, u - 1.0, u - .1, y + .1, y + .98, .8, .95, CL, ENLUCIDO, 'a'); s.caja(M, u - .1, u + 1.2, y + .1, y + 1.32, .8, .95, CL, ENLUCIDO, 'a')
        s.caja(M, u - 2.1, u - 1.95, y + .1, y + .62, 0, .8, CL, ENLUCIDO, 'at'); s.caja(M, u + 1.05, u + 1.2, y + .1, y + 1.32, 0, .8, CL, ENLUCIDO, 'at'); f, s.fino = s.fino, True; s.reja(M, u - 2.05, u - 1.0, y + .62, y + 1.08, .87, '#eeeeea', .13, .02); s.fino = f
        A = np.linspace(0, math.pi, 6); pf = [(.0, y - .1), (.8, y - .1), (.8, y + .92), (.0, y + .9)]; G = [[M(u + 1.95 + r * math.cos(t), v, r * math.sin(t) * 1.15) for r, v in pf] for t in A]; s.rejilla(G[::-1] if np.cross(G[1][2] - G[0][2], G[0][3] - G[0][2]) @ M.ez < 0 else G, CT, ENLUCIDO)
        return q
    def cara(n, sal=(), vista=lambda M: True):
        def f(M, L, i):
            H = []
            if L < 2.4 or i in sal: return H
            k = max(1, round(L / 9.0)); p = L / k
            for j in range(k):
                c = (j + .5) * p
                for a in range(1, n):
                    y = .9 + a * HP; grande = vista(M) and (p > 7.4 or (p > 5.4 and (i + j) % 2 == 0))
                    if grande: H.append(balcon(M, c + (.2 if p < 8 else -.4), y))
                    for d in ((-p / 2 + .65, p / 2 - .5) if grande and p > 7.4 else () if grande else (-1.1, 1.3)): q = rect(c + d - .5, c + d + .5, y + .95, y + 2.15); simple(s, M, q, .16, persiana='#dcdcd7', jamba=CL); H.append(q)
                H.append(q := rect(c - 1.6, c + 1.6, .1, 2.6)); simple(s, M, q, .3, '#6b6f71', jamba=CL, hojas=3)
            return H
        return f
    T1 = W([(11404.9, 4718.4), (11406.9, 4738.2), (11422.8, 4736.3), (11421.6, 4724.7), (11415.2, 4725.5), (11414.3, 4717.5)]); T2 = W([(11431.6, 4714.5), (11433.2, 4731.3), (11443.8, 4730.1), (11442.1, 4713.3)]); T3 = W([(11423.0, 4732.1), (11424.4, 4749.1), (11445.2, 4746.9), (11443.8, 4730.1)]); PO = W([(11418.7, 4715.9), (11419.6, 4724.7), (11421.8, 4728.2), (11433.1, 4726.7), (11431.6, 4714.5)])
    norte3 = next(i for i, (a, b) in enumerate(zip(orden(T3), orden(T3)[1:] + orden(T3)[:1])) if (fachada(a, b).ez[2] < -.9)); sur2 = next(i for i, (a, b) in enumerate(zip(orden(T2), orden(T2)[1:] + orden(T2)[:1])) if fachada(a, b).ez[2] > .9)
    for P, n, h, sal, v in ((T1, 8, 24.6, (), lambda M: M.ez[2] < -.5), (T2, 8, 24.6, (sur2,), lambda M: M.ez[0] > -.5), (T3, 9, 27.5, (norte3,), lambda M: M.ez[0] > -.5)):
        prisma(s, P, -1.5, h, cara(n, sal, v), TR)   # las caras que no se ven desde la calle llevan solo ventanas; losa(s, P, h - .8, TE); petos(s, P, h - .8, .8, .25, TR, '#e0c4ae'); c = sum(P) / len(P); M = Marco(up(c, h - .8), (.995, 0, -.1), (0, 1, 0), (.1, 0, .995)); s.caja(M, -3.1, 3.1, 0, 3.0, -1.9, 1.9, '#a9a49a', ENLUCIDO, 'a'); s.caja(M, -3.3, 3.3, 3.0, 3.2, -2.1, 2.1, '#8f8b83', ENLUCIDO, '')
    prisma(s, PO, -1.5, 6.2, lambda M, L, i: [], TR); losa(s, PO, 5.9, TE)
    s.extra['apoyo'] = [list(map(float, p)) for p in (T1[1], T2[3], T3[1], T3[2])]

# ---------------------------------------------------------------- torre crema al sur del aparcamiento (40 m): pantallas y bandas verticales de ventanas
@obra('lamanga_torre', 173078)
def torre(s):
    CR, GR = '#ddd2be', '#9b958b'; s.extra |= dict(mugre=[.72, .66, .58], foco=1.2); P = orden(huella(173078) - s.ancla); H, n, hp = 39.4, 13, 2.9
    def f(M, L, i):
        if L < 1.45: return []
        k = 1 if L < 5.5 else 2; an = min(1.5, L - .7); H_ = []
        for j in range(k):
            c = L * (j + .5) / k; q = rect(c - an / 2, c + an / 2, 3.1, 3.1 + 12 * hp - .5); H_.append(q); s.jambas(M, q, .32, '#c9bdaa'); s.fondo(M, q, -.32, GR, ENLUCIDO)
            for a in range(12): y = 3.1 + a * hp + .55; w = rect(c - an / 2 + .06, c + an / 2 - .06, y, y + 1.45); s.fondo(M, w, -.3, cristal(s), VIDRIO, luz=.45 if s.rnd.random() < .35 else 0); g, s.fino = s.fino, True; s.caja(M, c - .03, c + .03, y, y + 1.45, -.31, -.25, '#eceae4', LISO, 'tab'); s.caja(M, w[0][0], w[1][0], y - .06, y, -.31, -.22, '#eceae4', LISO, 't'); s.fino = g; (s.rnd.random() < .45) and s.caja(M, w[0][0], w[1][0], y + 1.45 * s.rnd.uniform(.3, .8), y + 1.45, -.31, -.24, '#dedcd4', LISO, 'tid')
        q = rect(L / 2 - min(1.0, L / 2 - .3), L / 2 + min(1.0, L / 2 - .3), .1, 2.5); simple(s, M, q, .3, '#6b6f71', jamba='#c9bdaa', hojas=2); H_.append(q); return H_
    prisma(s, P, -1.5, H, f, CR); losa(s, P, H - .7, '#a59a8a'); petos(s, P, H - .7, .7, .2, CR, '#cfc4b0')
    for c, a, b, h in (((11550.5, 4724.8), 4.2, 2.6, 3.6), ((11553.0, 4730.0), 2.0, 1.8, 2.2)): q = np.array(c) - s.ancla; M = Marco(up(q, H - .7), (.94, 0, -.34), (0, 1, 0), (.34, 0, .94)); s.caja(M, -a, a, 0, h, -b, b, CR, ENLUCIDO, 'a')
    s.extra['apoyo'] = [list(map(float, p)) for p in P[::7]]

# ---------------------------------------------------------------- torre parda de 65 m con terrazas corridas: el hito del tramo
@obra('lamanga_torreparda', 173099)
def torreparda(s):
    PA, CL, OS = '#b0937a', '#c9b39c', '#8d7460'; s.extra |= dict(mugre=[.66, .58, .48], foco=1.0, quita=[173100]); P = orden(huella(173099) - s.ancla); hp, n = 2.95, 20; H = 4.0 + n * hp
    def f(M, L, i):
        H_ = []
        if L < 1.7: return H_
        for a in range(n):
            y = 4.0 + a * hp
            if L > 5.5:       # terraza corrida entre pantallas
                q = rect(.55, L - .55, y + .12, y + 2.55); H_.append(q); s.jambas(M, q, 1.25, OS); s.fondo(M, q, -1.25, '#7d6858', ENLUCIDO); m = (L - 1.5) / 2
                for u in (.75, .75 + m): s.fondo(M, rect(u + .1, u + m - .2, y + .15, y + 2.3), -1.22, cristal(s), VIDRIO, luz=.45 if s.rnd.random() < .3 else 0); g, s.fino = s.fino, True; [s.caja(M, x - .03, x + .03, y + .15, y + 2.3, -1.22, -1.17, '#d9d6ce', LISO, 'tab') for x in (u + .1, u + m / 2, u + m - .2)]; s.fino = g
                s.caja(M, .1, L - .1, y - .12, y + .12, 0, .85, CL, ENLUCIDO, 't'); s.caja(M, .1, L - .1, y + .12, y + .8, .73, .85, CL, ENLUCIDO, 'a'); s.barra(M(.1, y + 1.02, .79), M(L - .1, y + 1.02, .79), .05, '#e3dfd6'); [s.caja(M, u, u + .12, y + .12, y + .8, 0, .73, CL, ENLUCIDO, 'at') for u in (.1, L - .22)]
                if s.rnd.random() < .16: t = s.rnd.choice(['#8b9a7a', '#c9b68d', '#9a5f4a']); u = s.rnd.uniform(.8, L - 3.6); s.cara([M(u, y + 1.7, 1.15), M(u + 2.6, y + 1.7, 1.15), M(u + 2.6, y + 2.5, .02), M(u, y + 2.5, .02)], t, LISO)
            elif L > 2.2: q = rect(L / 2 - .5, L / 2 + .5, y + .95, y + 2.1); simple(s, M, q, .16, persiana='#d9d2c4', jamba=OS); H_.append(q)
        if L > 5.5: q = rect(1.0, L - 1.0, .1, 3.2); simple(s, M, q, .5, '#5c6063', jamba=OS, hojas=4); H_.append(q)
        return H_
    prisma(s, P, -1.5, H, f, PA); losa(s, P, H - .6, '#a79684'); petos(s, P, H - .6, .6, .22, PA, CL); c = sum(P) / len(P); M = Marco(up(c, H - .6), (.997, 0, -.075), (0, 1, 0), (.075, 0, .997))
    s.caja(M, -6.5, 6.5, 0, 3.3, -4.6, 4.6, PA, ENLUCIDO, 'a'); s.caja(M, -6.8, 6.8, 3.3, 3.55, -4.9, 4.9, CL, ENLUCIDO, ''); s.caja(M, -2.4, 2.4, 3.55, 5.8, -2.2, 2.2, PA, ENLUCIDO, 'a'); [s.barra(M(u, 5.8, 0), M(u, 10.2, 0), .07, '#8f8f8c') for u in (-1.2, 1.4)]; s.barra(M(-1.2, 9.2, -.6), M(-1.2, 9.2, .6), .04, '#8f8f8c')
    s.extra['apoyo'] = [list(map(float, p)) for p in P[::6]]

# ---------------------------------------------------------------- hotel Galúa (1965-67): barra de terrazas sobre pilares en la punta rocosa
@obra('lamanga_galua', 173266, 2048)
def galua(s):
    CR, CL, SO_, RO, BA = '#dccfae', '#e8dec4', '#b9aa88', '#a8604f', '#dfe6e6'; s.extra |= dict(mugre=[.74, .68, .56], foco=1.5, quita=[173262, 173263, 173264, 173265, 173267, 173268, 173269]); W = lambda l: [np.array(p, float) - s.ancla for p in l]
    SO, SE, NE, NO = W([(11772.4, 4594.9), (11851.8, 4586.8), (11850.9, 4579.0), (11771.4, 4584.9)]); F = fachada(SO, SE); L = largo(SO, SE); nb = 21; p = (L - 2.0) / nb; Y0, hp = 6.1, 2.9; HB = Y0 + 4 * hp + 1.0
    hs = [rect(1.0 + i * p + .09, 1.0 + (i + 1) * p - .09, Y0 + a * hp + .12, Y0 + a * hp + 2.62) for a in range(4) for i in range(nb)]; s.pared(F, rect(0, L, Y0 - .5, HB), hs, CL)
    for q in hs:
        (u0, y), _, (u1, v1), _ = q; s.jambas(F, q, 1.5, CR); s.fondo(F, q, -1.5, '#cdbb97', ENLUCIDO); m = u0 + (u1 - u0) * .62; s.fondo(F, rect(u0 + .05, m, y, y + 2.25), -1.47, cristal(s), VIDRIO, luz=.5 if s.rnd.random() < .45 else 0); s.caja(F, m, m + .1, y, y + 2.3, -1.5, -1.4, '#eceae4', LISO, 'tab'); g, s.fino = s.fino, True; s.caja(F, (u0 + m) / 2 - .03, (u0 + m) / 2 + .03, y, y + 2.25, -1.47, -1.42, '#eceae4', LISO, 'tab'); s.fino = g
        if s.rnd.random() < .4: s.fondo(F, rect(u0 + .05, u0 + s.rnd.uniform(.6, 1.6), y, y + 2.25), -1.46, '#d8d3c6', LISO)
    for a in range(4): y = Y0 + a * hp; s.caja(F, .9, L - .9, y - .1, y + .12, 0, .5, CL, ENLUCIDO, 't'); s.caja(F, .9, L - .9, y + .12, y + .62, .38, .5, CL, ENLUCIDO, 'a'); s.barra(F(.9, y + 1.0, .44), F(L - .9, y + 1.0, .44), .05, '#f0eee6'); g, s.fino = s.fino, True; [s.barra(F(u, y + .62, .44), F(u, y + 1.0, .44), .035, '#f0eee6') for u in np.arange(1.0, L - .9, p)]; s.fino = g
    s.caja(F, 0, L, HB - .55, HB - .1, 0, .55, CL, ENLUCIDO, 't')
    # planta baja: pilares blancos delante de las cristaleras, con paneles azules en la mitad este
    for i in range(nb + 1):
        u = min(max(1.0 + i * p, .3), L - .3); s.barra(F(u, .6, -.35), F(u, Y0 - .45, -.35), .34, '#f0ece0', ENLUCIDO, 8)
        if i < nb: q = rect(u + .05, u + p - .05, .95, Y0 - .6); s.fondo(F, q, -3.2, '#25333a', VIDRIO, luz=.7); [s.caja(F, x - .04, x + .04, .95, Y0 - .6, -3.2, -3.1, '#eceae4', LISO, 'tab') for x in (u, u + p / 2)]; s.caja(F, u, u + p, 3.0, 3.1, -3.2, -3.1, '#eceae4', LISO, 'tid'); (i > 10) and s.caja(F, u + .05, u + p - .05, .95, 1.95, -3.18, -3.08, '#5f8296', LISO, 't')
    s.caja(F, 0, L, -4, .95, -9.9, .2, SO_, ENLUCIDO, 'at'); techo(s, [XZ(F(0, 0, 0)), XZ(F(L, 0, 0)), XZ(F(L, 0, -3.3)), XZ(F(0, 0, -3.3))], Y0 - .5, CR); s.caja(F, 0, .35, .95, Y0 - .5, -9.9, 0, CR, ENLUCIDO, 'at'); s.caja(F, L - .35, L, .95, Y0 - .5, -9.9, 0, CR, ENLUCIDO, 'at')
    for a, b in ((SE, NE), (NE, NO), (NO, SO)):
        M = fachada(a, b); l = largo(a, b); vs = []
        if l < 12: vs = [rect(l - 1.6, l - .9, Y0 + k * hp + 1.0, Y0 + k * hp + 1.9) for k in range(4)]
        else: vs = [rect(u, u + 1.3, Y0 + k * hp + 1.5, Y0 + k * hp + 2.0) for k in range(4) for u in np.arange(l - 26, l - 2, 2.6)]
        for q in vs: simple(s, M, q, .15, jamba=CR)
        s.pared(M, rect(0, l, -2.5, HB), vs, CR)
    Q = [SO, SE, NE, NO]; losa(s, Q, HB - .5, '#a39377'); petos(s, Q, HB - .5, .5, .2, CR)
    # cuerpo alto: casi ciego, con ranuras; el extremo este abre balcones sobre pilotis
    def ranuras(y0, y1, paso=2.35):
        def f(M, l, i):
            z = M.ez; H = []
            if l < 2.0: return H
            sur = z[2] > .5; este = z[0] > .45
            for y in np.arange(y0, y1 - 1.4, hp):
                if este and l > 3.5: q = rect(.4, l - .4, y + .15, y + 2.45); H.append(q); s.jambas(M, q, 1.0, CR); s.fondo(M, q, -1.0, cristal(s), VIDRIO, luz=.4); s.caja(M, .1, l - .1, y - .1, y + .12, 0, 1.15, CL, ENLUCIDO, 't'); s.caja(M, .1, l - .1, y + .12, y + .95, 1.03, 1.15, CL, ENLUCIDO, 'a'); [s.caja(M, u, u + .1, y + .12, y + .95, 0, 1.03, CL, ENLUCIDO, 'at') for u in (.1, l - .2)]
                else:
                    k = max(1, int((l - .8) / paso)); d = (l - k * paso) / 2
                    for j in range(k): u = d + (j + .5) * paso; q = rect(u - .68, u + .68, y + 1.55, y + 2.0) if sur else rect(u - .6, u + .6, y + .9, y + 2.1); simple(s, M, q, .15, jamba=CR, hojas=2); H.append(q)
            return H
        return f
    U1 = W([(11797.0, 4577.5), (11797.4, 4582.9), (11825.9, 4580.6), (11825.4, 4576.0)]); U2 = W([(11825.4, 4574.5), (11825.9, 4581.4), (11850.9, 4579.0), (11850.6, 4576.4), (11869.9, 4574.8), (11875.2, 4570.8), (11875.1, 4569.0), (11879.4, 4568.6), (11879.3, 4558.9), (11871.0, 4559.6), (11867.6, 4560.9), (11867.8, 4564.0), (11849.9, 4565.9), (11850.1, 4567.5), (11846.1, 4567.9), (11846.4, 4569.7), (11828.8, 4571.4)])
    for P, h, y0 in ((U1, 21.4, Y0), (U2, 24.9, Y0)): prisma(s, P, -3.0, h, ranuras(y0, h), CR); losa(s, P, h - .6, '#a39377'); petos(s, P, h - .6, .6, .2, CR, CL)
    R = lambda x, z: np.array((x, z), float) - s.ancla; MM = lambda x, z, y: Marco(up(R(x, z), y), (.995, 0, -.1), (0, 1, 0), (.1, 0, .995))
    for x, z, y, a, b, h in ((11812, 4579, 20.8, 7, 2.0, 4.2), (11833, 4575.8, 24.3, 6, 2.6, 2.8), (11853, 4571, 24.3, 3.2, 2.0, 2.2)): s.caja(MM(x, z, y), -a, a, 0, h, -b, b, CR, ENLUCIDO, 'a')
    M = MM(11812, 4581.2, 25.0); letras(s, M, 'HOTEL', 1.9, .2, '#33302f', 1.1); [s.barra(M(u, 0, -.1), M(u, .9, -1.2), .06, '#6b6b68') for u in (-3, 0, 3)]; s.barra(up(R(11822, 4578), 25), up(R(11822, 4578), 31), .08, '#8f8f8c')
    # ala baja: dos plantas con ventana corrida y cubierta de baldosa roja
    WA = W([(11745.5, 4579.8), (11774.5, 4577.2), (11775.1, 4584.5), (11797.4, 4582.2), (11797.0, 4577.5), (11825.4, 4574.6), (11828.8, 4571.4), (11828.4, 4567.2), (11824.4, 4567.6), (11823.9, 4562.8), (11816.9, 4563.5), (11816.5, 4557.1), (11805.4, 4558.2), (11806.0, 4564.7), (11744.5, 4567.5)])
    def baja(M, l, i):
        H = []
        if l < 5: return H
        q = rect(.8, l - .8, 4.4, 6.2); H.append(q); s.jambas(M, q, .25, CL); s.fondo(M, q, -.25, '#2b363b', VIDRIO, luz=.5); [s.caja(M, u - .04, u + .04, 4.4, 6.2, -.25, -.17, '#eceae4', LISO, 'tab') for u in np.arange(.8, l - .7, 1.15)]
        for u in np.arange(1.6, l - 2.5, 3.6): q = rect(u, u + 1.7, 1.0, 2.5); simple(s, M, q, .2, jamba=CL, hojas=2); H.append(q)
        return H
    prisma(s, WA, -3.0, 7.6, baja, CR); losa(s, WA, 7.0, RO); petos(s, WA, 7.0, .6, .2, CR, CL)
    # terraza con muro de piedra y baranda clara sobre la roca
    TZ = orden(W([(11752, 4581.5), (11753, 4597.5), (11779, 4600), (11791, 4607.5), (11806, 4612.0), (11824, 4612.6), (11836.5, 4604.5), (11833, 4592.5), (11842, 4589.5), (11842, 4588)]))
    for a, b in zip(TZ[:9], TZ[1:9]):
        M = fachada(a, b); l = largo(a, b); s.pared(M, rect(0, l, -1.4, .95), [], '#a58a74', MAMPUESTO); g, s.fino = s.fino, False; s.barra(M(0, 1.95, -.1), M(l, 1.95, -.1), .05, BA); s.barra(M(0, 1.45, -.1), M(l, 1.45, -.1), .035, BA); s.fino = True; [s.barra(M(u, .95, -.1), M(u, 1.95, -.1), .045, BA) for u in np.arange(0, l, 1.6)]; s.fino = g
    losa(s, TZ, .95, '#d6b49c', LISO)
    rn = random.Random(5); T9 = TZ[:9]; seg = []      # pie de roca: escarpe irregular entre el muro y el agua, más oscuro cuanto más bajo
    for a, b in zip(T9, T9[1:]): n = max(1, round(largo(a, b) / 1.5)); seg += [(a + (b - a) * k / n, fachada(a, b).ez[[0, 2]]) for k in range(n)]
    seg.append((T9[-1], seg[-1][1])); nn = [n_(sum(seg[min(len(seg) - 1, max(0, i + d))][1] for d in range(-3, 4))) for i in range(len(seg))]; on = [.6 * math.sin(i * .55) + .5 * math.sin(i * .23 + 1) for i in range(len(seg))]
    G = [[up(q + n * (d * (1 + .22 * o) + rn.uniform(-.4, .4) * (d > .2)) + np.array((n[1], -n[0])) * rn.uniform(-.4, .4) * (d > .2), y + (.35 * o + rn.uniform(-.3, .3)) * (d > .2)) for d, y in ((-.05, -.9), (.7, -1.2), (1.5, -1.9), (2.1, -2.7), (3.0, -3.3), (4.0, -4.1), (4.9, -5.0), (6.2, -5.9), (7.6, -7.0), (9.2, -8.8))] for (q, _), n, o in zip(seg, nn, on)]
    tono = lambda y: tuple(int(c * rn.uniform(.94, 1.05)) for c in (np.array(hexa('#85745f')) * (1 - np.clip(-(y + 1.5) / 5, 0, 1)) + np.array(hexa('#4c443b')) * np.clip(-(y + 1.5) / 5, 0, 1)))
    for A_, B_ in zip(G, G[1:]):
        for (a, b), (c, d) in zip(zip(A_, A_[1:]), zip(B_, B_[1:])):
            for q in (([b, d, c], [b, c, a]) if rn.random() < .5 else ([b, d, a], [d, c, a])): s.cara(q, tono(sum(v[1] for v in q) / 3), SILLAR, [(float(v[0] * .5 + v[1] * .3), float(v[2] * .5 + v[1] * .5)) for v in q])
    for x, z in ((11790, 4604), (11795, 4605.5), (11801, 4608.5), (11813, 4609.5), (11818, 4609), (11824, 4608), (11758, 4592), (11765, 4595), (11760, 4586)):
        q = R(x, z); s.barra(up(q, .95), up(q, 3.2), .05, '#d8d6d0'); s.torno(up(q, 2.95), [(1.45, 0), (1.4, .08), (.05, .55), (0, .55)], '#efece2', LISO, 8); s.fino = True; s.torno(up(q, 2.94), [(0, .5), (1.43, .0)], '#d9d5c8', LISO, 8); s.fino = False
    s.extra['apoyo'] = [list(map(float, q)) for q in (W([(11760, 4572)])[0], W([(11785, 4562)])[0], W([(11820, 4560)])[0])]

# ---------------------------------------------------------------- Monte Blanco: mirador, escalinata y casas
TEJ, GRA, CRE = '#c2835a', '#a01c33', '#d8bd9d'
def faldon(s, M, u0, u1, y, vuelo=.55, fondo=2.3, alto=.95):
    """Faldón de teja sobre la fachada, con sus dos limas y la tabica blanca acanalada."""
    a, b, c, d = M(u0 - vuelo, y, vuelo), M(u1 + vuelo, y, vuelo), M(u1 - fondo * .6, y + alto, -fondo), M(u0 + fondo * .6, y + alto, -fondo)
    s.tejado([a, b, c, d], TEJ); e, f = M(u0 - vuelo, y, -fondo - .4), M(u1 + vuelo, y, -fondo - .4); s.tejado([e, a, d], TEJ); s.tejado([b, f, c], TEJ)
    for k, h in enumerate((.1, .1, .1)): s.caja(M, u0 - vuelo + .1 * k, u1 + vuelo - .1 * k, y - .1 * (k + 1), y - .1 * k, -fondo, vuelo - .1 * k, '#e9dfcf', LISO, 'bt')
def granate(s, M, q, tinte=GRA, reja=False):
    (u0, v0), _, (u1, v1), _ = q; s.jambas(M, q, .1, CRE); s.fondo(M, q, -.1, tinte, LISO); s.fino = True; [s.caja(M, u0, u1, v, v + .012, -.1, -.085, '#6d1222' if tinte == GRA else '#1b4f92', LISO, 'tid') for v in np.arange(v0 + .12, v1, .15)]; s.fino = False
    if reja: s.reja(M, u0, u1, v0, v1, .05, '#8d1a2d' if tinte == GRA else '#2a6ab0', .14)
def pergola(s, M, u0, u1, y, w0, w1, n=8):
    BLA = '#efece4'
    for u in np.linspace(u0 + .25, u1 - .25, max(2, round((u1 - u0) / 3.2) + 1)): s.caja(M, u - .2, u + .2, y - 2.35, y, w1 - .5, w1 - .1, CRE, ENLUCIDO, 'ab')
    s.caja(M, u0, u1, y, y + .2, w1 - .4, w1 - .2, BLA); [s.caja(M, u - .05, u + .05, y + .2, y + .38, w0, w1 + .25, BLA, LISO, 't') for u in np.linspace(u0 + .15, u1 - .15, n)]

@obra('lamanga_mirador', 172770)
def mirador(s):
    SU, MU, ES, AZ = '#7d6c60', '#d6bd9f', '#cbb391', '#2767b4'; C = np.array((11336.9, 4398.9)); s.ancla = C; s.extra.pop('edificio', None); s.extra['quita'] = [172770, 172765, 172766]; y0 = cota(*C) + .35; s.extra |= dict(mugre=[.94, .90, .84], foco=1.0, apoyo=[[0, 0]], alza=.35)
    W = lambda x, z: np.array((x, z), float) - C; g = lambda p: cota(p[0] + C[0], p[1] + C[1]) - y0; d = n_(W(11321.6, 4457.0)); e = np.array((-d[1], d[0])); R = 8.0
    # plataforma redonda con pretil curvo
    a0 = math.atan2(d[1], d[0]); h = math.asin(3.0 / R); an = np.linspace(a0 + h, a0 + 2 * math.pi - h, 41); P = [np.array((math.cos(a), math.sin(a))) * R for a in an]; losa(s, P, 0, SU, LADRILLO)
    for (p, q) in zip(P, P[1:]):
        M = fachada(q, p); l = largo(p, q); s.pared(M, rect(0, l, min(g(p), g(q)) - 1.2, .95), [], MU); s.cara([M(l, 0, -.28), M(0, 0, -.28), M(0, .95, -.28), M(l, .95, -.28)], '#e2cfb4', ENLUCIDO); s.cara([M(0, .95, 0), M(l, .95, 0), M(l, .95, -.28), M(0, .95, -.28)], '#e6d6be', ENLUCIDO)
    for a in (a0 + 1.5, a0 + 2.5, a0 + 3.8, a0 + 4.8):   # bancos blancos de una pieza, en U invertida
        c = np.array((math.cos(a), math.sin(a))) * (R - 1.6); M = Marco(up(c, 0), (-math.sin(a), 0, math.cos(a)), (0, 1, 0), (-math.cos(a), 0, -math.sin(a))); M = M if np.cross(M.ex, M.ey) @ M.ez > 0 else Marco(M.o, -M.ex, M.ey, M.ez)
        s.caja(M, -.95, .95, .34, .44, -.27, .27, '#eceae4'); [s.caja(M, u - .06, u + .06, 0, .34, -.27, .27, '#eceae4', LISO, 'ab') for u in (-.89, .89)]
    # torreta octogonal: postes de colores, plataforma y baranda
    oc = [np.array((math.cos(a), math.sin(a))) * 2.9 for a in np.linspace(0, 2 * math.pi, 9)[:-1] + math.pi / 8]
    for k, p in enumerate(oc): s.barra(up(p * .95, 0), up(p * .95, 2.3), .13, ('#a33b32', '#4f7d4c', '#8c8f90', '#3f6ea0')[k % 4], lados=8)
    prisma(s, oc, 2.3, 2.48, lambda *_: [], '#8b8d8c', LISO); losa(s, oc, 2.48, '#9a9b98', LISO); techo(s, oc, 2.3, '#6d6f6e', LISO)
    for p, q in zip(oc, oc[1:] + oc[:1]): [s.barra(up(p * .97, 2.48 + v), up(q * .97, 2.48 + v), .045, '#c9cbca') for v in (.55, 1.05)]; s.barra(up(p * .97, 2.48), up(p * .97, 3.55), .06, '#c9cbca'); s.fino = True; [s.barra(up((p + (q - p) * k) * .97, 2.5), up((p + (q - p) * k) * .97, 3.5), .02, '#c9cbca', lados=3) for k in np.linspace(0, 1, 11)[1:-1]]; s.fino = False
    # escalinata de peldaños claros y rampa de ladrillo pardo entre dos muros
    r0, r1, r2 = math.cos(h) * R, 30.0, 58.0; yb = g(d * r1) + .15; yf = g(d * r2) + .05; anc = lambda r: np.interp(r, [r0, r1, r2], [3.0, 3.0, 3.4]); n = round(-yb / .165); hu = (r1 - r0) / n; D = Marco(up(d * 0, 0), (e[0], 0, e[1]), (0, 1, 0), (d[0], 0, d[1])); D = D if np.cross(D.ex, D.ey) @ D.ez > 0 else Marco(D.o, -D.ex, D.ey, D.ez)
    for k in range(n): s.caja(D, -3.0, 3.0, yb - 1, yb * (k + 1) / n, r0 + k * hu, r0 + (k + 1) * hu, ES if k % 9 else '#a99577', SILLAR, 'aidt')
    nr = 7
    for k in range(nr): a, b = r1 + (r2 - r1) * k / nr, r1 + (r2 - r1) * (k + 1) / nr; ya, y_ = yb + (yf - yb) * k / nr, yb + (yf - yb) * (k + 1) / nr; s.cara([D(-anc(a), ya, a), D(-anc(b), y_, b), D(anc(b), y_, b), D(anc(a), ya, a)], SU, LADRILLO, [(-anc(a), a), (-anc(b), b), (anc(b), b), (anc(a), a)])
    for sg in (-1, 1):     # muros laterales, con la albardilla siguiendo la pendiente
        R_ = [(r0 - .1, 0.0)] + [(r0 + (r1 - r0) * k / 5, yb * k / 5) for k in range(1, 6)] + [(r1 + (r2 - r1) * k / 5, yb + (yf - yb) * k / 5) for k in range(1, 6)]
        for (a, ya), (b, y_) in zip(R_, R_[1:]):
            for w, lado in ((0, 1), (.3, -1)):
                x1, x2 = sg * (anc(a) + w), sg * (anc(b) + w); q = [D(x1, ya - 2.5, a), D(x2, y_ - 2.5, b), D(x2, y_ + 1.0, b), D(x1, ya + 1.0, a)]; s.cara(q if (lado * sg) < 0 else q[::-1], MU, ENLUCIDO, [(a, ya - 2.5), (b, y_ - 2.5), (b, y_ + 1), (a, ya + 1)])
            q = [D(sg * anc(a), ya + 1, a), D(sg * anc(b), y_ + 1, b), D(sg * (anc(b) + .3), y_ + 1, b), D(sg * (anc(a) + .3), ya + 1, a)]; s.cara(q if sg > 0 else q[::-1], '#e6d6be', ENLUCIDO)
    # casa escalonada de persianas azules, junto a la escalinata: tres bancales que bajan hacia el sur
    H = huella(172770) - C; f = n_(H[1] - H[0]); z0 = H[0] - f * 7.5; x = n_(H[3] - H[0]); An = float(np.dot(H[3] - H[0], x)); q_ = lambda u, v: z0 + x * u + f * v
    ye = g(q_(6, 25)); L_ = [(17.5, 25.0, ye), (9.0, 17.5, ye + 2.9), (0.0, 9.0, ye + 5.8)]
    for k, (v0, v1, y) in enumerate(L_):
        a, b = q_(0, v1), q_(An, v1); M = fachada(a, b); l = largo(a, b); hs = [rect(3.9, 5.3, y + 1.0, y + 2.25), rect(6.6, 7.5, y + .05, y + 2.15), rect(8.4, 10.4, y + .05, y + 2.15)]
        def cara_(N, ll, i, M=M, hs=hs): return hs if N.ez @ M.ez > .9 else [] if N.ez @ M.ez < -.9 else [rect(u, u + 1.1, y + 1.0, y + 2.1) for u in np.arange(1.4, ll - 1.5, 3.2)]
        def caras(N, ll, i):
            H_ = cara_(N, ll, i); [granate(s, N, q, AZ, N.ez @ M.ez > .9 and q[0][0] < 5) for q in H_]; return H_
        P4 = [q_(0, v0), q_(An, v0), q_(An, v1), q_(0, v1)]; prisma(s, P4, y - 4.5, y + 2.95, caras, CRE); losa(s, P4, y + 2.95, '#dcd0bd')
        if k == 2:      # el bancal alto remata con teja por los otros tres lados, alrededor de la terraza
            for p_, r_ in ((q_(An, v1), q_(An, v0)), (q_(An, v0), q_(0, v0)), (q_(0, v0), q_(0, v1))):
                m = (p_ + r_) / 2 - (q_(0, v0) + q_(An, v1)) / 2; T_ = fachada(p_, r_); T_ = T_ if T_.ez[[0, 2]] @ m > 0 else fachada(r_, p_); faldon(s, T_, 0, largo(p_, r_), y + 2.95)
            # azotea de baldosa con su pretil, el murete que la parte y la chimenea (foto desde la torreta)
            Z = orden([q_(1.9, v0 + 1.9), q_(An - 1.9, v0 + 1.9), q_(An - 1.9, v1 - .2), q_(1.9, v1 - .2)]); hz = y + 3.35; losa(s, Z, hz, '#c88f70')
            for p_, r_ in zip(Z, Z[1:] + Z[:1]): T_ = fachada(p_, r_); s.caja(T_, 0, largo(p_, r_), y + 2.6, hz + 1.0, -.24, 0, CRE, ENLUCIDO, 'a')
            p_, r_ = q_(An * .52, v0 + 2.1), q_(An * .52, v1 - .4); T_ = fachada(p_, r_); s.caja(T_, 0, largo(p_, r_), hz, hz + .95, -.1, .1, CRE, ENLUCIDO, 'a'); s.caja(T_, 2.6, 3.3, hz, hz + 1.7, -.35, .35, CRE, ENLUCIDO, 'a'); s.caja(T_, 2.5, 3.4, hz + 1.7, hz + 1.8, -.45, .45, '#a9a396', ENLUCIDO)
        faldon(s, M, 0, l * .56, y + 2.95); s.caja(M, l * .6, l, y + 2.95, y + 3.5, -.25, 0, CRE, ENLUCIDO, 'a'); s.caja(M, 3.4, 3.75, y + 1.35, y + 1.85, 0, .03, AZ, LISO, 't')
        s.caja(M, 0, 2.9, y - .1, y + .95, 0, 1.3, CRE, ENLUCIDO, 't'); s.caja(M, .05, 2.85, y + .95, y + 2.5, 0, 1.25, AZ, LISO, 't'); s.fino = True; [s.caja(M, .1, 2.8, v, v + .03, 1.25, 1.265, '#174a86', LISO, 'tid') for v in np.arange(y + 1.05, y + 2.45, .12)]; s.fino = False
        pergola(s, M, l * .56, l - .2, y + 2.45, 0, 3.4, 9); s.caja(M, 3.0, l, y - .8, y + .75, 4.0, 4.2, CRE, ENLUCIDO, 'a')

@obra('lamanga_monteblanco', 172769)
def monteblanco(s):
    C = np.array((11353.5, 4396.6)); s.ancla = C; s.extra |= dict(mugre=[.92, .87, .80], foco=1.0, apoyo=[[0, 0]]); y0 = cota(*C); g = lambda p: cota(p[0] + C[0], p[1] + C[1]) - y0
    I = [(11287.5, 4378.6), (11321, 4379.2), (11343, 4382.0), (11366.5, 4387.2), (11378.2, 4399.0), (11372.0, 4413.5), (11362.5, 4433.5), (11354.5, 4441.5), (11358.5, 4450.5)]; O = [(11287.8, 4367.0), (11322, 4367.4), (11345.5, 4369.8), (11373.5, 4376.0), (11390.5, 4396.0), (11387.5, 4410.0), (11376.0, 4435.0), (11370.5, 4444.5), (11365, 4451.0)]
    # 1,5 m por encima de la cota de la malla, para que se vean sus dos plantas
    al = [40.3, 40.7, 40.8, 39.9, 38.3, 37.5, 36.5, 36.0]; I, O = [[np.array(p, float) - C for p in L] for L in (I, O)]; rn = s.rnd
    for k in range(8):
        a, b, c, d = I[k], I[k + 1], O[k + 1], O[k]; Y = al[k] - y0; l = largo(a, b); M = fachada(a, b); M = M if M.ez[[0, 2]] @ (a - d) > 0 else fachada(b, a); base = lambda p, q: min(g(p), g(q), g((p + q) / 2)) - .8
        nm = max(1, round(l / 11)); H = []; yb = base(a, b)
        for i in range(nm):      # módulos de dos plantas: dos viviendas con persianas granate y, entre medias, la escalera abierta
            u0, u1 = l * i / nm + (1.3 if l > 8 else .4), l * (i + 1) / nm - (1.3 if l > 8 else .4); nv = max(1, round((u1 - u0) / 2.7))
            for j in range(nv):
                u = u0 + (u1 - u0) * (j + .5) / nv
                for v, r in ((Y - 2.15, False), (Y - 5.0, True), (Y - 7.85, True)):
                    if v > yb + .9: q = rect(u - .68, u + .68, v, v + 1.25); H.append(q); granate(s, M, q, GRA, r and rn.random() < .5)
            faldon(s, M, u0, u1, Y + .05); s.caja(M, (u0 + u1) / 2 - .16, (u0 + u1) / 2 + .16, Y - 1.7, Y - 1.35, 0, .03, '#4f7a3c', LISO, 't') if nv % 2 == 0 else 0
            if l > 8 and i: u = l * i / nm; s.caja(M, u - 1.25, u + 1.25, Y - 3.0, Y - 1.95, 0, 1.3, CRE, ENLUCIDO, 't'); s.caja(M, u - 1.25, u + 1.25, yb, Y - 5.0, 0, 1.1, '#cdae8c', ENLUCIDO, 't')
        s.pared(M, rect(0, l, yb, Y + .05), H, CRE); N = fachada(c, d); N = N if N.ez[[0, 2]] @ (d - a) > 0 else fachada(d, c); ll = largo(c, d); yo = base(c, d); H = []
        for v in np.arange(Y - 2.7, yo + .3, -2.85):        # cara del mar: terrazas corridas blancas
            for u in np.arange(1.2, ll - 2.6, 3.9): q = rect(u, u + 2.3, v, v + 2.15); H.append(q); simple(s, N, q, .2, jamba=CRE, hojas=2)
            s.caja(N, .1, ll - .1, v - .18, v, 0, 1.5, '#eee8dc', ENLUCIDO, 't'); s.caja(N, .1, ll - .1, v, v + .85, 1.38, 1.5, '#eee8dc', ENLUCIDO, 'a')
        s.pared(N, rect(0, ll, yo, Y + .5), H, '#e4d3bb'); P4 = [a, b, c, d]; losa(s, P4, Y, '#dccdb9')
        for p, q in ((a, d), (b, c)):
            if k in (0, 7) and (p is a) == (k == 0): E_ = fachada(p, q); E_ = E_ if E_.ez[[0, 2]] @ (p - (b if p is a else a)) > 0 else fachada(q, p); s.pared(E_, rect(0, largo(p, q), min(yb, yo), Y + .5), [], CRE)
        for i in range(nm): u = ll * (i + .5) / nm; s.caja(N, u - ll / nm / 2, u - ll / nm / 2 + .2, Y, Y + .9, -6, 0, '#e9dcc8', ENLUCIDO, 'a'); pergola(s, N.mover(0, 0, -5.2), u - 1.8, u + 1.8, Y + 2.35, 0, 3.0, 8) if i % 2 == 0 else s.caja(N, u - .5, u + .5, Y, Y + 1.4, -4.5, -3.7, '#e9dcc8', ENLUCIDO, 'a')

# ---------------------------------------------------------------- Monte Blanco desde la Gran Vía: hileras blancas escalonadas con alero de teja
CAL, CAL2, TEO, MAR = '#eae5da', '#dcd5c6', '#bf6f43', '#6f4f3c'
def chimenea(s, c, h=1.25):
    M = Marco(np.asarray(c, float), (1, 0, 0), (0, 1, 0), (0, 0, 1)); s.caja(M, -.27, .27, -.8, h, -.27, .27, CAL, ENLUCIDO, 'a'); s.caja(M, -.33, .33, h, h + .08, -.33, .33, CAL2, ENLUCIDO); s.caja(M, -.18, .18, h + .08, h + .34, -.18, .18, '#55504a', LISO, 'ab'); s.caja(M, -.3, .3, h + .34, h + .42, -.3, .3, CAL, ENLUCIDO)
def tejaroz(s, M, u0, u1, y, sal=.55, fondo=.5, alto=.38):
    """Alero corrido de teja con su canto: faldón corto hacia fuera."""
    s.tejado([M(u0, y, sal), M(u1, y, sal), M(u1, y + alto, -fondo), M(u0, y + alto, -fondo)], TEO); s.caja(M, u0, u1, y - .12, y, -.05, sal - .06, CAL, ENLUCIDO, 'tid'); s.cara([M(u0, y - .12, -.02), M(u0, y, sal), M(u0, y + alto, -fondo)], CAL, ENLUCIDO); s.cara([M(u1, y, sal), M(u1, y - .12, -.02), M(u1, y + alto, -fondo)], CAL, ENLUCIDO)
def hueco_mb(s, M, q, prof=.18, echada=.55):
    """Ventana apaisada con persiana marrón, a veces a medio echar."""
    (u0, v0), _, (u1, v1), _ = q; s.jambas(M, q, prof, CAL2); s.fondo(M, q, -prof, cristal(s), VIDRIO, luz=.45 if s.rnd.random() < .35 else 0); f, s.fino = s.fino, True; s.caja(M, (u0 + u1) / 2 - .03, (u0 + u1) / 2 + .03, v0, v1, -prof, -prof + .05, MAR, LISO, 'tab'); s.fino = f
    if s.rnd.random() < echada: s.caja(M, u0, u1, v1 - (v1 - v0) * s.rnd.choice((.4, .7, 1.0, 1.0)), v1, -prof, -prof + .06, s.rnd.choice((MAR, MAR, '#8a6a52', '#b9a68f')), LISO, 'tid')
def porton(s, M, u0, u1, y, h, arcado):
    q = arco(u0, u1, y, y + h, .45, 7) if arcado else rect(u0, u1, y, y + h); t = s.rnd.choice(('#7a5638', '#8b6a48', '#6d4a30')); s.jambas(M, q, .22, CAL2); s.fondo(M, q, -.22, t, TABLA); f, s.fino = s.fino, True; [s.fondo(M, rect(u - .012, u + .012, y, y + h * .82), -.21, '#4a3322', LISO) for u in np.arange(u0 + .3, u1 - .1, .3)]; s.fino = f; return q
def toldo(s, M, u0, u1, y, sal=1.3):
    t = s.rnd.choice(('#d9b25a', '#2f6d8f', '#d8cdb4')); P = [M(u0, y, .05), M(u1, y, .05), M(u1, y - .55, sal), M(u0, y - .55, sal)]; s.cara(P[::-1], t, LISO); s.cara(P, t, LISO); s.caja(M, u0, u1, y - .75, y - .55, sal - .02, sal, t, LISO, '')
def remuestrea(P, n):
    P = [np.array(p, float) for p in P]; c = np.concatenate([[0], np.cumsum([largo(a, b) for a, b in zip(P, P[1:])])]); return [np.array((np.interp(t, c, [p[0] for p in P]), np.interp(t, c, [p[1] for p in P]))) for t in np.linspace(0, c[-1], n + 1)]
def bordes(del_, tra):
    """De las dos piezas de catastro de cada hilera saca las tres líneas: frente, retranqueo y trasera, todas en el mismo sentido."""
    A, B = huella(del_), huella(tra); seg = lambda p, a, b: float(np.linalg.norm(p - (a + (b - a) * np.clip(((p - a) @ (b - a)) / max(1e-9, (b - a) @ (b - a)), 0, 1)))); cerca = lambda p, Q: min(seg(p, a, b) for a, b in zip(Q, np.roll(Q, -1, 0)))
    def parte(P, Q):       # el tramo del contorno que no toca a la otra pieza
        k = [cerca(p, Q) < .9 for p in P]; n = len(P); i = next(j for j in range(n) if k[j] and not k[(j + 1) % n]); L = []
        for j in range(1, n + 1):
            p = P[(i + j) % n]
            if k[(i + j) % n]: break
            L.append(p)
        return L
    F, T = parte(A, B), parte(B, A); D = [p for p in A if cerca(p, B) < .9]; e = F[-1] - F[0]; o = lambda L: L if (L[-1] - L[0]) @ e > 0 else L[::-1]; D = sorted(D, key=lambda p: (p - F[0]) @ e) if len(F) < 3 else D
    i = max(range(len(D)), key=lambda j: np.linalg.norm(D[j] - D[j - 1])); D = D[i:] + D[:i]; return F, o(D), o(T)

@obra('lamanga_hileras', 172910, 2048)
def hileras(s):
    C = np.array((11404.0, 4506.0)); s.ancla = C; s.extra |= dict(mugre=[.78, .72, .64], foco=1.0, apoyo=[[0, 0]], quita=[172901, 172902, 172903, 172904, 172905, 172906, 172907, 172908, 172909, 172912, 172913, 172914, 172915, 172916, 172917]); y0 = cota(*C); g = lambda p: cota(p[0] + C[0], p[1] + C[1]) - y0; rn = s.rnd
    for de, tr in ((172904, 172912), (172905, 172913), (172906, 172914), (172908, 172916), (172907, 172915), (172910, 172917)):
        F, D, T = bordes(de, tr); n = max(2, round(sum(largo(a, b) for a, b in zip(F, F[1:])) / 6.4)); F, D, T = ([p - C for p in remuestrea(L, n)] for L in (F, D, T)); arri = []
        for k in range(n):
            a, b, da, db, ta, tb = F[k], F[k + 1], D[k], D[k + 1], T[k], T[k + 1]; M = fachada(a, b)
            if M.ez[[0, 2]] @ (a - ta) < 0: a, b, da, db, ta, tb = b, a, db, da, tb, ta; M = fachada(a, b)
            Y = round((min(g(a), g(b)) + .15) / .45) * .45; l = largo(a, b); h1, h2, h3 = Y + 2.75, Y + 5.55, Y + 8.35; ma, mb = a + (da - a) * .42, b + (db - b) * .42; N, O = fachada(ma, mb), fachada(da, db); ln, lo = largo(ma, mb), largo(da, db)
            hs = []; iz = rn.random() < .5; gu = .55 if iz else l - 3.0; hs.append(porton(s, M, gu, gu + 2.45, Y + .02, 2.2, rn.random() < .45)); v = l - 2.2 if iz else 1.0; q = rect(v, v + 1.2, Y + 1.15, Y + 1.85); hs.append(q); hueco_mb(s, M, q)
            s.pared(M, rect(0, l, min(g(a), g(b)) - 1.2, h1), hs, CAL); c_ = l * rn.choice((.3, .5, .62)); s.caja(M, 0, c_, h1 - .1, h1 + .95, -.14, .03, CAL, ENLUCIDO, 'a')
            if rn.random() < .5: s.caja(M, c_, l, h1 - .1, h1 + .95, -.14, .03, CAL, ENLUCIDO, 'a')
            else: s.caja(M, c_, l, h1 - .1, h1 + .1, -.14, .03, CAL, ENLUCIDO, 'a'); s.reja(M, c_, l - .05, h1 + .15, h1 + .98, -.05, '#3a3632', .14, .018)
            losa(s, [a, b, mb, ma], h1, '#b98d78')
            # primera planta: puerta de terraza, ventana, alero de teja y toldo
            q1, q2 = rect(.9, 3.0, h1 + .05, h1 + 2.15), rect(ln - 2.3, ln - 1.0, h1 + .95, h1 + 2.1); [hueco_mb(s, N, q, .22, .4) for q in (q1, q2)]; s.pared(N, rect(0, ln, h1, h2 + .1), [q1, q2], CAL); tejaroz(s, N, 0, ln, h2 - .32, .7); rn.random() < .3 and toldo(s, N, .7, 3.2, h1 + 2.3)
            s.caja(N, 0, ln, h2 + .05, h2 + .9, -.5, -.36, CAL, ENLUCIDO, 'a'); losa(s, [ma, mb, db, da], h2, '#b98d78')
            # segunda: ventanas apaisadas, alero y chimeneas; detrás, azotea de baldosa roja
            q3, q4 = rect(.8, 2.5, h2 + .9, h2 + 2.05), rect(lo - 2.6, lo - .9, h2 + (.05 if k % 2 else .9), h2 + 2.1); [hueco_mb(s, O, q, .2) for q in (q3, q4)]; s.pared(O, rect(0, lo, h2 - .1, h3), [q3, q4], CAL); tejaroz(s, O, -.02, lo + .02, h3 - .12, .6, .9, .5); losa(s, [da, db, tb, ta], h3, '#a8604f')
            for u in ((.5,) if k % 2 else (.5, lo * .55)): chimenea(s, O(u, h3 + .15, -.55), rn.uniform(1.0, 1.5))
            # medianera blanca que baja en escalones
            for P_, Q_, R_, S_ in ((a, ma, da, ta),) + (((b, mb, db, tb),) if k == n - 1 else ()):
                for p, q, y_ in ((P_, Q_, h1 + 1.15), (Q_, R_, h2 + 1.1), (R_, S_, h3 + .25)):
                    e = largo(p, q)
                    if e < .1: continue
                    W_ = fachada(p, q); yb = min(g(p), g(q)) - 1.0; s.caja(W_, 0, e, yb, y_, -.11, .11, CAL, ENLUCIDO, 'aid')
            # trasera, a la calle de arriba: puerta y ventanas
            R = fachada(tb, ta); lt = largo(ta, tb); yg = min(g(ta), g(tb)); hs = []
            if h3 - yg > 2.5:
                yy = max(g(ta), g(tb)); q = rect(.9, 1.85, yy + .05, min(h3 - .3, yy + 2.15)); hs.append(q); s.jambas(R, q, .15, CAL2); s.fondo(R, q, -.15, MAR, TABLA)
                if lt > 4.5: q = rect(lt - 2.3, lt - 1.1, min(h3 - 1.3, yy + 1.1), min(h3 - .35, yy + 2.1)); hs.append(q); hueco_mb(s, R, q)
            s.pared(R, rect(0, lt, yg - 1.2, h3 + .25), hs, CAL2)
    # casa triangular de la entrada: tres plantas, esquina de tambor, portones de madera y toldos (foto de enero de 2023)
    W = lambda x, z: np.array((x, z), float) - C; P = orden([W(11413.9, 4495.4), W(11434.4, 4494.3), W(11435.9, 4492.7), W(11435.9, 4484.1), W(11435.2, 4472.8), W(11425.7, 4472.3), W(11425.8, 4476.0), W(11419.8, 4485.2)]); Y = g(W(11430, 4496)) + .1; h1, h2, h3 = Y + 2.75, Y + 5.5, Y + 8.1
    alto = {}
    for a, b in zip(P, P[1:] + P[:1]):
        M = fachada(a, b); l = largo(a, b); z = M.ez; hs = []
        if z[2] > .9 and l > 15:       # fachada sur: bajos, terraza corrida y planta alta retranqueada
            for u, w, ar in ((2.2, 2.3, False), (6.6, 2.7, True), (13.6, 2.6, False)): hs.append(porton(s, M, u, u + w, Y + .02, 2.3, ar))
            for u in (4.9, 11.0, 17.2): q = rect(u, u + 1.2, Y + 1.15, Y + 1.8); hs.append(q); hueco_mb(s, M, q)
            s.pared(M, rect(0, l, Y - 2.5, h1), hs, CAL); N = M.mover(0, 0, -1.5); Hs = [rect(u, u + w, h1 + .05, h1 + 2.1) for u, w in ((1.0, 1.0), (3.4, 2.4), (8.2, 2.2), (11.6, 2.2), (16.2, 2.4))] + [rect(u, u + 1.6, h2 + .75, h2 + 1.95) for u in (1.6, 5.3, 9.0, 12.6, 16.6)]; [hueco_mb(s, N, q, .2, .8) for q in Hs]; s.pared(N, rect(0, l, h1, h3), Hs, CAL)
            for u0, u1, r in ((0, 3.2, 0), (3.2, 5.2, 1), (5.2, 14.2, 0), (14.2, l, 0)): s.caja(M, u0, u1, h1 - .12, h1 + (.15 if r else .98), -.14, .05, CAL, ENLUCIDO, 'a'); r and s.reja(M, u0, u1, h1 + .18, h1 + 1.0, -.05, '#3a3632', .13, .018)
            losa(s, [XZ(M(0, 0, 0)), XZ(M(l, 0, 0)), XZ(M(l, 0, -1.5)), XZ(M(0, 0, -1.5))], h1, '#b98d78'); tejaroz(s, N, 1.5, 14.0, h2 - .5, .75); tejaroz(s, N, 15.4, l, h2 - .5, .75); tejaroz(s, N, -.3, 14.2, h3 - .1, .5, 1.0, .5); tejaroz(s, N, 14.2, l + .3, h3 - .35, .5, 1.0, .5); toldo(s, N, 2.6, 7.4, h2 - .55, 1.3); toldo(s, N, 8.0, 10.8, h2 - .55, 1.3); toldo(s, N, 16.0, 19.0, h2 - .55, 1.2)
            for u in (.4, 2.0, 13.9, 15.2, l - .4): chimenea(s, N(u, h3 + .1, -.6), 1.35)
            for u in (0, l): s.caja(M, u - .1, u + .1, h1 - .1, h3, -1.5, 0, CAL, ENLUCIDO, 'a')
            [s.caja(M, l * .655, l * .655 + 1.0, h1, h2 - .2, -1.5, .02, CAL, ENLUCIDO, 'a')]
        else:
            for k, y in enumerate((Y, h1, h2)):
                for j, u in enumerate(np.arange(.9, l - 1.3, 2.3)): q = rect(u, u + .85, y + .05, y + 2.1) if k == 0 and j % 2 else rect(u, u + .8, y + .9, y + 1.95); hs.append(q); (s.jambas(M, q, .12, CAL2), s.fondo(M, q, -.12, rn.choice(('#3f4a4c', MAR)), TABLA)) if k == 0 and j % 2 else hueco_mb(s, M, q)
            s.pared(M, rect(0, l, Y - 2.5, h3 + .1), hs, CAL); l > 3 and tejaroz(s, M, 0, l, h3 + .05, .4, .6, .35)
    losa(s, P, h3, '#8d6a5c'); c = W(11434.3, 4493.0); s.torno(up(c, Y - 2.5), [(2.1, 0), (2.1, 2.5 + 2.75 + .1)], CAL, ENLUCIDO, 20)
    s.extra['cerca'] = 1
