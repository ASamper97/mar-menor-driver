"""San Javier: Ayuntamiento, Teatro y Auditorio del parque Almansa y Museo. Referencias (solo para mirar) y qué es dato o estimación: docs/pueblos/sanjavier.md."""
from lugares import *
from lugares_sanpedro import bandera

def planta(s, P):
    """Contorno del mundo a local, con las fachadas mirando hacia fuera."""
    P = [np.array(p, float) - s.ancla for p in P]; a = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(P, P[1:] + P[:1])); return P if a < 0 else P[::-1]
def losa(s, P, y, t, capa=PLANA):
    """Cubierta o suelo plano de contorno cualquiera (también cóncavo)."""
    for f in geometry.tessellate_polygon([[Vector((p[0], p[1], 0)) for p in P]]):
        q = [np.array((P[i][0], y, P[i][1])) for i in f]; s.cara(q if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else q[::-1], t, capa)
def cota(x, z, mem={}):
    """Altura del terreno (data/elevation.png), para lo que se apoya lejos del edificio."""
    if not mem:
        mem['m'] = json.load(open(os.path.join(RAIZ, 'data', 'terrain.json')))['elevation']; im = np.asarray(Image.open(os.path.join(RAIZ, 'data', 'elevation.png')).convert('RGB')).astype(int); mem['e'] = ((im[..., 0] << 8) | im[..., 1]) - 32768
    m, e = mem['m'], mem['e']; fx, fz = (x - m['x0']) / m['step'], (z - m['z0']) / m['step']; i, j = int(fx), int(fz); u, v = fx - i, fz - j
    return ((e[j, i] * (1 - u) + e[j, i + 1] * u) * (1 - v) + (e[j + 1, i] * (1 - u) + e[j + 1, i + 1] * u) * v) / 10
def suelo(s, p): return cota(p[0] + s.ancla[0], p[1] + s.ancla[1]) - max(cota(q[0] + s.ancla[0], q[1] + s.ancla[1]) for q in s.extra['apoyo'])   # p en local
def tono(s, c, k=.1): j = s.rnd.uniform(1 - k, 1 + k); return tuple(min(255, int(x * j)) for x in hexa(c))
def bulto(s, G, t, cerrada=False):
    """Seto: malla con las caras de tono desigual."""
    G = np.asarray(G, float); ni, nj = G.shape[:2]
    for i in range(ni if cerrada else ni - 1):
        for j in range(nj - 1): s.cara([G[i, j], G[(i + 1) % ni, j], G[(i + 1) % ni, j + 1], G[i, j + 1]], tono(s, t, .1), ENLUCIDO)

# ================================================================ Ayuntamiento
PIE, PIE2, ORO, ALU, MAD = '#ddd2c1', '#e3d9c9', ['#97733f', '#8a6636', '#a8834e', '#745029', '#9c7540', '#7f5731', '#b08f5c'], '#a9adab', '#4f3226'
def mata(s, o, r, t):
    """Mata redonda de jardinera."""
    s.rejilla([[np.asarray(o) + (q * math.cos(a) * j, y, q * math.sin(a) * j) for q, y in ((r * .6, 0), (r, r * .45), (r * .93, r * .95), (r * .55, r * 1.4), (0, r * 1.52))] for a in np.linspace(0, 2 * math.pi, 9)[:8] for j in [s.rnd.uniform(.8, 1.12)]][::-1], tono(s, t, .25), ENLUCIDO, cerrada=True)
def cinta(s, M, u0, u1, v0, v1, w=-.42, paso=1.0, luz=.3):
    """Ventana corrida: vidrios de tono desigual (cortinas), montantes de aluminio y travesaño en los practicables."""
    n = max(1, round((u1 - u0) / paso)); f = s.fino
    for k in range(n):
        a, b = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n; s.fondo(M, rect(a, b, v0, v1), w, s.rnd.choice(['#6d8a94', '#7b99a2', '#8ea6ab', '#62808b', '#87999a', '#9dadaa', '#4a626c']), VIDRIO, luz=luz * s.rnd.choice([0, 1, 1, 1.4]))
        s.caja(M, a - .035, a + .035, v0, v1, w, w + .09, ALU, LISO, 'tab')
        if k % 2: s.fino = True; v = v0 + (v1 - v0) * .7; s.caja(M, a, b, v - .03, v + .03, w, w + .06, ALU, LISO, 'tid'); s.fino = f
    s.caja(M, u1 - .035, u1 + .035, v0, v1, w, w + .09, ALU, LISO, 'tab')
    for v in (v0 + .03, v1 - .03): s.caja(M, u0, u1, v - .04, v + .04, w, w + .08, ALU, LISO, 'tid')
def banda(s, M, u0, u1, v0, v1, t=PIE, d=.45, sin='', juntas=True):
    """Franja aplacada en piedra clara, con sus cantos."""
    s.pared(M, rect(u0, u1, v0, v1), [], t, MARMOL); s.caja(M, u0, u1, v0, v1, -d, 0, t, MARMOL, 'tf' + sin)
    if juntas:
        f, s.fino = s.fino, True
        for v in np.arange(v0 + .62, v1 - .2, .62): s.caja(M, u0, u1, v - .008, v + .008, 0, .004, '#a99d8b', LISO, 'tidab')
        s.fino = f

