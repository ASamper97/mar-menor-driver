"""San Pedro del Pinatar: Ayuntamiento (plaza Luis Molina). Referencia: fotos de la web municipal y ortofoto PNOA (docs/REALIDAD.md)."""
from lugares import *

BLA, HOR, NEG, MET = '#ebe6da', '#c9b596', '#17191b', '#b4b2ac'

def reticula(s, M, u0, u1, v0, v1, w, nu, nv, luz=.25, vidrio=None):
    """Ventanal de cuadrícula negra enrasado en el fondo de un hueco."""
    s.fondo(M, rect(u0, u1, v0, v1), w, vidrio or '#2a3338', VIDRIO, luz=luz)
    for k in range(nu + 1): u = u0 + (u1 - u0) * k / nu; g = .05 if k in (0, nu) else .035; s.caja(M, u - g, u + g, v0, v1, w, w + .07, NEG, LISO, 'tab')
    f, s.fino = s.fino, nv > 2
    for k in range(nv + 1): v = v0 + (v1 - v0) * k / nv; s.caja(M, u0, u1, v - .035, v + .035, w, w + .065, NEG, LISO, 'tid')
    s.fino = f

def bandera(s, b, alto, franjas, d):
    """Mástil y bandera ondeando; franjas: [(alto relativo, color)] de arriba abajo, o función color(x, y)."""
    b = np.asarray(b, float); s.barra(b, b + (0, alto, 0), .07, '#c9ccce', lados=6, g2=.045); s.torno(b + (0, alto, 0), [(0, -.05), (.06, 0), (.06, .06), (0, .12)], '#c9ccce', LISO, 6)
    L, H = 1.55, 1.0; d = np.array([d[0], 0, d[1]], float); q = np.cross(d, (0, 1, 0)); nx, ny = 7, 6; s.rug = .8
    P = lambda i, j: b + (0, alto - .1 - H * j / ny - .28 * (i / nx) ** 1.4, 0) + d * L * .82 * i / nx + q * .13 * math.sin(i * 1.25 + j * .22) * min(1, i / 2)
    for i in range(nx):
        for j in range(ny):
            c = franjas((i + .5) / nx, (j + .5) / ny); r = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; s.cara(r, c, LISO); s.cara(r[::-1], c, LISO)
    s.rug = None

