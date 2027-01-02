"""Las dos plantas de residuos donde descarga el camión: El Gorguel (Cartagena) y el Centro de Gestión de Residuos de San Javier.

Planta y cubiertas, medidas en la ortofoto PNOA; altura de las naves, en el LIDAR del IGN (docs/PUEBLOS.md). El número y el sitio de
las puertas, el color de la chapa de fachada y el interior son una estimación: no hay foto libre a pie de calle.
"""
from lugares import *

def nave(s, P, h, hc, chapa='#cfd2d0', techo='#d5d8d6', puertas=(), eje=0, sube=1.1, baja=6.0, claros=0, placas=()):
    """Nave de chapa. P: cuatro esquinas (x, z) en sentido horario vistas desde arriba; h: alero; hc: cumbrera; eje 0: cumbrera paralela
    a P0-P1, 1: a P1-P2. puertas: [(lado, u0, u1, alto)], con u desde la izquierda del lado visto desde fuera; baja: cuánto sigue el muro bajo cero."""
    P = [np.array(p, float) - s.ancla for p in P]; C = sum(P) / 4
    for k in range(4):
        b, a = P[k], P[(k + 1) % 4]   # de izquierda a derecha visto desde fuera
        M = fachada(a, b); w = largo(a, b); testero = (k % 2 == 1) == (eje == 0)
        if M.ez @ (M(w / 2, 0, 1) - (C[0], 0, C[1])) < 0: M = fachada(b, a)
        Q = [(u0, 0, u1, alto) for l, u0, u1, alto in puertas if l == k]; H = [rect(u0, u1, v0, v1) for u0, v0, u1, v1 in Q]
        cont = [(0, sube), (w, sube), (w, h)] + ([(w / 2, hc)] if testero else []) + [(0, h)]
        if Q:   # el zócalo se corta en las puertas
            cont = [(0, 0), (w, 0), (w, h)] + ([(w / 2, hc)] if testero else []) + [(0, h)]; cont = cont
            H = [[(u0, .02), (u1, .02), (u1, v1), (u0, v1)] for u0, _, u1, v1 in Q]
        s.pared(M, cont, H, chapa, LISO)
        x = 0
        for u0, _, u1, _ in sorted(Q) + [(w, 0, w, 0)]:
            if u0 - x > .05: s.caja(M, x, u0, 0, sube, 0, .14, '#9a968d', ENLUCIDO, 'ta')
            x = u1
        s.caja(M, 0, w, -baja, 0, -.3, .16, '#8f8b82', ENLUCIDO, 'ta')
        libre = lambda u, v: not any(a - .1 < u < b + .1 and v < t for a, _, b, t in Q)
        f, s.fino = s.fino, True
        m = int(w / 1.3); osc = tuple(int(x * .93) for x in hexa(chapa))
        for i in range(1, m):   # paneles de chapa: tono alterno y sin relieve, que de lejos haría aguas
            u = i * w / m; y1 = h + ((hc - h) * (1 - abs(2 * u / w - 1)) if testero else 0) - .05; y0 = sube if libre(u, 1) else next(t for a, _, b, t in Q if a - .1 < u < b + .1) + .25
            s.cara([M(u - .3, y0, .012), M(u + .3, y0, .012), M(u + .3, y1, .012), M(u - .3, y1, .012)], osc, LISO)
        s.fino = f
        for u in (0, w): s.caja(M, u - .12, u + .12, 0, h, -.05, .1, '#7f8784', LISO, 'ta')
        for u0, _, u1, t in Q:
            q = rect(u0, u1, .02, t); s.jambas(M, q, .35, '#a3a7a4', LISO, suelo=False)
            s.caja(M, u0, u1, 0, t, -13, -.35, '#4b4a46', ENLUCIDO, 'f', dentro=True); s.cara([M(u0, t - .05, -.4), M(u0, t - .05, -12), M(u1, t - .05, -12), M(u1, t - .05, -.4)], '#3a3b3a', LISO)
            for lado in (u0 - .28, u1): s.caja(M, lado, lado + .28, 0, t + .28, 0, .09, '#d9a51c', LISO, 't')
            s.caja(M, u0, u1, t, t + .28, 0, .09, '#d9a51c', LISO, 't')
            for j in range(3): s.caja(M, u0 + (u1 - u0) * (j + .5) / 3 - .5, u0 + (u1 - u0) * (j + .5) / 3 + .5, t - .2, t - .12, -5, -4.7, '#fff4dc', LISO, ''); s.F[-6:] = [(*g[:5], 1.0, *g[6:]) for g in s.F[-6:]]
            monton(s, M((u0 + u1) / 2, 0, -8.6), (u1 - u0) * .46, 2.3, 60)
            s.caja(M, (u0 + u1) / 2 - .5, (u0 + u1) / 2 + .5, t + .55, t + .8, .05, .5, '#3b3f40', LISO); s.cara([M((u0 + u1) / 2 - .45, t + .54, .08), M((u0 + u1) / 2 - .45, t + .54, .47), M((u0 + u1) / 2 + .45, t + .54, .47), M((u0 + u1) / 2 + .45, t + .54, .08)][::-1], '#fff4dc', LISO, luz=1.0)
    # cubierta a dos aguas, con canalón, cumbrera y lucernarios
    A = P if eje == 0 else P[1:] + P[:1]; a, b, c, d = A; v = .35; y = lambda p, q, t: p + (q - p) * t
    for (e0, e1), (o0, o1) in (((a, b), (d, c)), ((c, d), (b, a))):
        m0, m1 = (e0 + o0) / 2, (e1 + o1) / 2; L = largo(e0, e1); D = largo(e0, m0); k = lambda t, r, dy=0: np.array([*(y(e0, e1, t) * (1 - r) + y(m0, m1, t) * r), 0])[[0, 2, 1]] + (0, h + (hc - h) * r + .12 + dy, 0)
        r0 = -v / D; s.cara([k(0, r0), k(1, r0), k(1, 1), k(0, 1)][::-1], techo, LISO); s.cara([k(0, r0, -.16), k(1, r0, -.16), k(1, r0), k(0, r0)][::-1], '#8b918e', LISO); s.cara([k(0, r0, -.16), k(1, r0, -.16), k(1, 1, -.16), k(0, 1, -.16)], '#9fa3a0', LISO)
        f, s.fino = s.fino, True; n = int(L / 2.4); osc = tuple(int(x * .94) for x in hexa(techo))
        for i in range(1, n): t = i / n; g = .6 / L; s.cara([k(t - g, r0, .03), k(t + g, r0, .03), k(t + g, 1, .03), k(t - g, 1, .03)][::-1], osc, LISO)
        s.fino = f
        for i in range(claros): t = (i + .5) / claros; g = .55 / L; s.cara([k(t - g, .16, .07), k(t + g, .16, .07), k(t + g, .86, .07), k(t - g, .86, .07)][::-1], '#eef2f0', LISO, luz=.25)
        for (t0, t1, q0, q1, faldon) in placas:
            if faldon != (e0 is a): continue
            s.cara([k(t0, q0, .16), k(t1, q0, .16), k(t1, q1, .16), k(t0, q1, .16)][::-1], '#121a30', VIDRIO)
            f, s.fino = s.fino, True; nx, ny = max(2, int((t1 - t0) * L / 1.1)), max(2, int((q1 - q0) * D / 1.8))
            for i in range(nx + 1): t = t0 + (t1 - t0) * i / nx; g = .025 / L; s.cara([k(t - g, q0, .18), k(t + g, q0, .18), k(t + g, q1, .18), k(t - g, q1, .18)][::-1], '#aab0b4', LISO)
            for i in range(ny + 1): r = q0 + (q1 - q0) * i / ny; g = .025 / D; s.cara([k(t0, r - g, .18), k(t1, r - g, .18), k(t1, r + g, .18), k(t0, r + g, .18)][::-1], '#aab0b4', LISO)
            s.fino = f
    m0, m1 = (a + d) / 2, (b + c) / 2; s.barra((m0[0], hc + .14, m0[1]), (m1[0], hc + .14, m1[1]), .34, '#b9bdba', LISO)

