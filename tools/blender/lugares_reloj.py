"""Casa del Reloj e iglesia de la Santísima Trinidad (San Pedro del Pinatar). Alturas y vuelos medidos por restitución de fotos + ortofoto."""
from lugares import *

@obra('sanpedro_trinidad', 35841)
def trinidad(s):
    """Iglesia de la Santísima Trinidad: planta redonda, cubierta cónica de chapa, linterna azul y campanario."""
    s.extra |= dict(quita=[35839, 35840], mugre=[.9, .78, .68], foco=1.0)
    TE, OC, CR, PI, HO, CH, VI, GR, NE = '#c97c61', '#eab06a', '#ead9b8', '#d9c09a', '#cfc3ac', '#d9c697', '#2f78d8', '#8d9092', '#232427'
    C = np.array([-.1, 3.2]); fi = math.radians(20); n2 = np.array([math.cos(fi), math.sin(fi)]); u2 = np.array([math.sin(fi), -math.cos(fi)]); up = lambda q, h: np.array([q[0], h, q[1]])
    F = Marco(up(C + 25 * n2, 0), up(u2, 0), (0, 1, 0), up(n2, 0))     # plano del frente: u a la derecha (norte), w hacia la plaza
    K = Marco(up(C, 0), F.ex, F.ey, F.ez)
    pol = lambda g, r: C + r * np.array([math.cos(math.radians(g)), math.sin(math.radians(g))]); pw = lambda g, r, y: up(pol(g, r), y)
    RW, HW, Y0 = 22.8, 7.15, .77
    def muro(g0, g1, r, y0, y1, tinte, huecos=lambda i, L: [], paso=5.0, dentro=False):
        """Muro curvo por cuerdas (g0 > g1, de izquierda a derecha visto desde fuera) con normales suaves."""
        n = max(1, round(abs(g0 - g1) / paso)); g = np.linspace(g0, g1, n + 1); out = []
        for i in range(n):
            M = fachada(pol(g[i], r), pol(g[i + 1], r)) if not dentro else fachada(pol(g[i + 1], r), pol(g[i], r)); L = largo(pol(g[i], r), pol(g[i + 1], r)); q = huecos(i, L); k = len(s.F); s.pared(M, rect(0, L, y0, y1), q, tinte)
            for j in range(k, len(s.F)):
                f = list(s.F[j]); f[2] = [n_((p - up(C, 0)) * (1, 0, 1)) * (-1 if dentro else 1) for p in f[0]]; s.F[j] = tuple(f)
            out.append((M, L, q))
        return out
    def aro(r0, r1, y, tinte, g0=0, g1=360, seg=48, capa=ENLUCIDO, abajo=False):
        for a, b in zip(np.linspace(g0, g1, seg + 1), np.linspace(g0, g1, seg + 1)[1:]):
            q = [pw(a, r0, y), pw(b, r0, y), pw(b, r1, y), pw(a, r1, y)]; s.cara(q[::-1] if abajo else q, tinte, capa)
    def rendija(M, q, tinte, prof=.3):
        s.jambas(M, q, prof, tinte); s.fondo(M, q, -prof + .02, '#2b2c2c', VIDRIO, luz=.35); u0, u1, v0 = q[0][0], q[1][0], q[0][1]; f, s.fino = s.fino, True; s.caja(M, u0 - .03, u1 + .03, v0 - .05, v0, -.02, .04, CR, LISO, 't'); s.fino = f
    alta = lambda L, *us: [rect(L * k - .13, L * k + .13, 4.2, 6.1) for k in us]
    # ------------------------------------------------ cuerpo redondo ocre
    gt0, gt1 = 53.3, 68.0; ga = 20 - 33.5; gb = -41.0    # campanario | anexo norte
    def ocre(g0, g1, fh, paso=5.0, t=OC):
        for i, (M, L, q) in enumerate(muro(g0, g1, RW, -1.5, HW, t, fh, paso)):
            for h in q: rendija(M, h, t)
    fr = math.degrees(math.asin(7.4 / RW)); vs = math.degrees(math.asin(5.5 / RW))
    ocre(gt0, 20 + fr, lambda i, L: alta(L, .35, .75) if i == 1 else (alta(L, .3) + [rect(L * .72 - .13, L * .72 + .13, .85, 2.7)]) if i == 2 else [], 5)
    ocre(20 - fr, ga, lambda i, L: alta(L, .3, .72) if i == 1 else alta(L, .15) if i == 2 else [], 5)
    OC2 = '#ffb96e'; ocre(20 + fr, 20 + vs, lambda i, L: alta(L, .2, .62), 9, OC2); ocre(20 - vs, 20 - fr, lambda i, L: alta(L, .38, .8), 9, OC2)
    ocre(360 + gb, 255, lambda i, L: alta(L, .3, .7) if i % 3 == 1 else [], 5.3); ocre(234.5, 162, lambda i, L: alta(L, .3, .7) if i % 3 == 1 else [], 5.2); ocre(139.5, gt1, lambda i, L: alta(L, .3, .7) if i % 3 == 1 else [], 5.2)
    # remate del muro, galería corrida bajo la cubierta y alero de hormigón
    aro(20.6, RW, HW - .02, HO, seg=60); s.torno(up(C, 0), [(20.6, HW - .02), (20.6, 8.25)], '#33373a', VIDRIO, 48)
    for g in range(0, 360, 10): s.barra(pw(g + 3, 20.75, HW - .02), pw(g + 3, 20.75, 8.3), .16, HO)
    s.torno(up(C, 0), [(20.4, 8.2), (22.0, 8.34), (22.0, 8.6), (21.6, 8.66)], '#d6cab2', ENLUCIDO, 60)
    # ------------------------------------------------ cubierta de gajos de chapa
    NG = 26; r0, r1, y0, y1 = 21.85, 4.7, 8.6, 15.55; s.rug = .42; tonos = ['#d9c697', '#d3bf8e', '#decc9f']
    for k in range(NG):
        a, b = 360 * k / NG + 2, 360 * (k + 1) / NG + 2; P = [pw(a, r0, y0), pw(b, r0, y0), pw(b, r1, y1), pw(a, r1, y1)]; s.cara(P[::-1], tonos[k % 3], LISO); s.barra(P[0] + (0, .03, 0), P[3] + (0, .03, 0), .14, '#e6dab6', lados=3)
        f, s.fino = s.fino, True
        for j in range(1, 6): t = j / 6; q0, q1 = P[0] + (P[1] - P[0]) * t, P[3] + (P[2] - P[3]) * t; e = n_(P[1] - P[0]) * .03; h = np.array([0, .02, 0]); s.cara([q0 + e + h, q0 - e + h, q1 - e * .5 + h, q1 + e * .5 + h], '#b3a274', LISO)
        s.fino = f
    s.rug = None
    # tambor ochavado acristalado, falda, linterna, capirote y cruz (medido en la foto)
    oc = lambda a, b, y: [K(u, y, w) for u, w in ((a, b), (b, a), (b, -a), (a, -b), (-a, -b), (-b, -a), (-b, a), (-a, b))]
    A, B, D0, D1 = oc(1.6, 5.15, 14.9), oc(1.6, 5.15, 17.1), oc(1.68, 5.4, 17.0), oc(1.68, 1.68, 19.72)
    for k in range(8):
        j = (k + 1) % 8; s.cara([A[k], A[j], B[j], B[k]][::-1] if np.cross(A[j] - A[k], B[k] - A[k]) @ (A[k] + A[j] - 2 * K(0, 14.9, 0)) < 0 else [A[k], A[j], B[j], B[k]], VI, VIDRIO, luz=.5); s.barra(A[k], B[k], .12, NE)
        m = (A[k] + A[j]) / 2; s.barra(m, (B[k] + B[j]) / 2, .06, NE); s.barra((A[k] + B[k]) / 2 + (0, .15, 0), (A[j] + B[j]) / 2 + (0, .15, 0), .06, NE)
        q = [D0[k], D0[j], D1[j], D1[k]]; s.rug = .45; nn = np.cross(q[1] - q[0], q[3] - q[0] if np.linalg.norm(q[3] - q[0]) else q[2] - q[0]); q = q if nn[1] > 0 else q[::-1]; s.cara(q, '#e3d2a4' if k % 2 else '#cfc7ae', LISO); s.barra(D0[k], D1[k], .1, '#efe3c0', lados=3); s.rug = None
        f, s.fino = s.fino, True
        for t in np.linspace(.08, .92, 8 if k % 2 == 1 else 12): p0, p1 = D0[k] + (D0[j] - D0[k]) * t, D1[k] + (D1[j] - D1[k]) * t; s.barra(p0 + (0, .02, 0), p1 + (0, .02, 0), .05, '#b5a67c', lados=3)
        s.fino = f; s.barra(D0[k], D0[j], .12, '#4a453a')
    s.cara(D0[::-1] if np.cross(D0[1] - D0[0], D0[2] - D0[0])[1] > 0 else D0, '#3a362e', LISO)
    for k in range(4):
        e, z = [(K.ex, K.ez), (-K.ez, K.ex), (-K.ex, -K.ez), (K.ez, -K.ex)][k]; M = Marco(K(0, 0, 0) + z * 1.6, e, K.ey, z)
        for i in (-1, 0):
            for j in range(3): q = rect(i * 1.6 + .05, i * 1.6 + 1.55, 19.74 + .83 * j, 20.5 + .83 * j); s.fondo(M, q, 0, ('#3f8fe6', '#5aa6ea', '#2f7be0')[(i + j) % 3], VIDRIO, luz=.6)
        for u in (-1.6, 0, 1.6): s.caja(M, u - .05, u + .05, 19.7, 22.25, -.05, .05, '#3b4650', LISO, 'abt')
        for j in range(4): s.caja(M, -1.6, 1.6, 19.68 + .83 * j, 19.74 + .83 * j, -.05, .04, '#3b4650', LISO, 'idt')
        s.rug = .4; p = [M(-1.78, 22.2, .18), M(1.78, 22.2, .18), K(0, 25.95, 0)]; s.cara(p, '#f0e6c6', LISO); s.barra(p[0], p[2], .1, '#fbf5e0', lados=3); s.rug = None; s.cara([M(-1.78, 22.19, .18), K(0, 22.19, 0), M(1.78, 22.19, .18)], '#57523f', LISO)
        f, s.fino = s.fino, True
        for u in np.arange(-1.5, 1.6, .3): s.barra(M(u, 22.22, .19), M(u, 22.2 + 3.72 * (1 - abs(u) / 1.78), .19) - z * 1.78 * (1 - abs(u) / 1.78) * .995, .045, '#c9bd98', lados=3)
        s.fino = f
    s.torno(K(0, 25.8, 0), [(.07, 0), (.07, .3), (.2, .36), (.29, .55), (.2, .76), (.08, .84), (.08, 1.1)], '#8b8877', LISO, 10)
    s.caja(K, -.14, .14, 26.85, 28.5, -.1, .1, '#a39d86', LISO); s.caja(K, -.68, .68, 27.65, 27.96, -.1, .1, '#a39d86', LISO)
    # ------------------------------------------------ frente curvo con pórtico
    AN = 7.85; arr = lambda u: 7.32 + 1.5 * (1 - (abs(u) / AN) ** 2.0); us = np.linspace(AN, -AN, 25)
    cur = [(u, arr(u)) for u in us if abs(u) > .6]; k = sum(1 for u, _ in cur if u > 0); cur = cur[:k] + [(.55, 8.8), (.26, 8.45), (-.26, 8.45), (-.55, 8.8)] + cur[k:]
    vano = [(-6.53, Y0 - .02), (6.53, Y0 - .02), (6.53, 6.55), (2.32, 6.55), (2.32, 6.73), (-2.32, 6.73), (-2.32, 6.55), (-6.53, 6.55)]; cont = [(-AN, -1.5), (AN, -1.5)] + cur
    s.pared(F, cont, [vano], TE); s.jambas(F, vano, .55, TE, suelo=False)
    T = F.mover(0, 0, -.55); s.pared(Marco(T.o, -T.ex, T.ey, -T.ez), [(-u, v) for u, v in ([(-AN, 7.0), (AN, 7.0)] + cur)][::-1], [], TE)
    [s.barrido(F, q, [(0, -.55), (.03, -.55), (.03, .02), (0, .02)], '#d4907a') for q in (cur[:k], cur[k + 4:])]
    s.caja(F, -2.32, 2.32, 6.73, 7.1, -.3, .22, TE, ENLUCIDO, 't')
    f, s.fino = s.fino, True
    for u in (-2.25, 2.25): s.caja(F, u - .012, u + .012, 7.1, arr(u), 0, .006, '#dfa088', LISO, 'tab')
    s.fino = f
    for sg in (-1, 1):   # costados del pórtico
        w1 = math.sqrt(RW ** 2 - AN ** 2) - 25; a, b = F(sg * AN, 0, w1)[[0, 2]], F(sg * AN, 0, 0)[[0, 2]]; a, b = (a, b) if sg < 0 else (b, a); s.pared(fachada(a, b), rect(0, largo(a, b), -1.5, 7.32), [], TE)
        a, b = F(sg * 6.53, 0, -.5)[[0, 2]], F(sg * 6.53, 0, -4.1)[[0, 2]]; a, b = (a, b) if sg < 0 else (b, a); s.cara([up(a, Y0), up(b, Y0), up(b, 6.7), up(a, 6.7)], OC2, ENLUCIDO)
    s.cara([F(-AN, 7.0, -.5), F(AN, 7.0, -.5), F(AN, 7.0, -4.6), F(-AN, 7.0, -4.6)], '#8e867a', LISO)
    s.cara([F(-6.6, 6.7, -.5), F(-6.6, 6.7, -4.5), F(6.6, 6.7, -4.5), F(6.6, 6.7, -.5)], '#fff2d6', ENLUCIDO); s.cara([F(-6.6, Y0, 0), F(6.6, Y0, 0), F(6.6, Y0, -4.5), F(-6.6, Y0, -4.5)], '#b9b0a2', MARMOL)
    # muro del fondo: puerta gris con la cruz, cuatro ventanas y celosías de pavés
    P = F.mover(0, 0, -2.7); pu = rect(-2.0, 2.0, Y0, 3.4); vn = [rect(u - .33, u + .33, 4.1, 6.35) for u in (-1.72, -.57, .57, 1.72)]; pv = [rect(u - .15, u + .15, Y0 + .05, 3.35) for u in (-3.87, 3.87)]
    s.pared(P, rect(-5.5, 5.5, 0, 6.72), [pu] + vn + pv, OC2); s.jambas(P, pu, .45, OC2, suelo=False)
    for sg in (-1, 1): s.cara([P(sg * 5.5, Y0, 0), P(sg * 5.5, Y0, -.5), P(sg * 5.5, 6.72, -.5), P(sg * 5.5, 6.72, 0)][::1 if sg > 0 else -1], OC2, ENLUCIDO)
    for q in vn: s.jambas(P, q, .22, OC2); s.fondo(P, q, -.2, '#71837f', VIDRIO, luz=.4); s.caja(P, q[0][0], q[1][0], q[0][1] - .04, q[0][1] + .02, -.2, .05, CR, LISO, 't')
    for q in pv:
        s.jambas(P, q, .12, OC2); s.fondo(P, q, -.1, '#5d6664', VIDRIO, luz=.5); f, s.fino = s.fino, True
        for j in range(1, 12): v = q[0][1] + j * (q[2][1] - q[0][1]) / 12; s.caja(P, q[0][0], q[1][0], v - .02, v + .02, -.1, -.06, '#33302c', LISO, 'tid')
        s.fino = f
    for sg in (-1, 1): s.caja(P, *sorted((sg * .02, sg * 1.98)), Y0, 3.36, -.46, -.36, '#3b3c40', LISO, 'at')
    f, s.fino = s.fino, True
    for i in range(1, 9): s.caja(P, -1.98 + i * .44 - .012, -1.98 + i * .44 + .012, Y0, 3.36, -.36, -.35, '#17181a', LISO, 'atb')
    for j in range(1, 6): s.caja(P, -1.98, 1.98, Y0 + j * .44 - .01, Y0 + j * .44 + .01, -.36, -.35, '#17181a', LISO, 'idt')
    s.fino = f; s.caja(P, -.2, .2, Y0, 3.36, -.36, -.31, '#b4b6b5', LISO, 'at'); s.caja(P, -1.24, 1.24, 1.72, 2.16, -.36, -.3, '#b4b6b5', LISO, 't')
    for u in (-2.92, 2.92): s.caja(P, u - .32, u + .32, 3.05, 3.95, 0, .06, '#26272a', MARMOL, 't')
    # columnas de granito y losa de hormigón que las cruza
    for u in (-4.86, -2.9, 2.9, 4.86): s.torno(F(u, Y0, -.3), [(.16, 0), (.16, 5.82)], '#d8d0c3', MARMOL, 10)
    s.caja(F, -8.35, 8.35, 4.93, 5.08, -.6, .72, '#e9dcc2', ENLUCIDO); q0, q1 = [F(u, 4.93, w) for u, w in ((-8.35, .72), (8.35, .72), (8.35, -.6), (-8.35, -.6))], [F(u, 4.72, w) for u, w in ((-7.9, .5), (7.9, .5), (7.9, -.45), (-7.9, -.45))]
    for a in range(4): b = (a + 1) % 4; s.cara([q1[a], q1[b], q0[b], q0[a]], '#d8caad', ENLUCIDO)
    s.cara(q1[::-1], '#d8caad', ENLUCIDO)
    # escalinata, rampas y barandillas de acero
    GRA = '#d2cabb'; s.caja(F, -2.95, 2.95, -1.5, Y0, 0, 2.0, GRA, MARMOL, 'at')
    for j in range(1, 6): s.caja(F, -2.95 - .12 * j, 2.95 + .12 * j, -1.5 if j == 5 else Y0 - .128 * j - .14, Y0 - .128 * j, 2.0 if j < 5 else 2.0, 2.0 + .32 * j, GRA, MARMOL, 'at'); s.caja(F, -2.95 - .12 * j, 2.95 + .12 * j, Y0 - .128 * (j + 1), Y0 - .128 * j - .035, 2.0, 2.003 + .32 * j, '#a39c90', MARMOL, 'atbid')
    for sg in (-1, 1):
        a, b = sg * 2.95, sg * 8.3; o = 1 if sg > 0 else -1
        s.cara([F(a, Y0, 1.75), F(b, 0, 1.75), F(b, 0, .1), F(a, Y0, .1)][::o], '#a9a59c', MARMOL); s.cara([F(a, -1.5, 1.75), F(b, -1.5, 1.75), F(b, 0, 1.75), F(a, Y0, 1.75)][::o], '#b7b1a5', MARMOL)
        for w in (.25, 1.68):
            y = lambda u: Y0 * (1 - (abs(u) - 2.95) / 5.35); s.barra(F(a, Y0 + .92, w), F(b, .92, w), .055, '#c9ccce', lados=6)
            for u in (a, sg * 5.6, b): s.barra(F(u, y(u), w), F(u, y(u) + .92, w), .05, '#b9bcbe', lados=5)
        s.barra(F(sg * 3.1, Y0 + .92, -.3), F(sg * 4.7, Y0 + .92, -.3), .05, '#c9ccce', lados=5); [s.barra(F(sg * u, Y0, -.3), F(sg * u, Y0 + .92, -.3), .045, '#b9bcbe', lados=4) for u in (3.2, 4.6)]
    # ------------------------------------------------ campanario: sector de anillo (31,2 m)
    RT0, RT1, HT = 19.7, 23.8, 31.2; dos = lambda v0, v1, us, b=.15: [rect(u - b, u + b, y - b, y + b) for u in us for y in np.arange(v0, v1, 1.1)]; ta, tb = pol(gt0, RT1), pol(gt0, RT0); tc, td = pol(gt1, RT1), pol(gt1, RT0)
    def paño(M, L, y0, col, ran, extra=0):
        for a, b in zip(np.r_[y0, 11.8, 20.4], (11.8, 20.4, HT)):
            q = [h for h in col if a < h[0][1] and h[2][1] < b] + ([rect(u - .27, u + .27, 21.15, 28.4) for u in ran] if b == HT else []); s.pared(M, rect(0, L, a, b), q, TE)
            for h in q:
                s.jambas(M, h, .3, '#a5604a'); alto = h[2][1] - h[0][1] > 1; s.fondo(M, h, -.28, '#2a201c' if not alto else '#333a3d', LISO if not alto else VIDRIO)
                if alto:
                    s.caja(M, h[0][0] - .06, h[1][0] + .06, 21.05, 21.15, -.25, .07, '#a9a398', LISO, 't'); s.caja(M, h[0][0], h[1][0], 24.7, 24.8, -.2, -.05, '#8f9294', LISO, 'tid'); f, s.fino = s.fino, True
                    for y in np.arange(21.5, 28.3, .45): s.cara([M(h[0][0], y, -.08), M(h[1][0], y, -.08), M(h[1][0], y + .2, -.24), M(h[0][0], y + .2, -.24)], '#8a8d8f', LISO)
                    s.fino = f
        f, s.fino = s.fino, True
        for y in np.arange(2.3, HT - 1, 2.2):
            if y > y0: s.caja(M, 0, L, y - .015, y + .015, 0, .005, '#a5604a', LISO, 'tid')
        s.fino = f
    M = fachada(ta, tb); paño(M, 4.1, -1.5, dos(9.05, 20.3, (2.5,)), (.62, 3.5)); M2 = fachada(td, tc); paño(M2, 4.1, -1.5, dos(9.05, 20.3, (1.6,)), (.6, 3.48))
    gs = np.linspace(gt1, gt0, 5); k0 = len(s.F)
    for i in range(4): N = fachada(pol(gs[i], RT1), pol(gs[i + 1], RT1)); L = largo(pol(gs[i], RT1), pol(gs[i + 1], RT1)); paño(N, L, -1.5, dos(5.7, 20.4, (.85,)) if i == 1 else dos(5.7, 19.3, (.55,)) if i == 2 else [], (.75,) if i in (0, 3) else ())
    for j in range(k0, len(s.F)):
        g = list(s.F[j])
        if g[6]: g[2] = [n_((p - up(C, 0)) * (1, 0, 1)) for p in g[0]]; s.F[j] = tuple(g)
    a, b = tb, td; paño(fachada(a, b), largo(a, b), 7.0, dos(12.35, 20.3, (1.5, 3.6)), (.75, largo(a, b) - .75))
    pt = [td] + [pol(g, RT1) for g in gs] + [tb]; s.cara([up(p, HT - .25) for p in pt], '#8b6a5a', LISO); s.barrido(SUELO(HT), [(p[0], -p[1]) for p in pt], [(.05, -.05), (.05, .1), (-.3, .1), (-.3, -.3)], '#d6957e', ENLUCIDO, True)
    # reloj de barras de acero sin esfera
    R = M.mover(1.28, 19.15)
    for h in range(12): a = h * math.pi / 6; e = np.array([math.sin(a), math.cos(a)]); g0 = .84 if h % 3 else .74; s.barra(R(*(e * g0), .07), R(*(e * 1.08), .07), .07 if h % 3 else .1, '#6f7a80')
    for a, l, g in ((math.radians(74), .55, .11), (math.radians(246), .82, .08)): e = np.array([math.sin(a), math.cos(a)]); s.barra(R(*(e * -.12), .12), R(*(e * l), .12), g, '#4f6470')
    # ------------------------------------------------ anexos color teja en arco y bajantes
    def anexo(g0, g1, r, h, fh):
        for M, L, q in muro(g0, g1, r, -1.5, h, TE, fh, 4.5):
            for x in q: rendija(M, x, TE)
        for g, izq in ((g0, 1), (g1, 0)):
            a, b = pol(g, RW - .4), pol(g, r); a, b = (a, b) if izq else (b, a); s.pared(fachada(a, b), rect(0, largo(a, b), -1.5, h), [], TE); s.zoc([a, b], Y0, PI)
        aro(RW - .5, r, h - .12, '#9b7f74', g1, g0, 8, LISO); s.torno(up(C, 0), [(r, h - .1), (r + .04, h - .06), (r + .04, h + .04), (r - .25, h + .04), (r - .25, h - .12)], '#d4907a', ENLUCIDO, 10, math.radians(-g0), math.radians(-g1)); s.torno(up(C, 0), [(r, -1.5), (r + .05, -1.5), (r + .05, Y0 - .05), (r, Y0)], PI, MARMOL, 10, math.radians(-g0), math.radians(-g1))
    anexo(ga, gb, 24.3, 7.0, lambda i, L: [rect(L * k - .13, L * k + .13, 3.9, 6.0) for k in ((.45, .85) if i == 0 else (.3, .75))])
    anexo(255, 234.5, 28.6, 7.0, lambda i, L: [rect(L * k - .13, L * k + .13, 3.9, 6.0) for k in (.3, .7)] if i % 2 else []); anexo(162, 139.5, 28.0, 7.0, lambda i, L: [rect(L * k - .13, L * k + .13, 3.9, 6.0) for k in (.3, .7)] if i % 2 else [])
    for g in (gt0 - .6, ga + .6, gb - .7, 255.6): s.barra(pw(g, RW + .12, .0), pw(g, RW + .12, HW - .25), .2, '#e2694a', lados=7); s.torno(pw(g, RW + .1, HW - .35), [(.1, 0), (.16, .1), (.16, .25), (0, .3)], '#e2694a', LISO, 7)
    # zócalo de piedra crema
    for g0, g1 in ((ga, 20 - fr), (20 + fr, gt0), (gt1, 139.5), (162, 234.5), (255, 360 + gb)): s.torno(up(C, 0), [(RW, -1.5), (RW + .06, -1.5), (RW + .06, Y0 - .05), (RW, Y0)], PI, MARMOL, max(3, int((g1 - g0) / 5)), math.radians(-g1), math.radians(-g0))
    q = lambda *a: [F(u, 0, w)[[0, 2]] for u, w in a]; s.zoc(q((-AN, -4.4), (-AN, 0), (-6.53, 0), (-6.53, -.5)), Y0, PI); s.zoc(q((6.53, -.5), (6.53, 0), (AN, 0), (AN, -4.4)), Y0, PI); s.zoc(q((-6.53, 0), (-2.95, 0)), Y0, PI, e=.04); s.zoc(q((2.95, 0), (6.53, 0)), Y0, PI, e=.04)
    s.zoc([td, tc] + [pol(g, RT1) for g in gs[1:-1]] + [ta, tb], Y0, PI)
    # aparatos de clima en la galería
    for g in (-16, -40, 128, 152, 240, 250): M = Marco(pw(g, 21.75, HW), n_(up(pol(g + 90, 1) - C, 0)) * -1, (0, 1, 0), n_(pw(g, 1, 0) - up(C, 0))); s.caja(M, -.5, .5, .05, .8, -.3, .15, '#dcdcd6', LISO, 'at')
    s.extra['apoyo'] = [list(map(float, F(0, 0, 4)[[0, 2]])), list(map(float, F(0, 0, 0)[[0, 2]]))]