@obra('sanjavier_ayto', 64623)
def ayuntamiento(s):
    """Foto: Joanbanjo, 20-12-2019, CC BY-SA 4.0 (Commons «Ajuntament, San Javier»). Alturas y ritmo, medidos en la foto; trasera y testero sur, estimados."""
    s.extra |= dict(quita=[64619, 64620, 64621, 64622, 64624, 64625], mugre=[.8, .75, .66], foco=.5); C = s.ancla
    B, A = np.array((1809.4, -11096.9)) - C, np.array((1760.2, -11133.9)) - C; F = fachada(B, A); L = largo(A, B); X = lambda u, w=0: F(u, 0, w)[[0, 2]]
    Q = [np.array(p) - C for p in ((1749.7, -11118.9), (1789.9, -11080.7), (1792.5, -11083.9), (1798.4, -11085.6))]
    s.extra['apoyo'] = [list(map(float, X(u, 3))) for u in (5, 30, 55)]
    caras = [(F, L), (fachada(A, Q[0]), largo(A, Q[0])), (fachada(Q[3], B), largo(Q[3], B))]; pc = 39.0
    for k, (M, W) in enumerate(caras):
        if k == 0:
            banda(s, M, 0, pc - 2.4, -1.5, .7); banda(s, M, pc + 3.3, W, -1.5, .7); cinta(s, M, .5, pc - 2.4, .7, 2.6); cinta(s, M, pc + 3.3, W - .4, .7, 2.6)
            banda(s, M, 0, pc - 2.75, 2.6, 4.8); banda(s, M, pc + 2.55, W, 2.6, 4.8); banda(s, M, pc - 4.7, pc - 3.0, 4.8, 6.25, sin='ab'); banda(s, M, pc + 3.0, pc + 4.7, 4.8, 6.25, sin='ab')
            cinta(s, M, .3, pc - 4.7, 4.8, 6.25); cinta(s, M, pc + 4.7, W - .3, 4.8, 6.25); cinta(s, M, pc - 3.0, pc + 3.0, 4.75, 6.25, -.4); cinta(s, M, pc - 3.0, pc - 2.0, 6.25, 10.4, -.4); cinta(s, M, pc + 2.0, pc + 3.0, 6.25, 10.4, -.4)
            banda(s, M, 0, pc - 3.0, 6.25, 8.45); banda(s, M, pc + 3.0, W, 6.25, 8.45); cinta(s, M, .3, pc - 3.0, 8.45, 10.4); cinta(s, M, pc + 3.0, W - .3, 8.45, 10.4)
        else:
            for v0, v1 in ((-1.5, .7), (2.6, 4.8), (6.25, 8.45)): banda(s, M, 0, W, v0, v1)
            for v0, v1 in ((.7, 2.6), (4.8, 6.25), (8.45, 10.4)): cinta(s, M, .3, W - .3, v0, v1, paso=1.2)
        for v0, v1 in ((.7, 2.6), (4.8, 6.25), (8.45, 10.4)):   # machones de esquina, retranqueados
            for u in (0, W - .32): s.caja(M, u, u + .32, v0, v1, -.6, -.2, PIE, MARMOL, 'tab')
        banda(s, M, 0, W, 10.75, 12.2, PIE2); s.caja(M, -.2, W + .2, 12.2, 12.28, -.5, .08, '#e0d8c8', LISO, 'ta')
    # visera de la última planta, forrada de madera por debajo
    cam = [Q[3], B, A, Q[0]]; s.corn(cam, 10.4, 1.35, .36, '#c3bbab', LISO, perfil=[(0, 0), (1, .0), (1, 1), (0, 1)])
    for M, W in caras: s.cara([M(-1.3, 10.39, 0), M(W + 1.3, 10.39, 0), M(W + 1.3, 10.39, 1.33), M(-1.3, 10.39, 1.33)], MAD, LISO)
    # ------------------------------------------------ paño dorado con el reloj
    P = F.mover(pc, 0, 1.4); h0, h1, r = 6.15, 12.55, 2.2
    for j in range(16):
        for i in range(8):
            a = -r + 2 * r * i / 8; v = h0 + (h1 - h0) * j / 16; s.cara([P(a, v), P(a + 2 * r / 8, v), P(a + 2 * r / 8, v + (h1 - h0) / 16), P(a, v + (h1 - h0) / 16)], tono(s, s.rnd.choice(ORO), .1), MARMOL)
    for j in range(8):
        v = h0 + (h1 - h0) * j / 8; g = (h1 - h0) / 8
        for u, sg in ((-r, 0), (r, 1)): s.cara([P(u, v, 0), P(u, v, -1.95), P(u, v + g, -1.95), P(u, v + g, 0)][::1 if sg else -1], tono(s, s.rnd.choice(ORO)), MARMOL)
    s.cara([P(-r, h1, 0), P(r, h1, 0), P(r, h1, -1.95), P(-r, h1, -1.95)], ORO[0], MARMOL); s.cara([P(-r, h0, -1.95), P(r, h0, -1.95), P(r, h0, 0), P(-r, h0, 0)], ORO[3], MARMOL)
    O = P.mover(0, 9.65, .02); neg = '#1a1613'
    def trazo(a, r0, r1, g, w=.0): t = np.array([math.sin(a), math.cos(a)]); q = np.array([t[1], -t[0]]) * g / 2; m = Marco(O.o, O.ex, O.ey, O.ez); s.cara([m(*(t * r0 + q), .05 + w), m(*(t * r1 + q), .05 + w), m(*(t * r1 - q), .05 + w), m(*(t * r0 - q), .05 + w)], neg, LISO)
    for h in range(12): trazo(h * math.pi / 6, 1.16, 1.56, .12)
    trazo((10 + 9 / 60) * math.pi / 6, -.15, .85, .12, .02); trazo(9 * math.pi / 30, -.2, 1.35, .08, .03)
    # ------------------------------------------------ entrada: friso dorado, jardineras voladas y puertas
    for j in range(5):
        for i in range(10): a = pc - 2.75 + 5.3 * i / 10; v = 2.6 + 2.15 * j / 5; s.cara([F(a, v, -.12), F(a + .53, v, -.12), F(a + .53, v + .43, -.12), F(a, v + .43, -.12)], tono(s, s.rnd.choice(ORO)), MARMOL)
    for a, b in ((pc - 6.2, pc - 1.85), (pc + 2.4, pc + 6.9)):
        s.caja(F, a, b, 2.6, 4.1, 0, 1.15, PIE2, MARMOL, 't'); s.caja(F, a + .15, b - .15, 4.0, 4.3, .15, 1.0, '#3f5a2c', ENLUCIDO, 'ta')
    s.cara([F(pc - 2.4, 2.6, -2.4), F(pc + 3.3, 2.6, -2.4), F(pc + 3.3, 2.6, 0), F(pc - 2.4, 2.6, 0)], MAD, LISO); G = F.mover(pc - 2.4, 0, -2.4); s.caja(F, pc - 2.4, pc + 3.3, 0, 2.6, -2.4, 0, PIE, MARMOL, 'abft', True)
    s.fondo(G, rect(0, 5.7, 0, 2.6), 0, '#10161a', VIDRIO, luz=.7)
    for u in (0, .9, 1.9, 2.85, 3.8, 4.8, 5.66): s.caja(G, u, u + .06, 0, 2.6, 0, .08, '#8b8f8e', LISO, 'tab')
    s.caja(G, 0, 5.7, 2.05, 2.15, 0, .1, '#8b8f8e', LISO, 'tid'); s.cara([F(pc - 2.4, .03, 0), F(pc + 3.3, .03, 0), F(pc + 3.3, .03, -2.4), F(pc - 2.4, .03, -2.4)], '#a8a193', MARMOL)
    m = F.mover(pc, 0, 1.19); # rótulo genérico sobre la jardinera de la derecha
    s.texto(lambda x, y: m(4.65 + x, 3.15 + y), 'AYUNTAMIENTO', .3, '#4b4238', sep=1.1)
    # ------------------------------------------------ trasera (estimada) y terraza
    Z = [A, Q[0], Q[1], Q[2], Q[3], B]
    for a, b in ((Q[0], Q[1]), (Q[1], Q[2]), (Q[2], Q[3])):
        M = fachada(a, b); W = largo(a, b); hs = [rect(c - .8, c + .8, v, v + 1.3) for v in (1.2, 4.9, 8.6) for c in np.arange(2.2, W - 1.5, 3.4)]; s.pared(M, rect(0, W, -1.5, 12.2), hs, PIE)
        for q in hs: s.jambas(M, q, .2, PIE); s.ventana(M, q, .16, ALU, 2, (), vidrio=cristal(s))
    losa(s, Z, 11.3, '#a39d92', PLANA)
    # ------------------------------------------------ ático retranqueado y tejado a cuatro aguas
    e0, e1, w0, w1 = 4.6, 57.2, -1.1, -10.6
    s.caja(F, e0 + 1.2, pc - 8.4, 11.3, 13.5, w1 + 1, -3.6, '#6f655a', ENLUCIDO, 'ab'); s.caja(F, pc + 2.4, e1 - 1.6, 11.3, 13.5, w1 + 1, -4.4, '#6f655a', ENLUCIDO, 'ab'); s.caja(F, pc - 8.4, pc + 2.4, 11.3, 13.5, w1 + 1, -2.4, PIE, MARMOL, 'abf')
    cinta(s, F, pc - 8.4, pc - 2.2, 12.2, 13.3, -2.4); cinta(s, F, e0 + 1.4, pc - 8.6, 12.1, 13.3, -3.62, 1.5, .1); cinta(s, F, pc + 2.6, e1 - 1.8, 12.1, 13.3, -4.42, 1.5, .1)
    s.caja(F, e0, e1, 13.5, 13.95, w1, w0, '#cfc6b5', MARMOL, 'ab'); s.cara([F(e0, 13.5, w1), F(e1, 13.5, w1), F(e1, 13.5, w0), F(e0, 13.5, w0)], MAD, LISO)
    T, wm, y0, y1, g = '#b07c58', (w0 + w1) / 2, 13.95, 15.55, 4.6; q = [F(e0 - .1, y0, w0 + .1), F(e1 + .1, y0, w0 + .1), F(e1 + .1, y0, w1 - .1), F(e0 - .1, y0, w1 - .1)]; c0, c1 = F(e0 + g, y1, wm), F(e1 - g, y1, wm)
    for p in ([q[0], q[1], c1, c0], [q[2], q[3], c0, c1], [q[1], q[2], c1], [q[3], q[0], c0]): s.tejado(p, T)
    s.alero(q[0], q[1], -F.ez, T, paso=.3, r=.1); s.barra(c0, c1, .22, '#a26f4d', TEJA, 6)
    for a, b in ((q[1], c1), (q[0], c0)): s.barra(a, b, .2, '#a26f4d', TEJA, 6)
    s.caja(F, 10, 16, 11.3, 14.2, -15, -11.2, PIE2, ENLUCIDO, 'a'); s.caja(F, 40, 47, 11.3, 13.6, -15, -11.4, PIE2, ENLUCIDO, 'a')
    a = F(44, 15.3, -8); up = np.array([0, 1., 0]); f, s.fino = s.fino, True
    for k in range(3): t = 2 * math.pi * k / 3; o = np.array([math.cos(t), 0, math.sin(t)]) * .2; s.barra(a + o, a + o * .4 + up * 7.5, .04, '#8d8f92', lados=3)
    for k in range(14): t = k * 2 * math.pi / 3; h = k * .52; o = lambda t, h: np.array([math.cos(t), 0, math.sin(t)]) * .2 * (1 - .6 * h / 7.5) + up * h; s.barra(a + o(t, h), a + o(t + 2 * math.pi / 3, h + .5), .025, '#8d8f92', lados=3)
    for h, l in ((5.9, 1.1), (6.6, .8), (4.6, .7)): s.barra(a + up * h - F.ex * l, a + up * h + F.ex * l * .4, .03, '#8d8f92', lados=3)
    s.barra(F(47.5, 15, -8), F(47.5, 19.5, -8), .05, '#8d8f92', lados=4); s.fino = f
    # ------------------------------------------------ banderas
    d = n_(F.ex * .9 + F.ez * .4); d = (d[0], d[2]); RO, GU = '#a81f29', '#dba51c'
    for u, fr in ((49.0, lambda x, y: '#7c1d2e' if x > .3 or y > .45 else '#a0705a'), (54.0, lambda x, y: GU if .25 < y < .75 else RO), (59.0, lambda x, y: '#2f6fb5' if x < .8 else '#3f86c8')): bandera(s, F(u, -.2, 3.2), 7.9, fr, d)
    # ------------------------------------------------ velas de sombra sobre los juegos y jardineras de mármol ante la iglesia (posición: ortofoto)
    V = lambda x, z, y: np.array((x - C[0], y, z - C[1]))
    for tri in ([V(1769.2, -11146, 5.6), V(1763, -11136.2, 3.7), V(1777.4, -11132.4, 5.2)], [V(1763.4, -11135.6, 4.6), V(1768.8, -11131.3, 3.5), V(1777.4, -11132.2, 5.9)], [V(1771.6, -11146, 4.4), V(1778.4, -11145.2, 5.4), V(1777.8, -11132.4, 3.8)]):
        n = 8; c = sum(tri) / 3; s.rug = .8
        def pt(i, j): a, b = i / n, j / n; g = 1 - a - b; p = tri[0] * g + tri[1] * a + tri[2] * b; return p + (c - p) * .24 * 3 * (a * b + b * g + g * a) * (1 if min(a, b, g) < 1e-6 else 1)
        for i in range(n):
            for j in range(n - i):
                for t in ([(i, j), (i + 1, j), (i, j + 1)], [(i + 1, j), (i + 1, j + 1), (i, j + 1)]):
                    if sum(t[1]) > n: continue
                    q = [pt(*k) for k in t]; s.cara(q, '#ece9e2', LISO); s.cara(q[::-1], '#cfcbc2', LISO)
        s.rug = None
        for p in tri: o = p - c; o[1] = 0; o = n_(o); y = suelo(s, p[[0, 2]]); s.barra((p + o * .5) * (1, 0, 1) + (0, y, 0), p + o * .15 + (0, .5, 0), .3, '#f0f0ee', lados=8, g2=.22)
    for x, z in ((1794.0, -11171.6), (1785.0, -11157.4)):
        e = n_(np.array((60, 0, -76.))); M = Marco(V(x, z, cota(x, z) - max(cota(q[0] + C[0], q[1] + C[1]) for q in s.extra['apoyo']) + .1), e, (0, 1, 0), np.cross(e, (0, 1, 0))); a, b = 4.3, 1.35
        for u0, u1, w0_, w1_ in ((-a, a, b - .3, b), (-a, a, -b, -b + .3), (-a, -a + .3, -b, b), (a - .3, a, -b, b)): s.caja(M, u0, u1, -.6, .62, w0_, w1_, '#dcdad5', MARMOL, 'a')
        s.caja(M, -a, a, 0, .5, -b, b, '#6b5a45', ENLUCIDO, 'atfid')
        f, s.fino = s.fino, True
        for k in range(26):
            u, w, r_ = s.rnd.uniform(-a + .7, a - .7), s.rnd.uniform(-b + .55, b - .55), s.rnd.uniform(.28, .5); mata(s, M(u, .45, w), r_, '#4d6a35')
        s.fino = f

