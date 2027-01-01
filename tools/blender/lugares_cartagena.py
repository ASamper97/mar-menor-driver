"""Cartagena: puerta del Arsenal, monumento a los Héroes de Cavite y Santiago de Cuba, muralla de Carlos III con su
escalinata, edificio de la calle Muralla del Mar y Gran Hotel. Fotos y medidas: docs/pueblos/cartagena.md."""
from lugares import *

XZ = lambda p: np.array([p[0], p[2]])
def cota(x, z, mem={}):
    """Cota del terreno del juego (malla de 10 m), para apoyar obras largas."""
    if not mem:
        m = json.load(open(os.path.join(RAIZ, 'data/terrain.json')))['elevation']; a = np.asarray(Image.open(os.path.join(RAIZ, 'data/elevation.png')).convert('RGB')).astype(int)
        mem.update(m, e=(((a[..., 0] << 8) | a[..., 1]) - 32768).reshape(m['nz'], m['nx']) / 10)
    fx, fz = (x - mem['x0']) / mem['step'], (z - mem['z0']) / mem['step']; i, j = int(fx), int(fz); u, v = fx - i, fz - j; e = mem['e']
    return float((e[j, i] * (1 - u) + e[j, i + 1] * u) * (1 - v) + (e[j + 1, i] * (1 - u) + e[j + 1, i + 1] * u) * v)

