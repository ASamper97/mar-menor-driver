"""Torre-Pacheco: Ayuntamiento nuevo, antigua Casa Consistorial, Centro de Artes Escénicas, medianera de los murales y arco de la iglesia vieja.
Medidas sacadas de las fotos (resección de cámara sobre la huella del catastro). Fuentes, datos y estimaciones: docs/pueblos/torrepacheco.md"""
from lugares import *

TOLDO, CREMA = '#e8c558', '#ece8dc'

def rayas(s, M, u0, u1, ys, t, g=.03, w=.012, huecos=()):
    """Juntas horizontales; se cortan en los huecos (u0, u1, v0, v1)."""
    f, s.fino = s.fino, True
    for y in ys:
        a = u0
        for h0, h1 in sorted((h[0], h[1]) for h in huecos if h[2] < y < h[3]) + [(u1, u1)]:
            if h0 - a > .05: s.cara([M(a, y - g / 2, w), M(h0, y - g / 2, w), M(h0, y + g / 2, w), M(a, y + g / 2, w)], t, LISO)
            a = max(a, h1)
    s.fino = f

def aplacado(s, M, u0, u1, v0, v1, alto, ancho, t, huecos=(), g=.028, w=.012):
    """Despiece de aplacado con las juntas verticales a mata junta."""
    ys = np.arange(v0 + alto, v1 - .05, alto); rayas(s, M, u0, u1, ys, t, g, w, huecos); f, s.fino = s.fino, True
    for j, y in enumerate(np.arange(v0, v1 - .05, alto)):
        y1 = min(y + alto, v1)
        for u in np.arange(u0 + ancho * [.5, 1, .25, .75][j % 4], u1 - .1, ancho):
            if not any(h[0] - .02 < u < h[1] + .02 and h[2] < y1 - .02 and h[3] > y + .02 for h in huecos): s.cara([M(u - g / 2, y, w), M(u + g / 2, y, w), M(u + g / 2, y1, w), M(u - g / 2, y1, w)], t, LISO)
    s.fino = f

def muro_cortina(s, M, u0, u1, v0, v1, paso, alto, vidrio, junta, w=0.0, bandas=(), luz=.18, g=.06, rug=.2, solape=.05):
    """Paño de vidrio con su retícula; bandas: (v0, v1, color) de vidrio más oscuro."""
    vs = sorted({v0, v1, *(b for q in bandas for b in q[:2])}); s.rug = rug
    for a, b in zip(vs, vs[1:]):
        q = next((q for q in bandas if q[0] <= a < q[1]), None); s.cara([M(u0, a, w), M(u1, a, w), M(u1, b, w), M(u0, b, w)], q[2] if q else vidrio, LISO, luz=luz * (2 if q else 1))
    s.rug = None; n = max(1, round((u1 - u0) / paso))
    for k in range(n + 1): u = u0 + (u1 - u0) * k / n; s.caja(M, u - g / 2, u + g / 2, v0, v1, w, w + solape, junta, LISO, 'tab')
    f, s.fino = s.fino, True
    for v in np.arange(v0, v1 + .01, alto): s.caja(M, u0, u1, v - g / 2, v + g / 2, w, w + solape * .8, junta, LISO, 'tid')
    s.fino = f

def bandera(s, b, alto, color, d):
    b = np.asarray(b, float); s.barra(b, b + (0, alto, 0), .09, '#e6e7e8', lados=6, g2=.06); s.torno(b + (0, alto, 0), [(0, -.05), (.07, 0), (.07, .07), (0, .13)], '#d5d7d8', LISO, 6)
    L, H = 1.7, 1.1; d = np.array([d[0], 0, d[1]], float); q = np.cross(d, (0, 1, 0)); nx, ny = 7, 6; s.rug = .8   # caída, como en las fotos
    P = lambda i, j: b + (0, alto - .12 - H * j / ny - .75 * (i / nx) ** 1.2, 0) + d * L * .62 * i / nx + q * .16 * math.sin(i * 1.35 + j * .22) * min(1, i / 2)
    for i in range(nx):
        for j in range(ny): c = color((i + .5) / nx, (j + .5) / ny); r = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)]; s.cara(r, c, LISO); s.cara(r[::-1], c, LISO)
    s.rug = None
RO, GU = '#b3202a', '#e0a81e'
ESP = lambda x, y: GU if .25 < y < .75 else RO
MUR = lambda x, y: '#a8202e'
PAC = lambda x, y: '#2f63a8' if y < .5 else '#b3202a'
EUR = lambda x, y: '#26377e'

def vela(s, E, tinte, curva=.16, n=8, panza=.05):
    """Toldo tensado entre cuatro esquinas [(x, y, z)…], con los bordes metidos hacia dentro; se ve por las dos caras."""
    E = [np.array(e, float) for e in E]; c = sum(E) / 4; G = []
    for i in range(n + 1):
        a = i / n; f = []
        for j in range(n + 1):
            b = j / n; p = (E[0] * (1 - a) + E[1] * a) * (1 - b) + (E[3] * (1 - a) + E[2] * a) * b; k = curva * (4 * b * (1 - b)) * (abs(2 * a - 1)) ** 1.0; lado = (E[0] * (1 - b) + E[3] * b) * .5 + (E[1] * (1 - b) + E[2] * b) * .5
            k2 = curva * .45 * (4 * a * (1 - a)) * abs(2 * b - 1); eje = (E[0] * (1 - a) + E[1] * a) * .5 + (E[3] * (1 - a) + E[2] * a) * .5
            q = p + (lado - p) * k * 1.6 + (eje - p) * k2; q[1] = p[1] - panza * 4 * a * (1 - a) * 4 * b * (1 - b) * 10 * .5; f.append(q)
        G.append(f)
    s.rug = .85; G = np.array(G); s.rejilla(G, tinte, LISO); s.rejilla(G[::-1], tinte, LISO); s.rug = None

def toldillo(s, c, giro, k=1.0, alto=(3.0, 3.1, 4.7)):
    """Vela triangular amarilla sobre tres postes blancos, como las seis de la plaza."""
    c = np.array([c[0], 0, c[1]], float); R = 3.7 * k; V = [c + (R * math.cos(giro + 2.094 * i), alto[i], R * math.sin(giro + 2.094 * i)) for i in range(3)]; m = sum(V) / 3 - (0, .25, 0); n = 6; B = []
    for i in range(3):
        a, b = V[i], V[(i + 1) % 3]
        for j in range(n): t = j / n; B.append(a + (b - a) * t + (m - (a + b) / 2) * (4 * t * (1 - t)) * .42)
    s.rug = .85
    for i in range(len(B)): t = [m, B[(i + 1) % len(B)], B[i]]; s.cara(t, TOLDO, LISO); s.cara(t[::-1], TOLDO, LISO)
    s.rug = None
    for v in V: o = n_((v - c) * (1, 0, 1)); s.barra(v + o * .35 - (0, v[1], 0), v + (0, .15, 0) + o * .12, .11, '#e9e9e6', lados=6)

def area(P): P = np.asarray(P, float); x, y = P.T; return float(np.dot(x, np.roll(y, -1)) - np.dot(np.roll(x, -1), y)) / 2
def dentro_de(P, q):
    """Punto dentro del polígono (paridad de cortes)."""
    x, y = q; c = False
    for (x0, y0), (x1, y1) in zip(P, [*P[1:], P[0]]):
        if (y0 > y) != (y1 > y) and x < (x1 - x0) * (y - y0) / (y1 - y0) + x0: c = not c
    return c
def triangula(polis):
    """Triángulos (antihorarios) de una mancha de polígonos que pueden cruzarse: todas sus aristas son aristas de la malla."""
    V, E = [], []
    for r in polis: b = len(V); V += [Vector((float(p[0]), float(p[1]))) for p in r]; E += [(b + i, b + (i + 1) % len(r)) for i in range(len(r))]
    vs, _, fs, *_ = geometry.delaunay_2d_cdt(V, E, [], 0, 1e-4)
    for f in fs:
        p = [vs[i] for i in f]
        if (p[1] - p[0]).cross(p[2] - p[0]) < 0: p.reverse()
        yield p, (sum(q[0] for q in p) / 3, sum(q[1] for q in p) / 3)

def poligonos(s, M, piezas, tapa, w, capa=ENLUCIDO):
    """Pinta manchas de abajo arriba en un solo plano: cada triángulo toma el color de la de encima, así no parpadean."""
    piezas = [(np.array(g, float), t) for g, t in piezas]; caja = [(g.min(0), g.max(0)) for g, _ in piezas]
    for p, c in triangula([g for g, _ in piezas] + [tapa]):
        if not dentro_de(tapa, c): continue
        for (g, t), (a, b) in zip(piezas[::-1], caja[::-1]):
            if a[0] <= c[0] <= b[0] and a[1] <= c[1] <= b[1] and dentro_de(g.tolist(), c): s.cara([M(*x, w) for x in p], t, capa, [tuple(x) for x in p]); break