# ================================================================ Teatro del parque Almansa
PQ = lambda *l: [(1790 + x * .17333, -11070 + y * .17333, r) for x, y, r in l]      # de píxeles de la ortofoto de trabajo a metros
ALCORQUES = PQ((785, 485, 2.4), (826, 487, 2.4), (905, 482, 2.5), (1010, 640, 2.4), (1045, 605, 2.4), (1095, 590, 2.4), (975, 600, 2.3), (1060, 655, 2.3), (935, 572, 6.2), (700, 440, 2.6), (287, 893, 2.4), (270, 930, 2.2), (357, 985, 2.4), (485, 965, 3.2), (635, 1198, 2.2), (635, 1240, 2.2), (650, 1286, 2.2), (385, 1283, 2.0))
BL, BL2, MET = '#e4e6e4', '#cfd3d2', '#c4c9c9'
def nervada(s, a, b, v0, v1, huecos=(), paso=1.05, t=BL):
    """Muro de paneles blancos con nervio vertical en cada junta."""
    M = fachada(a, b); W = largo(a, b); s.pared(M, rect(0, W, v0, v1), list(huecos), t); n = max(1, round(W / paso))
    for k in range(n + 1):
        u = min(max(W * k / n, .04), W - .04); tr = [(max(v0, 0), v1)]
        for q in huecos:
            if q[0][0] - .05 < u < q[1][0] + .05: tr = [x for c, d in tr for x in ((c, min(d, q[0][1])), (max(c, q[2][1]), d)) if x[1] - x[0] > .1]
        for c, d in tr: s.caja(M, u - .03, u + .03, c, d, 0, .035, '#d9dcdb', LISO, 'tab')
    return M, W