def pretil(s, a, b, h, tinte, paso=.34, g=.13, fondo=.3, capa=ENLUCIDO, ini=True, fin=True, pilar=.42, seg=5):
    """Balaustrada ligera entre dos puntos 3D (vale en cuesta): zócalo, pasamanos, balaustres y pilares en las puntas."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; pl = np.array([d[0], 0, d[2]]); L = np.linalg.norm(pl); ex = pl / L; ez = np.cross(ex, (0, 1, 0)); up = np.array([0, 1., 0]); q = lambda u, v, w: a + d * (u / L) + up * v + ez * w
    for v0, v1, f in ((0, h * .16, fondo), (h * .84, h, fondo * 1.15)):
        c = [q(u, v, w * f / 2) for u in (0, L) for v, w in ((v0, 1), (v1, 1), (v1, -1), (v0, -1))]
        s.cara([c[0], c[4], c[5], c[1]], tinte, capa); s.cara([c[1], c[5], c[6], c[2]], tinte, capa); s.cara([c[6], c[7], c[3], c[2]], tinte, capa); s.cara([c[4], c[0], c[3], c[7]], tinte, capa)
    n = max(1, round(L / paso)); f, s.fino = s.fino, True
    for i in range(n): s.torno(q((i + .5) * L / n, h * .14, 0), [(g * .5, 0), (g * .45, h * .1), (g, h * .3), (g * .42, h * .58), (g * .8, h * .71)], tinte, capa, seg)
    s.fino = f
    for ok, p in ((ini, a), (fin, b)):
        if ok: M = Marco(p, ex, up, ez); k = pilar / 2; s.caja(M, -k, k, -.05, h * 1.06, -k, k, tinte, capa, 'a'); s.caja(M, -k * 1.2, k * 1.2, h * 1.06, h * 1.16, -k * 1.2, k * 1.2, tinte, capa, '')

def corni(s, F, u0, u1, w, y, e, h, t, atras=None, capa=ENLUCIDO):
    """Cornisa por el frente (y los costados, si se da el fondo «atras») de un cuerpo, con su tapa."""
    q = [XZ(F(u0, 0, w)), XZ(F(u1, 0, w))]; q = [XZ(F(u0, 0, atras))] + q + [XZ(F(u1, 0, atras))] if atras is not None else q; s.corn(q, y, e, h, t, capa)
    if atras is not None: s.cara([F(u0, y + h, w), F(u1, y + h, w), F(u1, y + h, atras), F(u0, y + h, atras)], t, capa)

def figura(s, c, d, alto, pose, t='#2d3d36', capa=LISO):
    """Figura de bronce de bulto, sencilla. pose: pie, sentado, caido o mujer (túnica); d: hacia dónde mira (x, z)."""
    c = np.asarray(c, float); d = np.array([d[0], 0, d[1]], float); d /= np.linalg.norm(d); l = np.cross((0, 1, 0), d); y = np.array([0, 1., 0]); h = alto; P = lambda a, b, e: c + l * a * h + y * b * h + d * e * h; B = lambda a, b, g, g2=None: s.barra(P(*a), P(*b), g * h * 1.3, t, capa, 6, (g2 or g) * h * 1.3); r, s.rug = s.rug, .5
    cab = lambda a, b, e: s.torno(P(a, b, e), [(0, -.075 * h), (.045 * h, -.05 * h), (.06 * h, 0), (.045 * h, .05 * h), (0, .07 * h)], t, capa, 7)
    gorra = lambda b: s.torno(P(0, b, 0), [(.062 * h, -.01 * h), (.066 * h, .03 * h), (.075 * h, .045 * h), (0, .065 * h)], t, capa, 8)
    if pose == 'mujer': s.torno(c, [(.19 * h, 0), (.17 * h, .1 * h), (.12 * h, .45 * h), (.085 * h, .6 * h), (.12 * h, .74 * h), (.1 * h, .81 * h), (.035 * h, .86 * h)], t, capa, 9); cab(0, .925, .01)
    elif pose == 'pie':
        for k in (-1, 1): B((k * .075, 0, k * .04), (k * .06, .27, k * .03), .075, .1); B((k * .06, .27, k * .03), (k * .05, .5, 0), .1, .13)
        s.torno(P(0, .48, 0), [(.11 * h, 0), (.09 * h, .12 * h), (.13 * h, .3 * h), (.09 * h, .35 * h), (.035 * h, .38 * h)], t, capa, 8); cab(0, .93, .01); gorra(.96)
    elif pose == 'sentado':
        for k in (-1, 1): B((k * .09, 0, .34), (k * .09, .27, .3), .08, .1); B((k * .09, .27, .3), (k * .07, .26, 0), .11, .14)
        s.torno(P(0, .2, 0), [(.12 * h, 0), (.1 * h, .12 * h), (.135 * h, .3 * h), (.09 * h, .36 * h), (.035 * h, .39 * h)], t, capa, 8); cab(0, .67, .02); gorra(.7)
        B((-.13, .5, 0), (-.2, .33, .14), .06); B((-.2, .33, .14), (-.08, .28, .28), .05); B((.13, .5, 0), (.19, .33, .1), .06); B((.19, .33, .1), (.1, .27, .27), .05)
    elif pose == 'caido': B((-.02, .1, -.1), (0, .12, .33), .15, .2); B((-.06, .12, -.1), (-.1, .22, -.33), .12, .1); B((-.1, .22, -.33), (-.1, .03, -.52), .1, .07); B((.06, .1, -.1), (.1, .06, -.5), .12, .07); cab(.02, .14, .43); B((.1, .15, .3), (.27, .03, .22), .06)
    s.rug = r; return P

AMA, BLA, CRE = '#dcab55', '#eeece6', '#d9d4c6'
@obra('cartagena_arsenal', 1463)
def arsenal(s):
    """Puerta del Arsenal: tres arcos, torre con reloj de cuatro esferas (1865-66) y tapia de la calle Real."""
    s.extra |= dict(mugre=[.8, .74, .62], foco=1.7, quita=[158, 188, 190, 192, 193, 396, 528, 1462]); A = np.array((-11763.7, 11584.8)) - s.ancla; B = np.array((-11768.0, 11567.8)) - s.ancla; F = fachada(A, B); L = largo(A, B); m = L / 2; D = -4.0; YC, YB = 9.0, 9.7
    ar = [arco(m + k * 5.55 - 1.8, m + k * 5.55 + 1.8, -1.5, 7.2, n=14) for k in (-1, 0, 1)]; G = Marco(F(L, 0, D), -F.ex, F.ey, -F.ez)
    for M in (F, G):
        s.pared(M, rect(0, L, -1.6, YC), ar, AMA)
        for q in ar:
            c = (q[0][0] + q[1][0]) / 2; s.barrido(M, q[2:], [(.36, 0), (.36, .12), (.26, .16), (.1, .1), (0, .1), (0, 0)], BLA)
            for a in (c - 2.16, c + 1.8): s.caja(M, a, a + .36, 0, 5.15, 0, .07, BLA, ENLUCIDO, 'ta')
            for a in (c - 2.26, c + 1.7): s.caja(M, a, a + .56, 5.15, 5.42, 0, .16, BLA, ENLUCIDO, 't')
            s.caja(M, c - .3, c + .3, 7.1, 7.85, 0, .24, BLA, ENLUCIDO, 't')
        for a, b in ((0, 1.05), (L - 1.05, L)): s.caja(M, a, b, 0, 1.9, 0, .22, BLA, ENLUCIDO, 'ta'); s.caja(M, a + .08, b - .08, 1.9, 7.6, 0, .14, BLA, ENLUCIDO, 'tab'); s.caja(M, a - .03, b + .03, 7.6, 7.95, 0, .26, BLA, ENLUCIDO, 't')
        s.caja(M, 0, L, 7.95, 8.3, 0, .16, BLA, ENLUCIDO, 't')
        for a in (m - 2.78, m + 2.78):
            sg = 1 if a > m else -1; s.caja(M, a - .52, a + .52, 0, 1.9, 0, 1.0, BLA, ENLUCIDO, 'ta'); s.caja(M, a - .58, a + .58, 1.75, 1.95, 0, 1.06, BLA, ENLUCIDO, 'ta'); s.torno(M(a, 0, .5), [(.46, 1.95), (.48, 2.05), (.42, 2.18), (.4, 2.2), (.4, 4), (.35, 7.45), (.4, 7.5), (.38, 7.6), (.5, 7.8)], BLA, ENLUCIDO, 14); s.caja(M, a - .54, a + .54, 7.78, 7.98, 0, 1.04, BLA, ENLUCIDO, 't')
            u = a + sg * .72; s.caja(M, u - .24, u + .24, 0, 7.95, 0, .16, BLA, ENLUCIDO, 'ta')
        s.caja(M, m - 3.35, m + 3.35, 7.95, 8.3, .1, 1.08, BLA, ENLUCIDO, 't'); s.caja(M, m - 3.3, m + 3.3, 8.3, YC, 0, 1.0, AMA, ENLUCIDO, 'tab')
        corni(s, M, 0, L, 0, YC, .7, .7, BLA); corni(s, M, m - 3.3, m + 3.3, 1.0, YC, .7, .72, BLA, atras=0)
    for k, q in enumerate(ar):
        s.jambas(F, q, -D, AMA, suelo=False)
        if k == 0: s.fondo(F, q, -1.0, '#4d3328', TABLA); c = (q[0][0] + q[1][0]) / 2; [s.caja(F, c + x - .02, c + x + .02, 0, 7, -1.0, -.94, '#2f1f18', LISO, 'tab') for x in (-.9, 0, .9)]; [s.caja(F, c + x + .15, c + x + .75, y, y + 1.3, -1.0, -.95, '#5a3d30', TABLA, 't') for x in (-1.75, -.9, 0, .9) for y in (.5, 2.2, 3.9)]
        else:   # hojas abiertas, pegadas a las jambas
            for u in (q[0][0], q[1][0]): sg = 1 if u == q[0][0] else -1; s.caja(F, *sorted((u + sg * .05, u + sg * .17)), .1, 5.5, -3.2, -1.2, '#4d3328', TABLA, 'a')
    s.cara([F(0, YB, .7), F(L, YB, .7), F(L, YB, D - .7), F(0, YB, D - .7)], BLA, ENLUCIDO)
    for M in (Marco(F(L, 0, 0), -F.ez, F.ey, F.ex), Marco(F(0, 0, D), F.ez, F.ey, -F.ex)): s.pared(M, rect(0, -D, -1.6, YC), [], AMA); s.caja(M, 0, -D, 7.6, 7.95, 0, .16, BLA, ENLUCIDO, 't'); s.corn([XZ(M(0, 0)), XZ(M(-D, 0))], YC, .7, .7, BLA)
    for w in (.25, D - .25): pretil(s, F(.35, YB, w), F(m - 3.5, YB, w), 1.15, BLA, fin=False, pilar=.6); pretil(s, F(m + 3.5, YB, w), F(L - .35, YB, w), 1.15, BLA, ini=False, pilar=.6)
    for u in (.35, L - .35): pretil(s, F(u, YB, .25), F(u, YB, D - .25), 1.15, BLA, ini=False, fin=False)
    # ático con el rótulo
    def cubo(u, r, w0, w1, y0, y1, t, sin='a'): s.caja(F, u - r, u + r, y0, y1, w0, w1, t, ENLUCIDO, sin)
    cubo(m, 3.05, D - .55, .55, YB, 11.7, AMA, 'ab'); K = F.mover(w=.55); s.caja(K, m - 2.35, m + 2.35, 10.05, 11.35, 0, .07, CRE, ENLUCIDO, 't'); s.barrido(K, rect(m - 2.35, m + 2.35, 10.05, 11.35), [(0, .06), (0, .14), (-.13, .14), (-.13, .06)][::-1], BLA, ENLUCIDO, True); s.texto(lambda x, y: K(m + x, 10.42 + y, .1), 'ARSENAL', .58, '#2d5a3c', sep=1.12)
    P4 = lambda r0, w0, w1: [XZ(F(m - r0, 0, w1)), XZ(F(m + r0, 0, w1)), XZ(F(m + r0, 0, w0)), XZ(F(m - r0, 0, w0))]
    s.corn(P4(3.05, D - .55, .55), 11.7, .45, .55, BLA, cerrado=True); s.cara([F(m - 3.4, 12.25, .9), F(m + 3.4, 12.25, .9), F(m + 3.4, 12.25, D - .9), F(m - 3.4, 12.25, D - .9)], BLA, ENLUCIDO)
    q = [F(m + a * 2.95, 12.25, -2 + b * 2.45) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; [pretil(s, a, b, 1.1, BLA, fin=False, pilar=.55) for a, b in zip(q, q[1:] + q[:1])]
    # torre
    R, T0, T1 = 1.85, 13.7, 20.8; cubo(m, 2.15, -4.15, .15, 12.25, T0, BLA)
    for k in range(4):
        a = k * math.pi / 2; ez = F.ez * math.cos(a) + F.ex * math.sin(a); M = Marco(F(m, 0, -2) + ez * R, np.cross((0, 1, 0), ez), (0, 1, 0), ez); s.pared(M, rect(-R, R, T0, T1), [], AMA)
        for u in (-R, R - .16): s.caja(M, u, u + .16, T0, T1, 0, .05, BLA, ENLUCIDO, 'tab')
        reloj(s, M.mover(0, 19.1, 0), .92, (11, 40), '#dfe2de', BLA); s.fondo(M, ovalo(0, 19.1, .56, .56, 20), .034, '#7d8d94', LISO, luz=.2)
        if k != 2:
            E = M.mover(0, 16.0); s.barrido(E, ovalo(0, 0, .42, .55, 14), [(.12, 0), (.1, .1), (-.02, .13), (-.06, .06)], CRE, ENLUCIDO, True); s.fondo(E, ovalo(0, 0, .42, .55, 14), .07, '#d0c9b8', ENLUCIDO); s.torno(E(0, .62, .06), [(.3, 0), (.34, .1), (.26, .26), (.1, .34), (.05, .45)], CRE, ENLUCIDO, 8)
            for sg in (-1, 1):   # banderas y trofeos a los lados del escudo
                for q in ([(.34, .3), (.95, .55), (.8, .1), (.42, -.05)], [(.4, 0), (.92, -.05), (.88, -.6), (.4, -.4)], [(.34, -.35), (.8, -.6), (.6, -1.0), (.12, -.62)]): p = [(sg * u, v) for u, v in q][::-sg]; s.barrido(E, p, [(0, 0), (-.03, .09)], CRE, ENLUCIDO, True); s.fondo(E, p, .06, CRE, ENLUCIDO)
    y = T1 + .75; s.corn(P4(R, -2 - R, -2 + R), T1, .42, .75, BLA, cerrado=True); s.cara([F(m - 2.2, y, .2), F(m + 2.2, y, .2), F(m + 2.2, y, -4.2), F(m - 2.2, y, -4.2)], BLA, ENLUCIDO)
    q = [F(m + a * 1.75, y, -2 + b * 1.75) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]; [pretil(s, a, b, 1.0, BLA, fin=False, pilar=.42, paso=.32) for a, b in zip(q, q[1:] + q[:1])]
    c = F(m, y, -2); s.torno(c, [(1.45, 0), (1.45, .3), (0, .31)], BLA, ENLUCIDO, 16)
    for k in range(8):   # templete de la campana: columnas y arquillos
        a = (k + .5) * math.pi / 4; p = c + (1.18 * math.cos(a), 0, 1.18 * math.sin(a)); s.torno(p, [(.15, .3), (.11, .4), (.1, 2.0), (.16, 2.15), (.16, 2.25)], BLA, ENLUCIDO, 7); b0, b1 = a + .13, a + math.pi / 4 - .13
        for r, sg in ((1.32, 1), (1.05, -1)):
            pt = [(b0 + (b1 - b0) * t, 2.25 + .42 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 6)]
            for (a0, v0), (a1, v1) in zip([(a, 2.25)] + pt, pt + [(a + math.pi / 4, 2.25)]): f = [c + (r * math.cos(t), v, r * math.sin(t)) for t, v in ((a0, v0), (a1, v1), (a1, 3.2), (a0, 3.2))]; s.cara(f if sg < 0 else f[::-1], AMA, ENLUCIDO)
    s.torno(c, [(1.3, 3.1), (1.36, 3.15), (1.38, 3.3), (1.52, 3.45), (1.55, 3.58), (1.3, 3.66)], BLA, ENLUCIDO, 18); s.torno(c, [(1.4, 3.66), (1.15, 3.95), (.7, 4.2), (.2, 4.33), (.14, 4.5), (.16, 4.6), (0, 4.7)], '#b5563f', ENLUCIDO, 16); s.torno(c, [(0, 3.1), (1.05, 3.1)], BLA, ENLUCIDO, 10)
    campana(s, c + (0, 1.25, 0), .55, '#4f6350'); s.barra(c + (-1.1, 2.3, 0), c + (1.1, 2.3, 0), .1, '#3b2c22'); s.barra(c + (0, 4.5, 0), c + (0, 7.3, 0), .05, '#2a2c2e')
    for e in ((1, 0, 0), (0, 0, 1)): e = np.array(e, float); s.barra(c + e * -.4 + (0, 5.3, 0), c + e * .4 + (0, 5.3, 0), .035, '#2a2c2e')
    v = [c + (0, 6.4, 0), c + (.5, 6.5, .2), c + (0, 6.8, 0)]; s.cara(v, '#2a2c2e', LISO); s.cara(v[::-1], '#2a2c2e', LISO)
    # tapia de la calle Real: zócalo de piedra, paño blanco con marco ocre y albardilla
    H = 6.4
    def tapia(u0, u1):
        n = max(1, round((u1 - u0) / 14.5)); p = (u1 - u0) / n; h0 = cota(*(XZ(F(L / 2, 0, 1)) + s.ancla))
        for i in range(n):
            a = u0 + p * i; k = a + p / 2; W = F.mover(0, cota(*(XZ(F(k, 0, 1)) + s.ancla)) - h0, .3 + .9 * max(0, k - L) / 230)   # sigue la cuesta y pasa por delante de las naves
            s.pared(W, rect(a, a + p, .85, H), [], '#efede8'); s.pared(Marco(W(0, 0, .1), W.ex * 2, W.ey * 2, W.ez), rect(a / 2, (a + p) / 2, -.8, .45), [], '#a39682', LADRILLO); s.cara([W(a, .9, .1), W(a + p, .9, .1), W(a + p, .9, 0), W(a, .9, 0)], BLA, ENLUCIDO)
            s.caja(W, a, a + p, H, H + .28, -.6, .22, BLA, ENLUCIDO, 'id'); b, e = a + .95, a + p - .95
            for x0, x1, y0, y1 in ((b, e, H - .85, H - .12), (b, e, 1.0, 1.55), (b, b + .75, 1.55, H - .85), (e - .75, e, 1.55, H - .85)): s.caja(W, x0, x1, y0, y1, 0, .035, AMA, ENLUCIDO, 'tida')
    tapia(L, L + 231.5); tapia(-123.5, 0)
    # garita baja de piedra y cañón de adorno, al norte de la puerta
    c = F(L + 1.6, 0, 1.3); s.torno(c, [(1.15, -1), (1.15, 1.15)], '#a39682', LADRILLO, 14); s.torno(c, [(1.05, 1.15), (1.05, 2.0), (1.22, 2.02), (1.2, 2.15), (.6, 2.4), (0, 2.45)], BLA, ENLUCIDO, 14)
    for a in (0, .8, 1.6): M = Marco(c, F.ex * math.cos(a) - F.ez * math.sin(a), F.ey, F.ez * math.cos(a) + F.ex * math.sin(a)); s.caja(M, -.22, .22, 1.45, 1.65, 1.0, 1.07, '#26282a', LISO, 't')
    K = F.mover(L + 7, 0, 2.1); RJ = '#7d3527'
    for sg in (-1, 1): s.caja(K, -1.0, .9, .3, .75, sg * .42 - .07, sg * .42 + .07, RJ, TABLA); s.caja(K, -.35, .9, .75, 1.05, sg * .42 - .07, sg * .42 + .07, RJ, TABLA); [s.barra(K(u, .28, sg * .5), K(u, .28, sg * .68), .5, RJ, TABLA, 10) for u in (-.75, .65)]
    s.barra(K(1.0, 1.12, 0), K(-1.75, 1.4, 0), .46, '#2d2f2f', LISO, 10, .32); s.barra(K(-1.6, 1.385, 0), K(-1.78, 1.405, 0), .4, '#2d2f2f', LISO, 10)

PIE, PIO, BRZ = '#d9d3c5', '#cbc4b4', '#2d3d36'
@obra('cartagena_cavite', 0)
def cavite(s):
    """Monumento a los Héroes de Cavite y Santiago de Cuba (1923): obelisco con grupos de bronce, en el centro de su plaza."""
    s.ancla = np.array((-11520.8, 11808.8)); del s.extra['edificio']; s.extra |= dict(mugre=[.84, .8, .72], foco=1.5)
    a = math.radians(1.7); ex = np.array([math.cos(a), 0, -math.sin(a)]); ez = np.array([math.sin(a), 0, math.cos(a)]); up = np.array([0, 1., 0]); F = Marco((0, 0, 0), ex, up, ez); LD = [Marco((0, 0, 0), ex * math.cos(t) - ez * math.sin(t), up, ez * math.cos(t) + ex * math.sin(t)) for t in (0, math.pi / 2, math.pi, -math.pi / 2)]   # mar, levante, tierra, poniente
    def tronco(r0, r1, y0, y1, t=PIE):
        for M in LD: s.pared(Marco(M(0, y0, r0), M.ex, n_(up * (y1 - y0) + M.ez * (r1 - r0)), n_(M.ez * (y1 - y0) + up * (r0 - r1))), [(-r0, 0), (r0, 0), (r1, math.hypot(y1 - y0, r0 - r1)), (-r1, math.hypot(y1 - y0, r0 - r1))], [], t, SILLAR)
        s.cara([F(-r1, y1, r1), F(r1, y1, r1), F(r1, y1, -r1), F(-r1, y1, -r1)], t, SILLAR)
    def molde(r, y, pf, t=PIO): s.corn([XZ(F(x * r, 0, z * r)) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))], y, 1, 1, t, SILLAR, True, pf); e = pf[-1][0] + r; s.cara([F(-e, y + pf[-1][1], e), F(e, y + pf[-1][1], e), F(e, y + pf[-1][1], -e), F(-e, y + pf[-1][1], -e)], t, SILLAR)
    # gradas y tambores de las esquinas con los nombres de los barcos
    for r, y0, y1 in ((5.9, -1, .45), (4.6, .45, 1.25), (3.7, 1.25, 2.1), (2.9, 2.1, 3.0), (2.3, 3.0, 3.75)): tronco(r, r - .05, y0, y1)
    for x in (-1, 1):
        for z in (-1, 1): s.torno(F(x * 4.35, 0, z * 4.35), [(1.12, .4), (1.08, 1.5), (1.2, 1.55), (1.2, 1.8), (1.0, 1.85), (0, 1.86)], PIE, SILLAR, 18)
    for M, t in ((LD[0], ('MARQUES DEL DUERO', 'CRISTOBAL COLON')), (LD[2], ('ISLA DE LUZON', 'VIZCAYA'))):
        for x, tx in zip((-4.35, 4.35), t): n = len(tx); [s.texto(lambda u, v, a=(k - (n - 1) / 2) * .088: M(x, 1.6 + v, 4.35) + M.ex * (1.21 * math.sin(a) + u * math.cos(a)) + M.ez * (1.21 * math.cos(a) - u * math.sin(a) + .012), c, .13, '#2b2f2d') for k, c in enumerate(tx) if c != ' ']
    # proas: bastión redondeado hacia el mar y hacia la plaza, con sus grupos
    for M, h in ((LD[0], 3.9), (LD[2], 3.6)):
        G = [[M(1.9 * math.sin(t) * (1 + .1 * (1 - y / h)), y, 2.1 + 2.3 * math.cos(t) * (1 + .16 * (1 - y / h))) for y in (0, h * .5, h)] for t in np.linspace(-math.pi / 2, math.pi / 2, 15)]; s.rejilla(G, PIE, SILLAR); s.cara([g[-1] for g in G], PIE, SILLAR)
        for sg in (-1, 1): s.caja(M, *sorted((sg * 1.9, sg * 1.3)), .4, h, 0, 2.1, PIE, SILLAR, 'ta')
    M = LD[0]; [s.texto(lambda u, v, y=y, sz=sz: M(u, y + v, 2.13 + 2.3 * (1 + .16 * (1 - (y + v) / 3.9)) * math.sqrt(1 - (u / 1.92) ** 2)), t, sz, '#2b2f2d', sep=1.1) for t, y, sz in (('INFANTA', 3.15, .26), ('MARIA TERESA', 2.72, .26))]
    for sg in (-1, 1):   # cadenas que cuelgan de la proa
        q = [M(sg * (1.55 + .02 * k), 3.95 - .27 * k, 3.6 + .24 * math.sin(k * .5) + .07 * k) for k in range(8)]; [s.barra(a, b, .15 if k % 2 else .1, BRZ, LISO, 5) for k, (a, b) in enumerate(zip(q, q[1:]))]; s.torno(q[-1] - (0, .3, 0), [(.12, 0), (.22, .1), (.22, .2), (.12, .3)], BRZ, LISO, 9)
    # pedestal con placas y cornisa
    molde(1.95, 3.7, [(0, 0), (.28, .1), (.28, .3), (.06, .5), (0, .55)]); tronco(1.62, 1.5, 4.0, 7.0)
    for M in (LD[1], LD[3]):
        s.caja(M, -.85, .85, 4.9, 6.45, 1.5, 1.63, '#e9e6dd', SILLAR, 't'); f, s.fino = s.fino, True; [s.caja(M, -.68, .68, 6.2 - .17 * k, 6.25 - .17 * k, 1.63, 1.636, '#4a4d4a', LISO, 'tidab') for k in range(7)]; s.fino = f
        s.caja(M, -1.3, 1.3, 3.05, 3.65, 2.28, 2.36, '#1f2a26', LISO, 't'); [s.barrido(M.mover(sg * 1.75, 3.35, 2.27), [(-.24, .3), (-.24, -.1), (0, -.34), (.24, -.1), (.24, .3)], [(0, 0), (-.02, .12), (-.24, .13)], BRZ, LISO, True) for sg in (-1, 1)]
    molde(1.5, 6.95, [(0, 0), (.12, .08), (.16, .2), (.34, .34), (.36, .5), (.16, .62)]); tronco(1.36, 1.22, 7.5, 8.15)
    for M in (LD[1], LD[3]): s.caja(M, -.72, .72, 7.55, 7.95, 1.2, 1.85, PIE, SILLAR, 'ta')
    # obelisco en dos cuerpos, con faja y punta
    tronco(1.14, .93, 8.1, 11.9); molde(.93, 11.85, [(0, 0), (.1, .06), (.14, .15), (.1, .24), (0, .3)]); tronco(.9, .58, 12.1, 16.4); [s.cara([M(-.58, 16.4, .58), M(.58, 16.4, .58), M(0, 16.95, 0)], PIE, SILLAR) for M in LD]
    # bronces del obelisco: escudo entre leones con cadena, farol con ancla y dedicatoria
    for M in (LD[0], LD[2]):
        E = M.mover(0, 9.55, 1.07); s.fondo(E, [(-.3, .38), (-.32, -.1), (0, -.45), (.32, -.1), (.3, .38)], .09, '#39463f', LISO); s.barrido(E, [(-.3, .38), (-.32, -.1), (0, -.45), (.32, -.1), (.3, .38)], [(.06, 0), (.05, .12), (-.03, .13)], BRZ, LISO, True); s.torno(E(0, .42, .05), [(.24, 0), (.3, .06), (.3, .16), (.16, .3), (.05, .36), (.04, .44)], BRZ, LISO, 9)
        for sg in (-1, 1):
            p = [(.42, -.45), (.5, -.15), (.46, .1), (.56, .32), (.5, .52)]; [s.barra(E(sg * a, b, .06), E(sg * c, d, .06), g, BRZ, LISO, 6, g * .85) for (a, b), (c, d), g in zip(p, p[1:], (.12, .2, .22, .18))]; s.barra(E(sg * .46, .12, .07), E(sg * .3, .22, .1), .08, BRZ, LISO, 5); p = [(.6, .5), (.74, .85), (.66, 1.0)]; [s.barra(E(sg * a, b, .05), E(sg * c, d, .05), .09, BRZ, LISO, 5) for (a, b), (c, d) in zip(p, p[1:])]
            p = [(.62, -.2), (.55, -.65), (.32, -.88), (0, -1.12)]; [s.barra(E(sg * a, b, .05), E(sg * c, d, .05), .1, BRZ, LISO, 5) for (a, b), (c, d) in zip(p, p[1:])]
    M = LD[0]; K = lambda y: .9 - .32 * (y - 12.1) / 4.3 + .02
    s.torno(M(0, 15.35, K(15.4) + .03), [(0, 0), (.2, .06), (.26, .22), (.2, .4), (0, .46)], '#c9cfcb', VIDRIO, 9); s.torno(M(0, 15.28, K(15.3) + .03), [(.12, 0), (.27, .05), (.27, .1)], BRZ, LISO, 9); s.barra(M(0, 15.25, K(15.2) + .05), M(0, 14.35, K(14.3) + .05), .08, BRZ); s.barra(M(-.22, 15.05, K(15) + .05), M(.22, 15.05, K(15) + .05), .06, BRZ)
    p = [(-.3, .22), (-.18, .05), (0, 0), (.18, .05), (.3, .22)]; [s.barra(M(a, 14.35 + b, K(14.3) + .05), M(c, 14.35 + d, K(14.3) + .05), .08, BRZ) for (a, b), (c, d) in zip(p, p[1:])]
    for t, y, sz in (('A LOS HEROICOS', 14.02, .125), ('MARINOS DE', 13.78, .13), ('CAVITE', 13.5, .19), ('Y', 13.3, .1), ('SANTIAGO', 13.0, .19), ('DE CUBA', 12.72, .19), ('1898', 12.42, .17)): s.texto(lambda u, v, y=y: M(u, y + v, K(y + v) + .012), t, sz, '#20262a')
    # figuras: Victorias aladas en los costados, marinos y cañón hacia el mar, España señalando en el lado de tierra
    for M in (LD[1], LD[3]):
        c = M(0, 7.95, 1.5); figura(s, c, M.ez[[0, 2]], 2.1, 'mujer'); s.barra(c + up * 1.55 + M.ex * .2, c + up * 1.35 + M.ex * .45 + M.ez * .3, .13, BRZ, LISO, 5); s.torno(c + up * 1.2 + M.ex * .45 + M.ez * .38, [(.1, 0), (.2, .06), (.2, .12), (.1, .18)], BRZ, LISO, 9)
        O = c + up * 1.75 - M.ez * .12; pt = [(math.cos(t), math.sin(t)) for t in np.linspace(-.3, math.pi + .3, 14)]; [(s.cara([O, O + (M.ex * a + up * b) * .52, O + (M.ex * c_ + up * d) * .6], BRZ, LISO), s.cara([O + (M.ex * c_ + up * d) * .6, O + (M.ex * a + up * b) * .52, O], BRZ, LISO)) for (a, b), (c_, d) in zip(pt, pt[1:])]
    M = LD[0]; y = 3.9; s.barra(M(-1.5, y + .55, 3.7), M(.6, y + .5, 2.7), .62, BRZ, LISO, 12, .78); s.barra(M(-1.62, y + .553, 3.76), M(-1.4, y + .55, 3.65), .72, BRZ, LISO, 12); s.torno(M(-.4, y, 3.1), [(.6, 0), (.66, .12), (.5, .22), (.3, .26)], BRZ, LISO, 10)
    figura(s, M(-.75, y + .75, 2.45), M(-.4, 0, 1)[[0, 2]], 2.15, 'sentado'); figura(s, M(.55, y + .5, 3.1), M(.8, 0, .7)[[0, 2]], 1.9, 'caido'); figura(s, M(1.15, y + .15, 2.35), M(.3, 0, 1)[[0, 2]], 1.75, 'sentado'); figura(s, M(-1.2, y, 3.3), M(-1, 0, .5)[[0, 2]], 1.8, 'caido')
    s.caja(M, -1.05, 1.15, 4.3, 6.3, 1.5, 1.72, '#2b3a33', LISO, 't')
    M = LD[2]; y = 3.6; P = figura(s, M(.35, y, 2.6), M.ez[[0, 2]], 2.35, 'mujer'); s.barra(P(.1, .74, 0), P(.16, .8, .3), .2, BRZ, LISO, 6, .15); s.barra(P(.16, .8, .3), P(.17, .83, .52), .15, BRZ, LISO, 6, .06); s.torno(P(0, .97, 0), [(.12, 0), (.16, .2), (.12, .2)], BRZ, LISO, 6); figura(s, M(-.5, y, 3.0), M(-.2, 0, 1)[[0, 2]], 1.9, 'pie'); figura(s, M(.5, y, 3.6), M(1, 0, .3)[[0, 2]], 1.7, 'caido'); s.torno(M(-.2, y, 3.8), [(.4, 0), (.46, .1), (.34, .2), (.2, .22)], BRZ, LISO, 9)
    # cerco: arriate de flor blanca, bolardos de piedra y cadena
    R = 7.9; q = [F(x * R, 0, z * R) for x, z in ((-.62, 1), (.62, 1), (1, .62), (1, -.62), (.62, -1), (-.62, -1), (-1, -.62), (-1, .62))]
    for a, b in zip(q, q[1:] + q[:1]):
        d = n_(b - a); n = np.cross(d, up); L = np.linalg.norm(b - a); A = Marco(a, d, up, n); s.caja(A, 0, L, -.5, .28, -1.25, -.35, '#6f7d4a', ENLUCIDO, 'a'); s.fino = True
        for k in range(int(L / .3)): s.torno(A((k + .5) * .3, .24, -.8 + s.rnd.uniform(-.35, .35)), [(.11, 0), (.09, .1), (0, .15)], s.rnd.choice(['#f1efe8', '#efeae0', '#dfe0cf', '#d9c4cb']), ENLUCIDO, 5)
        s.fino = False
        for k in range(8):
            u, v = L * k / 8, L * (k + 1) / 8; h = lambda t: .72 - 1.2 * (t / L) * (1 - t / L); s.barra(A(u, h(u), 0), A(v, h(v), 0), .07, '#26292b', LISO, 5)
        s.caja(Marco(a, d, up, n), -.24, .24, -.5, .95, -.24, .24, PIE, SILLAR, 'a')

MUR, COR, ESC = '#8a7961', '#a87a60', '#dcd8cf'
@obra('cartagena_muralla', 0)
def muralla(s):
    """Muralla del Mar (Carlos III, siglo XVIII) y su escalinata blanca, entre la plaza de los Héroes de Cavite y la cuesta de levante."""
    c0 = np.array((-11242.0, 11790.0)); s.ancla = c0; del s.extra['edificio']; s.extra |= dict(mugre=[.72, .66, .56], foco=1.5, alza=3.0 - max(cota(*c0), .5))   # la altura 0 de la obra es la cota 3 del muelle
    V = [(-11472.7, 11786.5, 0), (-11461, 11787, 0), (-11459, 11795.5, 0), (-11432.7, 11796.5, 0), (-11421, 11798.5, 0), (-11366, 11801.5, 0), (-11365, 11808, 0), (-11331.7, 11812, 0), (-11297.5, 11805.5, 0), (-11297.8, 11799, 0), (-11242, 11791.3, 0), (-11188, 11783.9, 0), (-11182.4, 11795, 0), (-11078, 11796, 0), (-10996, 11750.6, 0)]
    calle = lambda x: np.interp(x, [-11480, -11455, -11425, -11406, -11356, -11304, -11244, -11184, -11130, -11070, -11009, -10980], T_)
    T_ = [max(cota(x, z), 3) for x, z in ((-11480, 11776), (-11455, 11778), (-11425, 11784), (-11406, 11785), (-11356, 11781), (-11304, 11774), (-11244, 11766), (-11184, 11757), (-11130, 11750), (-11070, 11742), (-11009, 11734), (-10985, 11731))]; T_[0] = 4.2; T_[1] = 5.4; print('calle', np.round(T_, 1))
    top = [calle(x) - 3 + .15 for x, z, _ in V]; TA = .115   # talud
    P = [np.array((x, z)) - s.ancla for x, z, _ in V]; n = len(P)
    # normales hacia el mar y pie desplazado por el talud
    e = [n_(b - a) for a, b in zip(P, P[1:])]; N = [np.array((-d[1], d[0])) for d in e]; ing = []
    for i in range(n): na, nb = N[max(0, i - 1)], N[min(n - 2, i)]; m = na + nb; ing.append(m / max(.4, m @ na))
    BASE = -2.2; pie = lambda i, y: up3(P[i] + ing[i] * (top[i] - y) * TA, y); up3 = lambda p, y: np.array([p[0], y, p[1]])
    for i in range(n - 1):
        L = largo(P[i], P[i + 1]); k = max(1, math.ceil(L / 28))
        for j in range(k):
            t0, t1 = j / k, (j + 1) / k; f = lambda t, y0: pie(i, y0) * (1 - t) + pie(i + 1, y0) * t; h = lambda t: up3(P[i] * (1 - t) + P[i + 1] * t, top[i] * (1 - t) + top[i + 1] * t); A, B, C, D = f(t0, BASE), f(t1, BASE), h(t1), h(t0); ex = n_(np.array([e[i][0], 0, e[i][1]])); ey = n_((D - A) - ex * ((D - A) @ ex)); M = Marco(A, ex * .5, ey * .5, np.cross(ex, ey)); uv = [((q - A) @ ex * 2, (q - A) @ ey * 2) for q in (A, B, C, D)]
            s.pared(M, uv, [], MUR, SILLAR)   # a media escala: mampostería menuda
        a, b = P[i], P[i + 1]; ya, yb = top[i], top[i + 1]; ax = up3(e[i], 0); w = up3(N[i], 0)
        def tira(w0, y0, w1, y1, t, capa=LADRILLO): s.cara([up3(a + ing[i] * w0, ya + y0), up3(b + ing[i + 1] * w0, yb + y0), up3(b + ing[i + 1] * w1, yb + y1), up3(a + ing[i] * w1, ya + y1)], t, capa)
        # cordón, antepecho de ladrillo y paseo de detrás
        tira(0, 0, .16, .04, MUR, SILLAR); tira(.16, .04, .16, .2, MUR, SILLAR); tira(.16, .2, .0, .24, MUR, SILLAR); tira(0, .24, 0, .92, COR); tira(0, .92, .07, .92, COR, SILLAR); tira(.07, .92, .07, 1.05, '#b58a70', SILLAR); tira(.07, 1.05, -.75, 1.05, '#b58a70', SILLAR); tira(-.75, 1.05, -.75, -.4, COR); tira(-.75, -.1, -12.5, -.1, '#b9a08c', SILLAR)
    # ------------------------------------------------ escalinata
    k = next(i for i, v in enumerate(V) if v[0] == -11242); F = fachada(P[k - 1], P[k + 1]); F = Marco(up3(P[k], 0), F.ex, F.ey, F.ez); Y0, Y1, Y2, Y3 = 2.1, 3.7, 6.0, top[k] + .1; B0 = (top[k] - Y0) * TA + .1; print('escalinata', Y0, Y3)
    q = [F(-12, Y0, -1), F(-12, Y0, 10.5), F(12, Y0, 10.5), F(12, Y0, -1)]; r = [F(-16, -.6, -1), F(-15, -.6, 20), F(15, -.6, 20), F(16, -.6, -1)]; s.cara(q, '#948b80', SILLAR); [s.cara([r[i], r[i + 1], q[i + 1], q[i]], '#948b80', SILLAR) for i in range(3)]
    W0, W1, W2 = B0 + .1, B0 + 2.0, B0 + 4.0   # tramo alto junto al muro, tramo bajo por delante
    def rampa(ua, ya, ub, yb, w0, w1, frente=True):
        """Tramo con losa inclinada, peldaños y balaustrada por fuera."""
        nn = max(2, round(abs(yb - ya) / .17)); sg = 1 if ub > ua else -1; U = lambda t: ua + (ub - ua) * t; Y = lambda t: ya + (yb - ya) * t
        for w, d in ((w1, 1), (w0, -1)): q = [F(U(0), Y(0) - .45, w), F(U(1), Y(1) - .45, w), F(U(1), Y(1) + .05, w), F(U(0), Y(0) + .05, w)]; s.cara(q if sg * d > 0 else q[::-1], ESC, ENLUCIDO)
        q = [F(U(0), Y(0) - .45, w0), F(U(1), Y(1) - .45, w0), F(U(1), Y(1) - .45, w1), F(U(0), Y(0) - .45, w1)]; s.cara(q if sg > 0 else q[::-1], ESC, ENLUCIDO)
        s.fino = True
        for i in range(nn): a, b = sorted((U(i / nn), U((i + 1) / nn))); s.caja(F, a, b, Y((i + 1) / nn) - .3, Y((i + 1) / nn), w0, w1, '#cfcac0', MARMOL, 'tfa')
        s.fino = False; pretil(s, F(U(0), Y(0) + .02, w1 - .15), F(U(1), Y(1) + .02, w1 - .15), .95, ESC, pilar=.4, ini=False, fin=False, paso=.3, g=.12)
    # arranque central, con pretiles curvos
    nb = 9
    for i in range(nb): y = Y0 + (Y1 - Y0) * (i + 1) / nb; a = 2.0 + .16 * max(0, nb - 1 - i) ** 1.25 * .55; s.caja(F, -a - .1, a + .1, Y0 - .3, y, 0, W2 + .34 * (nb - i), '#d6d2c8', MARMOL, 'tab' if 0 else 'ta')
    for sg in (-1, 1):
        q = [F(sg * (2.15 + .16 * max(0, j * 1.6 - .6) ** 1.25 * .55), Y1 + (Y0 - Y1) * j / 5, W2 + .34 * nb * j / 5) for j in range(6)]; [pretil(s, a, b, .95, ESC, ini=j == 0, fin=j == 4, pilar=.46, paso=.3, g=.12) for j, (a, b) in enumerate(zip(q, q[1:]))]
        [s.cara((lambda f: f if sg > 0 else f[::-1])([b + (0, -(b[1] - Y0) - .3, 0), a + (0, -(a[1] - Y0) - .3, 0), a, b]), ESC, ENLUCIDO) for a, b in zip(q, q[1:])]
        # torre lateral con puerta en arco
        u0, u1 = sorted((sg * 7.0, sg * 9.3)); D = W2 + .15; h = Y2 - Y0; ta = .35; g0, g1 = (u0 - (ta if sg < 0 else 0), u1 + (ta if sg > 0 else 0)); arq = [(p, q_) for p, q_ in arco((u0 + u1) / 2 + sg * .15 - .48, (u0 + u1) / 2 + sg * .15 + .48, Y0, Y0 + 2.35, n=8)]
        s.pared(F.mover(w=D), [(g0, Y0 - .5), (g1, Y0 - .5), (u1, Y2 - .1), (u0, Y2 - .1)], [arq], ESC); s.jambas(F.mover(w=D), arq, .7, ESC, suelo=False); s.fondo(F.mover(w=D), arq, -.7, '#3a332b', ENLUCIDO); [s.caja(F, a, b, Y0 + 1.72, Y0 + 1.88, D, D + .08, ESC, ENLUCIDO, 't') for a, b in ((arq[0][0] - .2, arq[0][0]), (arq[1][0], arq[1][0] + .2))]
        for u, g, d in ((u0, g0, -1), (u1, g1, 1)): q = [F(g, Y0 - .5, D), F(g, Y0 - .5, 0), F(u, Y2 - .1, 0), F(u, Y2 - .1, D)]; s.cara(q if d > 0 else q[::-1], ESC, ENLUCIDO)
        s.caja(F, u0 - .12, u1 + .12, Y2 - .12, Y2 + .04, 0, D + .12, ESC, ENLUCIDO, 't'); ue = sg * 9.15; ui = sg * 7.1; pretil(s, F(ui, Y2, D - .1), F(ue, Y2, D - .1), .95, ESC, pilar=.44, paso=.3, g=.12); pretil(s, F(ue, Y2, D - .3), F(ue, Y2, B0), .95, ESC, ini=False, fin=False, paso=.3, g=.12)
        rampa(sg * 2.0, Y1, sg * 7.05, Y2, W1 + .1, W2); rampa(sg * 7.05, Y2, sg * 1.75, Y3, 0, W1)
    s.caja(F, -2.2, 2.2, Y1 - .4, Y1, 0, W2, '#cfcac0', MARMOL, 'ta')
    # rellano alto con sus ménsulas y lápida al fondo
    s.caja(F, -1.8, 1.8, Y3 - .4, Y3, -1.2, W1 + .1, ESC, ENLUCIDO, 't'); pretil(s, F(-1.75, Y3, W1 - .05), F(1.75, Y3, W1 - .05), .95, ESC, pilar=.44, paso=.3, g=.12)
    for sg in (-1, 1): s.barra(F(sg * 1.55, Y3 - .3, W1 - .15), F(sg * 1.7, Y3 - 1.9, B0 * .5), .34, ESC, ENLUCIDO)
    t = .5 * TA * (top[k] - Y0) + .1; s.caja(F, -1.75, 1.75, Y1 + .35, Y1 + 2.75, 0, t + .28, '#8d9091', MARMOL, 't'); s.caja(F, -1.5, 1.5, Y1 + .6, Y1 + 2.5, t + .2, t + .31, '#e2ddd0', MARMOL, 't'); s.caja(F, -1.75, 1.75, Y1, Y1 + .35, 0, t + .4, '#e6e4de', MARMOL, 'ta')
    # busto de Carlos III delante, sobre dos bloques de granito
    y = Y0 - 2.7 * (15.5 - 10.5) / 9.5 + .02; O = F.mover(3.6, y, 15.5); GR, DO = '#d3ccb9', '#8c6a35'; q = [(1.35, -.7), (1.35, .1), (.85, .42)]; [s.cara([O(*p) for p in f], '#e9e7e1', MARMOL) for f in [[(sg[0][0] * r0, y0, sg[0][1] * r0), (sg[1][0] * r0, y0, sg[1][1] * r0), (sg[1][0] * r1, y1, sg[1][1] * r1), (sg[0][0] * r1, y1, sg[0][1] * r1)] for (r0, y0), (r1, y1) in zip(q, q[1:]) for sg in (((-1, 1), (1, 1)), ((1, 1), (1, -1)), ((1, -1), (-1, -1)), ((-1, -1), (-1, 1)))]]
    s.cara([O(a, .42, b) for a, b in ((-.85, .85), (.85, .85), (.85, -.85), (-.85, -.85))], '#e9e7e1', MARMOL); s.caja(O, -.72, .72, .42, 1.35, -.72, .72, GR, SILLAR, 'a'); s.caja(O, -.42, .42, 1.35, 2.75, -.42, .42, GR, SILLAR, 'a'); s.caja(O, -.5, .5, .62, 1.15, .72, .75, DO, LISO, 't')
    s.torno(O(0, 2.75, 0), [(.26, 0), (.2, .1), (.3, .25), (.42, .5), (.34, .72), (.13, .8), (.11, .9), (.17, 1.0), (.18, 1.15), (.1, 1.3), (0, 1.33)], DO, LISO, 10, esc=(1, .72))
    s.texto(lambda u, v: O(u, 2.35 + v, .43), 'CARLOS III', .13, '#a8803c'); s.texto(lambda u, v: O(u, 2.05 + v, .43), '1716-1788', .11, '#a8803c')

ROS, ROS2 = '#dccab6', '#d2bca5'
@obra('cartagena_frente', 159705)
def frente(s):
    """Edificio grande de la calle Muralla del Mar, asomado sobre la escalinata: dos plantas nobles, ático y mirador ochavado."""
    s.extra |= dict(mugre=[.8, .73, .64], foco=.8, quita=[159707, 159709, 159710]); A, B = np.array((-11270.5, 11761.9)) - s.ancla, np.array((-11216.6, 11754.6)) - s.ancla; F = fachada(A, B); L = largo(A, B); m = L / 2; HC, HA = 10.4, 14.2; s.extra['apoyo'] = [list(map(float, XZ(F(u, 0, 1)))) for u in (2, m, L - 2)]
    def hueco(M, q, w=.3, t='#eef0ee', hojas=2, trav=(.7,), luz=.35): s.jambas(M, q, w, ROS2); s.ventana(M, q, w - .05, t, hojas, trav, g=.07, vidrio=s.rnd.choice(['#4c5a66', '#5b6c7c', '#39434c']), luz=luz * s.rnd.choice([0, 0, 1, 1.6]))
    def tramo(u0, u1, w, vanos, atico, almoh=True):
        """Un cuerpo de fachada: vanos [(centro, medio ancho, arco abajo)], ventanas del ático [(centro, medio ancho)]."""
        M = F.mover(w=w); ab = [arco(c - max(h, .75), c + max(h, .75), .1, 4.1, n=8) if ar else rect(c - .6, c + .6, 1.3, 3.9) for c, h, ar in vanos]; ar = [rect(c - h, c + h, 5.9, 8.8) for c, h, _ in vanos]; at = [rect(c - h, c + h, 12.1, 13.3) for c, h in atico]
        s.pared(M, rect(u0, u1, -2, HC), ab + ar, ROS); s.pared(M.mover(w=-.25), rect(u0, u1, HC, HA), at, ROS)
        for q in ab: hueco(M, q, hojas=2)
        for q, (c, h, _) in zip(ar, vanos):
            hueco(M, q, hojas=2 if h < 1 else 4); s.marco(M, q, .2, .06, ROS2); s.caja(M, c - h - .3, c + h + .3, 9.05, 9.3, 0, .28, ROS2, ENLUCIDO, 't'); s.caja(M, c - h - .35, c + h + .35, 5.0, 5.18, 0, .45, ROS2, ENLUCIDO, 't'); [s.caja(M, *sorted((c + sg * (h + .1), c + sg * (h + .32))), 4.5, 5.0, 0, .32, ROS2, ENLUCIDO, 't') for sg in (-1, 1)]; pretil(s, M(c - h - .2, 5.15, .3), M(c + h + .2, 5.15, .3), .72, ROS2, pilar=.24, paso=.26, g=.1, fondo=.2)
        for q in at: hueco(M.mover(w=-.25), q, .25, hojas=max(1, round((q[1][0] - q[0][0]) / 1.1)), trav=())
        s.caja(M, u0, u1, 4.35, 4.6, 0, .14, ROS2, ENLUCIDO, 't'); s.caja(M, u0, u1, -2, .7, 0, .1, '#b7a897', SILLAR, 'ta'); s.caja(M, u0, u1, 9.7, 9.85, 0, .1, ROS2, ENLUCIDO, 't'); corni(s, M, u0, u1, 0, HC, .85, .85, ROS2, atras=-1.2); corni(s, M, u0, u1, -.25, HA, .35, .35, ROS2, atras=-1.4); s.caja(M, u0, u1, HA + .35, HA + 1.15, -.65, -.3, ROS, ENLUCIDO, 'a')
        f, s.fino = s.fino, True
        for x in ([u0, u1 - .9] if almoh else []):
            for k in range(17): y = .75 + k * .56; s.caja(M, x, x + .9, y + .03, y + .53, 0, .07, ROS, ENLUCIDO, 't')
        s.fino = f
    tramo(0, 13.6, 0, [(6.8, 1.5, True)], [(4.6, .75), (6.8, .75), (9, .75)]); tramo(13.6, 20.2, -.9, [(15.3, .62, False), (18.6, .62, False)], [(17, 2.4)], False)
    tramo(20.2, L - 20.2, 0, [(22.4, .62, False), (m, .75, True), (L - 22.4, .62, False)], [(22.4, .6), (m - 1.7, .55), (m, .75), (m + 1.7, .55), (L - 22.4, .6)])
    tramo(L - 20.2, L - 13.6, -.9, [(L - 18.6, .62, False), (L - 15.3, .62, False)], [(L - 17, 2.4)], False); tramo(L - 13.6, L, 0, [(L - 6.8, 1.5, True)], [(L - 9, .75), (L - 6.8, .75), (L - 4.6, .75)])
    for u in (13.6, L - 20.2 + 0, 20.2, L - 13.6): d = u in (13.6, L - 20.2); M = Marco(F(u, 0, 0), -F.ez, F.ey, F.ex) if d else Marco(F(u, 0, -.9), F.ez, F.ey, -F.ex); s.pared(M, rect(0, .9, -2, HA), [], ROS)
    # costados y patio (sin foto: ritmo de huecos estimado), cubiertas de teja
    H = huella(159705) - s.ancla; q = [H[0], H[1], H[2], H[-1]]; por = lambda M, l, n: [rect(l * (k + .5) / n - .55, l * (k + .5) / n + .55, y, y + h) for k in range(n) for y, h in ((1.4, 2.3), (6, 2.6))]
    for a, b, n in ((q[1], q[2], 11), (q[3], q[0], 11)):
        M = fachada(a, b); l = largo(a, b); hs = por(M, l, n); s.pared(M, rect(0, l, -2, HC), hs, ROS); [(s.jambas(M, h, .2, ROS2), s.fondo(M, h, -.18, '#47525b', VIDRIO, luz=s.rnd.choice([0, 0, .5])), s.caja(M, (h[0][0] + h[1][0]) / 2 - .04, (h[0][0] + h[1][0]) / 2 + .04, h[0][1], h[2][1], -.18, -.12, '#eef0ee', LISO, 'tab')) for h in hs]; s.corn([a, b], HC, .6, .7, ROS2); s.caja(M, 0, l, 4.35, 4.55, 0, .1, ROS2, ENLUCIDO, 't')
    P = lambda u, w, y: F(u, y, w)
    for u0, u1 in ((0, 13.4), (L - 13.4, L)): uc = (u0 + u1) / 2; y, yc = HC + .7, HC + 2.9; s.tejado([P(u0, -1, y), P(uc, -8, yc), P(uc, -42, yc), P(u0, -47, y)][::-1], '#b98a68'); s.tejado([P(u1, -1, y), P(uc, -8, yc), P(uc, -42, yc), P(u1, -47, y)], '#b98a68'); s.tejado([P(u0, -47, y), P(uc, -42, yc), P(u1, -47, y)][::-1], '#b98a68')
    for u, d in ((13.4, 1), (L - 13.4, 0)): M = Marco(F(u, 0, -14), -F.ez, F.ey, F.ex) if d else Marco(F(u, 0, -47), F.ez, F.ey, -F.ex); s.pared(M, rect(0, 33, -2, HC + .7), [], ROS)
    s.cara([P(0, -1.2, HA + .2), P(L, -1.2, HA + .2), P(L, -13, HA + .2), P(0, -13, HA + .2)], '#b08a72', PLANA); s.pared(Marco(F(L, 0, -13), -F.ex, F.ey, -F.ez), rect(0, L, -2, HA + 1), [], ROS); [s.pared(M, rect(0, 13, HC, HA + .4), [], ROS) for M in (Marco(F(L, 0, 0), -F.ez, F.ey, F.ex), Marco(F(0, 0, -13), F.ez, F.ey, -F.ex))]
    # mirador ochavado
    R = 2.9; c = F(m, 0, -3.6); o = [c + F.ex * R * math.cos(t) + F.ez * R * math.sin(t) for t in np.arange(8) * math.pi / 4 + math.pi / 8]; o = o[::-1]
    for a, b in zip(o, o[1:] + o[:1]): M = fachada(XZ(a), XZ(b)); l = largo(XZ(a), XZ(b)); M = M if M.ez @ (a - c) > 0 else fachada(XZ(b), XZ(a)); s.pared(M, rect(0, l, HA, 18.4), [], '#e6ddd0'); s.caja(M, .35, l - .35, 15.6, 17.8, 0, .05, '#efe8dd', ENLUCIDO, 'tida'); pretil(s, M(0, 18.75, .1), M(l, 18.75, .1), .85, '#e6ddd0', fin=False, pilar=.3, paso=.3, g=.1)
    pl = [XZ(p) for p in o]; ar = sum(p[0] * q_[1] - q_[0] * p[1] for p, q_ in zip(pl, pl[1:] + pl[:1])); s.corn(pl if ar < 0 else pl[::-1], 18.3, .4, .45, ROS2, cerrado=True); s.cara([np.array([p[0], 18.7, p[2]]) for p in (o if ar < 0 else o[::-1])], ROS2, ENLUCIDO); s.barra(c + (.8, 18.7, 0), c + (.8, 21.2, 0), .05, '#55585a')

CAL, ROJ, HIE, ZNC = '#e9e2d0', '#85503f', '#23262a', '#7f8b92'
@obra('cartagena_hotel', 19)
def gran_hotel(s):
    """Gran Hotel (Víctor Beltrí, 1907-1916): ladrillo rojo y piedra artificial, chaflán en torre y cúpula de zinc."""
    s.extra |= dict(mugre=[.74, .69, .6], foco=1.0); a = s.ancla; J0, J1, S0, S1, T0 = (np.array(p) - a for p in ((-11587.6, 11442.3), (-11560.7, 11436.0), (-11586.6, 11449.9), (-11579.8, 11459.3), (-11558.5, 11449.4))); R = 4.1; d1, d2 = n_(J1 - J0), n_(S1 - S0); n1, n2 = np.array((-d1[1], d1[0])), np.array((d2[1], -d2[0])); K0 = J0 + d1 * np.linalg.solve(np.stack([d1, -d2], 1), S0 - J0)[0]; n1 = n1 if n1 @ (T0 - J0) > 0 else -n1; n2 = n2 if n2 @ (T0 - S0) > 0 else -n2; C = K0 + np.linalg.solve(np.stack([n1, n2]), np.array([R - .45] * 2)); J0, S0 = J0 + d1 * ((C - J0) @ d1), S0 + d2 * ((C - S0) @ d2); HT = 23.6
    N = [(.4, 4.3), (5.7, 8.5), (9.9, 12.3), (13.5, 16.0), (17.0, 19.3), (20.7, 22.6)]   # huecos de cada planta
    s.extra['apoyo'] = [list(map(float, C + (-4, 0)))]
    def voladizo(M, u0, u1, y, w, t=CAL, h=.22): s.caja(M, u0, u1, y - h, y, 0, w, t, ENLUCIDO, 't'); s.caja(M, u0 + .06, u1 - .06, y - h - .16, y - h, 0, w * .75, t, ENLUCIDO, 'tb')
    def mensula(M, u, y, h, w, g=.2, t=CAL): s.caja(M, u - g / 2, u + g / 2, y - h * .45, y, 0, w, t, ENLUCIDO, 'tb'); s.caja(M, u - g / 2, u + g / 2, y - h, y - h * .45, 0, w * .5, t, ENLUCIDO, 't')
    def adorno(M, u, y, r, t=CAL):
        o = M(u, y, .32); q = [M(u + a * r * 2.1, y + b * r, .05) for a, b in ((-1, -.3), (0, -1.1), (1, -.3), (.5, 1), (-.5, 1))]; [s.cara([o, p, z], t, ENLUCIDO) for p, z in zip(q, q[1:] + q[:1])]
    def reja(M, u0, u1, v0, v1, w, vuelta=0, paso=.27):
        """Balcón de hierro ligero: pletinas de dos caras y pasamanos."""
        tr = [(M(u0, 0, w), M(u1, 0, w))] + ([(M(u0, 0, w - vuelta), M(u0, 0, w)), (M(u1, 0, w), M(u1, 0, w - vuelta))] if vuelta else []); y = np.array([0, 1., 0])
        def dos(q): s.cara(q, HIE, LISO); s.cara(q[::-1], HIE, LISO)
        for a, b in tr:
            L = np.linalg.norm(b - a); d = (b - a) / L; s.barra(a + y * v1, b + y * v1, .05, HIE, lados=3); dos([a + y * v0, b + y * v0, b + y * (v0 + .05), a + y * (v0 + .05)]); dos([a + y * (v1 - .22), b + y * (v1 - .22), b + y * (v1 - .18), a + y * (v1 - .18)]); n = max(2, round(L / paso)); f0, s.fino = s.fino, True
            for k in range(n + 1): p = a + (b - a) * k / n; e = d * .016; dos([p - e + y * v0, p + e + y * v0, p + e + y * v1, p - e + y * v1])
            s.fino = f0
    def vano(M, c, h, k):
        v0, v1 = N[k]; q = arco(c - h, c + h, v0, v1, n=6) if k in (0, 5) else arco(c - h, c + h, v0, v1, .28, n=5) if k == 1 else rect(c - h, c + h, v0, v1); s.jambas(M, q, .32, CAL); t = '#f2f1ec' if k else '#3b2f28'; w = -.27; s.fondo(M, q, w - .02, s.rnd.choice(['#2c3338', '#46525a', '#8d9290']), luz=s.rnd.choice([0, .3, .6])); s.barrido(M, q, [(0, w + .03), (-.08, w + .03), (-.08, w - .02)][::-1], t, LISO, cerrado=True); s.caja(M, c - .06, c + .06, v0 + .05, v1 - .05, w - .02, w + .045, t, LISO, 'tab'); k in (1, 3, 4) and s.caja(M, c - h + .05, c + h - .05, v0 + (v1 - v0) * .7, v0 + (v1 - v0) * .7 + .07, w - .02, w + .04, t, LISO, 'tid'); return q
    def pano(M, L, n, torre=False):
        """Fachada de n calles: planta baja almohadillada, balcón corrido de piedra, hierro y ladrillo entre jambas."""
        p = L / n; cs = [p * (i + .5) for i in range(n)]; hs = []; f0 = s.F, len(s.F)
        qs = [[vano(M, c, .52 if k else .72, k) for c in cs] for k in range(6)]; s.pared(M, rect(0, L, -1.5, 5.0), qs[0], CAL); [s.barrido(M, [(0, y), (L, y)], [(0, -.03), (.035, 0), (0, .03)], '#cfc7b4', ENLUCIDO, tapas=False) for y in (1.4, 2.6, 3.8)]
        s.pared(M, rect(0, L, 5.0, 19.9), [q for k in (1, 2, 3, 4) for q in qs[k]], ROJ, LADRILLO); s.pared(M, rect(0, L, 19.9, HT), qs[5], CAL)
        s.caja(M, 0, L, -1.5, .75, 0, .12, '#b98f80', SILLAR, 'ta'); s.caja(M, 0, L, 4.7, 5.05, 0, .22, CAL, ENLUCIDO, 't')
        for c in cs:
            for sg in (-1, 1): a, b = sorted((c + sg * .52, c + sg * .84)); s.caja(M, a, b, 5.05, 19.9, 0, .16, CAL, ENLUCIDO, 'tab')   # jambas blancas de abajo arriba
            for y0, y1 in ((8.5, 9.0), (12.3, 12.8), (16.0, 17.0), (19.3, 19.9)): s.caja(M, c - .53, c + .53, y0, y1, 0, .12, CAL, ENLUCIDO, 'tid')
            adorno(M, c, 16.45, .2); adorno(M, c, 19.75, .34); [mensula(M, c + sg * .68, 9.35, 1.0, .75) for sg in (-1, 1)]; mensula(M, c, 13.05, .7, .7, .3)
            for y, w in ((5.35, .55), (13.25, .75)): voladizo(M, c - .95, c + .95, y, w, h=.16); reja(M, c - .9, c + .9, y + .08, y + .98, w - .06, w - .1)
            reja(M, c - .5, c + .5, 17.05, 17.75, .14); mensula(M, c - .68, 23.4, 1.3, .55); mensula(M, c + .68, 23.4, 1.3, .55); s.torno(M(c - p / 2, HT + .5, -.1), [(.3, 0), (.34, .6), (0, 1.25)], CAL, ENLUCIDO, 5)
        voladizo(M, 0, L, 9.6, .95, h=.28); s.caja(M, 0, L, 9.6, 10.55, .8, .95, CAL, ENLUCIDO, ''); f, s.fino = s.fino, True; [s.caja(M, x - .48, x + .48, 9.85, 10.3, .95, 1.0, '#d3cab5', ENLUCIDO, 't') for x in np.arange(.7, L - .3, 1.25)]; s.fino = f
        s.corn([XZ(M(0, 0)), XZ(M(L, 0))], 19.95, .55, .5, CAL); s.corn([XZ(M(0, 0)), XZ(M(L, 0))], HT - .15, .8, .65, CAL); s.caja(M, 0, L, HT + .5, HT + 1.1, -.35, -.05, CAL, ENLUCIDO, 'a')
    MJ = fachada(J1, J0); MS = fachada(S0, S1); pano(MJ, largo(J1, J0), 10); pano(MS, largo(S0, S1), 5)
    # medianera y callejón (sin foto): paño liso con ventanas
    M = fachada(S1, T0); L = largo(S1, T0); hs = [rect(L * (i + .5) / 5 - .5, L * (i + .5) / 5 + .5, y, y + 1.8) for i in range(5) for y in (6, 13.8)]; s.pared(M, rect(0, L, -1.5, HT), hs, '#ddd0ba'); [(s.jambas(M, q, .2, '#ddd0ba'), s.fondo(M, q, -.18, '#39434a', VIDRIO, luz=s.rnd.choice([0, .4]))) for q in hs]; M = fachada(T0, J1); s.pared(M, rect(0, largo(T0, J1), -1.5, HT), [], '#ddd0ba')
    p3 = lambda p, y: np.array([p[0], y, p[1]]); s.cara([p3(p, HT + .3) for p in (J0, S0, S1, T0, J1)], '#8a6a62', PLANA); s.caja(Marco(p3((J1 + S1) / 2, HT), MJ.ex, (0, 1, 0), MJ.ez), -5, 5, 0, 2.6, -2.5, 2.5, CAL, ENLUCIDO, 'a')
    # torre del chaflán
    am = math.atan2(*( -MJ.ez - MS.ez)[[2, 0]]) + math.pi; pol = lambda t, r: C + r * np.array([math.cos(t), math.sin(t)]); ctr = p3(C, 0); paso = math.radians(38)
    for k in range(-2, 3):
        M = fachada(pol(am + paso * (k + .5), R), pol(am + paso * (k - .5), R)); l = 2 * R * math.sin(paso / 2); qs = [vano(M, l / 2, .66 if j not in (0,) else .8, j) for j in range(6)]; s.pared(M, rect(0, l, -1.5, HT), qs, CAL)
        for x in (0, l): s.caja(M, x - .2, x + .2, .75, 8.9, 0, .22, CAL, ENLUCIDO, 'ta'); s.caja(M, x - .16, x + .16, 10.6, 19.8, 0, .18, CAL, ENLUCIDO, 'ta')
        for y in (16.45, 19.7): adorno(M, l / 2, y, .3)
        for y, w in ((5.45, .22), (17.05, .2)): reja(M, l / 2 - .7, l / 2 + .7, y + .05, y + .95, w)
        [mensula(M, l / 2 + x, 9.35, 1.0, 1.0, .24) for x in (-.8, .8)]; [mensula(M, l / 2 + x, 13.05, .8, .9, .22) for x in (-.8, .8)]; mensula(M, 0, HT, 1.4, .5, .3); mensula(M, l, HT, 1.4, .5, .3)
    def aro(pf, t=CAL, n=26, capa=ENLUCIDO, a0=0, a1=2 * math.pi): s.torno(ctr, pf, t, capa, n, a0, a1)
    b0, b1 = -am - 1.75, -am + 1.75; aro([(R, 4.6), (R + .3, 4.75), (R + .3, 5.0), (R, 5.1)], a0=b0, a1=b1); aro([(R - .1, 9.1), (R + 1.0, 9.3), (R + 1.25, 9.4), (R + 1.25, 10.5), (R + 1.32, 10.52), (R + 1.32, 10.65), (R + 1.08, 10.65), (R + 1.08, 9.6), (R - .1, 9.6)], a0=b0, a1=b1); aro([(R - .1, 12.85), (R + .95, 13.0), (R + 1.05, 13.2), (R + 1.05, 13.32), (R - .1, 13.34)], a0=b0, a1=b1)
    f, s.fino = s.fino, True; G = [am - 1.75 + 3.5 * i / 34 for i in range(35)]
    for i, t in enumerate(G): s.barra(p3(pol(t, R + .95), 13.36), p3(pol(t, R + .95), 14.3), .026, HIE, lados=3)
    s.fino = f; [s.barra(p3(pol(t, R + .95), y), p3(pol(u, R + .95), y), g, HIE, lados=3) for t, u in zip(G[::2], G[2::2]) for y, g in ((14.3, .05), (14.05, .03), (13.42, .035))]
    f, s.fino = s.fino, True; [s.torno(p3(pol(t, R + 1.27), 9.75), [(.05, 0), (.2, .2), (.05, .45)], '#d3cab5', ENLUCIDO, 5) for t in np.linspace(am - 1.6, am + 1.6, 17)]; s.fino = f
    aro([(R, 19.85), (R + .35, 20.0), (R + .45, 20.25), (R, 20.4)], a0=b0, a1=b1); aro([(R - .1, HT - .3), (R + .3, HT - .1), (R + .5, HT + .15), (R + .5, HT + .4), (R - .1, HT + .5)])
    # galería alta, faja del rótulo, corona de zinc y cúpula de escamas
    y = HT + .5; aro([(R - .75, y), (R - .75, y + 1.9)], '#4a545a', 26, VIDRIO)
    for k in range(16): t = am + (k + .5) * math.pi / 8; s.torno(p3(pol(t, R - .35), y), [(.2, 0), (.16, .1), (.15, 1.6), (.22, 1.9)], CAL, ENLUCIDO, 5)
    y += 1.9; aro([(R - .8, y), (R + .05, y), (R + .1, y + .25), (R, y + .35), (R, y + 1.7), (R + .2, y + 1.85)]); n = 10
    for i, c in enumerate('GRAN HOTEL'):
        t = am - (i - 4.5) * .155
        if c != ' ': e = np.array([math.sin(t), 0, -math.cos(t)]); s.texto(lambda u, v: p3(pol(t, R + .025), y + .62 + v) + e * u, c, .78, '#4a4f52')
    y += 1.7; aro([(R, y), (R + .15, y + .25), (R + .22, y + .7), (R + .34, y + 1.0), (R + .34, y + 1.15), (R + .15, y + 1.2), (R - .1, y + 1.35), (R - .4, y + 1.4)], ZNC, 28, LISO)
    for k in range(12): t = am + k * math.pi / 6; s.barra(p3(pol(t, R + .15), y + .2), p3(pol(t, R + .32), y + 1.1), .26, '#8d989e', LISO, 5); s.torno(p3(pol(t, R + .15), y + 1.15), [(.18, 0), (.22, .15), (0, .5)], '#8d989e', LISO, 6)
    y += 1.35; pf = [(R - .4, y), (R - .35, y + 1.3), (R - .6, y + 2.5), (R - 1.15, y + 3.6), (R - 2.1, y + 4.5)]; aro(pf, ZNC, 24, ESCAMA)
    for k in range(6):   # ojos de buey
        t = am + (k + .5) * math.pi / 3; o = p3(pol(t, R - .42), y + 2.0); d = p3(np.array([math.cos(t), math.sin(t)]), .35); d = n_(d); ex = n_(np.cross((0, 1, 0), d)); M = Marco(o, ex, np.cross(d, ex), d); s.barrido(M, ovalo(0, 0, .36, .36, 12), [(.17, -.3), (.17, .18), (0, .24), (0, -.3)], '#8d989e', LISO, True); s.fondo(M, ovalo(0, 0, .36, .36, 12), .05, '#20262a', VIDRIO, luz=.4)
    y += 4.5; aro([(R - 2.1, y), (R - 1.85, y + .15), (R - 1.85, y + .4), (R - 2.35, y + .6), (1.0, y + 1.5), (1.15, y + 1.7), (1.1, y + 1.9), (.7, y + 2.1), (.62, y + 2.6), (.75, y + 2.75), (.5, y + 3.0), (.32, y + 3.7), (.36, y + 3.85), (.14, y + 4.1), (.07, y + 4.9), (.12, y + 5.0), (.04, y + 5.15), (.02, y + 7.2)], ZNC, 14, LISO)
    for k in range(6): t = am + k * math.pi / 3; s.barra(p3(pol(t, 1.75), y + .3), p3(pol(t, .95), y + 1.5), .2, '#8d989e', LISO, 5)
    s.barra(ctr + (-.35, y + 6, 0), ctr + (.35, y + 6, 0), .04, HIE)
    # marquesina de hierro de la puerta
    s.torno(ctr, [(R + .1, 4.55), (R + 1.5, 4.2), (R + 1.5, 4.32), (R + .1, 4.68)], '#3a4146', LISO, 10, -am - .5, -am + .5)

# ---------------------------------------------------------------- plaza de los Héroes de Cavite: Autoridad Portuaria y Aduana
def balus(s, a, b, h, t, paso=.33, g=.1, fondo=.26, capa=ENLUCIDO, lejos=False):
    """Balaustrada muy ligera entre dos puntos a la misma altura: zócalo, pasamanos y balaustres de cuatro caras."""
    a, b = np.asarray(a, float), np.asarray(b, float); L = np.linalg.norm(b - a); ex = (b - a) / L; M = Marco(a, ex, (0, 1, 0), np.cross(ex, (0, 1, 0))); f2 = fondo / 2
    s.caja(M, 0, L, 0, h * .16, -f2, f2, t, capa, 'aid'); s.caja(M, 0, L, h * .84, h, -f2 * 1.2, f2 * 1.2, t, capa, 'id'); n = max(1, round(L / paso)); f, s.fino = s.fino, True
    for i in range(n): s.torno(M((i + .5) * L / n, h * .16), [(g * 1.05, 0), (g * .55, h * .68)] if lejos else [(g * .5, 0), (g, h * .24), (g * .45, h * .68)], t, capa, 4, math.pi / 4, math.pi / 4 + 2 * math.pi)
    s.fino = f

def fronton(s, M, c, y, r, h, t, curvo=False, vuelo=.34, capa=ENLUCIDO):
    """Guardapolvo de ventana: cornisa recta y frontón triangular o curvo de medio ancho r."""
    s.caja(M, c - r, c + r, y, y + .13, 0, vuelo, t, capa, 't'); cam = [(c + r, y + .13), (c, y + h), (c - r, y + .13)] if not curvo else [(c + r * math.sin(k), y + .13 + (h - .13) * (math.cos(k) - math.cos(1.15)) / (1 - math.cos(1.15))) for k in np.linspace(1.15, -1.15, 8)]
    if curvo: cam = [(c + (u - c) / math.sin(1.15), v) for u, v in cam]
    s.fondo(M, cam, vuelo * .5, t, capa); s.barrido(M, cam, [(.14, 0), (.14, vuelo), (-.01, vuelo), (-.05, vuelo * .8), (-.05, vuelo * .5)], t, capa)

def rejon(s, M, q, w, t='#3f474b', n=7, roleos=True):
    """Reja de forja de un hueco en arco: barrotes, fajas y roleos del medio punto."""
    u0, u1, v0, v1 = q[0][0], q[1][0], q[0][1], max(p[1] for p in q); r = (u1 - u0) / 2; c = (u0 + u1) / 2; imp = v1 - r; f, s.fino = s.fino, True
    for k in range(1, n):
        u = u0 + (u1 - u0) * k / n; s.cara([M(u - .017, v0 + .05, w), M(u + .017, v0 + .05, w), M(u + .017, imp, w), M(u - .017, imp, w)], t, LISO)
    for v in (v0 + .06, v0 + .55, v0 + (imp - v0) * .55, imp - .28, imp): s.cara([M(u0, v - .024, w), M(u1, v - .024, w), M(u1, v + .024, w), M(u0, v + .024, w)], t, LISO)
    for cu, cv, rr in () if not roleos else ((c - r * .42, imp + r * .36, r * .34), (c + r * .42, imp + r * .36, r * .34)):
        p = ovalo(cu, cv, rr, rr, 7); d = ovalo(cu, cv, rr - .05, rr - .05, 7); [s.cara([M(*p[i], w), M(*p[(i + 1) % 7], w), M(*d[(i + 1) % 7], w), M(*d[i], w)], t, LISO) for i in range(7)]
    s.fino = f

def vidriera(s, M, q, w, carp, vidrio, luz=0.0, trav=(.5,), g=.06):
    """Ventana barata: cristal, montante central, travesaños y cerco, sin gruesos."""
    u0, u1, v0, v1 = q[0][0], q[1][0], q[0][1], max(p[1] for p in q); s.fondo(M, q, -w, vidrio, luz=luz); z = -w + .03; t = lambda a, b, c, d: s.cara([M(a, c, z), M(b, c, z), M(b, d, z), M(a, d, z)], carp, LISO); m = (u0 + u1) / 2
    top = v1 if len(q) == 4 else v1 - (u1 - u0) * .03; t(m - g * .6, m + g * .6, v0, top); [t(u0, u1, v0 + (v1 - v0) * k - g / 2, v0 + (v1 - v0) * k + g / 2) for k in trav]
    top = v1 if len(q) == 4 else q[2][1]; t(u0, u0 + g, v0, top); t(u1 - g, u1, v0, top); t(u0, u1, v0, v0 + g * 1.3)
    if len(q) == 4: t(u0, u1, v1 - g, v1)

def postigos(s, M, c, h, y0, y1, prof, t):
    """Contraventanas plegadas contra las jambas, entornadas."""
    for sg in (-1, 1):
        a = s.rnd.choice([.5, .7, .95]); P = lambda d, y: M(c + sg * (h - d * math.sin(a) * .72 * h / .8), y, -prof + .03 + d * math.cos(a) * .28); q = [P(0, y0), P(.95, y0), P(.95, y1), P(0, y1)]; s.cara(q, t, TABLA)

def cornisa_mod(s, M, u0, u1, w, y, e, h, t, paso=.78, capa=ENLUCIDO, v0=0, v1=0):
    """Cornisa con canecillos: faja, modillones y corona."""
    s.corn([XZ(M(u0, 0, w)), XZ(M(u1, 0, w))], y, e * .42, h * .34, t, capa, False, [(0, 0), (.5, .3), (1, .7), (1, 1)]); n = max(1, round((u1 - u0) / paso)); f, s.fino = s.fino, True
    for i in range(n): u = u0 + (i + .5) * (u1 - u0) / n; s.caja(M, u - .15, u + .15, y + h * .36, y + h * .62, w, w + e * .78, t, capa, 'tb')
    s.fino = f; s.corn([XZ(M(u0 - v0, 0, w)), XZ(M(u1 + v1, 0, w))], y + h * .62, e, h * .38, t, capa, False, [(.0, 0), (.84, 0), (.86, .45), (1, .8), (1, 1), (0, 1)])

def remate(s, c, h, t, r=.36, capa=ENLUCIDO):
    """Pináculo de esquina: dado, cuerpo tronco-piramidal, anillos y bola."""
    s.torno(c, [(r * 1.5, 0), (r * 1.5, h * .36), (r * 1.15, h * .4), (r * 1.2, h * .52), (r * .8, h * .56), (r * .6, h * .76), (r * .75, h * .8), (r * .3, h * .84), (r * .5, h * .93), (0, h)], t, capa, 8, math.pi / 8, math.pi / 8 + 2 * math.pi)

BP, PP, GP, PV = '#f1f0ec', '#d2c0a7', '#a7a9a6', '#decdb3'
@obra('cartagena_puerto', 8)
def puerto(s):
    """Sede de la Autoridad Portuaria (F. de P. Oliver, 1908; V. Maese, 1923-26). Huecos y alturas, de los alzados del estudio MCEA."""
    s.extra |= dict(mugre=[.9, .87, .8], foco=1.5); H = huella(8) - s.ancla; NO, SO, SE, NE = H[0], H[1], H[2], H[3]; YS, YC, YB = 5.3, 11.45, 12.3
    s.extra['apoyo'] = [list(map(float, p)) for p in (NO, SO, SE, NE)]
    def piso(M, u0, u1, cs, curvos, w=0, anchos=None, fino=True):
        """Dos plantas de los frentes ricos: arcos de piedra abajo; balcones con frontón arriba."""
        A = [arco(c - (anchos or {}).get(c, .99), c + (anchos or {}).get(c, .99), .95, 4.5, n=8) for c in cs]; V = [rect(c - .8, c + .8, 6.2, 9.6) for c in cs]; N_ = M.mover(w=w)
        s.pared(N_, rect(u0, u1, .88, YS), A, PP, SILLAR); s.pared(N_, rect(u0, u1, YS, YB), V, BP); s.caja(N_, u0, u1, -1.2, .88, 0, .1, GP, MARMOL, 'tida')
        s.corn([XZ(N_(u0, 0, 0)), XZ(N_(u1, 0, 0))], YS + .35, .2, .6, BP, perfil=[(0, 0), (.3, .1), (.35, .5), (1, .7), (1, 1), (0, 1)]); s.caja(N_, u0, u1, YS, YS + .14, 0, .07, PP, SILLAR, 'tid'); s.caja(N_, u0, u1, 10.72, 10.84, 0, .08, BP, ENLUCIDO, 'tid')
        for q, v, c in zip(A, V, cs):
            s.jambas(N_, q, .59, PV, SILLAR, .17); s.barrido(N_, list(q[1:]) + [q[0]], [(.28, 0), (.28, .17), (0, .17)], PV, SILLAR, tapas=False); vidriera(s, N_, q, .36, '#e9eae8', s.rnd.choice(['#39444b', '#48545b', '#59656c']), s.rnd.choice([0, 0, .8]), (.34, .67), .085); rejon(s, N_, q, -.1, roleos=fino)
            s.caja(N_, c - .19, c + .19, 4.42, 5.08, 0, .32, PV, SILLAR, 't')
            s.jambas(N_, v, .4, BP); vidriera(s, N_, v, .36, '#f0f0ee', s.rnd.choice(['#3c4c5a', '#4d6070', '#333f49']), s.rnd.choice([0, 0, .9]), (.5, .76)); postigos(s, N_, c, .8, 6.3, 9.5, .36, '#e0d6c4')
            for sg in (-1, 1): s.caja(N_, *sorted((c + sg * .82, c + sg * 1.06)), 6.2, 9.72, 0, .12, BP, ENLUCIDO, 'ta')
            s.caja(N_, c - 1.06, c + 1.06, 9.72, 10.15, 0, .15, BP, ENLUCIDO, 't'); s.caja(N_, c - .45, c + .45, 9.8, 10.05, .15, .2, '#dddbd4', ENLUCIDO, 'tab'); fronton(s, N_, c, 10.15, 1.38, .85, BP, c in curvos, .36)
            if w == 0:   # balcón suelto
                s.caja(N_, c - 1.42, c + 1.42, 5.95, 6.25, 0, .82, BP, ENLUCIDO, 't')
                for sg in (-1, 1): s.caja(N_, *sorted((c + sg * .78, c + sg * 1.08)), 5.45, 5.95, 0, .5, PP, SILLAR, 't'); s.caja(N_, *sorted((c + sg * 1.14, c + sg * 1.42)), 6.25, 7.2, .54, .82, BP, ENLUCIDO, 'a'); balus(s, N_(c + sg * 1.28, 6.25, .02), N_(c + sg * 1.28, 6.25, .54), .92, BP, lejos=True)
                balus(s, N_(c - 1.14, 6.25, .69), N_(c + 1.14, 6.25, .69), .92, BP, .5, .135, lejos=True)
    def pilastra(M, u, d, w=0): s.caja(M, *sorted((u, u + d)), 6.2, 10.75, w, w + .1, BP, ENLUCIDO, 'ta'); s.caja(M, *sorted((u - np.sign(d) * .05, u + d * 1.06)), 10.75, 11.25, w, w + .2, BP, ENLUCIDO, 't'); s.caja(M, *sorted((u, u + d)), .88, YS, w, w + .07, PP, SILLAR, 'ta')
    def corona(M, u0, u1, n, w=0, ciega=False, v0=.85, v1=.85):
        cornisa_mod(s, M, u0, u1, w, YC, .85, .85, BP, 1.05, v0=v0, v1=v1); K = M.mover(w=w - .12); d = (u1 - u0) / n
        if ciega: s.caja(K, u0, u1, YB, YB + 1.05, -.13, .13, BP, ENLUCIDO, 'aid')
        else: [balus(s, K(u0 + d * i, YB, 0), K(u0 + d * (i + 1), YB, 0), 1.05, BP, .86, .165, .24, lejos=True) for i in range(n)]
        for i in range(n + 1): u = min(max(u0 + d * i, u0 + .25), u1 - .25); s.caja(K, u - .25, u + .25, YB, YB + 1.12, -.17, .17, BP, ENLUCIDO, 'a')
    # frente este, a la plaza (de sur a norte)
    F = fachada(SE, NE); L = largo(SE, NE); k = L / 54.72; C1 = [x * k for x in (2.9, 6.93, 10.46, 14.0, 18.02)]; C2 = [x * k for x in (36.7, 40.7, 44.2, 47.7, 51.8)]; c0, c1 = 21.0 * k, 33.75 * k; m = 27.3 * k; W = .95
    piso(F, 0, c0, C1, (C1[2],), anchos={C1[2]: 1.08}); piso(F, c1, L, C2, (C2[2],), anchos={C2[2]: 1.08}); pilastra(F, .02, .95); pilastra(F, L - .02, -.95); corona(F, 0, c0, 6, v1=0); corona(F, c1, L, 6, v0=0)
    # cuerpo central, con puerta, almohadillado, balcón corrido, rótulo y peineta con escudo
    G = F.mover(w=W); cs = (24.1 * k, m, 30.5 * k); pu = arco(m - 1.02, m + 1.02, .1, 4.35, n=10); A = [arco(c - .93, c + .93, .95, 4.45, n=8) for c in (cs[0], cs[2])]; V = [rect(c - .8, c + .8, 6.3, 9.6) for c in cs]
    s.pared(G, rect(c0, c1, -.02, YS), [pu] + A, PP, SILLAR); s.pared(G, rect(c0, c1, YS, YB), V, BP)
    for a, b in ((c0, pu[0][0] - .25), (pu[1][0] + .25, c1)): s.caja(G, a, b, -1.2, .88, 0, .1, GP, MARMOL, 'ta')
    for u, M in ((c0, Marco(G(c0, 0, -W), F.ez, F.ey, -F.ex)), (c1, Marco(G(c1, 0, 0), -F.ez, F.ey, F.ex))):
        s.caja(M, 0, W, -1.2, .88, 0, .1, GP, MARMOL, 'ta'); s.pared(M, rect(0, W, .88, YS), [], PP, SILLAR); s.pared(M, rect(0, W, YS, YB), [], BP); cornisa_mod(s, M, .1, W, 0, YC, .85, .85, BP)
    f = s.fino; s.fino = True   # hiladas resaltadas del almohadillado
    for j in range(8):
        y = .95 + j * .54
        for a, b in ((c0, c0 + .95), (c1 - .95, c1)): s.caja(G, a, b, y, y + .46, 0, .1, PP, SILLAR, 't')
        for a, b in ((c0 + 1.05, cs[0] - 1.05), (cs[0] + 1.05, m - 1.5), (m + 1.5, cs[2] - 1.05), (cs[2] + 1.05, c1 - 1.05)):
            if j < 6: s.caja(G, a, b, y + .03, y + .49, 0, .05, PP, SILLAR, 'tid')
    s.fino = f
    for q, c in zip(A, (cs[0], cs[2])): s.jambas(G, q, .42, PP, SILLAR); vidriera(s, G, q, .36, '#e9eae8', '#262e33', 0, (.34, .67)); rejon(s, G, q, -.1); s.caja(G, c - .24, c + .24, 4.35, 5.15, 0, .26, '#dcc8ab', SILLAR, 't'); s.marco(G, q, .2, .06, PP, SILLAR, abierto=True)
    s.jambas(G, pu, .5, PP, SILLAR, suelo=False); s.marco(G, pu, .36, .12, PP, SILLAR, abierto=True); s.caja(G, m - .32, m + .32, 4.3, 5.3, 0, .34, '#dcc8ab', SILLAR, 't'); MA = '#8a4522'; s.fondo(G, pu, -.48, MA, TABLA)
    for sg in (-1, 1):
        x0, x1 = sorted((m + sg * .1, m + sg * .9)); s.fondo(G, rect(x0, x1, 1.35, 3.05), -.45, '#1e2224', VIDRIO, .5); s.marco(G.mover(w=-.47), rect(x0, x1, 1.35, 3.05), .07, .05, '#9c5430', TABLA); s.marco(G.mover(w=-.47), rect(x0 + .05, x1 - .05, .4, 1.15), .06, .05, '#9c5430', TABLA)
        s.fino = True; [s.cara([G(x - .012, 1.35, -.43), G(x + .012, 1.35, -.43), G(x + .012, 3.05, -.43), G(x - .012, 3.05, -.43)], '#2a2d2e', LISO) for x in np.linspace(x0, x1, 6)[1:-1]]; s.fino = False
    s.caja(G, m - 1.02, m + 1.02, 3.28, 3.42, -.48, -.36, '#9c5430', TABLA, 't'); s.fondo(G, [(m + .85 * math.cos(t), 3.45 + .78 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], -.45, '#23282a', VIDRIO, .6); [s.barra(G(m, 3.45, -.43), G(m + .84 * math.cos(t), 3.45 + .77 * math.sin(t), -.43), .035, '#9c5430', LISO, 3) for t in np.linspace(.45, math.pi - .45, 5)]
    for j in range(2): s.caja(G, m - 1.75 + j * .2, m + 1.75 - j * .2, -.9, -.05 + j * .15, 0, .95 - j * .3, '#cfc6b6', MARMOL, 'ta')
    for v, c in zip(V, cs):
        s.jambas(G, v, .4, BP); vidriera(s, G, v, .36, '#f0f0ee', '#33414c', .5, (.5, .76)); postigos(s, G, c, .8, 6.3, 9.5, .36, '#e0d6c4'); [s.caja(G, *sorted((c + sg * .82, c + sg * 1.06)), 6.3, 9.72, 0, .12, BP, ENLUCIDO, 'ta') for sg in (-1, 1)]; s.caja(G, c - 1.06, c + 1.06, 9.72, 10.15, 0, .15, BP, ENLUCIDO, 't'); fronton(s, G, c, 10.15, 1.38, .85, BP, c != m, .36)
    s.corn([XZ(G(c0, 0, 0)), XZ(G(c1, 0, 0))], YS + .35, .2, .6, BP, perfil=[(0, 0), (.3, .1), (.35, .5), (1, .7), (1, 1), (0, 1)]); b0, b1 = cs[0] - 1.6, cs[2] + 1.6; s.caja(G, b0, b1, 5.95, 6.25, 0, 1.0, BP, ENLUCIDO, 't')
    for u in (b0 + .35, (cs[0] + m) / 2, (cs[2] + m) / 2, b1 - .35): s.caja(G, u - .2, u + .2, 5.1, 5.95, 0, .45, PP, SILLAR, 't'); s.caja(G, u - .2, u + .2, 5.45, 5.95, .45, .75, PP, SILLAR, 't')
    us = [b0 + .14] + [(cs[0] + m) / 2, (cs[2] + m) / 2, b1 - .14]; [s.caja(G, u - .14, u + .14, 6.25, 7.2, .72, 1.0, BP, ENLUCIDO, 'a') for u in us]; [balus(s, G(a + .14, 6.25, .86), G(b - .14, 6.25, .86), .92, BP) for a, b in zip(us, us[1:])]; [balus(s, G(u, 6.25, .02), G(u, 6.25, .72), .92, BP) for u in (us[0], us[-1])]
    for u in (c0 + .05, c1 - .05): pilastra(G, u, .95 if u < m else -.95)
    s.texto(lambda x, y: G(m + x, 10.98 + y * .9 + .0, .03), 'OBRAS DEL PUERTO AÑO 1926', .34, '#33353a', sep=1.12); cornisa_mod(s, G, c0, c1, 0, YC, .85, .85, BP, v0=.85, v1=.85); s.cara([F(c0, YB, W), F(c1, YB, W), F(c1, YB, -1), F(c0, YB, -1)], BP, ENLUCIDO)
    P = G.mover(w=-.1)
    for u in (c0 + .45, c1 - .45): s.caja(P, u - .42, u + .42, YB, 14.2, -.42, .42, BP, ENLUCIDO, 'a'); s.caja(P, u - .5, u + .5, 14.2, 14.32, -.5, .5, BP, ENLUCIDO, ''); s.torno(P(u, 14.32, 0), [(.3, 0), (.26, .25), (.4, .45), (.36, .7), (.16, .85), (.24, 1.05), (.12, 1.2), (0, 1.25)], BP, ENLUCIDO, 9)
    pe = [(c1 - .9, YB), (c1 - .9, 13.55)] + [(c1 - 1.05 - .55 + .55 * math.cos(t), 13.35 + .55 * math.sin(t)) for t in np.linspace(.3, math.pi / 2, 4)] + [(m + 1.9, 13.95), (m + 1.9, 14.25)] + [(m + 1.9 * math.sin(t) / math.sin(.95), 14.25 + .75 * (math.cos(t) - math.cos(.95)) / (1 - math.cos(.95))) for t in np.linspace(.8, 0, 4)]; pe = pe + [(2 * m - u, v) for u, v in pe[::-1][1:]]
    s.pared(P, pe, [], BP); s.pared(Marco(P(c0 + c1, 0, -.3), -P.ex, P.ey, -P.ez), [(c0 + c1 - u, v) for u, v in pe[::-1]], [], BP); s.barrido(P, pe[1:-1], [(0, -.3), (0, .08), (.07, .1), (.1, .1), (.1, -.38), (0, -.38)], BP, ENLUCIDO)
    for sg in (-1, 1): u = m + sg * 1.9; s.caja(P, u - .24, u + .24, YB, 14.65, -.34, .22, BP, ENLUCIDO, 'a'); s.caja(P, u - .3, u + .3, 14.65, 14.75, -.4, .28, BP, ENLUCIDO, 'a'); s.torno(P(u, 14.75, -.05), [(.12, 0), (.24, .2), (.2, .36), (0, .46)], BP, ENLUCIDO, 8); s.barrido(P, ovalo(m + sg * 5.0, 13.3, .42, .42, 14), [(0, 0), (-.04, .14), (-.14, .1), (-.18, 0)], BP, ENLUCIDO, True)
    E = P.mover(m, 14.0, .02); es = [(0, -.95), (.42, -.75), (.66, -.25), (.62, .35), (.85, .75), (.45, .8), (0, .95), (-.45, .8), (-.85, .75), (-.62, .35), (-.66, -.25), (-.42, -.75)]; s.barrido(E, es, [(.05, 0), (.02, .18), (-.1, .24), (-.16, .14)], BP, ENLUCIDO, True); s.fondo(E, es, .15, '#e6e4de', ENLUCIDO); s.barrido(E, ovalo(0, -.02, .27, .38, 12), [(0, .14), (-.02, .26), (-.1, .28)], BP, ENLUCIDO, True); s.torno(E(0, .88, .1), [(.34, 0), (.4, .12), (.3, .18), (.42, .45), (.2, .36), (0, .5)], BP, ENLUCIDO, 9)
    for sg in (-1, 1): [s.torno(E(sg * (.35 + .28 * j), -.95 - .17 * j * (2.2 - j), .1), [(0, 0), (.13, .08), (.15, .2), (0, .3)], BP, ENLUCIDO, 5) for j in range(4)]
    s.barra(G(m + .0, 6.4, .95), G(m + .9, 9.9, 2.6), .07, '#6b4a33', LISO, 6)   # asta del balcón
    for u in ((cs[0] - 1.45), (cs[0] + 1.45), (cs[2] - 1.45), (cs[2] + 1.45)):   # faroles de pared
        s.barra(G(u, 2.75, .05), G(u, 2.62, .5), .03, '#1d2022', LISO, 4); s.barra(G(u, 2.62, .5), G(u, 2.78, .55), .03, '#1d2022', LISO, 4); s.torno(G(u, 2.78, .55), [(.07, 0), (.14, .34), (.16, .36)], '#f2eddc', LISO, 6); s.torno(G(u, 3.14, .55), [(.17, 0), (.05, .14), (0, .22)], '#1d2022', LISO, 6)
    # costados norte y sur: seis huecos cada uno
    for a, b in ((SO, SE), (NE, NO)):
        M = fachada(a, b); l = largo(a, b); e = l / 27.8; cc = [x * e for x in (3.25, 7.5, 11.75, 16.0, 20.25, 24.5)]; piso(M, 0, l, cc, (cc[1], cc[4]), fino=False); pilastra(M, .02, .95); pilastra(M, l - .02, -.95); corona(M, 0, l, 7)
    # trasera, a la calle por la que pasa la ronda: lisa, blanca hasta el zócalo, trece ventanas
    T = fachada(NO, SO); l = largo(NO, SO); e = l / 54.72; cc = [x * e for x in (3.15, 7.9, 11.8, 15.65, 19.6, 23.5, 27.35, 31.3, 35.1, 39.0, 42.9, 46.75, 51.5)]; A = [arco(c - .92, c + .92, .95, 4.5, n=8) for j, c in enumerate(cc) if not 5 <= j <= 7]; D_ = [rect(cc[5] - 1.25, cc[5] + 1.25, .02, 2.7), arco(cc[6] - 1.0, cc[6] + 1.0, .02, 4.0, n=8), rect(cc[7] - 1.2, cc[7] + 1.2, .02, 2.7)]; U = [arco(cc[j] - .9, cc[j] + .9, 3.1, 4.2, n=8) for j in (5, 7)]; V = [rect(c - .75, c + .75, 7.2, 9.65) for c in cc]
    s.pared(T, rect(0, l, -.02, YS), A + D_ + U, BP); s.pared(T, rect(0, l, YS, YB), V, BP); s.corn([XZ(T(0, 0, 0)), XZ(T(l, 0, 0))], YS + .2, .2, .75, BP, perfil=[(0, 0), (.3, .1), (.35, .5), (1, .7), (1, 1), (0, 1)]); s.caja(T, 0, l, 10.72, 10.84, 0, .08, BP, ENLUCIDO, 'tid')
    for a, b in ((0, cc[5] - 1.3), (cc[5] + 1.3, cc[6] - 1.05), (cc[6] + 1.05, cc[7] - 1.25), (cc[7] + 1.25, l)): s.caja(T, a, b, -1.2, .88, 0, .09, '#b9ab98', SILLAR, 'ta')
    for u0, u1 in ((0, .5), (l - .5, l)): s.caja(T, u0, u1, .88, YS, 0, .02, PP, SILLAR, 't')
    for q in A: c = (q[0][0] + q[1][0]) / 2; s.jambas(T, q, .4, BP); vidriera(s, T, q, .34, '#d9dbd9', '#22292d', 0, (.34, .67)); rejon(s, T, q, -.12, roleos=False)
    for c in [c for j, c in enumerate(cc) if not 5 <= j <= 7]:
        s.barrido(T, [(c + 1.28 * math.cos(t), 3.58 + 1.28 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], [(.02, 0), (.02, .07), (-.28, .05), (-.28, 0)], BP, ENLUCIDO); f, s.fino = s.fino, True; [s.caja(T, *sorted((c + sg * .95, c + sg * 1.38)), 3.38 + .07 * j, 3.43 + .07 * j, 0, .09, BP, ENLUCIDO, 't') for sg in (-1, 1) for j in range(3)]; s.fino = f
    for q in D_: s.jambas(T, q, .4, BP); vidriera(s, T, q, .36, '#3d4347', '#1d2326', 0, (.6,)) if len(q) == 4 else vidriera(s, T, q, .36, '#6d4a33', '#2a2420', 0, (.25, .5, .75))
    for q in U: s.jambas(T, q, .3, BP); s.fondo(T, q, -.28, '#22292d')
    for q in V: s.jambas(T, q, .28, BP); vidriera(s, T, q, .25, '#eef0ef', s.rnd.choice(['#3b474e', '#4c5a62', '#2b3338']), s.rnd.choice([0, 0, .5]), (.5,))
    corona(T, 0, l, 14, ciega=True)
    # pináculos de las esquinas, cubierta, patio y casetón gris
    ce = (NO + SO + SE + NE) / 4; up3 = lambda p, y: np.array([p[0], y, p[1]])
    for p in (NO, SO, SE, NE): remate(s, up3(p + n_(ce - p) * .55, YB), 2.5, BP)
    R = lambda u, w, y: F(u, y, w); D = largo(NE, NO); pa = (12.5 * k, 42 * k, -18.5, -10.5); YR = YB + .02
    for u0, u1, w0, w1 in ((0, L, pa[3], 0), (0, L, -D, pa[2]), (0, pa[0], pa[2], pa[3]), (pa[1], L, pa[2], pa[3])): s.cara([R(u0, w1, YR), R(u1, w1, YR), R(u1, w0, YR), R(u0, w0, YR)], '#b9b2a8', PLANA)
    s.caja(F, pa[0], pa[1], 0, YR, pa[2], pa[3], BP, ENLUCIDO, 'b', True); K = T.mover(w=-.35); s.caja(K, 21.5 * e, 33.2 * e, YB, 16.0, -5.2, 0, '#8d9294', LISO, 'a'); f, s.fino = s.fino, True; [s.caja(K, 21.5 * e + .3 * j, 21.5 * e + .3 * j + .07, YB + 1.1, 16.0, 0, .05, '#7b8083', LISO, 'ta') for j in range(39)]; s.fino = f

CA, OC, GA = '#ebe6da', '#cfb48c', '#a39a8d'
@obra('cartagena_aduana', 10)
def aduana(s):
    """Edificio de la Aduana (hacia 1930): dos plantas color crema, bajo de sillares ocres, frontones y pretil con balaustres."""
    s.extra |= dict(mugre=[.88, .82, .7], foco=1.3); H = huella(10) - s.ancla; no, so, se, e1, e2, e3, nn = H; YS, YC, YB = 5.25, 10.95, 11.7; s.extra['apoyo'] = [list(map(float, p)) for p in H[[0, 1, 2, 5]]]
    def lienzo(a, b, cs, h, ocre, balcon=False, qi=True, qf=True, v0=0, v1=0):
        """Un frente: arcos abajo (h, medio ancho), ventanas con frontón arriba, sillería ocre hasta la imposta si «ocre»."""
        M = fachada(a, b); L = largo(a, b); hv = .62 if not balcon else .8; A = [arco(c - h, c + h, .95, 3.35 + h, n=8) for c in cs]; V = [rect(c - hv, c + hv, 6.45, 9.05) for c in cs]
        s.pared(M, rect(0, L, .85, YS), A, CA); s.pared(M, rect(0, L, YS, YB), V, CA); s.caja(M, 0, L, -1.2, .85, 0, .12, GA, SILLAR, 'ta'); s.caja(M, 0, L, .85, .95, 0, .16, GA, SILLAR, 't')
        bordes = [0] + [x for c in cs for x in (c - h, c + h)] + [L]; f = s.fino
        for u0, u1 in zip(bordes[::2], bordes[1::2]):
            if ocre:
                s.fino = True
                for j in range(6): s.caja(M, u0, u1, .97 + j * .39, .97 + j * .39 + .345, 0, .09, OC, SILLAR, 't')
                s.cara([M(u0, .95, .035), M(u1, .95, .035), M(u1, 3.3, .035), M(u0, 3.3, .035)], '#a08860', SILLAR); s.fino = f
            s.caja(M, u0, u1, 3.28, 3.44, 0, .17, OC if ocre else CA, SILLAR if ocre else ENLUCIDO, 't')
        for ok, u in ((qi, 0), (qf, L)):   # cadenas de esquina: ocres abajo, del color del paño arriba
            if not ok: continue
            sg = 1 if u == 0 else -1; s.fino = True
            for j in range(4): d = (1.5, .95)[j % 2]; s.caja(M, *sorted((u, u + sg * d)), 3.46 + j * .45, 3.46 + j * .45 + .41, 0, .07, OC if ocre else CA, SILLAR if ocre else ENLUCIDO, 't')
            for j in range(9): d = (1.05, .8)[j % 2]; s.caja(M, *sorted((u, u + sg * d)), 6.1 + j * .5, 6.1 + j * .5 + .46, 0, .035, CA, ENLUCIDO, 't')
            s.fino = f
        s.corn([XZ(M(0, 0)), XZ(M(L, 0))], YS, .3, .75, CA, perfil=[(0, 0), (.25, .05), (.3, .45), (.9, .62), (1, .85), (1, 1), (0, 1)]); s.caja(M, 0, L, 10.45, 10.58, 0, .07, CA, ENLUCIDO, 'tid')
        for q, v, c in zip(A, V, cs):
            jt, jc = (OC, SILLAR) if ocre else (CA, ENLUCIDO); s.jambas(M, q, .38, jt, jc); vidriera(s, M, q, .33, '#4a4f50', s.rnd.choice(['#2c353a', '#3a444a']), s.rnd.choice([0, 0, .7]), (.36, .68))
            s.fino = True; [s.cara([M(u - .014, .98, -.14), M(u + .014, .98, -.14), M(u + .014, 3.35 + h * .8, -.14), M(u - .014, 3.35 + h * .8, -.14)], '#2c3133', LISO) for u in np.linspace(c - h, c + h, max(5, round(h * 7)))[1:-1]]; [s.cara([M(c - h, y, -.14), M(c + h, y, -.14), M(c + h, y + .04, -.14), M(c - h, y + .04, -.14)], '#2c3133', LISO) for y in (1.5, 3.3)]; s.fino = f
            cam = [(c + (h + .02) * math.cos(t), 3.36 + (h + .02) * math.sin(t)) for t in np.linspace(0, math.pi, 9)]; g = .34 if h > .8 else .26; s.barrido(M, cam, [(g, 0), (g, .13), (g * .5, .13), (0, .1), (0, 0)], jt, jc); s.caja(M, c - .15, c + .15, 3.3 + h, 3.5 + h + g + .1, 0, .24, jt, jc, 't')
            s.jambas(M, v, .36, CA); vidriera(s, M, v, .32, '#b9bcb6', s.rnd.choice(['#36424a', '#4b575c', '#565248']), s.rnd.choice([0, 0, .9]), (.7,)); postigos(s, M, c, hv, 6.5, 9.0, .32, '#d8d5ca')
            for sg in (-1, 1): s.caja(M, *sorted((c + sg * (hv + .03), c + sg * (hv + .27))), 6.2, 9.1, 0, .13, CA, ENLUCIDO, 'ta'); s.caja(M, *sorted((c + sg * (hv + .02), c + sg * (hv + .3))), 9.1, 9.5, 0, .3, CA, ENLUCIDO, 't')
            s.caja(M, c - hv - .27, c + hv + .27, 9.1, 9.5, 0, .12, CA, ENLUCIDO, 't'); fronton(s, M, c, 9.5, hv + .62, .78, CA, False, .42); s.caja(M, c - hv - .3, c + hv + .3, 6.28, 6.42, 0, .24, CA, ENLUCIDO, 't')
            if balcon: balus(s, M(c - hv, 6.0, -.1), M(c + hv, 6.0, -.1), .75, CA)
            else: [s.caja(M, c + sg * (hv + .1) - .09, c + sg * (hv + .1) + .09, 6.02, 6.28, 0, .18, CA, ENLUCIDO, 't') for sg in (-1, 1)]
        cornisa_mod(s, M, 0, L, 0, YC, .75, .78, CA, v0=v0, v1=v1)
    def pretil_alto(a, b, tramos):
        """Pretil: machones ciegos y, entre ellos, balaustres."""
        M = fachada(a, b).mover(w=-.18); L = largo(a, b); d = L / (tramos * 2 + 1)
        for i in range(tramos * 2 + 1):
            u0, u1 = d * i, d * (i + 1)
            if i % 2 and L > 9: balus(s, M(u0, YB, 0), M(u1, YB, 0), 1.0, CA, .42, .12, .24, lejos=True)
            else: s.caja(M, u0, u1, YB, YB + 1.05, -.15, .15, CA, ENLUCIDO, 'a')
    lienzo(no, so, [4.0 + 3.9 * i for i in range(8)], .62, False, v1=.75); pretil_alto(no, so, 7)
    L = largo(so, se); lienzo(so, se, [L / 2 + 4.35 * i for i in (-2, -1, 0, 1, 2)], 1.05, True, True, v0=.75, v1=.75); pretil_alto(so, se, 5)
    lienzo(se, e1, [2.7 + 3.5 * i for i in range(5)], .62, True, qf=False, v0=.75); pretil_alto(se, e1, 4)
    for a, b in ((e1, e2), (e2, e3)): lienzo(a, b, [largo(a, b) / 2], .62, True, qi=False, qf=False); pretil_alto(a, b, 0)
    L = largo(e3, nn); lienzo(e3, nn, [L / 2 + 3.6 * i for i in (-2, -1, 0, 1, 2)], .62, True, qi=False); pretil_alto(e3, nn, 4); lienzo(nn, no, [largo(nn, no) / 2], .62, True); pretil_alto(nn, no, 0)
    s.cara([np.array([p[0], YB + .08, p[1]]) for p in H], '#9a9da0', PLANA)
    for q in ([(-11599.6, 11753.6), (-11596.9, 11768.8), (-11583.2, 11765.4), (-11585.9, 11755.3)],):   # brocal del patio (foto aérea)
        q = [np.array(p) - s.ancla for p in q]; [(lambda M, l: (s.caja(M, 0, l, YB, YB + .75, -.1, .1, CA, ENLUCIDO, 'a')))(fachada(a, b), largo(a, b)) for a, b in zip(q, q[1:] + q[:1])]; s.cara([np.array([p[0], YB + .12, p[1]]) for p in q], '#4d4844', LISO)
    M = fachada(se, e1); s.barra(M(largo(se, e1) - 1.2, 6.6, .1), M(largo(se, e1) - 1.2, 9.3, 1.9), .07, '#c9c4b8', LISO, 6)   # asta

RO, PT, MZ = '#deab98', '#b4afa0', '#cfd0cb'
@obra('cartagena_riquelme', 16)
def riquelme(s):
    """Palacio Pascual de Riquelme, entrada del Museo del Teatro Romano: fachada rosa, miradores blancos, hastiales curvos y chapitel."""
    s.extra |= dict(mugre=[.84, .78, .7], foco=1.3); H = huella(16) - s.ancla; ES, S1, S2, S3, O1, O2, O3, N1, N2 = H; YI, YN, YP = 4.1, 7.0, 11.7
    A, B = ES, S1; F = fachada(A, B); L = largo(A, B); NF = fachada(N1, ES); LN = largo(N1, ES); s.extra['apoyo'] = [list(map(float, XZ(F(u, 0, 1.5)))) for u in (1, L / 2, L - 1)]
    vid = lambda: s.rnd.choice(['#56646c', '#76858d', '#67757c'])
    def juntas(M, u0, u1, y0, y1, huecos, paso=.47):
        """Líneas claras del despiece del revoco, cortadas en los huecos."""
        f, s.fino = s.fino, True
        for y in np.arange(y0 + paso, y1, paso):
            cortes = sorted([(min(p[0] for p in q) - .28, max(p[0] for p in q) + .28) for q in huecos if min(p[1] for p in q) - .2 < y < max(p[1] for p in q) + .45]); a = u0
            for c, d in cortes + [(u1, u1)]:
                if c - a > .1: s.cara([M(a, y - .014, .006), M(c, y - .014, .006), M(c, y + .014, .006), M(a, y + .014, .006)], '#efb9a4', LISO)
                a = max(a, d)
        s.fino = f
    def balcon(M, c, h, y, v, t='#3a3f41'):
        s.caja(M, c - h, c + h, y - .2, y, 0, v, PT, SILLAR, 't'); [s.caja(M, c + sg * (h - .25) - .11, c + sg * (h - .25) + .11, y - .75, y - .2, 0, v * .6, PT, SILLAR, 't') for sg in (-1, 1)]; s.reja(M.mover(c, y), -h + .04, h - .04, .08, 1.0, v - .05, t, .15, .018, vuelta=v - .08, horiz=(.28, .8))
    def mirador(M, c):
        h, v, y, t = 1.3, .8, YN, '#eef0ee'; balcon(M, c, h + .1, y, v + .1)
        for f0, f1, K in ((-h, h, M.mover(c, 0, v)), (0, v, M.mover(c).lado(h, 0)), (-v, 0, M.mover(c).lado(-h, 0, False))):
            x0, x1 = (f0, f1) if f1 - f0 > 1 else (-v, 0) if K.ez @ M.ex > 0 else (0, v); n = 4 if x1 - x0 > 1 else 1; s.fondo(K, rect(x0, x1, y, y + 3.1), -.03, vid(), luz=.4)
            for i in range(n + 1): u = x0 + (x1 - x0) * i / n; g = .07 if i in (0, n) else .035; s.caja(K, max(x0, u - g), min(x1, u + g), y, y + 3.1, -.04, .02, t, LISO, 'tab')
            for yy, g in ((y + .06, .12), (y + 1.0, .05), (y + 2.05, .05), (y + 3.05, .1)): s.caja(K, x0, x1, yy - g, yy + g, -.04, .03, t, LISO, 'tid')
        s.caja(M, c - h - .12, c + h + .12, y + 3.1, y + 3.35, 0, v + .14, t, ENLUCIDO, 't'); s.caja(M, c - h - .22, c + h + .22, y + 3.35, y + 3.5, 0, v + .26, '#d8d6cb', ENLUCIDO, 't')
    def puerta(M, q, entre=.75):
        """Balconera de madera gris con contraventana de lamas."""
        s.jambas(M, q, .55, '#9aa09b', ENLUCIDO); u0, u1, v0, v1 = q[0][0], q[1][0], q[0][1], q[2][1]; s.fondo(M, q, -.53, vid(), luz=s.rnd.choice([0, .6])); m = (u0 + u1) / 2; f, s.fino = s.fino, True; t = '#dfe2df'
        for a, b in ((u0, m), (m, u1)):
            s.cara([M(a + .03, v0, -.48), M(b - .03, v0, -.48), M(b - .03, v1, -.48), M(a + .03, v1, -.48)], '#b9beba', LISO); n = int((v1 - v0) / .13)
            for i in range(n): y = v0 + .06 + i * (v1 - v0 - .1) / n; s.cara([M(a + .09, y, -.44), M(b - .09, y, -.44), M(b - .09, y + .08, -.47), M(a + .09, y + .08, -.47)], t, LISO)
        s.fino = f
    def cuoin(M, u, sg, y0, y1, alterna=True):
        """Cadena de piedra almohadillada."""
        f, s.fino = s.fino, True
        for j in range(int((y1 - y0) / .43)): d = (.85, .5)[j % 2] if alterna else .5; a, b = (u, u + sg * d) if sg else (u - d / 2, u + d / 2); s.caja(M, *sorted((a, b)), y0 + j * .43, y0 + j * .43 + .4, 0, .09, PT, SILLAR, 't')
        s.fino = f
    def perfil(c0, c1, alto, base=YP):
        """Hastial mixtilíneo entre c0 y c1, de derecha a izquierda."""
        m, r = (c0 + c1) / 2, (c1 - c0) / 2; return [(c1, base), (c1, base + alto * .28), (m + r * .72, base + alto * .3), (m + r * .62, base + alto * .5)] + [(m + r * .6 * math.cos(t), base + alto * .55 + alto * .45 * math.sin(t)) for t in np.linspace(.25, math.pi - .25, 9)] + [(m - r * .62, base + alto * .5), (m - r * .72, base + alto * .3), (c0, base + alto * .28), (c0, base)]
    def remata(M, c0, c1, alto, vent):
        q = perfil(c0, c1, alto); s.pared(M, q, [vent] if vent else [], RO); s.pared(Marco(M(c0 + c1, 0, -.4), -M.ex, M.ey, -M.ez), [(c0 + c1 - u, v) for u, v in q[::-1]], [], RO); s.barrido(M, q[1:-1], [(.08, -.46), (.08, .1), (-.03, .1), (-.2, .07), (-.2, 0)], '#bdb8a9', SILLAR)
        if vent: s.jambas(M, vent, .3, PT, SILLAR); s.fondo(M, vent, -.28, '#23282a'); s.marco(M, vent, .1, .05, PT, SILLAR)
    def planta_baja_y_alzado(M, L, ejes, mir, bajos, strips, hast, ondas):
        """ejes: balcones; mir: miradores; bajos: huecos de la planta baja; hast: hastiales (c0, c1, alto); ondas: tramos de pretil ondulado."""
        V = [rect(c - .62, c + .62, YN + .05, YN + 2.75) for c in ejes]; E = [rect(c - .6, c + .6, YI + .25, YI + 2.45) for c in ejes + mir]; K = [rect(c - 1.0, c + 1.0, YN + .1, YN + 3.0) for c in mir]
        s.pared(M, [(0, 1.5)] + [p for q in bajos for p in ((q[0][0], 1.5), (q[0][0], q[2][1]), (q[1][0], q[2][1]), (q[1][0], 1.5))] + [(L, 1.5), (L, YI), (0, YI)], [], RO)
        s.pared(M, rect(0, L, YI, YP), V + E + K, RO); juntas(M, 0, L, 1.5, YI, bajos); juntas(M, 0, L, YI + .15, YP, V + E + K); s.caja(M, 0, L, YI - .06, YI + .12, 0, .14, '#c9c2ac', SILLAR, 't')
        x = [0] + [v for q in bajos for v in (q[0][0], q[1][0])] + [L]; [s.caja(M, a, b, -3.0, 1.5, 0, .07, MZ, MARMOL, 'ta') for a, b in zip(x[::2], x[1::2])]
        for q in V: puerta(M, q); c = (q[0][0] + q[1][0]) / 2; balcon(M, c, 1.05, YN, .7); [s.caja(M, *sorted((c + sg * .62, c + sg * .9)), YN + .9, YN + 2.95, 0, .12, PT, SILLAR, 't') for sg in (-1, 1)]; s.caja(M, c - .95, c + .95, YN + 2.75, YN + 3.1, 0, .16, PT, SILLAR, 't'); s.caja(M, c - .22, c + .22, YN + 2.6, YN + 3.4, 0, .24, PT, SILLAR, 't')
        for q in E: puerta(M, q); s.reja(M, q[0][0] + .03, q[1][0] - .03, YI + .3, YI + 1.25, -.06, '#3a3f41', .14, .018, horiz=(YI + .5,))
        for q, c in zip(K, mir): s.jambas(M, q, .2, '#9aa09b'); s.fondo(M, q, -.18, '#2a3135'); mirador(M, c)
        for u, sg in strips: cuoin(M, u, sg, YI + .15, YP + .6)
        for c0, c1, al in hast: m = (c0 + c1) / 2; remata(M, c0, c1, al, rect(m - .42, m + .42, YP + .25, YP + .8))
        for c0, c1, n in ondas:
            d = (c1 - c0) / n; cam = []
            for i in range(n):   # tramo bajo con reja y hastialillo con óculo
                m = c1 - d * (i + .5); cam += [(m + d / 2, YP + .35), (m + d * .3, YP + .35), (m + d * .26, YP + .75)] + [(m + d * .22 * math.cos(t), YP + .85 + .45 * math.sin(t)) for t in np.linspace(.2, math.pi - .2, 6)] + [(m - d * .26, YP + .75), (m - d * .3, YP + .35)]
            cam += [(c0, YP + .35)]; oc = [ovalo(c0 + d * (i + .5), YP + .72, .2, .2, 10) for i in range(n)]; s.pared(M, [(c0, YP), (c1, YP)] + cam, oc, RO); s.barrido(M, cam, [(.07, -.3), (.07, .09), (-.02, .09), (-.13, .06), (-.13, 0)], '#bdb8a9', SILLAR); [(s.jambas(M, q, .2, PT, SILLAR), s.fondo(M, q, -.19, '#3c3a36', LISO), s.marco(M, q, .08, .04, PT, SILLAR)) for q in oc]
            f, s.fino = s.fino, True
            for i in range(n + 1):
                m = c0 + d * i; a, b = max(c0, m - d * .26), min(c1, m + d * .26); y = lambda u: YP + .5 + .75 * max(0, 1 - ((u - m) / (d * .3)) ** 2); us = np.linspace(a, b, 7); [s.barra(M(u, YP + .5, -.1), M(u, y(u), -.1), .025, '#3a3f41', LISO, 3) for u in us]; [s.barra(M(p, y(p), -.1), M(q, y(q), -.1), .035, '#3a3f41', LISO, 3) for p, q in zip(us, us[1:])]
            s.fino = f
    # frente a la plaza: dos huecos de mármol y la portada blanca del museo
    ej = [7.4, 11.1, 14.8]; bj = [rect(ej[0] - .85, ej[0] + .85, .03, 3.15), rect(ej[1] - .85, ej[1] + .85, .03, 3.15), rect(ej[2] - .62, ej[2] + .62, .03, 2.95)]
    planta_baja_y_alzado(F, L, ej, [2.9, 18.85], bj, [(.45, 1), (5.15, 0), (16.55, 0), (L, -1)], [(0, 5.2, 2.5), (16.5, L, 1.9)], [(5.2, 16.5, 3)])
    for q in bj[:2]: s.marco(F, q, .32, .12, MZ, MARMOL, abierto=True); s.jambas(F, q, .9, '#b9bcb9', MARMOL, suelo=False); s.fondo(F, q, -.88, '#171b1d', luz=.9)
    q = bj[2]; c = ej[2]; W = F.mover(w=.0); [s.caja(W, a, b, -1, 3.95, 0, .3, '#ecebe8', MARMOL, 'ta') for a, b in ((c - 1.3, c - .62), (c + .62, c + 1.3))]; s.caja(W, c - .62, c + .62, 2.95, 3.95, 0, .3, '#ecebe8', MARMOL, 't'); s.jambas(W, q, .9, '#dededb', MARMOL, suelo=False); s.fondo(W, q, -.88, '#1b2022', luz=1); s.texto(lambda x, y: W(c + x, 3.3 + y, .31), 'MVSEO', .36, '#8f8f8b', sep=1.35)
    s.caja(F, c - 1.9, c - 1.45, 0, 2.5, .35, .47, '#2c3336', LISO, 'a'); s.caja(F, c + 3.0, c + 3.35, 0, 2.6, .35, .42, '#2f5f9e', LISO, 'a')   # paneles de avisos
    # costado de la Subida de las Monjas
    planta_baja_y_alzado(NF, LN, [LN - 6.9, LN - 11.6, LN - 16.4, LN - 20.4], [LN - 2.9], [], [(LN - .45, -1), (LN - 5.15, 0), (LN - 9.3, 0), (0, 1)], [(LN - 5.2, LN, 2.5)], [(0, LN - 5.2, 4)])
    # esquina: media columna lisa entre las cadenas
    e0 = np.array([ES[0], 0, ES[1]]); s.torno(e0 + (F.ex - NF.ex) * .1, [(.34, YI - .05), (.34, YI + .1), (.27, YI + .2), (.27, YP + .3)], '#b9b29d', SILLAR, 12); s.torno(e0, [(.12, -3), (.12, 1.5)], MZ, MARMOL, 8); [s.caja(M, *v, YP + .25, YP + 1.0, -.1, .22, PT, SILLAR, 't') for M, v in ((F, (-.2, .75)), (NF, (LN - .75, LN + .2)))]; s.torno(e0, [(.36, YP + .2), (.36, YP + 1.12), (.2, YP + 1.25), (0, YP + 1.27)], PT, SILLAR, 10)
    # chapitel de escamas con cornisa y crestería
    d = n_(F.ex - NF.ex); c = e0 + d * 2.9; ang = math.atan2(-(F.ez)[2], F.ez[0]) + math.pi / 4; G, k2 = '#5d6a6d', math.sqrt(2); pis = lambda pf, capa=LISO, t=G: s.torno(c, [(r * k2, y) for r, y in pf], t, capa, 4, ang, ang + 2 * math.pi)
    pis([(1.5, YP - .2), (1.5, YP + 1.5), (1.62, YP + 1.55), (1.62, YP + 1.7), (1.42, YP + 1.75)]); pis([(1.42, YP + 1.75), (1.12, YP + 2.7), (.95, YP + 3.35)], ESCAMA, '#6c797b'); pis([(.95, YP + 3.35), (1.02, YP + 3.4), (1.02, YP + 3.8), (1.3, YP + 3.95), (1.48, YP + 4.0), (1.48, YP + 4.1)]); pis([(1.48, YP + 4.1), (.95, YP + 4.55), (.85, YP + 4.9), (.8, YP + 4.95), (0, YP + 4.95)])
    f, s.fino = s.fino, True
    cn = [c + np.array([math.cos(ang + i * math.pi / 2), 0, -math.sin(ang + i * math.pi / 2)]) * .85 * k2 for i in range(4)]
    for a, b in zip(cn, cn[1:] + cn[:1]):
        for y in (4.98, 5.28): s.barra(a + (0, YP + y, 0), b + (0, YP + y, 0), .035, '#454f52', LISO, 3)
        for i in range(8): p = a + (b - a) * i / 8; q = a + (b - a) * (i + .5) / 8; s.barra(p + (0, YP + 4.95, 0), q + (0, YP + 5.28, 0), .025, '#454f52', LISO, 3); s.barra(q + (0, YP + 5.28, 0), a + (b - a) * (i + 1) / 8 + (0, YP + 4.95, 0), .025, '#454f52', LISO, 3)
    for p in cn: s.torno(p + (0, YP + 4.9, 0), [(.1, 0), (.1, .4), (.05, .45), (.13, .6), (.05, .75), (0, 1.0)], '#454f52', LISO, 6)
    s.torno(c + (0, YP + 4.95, 0), [(.3, 0), (.12, .4), (.08, .8), (.2, .95), (.16, 1.15), (.04, 1.2), (0, 1.7)], '#454f52', LISO, 7); s.fino = f
    # resto: muros lisos hacia las calles de atrás y cubierta plana
    for a, b in ((S1, S2), (S2, S3), (S3, O1), (O1, O2), (O2, O3), (O3, N1)): s.pared(fachada(a, b), rect(0, largo(a, b), -3, YP), [], RO); s.corn([a, b], YP - .3, .15, .3, PT, SILLAR)
    s.cara([np.array([p[0], YP + .02, p[1]]) for p in H], '#b3a598', PLANA)


@obra('cartagena_cim', 143954)
def cim(s):
    """Campus de la Muralla del Mar (CIM, antiguo cuartel de Instrucción de Marinería): dos plantas de mampostería, huecos en
    arco rebajado con cerco de sillares, zócalo de placas claras y ático de vidrio retirado. Foto: la calle Real, mirando al norte."""
    s.extra |= dict(mugre=[.72, .66, .56], foco=1.0, quita=[1129, 143950, 143951, 143952, 143953, 143955, 143956, 143957, 143958]); X = lambda l: [np.array(p, float) - s.ancla for p in l]
    PI, SI, CO, PL, AC = '#a8957c', '#bdb19b', '#c0a077', '#cbbfb0', '#8b9297'; HC, HA = 9.5, 13.3
    R = X([(-11707.7, 11765.9), (-11696.3, 11810.7), (-11701.9, 11812.1), (-11702.7, 11809.0), (-11709.7, 11810.8), (-11706.3, 11825.1), (-11699.1, 11823.3), (-11699.6, 11821.4), (-11694.0, 11820.1), (-11683.5, 11863.8),
           (-11610.8, 11845.9), (-11621.9, 11802.3), (-11616.3, 11800.9), (-11615.8, 11802.8), (-11610.9, 11801.5), (-11614.2, 11787.2), (-11619.4, 11788.5), (-11618.6, 11791.6), (-11624.2, 11792.9), (-11635.1, 11748.0)])
    N = X([(-11711.7, 11749.2), (-11709.2, 11759.8), (-11636.5, 11742.0), (-11638.2, 11735.2), (-11646.0, 11733.1)]); s.extra['apoyo'] = [list(map(float, R[i])) for i in (0, 9, 10, 14, 19)]
    VID = lambda: s.rnd.choice(['#2f3a40', '#3b474d', '#26302f'])
    def cristalera(M, L, y0, y1, paso=1.5, bandas=()):
        """Muro cortina: vidrio, montantes de acero y bandas de forjado."""
        s.fondo(M, rect(0, L, y0, y1), -.05, '#5d7480', luz=.5); n = max(1, round(L / paso)); f, s.fino = s.fino, True
        for i in range(n + 1): u = min(max(L * i / n, .04), L - .04); s.cara([M(u - .04, y0, .02), M(u + .04, y0, .02), M(u + .04, y1, .02), M(u - .04, y1, .02)], AC, LISO)
        s.fino = f
        for y in bandas: s.caja(M, 0, L, y - .14, y + .14, -.05, .08, AC, LISO, 'tid')
    def muro(a, b, calle=True, puerta=None):
        M, L = fachada(a, b), largo(a, b); n = max(1, round(L / 5.5)) if L > 3 else 0; cs = [L * (i + .5) / n for i in range(n)]
        A = [arco(c - .62, c + .62, .05 if i == puerta else 1.55, 3.45, .22, 4) for i, c in enumerate(cs)]; B = [arco(c - .6, c + .6, 6.0, 7.75, .22, 4) for c in cs]
        s.pared(M, rect(0, L, -1.5, HC), A + B, PI, MAMPUESTO); bordes = [0] + [x for c in cs for x in (c - .62 - .24, c + .62 + .24)] + [L]
        for u0, u1 in zip(bordes[::2], bordes[1::2]):
            s.caja(M, u0, u1, -1.5, 2.2, 0, .06, PL, SILLAR, 'ta'); f, s.fino = s.fino, True
            for y in (.55, 1.1, 1.65): s.cara([M(u0, y - .012, .066), M(u1, y - .012, .066), M(u1, y + .012, .066), M(u0, y + .012, .066)], '#94897c', LISO)
            s.fino = f
        s.caja(M, 0, L, 4.9, 5.14, 0, .1, SI, SILLAR, 't')
        for i, (q, p) in enumerate([(x, 1) for x in A] + [(x, 0) for x in B]):
            s.jambas(M, q, .42, SI, SILLAR); f = s.fino
            u0, u1, v0, v1 = q[0][0], q[1][0], q[0][1], 3.45 if p else 7.75
            if calle:   # sillares del cerco, desiguales (de lejos, solo el arco)
                s.fino = True
                for k, y in enumerate(np.arange(v0, v1 - .3, .55)): d = (.24, .42)[k % 2]; s.caja(M, u0 - d, u0, y, min(y + .53, v1 - .15), 0, .075, SI, SILLAR, 't'); s.caja(M, u1, u1 + d, y, min(y + .53, v1 - .15), 0, .075, SI, SILLAR, 't')
                s.barrido(M, [t for t in q[2:]], [(.3, 0), (.3, .075), (0, .075), (0, 0)], SI, SILLAR, tapas=False); s.fino = f
            if i == puerta: s.fondo(M, q, -.4, '#7d868a', LISO); s.fino = True; s.cara([M((u0 + u1) / 2 - .015, v0, -.39), M((u0 + u1) / 2 + .015, v0, -.39), M((u0 + u1) / 2 + .015, v1, -.39), M((u0 + u1) / 2 - .015, v1, -.39)], '#3c4245', LISO); s.fino = f; continue
            p and s.caja(M, u0 - .24, u1 + .24, -1.5, v0 - .2, 0, .06, PL, SILLAR, 'tida'); s.caja(M, u0 - .3, u1 + .3, v0 - .2, v0, 0, .13, SI, SILLAR, 't'); vidriera(s, M, q, .38, '#6d6a62', VID(), s.rnd.choice([0, 0, .7]), (.5,))
            if p and calle:
                s.fino = True; [s.cara([M(u - .012, v0, -.16), M(u + .012, v0, -.16), M(u + .012, v1 - .1, -.16), M(u - .012, v1 - .1, -.16)], '#3a3f41', LISO) for u in np.linspace(u0, u1, 9)[1:-1]]; s.fino = f
        if L > 3 and calle:
            f, s.fino = s.fino, True
            for u, sg in ((0, 1), (L, -1)):   # cadenas de esquina
                for j in range(13): d = (.75, .45)[j % 2]; y = 2.25 + j * .55; (y < 9 and not 4.5 < y < 5.1) and s.caja(M, *sorted((u, u + sg * d)), y, y + .52, 0, .05, SI, SILLAR, 't')
            s.fino = f
    def cuerpo(P, vidrio=(), puertas={}, calle=()):
        n = len(P)
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]
            if i in vidrio: cristalera(fachada(a, b), largo(a, b), -.6, HA - .6, 1.4, (.1, 4.9, 9.3))
            else: muro(a, b, i in calle, puertas.get(i))
        s.corn([tuple(p) for p in P], HC - .35, .55, .85, CO, SILLAR, True, perfil=[(0, 0), (.25, .08), (.3, .4), (.8, .55), (1, .8), (1, 1), (0, 1)]); s.cara([np.array([p[0], HC + .48, p[1]]) for p in P], '#9b9a96', PLANA)
    cuerpo(R, (1, 7, 11, 17), {13: 0}, (9, 10, 12, 13, 14, 15, 16, 18, 19)); cuerpo(N, (), {}, (2, 3))
    def atico(P, malla=.9):
        for a, b in zip(P, P[1:] + P[:1]):
            M, L = fachada(a, b), largo(a, b); cristalera(M, L, HC + .4, HA - malla, 2.2); s.caja(M, 0, L, HA - malla, HA, -.1, .12, '#a5a8a6', LISO, 'a'); s.caja(M, 0, L, HC + 1.35, HC + 1.41, .5, .55, AC, LISO, '')
        s.cara([np.array([p[0], HA - .05, p[1]]) for p in P], '#8d9092', PLANA)
    atico(X([(-11704.0, 11768.1), (-11692.2, 11814.7), (-11681.3, 11860.2), (-11614.5, 11843.7), (-11626.0, 11798.3), (-11637.3, 11751.6)]))
    A_, B_, d = X([(-11611.7, 11800.9)])[0], X([(-11614.7, 11788.0)])[0], np.array((-4.9, 1.3)); atico([A_ + d * 2.7, A_, B_, B_ + d * 2.3], 1.3)