@obra('sanpedro_ayto', 35779)
def ayuntamiento(s):
    s.extra |= dict(mugre=[.8, .76, .68], foco=.5, quita=[i for i in range(35775, 35787) if i != 35779])
    A = np.array((5575.2, -14490.2)) - s.ancla; B = np.array((5590.7, -14501.3)) - s.ancla; F = fachada(A, B); X = lambda u, w=0: F(u, 0, w)[[0, 2]]
    S0, T, V0, V1 = 1.0, 13.7, 4.0, 13.7      # suelo de la planta baja, remate, bajo de los paños
    P = lambda u0, w0, u1, w1: fachada(X(u0, w0), X(u1, w1))
    def muro(u0, w0, u1, w1, v0, v1, hs=(), t=BLA):
        M = P(u0, w0, u1, w1); s.pared(M, rect(0, math.hypot(u1 - u0, w1 - w0), v0, v1), list(hs), t); return M
    # ------------------------------------------------ fachada: dos paños blancos ranurados y viga de remate
    for a, b, h0, h1 in ((0, 7.35, 0, 5.6), (11.75, 19.1, 1.9, 7.35)):
        L = b - a; M = P(a, 0, b, 0); C = [(0, V0), (L, V0), (L, 10.1), (h1, 10.1), (h1, 11.75), (h0, 11.75), (h0, 10.1)] if h0 else [(0, V0), (L, V0), (L, V1), (h1, V1), (h1, 10.1), (0, 10.1)]
        if h0: C = [(0, V0), (L, V0), (L, 10.1), (h0, 10.1), (h0, V1), (0, V1)]
        s.pared(M, C, [], BLA)
        s.cara([M(h0, 10.1, 0), M(h1, 10.1, 0), M(h1, 10.1, -1.5), M(h0, 10.1, -1.5)], '#d6d0c2', ENLUCIDO)
        s.cara([M(h0 if h0 else h1, y, w) for y, w in (((10.1, 0), (10.1, -1.5), (V1, -1.5), (V1, 0)) if h0 else ((10.1, -1.5), (10.1, 0), (V1, 0), (V1, -1.5)))], BLA, ENLUCIDO)
        R = P(a + h0, -1.5, a + h1, -1.5); w_ = h1 - h0; s.pared(R, rect(0, w_, 11.0, 12.1), [], BLA); reticula(s, R, 0, w_, 10.1, 11.0, -.02, 14, 2)
        # costado interior junto a la torre y costado exterior
        for u, sg in ((a, 0), (b, 1)): N = P(u, 0, u, -3) if sg else P(u, -3, u, 0); s.pared(N, rect(0, 3, V0, 10.1 if (u in (0, 19.1)) else V1), [], BLA)
    # viga corrida y pilares extremos, exentos
    s.caja(F, -3.2, 5.6, 11.75, V1, -.55, 0, BLA, ENLUCIDO, 'd'); s.caja(F, 13.65, 22.3, 11.75, V1, -.55, 0, BLA, ENLUCIDO, 'i')
    for a, b in ((5.6, 7.35), (11.75, 13.65)): s.cara([F(a, V1, 0), F(b, V1, 0), F(b, V1, -3), F(a, V1, -3)], BLA, ENLUCIDO)
    for u in (-3.2, 21.75): s.caja(F, u, u + .55, -1.5, 11.75, -.55, 0, HOR, ENLUCIDO, 'ab')
    for u in (-.4, 19.1): s.caja(F, u, u + .4, 11.75, 12.35, -3, -.5, BLA, ENLUCIDO, 'tf')
    # alas acristaladas, retranqueadas
    for a in (-3.0, 19.1): R = P(a, -2.9, a + 2.95, -2.9); reticula(s, R, .1, 2.85, V0, 10.9, 0, 5, 12); s.pared(R, rect(0, 2.95, 10.9, 12.1), [], BLA)
    # ------------------------------------------------ torre central con reloj, ventanal y escudo
    s.caja(F, 7.35, 11.75, V0, V1 - .3, -1.2, -1.1, '#3a3833', LISO, 'tidab')
    ven, alta = rect(8.25, 10.95, 6.2, 8.75), rect(8.25, 10.75, 11.35, 12.2); lo = F.mover(w=1.25); hi = F.mover(w=.45)
    s.pared(lo, rect(7.65, 11.55, 5.2, 11.15), [ven], BLA); s.jambas(lo, ven, .16, BLA); reticula(s, lo, 8.25, 10.95, 6.2, 8.75, -.15, 5, 4, .35)
    s.pared(hi, rect(7.8, 11.4, 11.15, V1 + .05), [alta], BLA); s.jambas(hi, alta, .14, BLA); reticula(s, hi, 8.25, 10.75, 11.35, 12.2, -.13, 6, 2)
    s.caja(F, 7.65, 11.55, 5.2, 11.15, -1.1, 1.25, BLA, ENLUCIDO, 'tfa'); s.caja(F, 7.8, 11.4, 11.15, V1 + .05, -1.1, .45, BLA, ENLUCIDO, 'tfa')
    O = lo.mover(9.6, 10.35); R = .62; s.barrido(O, ovalo(0, 0, R, R, 28), [(.02, 0), (.02, .09), (-.05, .09), (-.05, .03)], '#3c4a52', LISO, True); s.fondo(O, ovalo(0, 0, R, R, 28), .035, '#eef0ec', LISO, luz=.5)
    f, s.fino = s.fino, True
    for h in range(1, 13): a = h * math.pi / 6; c = O(math.sin(a) * R * .76, math.cos(a) * R * .76 - .055, .045); s.texto(lambda x, y, c=c: c + F.ex * x + F.ey * y, str(h), .13, '#22282c')
    for a, l, g in ((math.pi * 2 * (3 + 28 / 60) / 12, .5, .05), (math.pi * 2 * 28 / 60, .74, .035)): t = np.array([math.sin(a), math.cos(a)]); q = np.array([-t[1], t[0]]) * g / 2; s.cara([O(*(p), .055) for p in (-t * .1 + q, -t * .1 - q, t * R * l - q, t * R * l + q)][::-1], '#15181a', LISO)
    E = hi.mover(9.6, 13.0); s.barrido(E, ovalo(0, 0, .46, .46, 16), [(.06, 0), (.03, .1), (-.09, .07), (-.12, 0)], '#a8874e', ENLUCIDO, True); s.caja(E, -.2, .2, -.26, .16, 0, .08, '#9a7a45', ENLUCIDO, 't'); s.caja(E, -.17, .17, .16, .3, 0, .09, '#a8874e', ENLUCIDO, 't')
    for k in range(10): a = k * math.pi / 5; s.caja(E.mover(.52 * math.cos(a), .52 * math.sin(a)), -.07, .07, -.07, .07, 0, .07, '#b0905a', ENLUCIDO, 't')
    s.fino = f
    # ------------------------------------------------ marquesina con el rótulo
    s.caja(F, 7.4, 11.8, 4.45, 5.3, 0, 3.0, MET, LISO, 't'); m = F.mover(9.6, 0, 3.02)
    s.texto(lambda x, y: m(x, 5.02 + y), 'EXCMO.', .16, '#5d5c58', sep=1.15); s.texto(lambda x, y: m(x, 4.6 + y), 'AYUNTAMIENTO', .33, '#55544f', sep=1.12)
    f, s.fino = s.fino, True
    for k in range(1, 22): w = 3.0 * k / 22; s.caja(F, 7.45, 11.75, 4.43, 4.452, w - .012, w + .012, '#77756f', LISO, 'b')
    s.fino = f
    for u in (8.0, 11.2): s.torno(F(u, -.5, 2.55), [(.2, 0), (.2, 4.97)], HOR, ENLUCIDO, 14)
    # ------------------------------------------------ planta baja acristalada bajo el vuelo
    s.cara([F(-3, V0, -3.4), F(22, V0, -3.4), F(22, V0, 0), F(-3, V0, 0)], '#cfcabd', LISO)
    G = P(-3, -3.4, 22, -3.4); reticula(s, G, 0, 25, S0, V0, 0, 16, 1, .45, '#3d5157'); s.caja(G, 11.1, 14.1, S0, V0, 0, .06, NEG, LISO, 't'); reticula(s, G, 11.2, 14.0, S0 + .02, V0 - .5, .08, 4, 1, .6, '#0f1416')
    for u in (-1.2, 2.6, 6.2, 13.1, 16.6, 20.2): s.torno(F(u, S0, -.75), [(.22, 0), (.22, V0 - S0)], HOR, ENLUCIDO, 12)
    s.cara([F(-3.2, S0, .9), F(22.3, S0, .9), F(22.3, S0, -3.4), F(-3.2, S0, -3.4)], '#cfcac0', MARMOL); s.pared(F.mover(w=.9), rect(-3.2, 22.3, -1.5, S0), [], '#e4e0d6')
    for u, k in ((-3.2, 0), (22.3, 1)): N = P(u, .9, u, -3.4) if k else P(u, -3.4, u, .9); s.pared(N, rect(0, 4.3, -1.5, S0), [], '#e4e0d6')
    for k in range(6): v = S0 - k * S0 / 6; s.caja(F, 6.6, 12.6, -1.5, v, .9 if k else .85, 1.2 + .36 * k, '#dcdad4', MARMOL, 'ta')
    # rampas a los lados, con pretil blanco y barandilla de acero
    ACE = '#a9adb0'
    for a, b in ((6.2, -3.2), (13.0, 22.3)):
        q = [(a, .9, S0), (b, .9, S0), (b, 2.5, S0 * .5), (a, 2.5, S0 * .5)]; s.caja(F, min(a, b), max(a, b), -1.5, .3, .9, 2.45, '#d8d4ca', ENLUCIDO, 'taf')
        M = F.mover(w=2.5); o = sorted([(a, .32), (b, S0)]); s.pared(M, [(o[0][0], -1.5), (o[1][0], -1.5), (o[1][0], o[1][1]), (o[0][0], o[0][1])], [], '#ece9e1'); s.cara([F(o[0][0], o[0][1], 2.5), F(o[1][0], o[1][1], 2.5), F(o[1][0], o[1][1], .9), F(o[0][0], o[0][1], .9)], '#c9c4b8', MARMOL)
        for w, y0, y1 in ((2.42, .32, S0), (.95, S0, S0)):
            for h in (.95, .7, .45, .22): s.fino = h < .9; s.barra(F(a, y0 + h, w), F(b, y1 + h, w), .045 if h > .9 else .025, ACE)
            s.fino = False
            for k in range(8): t = k / 7; s.barra(F(a + (b - a) * t, y0 + (y1 - y0) * t, w), F(a + (b - a) * t, y0 + (y1 - y0) * t + .95, w), .04, ACE)
    # ------------------------------------------------ costados, cuerpo trasero y cubiertas (estimados: no hay foto)
    def ventanas(L, n, vs, a=1.3, h=1.15): return [rect(c - a, c + a, v, v + h) for v in vs for c in [L * (k + .5) / n for k in range(n)]]
    H = 13.2
    for (a, b), n in ((((22, -2.9), (22, -12.5)), 2), (((22, -12.5), (19.1, -12.5)), 0), (((19.1, -12.5), (19.1, -22.1)), 2), (((19.1, -22.1), (22, -25)), 0), (((19.1, -25), (19.1, -34.1)), 2), (((19.1, -34.1), (-3, -34.1)), 5), (((-3, -34.1), (-3, -25.2)), 2), (((-3, -25.2), (-.1, -25.2)), 0), (((-.1, -25.2), (-.1, -12.6)), 3), (((-.1, -12.6), (-3, -12.6)), 0), (((-3, -12.6), (-3, -2.9)), 2)):
        if a == (19.1, -22.1): a, b = (19.1, -22.1), (19.1, -25)
        L = math.hypot(b[0] - a[0], b[1] - a[1]); hs = ventanas(L, n, (2.0, 5.9, 9.6), min(1.5, L / max(n, 1) * .36)) if n else []; M = muro(*a, *b, -1.5, H, hs)
        for q in hs: s.jambas(M, q, .16, BLA); reticula(s, M, q[0][0], q[1][0], q[0][1], q[2][1], -.15, 5, 2)
    s.caja(F, 6.1, 16.5, H - .7, 16.6, -22.2, -15.6, BLA, ENLUCIDO, 'a')
    s.cara([F(-3, H - .5, -.6), F(22, H - .5, -.6), F(22, H - .5, -12.5), F(-3, H - .5, -12.5)], '#a86f52', PLANA); s.cara([F(-.1, H - .5, -12.5), F(19.1, H - .5, -12.5), F(19.1, H - .5, -34.1), F(-3, H - .5, -34.1), F(-3, H - .5, -25), F(-.1, H - .5, -25)], '#a86f52', PLANA)
    for i in range(6):
        for j in range(3): u, w = 1.0 + i * 3.0, -26.2 - j * 2.5; s.cara([F(u, H - .3, w), F(u + 2.6, H - .3, w), F(u + 2.6, H + .5, w - 1.6), F(u, H + .5, w - 1.6)], '#1d2636', VIDRIO)
    s.barra(F(9.3, 13.4, -1), F(9.3, 21.5, -1), .16, '#b9493f', g2=.07); s.barra(F(8.2, 13.2, -1.6), F(8.2, 17, -1.6), .05, '#cfd2d4')
    # ------------------------------------------------ delante: banderas, ancla y piedra con placa
    d = n_(F.ex + F.ez * .5); d = (d[0], d[2]); RO, GU = '#b3202a', '#e0a81e'
    bandera(s, F(1.6, -.3, 4.6), 8.4, lambda x, y: GU if .25 < y < .75 else RO, d); bandera(s, F(5.6, -.3, 4.6), 8.4, lambda x, y: '#3f9fd0' if x + y < .85 else ('#f0f0ee' if x + y < 1.25 else '#2f9a5a'), d); bandera(s, F(-2.2, -.3, 4.6), 8.4, lambda x, y: '#8e1f2c', d)
    q = F(4.0, 0, 4.2) - (0, .3, 0); r = random.Random(5)      # peñasco de rodeno con placa
    pf = [(1.0, 0), (1.02, .45), (.9, .85), (.68, 1.2), (.38, 1.5), (0, 1.6)]; G = [[q + F.ex * (R_ * math.cos(a) * k + y * .16) + F.ez * -R_ * math.sin(a) * k * .7 + (0, y * (1 + (k - 1) * .6), 0) for R_, y in pf] for a, k in ((2 * math.pi * i / 9, r.uniform(.78, 1.18)) for i in range(9))]
    s.rejilla(G, '#a8705a', SILLAR, suave=False, cerrada=True); s.caja(Marco(q + F.ex * .15 + F.ez * .5 + (0, .95, 0), F.ex, n_(F.ey - F.ez * .75), n_(F.ez + F.ey * .75)), -.3, .3, -.22, .22, 0, .06, '#1b1c1e', LISO, 't')
    c, OX = F(14.6, 0, 4.6), '#4a3f39'; e, z, up = F.ex, F.ez, np.array([0, 1., 0]); h = n_(e * .55 + up * .8); s.barra(c, c + h * 3.0, .15, OX, lados=6); t = c + h * 2.7; s.barra(t - z * .8, t + z * .8, .11, OX, lados=6)
    ar = [c + e * x * .95 * 1.25 + up * (y + .12) for x, y in ((-1.15, .85), (-.8, .4), (-.35, .1), (.1, 0), (.6, .1), (1.0, .4), (1.3, .85))]; [s.barra(a, b, .17, OX, lados=6) for a, b in zip(ar, ar[1:])]
    s.extra['apoyo'] = [list(map(float, X(u, 3))) for u in (2, 9.6, 17)]