@obra('sanjavier_teatro', 65025, 880)
def teatro(s):
    """Fotos aérea y a pie: web de turismo de la Región de Murcia. Alturas sacadas de la perspectiva de esas fotos (±15 %)."""
    s.extra |= dict(quita=[65020, 65024], mugre=[.8, .8, .78], foco=.45); C = s.ancla; f = lambda *p: np.array(p, float) - C
    A, B, C_, D = f(1903.3, -10955.5), f(1921., -10929.4), f(1942.4, -10943.7), f(1925., -10969.5); d1, d2 = n_(B - A), n_(D - A); LA, LB = largo(A, B), largo(A, D)
    P = lambda a, b: A + d1 * a + d2 * b      # a: a lo largo (hacia la torre); b: desde el parque hacia la plaza dorada
    ht, hm, hf, hl, sb, at = 19.0, 10.8, 9.4, 4.6, 4.7, LA - 14.7
    def cubo(q, v0, v1, peto=.45, techo=MET, h={}):
        q = [np.array(p) for p in q]; a = sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(q, q[1:] + q[:1])); q = q if a < 0 else q[::-1]
        for k, (a, b) in enumerate(zip(q, q[1:] + q[:1])): nervada(s, a, b, v0, v1, h.get(k, ()))
        losa(s, q, v1 - peto, techo, LISO); s.corn(q, v1 - .02, .05, .08, '#f0f1ef', LISO, True, perfil=[(0, 0), (1, 0), (1, 1), (-6, 1)])
        for a, b in zip(q, q[1:] + q[:1]): m = fachada(b, a); s.cara([m(0, v1 - peto, .3), m(largo(a, b), v1 - peto, .3), m(largo(a, b), v1, .3), m(0, v1, .3)], BL2, LISO)
    cubo([P(at, sb), P(LA, sb), P(LA, LB), P(at, LB)], -1.5, ht)                      # torre de escena
    cubo([P(0, sb), P(at, sb), P(at, LB), P(0, LB)], -1.5, hm)                         # sala
    # aire de instalaciones en el extremo de la cubierta de la sala, y juntas de chapa en las cubiertas
    s.caja(Marco((*P(0, 0)[[0]], 0, P(0, 0)[1]), (d2[0], 0, d2[1]), (0, 1, 0), (d1[0], 0, d1[1])), sb + 1, LB - 1, hm - .44, hm - .43, .6, 3.6, '#3b4145', LISO, 'a')
    R = Marco((A[0], 0, A[1]), (d2[0], 0, d2[1]), (0, 1, 0), (d1[0], 0, d1[1]))
    for w0, w1, y in ((4, at, hm - .45), (at + .4, LA - .4, ht - .45)):
        for w in np.arange(w0 + .8, w1, 1.3): s.caja(R, sb + .4, LB - .4, y, y + .06, w - .03, w + .03, '#aeb4b4', LISO, 'aid')
    # muro bajo hacia el parque, con el patio detrás
    nervada(s, P(0, 0), P(LA, 0), -1.5, hl); nervada(s, P(LA, 0), P(LA, sb), -1.5, hl); m = fachada(P(LA, 0), P(0, 0)); s.cara([m(0, 0, .25), m(LA, 0, .25), m(LA, hl, .25), m(0, hl, .25)], BL2, LISO); s.caja(fachada(P(0, 0), P(LA, 0)), 0, LA, hl - .02, hl + .05, -.25, .05, '#f0f1ef', LISO, 'a')
    losa(s, [P(0, .2), P(LA, .2), P(LA, sb), P(0, sb)], 3.4, '#8f9596', LISO)
    # ------------------------------------------------ pabellón de dos plantas hacia la avenida, con su fila de troneras
    E = [f(1947.2, -10962.4), f(1951.7, -10972.1), f(1922.2, -10985.2), f(1918.4, -10976.)]; q = E if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(E, E[1:] + E[:1])) < 0 else E[::-1]
    k = max(range(4), key=lambda i: (largo(q[i], q[(i + 1) % 4]) > 30) * -(q[i][1] + q[(i + 1) % 4][1])); W = largo(q[k], q[(k + 1) % 4]); n = 21; hs = [rect(c - .2, c + .2, 4.7, 6.2) for c in np.linspace(3.9, W - 1.4, n)] + [rect(.5, 4.3, .5, 2.2), rect(W - 2.0, W - 1.1, 1.9, 2.6)]
    cubo(q, -1.5, hf, h={k: hs}); M = fachada(q[k], q[(k + 1) % 4])
    for h in hs: s.jambas(M, h, .3, BL2, LISO); s.fondo(M, h, -.28, '#2b3438', VIDRIO, luz=.35)
    for v in (3.35, 6.75): s.caja(M, 0, W, v - .02, v + .02, 0, .02, '#b9bfbe', LISO, 'tidab')
    u = M(W - 6.5, hf - .3, -4); s.caja(Marco(u, M.ex, M.ey, M.ez), 0, 1.1, 0, 1.6, -.5, .5, '#aeb3b4', LISO, 'a'); s.caja(Marco(u, M.ex, M.ey, M.ez), 1.4, 2.4, 0, 1.6, -.5, .5, '#6f777b', LISO, 'a')
    # ------------------------------------------------ cuerpo bajo (sala multiusos y cafetería)
    G = [f(*p) for p in ((1921.8, -10974.3), (1918.4, -10976), (1920.2, -10980.7), (1913.6, -10983.6), (1913., -10982.), (1895.9, -10989.7), (1884.1, -10965.1), (1900.7, -10957.2), (1901.6, -10959.2), (1906.1, -10957.1), (1925., -10969.5))]
    G = G if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(G, G[1:] + G[:1])) < 0 else G[::-1]
    for a, b in zip(G, G[1:] + G[:1]):
        W = largo(a, b); M = fachada(a, b); hs = []
        if M.ez[2] > .5 and W > 15: hs = [rect(.9, 5.6, 1.1, 2.6)] + [rect(c - .28, c + .28, 1.1, 2.7) for c in np.linspace(7.0, 13.0, 6)] + [rect(W - 3.6, W - .2, 0, 3.1)]      # hacia el parque: ventana corrida, troneras y verja
        elif M.ez[2] < -.5 and W > 15: hs = [rect(c - .22, c + .22, 1.2, 2.9) for c in np.linspace(2.5, 11.5, 12)] + [rect(13.2, 17.2, 0, 3.0)]      # hacia la avenida
        elif M.ez[2] < -.5 and W > 5: hs = [rect(.3, W - .3, 0, 3.1)]
        nervada(s, a, b, -1.5, hl - .35, hs)
        for h in hs:
            s.jambas(M, h, .5, BL2, LISO); w = h[1][0] - h[0][0]; s.fondo(M, h, -.48, '#222a2e' if w > 1 else '#2f383c', VIDRIO, luz=.5)
            if w > 3 and h[0][1] == 0:
                for u in np.arange(h[0][0] + .12, h[1][0], .16): s.fino = True; s.barra(M(u, 0, -.2), M(u, h[2][1], -.2), .04, '#25282a', lados=3)
                s.fino = False
    losa(s, G, hl - .55, MET, LISO); s.corn(G, hl - .37, .04, .07, '#f0f1ef', LISO, True, perfil=[(0, 0), (1, 0), (1, 1), (-6, 1)])
    # marquesina triangular de la entrada
    tri = [f(1925.4, -10972.6), f(1934.6, -10967.8), f(1931.7, -10961.), f(1925., -10969.5)]; tri = tri if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(tri, tri[1:] + tri[:1])) < 0 else tri[::-1]
    losa(s, tri, 4.3, MET, LISO); [s.cara([np.array((x, 3.7, z)) for x, z in t], '#b9bdbc', LISO) for t in ([tri[0], tri[2], tri[1]], [tri[0], tri[3], tri[2]])]
    for a, b in zip(tri, tri[1:] + tri[:1]): M = fachada(a, b); s.cara([M(0, 3.7), M(largo(a, b), 3.7), M(largo(a, b), 4.32), M(0, 4.32)], BL, LISO)
    s.extra['apoyo'] = [list(map(float, p)) for p in (P(-2, 10), P(LA / 2, -3), P(LA / 2, LB + 3), f(1936, -10983))]
    # alcorques redondos de hormigón blanco alrededor de los árboles (posición y tamaño: ortofoto)
    for x, z, r in ALCORQUES:
        c = f(x, z); an = np.linspace(0, 2 * math.pi, 25)[:24]; pt = lambda t, q, y: np.array((c[0] + q * math.cos(t), y + suelo(s, c + np.array((math.cos(t), math.sin(t))) * q), c[1] - q * math.sin(t)))
        s.rejilla([[pt(t, q, y) for q, y in ((r + .02, -.2), (r, .13), (r * .74, .13), (r * .74 - .02, -.1))] for t in an], '#dcdad2', ENLUCIDO, cerrada=True); s.rejilla([[pt(t, q, .05) for q in (r * .74, .01)] for t in an], '#8a6d52', ENLUCIDO, cerrada=True)
    # fuente a ras de suelo, círculo de hormigón blanco, y bancos cúbicos a su lado
    c = f(1887, -10932.3); an = np.linspace(0, 2 * math.pi, 49)[:48]; pt = lambda t, q, y: np.array((c[0] + q * math.cos(t), y + suelo(s, c + np.array((math.cos(t), math.sin(t))) * q), c[1] - q * math.sin(t)))
    s.rejilla([[pt(t, q, y) for q, y in ((8.0, -.2), (7.95, .07), (5.5, .06), (3, .05), (.01, .05))] for t in an], '#dcdad2', ENLUCIDO, cerrada=True)
    for x, z in ((1893.5, -10941.5), (1895.6, -10940.2), (1894.9, -10943.2), (1897.2, -10942)):      # posición aproximada: foto a pie
        q = f(x, z); M = Marco((q[0], suelo(s, q), q[1]), (d1[0], 0, d1[1]), (0, 1, 0), (-d2[0], 0, -d2[1])); s.caja(M, -.75, .75, .28, .48, -.75, .75, '#e6e4dd', ENLUCIDO); s.caja(M, -.3, .3, -.1, .28, -.3, .3, '#8d8a83', ENLUCIDO, 'ab')

