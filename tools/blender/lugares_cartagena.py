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
    V = [(-11472.7, 11786.5, 0), (-11461, 11787, 0), (-11459, 11795.5, 0), (-11432.7, 11796.5, 0), (-11421, 11798.5, 0), (-11366, 11801.5, 0), (-11365, 11808, 0), (-11331.7, 11812, 0), (-11297.5, 11805.5, 0), (-11297.8, 11799, 0), (-11242, 11791.3, 0), (-11188, 11783.9, 0), (-11182.4, 11795, 0), (-11078, 11796, 0), (-10994, 11749.5, 0), (-10982, 11743, 0)]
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