@obra('sanpedro_reloj', 31117)
def casa_del_reloj(s):
    """Casa del Reloj (Pedro Cerdán, 1888). Marco F: u hacia el noreste, w hacia el sureste; origen en el pie del hastial de San Sebastián."""
    s.extra |= dict(quita=[31114, 31115, 31116], mugre=[.93, .86, .76], foco=1.1)
    CR, LA, LO, MA, MO, TN, TA, HI, PI = '#ffe3ad', '#dca87c', '#c4825e', '#5f5041', '#392d24', '#bb6a49', '#c99e70', '#75594f', '#c9b99e'
    F = Marco((7.1, 0, 5.85), (.645, 0, -.764), (0, 1, 0), (.764, 0, .645)); XZ = lambda u, w: F(u, 0, w)[[0, 2]]
    a, bo, o, he, hb, hn, hr, hw = 2.9, 4.05, .95, 10.8, 9.45, 10.05, 17.7, 16.25; wS, wR, wB, c, ov, pw_ = -3.77, -13.4, -16.8, 10.2, .88, 7.45; wc = (wS + wR) / 2
    m_ = (hr - he) / bo; tj = lambda u: hr - abs(u) * m_      # faldón de la nave
    cara_ = lambda A, B: (fachada(XZ(*A), XZ(*B)), largo(XZ(*A), XZ(*B)))
    def fino(f, *p, **k): g, s.fino = s.fino, True; r = f(*p, **k); s.fino = g; return r
    # ------------------------------------------------ piezas de ladrillo y madera
    def dovelas(M, uc, vc, r0, r1, a0, a1, n, w=.07, tinte=LA):
        """Rosca de ladrillo a sardinel: las llagas salen del centro."""
        A = np.linspace(a0, a1, n + 1); q = lambda t, r: (uc + r * math.cos(t), vc + r * math.sin(t))
        for i, (t, z) in enumerate(zip(A, A[1:])):
            rm = (r0 + r1) / 2; s.cara([M(*q(t, r0), w), M(*q(t, r1), w), M(*q(z, r1), w), M(*q(z, r0), w)], tinte, LADRILLO, [(r0, t * rm), (r1, t * rm), (r1, z * rm), (r0, z * rm)])
    def canto(M, cont, w, tinte=LA):
        for p, q in zip(cont, cont[1:] + cont[:1]): s.cara([M(*p, 0), M(*q, 0), M(*q, w), M(*p, w)], tinte, LADRILLO)
    def panel(M, cont, huecos, w=.055, tinte=LA): s.pared(M.mover(0, 0, w), cont, huecos, tinte, LADRILLO); canto(M, cont, w, tinte)
    def esquina(M, u, sg, y0, y1, an=.62, di=.2, t=LA):
        """Cadena de esquina con adarajas; sg: hacia dónde crece dentro del paño."""
        w = .05; A, B = sorted((u - sg * w, u + sg * an)); s.caja(M, A, B, y0, y1, 0, w, t, LADRILLO, 'tab' + ('i' if sg > 0 else 'd')); y = y1 - .75; A, B = sorted((u + sg * an, u + sg * (an + di)))
        while y > .5: s.caja(M, A, B, y, y + .56, 0, w, t, LADRILLO, 'tb' + ('i' if sg > 0 else 'd')); y -= 1.16
    VT = dict(vidrio='#bcc7c6', luz=.45)
    def baranda(M, u0, u1, v0, v1, w, vuelta=0.0, t=HI, paso=.18, g=.024, medio_=True):
        """Barandilla ligera: pletinas de dos caras en vez de barrotes."""
        N = [(M(u0, 0, w), M(u1, 0, w), M.ez)] + ([(M(u0, 0, w - vuelta), M(u0, 0, w), -M.ex), (M(u1, 0, w), M(u1, 0, w - vuelta), M.ex)] if vuelta else [])
        for A, B, n in N:
            L = np.linalg.norm(B - A); e = (B - A) / L; Y = lambda y: np.array([0, y, 0]); s.barra(A + Y(v1), B + Y(v1), .045, t); s.barra(A + Y(v0), B + Y(v0), .03, t); f, s.fino = s.fino, True
            if medio_: s.barra(A + Y(v0 + (v1 - v0) * .72), B + Y(v0 + (v1 - v0) * .72), .022, t, lados=3)
            k = max(1, round(L / paso))
            for i in range(k + 1):
                p = A + (B - A) * i / k; q = [p - e * g / 2 + Y(v0), p + e * g / 2 + Y(v0), p + e * g / 2 + Y(v1), p - e * g / 2 + Y(v1)]; s.cara(q, t, LISO); s.cara(q[::-1], t, LISO)
            s.fino = f
    def vano_alto(M, u, y0, y1, an=1.15, bal=True):
        q = arco(u - an / 2, u + an / 2, y0, y1, .2, 3); s.jambas(M, q, .3, LA, LADRILLO); s.ventana(M, q, .26, '#59402f', 2, (), g=.075, **VT); imp = q[2][1] - .42; s.caja(M, u - an / 2, u + an / 2, imp - .05, imp + .05, -.28, -.2, '#59402f', LISO, 'tid')
        if bal: baranda(M, u - an / 2, u + an / 2, y0 + .06, y0 + .98, .03)
        return q
    def par_ventanas(M, u, y0, y1, bal=True, h=.75, sal=True):
        """Dos huecos altos con dintel a sardinel, machón y recercado escalonado de ladrillo; devuelve los huecos del paño."""
        qs = [arco(u + k - .575, u + k + .575, y0, y1, .2, 3) for k in (-.86, .86)]
        def pinta():
            for k in (-.86, .86):
                vano_alto(M, u + k, y0, y1, bal=bal); R = (.575 ** 2 + .04) / .4; t = math.asin(.575 / R); dovelas(M, u + k, y1 - R, R, R + .62, math.pi / 2 - t, math.pi / 2 + t, 5)
                f, s.fino = s.fino, True
                for x in np.linspace(-t * .92, t * .92, 9 if bal else 0): p, q, e = np.array([math.sin(x), math.cos(x)]) * (R + .3), np.array([math.sin(x), math.cos(x)]) * (R + .5), np.array([math.cos(x), -math.sin(x)]) * .022; s.cara([M(u + k + z[0], y1 - R + z[1], .074) for z in (p - e, p + e, q + e, q - e)], '#5b3826', LISO)
                s.fino = f
            T = y1 + h; cont = [(u - 1.88, y1 - .85), (u - 1.435, y1 - .85), (u - 1.435, y1 - .2)] + [(p[0], p[1]) for p in qs[0][2:][::-1][1:-1]] + [(u - .285, y1 - .2), (u - .285, y0), (u + .285, y0), (u + .285, y1 - .2)] + [(p[0], p[1]) for p in qs[1][2:][::-1][1:-1]] + [(u + 1.435, y1 - .2), (u + 1.435, y1 - .85), (u + 1.88, y1 - .85), (u + 1.88, T), (u + .5, T), (u + .5, T + .17), (u - .5, T + .17), (u - .5, T), (u - 1.88, T)]
            panel(M, cont, []); fino(s.barrido, M, [(u + 1.88, y1 - .85), (u + 1.88, T), (u + .5, T), (u + .5, T + .17), (u - .5, T + .17), (u - .5, T), (u - 1.88, T), (u - 1.88, y1 - .85)], [(.0, .0), (.0, .1), (-.07, .1), (-.07, .05)], '#dba982', LISO)
        return qs, pinta
    def geminadas(M, u, y0, y1, r=.35, d=.46):
        """Dos arquillos de medio punto con alféizar y florero de hierro."""
        qs = [arco(u + k - r, u + k + r, y0, y1, n=8) for k in (-d, d)]
        def pinta():
            for k, q in zip((-d, d), qs):
                s.jambas(M, q, .28, LA, LADRILLO); s.ventana(M, q, .24, '#3b2a21', 1, (), g=.05, vidrio='#454b49', luz=.45); dovelas(M, u + k, y1 - r, r, .62, 0, math.pi, 8, .07)
            T = y1 + .62; e = u - d - r, u + d + r; cont = [(e[0] - .3, y1 - r - .15), (e[0], y1 - r - .15)] + [(p[0], p[1]) for p in qs[0][2:][::-1]] + [(qs[0][1][0], y0), (qs[1][0][0], y0)] + [(p[0], p[1]) for p in qs[1][2:][::-1]] + [(e[1], y1 - r - .15), (e[1] + .3, y1 - r - .15), (e[1] + .3, T), (u + .4, T), (u + .4, T + .12), (u - .4, T + .12), (u - .4, T), (e[0] - .3, T)]
            panel(M, cont, []); s.caja(M, e[0] - .22, e[1] + .22, y0 - .16, y0, 0, .3, LO, LADRILLO, 't'); s.caja(M, e[0] - .14, e[1] + .14, y0 - .3, y0 - .16, 0, .16, LO, LADRILLO, 'tb'); baranda(M, e[0] - .15, e[1] + .15, y0 + .05, y0 + .4, .25, 0, HI, .13, .02, False)
        return qs, pinta
    AZ = hexa('#c3bdb0')
    def azulejo(M, u, v, h=.25, dib=True):
        s.caja(M, u - h - .06, u + h + .06, v - h - .06, v + h + .06, 0, .05, '#1f1813', LISO, 't'); s.cara([M(*p, .056) for p in rect(u - h, u + h, v - h, v + h)], AZ, LISO)
        if not dib: s.cara([M(u, v - h * .85, .06), M(u + h * .85, v, .06), M(u, v + h * .85, .06), M(u - h * .85, v, .06)], '#5b6a9c', LISO); s.cara([M(*p, .064) for p in rect(u - h * .28, u + h * .28, v - h * .28, v + h * .28)], '#96543f', LISO); return
        f, s.fino = s.fino, True; est = lambda r, k, g=0: [(u + r * (1 if i % 2 == 0 else k) * math.cos(g + i * math.pi / 8), v + r * (1 if i % 2 == 0 else k) * math.sin(g + i * math.pi / 8)) for i in range(16)]
        s.cara([M(*p, .06) for p in est(h * .8, .62)], '#5b6a9c', LISO); s.cara([M(*p, .064) for p in ovalo(u, v, h * .42, h * .42, 6)], '#96543f', LISO); s.cara([M(*p, .068) for p in ovalo(u, v, h * .16, h * .16, 4)], '#dcd8ea', LISO)
        for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1)): s.cara([M(*p, .06) for p in ovalo(u + x * h * .78, v + y * h * .78, h * .19, h * .19, 4)], '#7b3f4c', LISO)
        s.fino = f
    def friso(M, u0, u1, y, sof, azs, mens, vu, cab=True):
        """Viga, friso de ladrillo con azulejos y jabalcones pareados bajo el alero de madera."""
        s.caja(M, u0, u1, y - .09, y + .1, 0, .09, MO, TABLA, 't'); s.cara([M(u0, y + .1, .02), M(u1, y + .1, .02), M(u1, sof, .02), M(u0, sof, .02)], '#a5684a', LADRILLO)
        for u in azs: azulejo(M, u, y + .5, .25, cab)
        for u in mens:
            for d in ((-.15, .15) if cab else (0,)): p, q, r = M(u + d, y + .06, .06), M(u + d, y + (sof - y) * .52, vu * .36), M(u + d, sof - .06, vu - .14); s.barra(p, q, .12, MO); s.barra(q, r, .12, MO); cab and fino(s.caja, Marco(r - (0, .1, 0), M.ex, M.ey, M.ez), -.09, .09, 0, .1, -.09, .09, MA, LISO, 'tb')
    def pinaculo(p, h=2.6):
        p = np.asarray(p, float); s.barra(p, p + (0, h, 0), .055, '#4a484a', lados=4, g2=.02); s.torno(p + (0, h * .16, 0), [(0, 0), (.07, .04), (.17, .1), (.0, .12)], '#3f3d3f', LISO, 7); s.torno(p + (0, h * .74, 0), [(0, 0), (.09, .06), (0, .16)], '#4a484a', LISO, 6); f, s.fino = s.fino, True
        for k in range(4):
            e = np.array([math.cos(k * math.pi / 2 + .5), 0, math.sin(k * math.pi / 2 + .5)])
            for y0, r, z in ((.04, .15, 1), (.40, .17, 1), (.62, .15, -1)):
                q = [p + (0, h * y0 + (r * .9 + r * math.sin(t)) * (1), 0) + e * (r + r * math.cos(t) * .95) for t in np.linspace(math.pi * 1.05, math.pi * (2.6 if z > 0 else -.6), 5)]; h_ = np.array([0, .013, 0])
                for x, y in zip(q, q[1:]): g = np.cross(n_(y - x), np.cross(e, (0, 1, 0))) * .016; s.cara([x - g, y - g, y + g, x + g], '#3f3d3f', LISO); s.cara([x + g, y + g, y - g, x - g], '#3f3d3f', LISO)
        s.fino = f
    # ------------------------------------------------ hastiales: madera ojival en dos planos
    def medio(b, t, y0=10.95, n=7):
        k = t - y0; xc = (b * b - k * k) / (2 * b); R = b - xc; A = np.linspace(0, math.asin(k / R), n + 1); return [(xc + R * math.cos(x), y0 + R * math.sin(x)) for x in A]
    ex_, in_ = medio(2.72, 15.3), medio(1.95, 14.4); pto = lambda L, y: next(((p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]), y) for p, q in zip(L, L[1:]) if p[1] <= y <= q[1]), L[-1])
    def liston(M, cam, w0, w1, g=.13, t=MA, tapas=True): s.barrido(M, cam, [(-g / 2, w0), (g / 2, w0), (g / 2, w1), (-g / 2, w1), (-g / 2, w0)], t, LISO, tapas=tapas)
    def hastial(M, frente):
        for sg in (-1, 1):
            I, E = [(sg * u, v) for u, v in in_], [(sg * u, v) for u, v in ex_]; (iu, iv), (eu, ev) = pto(in_, 13.0), pto(ex_, 13.45)
            liston(M, [(I[0][0], 10.05)] + I, 0, .07, .14, MO); liston(M, E, 0, .06, .11, MO)
            s.barra(M(sg * iu, iv, .05), M(sg * eu, ev, .05), .1, MO)
            # faldón: tabica del piñón, entablado inferior y correas
            q = [M(0, hr - .02, o + .05), M(sg * (bo + .04), he - .05, o + .05), M(sg * (bo + .04), he - .42, o + .05), M(0, hr - .5, o + .05)]; s.cara(q if sg < 0 else q[::-1], MA, TABLA); q = [M(0, hr - .5, o + .05), M(sg * bo, he - .42, o + .05), M(sg * bo, he - .42, o - .06), M(0, hr - .5, o - .06)]; s.cara(q if sg < 0 else q[::-1], MO, LISO)
            q = [M(0, hr - .14, 0), M(sg * bo, he - .14, 0), M(sg * bo, he - .14, o), M(0, hr - .14, o)]; s.cara(q if sg > 0 else q[::-1], '#241b15', TABLA)
            for y in (12.2, 13.7, 15.2, 16.5): u = sg * ((hr - y) / m_ - .22); s.caja(M, u - .07, u + .07, y - .09, y + .09, 0, .5 if not frente else o, MO, LISO, 't')
            if frente:
                w0, w1 = o - .16, o - .03; liston(M, I, w0, w1); liston(M, E, w0, w1); s.barra(M(sg * iu, iv, w1 - .06), M(sg * eu, ev, w1 - .06), .11, MA)
                for u, v in ((iu, iv), (eu, ev), (1.95, 10.95), (2.72, 10.95), (1.95, 10.12), (2.72, 10.12)): s.barra(M(sg * u, v, 0), M(sg * u, v, o + .06), .12, MO if v > 11 else MA)
                w = o - .09; B = lambda p, q, g=.12: s.barra(M(sg * p[0], p[1], w), M(sg * q[0], q[1], w), g, MA)
                B((1.95, 10.05), (1.95, 11)); B((2.72, 10.05), (2.72, 11)); B((1.72, 10.95), (3.75, 10.95)); B((1.72, 10.12), (2.85, 10.12)); B((1.95, 10.12), (2.72, 10.95), .09); B((1.95, 10.95), (2.72, 10.12), .09); B((2.72, 10.95), (3.55, 11.75), .1)
                for u in (1.95, 2.72): s.barra(M(sg * u, 10.1, o - .1), M(sg * u, 9.2, .07), .13, MO); s.barra(M(sg * u, 9.05, .06), M(sg * u, 10.1, .06), .13, MO)
            azulejo(M, sg * 2.36, 10.55, .23)
        s.caja(M, -a, a, 9.99, 10.17, 0, .08, MO, TABLA, 't'); s.barra(M(0, hr - .3, .05), M(0, 14.35, .05), .11, MO)
        if frente: w = o - .09; s.barra(M(0, hr - .3, w), M(0, 14.2, w), .13, MA); [s.barra(M(0, y, 0), M(0, y, o + .06), .12, MO) for y in (14.4, 15.3)]
    cont = lambda y0: [(-a, y0), (a, y0), (a, tj(a) - .1), (0, hr - .1), (-a, tj(a) - .1)]
    # hastial de San Sebastián (sureste)
    arc = [arco(k - .57, k + .57, 4.95, 8.12, n=10) for k in (-.83, .83)]; pb = [arco(k - .6, k + .6, .3, 3.35, n=10) for k in (-.9, .9)]; at = arco(-.68, .68, 10.4, 13.05, .28, 6)
    s.pared(F, rect(-a, a, -1.5, 4.7), pb, CR); s.pared(F, cont(4.7), arc + [at], '#fbe9c8')
    for q in arc + pb: s.jambas(F, q, .24, LA, LADRILLO); s.ventana(F, q, .2, '#4f3226', 2, (), g=.075, **VT)
    for R, qs, yb, T in ((.57, arc, 4.95, 8.92), (.6, pb, .3, 4.1)):
        d = .83 if R < .58 else .9; y1 = qs[0][2][1]; X = 1.85 if R < .58 else 1.95
        cc = [(-X, yb), (-d - R, yb), *qs[0][2:][::-1], (-d + R, yb), (d - R, yb), *qs[1][2:][::-1], (d + R, yb), (X, yb), (X, T), (-X, T)]; panel(F, cc, [])
        for k in (-d, d): dovelas(F, k, y1, R, R + .46 if R < .58 else R + .4, 0, math.pi, 12)
        for u0, u1 in ((-X - .04, -d - R), (-d + R, d - R), (d + R, X + .04)): s.caja(F, u0 - .05, u1 + .05, y1 - .32, y1 - .16, 0, .2, LO, LADRILLO, 't'); s.caja(F, u0 - .02, u1 + .02, y1 - .48, y1 - .32, 0, .13, LA, LADRILLO, 'tb'); s.caja(F, u0, u1, y1 - .85, y1 - .75, 0, .1, LA, LADRILLO, 't')
    s.barrido(Marco(F(0, 8.86, 0), F.ex, -F.ez, F.ey), [(-1.88, -.0), (-1.88, -.05), (1.88, -.05), (1.88, 0)], [(0, 0), (.06, 0), (.1, .12), (.2, .16), (.24, .26), (.36, .3), (.36, .42), (0, .46)], LO, LADRILLO)
    f, s.fino = s.fino, True
    for u in np.arange(-1.85, 1.9, .16): s.caja(F, u - .035, u + .035, 8.8, 8.98, .05, .17, LO, LISO, 'tb')
    s.fino = f
    # cartela con el nombre de la casa, entre dos conchas
    s.caja(F, -1.2, 1.2, 9.36, 9.92, 0, .07, '#a9553f', LADRILLO, 't'); s.cara([F(*p, .075) for p in rect(-1.12, 1.12, 9.43, 9.83)], '#dcbfa8', ENLUCIDO); s.texto(lambda x, y: F(x, 9.52 + y, .085), 'SAN SEBASTIÁN', .22, '#a14a37', sep=.98)
    for sg in (-1, 1):
        for j in range(7): t0, t1 = (math.pi * (j + e) / 7 - math.pi / 2 for e in (.08, .92)); q = [F(sg * (1.2 + r * math.cos(t)), 9.62 + r * math.sin(t), w) for r, t, w in ((.1, t0, .05), (.42, t0, .1), (.42, t1, .1), (.1, t1, .05))]; s.cara(q if sg > 0 else q[::-1], '#c26a52', LISO)
    # balcones y puertaventana del ático
    s.jambas(F, at, .3, LA, LADRILLO); s.ventana(F, at, .26, '#4b3b2e', 2, (.8,), g=.07, **VT); R = (.68 ** 2 + .28 ** 2) / .56; t = math.asin(.68 / R); dovelas(F, 0, 13.05 - R, R, R + .5, math.pi / 2 - t * 1.15, math.pi / 2 + t * 1.15, 7)
    for sg in (-1, 1): s.caja(F, *sorted((sg * .69, sg * 1.04)), 11.8, 12.85, 0, .06, LA, LADRILLO, 't')
    fino(s.barrido, F, [(1.04, 12.85), (.86, 13.35), (.42, 13.58), (-.42, 13.58), (-.86, 13.35), (-1.04, 12.85)], [(0, 0), (0, .1), (-.07, .1), (-.07, .05)], '#dba982', LISO)
    s.caja(F, -1.35, 1.35, 10.24, 10.38, 0, .72, '#d0a07a', LISO, 't'); s.cara([F(-1.3, 10.235, .02), F(1.3, 10.235, .02), F(1.3, 10.235, .7), F(-1.3, 10.235, .7)], '#a8764c', LADRILLO); baranda(F, -1.32, 1.32, 10.42, 11.34, .69, .66)
    s.caja(F, -1.65, 1.65, 4.68, 4.88, 0, 1.35, '#d0a884', LADRILLO, 't'); baranda(F, -1.6, 1.6, 4.95, 5.9, 1.3, 1.26); [s.barra(F(u, 4.0, .05), F(u, 4.7, 1.1), .14, HI) for u in (-1.5, 1.5)]
    hastial(F, True)
    # hastial del reloj (noroeste)
    G = Marco(F(0, 0, wB), -F.ex, F.ey, -F.ez); rc = 12.35; s.pared(G, cont(-1.5), [ovalo(0, rc, .46, .46, 20)], '#fbe9c8'); hastial(G, False)
    O = lambda r, n=20: ovalo(0, rc, r, r, n)
    s.barrido(G, O(1.0, 28), [(0, 0), (0, .12)], LO, LADRILLO, True); dovelas(G, 0, rc, .72, 1.0, 0, 2 * math.pi, 28, .12, LO); dovelas(G, 0, rc, .45, .72, 0, 2 * math.pi, 28, .1, '#c07f5e'); s.jambas(G, O(.46), .18, LO, LADRILLO, w=.1)
    f, s.fino = s.fino, True
    for i in range(36): t = i * math.pi / 18; e, n = np.array([math.cos(t), math.sin(t)]), np.array([-math.sin(t), math.cos(t)]) * .024; s.cara([G(p[0], rc + p[1], .124) for p in (e * .66 - n, e * .87 - n, e * .87 + n, e * .66 + n)], '#6b3222', LISO)
    s.fino = f; s.fondo(G, O(.46), -.06, '#1b1816', LISO); s.barrido(G, O(.4), [(0, -.06), (0, .02), (-.07, .02), (-.07, -.03)], '#2a2522', LISO, True); s.fondo(G, O(.34), -.03, '#eef0ec', LISO, luz=.55)
    for h in range(12): t = h * math.pi / 6; e, n = np.array([math.sin(t), math.cos(t)]), np.array([math.cos(t), -math.sin(t)]) * .016; fino(s.cara, [G(p[0], rc + p[1], -.022) for p in (e * .24 - n, e * .24 + n, e * .31 + n, e * .31 - n)], '#20242c', LISO)
    for t, l, g in ((math.radians(352), .16, .022), (math.radians(270), .25, .015)): e, n = np.array([math.sin(t), math.cos(t)]), np.array([math.cos(t), -math.sin(t)]) * g; s.cara([G(p[0], rc + p[1], -.016) for p in (e * -.05 - n, e * -.05 + n, e * l + n * .5, e * l - n * .5)], '#1c2738', LISO)
    # ------------------------------------------------ cubierta de la nave
    w0, w1 = wB - o, o
    for sg in (-1, 1):
        q = [F(sg * bo, he, w1), F(sg * bo, he, w0), F(0, hr, w0), F(0, hr, w1)]; s.cara(q if sg > 0 else q[::-1], TN, PLANA)
        for p, r in ((w1, wS + ov), (wR - ov, w0)):
            A, B = F(sg * bo, he, p), F(sg * bo, he, r); s.barra(A - (0, .1, 0), B - (0, .1, 0), .14, MO); s.barra(A + (0, .03, 0), B + (0, .03, 0), .1, TN)
        q = [F(sg * a, he - .1, w1 - .03), F(sg * (bo + .03), he - .1, w1 - .03), F(sg * (bo + .03), he - .1, w0 + .03), F(sg * a, he - .1, w0 + .03)]; s.cara(q if sg < 0 else q[::-1], '#2b2019', TABLA)
        for w_, z in ((0, 1), (wB, -1)): q = [F(sg * a, he - .06, w_), F(sg * bo, he - .06, w_), F(sg * a, tj(a) - .1, w_)]; s.cara(q if sg * z > 0 else q[::-1], CR, ENLUCIDO)
    s.barra(F(0, hr + .02, w0), F(0, hr + .02, w1), .2, '#a4523a', lados=6)
    # costados de la nave: tramo delantero con las geminadas y tramo trasero
    for sg in (-1, 1):
        for w_a, w_b, del_ in ((0, wS, True), (wR, wB, False)):
            M, L = cara_((sg * a, w_a), (sg * a, w_b)) if sg > 0 else cara_((sg * a, w_b), (sg * a, w_a)); pos = (lambda w: abs(w - w_a)) if sg > 0 else (lambda w: abs(w - w_b))
            qs, pin = geminadas(M, pos(-2.12), 6.35, 8.12) if del_ else ([], None); s.pared(M, rect(0, L, -1.5, he), qs, CR)
            if pin: pin()
            az = [pos(w) for w in ((-.95, -2.15) if del_ else (-14.9, -16.1))]; friso(M, 0, L, hn, he - .06, az, [pos(w) for w in ((-.28, -1.55, -2.75) if del_ else (-14.3, -15.5, -16.5))], bo - a, del_)
            if del_: esquina(M, pos(0), 1 if sg > 0 else -1, .5, hn - .09); s.barra(M(pos(-3.72), hb - .55, .06), M(pos(-3.72), he - .1, bo - a - .1), .15, MO)
            else: esquina(M, pos(wB), -1 if sg > 0 else 1, 3.7, hn - .09)
    for sg in (-1, 1): esquina(F, sg * a, -sg, .5, 9.99, .62, .22); esquina(G, sg * a, -sg, 3.7, 9.99, .62, .22)
    # ------------------------------------------------ alas de dos plantas
    C0, wf, wb, k_, yk = c + ov, wS + ov, wR - ov, 1.6, he + .72
    def buhardilla(M, y0, pend, off=.4):
        """Buhardilla de madera a dos aguas con vidriera de colores; M: plano del frente, u centrada."""
        h_, ya, yp = .62, 13.3, 14.12; at_ = lambda y: -off - (y - yk) / pend; W1, W2 = '#7a6550', '#5d4c3d'
        s.cara([M(*p, 0) for p in ((-h_, y0 - .35), (h_, y0 - .35), (h_, ya), (0, yp - .1), (-h_, ya))], W1, TABLA); s.marco(M, rect(-.46, .46, y0 + .12, y0 + 1.2), .1, .06, W2, LISO)
        for i, (x, y, t) in enumerate(((-.46, .66, '#a07b45'), (0, .66, '#3450ae'), (-.46, .12, '#3b8a74'), (0, .12, '#45456a'))): s.cara([M(*p, .015) for p in rect(x, x + .46, y0 + y, y0 + y + .54)], t, VIDRIO, luz=.5)
        s.caja(M, -.025, .025, y0 + .12, y0 + 1.2, 0, .045, W2, LISO, 'tab'); s.caja(M, -.46, .46, y0 + .635, y0 + .685, 0, .045, W2, LISO, 'tid'); fino(s.barra, M(-.45, y0 + 1.25, .03), M(0, y0 + 1.8, .03), .07, W2); fino(s.barra, M(.45, y0 + 1.25, .03), M(0, y0 + 1.8, .03), .07, W2)
        for sg in (-1, 1):
            q = [M(sg * h_, y0 - .35, 0), M(sg * h_, y0 - .35, .0), M(sg * h_, ya, 0), M(sg * h_, ya, at_(ya))]; q = [q[0], M(sg * h_, y0 - .35, -.3), q[3], q[2]]; s.cara(q if sg > 0 else q[::-1], '#4d3f33', TABLA)
            E0, E1, R0, R1 = M(sg * 1.02, ya - .36, .38), M(sg * 1.02, ya - .36, at_(ya - .36)), M(0, yp + .1, .38), M(0, yp + .1, at_(yp + .1)); q = [E0, E1, R1, R0]; s.cara(q if sg > 0 else q[::-1], TA, PLANA); d = np.array([0, .13, 0]); q = [E0 - d, M(sg * 1.02, ya - .49, -.3), M(0, yp - .03, -.3), R0 - d]; s.cara(q[::-1] if sg > 0 else q, MO, LISO); s.cara(q if sg > 0 else q[::-1], MO, LISO)
            s.barra(E0 - (0, .06, 0), R0 - (0, .06, 0), .15, W2, LISO)
        s.barra(M(0, yp + .1, .38), M(0, yp + .1, at_(yp + .1)), .13, '#b0613f', lados=5); s.barra(M(0, yp + .1, .36), M(0, yp + .85, .36), .05, '#4a484a', g2=.015); fino(s.torno, M(0, yp + .4, .36), [(0, 0), (.06, .04), (0, .12)], '#4a484a', LISO, 5)
    for sg in (-1, 1):
        # paños
        M, L = F.mover(0, 0, wS), c - a; qs, pin = par_ventanas(M, sg * 6.08, 4.93, 8.3); q2, pi2 = par_ventanas(M, sg * 6.08, .75, 3.55, False, .55); u0, u1 = sorted((sg * a, sg * c))
        s.pared(M, rect(u0, u1, -1.5, 4.4), q2, CR); s.pared(M, rect(u0, u1, 4.4, he), qs, CR); pin(); pi2(); esquina(M, sg * c, -sg, .5, hb - .09)
        friso(M, u0, u1, hb, he - .06, [sg * u for u in (3.42, 4.63, 5.84, 7.05, 8.26, 9.47)], [sg * u for u in (4.02, 5.23, 6.44, 7.65, 8.86, 9.98)], ov)
        N, L = cara_((c, wS), (c, wR)) if sg > 0 else cara_((-c, wR), (-c, wS)); qs, pin = par_ventanas(N, L / 2, 4.93, 8.3); q2, pi2 = par_ventanas(N, L / 2, .75, 3.55, False, .55); s.pared(N, rect(0, L, -1.5, 4.4), q2, CR); s.pared(N, rect(0, L, 4.4, he), qs, CR); pin(); pi2(); esquina(N, 0, 1, .5, hb - .09); esquina(N, L, -1, .5, hb - .09)
        friso(N, 0, L, hb, he - .06, [L / 2 + 1.21 * k for k in (-3, -2, -1, 0, 1, 2, 3)], [L / 2 + 1.21 * k for k in (-3.55, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.55)], ov, False)
        T = Marco(F(0, 0, wR), -F.ex, F.ey, -F.ez); u0, u1 = sorted((-sg * a, -sg * c)); qs, pin = par_ventanas(T, -sg * 6.08, 5.4, 8.3); s.pared(T, rect(u0, u1, 3.0, he), qs, CR); pin(); esquina(T, -sg * c, sg, 3.7, hb - .09); friso(T, u0, u1, hb, he - .06, [-sg * u for u in (4.63, 5.84, 7.05, 8.26, 9.47)], [-sg * u for u in (4.02, 5.23, 6.44, 7.65, 8.86, 9.98)], ov, False)
        for u, w, d1, d2 in ((c, wS, 1, 1), (c, wR, 1, -1)): s.barra(F(sg * u, hb + .1, w), F(sg * (u + ov - .1), he - .1, w + d2 * (ov - .1)), .13, MO)
        # cubierta a tres aguas con quiebro en el alero
        P = lambda u, y, w: F(sg * u, y, w); cc = lambda q, t=TA, cap=PLANA: s.cara(q if sg > 0 else q[::-1], t, cap); cu = C0 - k_
        RD, RE = P(0, hw, wc), P(pw_, hw, wc); K1, K2 = P(cu, yk, wf - k_), P(cu, yk, wb + k_); E1, E2 = P(C0, he, wf), P(C0, he, wb)
        cc([P(a, yk, wf - k_), K1, RE, RD]); cc([P(a, he, wf), E1, K1, P(a, yk, wf - k_)]); cc([K1, K2, RE]); cc([E1, E2, K2, K1]); cc([K2, P(a, yk, wb + k_), RD, RE]); cc([E2, P(a, he, wb), P(a, yk, wb + k_), K2])
        s.barra(RD, RE, .19, '#c08060', lados=6); [s.barra(x, y, .18, '#bd7452', lados=6) for x, y in ((RE, K1), (K1, E1), (RE, K2), (K2, E2))]
        # tablero del alero, frentes y boquillas
        for q in ([P(a, he - .06, wS), P(c, he - .06, wS), P(C0, he - .06, wf), P(a, he - .06, wf)], [P(c, he - .06, wS), P(c, he - .06, wR), P(C0, he - .06, wb), P(C0, he - .06, wf)], [P(c, he - .06, wR), P(a, he - .06, wR), P(a, he - .06, wb), P(C0, he - .06, wb)]): cc(q, '#2b2019', TABLA)
        for x, y, d in ((P(bo - .6, he, wf), E1, -F.ez), (E1, E2, -F.ex * sg), (E2, P(bo - .6, he, wb), F.ez)):
            s.barra(x - (0, .1, 0), y - (0, .1, 0), .15, MO); s.barra(x + (0, .02, 0), y + (0, .02, 0), .1, TA)
        buhardilla(F.mover(sg * 6.4, 0, wf - k_ + .4), yk - .13, (hw - yk) / (wf - k_ - wc)); Z = Marco(P(cu + .4, 0, wc), -F.ez * sg, F.ey, F.ex * sg); buhardilla(Z, yk - .13, (hw - yk) / (cu - pw_))
        pinaculo(P(pw_ - .1, hw, wc))
    pinaculo(F(0, hr, -.1)); pinaculo(F(0, hr, wc + .2))
    # ------------------------------------------------ anexo bajo de teja y cuerpos de servicio
    ua, wA, wZ, ha = 14.2, -18.5, -44.3, 3.55; an = [(ua, wA), (ua, wZ), (-ua, wZ), (-ua, wA)]
    for i, (A, B) in enumerate(zip(an, an[1:])):
        M, L = cara_(A, B); n = int(L // 4.6); vs = [rect(L * (j + .5) / n - .5, L * (j + .5) / n + .5, .95, 2.45) for j in range(n)]; s.pared(M, rect(0, L, -1.5, ha), vs, CR); [(s.jambas(M, q, .2, LA, LADRILLO), s.caja(M, q[0][0] - .16, q[1][0] + .16, 2.45, 2.75, 0, .05, LA, LADRILLO, 't'), s.fondo(M, q, -.18, '#3b4343', VIDRIO, luz=.3), s.caja(M, q[0][0] + .47, q[0][0] + .53, .95, 2.45, -.18, -.12, '#59402f', LISO, 'tab')) for q in vs]; esquina(M, 0, 1, .4, ha, .45, .18); esquina(M, L, -1, .4, ha, .45, .18)
    M, L = cara_(an[3], an[0]); s.pared(M, [(0, 3.0), (L, 3.0), (L, ha), (L / 2, 6.0), (0, ha)], [], CR); ue, hd, wq = ua + .35, ha - .05, wZ + 3.4
    for sg in (-1, 1): q = [F(sg * ue, hd, wA + .3), F(sg * ue, hd, wZ - .35), F(0, 6.1, wq), F(0, 6.1, wA + .3)]; s.cara(q if sg > 0 else q[::-1], '#c07c58', PLANA); s.barra(q[0] - (0, .05, 0), q[1] - (0, .05, 0), .13, '#a5684a'); s.barra(q[1], q[2], .18, '#b56a4a', lados=6); s.barra(F(sg * ue, hd + .08, wA + .15), F(0, 6.2, wA + .15), .3, '#efe6d3')
    s.cara([F(ue, hd, wZ - .35), F(-ue, hd, wZ - .35), F(0, 6.1, wq)], '#a5674a', PLANA); s.barra(F(0, 6.12, wA), F(0, 6.12, wq), .22, '#d9a37c', lados=6); s.cara([F(ue, hd - .02, wA + .3), F(-ue, hd - .02, wA + .3), F(-ue, hd - .02, wZ - .35), F(ue, hd - .02, wZ - .35)], '#7d6350', LISO)
    for sg in (-1, 1):
        ci = [(sg * a, wR), (sg * ua, wR), (sg * ua, wA)]; ci = ci if sg > 0 else ci[::-1]
        for A, B in zip(ci, ci[1:]): M, L = cara_(A, B); q = [rect(L - 2.5, L - 1.5, .95, 2.45) if sg > 0 else rect(1.5, 2.5, .95, 2.45)]; s.pared(M, rect(0, L, -1.5, 4.25), q, CR); [(s.jambas(M, x, .2, LA, LADRILLO), s.fondo(M, x, -.18, '#3b4343', VIDRIO, luz=.3)) for x in q]
        q = [F(sg * u, 3.75, w) for u, w in ((a, wR), (ua, wR), (ua, wA), (a, wA))]; s.cara(q if sg > 0 else q[::-1], '#c98f78', MARMOL); s.barrido(SUELO(4.2), [(p[0], -p[1]) for p in (XZ(*x) for x in ci)], [(-.3, -.45), (-.3, .08), (.05, .08), (.05, 0)][::-1], '#efe6d3', ENLUCIDO)
    # ------------------------------------------------ terraza delantera con peto, pilares y macetones
    ut, wt, yt, yp = 13.9, 4.6, .3, .95
    s.cara([F(-ut, yt, wt), F(ut, yt, wt), F(ut, yt, wR), F(-ut, yt, wR)], '#cdb08a', MARMOL)
    def mata(p, n=20):
        for i in range(n):
            t, q, l = i * 2.4 + s.rnd.uniform(-.3, .3), s.rnd.uniform(.25, 1.35), s.rnd.uniform(.45, .75); d = np.array([math.cos(t) * math.cos(q), math.sin(q), math.sin(t) * math.cos(q)]); g = np.array([-math.sin(t), 0, math.cos(t)]) * l * .26; o_ = np.array([0, s.rnd.uniform(0, .12), 0]); q = [p + o_, p + o_ + d * l * .6 - g, p + o_ + d * l - (0, l * .12, 0), p + o_ + d * l * .6 + g]; k = s.rnd.choice(['#4c6b33', '#3c5a2b', '#5f7f3d']); s.cara(q, k, LISO); s.cara(q[::-1], k, LISO)
    def pilar(u, w, h=1.75, maceta=True):
        M = F.mover(u, 0, w); s.caja(M, -.3, .3, -1.5, h, -.3, .3, LO, LADRILLO, 'ab'); s.caja(M, -.37, .37, h, h + .12, -.37, .37, LA, LADRILLO)
        if maceta: s.rug = .3; s.torno(M(0, h + .12, 0), [(.16, 0), (.3, .22), (.31, .4), (.22, .52), (.27, .58), (.2, .56)], '#24443a', LISO, 7); s.rug = None; mata(M(0, h + .6, 0))
    tr = [((-ut, wt), (-1.9, wt)), ((1.9, wt), (ut, wt)), ((ut, wt), (ut, wR)), ((-ut, wR), (-ut, wt))]
    for A, B in tr:
        M, L = cara_(A, B); s.caja(M, 0, L, -1.5, yp - .08, -.28, 0, '#ead7ae', ENLUCIDO, 'ab'); s.caja(M, 0, L, yp - .08, yp, -.33, .05, '#e8dccb', MARMOL); baranda(M, .3, L - .3, yp + .06, yp + .72, -.14, 0, '#4c4240', .5, .035, False)
    for u, w, m in ((-1.9, wt, 1), (1.9, wt, 1), (-ut, wt, 1), (ut, wt, 1), (-7.9, wt, 0), (7.9, wt, 0), (ut, -4.4, 0), (-ut, -4.4, 0)): pilar(u, w - .14 if abs(w - wt) < .1 else w, 1.75, m)
    s.caja(F, -1.6, 1.6, -1.5, .15, wt - .3, wt + .35, '#c9bba3', MARMOL, 'at'); s.caja(F, -1.6, 1.6, .15, yt, wt - .6, wt, '#c9bba3', MARMOL, 'at')
    q = [XZ(*p) for p in ((-c, wR), (-c, wS), (-a, wS), (-a, 0), (a, 0), (a, wS), (c, wS), (c, wR))]; s.zoc(q[:4], .72, PI, e=.06); s.zoc(q[4:], .72, PI, e=.06); s.zoc([XZ(ua, wR), XZ(ua, wZ), XZ(-ua, wZ), XZ(-ua, wR)], .5, PI, e=.05)
    s.extra['apoyo'] = [list(map(float, XZ(0, wt + 1))), list(map(float, XZ(0, -8)))]