# ================================================================ Ayuntamiento (Javier Martínez y equipo, 2011)
@obra('torrepacheco_ayto', 9956)
def ayuntamiento(s):
    C = s.ancla; s.extra |= dict(mugre=[.86, .86, .86], foco=.55, quita=[9957, 9958, 9959, 9960, 9358]); W2 = lambda x, z: np.array((x, z)) - C
    BL, JU, LA, LAJ, VI, VJ, VO = '#f1f2f3', '#d6d9dc', '#cdd0d4', '#a4a9ae', '#d3e8e1', '#aecac3', '#a9c8c4'
    F = fachada(W2(-8703.2, -4033.7), W2(-8720.0, -3987.3)); L, J, HB, HA, HV, WV = 49.35, 22.7, 10.05, 24.2, 23.2, -9.6
    # ------------------------------------------------ fachada a la plaza: pantalla blanca, zócalo de lamas y boca de entrada
    boca = (13.45, 33.0, -1.5, 3.2); s.pared(F, [(0, -1.5), (13.45, -1.5), (13.45, 3.2), (33.0, 3.2), (33.0, -1.5), (L, -1.5), (L, HA), (J, HA), (J, HB), (0, HB)], [], BL, LISO)
    aplacado(s, F, 0, J, 3.25, HB, .65, 1.9, JU); aplacado(s, F, J, L, 3.25, HA, .65, 1.9, JU, w=.012)
    for a, b in ((0, 13.45), (33.0, L)):
        s.cara([F(a, 0, .02), F(b, 0, .02), F(b, 3.22, .02), F(a, 3.22, .02)], LA if a < 1 else '#e4e6e9', LISO); rayas(s, F, a, b, np.arange(.14, 3.2, .16), LAJ if a < 1 else '#b9bdc2', .035, .03)
    s.caja(F, 13.45, 33.0, 0, 3.2, -3.0, 0, '#4a4d50', LISO, 'ft', dentro=True); R = F.mover(w=-2.4)
    s.cara([F(13.45, .02, 0), F(33.0, .02, 0), F(33.0, .02, -3), F(13.45, .02, -3)], '#8f8d88', LISO)
    s.cara([R(13.45, 0), R(23.9, 0), R(23.9, 3.2), R(13.45, 3.2)], '#d5d7d9', LISO); rayas(s, R, 13.45, 23.9, np.arange(.14, 3.2, .16), '#7d8286', .04)
    s.cara([R(23.9, 0), R(33.0, 0), R(33.0, 3.2), R(23.9, 3.2)], '#141a1c', VIDRIO, luz=.7)
    for u in (23.95, 25.6, 27.2, 28.8, 31.6, 32.95): s.caja(R, u - .04, u + .04, 0, 3.2, 0, .08, '#2a2d2f', LISO, 'tab')
    s.caja(R, 27.2, 28.8, 1.0, 1.06, .08, .14, '#b9bcbf', LISO, 't')
    # rótulo en vertical, letra sobre letra, y escudo
    t = 'Ayuntamiento de Torre-Pacheco'; paso = (23.2 - 4.7) / (len(t) - 1)
    for i, c in enumerate(t):
        if c != ' ': y = 22.75 - i * paso; s.texto(lambda a, b, y=y: F(47.9 + a, y + b, .05), c, .62 if c.isupper() or c in 'dtb' else .6, '#5b7698' if i < 20 else '#3c4a5e')
    E = F.mover(45.75, 21.0, .02); esc = [(-.62, .75), (-.62, -.35), (-.45, -.72), (0, -.95), (.45, -.72), (.62, -.35), (.62, .75)]; s.barrido(E, esc, [(0, 0), (0, .06), (-.09, .06), (-.09, 0)][::1], '#4c6a93', LISO, True); s.cara([E(*p, .02) for p in esc], '#8ba6c8', LISO)
    s.caja(E, -.32, .32, -.35, .3, .02, .05, '#5b7698', LISO, 't')
    for x in (-.5, -.25, 0, .25, .5): s.caja(E, x - .09, x + .09, .85, 1.2, 0, .06, '#5b7698', LISO, 't')
    s.caja(E, -.6, .6, .8, .93, 0, .06, '#5b7698', LISO, 't')
    # ------------------------------------------------ terraza sobre el ala baja y caja de vidrio
    s.cara([F(0, HB - .9, 0), F(J, HB - .9, 0), F(J, HB - .9, WV), F(0, HB - .9, WV)], '#a5a49f', LISO); s.caja(F, 0, J, HB - .9, HB, -.35, 0, BL, LISO, 'fa')
    s.barra(F(.3, HB + .75, -.3), F(J, HB + .75, -.3), .045, '#c3c7ca'); f, s.fino = s.fino, True; [s.barra(F(u, HB, -.3), F(u, HB + .75, -.3), .03, '#c3c7ca') for u in np.arange(.3, J, 1.6)]; s.fino = f
    N0 = fachada(F(1.3, 0, WV)[[0, 2]], F(0, 0, 0)[[0, 2]]); lado = fachada(F(0, 0, WV)[[0, 2]], F(0, 0, 0)[[0, 2]]); s.pared(lado, rect(0, -WV, -1.5, HB), [], BL, LISO); aplacado(s, lado, 0, -WV, 3.25, HB, .65, 1.9, JU); rayas(s, lado, 0, -WV, np.arange(.14, 3.2, .16), LAJ, .035, .02)
    ban = [(14.9, 16.1, VO), (19.05, 20.35, VO)]; G = F.mover(w=WV); muro_cortina(s, G, 1.3, J, HB - .9, HV, 1.95, 2.2, VI, VJ, bandas=ban)
    f, s.fino = s.fino, True
    for v0, v1 in ((14.95, 16.05), (19.1, 20.3)):   # oficinas tras el vidrio
        for k in range(4): u = 4.1 + k * 4.6; [s.cara([G(u + a, v0, .02), G(u + a + 1.75, v0, .02), G(u + a + 1.75, v1, .02), G(u + a, v1, .02)], '#8fb0ac', LISO, luz=.45) for a in (0, 1.95)]
        s.cara([G(2.0, v0, .02), G(3.1, v0, .02), G(3.1, v1, .02), G(2.0, v1, .02)], '#8fb0ac', LISO, luz=.45)
    s.fino = f
    D = Marco(F(J, 0, WV), -F.ez * -1, F.ey, -F.ex); muro_cortina(s, D, 0, -WV, HB - .9, HA, 1.95, 2.2, VI, VJ, bandas=ban)
    # ------------------------------------------------ resto del perímetro: testeros blancos y patios de vidrio (estimado, salvo planta)
    P = [W2(*p) for p in ((-8710.9, -4012.7), (-8720.0, -3987.3), (-8709.1, -3984.5), (-8704.0, -3998.7), (-8694.9, -3995.5), (-8699.7, -3982.2), (-8688.8, -3979.4), (-8684.5, -3991.7), (-8675.4, -3988.4), (-8679.5, -3977.0), (-8668.7, -3974.3), (-8664.9, -3984.6), (-8657.4, -3981.9), (-8658.4, -3993.6), (-8671.0, -3998.2), (-8663.4, -4019.3), (-8674.0, -4023.1), (-8681.6, -4002.1), (-8690.4, -4005.3), (-8682.8, -4026.3), (-8693.5, -4030.2), (-8701.1, -4009.2))]
    n = len(P); blanco = {1, 5, 9, 12, 13, 15, 19}
    for i in range(1, n - 2):
        a, b = P[i], P[(i + 1) % n]; M = fachada(a, b); l = largo(a, b); y0 = -1.5 if i in blanco | {6, 7, 8, 16, 17, 18} else 2.8; top = HA if i == 1 else HV
        if i in blanco:
            v = [(1.6, l - 1.6, q, q + 1.35) for q in (4.6, 8.6, 12.6, 16.6)]; s.pared(M, rect(0, l, y0, top), [rect(*q) for q in v], BL, LISO); aplacado(s, M, 0, l, 3.25, top, .65, 1.9, JU, v)
            if y0 < 0: rayas(s, M, 0, l, np.arange(.14, 3.2, .16), LAJ, .035, .02)
            for q in v: s.jambas(M, rect(*q), .3, '#d9dcdf', LISO); muro_cortina(s, M, *q, 1.3, 5, '#4a6a70', '#c9ccd0', w=-.28, luz=.35, rug=.12)
        else: muro_cortina(s, M, 0, l, max(y0, 0), HV - .7, 1.95, 2.2, VI, VJ, bandas=[(4.9, 6.2, VO), (9.0, 10.3, VO), (13.2, 14.5, VO), (17.4, 18.7, VO)], g=.07); s.pared(M, rect(0, l, HV - .7, HV), [], BL, LISO)
    up = lambda q, h: np.array([q[0], h, q[1]])
    # cubierta con lamas, antepechos y bajos de los patios
    s.cara([F(J, HV - .5, 0), F(L, HV - .5, 0), F(L, HV - .5, -10.6), F(J, HV - .5, -10.6)], '#77746f', LISO); s.caja(F, J, L, HV - .5, HA, -.45, 0, BL, LISO, 'fa')
    R_ = [(float(p[0]), float(p[1])) for p in P]
    for p, c in triangula([R_]):
        if dentro_de(R_, c): s.cara([up(q, HV - .45) for q in p[::-1]], '#8a8781', LISO)
    f, s.fino = s.fino, True
    for a, b, q, r in ((0, 1, 21, 3), (20, 19, 21, 18), (14, 15, 17, 16)):
        A_, B_, C_, D_ = (up(P[k], HV - .3) for k in (a, b, q, r)); m = int(np.linalg.norm(B_ - A_) / 1.5)
        for k in range(1, m): t = k / m; a_, c_ = A_ + (B_ - A_) * t, C_ + (D_ - C_) * t; s.barra(a_ + (c_ - a_) * .06, a_ + (c_ - a_) * .94, .28, '#cfcdc6')
    s.fino = f
    for poly_, h, c in ((((-8704.0, -3998.8), (-8709.1, -3984.5), (-8699.7, -3982.2), (-8694.9, -3995.5)), 3.6, '#5d6d69'), (((-8668.7, -3974.3), (-8656.4, -3971.2), (-8657.4, -3981.9), (-8664.9, -3984.7)), 4.4, '#cbbfa6'), (((-8660.5, -4018.3), (-8663.4, -4019.3), (-8671.1, -3998.2), (-8658.4, -3993.6)), 4.4, '#cbbfa6')):
        q = [W2(*p) for p in poly_]; s.cara([up(p, h) for p in q], c, LISO) if area(q) < 0 else s.cara([up(p, h) for p in q[::-1]], c, LISO)
    for a, b in (((-8709.1, -3984.5), (-8699.7, -3982.2)), ((-8668.7, -3974.3), (-8656.4, -3971.2)), ((-8656.4, -3971.2), (-8657.4, -3981.9)), ((-8658.4, -3993.6), (-8660.5, -4018.3)), ((-8660.5, -4018.3), (-8663.4, -4019.3))):
        a, b = W2(*a), W2(*b); M = fachada(a, b); l = largo(a, b); m = int((l - .8) // 3.5)
        v = [(u - 1.25, u + 1.25, 1.15, 2.6) for u in ((k + .5) * l / m for k in range(m))] if m else []; s.pared(M, rect(0, l, -1.5, 4.7), [rect(*q) for q in v], BL, LISO); aplacado(s, M, 0, l, 3.25, 4.7, .65, 1.9, JU); rayas(s, M, 0, l, np.arange(.14, 3.2, .16), LAJ, .035, .02, v)
        for q in v: s.jambas(M, rect(*q), .3, '#d9dcdf', LISO); muro_cortina(s, M, *q, 1.25, 5, '#4a6a70', '#c9ccd0', w=-.28, luz=.35, rug=.12)
        s.caja(M, 0, l, 4.7, 4.78, -.3, .04, '#d9dcdf', LISO, 't')
    s.barra(F(35, HV, -7), F(35, HV + 5.5, -7), .16, '#c0504a', g2=.05)
    # ------------------------------------------------ plaza: banderas, jardineras, bancos y velas amarillas
    d = n_(F.ex * .8 - F.ez * .6); d = (d[0], d[2])
    for u, c in ((1.5, MUR), (4.4, ESP), (7.3, PAC)): bandera(s, F(u, 0, 2.0), 12.0, c, d)
    for k in range(3):
        c = F(11.4, 0, 3.5 + k * 3.6); M = Marco(c, F.ex, F.ey, F.ez); s.caja(M, -.55, .55, 0, .95, -.55, .55, '#e2e2df', LISO, 'a'); s.torno(c + (0, .95, 0), [(.0, 0), (.42, .15), (.46, .8), (.36, 1.9), (.16, 2.7), (0, 3.1)], '#33492a', ENLUCIDO, 9)
        s.caja(M, -.9, 1.0, 0, .5, 1.1, 2.0, '#9b9b98', LISO, 'a')
    M = F.mover(11.4, 0, 16.2); s.caja(M, -1.5, 1.5, 0, .55, 0, .95, '#9b9b98', LISO, 'a'); s.caja(M, .5, 1.5, 0, .55, .95, 2.4, '#9b9b98', LISO, 'at')
    for (x, z), g_ in zip(((-8729.3, -4035.8), (-8718.6, -4030.7), (-8739.9, -4021.2), (-8722.5, -4022.1), (-8727.2, -4008.8), (-8738.4, -4002.7)), (.35, .3, .3, 1.9, .9, .35)): toldillo(s, W2(x, z), g_)
    # quiosco de la plaza: está en el catastro (9358), pero en la ortofoto lo tapa una vela; forma estimada
    q_ = [W2(*p) for p in ((-8728.5, -4036.9), (-8726.5, -4042.1), (-8723.7, -4041.0), (-8725.6, -4035.8))]
    if area(q_) > 0: q_ = q_[::-1]
    for a, b in zip(q_, q_[1:] + q_[:1]):
        M = fachada(a, b); l = largo(a, b); h = rect(.25, l - .25, 1.05, 2.35); s.pared(M, rect(0, l, -.6, 2.6), [h], BL, LISO); rayas(s, M, 0, l, np.arange(.14, 1.0, .16), LAJ, .035, .015); muro_cortina(s, M, .25, l - .25, 1.05, 2.35, .9, 3, '#4a6a70', '#c9ccd0', w=-.08, luz=.35, rug=.12); s.caja(M, -.3, l + .3, 2.55, 2.75, -1.6, .3, '#e4e6e9', LISO, 't'); s.caja(M, .1, l - .1, 1.0, 1.06, 0, .3, '#c9ccd0', LISO, 't')
    s.extra['apoyo'] = [list(map(float, F(u, 0, 4)[[0, 2]])) for u in (6, 24, 42)]

# ================================================================ antigua Casa Consistorial (Francisco José Belmonte, 1866)
@obra('torrepacheco_casa', 9978)
def casa(s):
    C = s.ancla; s.extra |= dict(mugre=[.86, .8, .7], foco=.55); W2 = lambda x, z: np.array((x, z)) - C; CR, BL, CJ, TJ, NG, MA = '#efdfc4', '#efece2', '#c3bda9', '#94857a', '#1d2021', '#7a4526'
    Q = [W2(*p) for p in ((-8689.1, -4135.7), (-8695.7, -4117.1), (-8668.6, -4107.6), (-8662.1, -4126.2))]; F = fachada(Q[0], Q[1]); L = largo(Q[0], Q[1]); HC = 4.35; c = L / 2
    def ventana(M, u, v0=.85, v1=3.72, a=.74, zoc=True):
        q = arco(u - a, u + a, v0, v1, .26); s.jambas(M, q, .34, BL); s.fondo(M, q, -.32, '#23292b', VIDRIO, luz=.45); f = s.fino
        s.barrido(M, q, [(0, -.32), (0, -.2), (-.08, -.2), (-.08, -.32)][::-1], '#2a2e2f', LISO, True)
        for x in (-.37, 0, .37): s.caja(M, u + x - .03, u + x + .03, v0, v1 - .04 - abs(x) * .16, -.3, -.24, '#2a2e2f', LISO, 'tab')
        for y in np.linspace(v0, 3.4, 6)[1:]: s.caja(M, u - a, u + a, y - .025, y + .025, -.3, -.24, '#2a2e2f', LISO, 'tid')
        s.fino = True; [s.barra(M(u + x, v0, -.06), M(u + x, v1 - .03 - abs(x) * .2, -.06), .028, NG, lados=3) for x in np.linspace(-a + .08, a - .08, 9)]; [s.barra(M(u - a, y, -.06), M(u + a, y, -.06), .03, NG, lados=3) for y in (1.3, 2.1, 2.9)]; s.fino = f
        if zoc: s.caja(M, u - 1.35, u + 1.45, .02, .72, 0, .06, BL, ENLUCIDO, 'ta'); s.caja(M, u - a - .1, u + a + .1, .72, .86, 0, .1, BL, ENLUCIDO, 't')
        return q
    def pilastra(M, u0, u1, h=HC):   # sillares almohadillados blancos
        s.caja(M, u0, u1, 0, h, 0, .07, BL, ENLUCIDO, 'tab'); f, s.fino = s.fino, True; [s.caja(M, u0 - .005, u1 + .005, y - .02, y + .02, .06, .076, CJ, LISO, 't') for y in np.arange(.43, h, .43)]; s.fino = f
    # ------------------------------------------------ fachada a la plaza
    pu = arco(c - 1.08, c + 1.08, 0, 3.68, .3); v = [arco(u - .74, u + .74, .85, 3.72, .26) for u in (3.1, L - 3.1)]
    s.pared(F, rect(0, L, -1.5, HC), [pu, *v], CR)
    for u in (3.1, L - 3.1): ventana(F, u)
    for a, b in ((0, .78), (c - 3.85, c - 2.3), (c + 2.3, c + 3.85), (L - .78, L)): pilastra(F, a, b)
    s.jambas(F, pu, .4, BL); s.fondo(F, pu, -1.6, '#17120e', LISO, luz=.5); s.caja(F, c - 1.08, c + 1.08, 0, 3.75, -1.6, -.4, '#3a2c20', LISO, 'fb', dentro=True); s.barrido(F, pu[1:] + pu[:1], [(0, -.38), (0, -.26), (-.09, -.26), (-.09, -.38)][::-1], MA, TABLA)
    s.caja(F, c - 1.0, c, 0, 2.95, -.36, -.28, MA, TABLA, 't'); s.caja(F, c - 1.0, c + 1.0, 2.95, 3.05, -.36, -.26, MA, TABLA, 't'); s.cara([F(c - .98, 3.05, -.3), F(c + .98, 3.05, -.3), F(c + .98, 3.38, -.3), F(c - .98, 3.38, -.3)], '#2b3335', VIDRIO, luz=.5)
    for y0, y1 in ((.3, 1.1), (1.35, 2.7)): s.caja(F, c - .85, c - .15, y0, y1, -.28, -.25, '#8a5230', TABLA, 't')
    A = Marco(F(c + 1.0, 0, -.32), n_(F.ez * -1 - F.ex * .12), F.ey, n_(-F.ex)); s.caja(A, 0, .95, 0, 2.95, 0, .07, MA, TABLA)   # hoja derecha, abierta
    # cornisa y tejas del alero alrededor
    per = [q for q in Q] ; pr = [(0, 0), (.1, .03), (.12, .12), (.26, .2), (.3, .3), (.3, .36), (0, .4)]
    s.barrido(SUELO(HC - .12), [(p[0], -p[1]) for p in (Q[0], Q[1], Q[2], Q[3])], pr, BL, ENLUCIDO, True)
    s.zoc(Q[:2] if False else [Q[0], F(c - 1.2, 0)[[0, 2]]], .28, '#d8d2c2', ENLUCIDO, .1); s.zoc([F(c + 1.2, 0)[[0, 2]], Q[1], Q[2], Q[3], Q[0]], .28, '#d8d2c2', ENLUCIDO, .1)
    # costados y trasera: la misma ventana repetida (estimado)
    for i, n in ((1, 6), (2, 5), (3, 6)):
        a, b = Q[i], Q[(i + 1) % 4]; M = fachada(a, b); l = largo(a, b); us = [l * (k + .5) / n for k in range(n)]; s.pared(M, rect(0, l, -1.5, HC), [arco(u - .74, u + .74, .85, 3.72, .26) for u in us], CR); [ventana(M, u, zoc=False) for u in us]; pilastra(M, 0, .78); pilastra(M, l - .78, l)
        if i == 2:   # a la calle Cartagena, más baja: zócalo de mármol en placas, cajeado bajo las ventanas, respiraderos y dos faroles (foto de regmurcia.com)
            s.caja(M, -.13, l + .13, -1.6, .3, 0, .14, '#cbc8c2', MARMOL, 'ta'); f, s.fino = s.fino, True; [s.caja(M, u - .012, u + .012, -1.5, .3, .13, .146, '#a3a09a', LISO, 'tab') for u in np.arange(.55, l, .62)]; s.fino = f
            for u in us: s.caja(M, u - 1.1, u + 1.1, .3, .84, 0, .07, BL, ENLUCIDO, 'ta'); s.caja(M, u - .72, u + .72, .42, .68, .06, .085, CJ, LISO, 't')
            for u in (us[3] + .9, us[4] - .2): s.caja(M, u - .3, u + .3, -.28, .08, .13, .15, '#2b2a29', LISO, 't')
            for u in ((us[0] + us[1]) / 2, (us[3] + us[4]) / 2):
                N = M.mover(u, 3.0, 0); s.caja(N, -.05, .05, -.35, .3, 0, .05, NG, LISO, 't'); s.barra(N(0, .1, 0), N(0, .1, .75), .05, NG); s.barra(N(0, -.3, 0), N(0, .08, .55), .04, NG); s.torno(N(0, .1, .75), [(.05, 0), (.1, .06), (.13, .1)], NG, LISO, 6); s.torno(N(0, .2, .75), [(.13, 0), (.22, .5)], '#d9d6c4', VIDRIO, 6); s.torno(N(0, .7, .75), [(.26, 0), (.12, .16), (.05, .22), (.05, .3), (0, .34)], NG, LISO, 6)
    # ------------------------------------------------ cubierta: anillo de teja a dos aguas alrededor de un patio (ortofoto)
    P3 = lambda u, w, h: F(u, h, w); W = largo(Q[1], Q[2]); e = .42; HE, HR = HC + .2, HC + 1.75
    ext = [(-e, e), (L + e, e), (L + e, -W - e), (-e, -W - e)]; rid = [(4.1, -4.1), (L - 4.1, -4.1), (L - 4.1, -W + 4.1), (4.1, -W + 4.1)]; inn = [(6.9, -6.9), (L - 6.9, -6.9), (L - 6.9, -W + 6.9), (6.9, -W + 6.9)]
    for i in range(4):
        a, b, r1, r0 = ext[i], ext[(i + 1) % 4], rid[(i + 1) % 4], rid[i]; p = [P3(*a, HE), P3(*b, HE), P3(*r1, HR), P3(*r0, HR)]; s.tejado(p, TJ); s.alero(p[0], p[1], ((p[2] + p[3]) / 2 - (p[0] + p[1]) / 2) * (1, 0, 1), TJ, caida=.36, paso=.34 if i == 0 else .46, r=.12 if i == 0 else .16); s.cara([p[1], p[0], P3(*(np.array(a) * .985), HE - .06), P3(*(np.array(b) * .985), HE - .06)], '#c9b99a', ENLUCIDO)
        q = [P3(*r1, HR), P3(*inn[(i + 1) % 4], HR - .85), P3(*inn[i], HR - .85), P3(*r0, HR)]; s.tejado([q[3], q[0], q[1], q[2]], TJ); s.barra(P3(*r0, HR + .03), P3(*r1, HR + .03), .22, '#a3968a', lados=6); s.barra(P3(*a, HE + .03), P3(*r0, HR + .03), .2, '#a3968a', lados=6)
    s.cara([P3(*q, HR - .9) for q in inn], '#b9a68c', PLANA)
    s.tejado([P3(6.6, -11.5, HR + .1), P3(L / 2, -11.5, HR + 1.2), P3(L / 2, -W + 7.5, HR + 1.2), P3(6.6, -W + 7.5, HR + .1)][::-1], TJ); s.tejado([P3(L - 6.6, -11.5, HR + .1), P3(L / 2, -11.5, HR + 1.2), P3(L / 2, -W + 7.5, HR + 1.2), P3(L - 6.6, -W + 7.5, HR + .1)], TJ)
    for w, k in ((-11.5, 1), (-W + 7.5, -1)): s.cara([P3(6.6, w, HR - .9), P3(L - 6.6, w, HR - .9), P3(L - 6.6, w, HR + .1), P3(L / 2, w, HR + 1.2), P3(6.6, w, HR + .1)][::k], BL, ENLUCIDO)
    # ------------------------------------------------ tambor con cúpula de teja y veleta sobre su base cuadrada
    D = np.array([c, -7.0]); o = P3(*D, 0); HB = 6.45; B = 3.1; b4 = [(D[0] - B, D[1] + B), (D[0] + B, D[1] + B), (D[0] + B, D[1] - B), (D[0] - B, D[1] - B)]
    for i in range(4):
        a, b = P3(*b4[i], 0)[[0, 2]], P3(*b4[(i + 1) % 4], 0)[[0, 2]]; s.pared(fachada(a, b), rect(0, 2 * B, HC, HB), [], BL); q = [P3(*(np.array(b4[k % 4]) + (np.array(b4[k % 4]) - D) * .06), HB) for k in (i, i + 1)]; s.tejado([q[0], q[1], P3(*(D + (np.array(b4[(i + 1) % 4]) - D) * .6), HB + .45), P3(*(D + (np.array(b4[i]) - D) * .6), HB + .45)], TJ); s.alero(q[0], q[1], (o - (q[0] + q[1]) / 2) * (1, 0, 1), TJ, caida=.3, paso=.36, r=.11)
    s.torno(o, [(2.85, HB - .2), (2.85, 7.5), (2.95, 7.55), (3.0, 7.68), (3.12, 7.76), (3.14, 7.9), (2.8, 7.98)], BL, ENLUCIDO, 28)
    s.torno(o, [(3.26, 7.88), (2.85, 8.25), (2.25, 8.66), (1.45, 9.03), (.62, 9.3)], TJ, TEJA, 28); f, s.fino = s.fino, True
    for k in range(28): a = 2 * math.pi * k / 28; pp = [o + (r * math.cos(a), y, -r * math.sin(a)) for r, y in ((3.32, 7.89), (2.25, 8.7), (.62, 9.34))]; [s.barra(x, y, .15, '#a4978a' if k % 2 else '#85776c', lados=5, g2=.12 if j == 0 else .06) for j, (x, y) in enumerate(zip(pp, pp[1:]))]
    s.fino = f; s.torno(o, [(.62, 9.2), (.62, 9.3), (.42, 9.38), (.42, 9.62), (.56, 9.68), (.56, 9.78), (.2, 9.86), (0, 9.9)], BL, ENLUCIDO, 14); s.barra(o + (0, 9.85, 0), o + (0, 11.2, 0), .05, NG); s.barra(o + (0, 10.45, 0) - F.ex * .45, o + (0, 10.45, 0) + F.ex * .45, .035, NG)
    ga = Marco(o + (0, 11.1, 0), F.ex, F.ey, F.ez); gallo = [(-.32, .1), (-.1, -.02), (.12, -.02), (.2, .12), (.34, .3), (.2, .34), (.08, .2), (-.12, .2), (-.36, .42)]; s.cara([ga(*p) for p in gallo], NG, LISO); s.cara([ga(*p) for p in gallo[::-1]], NG, LISO)
    # ------------------------------------------------ peto con CASA CONSISTORIAL, frontón y escudo
    s.caja(F, c - 2.0, c + 2.0, HC + .28, HC + 1.2, -.7, .16, BL, ENLUCIDO, 'a'); s.caja(F, c - 2.08, c + 2.08, HC + 1.14, HC + 1.26, -.75, .22, BL, ENLUCIDO); s.texto(lambda x, y: F(c + x, HC + .52 + y, .18), 'CASA CONSISTORIAL', .3, '#cfc9ba', sep=1.0)
    y = HC + 1.26; fr = [(c - 1.85, y), (c + 1.85, y), (c + 1.8, y + .22), (c + .42, y + 1.3), (c + .36, y + 1.5), (c - .36, y + 1.5), (c - .42, y + 1.3), (c - 1.8, y + .22)]; K = F.mover(w=.02); s.pared(K, fr, [], BL); s.barrido(K, fr, [(0, -.45), (0, 0)], BL, ENLUCIDO, True); s.pared(K.mover(w=-.45).dentro(), [(-u, v) for u, v in fr[::-1]], [], BL)
    s.barrido(K, fr[1:] + fr[:1], [(.02, -.1), (.02, .07), (-.1, .07), (-.1, 0)], BL, ENLUCIDO)
    es = [(-.36, .62), (-.36, .05), (-.2, -.2), (0, -.3), (.2, -.2), (.36, .05), (.36, .62)]; Z = K.mover(c, y + .48); s.barrido(Z, es, [(0, 0), (0, .12), (-.08, .12), (-.1, .06)], '#cfc3a8', SILLAR, True); s.cara([Z(*p, .06) for p in es], '#d5cab0', SILLAR); s.caja(Z, -.03, .03, -.25, .6, .06, .1, '#b5a583', SILLAR, 't'); s.caja(Z, -.33, .33, .2, .26, .06, .1, '#b5a583', SILLAR, 't')
    for x in (-.32, -.16, 0, .16, .32): s.caja(Z, x - .055, x + .055, .64, .9 if x == 0 else .82, 0, .12, '#c6b898', SILLAR, 't')
    # rótulo de la oficina, placas, faroles, macetas y escalinata
    s.texto(lambda x, y: F(L - 3.0 + x, 3.98 + y, .06), 'oficina de turismo', .26, '#74756f', sep=1.05); s.caja(F, L - 1.75, L - 1.15, 3.0, 3.28, 0, .03, '#1e2a4c', LISO, 't')
    for u in (c - 5.0, c + 5.0):
        M = F.mover(u, 3.35, 0); s.barra(M(0, 0, 0), M(0, .1, .55), .05, NG); s.barra(M(0, -.35, 0), M(0, .02, .4), .035, NG); s.torno(M(0, .1, .55), [(.05, 0), (.1, .06), (.13, .1)], NG, LISO, 6); s.torno(M(0, .2, .55), [(.13, 0), (.21, .5)], '#d9d6c4', VIDRIO, 6); s.torno(M(0, .7, .55), [(.25, 0), (.12, .16), (.05, .22), (.05, .3), (0, .34)], NG, LISO, 6)
    for u, k in ((c - 4.0, 0), (c + 4.0, 0), (c - 3.0, 1), (c + 2.6, 1), (c - 5.3, 1), (c + 5.1, 1)):
        p = F(u, 0, .75)
        if k: s.torno(p, [(.16, 0), (.2, .12), (.4, .42), (.43, .46), (0, .44)], '#3a3532', LISO, 10); s.torno(p + (0, .44, 0), [(.38, 0), (.34, .16), (0, .24)], '#a52233', ENLUCIDO, 9)
        else: s.torno(p, [(.28, 0), (.46, .3), (.46, .5), (.4, .54), (0, .5)], '#cfc6b2', ENLUCIDO, 12); s.torno(p + (0, .5, 0), [(.3, 0), (.52, .25), (.5, .55), (.28, .8), (0, .88)], '#2f4a26', ENLUCIDO, 9)
    ps = '#e8e4da'; s.caja(F, -.2, L + .2, -1.5, 0, 0, 1.5, ps, MARMOL, 'ta')
    for k in range(4): s.caja(F, 1.6 - .02 * k, L - 2.6, -1.5, -.17 * (k + 1), 1.5, 1.5 + .36 * (k + 1), ps, MARMOL, 'ta')
    for x0, x1, t in ((-.2, 1.5, 0), (L - 2.5, L + .2, 1)): s.caja(F, x0, x1, -1.5, .12, 1.3, 1.5, '#aaa79f', MARMOL, 'a')
    d = n_(F.ex * .7 + F.ez * .7); d = (d[0], d[2])
    for u, k in ((1.9, MUR), (3.8, ESP), (5.7, MUR), (7.6, EUR)): bandera(s, F(u, -.68, 3.6), 9.0, k, d)
    # ------------------------------------------------ velas de la plaza (posición y colores de la ortofoto)
    g = lambda px, py: W2(-8740 + px / 11.667, -4190 + py / 11.667); up = lambda q, h: np.array([q[0], h, q[1]])
    for t, e_ in ((TOLDO, ((95, 487), (172, 508), (110, 692), (42, 660))), (CREMA, ((178, 512), (255, 545), (192, 722), (118, 692))), (TOLDO, ((262, 545), (350, 575), (282, 755), (208, 725))), (CREMA, ((345, 578), (425, 600), (362, 782), (298, 748)))):
        E_ = [up(g(*q), h - .7) for q, h in zip(e_, (6.4, 5.0, 6.4, 5.0))]; vela(s, E_, t, .3)
        for q in E_: s.barra(q * (1, 0, 1) - (0, .7, 0), q + (0, .2, 0), .14, '#dcdcd8', lados=6)
    # ------------------------------------------------ fuente de la plaza Don Amalio Fernández Delgado: vaso turquesa, ánfora roja y baranda de fundición
    o = up(g(790, 385), -.7); k = Marco(o, n_(np.array([.35, 0, 1.0])), (0, 1, 0), n_(np.array([1.0, 0, -.35]))); el = lambda r, y: [k(3.1 * r * math.cos(a), y, 2.5 * r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
    G = [[*el(r, y), el(r, y)[0]] for r, y in ((1.12, -.3), (1.12, .3), (1.0, .3), (1.0, .16))]; G = np.array(G); s.rejilla(G, '#4fb0b8', LISO); s.rejilla(G[::-1], '#4fb0b8', LISO); ag = el(1.0, .18); s.cara(ag if np.cross(ag[1] - ag[0], ag[2] - ag[0])[1] > 0 else ag[::-1], '#5fae9c', LISO)
    r_ = random.Random(5); [s.torno(k(-1.6 + 3.2 * r_.random(), -.1, 2.3 + .9 * r_.random()), [(.0, .0), (.42, .05), (.38, .4), (0, .62)], r_.choice(['#b9a486', '#a5937a', '#c8b79a']), SILLAR, 6) for _ in range(9)]
    s.torno(k(.5, .45, 2.7), [(.12, 0), (.3, .06), (.52, .45), (.5, .85), (.24, 1.1), (.2, 1.22), (.3, 1.32), (0, 1.26)], '#c2383d', LISO, 12)
    b_ = [k(4.4 * math.cos(a), 0, 3.9 * math.sin(a)) for a in np.linspace(.39, .39 + 2 * math.pi, 8, endpoint=False)]
    for a, b in zip(b_, b_[1:] + b_[:1]):
        for y in (.12, .98): s.barra(a + (0, y, 0), b + (0, y, 0), .05, NG, lados=4)
        s.barra(a - (0, .2, 0), a + (0, 1.15, 0), .09, NG, lados=5); f, s.fino = s.fino, True; n = int(np.linalg.norm(b - a) / .16); [s.barra(a + (b - a) * j / n + (0, .12, 0), a + (b - a) * j / n + (0, .98, 0), .03, NG, lados=3) for j in range(1, n)]; s.fino = f
    # ------------------------------------------------ farolas de la avenida Fontes con sus bolas de geranios
    A_, B_ = W2(-8743.0, -4158.5), W2(-8757.5, -4114.0)
    for i in range(6):
        p = up(A_ + (B_ - A_) * i / 5, -.7); s.torno(p, [(.2, -.3), (.2, .25), (.13, .4), (.1, 1.0), (.055, 1.15), (.05, 3.3), (.09, 3.36), (.05, 3.42)], NG, LISO, 6); s.torno(p + (0, 3.4, 0), [(.1, 0), (.19, .5)], '#d9d6c4', VIDRIO, 6); s.torno(p + (0, 3.9, 0), [(.24, 0), (.11, .16), (.04, .24), (0, .36)], NG, LISO, 6)
        for k in range(5): a = 1.257 * k + i; s.torno(p + (.2 * math.cos(a), 2.12 + .17 * (k % 3), .2 * math.sin(a)), [(0, 0), (.33 + .04 * (k % 2), .22), (.25, .5), (0, .6)], ('#b0527a', '#c06a8c', '#9c4469', '#b85c80', '#6b7a48')[k], ENLUCIDO, 6)
        s.torno(p + (0, 2.0, 0), [(0, 0), (.24, .06), (.36, .24)], '#4c6b3a', ENLUCIDO, 6)
    s.extra['alza'] = .7; s.extra['apoyo'] = [list(map(float, F(c, 0, 4)[[0, 2]]))]

# ================================================================ Centro de Artes Escénicas (Sola, Brugarolas y Cavas, 2006)
@obra('torrepacheco_caes', 9340)
def caes(s):
    C = s.ancla; s.extra |= dict(mugre=[.68, .62, .52], foco=.5, quita=[9334, 9335, 9336, 9337, 9338, 9339]); W2 = lambda x, z: np.array((x, z)) - C; up = lambda q, h: np.array([q[0], h, q[1]])
    PI, PJ, OX, VI, AL, ZN = '#ddd3c0', '#b3a792', '#3b2622', '#5b716f', '#9aa0a3', '#d3d5d6'; HF, H1, HN = 3.3, 10.4, 7.0   # el volumen de piedra mide unas 2,6 veces el vidrio en la foto de la esquina; HN, cuerpo norte, estimado
    k_ = (H1 - HF) / 4.9; sube = lambda hs: [(a, b, HF + (c - HF) * k_, HF + (d - HF) * k_) for a, b, c, d in hs]
    A, B, D, E_, G, H, I = (W2(*p) for p in ((-8778.9, -3869.8), (-8791.0, -3843.4), (-8754.0, -3825.3), (-8746.5, -3835.9), (-8739.6, -3857.7), (-8738.5, -3867.7), (-8749.3, -3870.0))); K = W2(-8776.9, -3875.9)
    def planta_baja(M, l, paso=1.9, ret=.55, puertas=()):
        R = M.mover(w=-ret); s.cara([R(0, .25), R(l, .25), R(l, HF), R(0, HF)], VI, VIDRIO, luz=.4); s.caja(R, 0, l, -1.5, .25, -.1, .12, OX, LISO, 'ta'); n = max(1, round(l / paso))
        for k in range(n + 1): u = l * k / n; s.caja(R, u - .05, u + .05, .25, HF, 0, .1, AL, LISO, 'tab')
        s.caja(R, 0, l, HF - .12, HF, 0, .1, AL, LISO, 't'); s.cara([M(0, HF, 0), M(0, HF, -ret - .1), M(l, HF, -ret - .1), M(l, HF, 0)][::-1], '#8d877c', LISO)
        for u, k in ((0, 1), (l, -1)): r_ = [M(u, -.2, 0), M(u, -.2, -ret - .12), M(u, HF, -ret - .12), M(u, HF, 0)]; [s.cara(q, PI, SILLAR) for q in (r_, r_[::-1])] if ret > .5 and u > 1 and l < 20 else None
        for u in puertas: s.caja(R, u - .95, u + .95, .05, 2.6, .02, .12, '#1c2426', VIDRIO, 't'); s.caja(R, u - .03, u + .03, .05, 2.6, .1, .16, AL, LISO, 't')
    def piedra(M, l, y0, y1, hs=(), prof=.45, luz=.35):
        s.pared(M, rect(0, l, y0, y1), [rect(*h) for h in hs], PI, SILLAR); aplacado(s, M, 0, l, y0, y1, .55, .95, PJ, hs, .022)
        for h in hs: q = rect(*h); s.jambas(M, q, prof, OX, LISO); s.fondo(M, q, -prof + .02, VI if h[1] - h[0] > .6 else '#1d2224', VIDRIO, luz=luz); [s.caja(M, u - .04, u + .04, h[2], h[3], -prof + .02, -prof + .1, AL, LISO, 'tab') for u in np.arange(h[0] + 1.35, h[1] - .5, 1.35)]
    # ------------------------------------------------ fachada al paseo: cuerpo de piedra volado sobre la planta de vidrio
    M = fachada(A, B); l = largo(A, B); planta_baja(M, l, puertas=(3.4, 8.2, 22.8))
    hs = [(1.4, 2.7, 4.35, 6.1), (3.4, 16.2, 4.45, 5.45), (16.7, 17.75, 4.45, 5.6), (24.4, 27.2, 4.35, 6.4), (6.4, 8.0, 7.05, 7.3), (16.4, 20.6, 6.95, 7.35)]; hs = sube(hs)
    piedra(M, l, HF, H1, hs); w = .02; s.caja(M, 24.4, 27.2, 6.2, 6.3, -.43, -.33, AL, LISO, 't'); s.caja(M, 25.6, 26.4, 4.45, 4.84, -.4, .02, OX, LISO, 't')
    # visera: vuela mucho sobre el paseo en el extremo norte y muere hacia la esquina sur
    q = [(0, 2.3, H1 - .2), (24.5, .12, H1 + .3)]; a0, b0 = (M(q[0][0], q[0][2], q[0][1]), M(q[1][0], q[1][2], q[1][1])); a1, b1 = M(0, H1 - .75, 0), M(24.5, H1 - .1, 0); t = np.array([0, .28, 0])
    s.cara([a0, a1, b1, b0], '#efe6d2', ENLUCIDO); s.cara([a0, b0, b0 + t, a0 + t], PI, SILLAR); s.cara([a0 + t, b0 + t, M(24.5, H1 + .3, -.3), M(0, H1 + .1, -.3)], '#bdb5a6', LISO); s.cara([a1, a0, a0 + t, M(0, H1 + .1, 0)], PI, SILLAR)
    # ------------------------------------------------ costado sur con las rendijas verticales
    M = fachada(B, D); l = largo(B, D); planta_baja(M, l * .35); s.pared(M, rect(l * .35, l, -1.5, HF), [], PI, SILLAR); aplacado(s, M, l * .35, l, 0, HF, .55, .95, PJ)
    piedra(M, l, HF, H1, sube([(1.3, 1.75, 4.9, 7.4), (2.75, 3.2, 6.5, 7.4), (3.35, 3.8, 4.0, 6.4), (5.2, 5.65, 4.4, 7.1), (13, 13.5, 4.6, 7.0), (15, 17.2, 5.4, 6.8), (22, 22.5, 4.2, 6.8), (30, 33, 5.2, 6.8)]))
    M = fachada(D, E_); l = largo(D, E_); s.pared(M, rect(0, l, -1.5, H1), [], PI, SILLAR); aplacado(s, M, 0, l, 0, H1, .55, .95, PJ)
    # ------------------------------------------------ frente norte, a la calle Pedro López (estimado: piedra maciza con las rendijas del costado sur y vidrio solo hacia el paseo)
    def macizo(M, l, y1, hs, puerta=None):
        piedra(M, l, -1.5, y1, hs)
        if puerta: s.caja(M, puerta, puerta + 1.9, 0, 2.5, 0, .05, '#8b8f91', LISO, 't'); rayas(s, M, puerta + .08, puerta + 1.82, np.arange(.15, 2.4, .12), '#6f7376', .03, .055); s.caja(M, puerta + .94, puerta + .96, 0, 2.5, .05, .06, OX, LISO, 't')
    M = fachada(H, I); l = largo(H, I); macizo(M, l, 5.0, [(1.1, 1.55, 1.3, 3.9), (2.3, 2.75, .8, 2.7), (3.0, 3.45, 2.1, 4.3), (4.9, 5.35, 1.0, 3.4)], 7.4)
    M = fachada(I, K); l = largo(I, K); macizo(M, 12.0, HN, [(1.4, 1.85, 3.6, 6.0), (2.9, 3.35, 1.0, 3.2), (3.7, 4.15, 2.4, 5.1), (6.2, 10.6, 4.4, 5.5), (6.9, 7.35, .8, 2.9), (9.3, 9.75, 1.1, 3.3)])
    N = M.mover(u=12.0); planta_baja(N, l - 12.0, puertas=(4.6,)); piedra(N, l - 12.0, HF, HN, [(2, 11.2, 4.4, 5.3), (12.9, 13.35, 4.1, 6.3), (14.2, 14.65, 4.6, 6.5)])
    M = fachada(K, A); l = largo(K, A); macizo(M, l, HN, [(1.2, 1.65, 3.9, 6.3), (2.6, 3.05, 1.2, 3.6), (3.4, 3.85, 2.9, 5.6), (5.0, 5.45, 1.0, 3.0)])
    # testero este del cuerpo bajo y escalones entre cubiertas
    NW, SW = W2(-8768.0, -3862.6), W2(-8770.5, -3846.4)
    M = fachada(G, H); piedra(M, largo(G, H), -1.5, 5.0, [(.15, 2.75, .25, 2.95)])   # dato: vidrio junto a la caja y piedra ciega después (foto de la esquina)
    for a, b, y0, y1 in ((NW, I, 4.7, HN), (NW, A, HN - .4, H1)): M = fachada(a, b); l = largo(a, b); s.pared(M, rect(0, l, y0, y1), [], PI, SILLAR); aplacado(s, M, 0, l, max(y0, 0), y1, .55, .95, PJ)
    # cubiertas bajas y lucernarios pardos
    for P_, y in (((A, B, D, E_, G + (-.3, .6), NW + (.1, .6)), H1 - .35), ((G, H, I, NW), 4.75), ((NW, I, K, A), HN - .3)): r = [(float(p[0]), float(p[1])) for p in P_]; [s.cara([up(q, y) for q in t[::-1]], '#a89c88', LISO) for t, c in triangula([r]) if dentro_de(r, c)]
    for x, z, y in ((-8763.5, -3869.0, HN - .35), (-8773.8, -3838.6, H1 - .4), (-8757.0, -3831.5, H1 - .4)): p = up(W2(x, z), y); s.caja(Marco(p, n_(np.array([1, 0, .3])), (0, 1, 0), n_(np.array([-.3, 0, 1.]))), -4, 4, 0, .8, -1.8, 1.8, '#5b3e33', LISO, 'a')
    # ------------------------------------------------ caja de escena: chapa clara en curva, 15,8 m, con la segunda piel volada
    cur = [W2(*p) for p in ((-8747.6, -3833.6), (-8745.6, -3838.0), (-8743.6, -3842.5), (-8742.0, -3847.0), (-8740.8, -3851.0), (-8739.9, -3854.4), (-8739.3, -3857.7))]; HM, HS = 15.8, 3.45; Lc = np.r_[0, np.cumsum([largo(a, b) for a, b in zip(cur, cur[1:])])]; T = Lc[-1]
    def en(u): k = min(max(np.searchsorted(Lc, u) - 1, 0), len(cur) - 2); t = (u - Lc[k]) / (Lc[k + 1] - Lc[k]); p = cur[k] * (1 - t) + cur[k + 1] * t; a, b = cur[max(k - 1, 0)], cur[k + 1]; a2, b2 = cur[k], cur[min(k + 2, len(cur) - 1)]; e = n_((b - a) / largo(a, b) * (1 - t) + (b2 - a2) / largo(a2, b2) * t); return p, np.array([-e[1], e[0]]) * -1   # punto y normal hacia fuera
    sa = lambda u, v, w: up(en(u)[0] + en(u)[1] * w, v)
    if np.dot(en(T / 2)[1], cur[3] - W2(-8765, -3850)) < 0: en_ = en; en = lambda u: (en_(u)[0], -en_(u)[1])
    s.rug = .42; us = np.linspace(0, T, 25)
    def piel(u0, u1, v0, v1, w, tt=ZN):
        q = np.linspace(u0, u1, max(2, round((u1 - u0) / 1.0) + 1)); g = [[sa(u, v0, w), sa(u, v1, w)] for u in q]; s.rejilla(g[::-1] if np.cross(g[1][0] - g[0][0], g[0][1] - g[0][0]) @ up(en(u0)[1], 0) < 0 else g, tt, LISO)
        f, s.fino = s.fino, True; [s.barra(sa(u, v0, w + .02), sa(u, v1, w + .02), .05, '#aeb2b4', lados=4) for u in np.arange(u0 + .3, u1, .55)]; s.fino = f
    piel(0, T, HS, HM, .15); piel(0, 18.4, 10.8, HM + .12, .95)
    g = [[sa(u, 10.8, .15), sa(u, 10.8, .95)] for u in np.linspace(0, 18.4, 14)]; s.rejilla(g, '#6f6a62', LISO); s.rejilla(g[::-1], '#6f6a62', LISO)
    for u in (0, 18.4): r = [sa(u, 10.8, .15), sa(u, 10.8, .95), sa(u, HM + .12, .95), sa(u, HM + .12, .15)]; s.cara(r, '#b2b5b7', LISO); s.cara(r[::-1], '#b2b5b7', LISO)
    g = [[sa(u, HM + .1, -.5), sa(u, HM + .1, .95 if u < 18.41 else .15)] for u in np.linspace(0, T, 25)]; s.rejilla(g, '#c4c7c8', LISO); s.rejilla(g[::-1], '#c4c7c8', LISO); s.rug = None
    g = [[sa(u, HS, .15), sa(u, HS - .3, -.1), sa(u, HS - .3, -.6)] for u in np.linspace(0, T, 12)]; s.rejilla(g, '#3d3a37', LISO); s.rejilla(g[::-1], '#3d3a37', LISO)
    for a, b in zip(cur[::-1], cur[::-1][1:]): M = fachada(b, a); M = M if np.dot(M.ez[[0, 2]], en(T / 2)[1]) > 0 else fachada(a, b); planta_baja(M.mover(w=-.1), largo(a, b), 1.4, .3)
    for u, g in ((T, G), (0, cur[0])): r = [sa(u, HS, .15), up(g, HS), up(g, HM), sa(u, HM + .1, .15)]; s.cara(r, '#b9bcbe', LISO); s.cara(r[::-1], '#b9bcbe', LISO)
    # caras norte y sur de la caja: chapa grecada oscura con remate curvo que baja al oeste
    NW, SW = W2(-8768.0, -3862.6), W2(-8770.5, -3846.4); per = lambda t: HM - (HM - H1 - .5) * t ** 2.2
    for a, b, hueco in ((G, NW, True), (cur[0], SW, False)):
        m = 26; l = largo(a, b); M = fachada(a, b); dentro = np.dot(M.ez[[0, 2]], (a + b) / 2 - W2(-8755, -3849)) < 0; S_ = lambda t, y, w: M(l * t, y, -w if dentro else w)
        for k in range(m):
            t0, t1 = k / m, (k + 1) / m; r = [S_(t0, H1 - .5, 0), S_(t1, H1 - .5, 0), S_(t1, per(t1), 0), S_(t0, per(t0), 0)]; y0 = HS if hueco else H1 - .5; r[0][1] = r[1][1] = y0; s.cara(r[::-1] if dentro else r, '#8f9398', LISO)
        f, s.fino = s.fino, True
        for u in np.arange(.18, l, .36): t = u / l; s.barra(S_(t, HS if hueco else H1 - .5, .04), S_(t, per(t), .04), .13, '#70757b', lados=4)
        s.fino = f
        if hueco: r = [S_(u / l, y, .13) for u, y in ((1.9, 7.4), (2.55, 7.4), (2.55, 13.2), (1.9, 13.2))]; s.cara(r[::-1] if dentro else r, '#16191b', VIDRIO, luz=.3); s.barra(S_(2.6 / l, 7.3, .16), S_(2.6 / l, 13.3, .16), .1, '#c4c8ca')
    # cubierta de la caja, clara, que cae hacia el oeste
    m = 14
    for k in range(m):
        t0, t1 = k / m, (k + 1) / m; r = [up(cur[0] + (SW - cur[0]) * t0, per(t0)), up(cur[0] + (SW - cur[0]) * t1, per(t1)), up(G + (NW - G) * t1, per(t1)), up(G + (NW - G) * t0, per(t0))]; nn = np.cross(r[1] - r[0], r[2] - r[0]); s.cara(r if nn[1] > 0 else r[::-1], '#dcdedd', LISO)
    M = fachada(NW, SW); s.pared(M, rect(0, largo(NW, SW), H1 - .5, per(1)), [], '#cfd1d1', LISO)
    for a, b in ((A, B), (B, D)): M = fachada(a, b); s.caja(M, 0, largo(a, b), H1 - .4, H1 + .02, -.35, 0, PI, SILLAR, 'fa')
    # delante: bancos corridos de hormigón y bolardo
    M = fachada(A, B); s.caja(M, 9, 12.4, 0, .5, 7.2, 8.8, '#b9b5ac', LISO, 'a'); s.caja(M, 4.6, 8.4, 0, .5, 7.2, 8.8, '#b9b5ac', LISO, 'a')
    s.extra['apoyo'] = [list(map(float, M(u, 0, 3)[[0, 2]])) for u in (4, 15, 26)]

# ================================================================ medianera de los murales, calle Cartagena
def _mural(px):
    """De píxeles de la foto (Panoramax 22fc1c00) a metros de la medianera."""
    x, y = px; e = 54.8 + (y - 285) / 515 * 3.2; return ((x - (122 - (y - 285) / 515 * 47)) / e, (806 - y) / 56.2)
def _p(t, *q): return [_mural(a) for a in q], t
def _e(t, x, y, rx, ry=None, giro=0): ry = ry or rx; c, d = math.cos(giro), math.sin(giro); return _p(t, *[(x + rx * math.cos(a) * c - ry * math.sin(a) * d, y + rx * math.cos(a) * d + ry * math.sin(a) * c) for a in np.linspace(0, 2 * math.pi, 22, endpoint=False)])
def _l(t, g, *q):   # trazo grueso suavizado
    q = np.array(q, float)
    for _ in range(2): q = np.concatenate([[q[0]], *[[a * .75 + b * .25, a * .25 + b * .75] for a, b in zip(q, q[1:])], [q[-1]]])
    P = np.array([_mural(a) for a in q]); d = np.gradient(P, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; n = np.c_[-d[:, 1], d[:, 0]] * g / 112
    return [tuple(p) for p in np.r_[P + n, (P - n)[::-1]]], t

@obra('torrepacheco_murales', 10367)
def murales(s):
    """Casa con los dos murales del aparcamiento. Es una evocación simplificada en manchas planas, sin las firmas: la obra original es de sus autores."""
    C = s.ancla; s.extra |= dict(mugre=[.72, .7, .66], foco=.75, quita=[10365, 10366]); W2 = lambda x, z: np.array((x, z)) - C; up = lambda q, h: np.array([q[0], h, q[1]]); BL, GB, TJ, NG = '#e9e8e3', '#c9c6c2', '#a77b62', '#15171a'
    A, B, D, E = (W2(*p) for p in ((-8611.6, -3964.8), (-8643.7, -3960.9), (-8642.0, -3945.1), (-8609.8, -3949.0))); F = fachada(A, B); L = largo(A, B); Hc, He, Hr, p0, p1, hp = 10.95, 9.35, 12.95, 13.65, 17.75, 5.65; r0, r1 = 5.2, L - 5.35
    # ------------------------------------------------ medianera: dos aguas partidas, patinillo y banda gris
    s.pared(F, [(0, -1.5), (L, -1.5), (L, He), (r1, Hr + .25), (r1, Hc), (p1, Hc), (p1, hp), (p0, hp), (p0, Hc), (r0, Hc), (r0, Hr), (0, He)], [], BL)
    for a, b in ((.02, p0), (p1, L - .02)): s.cara([F(a, 9.3, .015), F(b, 9.3, .015), F(b, 9.85 if b < 20 else 9.33, .015), F(b - .6 if b > 20 else b, 9.85, .015), F(a + .6 if a < 1 else a, 9.85, .015)], GB, ENLUCIDO)
    DU, RJ, RO_, AZ, AC, AO, VE, VO, MO, AM, GR = '#23262b', '#b23a44', '#8a2c36', '#3f86c4', '#62b0d6', '#28588c', '#5d8240', '#3d4c2a', '#553a68', '#dba83c', '#668aa0'
    f1 = [_p(DU, (345, 392), (372, 430), (415, 540), (440, 640), (432, 722), (405, 722), (360, 640), (350, 540)),
          _p(RJ, (283, 455), (352, 420), (420, 540), (470, 575), (455, 660), (415, 610), (372, 545), (300, 552), (278, 545)), _p('#46323c', (280, 505), (350, 492), (372, 545), (300, 552), (278, 545)),
          _p(AO, (285, 455), (288, 408), (316, 387), (345, 391), (358, 430), (340, 475), (312, 490)), _p(AZ, (292, 420), (318, 393), (340, 398), (343, 425), (300, 445)), _p(VE, (290, 455), (340, 440), (335, 474), (312, 488)),
          _p(VE, (275, 542), (355, 538), (369, 588), (357, 622), (293, 622), (280, 590)), _p(MO, (302, 552), (345, 550), (347, 612), (306, 612)), _p(AC, (293, 620), (352, 610), (354, 640), (298, 660)), _p(AO, (299, 658), (354, 640), (358, 690), (303, 694)), _p('#3f8058', (299, 692), (358, 688), (363, 778), (284, 772), (292, 742), (312, 726)), _l(DU, 5, (287, 748), (330, 742), (360, 748)),
          _p('#7c8f4c', (372, 560), (440, 545), (470, 575), (440, 622), (400, 620)), _p(RJ, (440, 620), (468, 578), (560, 604), (620, 634), (762, 612), (816, 632), (808, 690), (700, 722), (630, 742), (598, 700), (562, 656), (500, 690), (468, 728), (438, 700)), _p(RO_, (440, 660), (500, 650), (540, 672), (500, 690), (468, 728), (440, 705)), _p('#d8606a', (640, 640), (762, 622), (780, 640), (690, 672), (640, 690)), _l(DU, 6, (600, 640), (640, 690), (700, 700), (790, 690)),
          _p(AO, (762, 642), (800, 626), (838, 640), (838, 666), (802, 706), (780, 690)), _p(AZ, (775, 640), (805, 632), (828, 648), (800, 668)), _p(MO, (592, 702), (650, 690), (662, 742), (612, 756)), _p(VE, (556, 704), (602, 698), (622, 752), (560, 748)),
          _p(GR, (496, 402), (560, 372), (690, 385), (702, 470), (694, 592), (560, 612), (470, 578), (490, 500)), _p('#87a6b4', (520, 440), (570, 430), (580, 470), (530, 490)), _p('#4c6c82', (600, 470), (690, 460), (690, 520), (640, 540), (600, 520)), _l(DU, 4, (582, 440), (576, 520), (570, 600)), _l('#b9ccd4', 3, (492, 582), (530, 548), (552, 545)),
          _p(MO, (538, 350), (566, 362), (590, 442), (566, 440), (530, 420), (500, 470), (492, 520), (474, 572), (482, 470), (506, 396), (556, 376)), _p(MO, (690, 362), (716, 366), (748, 396), (748, 470), (712, 512), (706, 602), (686, 602), (692, 480), (672, 420)), _p('#3f7f8f', (560, 372), (600, 372), (640, 402), (620, 432), (590, 442)),
          _p('#3a9cb6', (484, 398), (530, 378), (528, 414), (500, 440), (490, 522), (480, 508)), _p(AZ, (712, 384), (748, 400), (764, 440), (756, 512), (706, 514), (714, 460)), _p(AC, (724, 396), (744, 410), (750, 450), (730, 470)), _p(AM, (704, 512), (754, 512), (754, 576), (702, 578)), _p(AC, (702, 578), (756, 574), (752, 616), (704, 602)), _p(AM, (596, 606), (704, 590), (740, 602), (738, 618), (604, 632)),
          _p('#7f8f63', (538, 612), (602, 606), (614, 634), (574, 666), (530, 662)), _p(AO, (530, 660), (580, 660), (594, 702), (560, 718), (526, 706)), _l(AC, 5, (545, 668), (540, 708)), _l(AC, 5, (562, 668), (562, 712)), _p('#3d78a6', (404, 778), (424, 692), (448, 684), (462, 742), (440, 780)), _p(VE, (430, 700), (450, 690), (462, 740), (446, 750)),
          _p(AZ, (606, 312), (692, 304), (690, 352), (652, 406), (622, 398), (608, 350)), _p('#5ea2dc', (650, 312), (690, 306), (688, 345), (660, 372)), _l('#1c3d66', 5, (622, 338), (636, 344), (648, 340)), _l('#1c3d66', 5, (664, 334), (676, 336), (686, 330)), _l('#1c3d66', 4, (650, 382), (664, 384)), _p('#3f9f9f', (604, 380), (622, 398), (646, 408), (612, 446), (594, 410)),
          _p('#8d3f58', (574, 252), (590, 230), (624, 219), (660, 232), (676, 252)), _p('#d8b56a', (588, 252), (612, 224), (632, 221), (622, 252)), _p(VO, (558, 279), (692, 277), (698, 312), (650, 306), (614, 318), (606, 392), (582, 386), (570, 318)), _p(MO, (610, 279), (650, 278), (652, 296), (612, 300)), _p('#e6ebf0', (670, 322), (694, 318), (690, 372), (664, 432), (672, 474), (640, 444), (652, 388)), _p('#e6ebf0', (608, 330), (618, 326), (612, 430), (602, 440)), _e(AM, 575, 318, 17, 28), _e('#8d6420', 578, 320, 8, 15)]
    CR, CL, CO, CY = '#dcca90', '#ece6cf', '#c4ad68', '#3d9fc2'
    f2 = [_p(CR, (1395, 335), (1480, 302), (1568, 326), (1650, 392), (1722, 428), (1772, 498), (1836, 520), (1862, 640), (1850, 690), (1760, 660), (1660, 646), (1440, 600), (1330, 494), (1288, 440)), _p(CL, (1660, 440), (1722, 432), (1770, 500), (1750, 580), (1700, 600), (1650, 540)), _p(CL, (1420, 520), (1560, 470), (1650, 480), (1560, 520), (1470, 600), (1430, 590)), _p(CO, (1590, 400), (1650, 394), (1700, 430), (1640, 450)),
          _p(CR, (1395, 660), (1500, 640), (1690, 650), (1692, 800), (1470, 798), (1412, 730)), _p(CL, (1480, 660), (1600, 655), (1600, 700), (1500, 720)), _p(CO, (1500, 730), (1600, 740), (1600, 796), (1500, 796)),
          _p(CR, (985, 562), (1060, 548), (1180, 521), (1290, 524), (1395, 560), (1452, 636), (1420, 740), (1400, 790), (1330, 726), (1246, 694), (1194, 632), (1060, 646), (984, 622)), _p(CL, (1060, 560), (1170, 540), (1170, 580), (1060, 600)), _p(CL, (1220, 560), (1330, 560), (1400, 640), (1380, 700), (1300, 630), (1240, 610)), _p(CR, (890, 640), (926, 584), (962, 556), (1000, 552), (1002, 582), (972, 624), (948, 612), (936, 650), (922, 634), (902, 652)), _l(NG, 5, (936, 590), (960, 600), (985, 596)),
          _p(CR, (1228, 330), (1290, 283), (1384, 264), (1400, 300), (1330, 352), (1314, 440), (1284, 424)), _e(CR, 1442, 396, 128, 92, -.2), _e(CL, 1408, 398, 58, 48), _e('#d9ca9a', 1396, 388, 40, 32), _p(CY, (1240, 338), (1262, 336), (1306, 386), (1300, 438), (1284, 418), (1256, 398)), _p('#c98f86', (1262, 336), (1284, 350), (1316, 396), (1300, 438), (1306, 386)), _e('#b98f34', 1290, 324, 30, 26), _e('#6d7b2c', 1284, 326, 17, 14),
          _p('#3a3d40', (1478, 596), (1540, 532), (1610, 512), (1652, 556), (1682, 616), (1660, 646), (1480, 640)), _e('#b9bcb8', 1562, 598, 34), _e(CY, 1562, 598, 18), _e('#8f938f', 1622, 520, 14), _p('#33363a', (1228, 486), (1284, 470), (1340, 512), (1396, 552), (1330, 536), (1262, 512)), _e('#a9adab', 1277, 492, 16), _p('#33363a', (1262, 728), (1330, 712), (1384, 796), (1300, 798), (1270, 770)), _e('#a5a9a7', 1322, 742, 22), _p('#33363a', (1384, 660), (1412, 640), (1406, 758), (1386, 720)),
          _p('#3a3d40', (1228, 236), (1262, 206), (1330, 192), (1346, 232), (1290, 240)), _e('#c5c8c4', 1318, 212, 26, 18), _e(CY, 1318, 210, 17, 11), _p('#8d918f', (1505, 330), (1536, 268), (1574, 262), (1590, 290), (1628, 268), (1634, 296), (1580, 356), (1546, 356)), _l(NG, 5, (1510, 330), (1552, 300), (1590, 330)), _e(CY, 1614, 280, 17, 12), _e('#3a3d40', 1712, 506, 50, 58), _e('#b9bcb8', 1712, 500, 24), _e(CY, 1712, 500, 12), _p('#3a3d40', (1158, 538), (1186, 560), (1204, 640), (1166, 602)), _l(CY, 6, (1690, 428), (1748, 424), (1764, 468)),
          _p('#4a2f55', (886, 690), (930, 698), (965, 684), (1000, 694), (1042, 686), (1040, 742), (1000, 728), (940, 716), (886, 716))]
    for t in (((1262, 300), (1320, 276), (1390, 292)), ((1314, 336), (1340, 400), (1420, 470), (1520, 440), (1620, 440)), ((1330, 360), (1400, 420), (1470, 450), (1560, 386), (1690, 412)), ((1332, 486), (1400, 520), (1480, 500), (1560, 440), (1650, 440), (1720, 470)), ((1402, 560), (1450, 590), (1520, 490), (1620, 460)), ((1180, 530), (1172, 572), (1200, 632)), ((1105, 540), (1066, 580), (1070, 642)), ((1002, 556), (990, 590), (1002, 612)), ((1130, 536), (1096, 590), (1104, 650)), ((1216, 540), (1300, 560), (1310, 640), (1400, 690)), ((1260, 530), (1350, 570), (1360, 620), (1440, 640)), ((1210, 630), (1260, 640), (1290, 690), (1330, 706)), ((1420, 700), (1500, 760), (1600, 800)), ((1480, 712), (1580, 740), (1690, 712)), ((1500, 652), (1600, 690), (1690, 680)), ((1740, 600), (1790, 560), (1856, 550)), ((1762, 640), (1800, 610), (1860, 600)), ((1780, 516), (1810, 510), (1830, 530)), ((1318, 430), (1360, 470), (1420, 480)), ((1640, 402), (1680, 440), (1660, 500))): f2.append(_l(NG, 8, *t))
    tapa = [(.05, .02), (L - .05, .02), (L - .05, He), (r1 + (L - r1) * .55, 10.6), (r1, Hc - .02), (p1 + .02, Hc - .02), (p1 + .02, hp - .02), (p0 - .02, hp - .02), (p0 - .02, Hc - .02), (r0, Hc - .02), (r0 * .45, 10.6), (.05, He)]; poligonos(s, F, f1 + f2, tapa, .03)
    # ------------------------------------------------ patinillo con sus ventanas, compresores y casetón trasero
    w = -4.6; s.pared(F.mover(w=w), rect(p0, p1, hp - .1, 11.8), [rect(p0 + .5, p0 + 1.1, 7.2, 8.6), rect(p1 - 1.4, p1 - .7, 7.2, 8.6)], '#dddbd4'); s.cara([F(p0, hp, 0), F(p1, hp, 0), F(p1, hp, w), F(p0, hp, w)], '#b8b3a8', LISO)
    for q in (rect(p0 + .5, p0 + 1.1, 7.2, 8.6), rect(p1 - 1.4, p1 - .7, 7.2, 8.6)): s.fondo(F.mover(w=w), q, -.12, '#2c3336', VIDRIO, luz=.4)
    for u, sg in ((p0, 1), (p1, -1)): N = Marco(F(u, 0, 0), -F.ez, F.ey, F.ex) if sg > 0 else Marco(F(u, 0, w), F.ez, F.ey, -F.ex); s.pared(N, rect(0, -w, hp, Hc), [], '#dddbd4'); s.caja(N, 1.2, 2.1, 6.1, 6.8, 0, .35, '#d9d9d5', LISO, 't')
    s.caja(F, p0 + .5, p1 + 1.2, Hc - .3, 12.6, -11, w - .4, '#e6e4de', ENLUCIDO, 'a'); [s.cara([F(u, 11.6, w - .38), F(u + .5, 11.6, w - .38), F(u + .5, 12.3, w - .38), F(u, 12.3, w - .38)], '#2c3336', VIDRIO, luz=.4) for u in (p0 + 1.4, p1 - .6)]
    # fachadas a las dos calles y trasera (estimadas): tres plantas con ventanas y bajo comercial
    W = largo(B, D)
    # a la calle Cartagena (Panoramax 4f432dcc): dos plantas de balcón corrido con balaustrada blanca, terrazas hondas, toldos recogidos y bajo con escaparates
    M = fachada(B, D); l = largo(B, D); OC, CB, BB, PV = '#c9a47c', '#e2cdb0', '#f1ede4', '#e8e9e7'; t_ = [(.9 + 7.45 * k, .9 + 7.45 * k + 3.3) for k in (0, 1)]; v_ = [(a + 4.35, a + 5.75) for a, _ in t_]; Y = (3.45, 6.4); xz = lambda u, w: M(u, 0, w)[[0, 2]]
    ba = [rect(.7, 3.6, .35, 2.7), rect(4.5, 5.3, .1, 2.7), rect(6.1, 7.9, 0, 2.85), rect(8.7, 11.3, .35, 2.7), rect(12.2, 15.2, 0, 2.75)]
    s.pared(M, rect(0, l, 3.2, He), [rect(a, b, y, y + 2.4) for y in Y for a, b in t_] + [rect(a, b, y + .95, y + 2.3) for y in Y for a, b in v_], OC); s.pared(M, rect(0, l, -1.5, 3.2), ba, CB)
    for y in Y:
        for a, b in t_:   # terraza hundida con su puerta corredera
            s.caja(M, a, b, y, y + 2.4, -1.15, 0, '#ab8560', ENLUCIDO, 'f', dentro=True); N = M.mover(a + .35, y, -1.1); s.caja(N, 0, 2.3, 0, 2.1, 0, .05, PV, LISO, 't'); [s.caja(N, u + .07, u + 1.08, .1, 2.0, .05, .06, '#56605f', VIDRIO, 't') for u in (0, 1.15)]
        for a, b in v_: q = rect(a, b, y + .95, y + 2.3); s.jambas(M, q, .18, OC); s.fondo(M, q, -.17, '#dfe0dc', LISO); s.caja(M, a, b, y + .95, y + 1.02, -.16, -.1, PV, LISO, 't'); s.caja(M, a, a + .07, y + .95, y + 2.3, -.16, -.1, PV, LISO, 't'); s.caja(M, b - .07, b, y + .95, y + 2.3, -.16, -.1, PV, LISO, 't')
        s.caja(M, .1, l - .1, y - .36, y, 0, .95, OC, ENLUCIDO, 't'); s.balaustrada(xz(.1, .84), xz(l - .1, .84), y, .92, BB, ENLUCIDO, .27, 5, .2)
        for u in (.1, l - .1): s.balaustrada(*((xz(u, .05), xz(u, .8)) if u > 1 else (xz(u, .8), xz(u, .05))), y, .92, BB, ENLUCIDO, .27, 5, .2)
        for u in np.linspace(.12, l - .12, 5): s.caja(M, u - .14, u + .14, y, y + 1.08, .7, .98, BB, ENLUCIDO, 'a'); s.torno(M(u, y + 1.08, .84), [(.06, 0), (.05, .06), (.13, .17), (.12, .27), (0, .35)], BB, ENLUCIDO, 8)
        for a, b in ((.3, l / 2 - .1), (l / 2 + .1, l - .3)):   # toldo recogido, con la volanta a rayas
            s.caja(M, a, b, y + 2.52, y + 2.66, 0, .42, '#d9cbb0', LISO, 't'); n = round((b - a) / .2); g_ = (b - a) / n; f, s.fino = s.fino, True; [s.cara([M(a + k * g_, y + 2.24, .42), M(a + k * g_ + g_, y + 2.24, .42), M(a + k * g_ + g_, y + 2.54, .42), M(a + k * g_, y + 2.54, .42)], '#6d4a38' if k % 2 else '#dccfb4', LISO) for k in range(n)]; s.fino = f
            for u in (a + 1.2, b - 1.2): s.barra(M(u, y + 2.5, .36), M(u, y + 1.75, .05), .035, '#e4e4e0')
    for k, q in enumerate(ba):
        s.jambas(M, q, .3 if k != 2 else 1.2, CB); s.caja(M, q[0][0], q[1][0], 2.7, 2.78, 0, .03, '#bfae92', LISO, 't')
        if k == 2: s.fondo(M, q, -1.18, '#b08c68', ENLUCIDO); N = M.mover(q[0][0] + .25, 0, -1.17); s.caja(N, 0, .95, 0, 2.3, 0, .06, PV, LISO, 't'); [s.caja(N, .16, .79, .15 + .43 * j, .45 + .43 * j, .06, .07, '#4d5656', VIDRIO, 't') for j in range(5)]
        elif k == 4: s.fondo(M, q, -.28, '#8d8a84', LISO); rayas(s, M, q[0][0], q[1][0], np.arange(.14, 2.7, .14), '#75726c', .03, -.27)
        else: s.fondo(M, q, -.28, '#39403f', VIDRIO, luz=.5); [s.caja(M, u - .03, u + .03, q[0][1], q[2][1], -.28, -.2, '#1d2122', LISO, 'tab') for u in np.linspace(q[0][0] + .03, q[1][0] - .03, max(2, round((q[1][0] - q[0][0]) / 1.3) + 1))]
    s.caja(M, 0, l, -1.5, .28, 0, .04, '#b9a68c', MARMOL, 'ta'); s.caja(M, -.1, l + .1, He - .42, He - .2, 0, .95, CB, ENLUCIDO, 't')
    for a, b, y1 in ((E, A, He),):
        M = fachada(a, b); l = largo(a, b); hs = [rect(u - .75, u + .75, v, v + 1.35) for v in (4.2, 7.1) for u in (2.4, 6.1, 9.8, 13.5)]; ba = [rect(.9, 4.9, 0, 2.8), rect(6.2, 9.8, 0, 2.8), rect(11.2, 14.9, 0, 2.8)]; s.pared(M, rect(0, l, -1.5, y1), hs + ba, '#e3d6bb')
        for q in hs: s.hueco(M, q, .2, 0, 0, '#ddd3bd', '#e9e8e4', 2, (), .35); s.caja(M, q[0][0], q[1][0], q[2][1] - .5, q[2][1], -.14, -.1, '#d9d6cc', LISO, 't')
        for q in ba: s.jambas(M, q, .25, '#cbbf a4'.replace(' ', '')); s.fondo(M, q, -.24, '#39403f', VIDRIO, luz=.5); s.caja(M, q[0][0], q[1][0], 2.35, 2.8, -.24, -.1, '#8d8f8e', LISO, 't')
        s.caja(M, 0, l, 3.2, 3.42, 0, .1, '#cdbd9b', ENLUCIDO, 't'); s.caja(M, 0, l, y1 - .22, y1, 0, .75, '#d9d4c8', ENLUCIDO, 't')
    s.pared(fachada(D, E), rect(0, L, -1.5, Hc), [], '#dddbd4'); G = fachada(D, E); [s.pared(G, q, [], '#dddbd4') for q in ([(0, He), (5.35, Hc), (5.35, Hr + .25), (0, He + .01)][:4], [(L - 5.2, Hc), (L, He), (L, He + .01), (L - 5.2, Hr)])]
    # tejados inclinados a las calles y azotea roja
    q = lambda u, h, w: F(u, h, w); s.tejado([q(-.85, He - .35, .25), q(-.85, He - .35, -W - .1)][::-1] + [q(r0, Hr + .1, .25), q(r0, Hr + .1, -W - .1)][::1], TJ); s.tejado([q(L + .85, He - .35, .25), q(L + .85, He - .35, -W - .1), q(r1, Hr + .35, -W - .1), q(r1, Hr + .35, .25)], TJ)
    s.alero(q(-.85, He - .33, .25), q(-.85, He - .33, -W), F.ex, TJ, caida=.6, paso=.5, r=.16); s.alero(q(L + .85, He - .33, .25), q(L + .85, He - .33, -W), -F.ex, TJ, caida=.6, paso=.5, r=.16)
    for a, b in ((q(-.85, He - .42, .16), q(r0, Hr, .16)), (q(L + .85, He - .42, .16), q(r1, Hr + .25, .16))): s.barra(a, b, .22, BL)
    for u, h, sg in ((r0, Hr, 1), (r1, Hr + .25, -1)): N = Marco(F(u, 0, 0), -F.ez, F.ey, F.ex) if sg > 0 else Marco(F(u, 0, -W), F.ez, F.ey, -F.ex); s.pared(N, rect(0, W, Hc - 1, h), [rect(W * .4, W * .4 + 1, Hc - .3, h - .3)], BL)
    s.cara([q(r0, Hc - .6, 0), q(r1, Hc - .6, 0), q(r1, Hc - .6, -W), q(r0, Hc - .6, -W)], '#a4594d', PLANA); s.caja(F, r0, p0, Hc - .6, Hc, -.25, 0, BL, ENLUCIDO, 'fa'); s.caja(F, p1, r1, Hc - .6, Hc, -.25, 0, BL, ENLUCIDO, 'fa')
    for u, h, w_ in ((6.35, 12.0, -1.2), (7.75, 13.0, -.9), (r1 - 2.7, 12.5, -.9), (r1 - 1.2, 12.3, -1.3)):
        M = F.mover(u, 0, w_); s.caja(M, -.32, .32, Hc - .6, h - .35, -.32, .32, BL, ENLUCIDO, 'a'); [s.caja(M, -.3, .3, h - .35 + .13 * k, h - .28 + .13 * k, -.3, .3, '#2c2b2a', LISO) for k in range(4)]
    s.barra(F(p0 + .1, Hc, -1), F(p0 + .1, Hc + 4.5, -1), .05, '#8d9092'); s.extra['apoyo'] = [list(map(float, F(L / 2, 0, 2)[[0, 2]]))]

# ================================================================ arco de la iglesia vieja, en el jardín de la plaza
@obra('torrepacheco_arco', 1217, 512)
def arco_viejo(s):
    """Portada renacentista de la primera iglesia (finales del XVI), exenta en la plaza; al fondo, la vidriera. No sustituye a ningún edificio."""
    s.extra.pop('edificio'); s.ancla = np.array((-8709.0, -4201.0)); s.extra |= dict(mugre=[.6, .52, .4], foco=.6); P, P2 = '#cdbb98', '#bba67f'; v = n_(np.array([-8679.0 + 8709, 0, -4197.0 + 4201])); F = Marco((0, 0, 0), np.cross((0, 1, 0), -v), (0, 1, 0), -v)
    R0, R1, H = 1.15, 1.85, 2.15; e = .38
    for sg in (-1, 1):
        a, b = sorted((sg * R0, sg * (R1 + .05))); s.caja(F, a - .1, b + .1, -.8, .45, -e - .08, e + .08, P2, SILLAR, 'a'); s.caja(F, a, b, .45, H - .16, -e, e, P, SILLAR, 'ab'); s.caja(F, a - .1, b + .1, H - .16, H + .04, -e - .1, e + .1, P2, SILLAR)
        f, s.fino = s.fino, True; [s.caja(F, a - .006, b + .006, y - .012, y + .012, -e - .006, e + .006, '#8d7a58', LISO) for y in (.88, 1.3, 1.72)]; s.fino = f
    n = 11
    for k in range(n):   # dovelas
        t0, t1 = math.pi * k / n + .003, math.pi * (k + 1) / n - .003; c = lambda r, t, w: F(-r * math.cos(t), H + .04 + r * math.sin(t), w); q = R1 + (.2 if k == n // 2 else .04 * (k % 2)); t = P if k % 2 else P2
        A = [c(R0, t0, e), c(q, t0, e), c(q, t1, e), c(R0, t1, e)]; B = [c(R0, t0, -e), c(q, t0, -e), c(q, t1, -e), c(R0, t1, -e)]; s.cara(A[::-1], t, SILLAR); s.cara(B, t, SILLAR)
        for i in range(4): j = (i + 1) % 4; s.cara([A[i], A[j], B[j], B[i]], t, SILLAR)
    s.torno((0, 0, 0), [(4.2, -.3), (4.2, .32), (3.9, .36), (3.9, .1)], '#a9a398', LISO, 24); s.torno((0, 0, 0), [(3.9, .14), (0, .16)], '#5d6b36', ENLUCIDO, 20)
    r = random.Random(3)
    for k in range(16): a = 2 * math.pi * k / 16; p = np.array([3.5 * math.cos(a), .1, 3.5 * math.sin(a)]); s.torno(p, [(.0, 0), (.3, .08), (.42 + r.random() * .1, .28), (.34, .5), (.18, .62 + r.random() * .15), (0, .74)], r.choice(['#3f5a2a', '#4b6532', '#57432f']), ENLUCIDO, 9)
    s.extra['apoyo'] = [[0, 0]]

# ================================================================ iglesia de Nuestra Señora del Rosario: sustituye a la versión de lugares.py (la fachada oeste no se parecía a la foto)
@obra('torrepacheco', 1217)
def torre_pacheco(s):
    """Iglesia de Nuestra Señora del Rosario: pirámide de teja, entrada con tejado bajo entre dos bandas de vidriera, y torre exenta con cruz y reloj. Fotos: Anidae, CC BY 4.0, y guía turística municipal (fachada oeste)."""
    C = s.ancla; HO, TJ, NG, PI = '#a59479', '#756454', '#35363a', '#b9b19c'; s.extra |= dict(mugre=[.42, .36, .28], foco=.75, quita=[10009])
    Q = [np.array(p) - C for p in ((-8695.2, -4204.0), (-8689.4, -4186.9), (-8672.6, -4179.4), (-8664.6, -4192.6), (-8665.6, -4206.6), (-8679.8, -4211.9))]
    ap2 = np.array([-8674.9, -4195.3]) - C; ab2 = np.array([-8677.6, -4196.6]) - C; HE, HP, HB = 3.1, 20.5, 15.2; up = lambda q, h: np.array([q[0], h, q[1]]); ap = up(ap2, HP); ab = up(ab2, HB); n = len(Q); VI = 0; BAJO = (0, 5)   # BAJO: faldones del tejado de la entrada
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
        ap, S_ap = (ab, ap) if i in BAJO else (ap, ap)
        nn = n_(np.cross(b - a, ap - a)); nn = nn if nn[1] > 0 else -nn; L0 = np.linalg.norm(b - a); S0 = np.linalg.norm(ap - m); k = round(S0 / .36)
        for j in range(k):
            t0, t1 = j / k, min(.985, (j + 1) / k); P = [a + (ap - a) * t0 + nn * .055, b + (ap - b) * t0 + nn * .055, b + (ap - b) * t1 + nn * .012, a + (ap - a) * t1 + nn * .012]; h0 = S0 * t0; v = s.rnd.uniform(.9, 1.08); tt = tuple(int(x * v) for x in hexa(TJ)); o = s.rnd.uniform(0, 2)
            s.cara(P, tt, PLANA, [(o - L0 * (1 - t0) / 2, j / 3), (o + L0 * (1 - t0) / 2, j / 3), (o + L0 * (1 - t1) / 2, (j + 1) / 3), (o - L0 * (1 - t1) / 2, (j + 1) / 3)])
            s.cara([P[0] - nn * .055, P[1] - nn * .055, P[1], P[0]], tuple(int(x * .5) for x in tt), PLANA)
        s.cara([a - (0, .02, 0), up(ce, HE + .4), b - (0, .02, 0)][::1], '#5a5047', ENLUCIDO); q = n_(m - ap); s.cara([a - (0, .12, 0), b - (0, .12, 0), b + (0, .06, 0), a + (0, .06, 0)], NG, LISO); ap = S_ap
    s.rug = .8
    for i in range(n): s.barra(E_[i] + (0, .05, 0), ab if i == 0 else ap, .2 if i not in (1, 5) else .34, '#5b4d40' if i not in (1, 5) else NG, lados=6)
    s.rug = None
    # las dos bandas caladas de hormigón y vidrio, entre el tejado bajo y las limas de la pirámide
    COL = ['#1c2c4a', '#14304a', '#23424a', '#27303a', '#3a2a24', '#1e3a34', '#4a3620', '#20264a']
    for i in (1, 5):
        a = E_[i] + (0, .05, 0); e = n_(ap - a); La = np.linalg.norm(ap - a); d = ab - a; xb = np.dot(d, e); v = d - e * xb; hb = np.linalg.norm(v); v /= hb; nn = n_(np.cross(e, v)); nn = nn if np.dot(nn[[0, 2]], (Q[0] - ap2)) > 0 else -nn; K = Marco(a, e, v, nn); t = [a, ap, ab]
        s.cara(t if np.dot(np.cross(t[1] - t[0], t[2] - t[0]), nn) > 0 else t[::-1], '#c4b18e', ENLUCIDO); s.barra(a, ab, .16, NG, lados=4); y = .28
        while y < hb - .3:
            h = s.rnd.choice([.2, .3, .42]); x0, x1 = (y + h) / hb * xb + .35, La - (y + h) / hb * (La - xb) - .3; x = x0
            while x < x1 - .1:
                g = min(s.rnd.choice([.09, .12, .2, .32, .45]), x1 - x); sk = s.rnd.uniform(-.05, .05)
                if s.rnd.random() < .88: q = [K(x, y, .015), K(x + g, y + sk, .015), K(x + g + sk, y + h, .015), K(x + sk * .6, y + h - sk, .015)]; s.cara(q if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), nn) > 0 else q[::-1], s.rnd.choice(COL), VIDRIO, luz=s.rnd.choice([.1, .35, .6]))
                x += g + s.rnd.uniform(.08, .2)
            y += h + s.rnd.uniform(.08, .14)
    # puertas de bronce oscuro con relieves, a la plaza
    M = fachada(Q[0], Q[1]); L = largo(Q[0], Q[1])
    for u in (L / 2 - 4.6, L / 2 + .9): s.caja(M, u, u + 4.0, .05, 2.6, 0, .1, '#3c4045', LISO); f, s.fino = s.fino, True; [s.caja(M, u + .1 + 1.3 * k, u + 1.3 + 1.3 * k, .15, 2.5, .1, .14, '#4a4f55', LISO) for k in range(3)]; s.fino = f
    s.caja(M, L / 2 - .3, L / 2 + .6, .7, 2.1, 0, .1, '#a8764e', SILLAR)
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
        cu = rect(L / 2 - .62, L / 2 + .62, H1 + .75, H1 + 2.2) if i else rect(0, -.001, 0, 0); s.pared(M, rect(0, L, H1, H2), [cu] if i else [], '#b9c3c0', LISO); f = s.fino
        if i: s.jambas(M, cu, .5, '#d9dcda', LISO); s.marco(M, cu, .09, .04, '#e2e5e3', LISO)
        else: s.caja(M, L / 2 - .09, L / 2 + .09, 18.6, 24.0, .05, .17, '#8b979a', LISO); s.caja(M, L / 2 - 1.35, L / 2 + 1.35, 22.2, 22.38, .05, .17, '#8b979a', LISO)
        s.fino = True
        for y in np.arange(H1 + .02, H2, .4): s.caja(M, 0, L, y, y + .025, 0, .018, '#7f8b89', LISO, 'tid') if not (cu[0][1] - .05 < y < cu[2][1] + .05) else [s.caja(M, p, q_, y, y + .025, 0, .018, '#7f8b89', LISO, 'tid') for p, q_ in ((0, L / 2 - .72), (L / 2 + .72, L))]
        s.fino = f; r = [M(L / 2 + 1.25 * math.cos(t), 28.5 + 1.25 * math.sin(t), .04) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
        if i % 2 == 0: s.cara(r, '#dfe8e6', LISO, luz=.4); s.barra(M(L / 2, 28.5, .08), M(L / 2 + .55, 28.95, .08), .09, '#39474a'); s.barra(M(L / 2, 28.5, .08), M(L / 2 - .1, 29.5, .08), .07, '#39474a'); [s.barra(M(L / 2 + 1.0 * math.cos(t), 28.5 + 1.0 * math.sin(t), .07), M(L / 2 + 1.16 * math.cos(t), 28.5 + 1.16 * math.sin(t), .07), .07, '#39474a', lados=3) for t in np.arange(12) * math.pi / 6]
        if i: campana(s, M(L / 2, H1 + 1.05, -.8), .4)
        if i: s.caja(M, L / 2 - .62, L / 2 + .62, H1 + 1.95, H1 + 2.1, -.9, -.7, '#4a4c4c', LISO)
        for u in (0, L / 2, L): s.barra(M(u, H2, -.06), M(u, H3, -.06), .08 if u != L / 2 else .05, '#9dbdbe')
        for k, y in enumerate(np.linspace(H2 + .1, H3, 13)): s.barra(M(0, y, -.06), M(L, y, -.06), .055 if k in (0, 9) else .035, '#9dbdbe')
        s.fino = True
        for u in np.linspace(0, L, 9)[1:-1]: s.barra(M(u, H2, -.03), M(u, H3, -.03), .02, '#8fb0b1', lados=3)
        s.fino = f
        for k in range(4): y0 = H2 + .1 + k * .95; s.cara([M(L * .06, y0, -.1), M(L * .94, y0, -.1), M(L * .94, y0 + .18, -.1), M(L * .06, y0 + .18, -.1)], '#93bdc0', VIDRIO, luz=.5)
    s.cara([up(t, H2 + .02) for t in T][::-1], '#7a8583', LISO); s.cara([up(t, H1 + .4) for t in T][::-1], '#3a3d3d', LISO); s.torno(up(np.mean(T, 0), H2), [(.05, 0), (.05, 5.0), (0, 5.01)], '#8d9895', LISO, 6)
    s.extra['apoyo'] = [list(map(float, (Q[3] + Q[4]) / 2 * 1.03))]