TRAPOS = ['#d9d9d6', '#2f6fb0', '#c23a32', '#e0b52c', '#3b8a4c', '#1f1f20', '#e8e4da', '#8a5a36', '#7fb0cf', '#d98aa0', '#6a6a68', '#f2f2ef']
def monton(s, c, r, h, n, base='#5c564c', tonos=TRAPOS, trapo=.42, aplasta=.62):
    """Montón de residuos: bulto irregular con bolsas y trapos de colores encima."""
    R = s.rnd; c = np.array(c, float); fa = [R.uniform(0, 6.28) for _ in range(4)]; ro = lambda a: r * (1 + .12 * math.sin(2 * a + fa[0]) + .08 * math.sin(3 * a + fa[1]) + .05 * math.sin(7 * a + fa[2])); al = lambda a, t: h * (1 - t ** 1.5) * (1 + .1 * math.sin(3 * a + fa[3] + 5 * t))
    q = lambda a, t: c + (math.cos(a) * ro(a) * t, al(a, t) * (1 if t < 1 else 0) - (.3 if t >= 1 else 0), -math.sin(a) * ro(a) * t * aplasta); s.rug = .95
    s.rejilla([[q(2 * math.pi * i / 18, t) for t in (1, .86, .68, .48, .26, 0)] for i in range(18)], base, LISO, cerrada=True)
    for _ in range(n):
        a, t = R.uniform(0, 6.28), math.sqrt(R.random()) * .97; p = q(a, t); e = .05; nn = n_(np.cross(q(a + e, t) - q(a - e, t), q(a, max(0, t - e)) - q(a, min(1, t + e)))); nn = nn if nn[1] > 0 else -nn
        nn = n_(nn + np.array([R.uniform(-.5, .5), R.uniform(0, .4), R.uniform(-.5, .5)])); u = n_(np.cross(nn, (R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-1, 1)))); w = np.cross(nn, u); k = trapo * R.uniform(.5, 1.4); col = R.choice(tonos); p = p + nn * .03
        s.cara([p - u * k * .5 - w * k * R.uniform(.2, .5), p + u * k * .5 - w * k * R.uniform(.2, .5), p + u * k * R.uniform(.3, .5) + w * k * .4 + nn * k * .3, p - u * k * R.uniform(.3, .5) + w * k * .4 + nn * k * .15], col, LISO)
    s.rug = None

