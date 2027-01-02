"""San Pedro del Pinatar: lo que se ve en la avenida El Pilar. Situación y medidas de la ortofoto PNOA (0,1 m); alturas y alzados estimados."""
from lugares import *
from lugares_cartagena import cota
from lugares_lamanga import orden, up


@obra('sanpedro_parque', 35044)
def parque(s):
    """Parque Condesa Villar de Felices: bar redondo con setas naranjas, pérgola de madera, torretas de ladrillo y zona infantil."""
    O = s.ancla; W = lambda px, pz: np.array((5500 + px / 11.29, -14695 + pz / 11.29)) - O; yg = cota(*(W(560, 830) + O)) - cota(*O); r = s.rnd; s.extra |= dict(mugre=[.8, .74, .66], foco=1.0)
    aro = lambda c, R, n=20, a0=0., a1=2 * math.pi: [c + R * np.array((math.cos(a0 + (a1 - a0) * k / n), math.sin(a0 + (a1 - a0) * k / n))) for k in range(n + (a1 - a0 < 6.2))]
    # bar: cuerpo redondo con cubierta rojiza de peto claro y barra abierta hacia las setas
    c = W(398, 720); R = 5.3; P = orden(aro(c, R, 24)); h = 3.5
    for k, (a, b) in enumerate(zip(P, P[1:] + P[:1])):
        M = fachada(a, b, yg); l = largo(a, b); m = (a + b) / 2 - c; abierto = m[0] > .2 * R
        q = rect(.08, l - .08, 1.05 if abierto else .9, 2.7)
        if abierto or k % 3 == 0: s.jambas(M, q, .3, '#8a5a3c'); s.fondo(M, q, -.3, '#3a3128' if abierto else cristal(s), VIDRIO, luz=.7); s.pared(M, rect(0, l, -.6, h), [q], '#c9a98a', ENLUCIDO)
        else: s.pared(M, rect(0, l, -.6, h), [], '#c9a98a', ENLUCIDO)
        abierto and s.caja(M, 0, l, 1.0, 1.1, 0, .4, '#6b4a33', TABLA)
        s.caja(M, 0, l, h - .1, h + .35, -.3, .12, '#dccfb8', ENLUCIDO)
    s.cara([up(p, yg + h) for p in orden(aro(c, R - .3, 24))], '#8f5b4b', ENLUCIDO)
    # muro curvo encalado que separa el bar de la avenida
    Q = aro(c, 7.6, 16, math.radians(95), math.radians(255))
    for a, b in zip(Q, Q[1:]):
        for p, q in ((a, b), (b, a)): M = fachada(p, q, yg); s.caja(M, 0, largo(a, b), -.4, 1.5, -.12, .0, '#e9e3d6', ENLUCIDO, 'a')
    for (x, z), t in zip(((475, 648), (515, 665), (490, 706), (483, 748), (478, 795)), ('#d9a24e', '#b8683a', '#b8683a', '#d6953f', '#cf8638')):
        q = up(W(x, z), yg); s.torno(q, [(.3, 0), (.14, .15), (.12, 2.5), (.35, 2.75)], '#e6dfd0', LISO, 12); s.torno(q, [(.35, 2.75), (1.95, 2.95), (2.0, 3.02), (1.6, 3.2), (.8, 3.38), (0, 3.45)], t, LISO, 22)
    # pérgola: dos filas de pies y cubierta de tablas
    a, b = W(660, 765), W(475, 935); d = (b - a) / np.hypot(*(b - a)); n = np.array((-d[1], d[0])); L = float(np.hypot(*(b - a))); w = 1.85; hp = 3.0
    for e in (-w, w):
        s.barra(up(a + n * e, yg + hp), up(b + n * e, yg + hp), .2, '#8a6a48'); [s.barra(up(a + d * u + n * e, yg - .3), up(a + d * u + n * e, yg + hp), .18, '#8a6a48') for u in np.linspace(.3, L - .3, 8)]
    for u in np.arange(0, L, .42): s.barra(up(a + d * u - n * (w + .45), yg + hp + .14), up(a + d * u + n * (w + .45), yg + hp + .14), .15, r.choice(('#b08f63', '#a88659', '#b9986c')))
    # torretas de ladrillo con banco corrido
    for x, z in ((935, 215), (893, 965), (603, 1172), (135, 955)):
        q = up(W(x, z), yg); s.torno(q, [(2.15, -.3), (2.15, .42), (2.2, .46), (1.75, .46), (1.75, 0)], '#9a7763', LADRILLO, 20); s.torno(q, [(.95, 0), (.9, 1.9), (.72, 2.0), (.62, 3.0), (.8, 3.1), (.8, 3.25), (.5, 3.7), (.12, 4.1), (0, 4.15)], '#b3947a', ENLUCIDO, 16)
    # zona infantil: torre con tobogán, columpio y dos muelles sobre el caucho
    M = Marco(up(W(915, 430), yg), (.9, 0, .43), (0, 1, 0), (-.43, 0, .9)); pie = '#3d6fa3'
    for u in (-.8, .8):
        for v in (-.8, .8): s.barra(M(u, 0, v), M(u, 2.9, v), .1, pie)
    s.caja(M, -.85, .85, 1.3, 1.4, -.85, .85, '#4a4f55', LISO); [s.caja(M, -.85, .85, 1.45, 2.05, w_, w_ + .05, t, LISO) for w_, t in ((-.85, '#d8b53a'), (.8, '#c2452f'))]; K = [M(-1.05, 2.9, -1.05), M(1.05, 2.9, -1.05), M(1.05, 2.9, 1.05), M(-1.05, 2.9, 1.05)]; T_ = M(0, 3.6, 0)
    for p, q in zip(K, K[1:] + K[:1]): s.cara([q, p, T_], '#c2452f', LISO); s.cara([p, q, T_], '#8f3323', LISO)
    s.cara([M(.85, 1.35, -.35), M(.85, 1.35, .35), M(3.2, .25, .35), M(3.2, .25, -.35)], '#e0b93f', LISO); s.cara([M(3.2, .25, -.35), M(3.2, .25, .35), M(.85, 1.35, .35), M(.85, 1.35, -.35)], '#b8932c', LISO); [s.barra(M(.85, 1.5, e), M(3.2, .4, e), .08, '#e0b93f') for e in (-.37, .37)]
    M = Marco(up(W(965, 440), yg), (.6, 0, .8), (0, 1, 0), (-.8, 0, .6)); s.barra(M(-1.9, 2.2, 0), M(1.9, 2.2, 0), .1, '#c2452f'); [s.barra(M(u, 2.2, 0), M(u, 0, e), .09, '#c2452f') for u in (-1.9, 1.9) for e in (-.9, .9)]
    for u in (-.8, .8): [s.barra(M(u + e, 2.2, 0), M(u + e, .5, 0), .02, '#8c8f92') for e in (-.2, .2)]; s.caja(M, u - .24, u + .24, .46, .5, -.1, .1, '#22262a', LISO)
