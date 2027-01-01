"""San Javier: iglesia, Ayuntamiento, Teatro y Auditorio del parque Almansa y Museo. Referencias (solo para mirar) y qué es dato o estimación: docs/pueblos/sanjavier.md."""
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

# ================================================================ Iglesia
@obra('sanjavier', 64708)
def san_javier(s):
    """Iglesia de San Francisco Javier: sustituye a la de lugares.py. Fotos: Nurialsl (fachada) y Joanbanjo (cabecera), CC BY-SA 4.0; regmurcia.com (torre y cabecera desde el norte). Muros de las naves, sin huecos a la vista en las fotos."""
    H = huella(64708); A, B = H[5], H[0]; C = s.ancla; F = fachada(A - C, B - C); W = largo(A, B); X = lambda u, d: F(u, 0, -d)[[0, 2]]; P3 = lambda u, d, y: F(u, y, -d)
    CR, SA, TE, LA = '#e6dcc0', '#e3c09c', '#9d5b46', '#a5876f'; s.extra |= dict(mugre=[.74, .7, .58], foco=1.0, apoyo=[list(map(float, X(W / 2, -1)))])
    e1, e2, e3, e4 = .62, 5.1, 13.0, W - .62; pw = .72; yc, y1, y2, ye = 6.15, 12.05, 16.5, 21.1; T = 4.75; c = (e2 + pw + e3) / 2
    # ------------------------------------------------ fachada pantalla
    puerta = rect(c - 1.18, c + 1.18, 0, 3.62); nicho = arco(c - .62, c + .62, 6.55, 8.55, n=12); ven = rect(e3 + 2.35, e3 + 2.82, 6.72, 7.25); vt = rect(e3 + 2.0, e3 + 2.62, 12.3, 12.95); oj = ovalo(e3 + 2.4, 13.75, .62, .62, 24)
    sil = [(0, -1.5), (W, -1.5), (W, y1), (c + 3.6, y1), (c + 3.6, 13.6), (c - 3.6, 13.6), (c - 3.6, y1), (0, y1)]
    s.pared(F, sil, [puerta, nicho, ven], CR)
    for u0 in (0, e2, e3 + .1, W - pw): s.caja(F, u0, u0 + pw, -1.5, y1 - .3, -.02, .09, SA, ENLUCIDO, 'tab')
    for a, b in ((c - 3.6, c - 2.0), (c + 2.0, c + 3.6)): s.caja(F, a, b, y1 - .55, 13.4, -.02, .07, SA, ENLUCIDO, 't')
    s.caja(F, c - 2.0, c + 2.0, 12.75, 13.4, -.02, .07, SA, ENLUCIDO, 't'); s.caja(F, e2 + pw, c - 3.5, y1 - .55, y1, -.02, .07, SA, ENLUCIDO, 't'); s.caja(F, c + 3.5, e3 + .1, y1 - .55, y1, -.02, .07, SA, ENLUCIDO, 't')
    s.zoc([X(0, .1), X(0, 0), X(c - 1.5, 0)], 1.0, '#d3c8ae', ENLUCIDO, .11); s.zoc([X(c + 1.5, 0), X(W, 0), X(W, T)], 1.0, '#d3c8ae', ENLUCIDO, .11)
    co = [(0, 0), (.4, .1), (.4, .3), (.75, .45), (.75, .6), (1, .7), (1, .93), (0, 1)]
    s.corn([X(0, 6.2), X(0, 0), X(c - 2.35, 0)], yc, .2, .36, SA, perfil=co); s.corn([X(c + 2.35, 0), X(W, 0), X(W, 4.75)], yc, .2, .36, SA, perfil=co)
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
    u0 = W - T; TW = lambda k: [X(u0 + k, k), X(W - k, k), X(W - k, T - k), X(u0 + k, T - k)]; Q = TW(0)
    for i in range(4):
        M = fachada(Q[i], Q[(i + 1) % 4]); q = [[(a - u0, b) for a, b in z] for z in (oj, vt)] if i == 0 else [rect(T / 2 - .5, T / 2 + .5, 12.6, 14.1)] if i == 2 else []
        if i: s.pared(M, rect(0, T, (-1.5 if i == 1 else 5.5), y1), [], CR)
        s.pared(M, rect(0, T, y1, y2), q, CR)
        for a in (0, T - pw): s.caja(M, a, a + pw, (y1 if i in (0, 2) else (0 if i == 1 else 8)), y2 - .3, -.02, .08, SA, ENLUCIDO, 'tab')
        if i == 0:
            s.jambas(M, q[0], .3, SA); s.fondo(M, q[0], -.28, '#1d2124'); s.barrido(M, q[0], [(.36, 0), (.36, .1), (.28, .15), (.1, .13), (.06, .18), (0, .14), (0, 0)], SA, ENLUCIDO, True); s.hueco(M, q[1], .3, .1, .04, SA, '#23211f', 1, ())
            m = np.array([2.4 + e3 - u0, 13.75]); s.fondo(M, ovalo(*m, .6, .6, 24), -.24, '#565b60', LISO); f, s.fino = s.fino, True   # esfera oscura del reloj
            for r in (.3, .55): s.barrido(M, ovalo(*m, r, r, 20), [(.014, -.24), (.014, -.21), (-.014, -.21), (-.014, -.24)], '#2c2f33', LISO, True)
            for h in range(12): d_ = np.array([math.sin(h * math.pi / 6), math.cos(h * math.pi / 6)]); s.barra(M(*(m + d_ * .34), -.22), M(*(m + d_ * .5), -.22), .045, '#17191b', lados=3)
            for h, l, g in ((10.83, .3, .06), (50 / 5, .46, .045)): d_ = np.array([math.sin(h * math.pi / 6), math.cos(h * math.pi / 6)]); s.barra(M(*(m - d_ * .08), -.19), M(*(m + d_ * l), -.19), g, '#0e0f10')
            s.fino = f
        elif i == 2: s.hueco(M, q[0], .25, .1, .04, SA, '#6b4a38', 1, (.2, .4, .6, .8))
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
    # ------------------------------------------------ cuerpo de la iglesia: medidas resueltas con dos fotos de la cabecera (regmurcia 57919, desde el norte; Joanbanjo, desde el sur) y la ortofoto
    TV, MP, UC, HN, HA = '#a58a6c', '#a39a8b', 8.95, 9.7, 11.7; za, zb, zc = 22.6, 32.3, 27.45; uS, uN, dp, df = 4.4, 13.45, 38.6, 43.7; hl, ht_ = 6.1, 7.3
    def muro(a, b, y0, y1_, q=(), t=CR, y2_=None):
        """Muro de a hasta b (u, d); y2_: altura en b si el remate es inclinado."""
        M = fachada(X(*a), X(*b)); L = largo(X(*a), X(*b)); s.pared(M, [(0, y0), (L, y0), (L, y1_ if y2_ is None else y2_), (0, y1_)], list(q), t); return M
    def hastial(a, b, y0, ye_, yr, ur, q=()): M = fachada(X(*a), X(*b)); L = largo(X(*a), X(*b)); s.pared(M, [(0, y0), (L, y0), (L, ye_), (ur, yr), (0, ye_)], list(q), CR); return M
    def cadena(M, u, y0, y1_, lado):   # cadena de ladrillo: lado 1 hacia dentro del paño desde su izquierda, -1 desde su derecha
        for k, y in enumerate(np.arange(y0, y1_ - .1, .62)): w = .62 if k % 2 else .95; s.caja(M, min(u, u + lado * w), max(u, u + lado * w), y, min(y1_, y + .62), -.02, .03, LA, LADRILLO, 't')
    def agua(q, al=True):
        q = [np.array(p, float) for p in q]; q = q if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else [q[1], q[0], *q[2:][::-1]]; s.tejado(q, TV); m = (q[0] + q[1]) / 2; r_ = sum(q[2:]) / len(q[2:])
        if al: s.alero(q[0], q[1], (r_ - m) * (1, 0, 1), TV, caida=.35, paso=.42, r=.145)
    oval = lambda u, y, a=.42, b=.52: ovalo(u, y, a, b, 16); N_, S_ = W, 0.0
    # naves laterales: pared lisa, faldón bajo y dos contrafuertes que asoman con su caballete; primer tramo, a la altura de la nave
    for lado, u0_, ui, d0 in ((1, N_, uN, T), (-1, S_, uS, 0)):
        pq = lambda d1, d2: ((u0_, d1), (u0_, d2)) if lado > 0 else ((u0_, d2), (u0_, d1)); df1 = d0 if lado > 0 else 6.2
        muro(*pq(df1, za), -1.5, hl); agua([P3(u0_ + lado * .35, df1, hl), P3(u0_ + lado * .35, za, hl), P3(ui, za, ht_), P3(ui, df1, ht_)])
        muro(*(((ui, .5), (ui, za)) if lado > 0 else ((ui, za), (ui, .5))), 6.5, HN)
        if lado < 0:
            muro((0, 6.2), (0, 0), -1.5, 7.9); M = muro((uS, 6.2), (0, 6.2), 5.5, HN, y2_=7.9); agua([P3(-.35, 6.4, 7.75), P3(-.35, .5, 7.75), P3(uS, .5, HN), P3(uS, 6.4, HN)]); s.corn([X(0, 6.2), X(0, 0)], 7.45, .22, .32, CR, perfil=co)
        for d in (11.8, 17.7):
            a, b = d - .28, d + .28; w = lado * .06
            for dd, sg in ((a, -1), (b, 1)): muro(*(((ui, dd), (u0_ + w, dd)) if sg * lado > 0 else ((u0_ + w, dd), (ui, dd))), 5.4, *((8.5, (), CR, 7.0) if sg * lado > 0 else (7.0, (), CR, 8.5)))
            muro(*(((u0_ + w, a), (u0_ + w, b)) if lado > 0 else ((u0_ + w, b), (u0_ + w, a))), 5.4, 7.0)
            for dd, e in ((a, -.1), (b, .1)): agua([P3(u0_ + lado * .2, dd + e, 6.93), P3(ui, dd + e, 8.43), P3(ui, d, 8.68), P3(u0_ + lado * .2, d, 7.18)], False)
            s.barra(P3(u0_ + lado * .22, d, 7.2), P3(ui, d, 8.7), .17, TV, TEJA, 6)
    s.pared(fachada(X(c + 3.6, .5), X(c - 3.6, .5)), rect(0, 7.2, HN - 2, 13.6), [], CR); s.pared(fachada(X(W - T, .5), X(0, .5)), rect(0, W - T, 7, y1), [], CR)
    agua([P3(uS, za, HN), P3(uS, .5, HN), P3(UC, .5, HA), P3(UC, za, HA)], False); agua([P3(uN + .35, .5, HN - .14), P3(uN + .35, za, HN - .14), P3(UC, za, HA), P3(UC, .5, HA)]); s.alero(P3(uS, za, HN), P3(uS, 6.4, HN), F.ex, TV, caida=.35, paso=.42, r=.145)
    # crucero: hastiales con ventana recercada de ladrillo
    for lado, u0_, ui in ((1, N_ - .02, uN), (-1, S_ + .02, uS)):
        L = zb - za; q = [rect(L / 2 - .5, L / 2 + .5, 7.35, 9.7)]; bajo = [rect(1.4, 2.3, .3, 1.5)] if lado > 0 else []
        M = hastial(*(((u0_, za), (u0_, zb)) if lado > 0 else ((u0_, zb), (u0_, za))), -1.5, HN, HA + .1, L / 2, q + bajo); s.hueco(M, q[0], marco=.28, jamba=LA, capa=LADRILLO)
        for z in bajo: s.jambas(M, z, .12, CR); s.fondo(M, z, -.1, '#6f4a34', TABLA)
        cadena(M, 0, 0, HN - .15, 1); cadena(M, L, 0, HN - .15, -1)
        M1 = muro(*(((ui, za), (u0_, za)) if lado > 0 else ((u0_, za), (ui, za))), 5.5, HN); M2 = muro(*(((u0_, zb), (ui, zb)) if lado > 0 else ((ui, zb), (u0_, zb))), 4.2, HN); l_ = abs(u0_ - ui)
        cadena(M2, 0 if lado > 0 else l_, 5.0, HN - .15, lado); cadena(M1, l_ if lado > 0 else 0, 6.2, HN - .15, -lado)
        for d, k in ((za, -1), (zb, 1)): agua([P3(u0_ + lado * .28, d + k * .35, HN - .1), P3(UC, d + k * .35, HN - .1), P3(UC, zc, HA + .05), P3(u0_ + lado * .28, zc, HA + .05)])
        s.barra(P3(u0_ + lado * .3, zc, HA + .1), P3(UC, zc, HA + .1), .2, TE, lados=6)
    top = cimborrio(s, F, UC, zc, 11.2, 4.75, 1.85, 3.6, CR, TE); s.torno(top - (0, .25, 0), [(.8, 0), (.8, .25), (.62, .35), (.58, 1.7), (.7, 1.8), (.7, 1.95), (0, 2.1)], SA, ENLUCIDO, 8); s.barra(top + (0, 1.8, 0), top + (0, 4.5, 0), .05, '#23262a')
    f, s.fino = s.fino, True
    for a, b in ((F.ex, F.ey), (F.ex, F.ez), (F.ey, F.ez)): z = top + np.array([0, 3.3, 0]); G = [z + (a * math.cos(t) + b * math.sin(t)) * .62 for t in np.linspace(0, 2 * math.pi, 15)]; [s.barra(p, q, .035, '#23262a') for p, q in zip(G, G[1:])]
    s.fino = f; z = top + np.array([0, 3.3, 0]); s.barra(z - F.ex * 1.15, z + F.ex * 1.15, .045, '#23262a')
    # presbiterio: tejado a dos aguas y hastial hacia la cabecera
    M = hastial((uN, dp), (uS, dp), 4.2, HN, HA, uN - UC); cadena(M, 0, 5.2, HN - .15, 1); cadena(M, uN - uS, 5.2, HN - .15, -1); M = muro((uN, zb), (uN, dp), 4.2, HN); cadena(M, dp - zb, 5.2, HN - .15, -1); M = muro((uS, dp), (uS, zb), 4.2, HN); cadena(M, 0, 5.2, HN - .15, 1)
    agua([P3(uN + .35, zb, HN - .1), P3(uN + .35, dp + .25, HN - .1), P3(UC, dp + .25, HA), P3(UC, zb, HA)]); agua([P3(uS - .35, dp + .25, HN - .1), P3(uS - .35, zb, HN - .1), P3(UC, zb, HA), P3(UC, dp + .25, HA)])
    s.corn([X(uN, zb), X(uN, dp)], HN - .42, .2, .3, '#e4dcc4', perfil=co); s.corn([X(uS, dp), X(uS, zb)], HN - .42, .2, .3, '#e4dcc4', perfil=co); s.barra(P3(UC, .5, HA + .02), P3(UC, dp + .3, HA + .02), .2, TE, lados=6)
    # camarín de la cúpula pequeña, en el eje y pegado al muro del fondo, con fajas y cadenas de ladrillo
    a_, b_ = 6.0, 11.2; HC = 7.75; w_ = b_ - a_; q = [oval(w_ / 2, 4.35, .36, .46)]; M = muro((b_, df), (a_, df), -1.5, HC, q); s.jambas(M, q[0], .35, LA, LADRILLO); s.fondo(M, q[0], -.33, '#1c2023'); s.reja(M, w_ / 2 - .3, w_ / 2 + .3, 3.95, 4.75, -.12, paso=.15)
    for v in (2.9, 3.8, 5.78, 6.8): s.caja(M, .95, w_ - .95, v - .07, v + .07, -.02, .025, LA, LADRILLO, 't')
    cadena(M, 0, 0, HC - .3, 1); cadena(M, w_, 0, HC - .3, -1)
    s.barrido(M, [(w_ / 2 - .9, 3.87), (w_ / 2 - .9, 4.6)] + [(w_ / 2 + .9 * math.cos(t), 4.6 + .58 * math.sin(t)) for t in np.linspace(math.pi, 0, 9)] + [(w_ / 2 + .9, 3.87)], [(.3, 0), (.3, .03), (0, .03), (0, 0)], LA, LADRILLO)
    M = muro((b_, dp), (b_, df), 3.5, HC); cadena(M, df - dp, 4.9, HC - .3, -1); M = muro((a_, df), (a_, dp), 3.5, HC); cadena(M, 0, 4.9, HC - .3, 1)
    s.corn([X(b_, dp), X(b_, df), X(a_, df), X(a_, dp)], HC - .36, .34, .42, '#e4dcc4', perfil=co); m = P3((a_ + b_) / 2, 41.1, HC + 1.45); O_ = [P3(b_ + .45, dp, HC + .05), P3(b_ + .45, df + .45, HC + .05), P3(a_ - .45, df + .45, HC + .05), P3(a_ - .45, dp, HC + .05)]
    for a, b in zip(O_, O_[1:]): s.tejado([a, b, m], TV); s.alero(a, b, (m - (a + b) / 2) * (1, 0, 1), TV, caida=.35, paso=.42, r=.145)
    top = cimborrio(s, F, (a_ + b_) / 2, 41.1, 8.55, 2.05, 1.85, 1.5, CR, TE, huecos=1); s.torno(top - (0, .2, 0), [(.42, 0), (.42, .2), (.32, .3), (.36, .6), (.2, .75), (0, .8)], SA, ENLUCIDO, 8); s.cruz(top + (0, .55, 0), .7, .035, eje=F.ex)
    # cuerpos bajos de la cabecera: al norte, con óvalo y ventana estrecha; al sur, sacristía con puerta de arco de ladrillo
    un2, dn = 16.45, 38.5; q = [rect(dn - zb - 2.9, dn - zb - 1.95, .5, 2.25)]; M = muro((N_, zb), (N_, dn), -1.5, 4.8, q); s.hueco(M, q[0], .25, .08, .03, '#e8e2d4', '#2f3a35', 1, (.5,))
    M = muro((N_, dn), (un2, dn), -1.5, 4.8); cadena(M, 0, 0, 4.6, 1); muro((un2, dn), (un2, df), -1.5, 4.8); q = [oval(un2 - 13.5, 2.8)]; M = muro((un2, df), (b_, df), -1.5, 4.8, q); s.jambas(M, q[0], .32, CR); s.fondo(M, q[0], -.3, '#1c2023'); s.marco(M, q[0], .09, .03, CR); cadena(M, 0, 0, 4.6, 1)
    s.reja(M, un2 - 13.5 - .36, un2 - 13.5 + .36, 2.36, 3.24, -.12, paso=.16)
    K = P3(uN, dp, 6.25); agua([P3(N_ + .35, zb, 4.8), P3(N_ + .35, dn + .2, 4.8), K, P3(uN, zb, 6.25)]); agua([P3(un2 + .35, dn + .2, 5.0), P3(un2 + .35, df + .35, 4.8), K]); agua([P3(un2 + .35, df + .35, 4.8), P3(b_, df + .35, 4.8), P3(b_, dp, 6.25), K]); s.barra(P3(un2 + .35, df + .35, 4.85), K + (0, .05, 0), .17, TV, TEJA, 6)
    d1_ = 42.1; q = [rect(a_ - 4.05 - .22, a_ - 4.05 + .22, 1.6, 2.6)]; M = muro((a_, df), (0, df), -1.5, 4.5, q); s.hueco(M, q[0], .2, .16, .03, '#eeebe2', '#2a2a2a', 1, ()); muro((0, df), (0, d1_), -1.5, 4.5, y2_=5.1)
    q = [arco(d1_ - 38.7 - .55, d1_ - 38.7 + .55, 0, 2.95, .25, 6)]; M = muro((0, d1_), (0, zb), -1.5, 5.1, q); cadena(M, 0, 0, 4.9, 1); s.jambas(M, q[0], .3, LA, LADRILLO, suelo=False); s.marco(M, q[0], .26, .03, LA, LADRILLO, abierto=True); s.fondo(M, q[0], -.28, '#1f2021', LISO); s.reja(M, q[0][0][0] + .03, q[0][1][0] - .03, .05, 2.7, -.12, paso=.14)
    K = P3(uS, dp, 6.5); agua([P3(-.35, zb, 5.05), P3(-.35, d1_, 5.05), K, P3(uS, zb, 6.5)]); agua([P3(a_, df + .35, 4.42), P3(-.2, df + .35, 4.42), P3(-.35, d1_, 5.05), K, P3(a_, dp + 0, 6.5)]); s.barra(P3(-.3, d1_, 5.1), K + (0, .05, 0), .17, TV, TEJA, 6)
    # zócalo de mampostería que recorre los costados y la cabecera, y mechinales
    for p in ([X(W, T), X(W, dn), X(un2, dn), X(un2, df), X(0, df), X(0, 39.35)], [X(0, 38.05), X(0, 0)]): s.zoc(p, .55, MP, MAMPUESTO, .06)
    f, s.fino = s.fino, True
    for M, l in ((fachada(X(0, zb), X(0, za)), ((1.6, 3.2), (1.6, 6.4), (4.9, 3.2), (4.9, 6.2), (8.2, 3.2), (8.2, 6.4))), (fachada(X(N_, za), X(N_, zb)), ((1.6, 3.2), (4.9, 3.2), (4.9, 6.2), (8.2, 3.2), (8.2, 6.4))), (fachada(X(0, 22.4), X(0, 0)), ((2, 3), (5.5, 3), (9, 3), (12.5, 3), (16, 3), (19.5, 3))), (fachada(X(N_, T), X(N_, 22.4)), ((2, 3), (5.5, 3), (9, 3), (12.5, 3), (16, 3)))):
        for u, v in l: s.caja(M, u - .07, u + .07, v - .08, v + .08, -.01, .012, '#4a3b32', LISO, 't')
    s.fino = f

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
    """Foto: Joanbanjo, 20-12-2019, CC BY-SA 4.0 (Commons «Ajuntament, San Javier»). Alturas y ritmo, medidos en la foto; muro dorado con el rótulo, foto de Región de Murcia Digital (hacia 2005). Cubiertas, patios y mástil, ortofoto; huecos de la trasera y del testero sur, estimados."""
    s.extra |= dict(quita=[64619, 64620, 64621, 64622, 64624, 64625], mugre=[.8, .75, .66], foco=.5); C = s.ancla
    B, A = np.array((1809.4, -11096.9)) - C, np.array((1760.2, -11133.9)) - C; F = fachada(B, A); L = largo(A, B); X = lambda u, w=0: F(u, 0, w)[[0, 2]]
    Q = [np.array(p) - C for p in ((1749.7, -11118.9), (1789.9, -11080.7), (1792.5, -11083.9), (1798.4, -11085.6))]
    s.extra['apoyo'] = [list(map(float, X(u, 3))) for u in (5, 30, 55)]
    caras = [(F, L), (fachada(A, Q[0]), largo(A, Q[0])), (fachada(Q[3], B), largo(Q[3], B))]; pc = 39.0
    uo = 46.5
    def dorado(M, a, b, w=-.3):   # aplacado de piedra dorada bajo el vuelo del primer piso
        nu, nv = round((b - a) / .74), 9; du, dv = (b - a) / nu, 4.1 / nv
        for i in range(nu):
            for j in range(nv): u, v = a + du * i, -1.5 + dv * j; s.cara([M(u, v, w), M(u + du, v, w), M(u + du, v + dv, w), M(u, v + dv, w)], tono(s, s.rnd.choice(ORO), .12), MARMOL)
    for k, (M, W) in enumerate(caras):
        if k == 0:
            banda(s, M, 0, pc - 2.4, -1.5, .7); banda(s, M, pc + 3.3, uo, -1.5, .7); cinta(s, M, .5, pc - 2.4, .7, 2.6); cinta(s, M, pc + 3.3, uo, .7, 2.6); dorado(M, uo, W - .05)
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
    s.texto(lambda x, y: F(50.6 + x, 1.55 + y, -.2), 'AYUNTAMIENTO', .5, '#d8cfbd', sep=1.35)   # letras sueltas sobre la piedra dorada
    # ------------------------------------------------ trasera (estimada) y terraza
    Z = [A, Q[0], Q[1], Q[2], Q[3], B]
    # al callejón: las bandas de piedra doblan 5 m en cada esquina; el resto, revoco con huecos de servicio, bajantes, una cochera y aparatos de aire
    M, W = fachada(Q[0], Q[1]), largo(Q[0], Q[1]); REV = '#cfc7b6'
    for a, b in ((0, 5.2), (W - 5.2, W)):
        for v0, v1 in ((-1.5, .7), (2.6, 4.8), (6.25, 8.45), (10.4, 12.2)): banda(s, M, a, b, v0, v1)
        for v0, v1 in ((.7, 2.6), (4.8, 6.25), (8.45, 10.4)): cinta(s, M, a + .3, b - .3, v0, v1, paso=1.2)
    hs = [rect(c - w, c + w, v, v + h) for c, w in zip(np.arange(8, W - 6.5, 3.55), [.45, .9, .9, .45, .9, .9, .9, .45, .9, .9, .9, .45]) for v, h in ((1.35, .9), (5.0, 1.2), (8.6, 1.2)) if not (v < 2 and 19 < c < 27)]; pu = [rect(20, 23.4, -.02, 2.7), rect(25, 26.1, -.02, 2.3)]
    s.pared(M, rect(5.2, W - 5.2, -1.5, 12.2), hs + pu, REV)
    for q in hs: s.jambas(M, q, .18, REV); s.ventana(M, q, .15, ALU, 2 if q[1][0] - q[0][0] > 1 else 1, (), vidrio=cristal(s)); s.caja(M, q[0][0] - .06, q[1][0] + .06, q[0][1] - .07, q[0][1], 0, .07, PIE, MARMOL, 't')
    for q in pu: s.jambas(M, q, .25, REV); s.fondo(M, q, -.24, '#8d9290', TABLA)
    for v in (4.8, 8.45): s.caja(M, 5.2, W - 5.2, v - .12, v + .1, 0, .05, PIE2, MARMOL, 'tid')
    for u in (12.9, 24.3, 38.5, W - 7.2): s.fino = True; s.barra(M(u, 0, .08), M(u, 12.1, .08), .11, '#a9a69c', lados=6); s.fino = False
    for u, v in ((14.6, 3.6), (28.8, 7.1), (32.4, 3.6), (43.0, 7.1)): s.caja(M, u, u + .85, v, v + .6, .06, .4, '#e2e1dc', LISO, 't'); s.caja(M, u + .1, u + .6, v + .08, v + .52, .4, .41, '#6f7472', LISO, 't')
    for a, b in ((Q[1], Q[2]), (Q[2], Q[3])):   # retranqueo del testero sur: mismas bandas que en la calle
        M = fachada(a, b); W = largo(a, b)
        for v0, v1 in ((-1.5, .7), (2.6, 4.8), (6.25, 8.45), (10.4, 12.2)): banda(s, M, 0, W, v0, v1)
        for v0, v1 in ((.7, 2.6), (4.8, 6.25), (8.45, 10.4)): cinta(s, M, .2, W - .2, v0, v1, paso=1.2)
    # azotea con los dos patios que enseña la ortofoto
    w2 = lambda x, z: F.ex[[0, 2]] @ (np.array((x, z)) - C - F.o[[0, 2]]), lambda x, z: F.ez[[0, 2]] @ (np.array((x, z)) - C - F.o[[0, 2]])
    PT = [[np.array(p) - C for p in q] for q in (((1768.2, -11120.6), (1772.6, -11117.4), (1769.6, -11113.2), (1766.4, -11115.9)), ((1788.4, -11105.6), (1792.2, -11102.7), (1788.6, -11097.6), (1785.6, -11099.4)))]
    ver = [p for q in [Z] + PT for p in q]
    for t in geometry.tessellate_polygon([[Vector((p[0], p[1], 0)) for p in q] for q in [Z] + PT]):
        q = [np.array((ver[i][0], 11.3, ver[i][1])) for i in t]; s.cara(q if np.cross(q[1] - q[0], q[2] - q[0])[1] > 0 else q[::-1], '#a39d92', PLANA)
    for q in PT:
        q = q if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) > 0 else q[::-1]
        for a, b in zip(q, q[1:] + q[:1]): m = fachada(a, b); s.cara([m(0, 2, 0), m(largo(a, b), 2, 0), m(largo(a, b), 11.95, 0), m(0, 11.95, 0)], '#d9d5cb', ENLUCIDO); s.caja(m, 0, largo(a, b), 11.3, 11.95, -.2, 0, '#d9d5cb', ENLUCIDO, 'f')
        losa(s, q, 2, '#8f8b82', PLANA)
    # ------------------------------------------------ ático retranqueado y tejado a cuatro aguas
    e0, e1, w0, w1, g, fo = 3.2, 55.4, -1.1, -8.3, 4.2, -15.8      # la ortofoto lo enseña en U: cuerpo largo de 7 m y un ala a cada testero
    s.caja(F, e0 + 1.2, pc - 8.4, 11.3, 13.5, w1 + .6, -3.6, '#6f655a', ENLUCIDO, 'ab'); s.caja(F, pc + 2.4, e1 - 1.6, 11.3, 13.5, w1 + .6, -4.4, '#6f655a', ENLUCIDO, 'ab'); s.caja(F, pc - 8.4, pc + 2.4, 11.3, 13.5, w1 + .6, -2.4, PIE, MARMOL, 'abf')
    for a, b in ((e0 + 1.2, e0 + g), (e1 - g, e1 - 1.6)): s.caja(F, a, b, 11.3, 13.5, fo + .6, w1 + .6, PIE, ENLUCIDO, 'abf')
    cinta(s, F, pc - 8.4, pc - 2.2, 12.2, 13.3, -2.4); cinta(s, F, e0 + 1.4, pc - 8.6, 12.1, 13.3, -3.62, 1.5, .1); cinta(s, F, pc + 2.6, e1 - 1.8, 12.1, 13.3, -4.42, 1.5, .1)
    s.caja(F, e0, e1, 13.5, 13.95, w1, w0, '#cfc6b5', MARMOL, 'ab'); s.cara([F(e0, 13.5, w1), F(e1, 13.5, w1), F(e1, 13.5, w0), F(e0, 13.5, w0)], MAD, LISO)
    for a, b in ((e0, e0 + g), (e1 - g, e1)): s.caja(F, a, b, 13.5, 13.95, fo, w1, '#cfc6b5', MARMOL, 'abf'); s.cara([F(a, 13.5, fo), F(b, 13.5, fo), F(b, 13.5, w1), F(a, 13.5, w1)], MAD, LISO)
    T, wm, y0, y1 = '#b07c58', (w0 + w1) / 2, 13.95, 15.5; q = [F(e0 - .1, y0, w0 + .1), F(e1 + .1, y0, w0 + .1), F(e1 - g, y0, w1 - .1), F(e0 + g, y0, w1 - .1)]; c0, c1 = F(e0 + g, y1, wm), F(e1 - g, y1, wm)
    s.tejado([q[0], q[1], c1, c0], T); s.tejado([q[2], q[3], c0, c1], T)
    s.tejado([q[1], F(e1 + .1, y0, fo), F(e1 - g, y1, fo), c1], T); s.tejado([F(e0 - .1, y0, fo), q[0], c0, F(e0 + g, y1, fo)], T)
    for u, sg in ((e1 - g, -1), (e0 + g, 1)):   # espalda de cada ala, muro blanco a la azotea
        z = [F(u, 11.3, fo), F(u, 11.3, w1), F(u, y0, w1 - .1), c1 if sg < 0 else c0, F(u, y1, fo)]; s.cara(z[::-1] if sg > 0 else z, '#dcd6c9', ENLUCIDO)
        t = [F(u, y0, fo), F(u, y1, fo), F(e1 if sg < 0 else e0, y0, fo)]; n = np.cross(t[1] - t[0], t[2] - t[0]); s.cara(t if n @ F.ez < 0 else t[::-1], '#dcd6c9', ENLUCIDO)
    s.alero(q[0], q[1], -F.ez, T, paso=.3, r=.1); s.alero(q[1], F(e1 + .1, y0, fo), -F.ex, T, paso=.3, r=.1); s.alero(F(e0 - .1, y0, fo), q[0], F.ex, T, paso=.3, r=.1); s.barra(c0, c1, .22, '#a26f4d', TEJA, 6)
    for a, b in ((q[1], c1), (q[0], c0), (c1, F(e1 - g, y1, fo)), (c0, F(e0 + g, y1, fo))): s.barra(a, b, .2, '#a26f4d', TEJA, 6)
    for x, z, a, h in ((1770.2, -11110.4, 2.6, 1.9), (1773.6, -11107.8, 2.8, 2.1), (1778.3, -11104.3, 2.4, 1.7), (1782.4, -11100.9, 2.6, 2.0), (1791.5, -11094.5, 3.2, 2.4)):   # casetones y máquinas de la azotea
        u, w = w2[0](x, z), w2[1](x, z); s.caja(F, u - a / 2, u + a / 2, 11.3, 11.3 + h, w - 1.1, w + 1.1, '#d6d2c8', ENLUCIDO, 'a'); s.caja(F, u - a / 2 + .2, u + a / 2 - .2, 11.5, 11.1 + h, w + 1.1, w + 1.12, '#7a7d7b', LISO, 't')
    a = F(44, 15.3, -8); up = np.array([0, 1., 0]); f, s.fino = s.fino, True
    for k in range(3): t = 2 * math.pi * k / 3; o = np.array([math.cos(t), 0, math.sin(t)]) * .2; s.barra(a + o, a + o * .4 + up * 7.5, .04, '#8d8f92', lados=3)
    for k in range(14): t = k * 2 * math.pi / 3; h = k * .52; o = lambda t, h: np.array([math.cos(t), 0, math.sin(t)]) * .2 * (1 - .6 * h / 7.5) + up * h; s.barra(a + o(t, h), a + o(t + 2 * math.pi / 3, h + .5), .025, '#8d8f92', lados=3)
    for h, l in ((5.9, 1.1), (6.6, .8), (4.6, .7)): s.barra(a + up * h - F.ex * l, a + up * h + F.ex * l * .4, .03, '#8d8f92', lados=3)
    s.barra(F(47.5, 15, -8), F(47.5, 19.5, -8), .05, '#8d8f92', lados=4); s.fino = f
    # ------------------------------------------------ banderas
    d = n_(F.ex * .9 + F.ez * .4); d = (d[0], d[2]); RO, GU = '#a81f29', '#dba51c'
    for u, fr in ((49.0, lambda x, y: '#7c1d2e' if x > .3 or y > .45 else '#a0705a'), (54.0, lambda x, y: GU if .25 < y < .75 else RO), (59.0, lambda x, y: '#2f6fb5' if x < .8 else '#3f86c8')): bandera(s, F(u, -.2, 3.2), 7.9, fr, d)
    # ------------------------------------------------ mástil de proyectores (sitio y altura por su sombra en la ortofoto) y bancos de madera
    yp = lambda x, z: suelo(s, np.array((x, z)) - C)
    o = np.array((1804.7 - C[0], yp(1804.7, -11128.4), -11128.4 - C[1])); up = np.array([0, 1., 0]); s.barra(o + up * -.3, o + up * 13, .34, '#a7abac', lados=10, g2=.18); f, s.fino = s.fino, True
    for k in range(7):
        t = k * 2.2; d = np.array((math.cos(t), 0, math.sin(t))); h = 9.2 + k * .58; s.barra(o + up * h, o + up * h + d * .55, .06, '#8e9293', lados=4); s.barra(o + up * h + d * .5 + up * .06, o + up * h + d * .95 - up * .22, .22, '#c9cdce', lados=8, g2=.4)
    s.fino = f; e = n_(np.array((.6, 0, -.8)))
    for x, z in ((1799.1, -11126.1), (1797.3, -11123.7), (1795.4, -11118.6), (1795.4, -11115.3)):
        M = Marco((x - C[0], yp(x, z) + .1, z - C[1]), e, (0, 1, 0), np.cross(e, (0, 1, 0)))
        for u in (-1.05, .85): s.caja(M, u, u + .2, -.2, .42, -.3, .3, '#3a342f', LISO, 'a')
        for w in (-.3, -.08, .14): s.caja(M, -1.2, 1.2, .42, .49, w, w + .18, '#8a6242', TABLA)
        for v in (.62, .8): s.caja(M, -1.2, 1.2, v, v + .13, -.36, -.3, '#8a6242', TABLA)
        for u in (-.95, .9): s.caja(M, u, u + .06, .42, .93, -.4, -.36, '#3a342f', LISO)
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
        for c, d in tr: s.caja(M, u - .022, u + .022, c, d, 0, .03, '#a8a29b', LISO, 'tab')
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
    E = [f(1941.4, -10965.1), f(1945.8, -10974.7), f(1922.2, -10985.2), f(1918.4, -10976.)]; q = E if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(E, E[1:] + E[:1])) < 0 else E[::-1]      # el plano de los arquitectos lo acorta 6 m respecto al catastro: ahí crece el ficus
    k = max(range(4), key=lambda i: (largo(q[i], q[(i + 1) % 4]) > 20) * -(q[i][1] + q[(i + 1) % 4][1])); W = largo(q[k], q[(k + 1) % 4]); n = 21; hs = [rect(c - .2, c + .2, 4.7, 6.2) for c in np.linspace(3.9, W - 1.4, n)] + [rect(.5, 4.3, .5, 2.2), rect(W - 2.0, W - 1.1, 1.9, 2.6)]
    cubo(q, -1.5, hf, h={k: hs}); M = fachada(q[k], q[(k + 1) % 4])
    for h in hs: s.jambas(M, h, .3, BL2, LISO); s.fondo(M, h, -.28, '#2b3438', VIDRIO, luz=.35)
    for v in (3.35, 6.75): s.caja(M, 0, W, v - .02, v + .02, 0, .02, '#b9bfbe', LISO, 'tidab')
    u = M(W - 6.5, hf - .3, -4); s.caja(Marco(u, M.ex, M.ey, M.ez), 0, 1.1, 0, 1.6, -.5, .5, '#aeb3b4', LISO, 'a'); s.caja(Marco(u, M.ex, M.ey, M.ez), 1.4, 2.4, 0, 1.6, -.5, .5, '#6f777b', LISO, 'a')
    # ------------------------------------------------ cuerpo bajo (sala multiusos y cafetería)
    G = [f(*p) for p in ((1921.8, -10974.3), (1918.4, -10976), (1920.2, -10980.7), (1913.6, -10983.6), (1913., -10982.), (1895.9, -10989.7), (1884.1, -10965.1), (1900.7, -10957.2), (1901.6, -10959.2), (1906.1, -10957.1), (1925., -10969.5))]
    G = G if sum(p[0] * r[1] - r[0] * p[1] for p, r in zip(G, G[1:] + G[:1])) < 0 else G[::-1]
    for a, b in zip(G, G[1:] + G[:1]):
        W = largo(a, b); M = fachada(a, b); hs = []
        if M.ez[2] > .5 and W > 15: hs = [rect(.12, 5.6, 1.1, 2.6)] + [rect(c - .28, c + .28, 1.1, 2.7) for c in np.linspace(7.0, 13.0, 6)] + [rect(W - 3.6, W - .2, 0, 3.1)]      # hacia el parque: ventana corrida, troneras y verja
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