def base(s, x, z, **k): s.extra.pop('edificio', None); s.ancla = np.array([x, z], float); s.extra |= dict(mugre=[.62, .57, .5], foco=.5) | k

@obra('planta_gorguel_nave', 546)
def gorguel_grande(s):
    """La nave mayor, de 95 por 75 m: cubierta blanca a dos aguas con la cumbrera a lo largo y tres tramos de lucernarios. No está en el LIDAR (es posterior): se le da la altura de la de al lado."""
    base(s, -2552, 13081, apoyo=[[-28, 47], [-50, 0]])
    P = [(-2605, 13049.5), (-2511, 13036), (-2497, 13110), (-2593, 13127)]
    nave(s, P, 11, 14, '#dfe1de', '#e6e8e6', [(3, 26, 33, 7), (2, 12, 19, 7), (2, 40, 47, 7)], claros=9, baja=9)

@obra('planta_gorguel', 546)
def gorguel(s):
    """Nave de tratamiento del norte (12 m en el LIDAR); sus puertas dan al patio de descarga."""
    s.ancla = np.array([-2540., 13186.]); s.extra |= dict(mugre=[.62, .57, .5], foco=.5, apoyo=[[-40, -41]])
    nave(s, [(-2595.5, 13147.1), (-2517.8, 13134.4), (-2511.3, 13175.5), (-2588.7, 13188.5)], 12, 14, '#c6c8c4', '#b9bbb6', [(0, 58, 65, 6.5), (0, 30, 37, 6.5)], claros=6, baja=9)

@obra('planta_gorguel_sur', 546)
def gorguel_sur(s):
    """Nave del sur, con dos campos de placas solares sobre la cubierta."""
    base(s, -2516, 13206, apoyo=[[-25, 4]])
    nave(s, [(-2546.9, 13181.6), (-2495.5, 13172.6), (-2485.8, 13230.6), (-2537.4, 13239)], 9, 11, '#d2d1cb', '#dad9d3', eje=1, baja=12, placas=[(.06, .62, .18, .5, True), (.06, .62, .18, .5, False)])

@obra('planta_gorguel_taller', 547)
def taller_g(s):
    s.ancla = np.array([-2575.5, 13221.]); s.extra.pop('edificio', None); s.extra |= dict(mugre=[.62, .57, .5], foco=.5, apoyo=[[8, 0]])
    nave(s, [(-2585, 13206.5), (-2569.5, 13203), (-2565.5, 13236), (-2580.5, 13238.5)], 6, 7.2, '#d6d7d2', '#e2e3df', [(3, 12, 17, 4.6)], eje=1, baja=5)

@obra('planta_gorguel_deposito', 547)
def deposito(s):
    """Nave pequeña de cubierta verde: 7 m en el LIDAR, no los 13 del catastro."""
    s.ancla = np.array([-2607.5, 13200.8]); s.extra |= dict(mugre=[.62, .57, .5], foco=.5, apoyo=[[0, 8]])
    nave(s, [(-2615.8, 13193), (-2599.8, 13192.4), (-2599.2, 13208.6), (-2615.2, 13209.2)], 6, 7.2, '#c9cbbf', '#5d8468', [(2, 5, 10, 4.5)], baja=6)