# ================================================================ Auditorio al aire libre
HOR, HOR2, BUT, SET, NEG = '#b8a893', '#c6b9a6', '#8f979d', '#5c6e3f', '#17191c'
@obra('sanjavier_auditorio', 65022)
def auditorio(s):
    """Planta y radios, ortofoto; perfil del testero, seto y graderío, fotos de la web de turismo de la Región de Murcia. Muro trasero, estimado."""
    s.extra |= dict(mugre=[.72, .66, .56], foco=.4); c = np.array((1882.95, -10875.)) - s.ancla; an = lambda x, z: math.atan2(z - s.ancla[1] - c[1], x - s.ancla[0] - c[0])
    t0, t1 = an(1899.2, -10850.8), an(1867., -10899.3) + 2 * math.pi        # graderío: del testero sur al norte, por poniente
    p = lambda t, r, y=0: np.array((c[0] + r * math.cos(t), y, c[1] + r * math.sin(t))); tr = lambda t, k: p(t, *k)
    def giro(a, b, n, perfil, t, capa=ENLUCIDO): s.rejilla([[p(x, r, y) for r, y in perfil] for x in np.linspace(a, b, n + 1)], t, capa)
    N = 40; pas = [t0 + (t1 - t0) * k / 9 for k in range(1, 9)]; baja, alta, r0, r1, r2 = 6, 13, 9.6, 14.6, 16.8; H = 6.1
    esc = [(r0, 0)]
    for k in range(baja): y = .36 * (k + 1); esc += [(r0 + k * (r1 - r0) / baja, y), (r0 + (k + 1) * (r1 - r0) / baja, y)]
    yd = esc[-1][1]; esc += [(r2, yd)]; filas = [(r0 + k * (r1 - r0) / baja, .36 * (k + 1), (r1 - r0) / baja) for k in range(baja)]; dr, dy = (28.6 - r2) / alta, (H - yd) / alta
    for k in range(alta): y = yd + dy * (k + 1); esc += [(r2 + k * dr, y), (r2 + (k + 1) * dr, y)]; filas.append((r2 + k * dr, y, dr))
    giro(t0, t1, N, esc[::1], HOR2)
    # butacas corridas entre pasillos, con el escalón de cada pasillo a la vista
    for k, (r, y, d) in enumerate(filas):
        cor = [t0 + .035] + [x for q in pas for x in (q - .62 / r, q + .62 / r)] + [t1 - .035]
        for a, b in zip(cor[::2], cor[1::2]):
            if k >= baja and False: continue
            n = max(1, round((b - a) * r / 3)); giro(a, b, n, [(r + d * .18, y), (r + d * .2, y + .4), (r + d * .62, y + .42), (r + d * .7, y + .8), (r + d * .82, y + .78), (r + d * .8, y)], tono(s, BUT, .08), LISO)
    # bocas de salida (vomitorios), a media altura
    for t in (pas[1], pas[3], pas[6]):
        o = p(t, 19.4); e = n_(p(t + .01, 19.4) - p(t, 19.4)); M = Marco(o, e, (0, 1, 0), np.cross(e, (0, 1, 0))); sg = 1; s.caja(M, -1.2, 1.2, yd, yd + 2.5, -1.6, 1.6, '#4a443c', ENLUCIDO, 'a')
    # muro exterior: arco volado sobre costillas, celosía de ladrillo y pretil con barandilla
    giro(t0, t1, N, [(28.6, H), (29.5, H + .02), (29.5, H - .75), (28.3, H - 2.1), (28.3, -1.5)][::1], HOR)
    nc = 26
    for k in range(nc + 1):
        t = t0 + (t1 - t0) * k / nc; e = n_(p(t + .01, 28) - p(t, 28)); u = n_(p(t, 1) - p(t, 0)); o = p(t, 28.2)
        q = [(0, -1.5), (1.25, -1.5), (.55, H - 2.1), (1.5, H - .8), (1.5, H - .1), (0, H - .1)]
        for sg in (-1, 1): r_ = [o + u * a + np.array((0, b, 0)) + e * .16 * sg for a, b in q]; [s.cara(z if sg > 0 else z[::-1], HOR, ENLUCIDO) for z in ([r_[0], r_[2], r_[1]], [r_[0], r_[5], r_[2]], [r_[2], r_[5], r_[4], r_[3]])]
        for a, b in zip(q[1:5], q[2:5]): z = [o + u * a[0] + np.array((0, a[1], 0)) - e * .16, o + u * a[0] + np.array((0, a[1], 0)) + e * .16, o + u * b[0] + np.array((0, b[1], 0)) + e * .16, o + u * b[0] + np.array((0, b[1], 0)) - e * .16]; s.cara(z, HOR2, ENLUCIDO); 
        if k < nc:
            tm = t0 + (t1 - t0) * (k + .5) / nc; a, b = p(t + .012, 28.34), p(t0 + (t1 - t0) * (k + 1) / nc - .012, 28.34); M = fachada(b[[0, 2]], a[[0, 2]]); W = largo(a[[0, 2]], b[[0, 2]])
            if M.ez @ (p(tm, 2) - p(tm, 1)) < 0: M = fachada(a[[0, 2]], b[[0, 2]])
            if k % 6 == 3: s.fondo(M, arco(W / 2 - .95, W / 2 + .95, 0, 2.7), .06, '#1f1c19', LISO); s.marco(M, arco(W / 2 - .95, W / 2 + .95, 0, 2.7), .2, .12, HOR2, abierto=True)
            else: s.cara([M(.15, 1.0, .03), M(W - .15, 1.0, .03), M(W - .15, 3.6, .03), M(.15, 3.6, .03)], '#c79a82', LADRILLO)
    f, s.fino = s.fino, True; ba = np.linspace(t0, t1, 61)
    for a, b in zip(ba, ba[1:]):
        for y in (.45, 1.0): s.barra(p(a, 29.2, H + y), p(b, 29.2, H + y), .05, '#2a2c2e', lados=3)
        s.barra(p(a, 29.2, H), p(a, 29.2, H + 1.0), .05, '#2a2c2e', lados=3)
    s.fino = f
    # ------------------------------------------------ testeros: perfil quebrado de hormigón con celosía
    for t, sg in ((t0, -1), (t1, 1)):
        u = n_(p(t, 1) - p(t, 0)); e = n_(p(t + .01, 20) - p(t, 20)) * sg; o = p(t, 0); M = Marco(o, u, (0, 1, 0), e); q = [(r2, 0), (28.4, 0), (28.9, 2.6), (28.2, 3.9), (29.5, 5.3), (29.5, H + .95), (28.5, H + .95), (r2, yd + .9)]
        for w in (-.35, .7):
            z = [M(a, b, w) for a, b in q]
            for g in ([0, 1, 7], [1, 3, 7], [1, 2, 3], [3, 6, 7], [3, 4, 5, 6]): v = [z[i] for i in g]; s.cara(v if (np.cross(v[1] - v[0], v[2] - v[0]) @ e > 0) == (w > 0) else v[::-1], HOR2, ENLUCIDO)
        for a, b in zip(q, q[1:] + q[:1]): v = [M(*a, -.35), M(*b, -.35), M(*b, .7), M(*a, .7)]; cen = M(24, 3, .35); nn = np.cross(v[1] - v[0], v[2] - v[0]); s.cara(v if nn @ (v[0] + v[1] - 2 * M(25.5, 2.6, -.35)) > 0 else v[::-1], HOR, ENLUCIDO)
        z = [M(a, b, .73) for a, b in ((24.6, .9), (26.9, .9), (27.2, 3.0), (26.6, 4.2), (24.6, 4.2))]; s.cara(z if np.cross(z[1] - z[0], z[2] - z[0]) @ e > 0 else z[::-1], '#c79a82', LADRILLO)
    # ------------------------------------------------ ruedo de la escena: seto alto con arcos de paso
    a0, a1 = t1 - 2 * math.pi + .12, t0 - .12; n = 90; hu = [round(n * k) for k in (.28, .5, .72)]
    for i0, i1 in zip([0] + [h + 3 for h in hu], hu + [n]):
        J = lambda t, r, y: p(t, r + s.rnd.uniform(-.06, .06), y + (s.rnd.uniform(-.08, .08) if y > .3 else 0)); G = [[J(a0 + (a1 - a0) * i / n, r, y) for r, y in ((16.0, -.3), (16.1, .8), (16.1, 1.6), (16.0, 2.3), (15.5, 2.5), (14.9, 2.35), (14.8, -.3))] for i in range(i0, i1 + 1)]
        bulto(s, G, SET); s.cara(G[0][::-1], SET, ENLUCIDO); s.cara(G[-1], SET, ENLUCIDO)
    for h in hu:
        t = a0 + (a1 - a0) * (h + 1.5) / n; e = n_(p(t + .01, 15) - p(t, 15)); M = Marco(p(t, 15.4), e, (0, 1, 0), n_(p(t, 1) - p(t, 0))); W = (a1 - a0) / n * 15.4 * 1.5
        for w in (.35, -.35): s.barrido(M, arco(-W + .1, W - .1, 0, 2.7)[1:] + [(-W + .1, 0)], [(.22, -.2), (.22, .2), (0, .2), (0, -.2)], HOR2) if w > 0 else None
        for k in range(-5, 6): s.fino = True; s.barra(M(k * .2, 0, 0), M(k * .2, 2.4 - abs(k) * .12, 0), .03, NEG, lados=3); s.fino = False
    # ------------------------------------------------ escenario y cercha negra
    m = (t0 + t1) / 2 + math.pi; E = Marco(p(m, 3.0), n_(p(m + .01, 5) - p(m, 5)), (0, 1, 0), -n_(p(m, 1) - p(m, 0))); s.caja(E, -8.2, 8.2, 0, 1.15, -7.5, 5.2, '#2b2c30', LISO, 'a'); giro(t0, t1, 24, [(1, .02), (r0, .02)][::-1], '#a89c8b', ENLUCIDO)
    s.caja(E, -8, 8, 1.15, 6.0, -7.4, -7.1, '#1b1d21', LISO, 'a')
    def cercha(a, b, g=.45):
        a, b = np.array(a, float), np.array(b, float); d = n_(b - a); x = n_(np.cross(d, (0, 1, 0))) if abs(d[1]) < .9 else E.ex; y = np.cross(x, d); k = [(-1, -1), (1, -1), (1, 1), (-1, 1)]; P_ = lambda q, i: q + (x * k[i][0] + y * k[i][1]) * g / 2; n = max(2, round(np.linalg.norm(b - a) / 1.1))
        for i in range(4): s.barra(P_(a, i), P_(b, i), .07, NEG, lados=3)
        s.fino = True
        for j in range(n):
            u, v = a + (b - a) * j / n, a + (b - a) * (j + 1) / n
            for i in range(4): s.barra(P_(u, i), P_(v, (i + 1) % 4), .04, NEG, lados=3)
        s.fino = False
    y = 7.0
    for u in (-8, 8):
        for w in (-6.8, 4.6): cercha(E(u, 0, w), E(u, y, w))
        cercha(E(u, y, -6.8), E(u, y, 4.6))
    for w in (-6.8, -1.1, 4.6): cercha(E(-8, y, w), E(8, y, w))
    cercha(E(0, y, -6.8), E(0, y, 4.6)); f, s.fino = s.fino, True
    for k in range(-6, 7): s.torno(E(k * 1.15, y - .75, 4.6), [(.0, 0), (.16, .05), (.12, .4), (0, .42)], '#2a2d33', LISO, 6)
    s.fino = f; s.extra['apoyo'] = [list(map(float, p(t, 31)[[0, 2]])) for t in (t0, (t0 + t1) / 2, t1, m)]