# ================================================================ Parque Almansa: fuente, bancos, valla y mástiles
CUBOS = ((1885.7, -10942.6), (1883.4, -10942.5), (1880.8, -10941.4), (1882.7, -10940.4), (1878.0, -10939.4), (1880.7, -10938.9), (1930.2, -10994.7), (1932.9, -10993.7), (1934.5, -10992.4), (1926.0, -10994.4), (1928.2, -10993.3), (1930.6, -10992.7),
    (1872.2, -10991.8), (1875.3, -10990.1), (1877.5, -10988.3), (1878.6, -10986.3), (1873.2, -10989.2), (1875.3, -10988.0), (1851.3, -11006.3), (1853.7, -11005.7), (1855.3, -11003.6), (1851.8, -11004.4), (1849.2, -11005.4), (1847.5, -11007.1),      # plano de los arquitectos
    (1823.4, -10925.8), (1821.3, -10924), (1822.9, -10922.2), (1821, -10921.5), (1822, -10919.5), (1820.4, -10917.8), (1816.5, -10884.9), (1819.7, -10884), (1822.7, -10882.7), (1823.9, -10881), (1948.6, -10874.9), (1950.3, -10873.2), (1948, -10872.4), (1949.3, -10870.4), (1947.6, -10868.7), (1913.5, -10803.1), (1915.2, -10802.9), (1916.5, -10801.3), (1916.2, -10799.1), (1918.4, -10799))      # ortofoto