@obra('planta_sanjavier', 69942)
def nave_sj(s):
    """Nave de clasificación: 55 por 24 m y 9 m de alto en el LIDAR."""
    s.ancla = np.array([-2751., -15711.5]); s.extra |= dict(mugre=[.62, .57, .5], foco=.5, apoyo=[[13, -14]])
    nave(s, [(-2759.9, -15739.6), (-2724.1, -15699.3), (-2742.2, -15683.4), (-2778.4, -15724)], 8, 9.6, '#cdd0ce', '#d9dcda', [(0, 8, 14, 6), (0, 22, 28, 6), (0, 38, 44, 6)], claros=7, baja=5)

@obra('planta_sanjavier_oficina', 69941)
def oficina_sj(s):
    s.ancla = np.array([-2757.5, -15765.]); s.extra |= dict(mugre=[.66, .6, .52], foco=.5, apoyo=[[0, -8]])
    nave(s, [(-2747.5, -15779.4), (-2741.3, -15773.4), (-2766.5, -15746.6), (-2772.7, -15752.8)], 4.2, 5.2, '#d9d5c8', '#dcdedb', [(1, 5, 9, 3.2), (1, 20, 24, 3.2)], eje=1, baja=4)

@obra('planta_sanjavier_control', 69942)
def control_sj(s):
    """Entrada: caseta de control blanca de cubierta plana, casa de tejado rojo al lado, rótulo y la carpa blanca junto a la báscula."""
    base(s, -2650, -15680, apoyo=[[12, 18]])
    def bloque(P, h, tinte, huecos):
        P = [np.array(p, float) - s.ancla for p in P]; C = sum(P) / 4
        for k in range(4):
            a, b = P[(k + 1) % 4], P[k]; M = fachada(a, b); w = largo(a, b)
            if M.ez @ (M(w / 2, 0, 1) - (C[0], 0, C[1])) < 0: M = fachada(b, a)
            H = [rect(u0 * w, u1 * w, v0, v1) for l, u0, u1, v0, v1 in huecos if l == k]; s.pared(M, rect(0, w, -4, h), H, tinte)
            for q in H: s.hueco(M, q, .14, .07, .03, '#e9e7e0', '#8f9698', luz=.5)
        return P
    P = bloque([(-2643.5, -15668), (-2637.5, -15671), (-2630, -15656.5), (-2636, -15653.5)], 3.2, '#e8e6df', [(3, .1, .3, 1, 2.2), (3, .4, .52, .05, 2.2), (3, .62, .88, 1, 2.2), (0, .2, .8, 1, 2.2), (1, .2, .45, 1, 2.2), (1, .6, .85, 1, 2.2)])
    s.cara([(p[0], 3.1, p[1]) for p in P][::-1], '#b9b5aa', ENLUCIDO); c = [(p[0], -p[1]) for p in P]; s.barrido(SUELO(3.0), c[::-1], [(0, 0), (.12, .05), (.12, .4), (-.15, .4), (-.15, 0)], '#dcd9cf', cerrado=True)
    P = bloque([(-2634.5, -15652), (-2625.5, -15655), (-2622, -15645), (-2631, -15642)], 2.8, '#d9c9a8', [(0, .15, .35, 1, 2.1), (0, .6, .8, 1, 2.1), (3, .3, .6, 1, 2.1)])
    m = sum(P) / 4; E = [m + (p - m) * 1.1 for p in P]
    for k in range(4):   # cuatro aguas de teja
        a, b = E[k], E[(k + 1) % 4]; s.cara([(a[0], 2.75, a[1]), (b[0], 2.75, b[1]), (m[0], 4.3, m[1])][::-1], '#a4503a', TEJA)
    # carpa de lona en arco
    a, b = np.array([-2663.5, -15718.5]) - s.ancla, np.array([-2652., -15703.]) - s.ancla; t = n_(b - a); q = np.array([-t[1], t[0]]); G = []
    for i in range(7):
        p = a + (b - a) * i / 6; G.append([(p[0] + q[0] * 4.2 * math.cos(x), 1.6 + 3.6 * math.sin(x), p[1] + q[1] * 4.2 * math.cos(x)) for x in np.linspace(0, math.pi, 11)])
    s.rejilla(G, '#eceeec', LISO); s.rejilla(G[::-1], '#c9ccca', LISO)
    for g in G[::2]:
        for p in (g[0], g[-1]): s.barra((p[0], -3, p[2]), p, .14, '#8a8f90')
    M = fachada(np.array([-2624.5, -15662.]) - s.ancla, np.array([-2617., -15657.5]) - s.ancla)   # rótulo de la entrada
    for u in (.6, 8.1): s.barra(M(u, -4, 0), M(u, 3.3, 0), .12, '#7d8486')
    s.caja(M, 0, 8.7, 1.5, 3.3, -.05, .05, '#f2f3ef', LISO); s.caja(M, 0, 8.7, 1.5, 1.72, .05, .06, '#3b7f4a', LISO, 't')
    for i, (t, al) in enumerate((('CENTRO DE GESTIÓN DE RESIDUOS', .36), ('SAN JAVIER', .44))): s.texto(lambda x, y, i=i: M(4.35 + x, 2.72 - .68 * i + y, .065), t, al, '#26382c')