# ================================================================ Museo (antigua casa cuartel)
CAL, OCR, VER, LAD = '#f1efe8', '#dc9a3c', '#1f3d30', '#b98468'
@obra('sanjavier_museo', 63801)
def museo(s):
    """Fotos: web de turismo de la Región de Murcia y Commons (patio, con la avioneta). Fachada a la avenida de Miguel Ángel Blanco, estimada con el mismo ritmo."""
    s.extra |= dict(quita=[323, 63800], mugre=[.86, .8, .7], foco=.6); C = s.ancla; f = lambda *p: np.array(p, float) - C
    S, E, S2, N, N2, I = f(1644.0, -11235.5), f(1663.3, -11254.6), f(1638.1, -11241.6), f(1642.1, -11277.6), f(1635.9, -11271.3), f(1651.6, -11254.8); H = 5.45
    F = fachada(S, E); W = largo(S, E); m = W / 2; k = 1.98; X = lambda u, w=0: F(u, 0, w)[[0, 2]]
    s.extra['apoyo'] = [list(map(float, X(u, 3))) for u in (3, m, W - 3)]
    def reja(M, q): s.reja(M, q[0][0] - .04, q[1][0] + .04, q[0][1] - .04, q[2][1] + .04, .06, '#20251f', .13, .02, horiz=(q[0][1] + .4, q[0][1] + .8))
    def pano(M, W, us, puerta=None, alero=True, bajos=None):
        up = [rect(u - .43, u + .43, 3.45, 4.72) for u in us]; lo = [rect(u - .45, u + .45, .72, 1.9) for u in (bajos if bajos is not None else us) if not puerta or abs(u - puerta) > 2.2]; hs = up + lo; ar = arco(puerta - 1.15, puerta + 1.15, 0, 2.62) if puerta else None
        s.pared(M, rect(0, W, -1.5, H), hs + ([ar] if ar else []), CAL)
        for q in up:
            s.jambas(M, q, .24, CAL); s.ventana(M, q, .2, VER, 2, (.36, .68), .07, vidrio=cristal(s)); s.caja(M, q[0][0] - .13, q[1][0] + .13, 3.3, 3.45, 0, .1, OCR, ENLUCIDO, 't'); s.caja(M, q[0][0] - .08, q[1][0] + .08, 3.22, 3.3, 0, .05, OCR, ENLUCIDO, 't')
        for q in lo:
            s.jambas(M, q, .24, CAL); s.fondo(M, q, -.22, '#1c5f44', TABLA); s.caja(M, (q[0][0] + q[1][0]) / 2 - .02, (q[0][0] + q[1][0]) / 2 + .02, .72, 1.9, -.22, -.17, '#123c2c', LISO, 'tab'); reja(M, q)
        z = [(0, W)] if not puerta else [(0, puerta - 1.62), (puerta + 1.62, W)]
        for a, b in z:
            s.caja(M, a, b, -1.5, .64, 0, .05, '#e9dcc8', MARMOL, 'ta')
            s.fino = True; [s.caja(M, u - .008, u + .008, 0, .64, .05, .055, '#b9ab95', LISO, 'tidab') for u in np.arange(a + .8, b - .2, .8)]; s.fino = False
        s.barrido(M, [(0, H - .3), (W, H - .3)][::-1] if False else [(0, 0), (W, 0)], [], CAL) if False else None
        s.caja(M, -.1, W + .1, H - .16, H, 0, .16, OCR, ENLUCIDO, 'ta'); s.caja(M, -.1, W + .1, H - .3, H - .16, 0, .08, OCR, ENLUCIDO, 't')
        if puerta:
            s.marco(M, ar, .45, .05, LAD, LADRILLO, abierto=True); s.jambas(M, ar, 1.6, LAD, LADRILLO, suelo=False); s.fondo(M, ar, -1.6, '#4a3a2c', LISO, luz=.25)
            s.cara([M(puerta - 1.15, .03, 0), M(puerta + 1.15, .03, 0), M(puerta + 1.15, .03, -1.6), M(puerta - 1.15, .03, -1.6)], '#a86f52', PLANA); fi, s.fino = s.fino, True; o = M.mover(puerta, 1.47, -.5); g = '#17181a'
            for t in np.linspace(0, math.pi, 13): s.barra(o(.3 * math.cos(t), .3 * math.sin(t)), o(1.14 * math.cos(t), 1.14 * math.sin(t)), .03, g, lados=3)
            for r in (.3, .72, 1.12): P = [o(r * math.cos(t), r * math.sin(t)) for t in np.linspace(0, math.pi, 13)]; [s.barra(a, b, .035, g, lados=3) for a, b in zip(P, P[1:])]
            s.barra(o(-1.14, 0), o(1.14, 0), .05, g); [s.barra(o(x, -1.47), o(x, 0), .028, g, lados=3) for x in np.arange(-1.1, 1.11, .16)]; s.fino = fi
        return M
    pano(F, W, [m + k * t for t in (-5.55, -4.2, -2.85, -1.5, -.5, .5, 1.5, 2.85, 4.2, 5.55)], m)
    M2 = fachada(E, N); W2 = largo(E, N); pano(M2, W2, list(np.arange(3.0, W2 - 1.5, 2.9)))
    for a, b, us in ((N, N2, [4.4]), (S2, S, [4.2]), (N2, I, [2.5, 6, 9.5, 13, 16.5, 20]), (I, S2, [3, 6.4, 9.8, 13.2, 16.6])): M = fachada(a, b); w = largo(a, b); pano(M, w, [u for u in us if u < w - .8], bajos=us[1::2] if len(us) > 1 else [])
    # ------------------------------------------------ tejado en L a dos aguas, con limatesa en la esquina
    T, v = '#b57a5a', .32; up = lambda p, y: np.array((p[0], y, p[1])); a1, a2 = n_(E - S), n_(E - N); o1, o2 = F.ez[[0, 2]], M2.ez[[0, 2]]
    y0, y1 = H, H + 1.75; ex = lambda p, *d: p + sum(d); eS, eE, eN = ex(S, o1 * v), ex(E, o1 * v, o2 * v), ex(N, o2 * v); iS, iI, iN = ex(S2, -o1 * v), ex(I, -o1 * v, -o2 * v), ex(N2, -o2 * v); cS, cE, cN = (S + S2) / 2, (E + I) / 2, (N + N2) / 2
    for q in ([(eS, y0), (eE, y0), (cE, y1), (cS, y1)], [(eE, y0), (eN, y0), (cN, y1), (cE, y1)], [(iI, y0), (iS, y0), (cS, y1), (cE, y1)], [(iN, y0), (iI, y0), (cE, y1), (cN, y1)]): p = [up(*z) for z in q]; s.tejado(p if np.cross(p[1] - p[0], p[2] - p[0])[1] > 0 else p[::-1], T)
    for a, b, d in ((eS, eE, -o1), (eE, eN, -o2)): s.alero(up(a, y0), up(b, y0), (d[0], 0, d[1]), T, paso=.26, r=.09)
    for a, b in ((cS, cE), (cE, cN), (eE, cE)): s.barra(up(a, y1 if a is not eE else y0 + .05), up(b, y1), .24, '#a26b4c', TEJA, 6)
    for a, b, c in ((S2, S, cS), (N, N2, cN)): s.cara([up(a, y0), up(b, y0), up(c, y1)], CAL, ENLUCIDO)
    # ------------------------------------------------ garitas de las esquinas
    for g in (f(1663.8, -11255.0), f(1622.3, -11257.7)):
        o = up(g, 0); s.torno(o, [(.92, -1.5), (.92, .62), (.86, .66), (.86, 2.45), (.98, 2.5)], CAL, ENLUCIDO, 16); s.torno(o, [(1.05, 2.45), (.55, 2.95), (0, 3.35)], T, TEJA, 12); s.torno(o + (0, 3.3, 0), [(.1, 0), (.12, .1), (0, .2)], OCR, LISO, 8)
        for a in (0.6, 2.4, 4.0): d = np.array((math.cos(a), 0, math.sin(a))); s.barra(o + d * .85 + (0, 1.5, 0), o + d * .88 + (0, 1.75, 0), .12, '#1d1f1d')
    # ------------------------------------------------ patio: crujías bajas con arcos, suelo de barro y avioneta
    Y = [f(1622.4, -11257.8), f(1635.9, -11271.3), I, S2]; W3 = f(1622.4, -11257.8); n1, n2 = n_(f(1626.2, -11254.0) - W3), n_(f(1636.6, -11243.4) - W3); losa(s, [W3, N2, I, S2], .04, '#b98263', PLANA)
    for a, b, d in ((W3, N2, 1), (S2, W3, 1)):   # muro ciego a los vecinos, cubierta a un agua y arcada al patio
        M = fachada(b, a) if (fachada(a, b).ez[[0, 2]] @ (I - W3) > 0) else fachada(a, b); w = largo(a, b); s.pared(M, rect(0, w, -1.5, 3.7), [], CAL); D = M.dentro().mover(-w, 0, 3.6); hs = [arco(u - 1.15, u + 1.15, 0, 2.5) for u in np.arange(5.4, w - 1.4, 2.9)]; s.pared(D, rect(0, w, 0, 3.0), hs, CAL)
        for q in hs: s.marco(D, q, .28, .03, LAD, LADRILLO, abierto=True); s.fondo(D, q, -.6, '#2b2622', LISO)
        s.tejado([D(0, 2.95, .3), D(w, 2.95, .3), D(w, 3.75, -3.7), D(0, 3.75, -3.7)], T)
    o = (W3 + I) / 2 + n_(I - W3) * 1.4; d = n_(np.array((.15, .99))); A = Marco((o[0], 0, o[1]), (d[0], 0, d[1]), (0, 1, 0), np.cross((d[0], 0, d[1]), (0, 1, 0))); VO = '#46503a'   # Do 27: fuselaje, ala alta de 12 m y cola
    G = [[A(u, yy + r * math.sin(t), r * .8 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 9)] for u, yy, r in ((3.6, 1.75, .3), (3.0, 1.75, .55), (1.4, 1.95, .72), (-.6, 1.95, .7), (-3.0, 1.75, .38), (-5.2, 1.7, .14))]; G = np.array(G)[::-1]; s.rejilla(G, VO, LISO)
    s.caja(A, .1, 1.7, 2.62, 2.8, -6, 6, VO, LISO); s.caja(A, -5.3, -4.3, 1.75, 1.82, -1.9, 1.9, VO, LISO); s.caja(A, -5.4, -4.5, 1.7, 3.0, -.05, .05, VO, LISO); s.caja(A, .5, 1.9, 2.0, 2.5, -.61, .61, '#26313a', VIDRIO); s.torno(A(3.7, 1.6, 0), [(.0, 0), (.18, .1), (.18, .25), (0, .4)], '#b9322c', LISO, 8)
    for z in (-1, 1): s.barra(A(1.2, 1.5, z * .4), A(1.2, .35, z * .95), .12, VO); s.torno(A(1.2, .0, z * .95), [(.1, 0), (.34, .2), (.34, .5), (.1, .7)], '#1a1a1a', LISO, 8)
    # ------------------------------------------------ explanada: muro del rótulo y arriates de ladrillo (posición: ortofoto)
    M = Marco(F(15.2, suelo(s, X(15.2, 7.4)) + .1, 7.4), F.ex, F.ey, F.ez); a = 2.35
    for u in (-a - .75, a): s.caja(M, u, u + .75, -1, 1.38, -.38, .38, LAD, LADRILLO, 'a'); s.caja(M, u - .08, u + .83, 1.38, 1.5, -.46, .46, OCR, ENLUCIDO)
    s.caja(M, -a, a, -1, .32, -.42, .5, LAD, LADRILLO, 'a'); cur = [(a, 1.05), (a - .75, 1.05)] + [(1.6 * math.cos(t), 1.05 + .18 + .75 * math.sin(t)) for t in np.linspace(.0, math.pi, 13)] + [(-a + .75, 1.05), (-a, 1.05)]
    s.pared(M.mover(w=.2), [(-a, .3), (a, .3)] + cur, [], CAL); D = M.dentro().mover(0, 0, .2); s.pared(D, [(-a, .3), (a, .3)] + cur, [], CAL); s.barrido(M, cur, [(-.02, -.24), (-.02, .27), (.08, .27), (.08, -.24)], OCR); inn = [(u * .9, .32 + (v - .3) * .82) for u, v in cur]; s.barrido(M.mover(w=.2), inn + [(-a * .9, .42), (a * .9, .42)], [(0, 0), (0, .03), (.07, .03), (.07, 0)], OCR, cerrado=True)
    for j, t in enumerate(('MUSEO', 'DE', 'SAN JAVIER')): s.texto(lambda x, y, j=j: M(x, 1.33 - j * .32 + y, .215), t, .19, '#1c1c1c', sep=1.1)
    for u, w, l in ((8.6, 7.2, 2.6), (21.6, 6.2, 2.4)):
        Q = F.mover(u, suelo(s, X(u, w)) + .1, w); s.caja(Q, -l / 2, l / 2, -1, .55, -.7, .7, LAD, LADRILLO, 'a'); fi, s.fino = s.fino, True; [mata(s, Q(s.rnd.uniform(-l / 2 + .4, l / 2 - .4), .5, s.rnd.uniform(-.35, .35)), s.rnd.uniform(.2, .34), '#5b7a3a') for _ in range(14)]; s.fino = fi