CORRIDOS = (((1980.6, -10963.1), (1943.3, -10938.1)), ((1941.0, -10936.5), (1898.7, -10908.2)), ((1846.3, -10917.5), (1833.5, -10877.8)), ((1832.4, -10875.1), (1827.5, -10857.7)), ((1849.5, -10847.3), (1889.2, -10835.6)), ((1892.3, -10835.0), (1926.6, -10824.6)))
VALLAS = ((.19, ((1829.5, -10848.6), (1850.5, -10831.5), (1872.5, -10813.2), (1893, -10794.8), (1903, -10785.5))), (.22, ((1966.2, -10902.5), (1956.6, -10880), (1949.6, -10853), (1945.9, -10839))), (.34, ((1927.6, -10830.6), (1926.6, -10797))), (.34, ((1943, -10934.5), (1954, -10920))), (.22, ((1850.5, -11008), (1869, -11006.8), (1893.5, -10998.5))), (.34, ((1811.5, -10925.5), (1786, -10898.5), (1785.6, -10894), (1790, -10890.4), (1825, -10878))))
MASTILES = ((1828.5, -10911.6), (1835.5, -10892.6), (1910.6, -10862.3), (1896.6, -10854.4), (1969.0, -10927.9), (1976.5, -10933.2), (1882.2, -10977.9), (1911.5, -10812.8))
@obra('sanjavier_parque', 0, 512)
def parque(s):
    """Parque Almansa (EMAC Arquitectura, 2022-24). Bancos y surtidores: plano de planta publicado; valla, chorros y mástiles: fotos de Milena Villalba en METALOCUS (marzo de 2025); trazado de la valla y sitio de los mástiles: ortofoto. Se quitan dos naves del catastro que ya no existen (aparcamiento con palmeras y explanada)."""
    s.ancla = np.array((1883.0, -10900.0)); del s.extra['edificio']; s.extra |= dict(mugre=[.84, .8, .74], foco=.4, apoyo=[[0., 0.]], quita=[65021, 65023]); C = s.ancla; HB = '#e3e0d7'
    f = lambda *p: np.array(p, float) - C; en = lambda p, y=0: np.array((p[0], suelo(s, p) + y, p[1]))
    # fuente a ras de suelo: círculo de hormigón blanco, lámina mojada y surtidores en anillos
    c = f(1887, -10932.3); an = np.linspace(0, 2 * math.pi, 49)[:48]; pt = lambda t, q, y: en(c + np.array((math.cos(t), -math.sin(t))) * q, y)
    s.rejilla([[pt(t, q, y) for q, y in ((8.0, -.2), (7.95, .07), (7.0, .065))] for t in an], '#dcdad2', ENLUCIDO, cerrada=True); s.rejilla([[pt(t, q, .066) for q in (7.0 + .35 * math.sin(5 * t) * math.sin(2 * t), 4, .01)] for t in an], '#bcc8cc', LISO, cerrada=True)
    fi, s.fino = s.fino, True
    for n, r in ((1, 0), (6, 2.1), (12, 4.1), (18, 6.1)):
        for k in range(n):
            t = 2 * math.pi * (k + .25 * (n % 4)) / n; h = s.rnd.uniform(.7, 1.75); p = pt(t, r, .06); up = np.array((0, 1., 0)); d = np.array((s.rnd.uniform(-.05, .05), 0, s.rnd.uniform(-.05, .05)))
            s.barra(p, p + up * h * .6 + d, .06, '#ffffff', LISO, 4, g2=.12); s.barra(p + up * h * .6 + d, p + up * h + d * 1.6, .17, '#ffffff', LISO, 4, g2=.03)
            for j in range(3): a = s.rnd.uniform(0, 6.28); q = p + up * h * s.rnd.uniform(.35, .85) + np.array((math.cos(a), 0, math.sin(a))) * s.rnd.uniform(.08, .17); s.barra(q, q - up * .14, .045, '#ffffff', LISO, 3)
            s.torno(p, [(.3, 0), (.16, .05), (.05, .1)], '#eef5f7', LISO, 6)
    s.fino = fi
    # bancos cúbicos de hormigón con la base remetida, y bancos corridos
    for i, p in enumerate(CUBOS):
        q = f(*p); t = s.rnd.uniform(-.25, .25) + .6; M = Marco(en(q), (math.cos(t), 0, math.sin(t)), (0, 1, 0), (-math.sin(t), 0, math.cos(t))); s.caja(M, -.72, .72, .24, .46, -.72, .72, HB, ENLUCIDO); s.caja(M, -.32, .32, -.15, .24, -.32, .32, '#7d7469', ENLUCIDO, 'ab')
    for a, b in CORRIDOS:
        a, b = f(*a), f(*b); L = largo(a, b); d = (b - a) / L; n = round(L / 3.4); m = np.array((-d[1], d[0]))
        for k in range(n):
            p, q = a + d * (L * k / n + .01), a + d * (L * (k + 1) / n - .01); P, Q = en(p), en(q); W = lambda o, w, y: o + np.array((m[0] * w, y, m[1] * w)); A = [W(P, -.5, .46), W(Q, -.5, .46), W(Q, .5, .46), W(P, .5, .46)]; B_ = [z - (0, .24, 0) for z in A]; cen = (P + Q) / 2 + (0, .3, 0)
            for z in ([*A], *[[B_[i], B_[(i + 1) % 4], A[(i + 1) % 4], A[i]] for i in range(4)], [W(P, .32, -.2), W(Q, .32, -.2), W(Q, .32, .22), W(P, .32, .22)], [W(P, -.32, -.2), W(Q, -.32, -.2), W(Q, -.32, .22), W(P, -.32, .22)]):
                nn = np.cross(z[1] - z[0], z[2] - z[0]); s.cara(z if nn @ (sum(z) / 4 - cen) > 0 else z[::-1], HB if z[0][1] > P[1] + .1 else '#8a8277', ENLUCIDO)
    # valla de pletinas verticales giradas, de 1,9 m
    for paso, v in VALLAS:
        for a, b in zip(v, v[1:]):
            a, b = f(*a), f(*b); L = largo(a, b); d = (b - a) / L; n = round(L / paso); g = math.atan2(d[1], d[0])
            for k in range(n):
                p = en(a + d * (L * k / n)); t = g + (.55 if k % 2 else -.35) + s.rnd.uniform(-.15, .15); e = np.array((math.cos(t), 0, math.sin(t))) * .05; h = (0, 1.9, 0); z = [p - e - (0, .2, 0), p + e - (0, .2, 0), p + e + h, p - e + h]; s.cara(z, '#b9bab3', LISO); s.cara(z[::-1], '#a9aaa4', LISO)
    # mástiles de 8,5 m con proyectores, y columpio de rollizos en cada zona de juegos
    for p in MASTILES:
        o = en(f(*p)); up = np.array((0, 1., 0)); s.barra(o - up * .2, o + up * 8.5, .17, '#b6b9ba', lados=8); fi, s.fino = s.fino, True
        for k, h in enumerate((8.1, 7.5, 7.0)): t = 1.2 + k * 2.3; d = np.array((math.cos(t), 0, math.sin(t))); s.barra(o + up * h, o + up * (h + .05) + d * .22, .05, '#9a9e9f', lados=3); s.barra(o + up * (h + .1) + d * .15, o + up * (h - .12) + d * .45, .15, '#cfd2d3', lados=6, g2=.24)
        s.fino = fi
    for x, z, t in ((1876, -10979, .1), (1799, -10898, .6)):
        M = Marco(en(f(x, z)), (math.cos(t), 0, math.sin(t)), (0, 1, 0), (-math.sin(t), 0, math.cos(t))); MA = '#9a7c5c'
        for u in (-1.9, 1.9):
            for w in (-1.1, 1.1): s.barra(M(u, -.1, w), M(u * .94, 2.5, 0), .16, MA, TABLA, 6)
        s.barra(M(-2.0, 2.45, 0), M(2.0, 2.45, 0), .16, MA, TABLA, 6); fi, s.fino = s.fino, True
        for u in (-.9, .9):
            for k in (-.22, .22): s.barra(M(u + k, .55, 0), M(u + k, 2.4, 0), .025, '#55585a', lados=3)
            s.caja(M, u - .25, u + .25, .5, .56, -.1, .1, '#2d2f31', LISO)
        s.fino = fi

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
        q = [(0, -1.5), (3.1, -1.5), (2.75, 1.5), (1.5, H - .8), (1.5, H - .1), (0, H - .1)]      # la ortofoto los enseña saliendo unos 2 m del pretil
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
    M = Marco(F(10.9, suelo(s, X(10.9, 8.7)) + .1, 8.7), F.ex, F.ey, F.ez); a = 1.62   # a la izquierda de la puerta, junto a la palmera: foto frontal del museo y ortofoto
    for u in (-a - .55, a): s.caja(M, u, u + .55, -1, 1.2, -.3, .3, LAD, LADRILLO, 'a'); s.caja(M, u - .07, u + .62, 1.2, 1.31, -.37, .37, OCR, ENLUCIDO)
    s.caja(M, -a, a, -1, .32, -.42, .5, LAD, LADRILLO, 'a'); cur = [(a, 1.05), (a - .5, 1.05)] + [(1.02 * math.cos(t), 1.05 + .1 + .5 * math.sin(t)) for t in np.linspace(.0, math.pi, 13)] + [(-a + .5, 1.05), (-a, 1.05)]
    s.pared(M.mover(w=.2), [(-a, .3), (a, .3)] + cur, [], CAL); D = M.dentro().mover(0, 0, .2); s.pared(D, [(-a, .3), (a, .3)] + cur, [], CAL); s.barrido(M, cur, [(-.02, -.24), (-.02, .27), (.08, .27), (.08, -.24)], OCR); inn = [(u * .9, .32 + (v - .3) * .82) for u, v in cur]; s.barrido(M.mover(w=.2), inn + [(-a * .9, .42), (a * .9, .42)], [(0, 0), (0, .03), (.07, .03), (.07, 0)], OCR, cerrado=True)
    for j, t in enumerate(('MUSEO', 'DE', 'SAN JAVIER')): s.texto(lambda x, y, j=j: M(x, 1.18 - j * .26 + y, .215), t, .155, '#1c1c1c', sep=1.1)
    for u, w, l in ((8.6, 7.2, 2.6), (21.6, 6.2, 2.4)):
        Q = F.mover(u, suelo(s, X(u, w)) + .1, w); s.caja(Q, -l / 2, l / 2, -1, .55, -.7, .7, LAD, LADRILLO, 'a'); fi, s.fino = s.fino, True; [mata(s, Q(s.rnd.uniform(-l / 2 + .4, l / 2 - .4), .5, s.rnd.uniform(-.35, .35)), s.rnd.uniform(.2, .34), '#5b7a3a') for _ in range(14)]; s.fino = fi