@obra('planta_gorguel_entrada', 545)
def entrada_g(s):
    """Oficinas de la planta y rótulo."""
    s.ancla = np.array([-2595.5, 13034.]); s.extra |= dict(mugre=[.66, .6, .52], foco=.5, apoyo=[[12, 0]]); P = [np.array(p) - s.ancla for p in ((-2611.6, 13027.5), (-2579., 13028.4), (-2579.3, 13040.4), (-2611.9, 13039.5))]
    for k in range(4):
        b, a = P[k], P[(k + 1) % 4]; M = fachada(a, b); w = largo(a, b)
        if M.ez @ (M(w / 2, 0, 1)) < 0: M = fachada(b, a)
        n = int(w / 4); H = [rect((i + .5) * w / n - .8, (i + .5) * w / n + .8, .9, 2.3) for i in range(n)]; s.pared(M, rect(0, w, -6, 4), H, '#ddd3bd')
        for q in H: s.hueco(M, q, .15, .08, .03, '#efeadf', '#7f8688', luz=.45)
    s.cara([(p[0], 3.85, p[1]) for p in P][::-1], '#8e6a55', ENLUCIDO); s.barrido(SUELO(3.7), [(p[0], -p[1]) for p in P][::-1], [(0, 0), (.1, .04), (.1, .5), (-.15, .5), (-.15, 0)], '#cfc4ac', cerrado=True)

@obra('planta_gorguel_balsas', 545)
def balsas(s):
    """Balsas de lixiviados: talud, borde de lámina negra y agua oscura."""
    base(s, -2697, 13172, apoyo=[[0, 0], [14, -14], [-16, 14]])
    for P in (((-2719, 13171), (-2701.5, 13163), (-2691.5, 13181), (-2706, 13195.5), (-2723, 13183)), ((-2697.5, 13160.5), (-2677.5, 13145.5), (-2670.5, 13151), (-2689, 13170))):
        P = [np.array(p, float) - s.ancla for p in P]; m = sum(P) / len(P); G = []
        for p in P:
            d = n_(p - m); G.append([(*(p + d * a), y) for a, y in ((3.2, -3), (.9, .75), (.0, .78), (-.15, .7), (-1.6, -.3), (-1.9, -.5))])
        G = [[(x, y, z) for x, z, y in g] for g in G]; n = len(G)
        for i in range(n):
            a, b = G[i], G[(i + 1) % n]
            for j in range(5): q = [a[j], b[j], b[j + 1], a[j + 1]]; u = np.cross(np.subtract(q[1], q[0]), np.subtract(q[3], q[0])); s.cara(q if u[1] > 0 else q[::-1], '#9c8f78' if j == 0 else '#17191a', ENLUCIDO if j == 0 else LISO)
        w = [(g[4][0], -.32, g[4][2]) for g in G]; u = np.cross(np.subtract(w[1], w[0]), np.subtract(w[2], w[0])); s.cara(w if u[1] > 0 else w[::-1], '#10201e', VIDRIO)

@obra('planta_gorguel_cartel', 545)
def cartel_g(s):
    base(s, -2655, 13012, apoyo=[[0, 0]]); M = fachada((-3.2, 2.4), (3.2, -2.4))
    for u in (.6, 7.4): s.barra(M(u, -2, 0), M(u, 3.2, 0), .12, '#7d8486')
    s.caja(M, 0, 8, 1.4, 3.2, -.05, .05, '#f2f3ef', LISO); s.caja(M, 0, 8, 1.4, 1.62, .05, .06, '#2f6fa0', LISO, 't')
    for i, (t, al) in enumerate((('PLANTA DE TRATAMIENTO', .4), ('EL GORGUEL', .46))): s.texto(lambda x, y, i=i: M(4 + x, 2.62 - .66 * i + y, .065), t, al, '#1f3340')
