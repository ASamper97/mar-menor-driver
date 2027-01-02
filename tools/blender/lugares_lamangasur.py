"""La Manga sur: Conjunto Hexagonal (torre y bloque bajo) y hotel Entremares. Planta: Catastro; color y detalle: fotos de calle
de mayo de 2023; lo que no sale en ellas es estimación. Fuentes: docs/pueblos/lamangasur.md."""
from lugares import *
from lugares_cartagena import cota
from lugares_lamanga import orden, losa, techo, petos, prisma, simple, letras, up, XZ

def juntas(s, M, l, y0, y1, du, dv, tinte, huecos=(), g=.018, w=.006):
    """Despiece del aplacado: rayas finas que se saltan los huecos (solo de cerca)."""
    f, s.fino = s.fino, True
    def tramos(a, b, tapa):
        L, x = [], a
        for p, q in sorted(tapa):
            if p > x: L.append((x, min(p, b)))
            x = max(x, q)
        if x < b: L.append((x, b))
        return L
    B = [(min(p[0] for p in q), max(p[0] for p in q), min(p[1] for p in q), max(p[1] for p in q)) for q in huecos]
    for v in np.arange(y0 + dv, y1 - .05, dv):
        for a, b in tramos(0, l, [(q[0], q[1]) for q in B if q[2] - g < v < q[3] + g]): s.fondo(M, rect(a, b, v - g / 2, v + g / 2), w, tinte, LISO)
    for u in np.arange(du, l - .05, du):
        for a, b in tramos(y0, y1, [(q[2], q[3]) for q in B if q[0] - g < u < q[1] + g]): s.fondo(M, rect(u - g / 2, u + g / 2, a, b), w, tinte, LISO)
    s.fino = f

def mallorquinas(s, M, u0, u1, v0, v1, w, tinte, oscuro, n=6):
    """Hoja corrida de mallorquinas colgadas del dintel: n paños con su bastidor y las lamas tumbadas."""
    p = (u1 - u0) / n; s.caja(M, u0, u1, v0, v1, w - .05, w, oscuro, LISO, 't'); f = s.fino
    for i in range(n):
        a, b = u0 + i * p + .02, u0 + (i + 1) * p - .02
        for q in (rect(a, a + .07, v0, v1), rect(b - .07, b, v0, v1), rect((a + b) / 2 - .04, (a + b) / 2 + .04, v0, v1), rect(a, b, v0, v0 + .08), rect(a, b, v1 - .08, v1)): s.fondo(M, q, w + .02, tinte, LISO)
        s.fino = True
        for v in np.arange(v0 + .13, v1 - .1, .085): s.cara([M(a + .07, v, w + .015), M(b - .07, v, w + .015), M(b - .07, v + .055, w + .002), M(a + .07, v + .055, w + .002)], tinte, LISO)
        s.fino = f
def lamas(s, M, u0, u1, v0, v1, w, tinte, oscuro, paso=.28):
    """Toldo de lamas verticales colgado del dintel, con su canto."""
    s.caja(M, u0, u1, v0, v1, w - .03, w, tinte, LISO, 't'); f, s.fino = s.fino, True
    for u in np.arange(u0 + paso, u1 - .05, paso): s.fondo(M, rect(u - .012, u + .012, v0, v1), w + .006, oscuro, LISO)
    s.fino = f

def baranda(s, M, u0, u1, v0, v1, w, tinte, paso=.3, g=.03, vuelta=0):
    """Baranda ligera para fachadas con cientos de metros: pasamanos de verdad y barrotes planos, solo de cerca."""
    L_ = [(M, u0, u1, w)] + ([(Marco(M(u0, 0, w - vuelta), M.ez, M.ey, -M.ex), 0, vuelta, 0), (Marco(M(u1, 0, w), -M.ez, M.ey, M.ex), 0, vuelta, 0)] if vuelta else [])
    for N, a, b, d in L_:
        for v, h in ((v1, .05), (v0, .035)): s.caja(N, a, b, v - h, v, d - .03, d + .02, tinte, LISO, 'id')
        f, s.fino = s.fino, True; [s.fondo(N, rect(u - g / 2, u + g / 2, v0, v1 - .05), d, tinte, LISO) for u in np.arange(a + paso / 2, b, paso)]; s.fino = f

tinte_madera = lambda c: c == VINO
def logia(s, M, l, y, hp, toldo, oscuro, banda, muro, caido, prof=1.7, peto='#1d1e20', relleno=None):
    """Terraza entre dos paños de piedra: forjado a la vista, baranda y toldo de lamas a media altura."""
    y1 = y + hp; s.fondo(M, rect(.1, l - .1, y + .15, y1), -prof, muro, ENLUCIDO)
    for a, b in ((.1, 0), (l - .1, 1)): s.caja(M, a - (0 if b == 0 else .1), a + (.1 if b == 0 else 0), y, y1, -prof, 0, muro, ENLUCIDO, 'abt')
    n = max(2, round(l / 2.6)); k = (l - .6) / n
    for i in range(n): u = .3 + i * k; s.fondo(M, rect(u + .12, u + k - .12, y + .2, y1 - .35), -prof + .03, cristal(s), VIDRIO, luz=.5 if s.rnd.random() < .3 else 0); s.caja(M, u + k / 2 - .04, u + k / 2 + .04, y + .2, y1 - .35, -prof + .03, -prof + .1, '#eceae4', LISO, 'tab')
    s.caja(M, 0, l, y - .05, y + .28, -prof, .04, banda, ENLUCIDO, 't')
    if relleno: s.fondo(M, rect(.05, l - .05, y + .36, y + 1.1), -.1, relleno, LISO); s.fondo(M.dentro().mover(-l), rect(.05, l - .05, y + .36, y + 1.1), .1, relleno, LISO)
    baranda(s, M, .05, l - .05, y + .32, y + 1.15, -.05, peto, .2, .022)
    for u in (.05, l / 2, l - .05): s.barra(M(u, y + .28, -.05), M(u, y1 - .05, -.05), .05, peto)
    if caido: (mallorquinas if tinte_madera(toldo) else lamas)(s, M, .1, l - .1, max(y + .34, y1 - caido), y1 - .05, -.0, toldo, oscuro)

def mitra(P, d):
    """Contorno metido d hacia dentro (P en el sentido de orden())."""
    P = orden(P); N = [n_(np.array([-(b - a)[1], (b - a)[0]])) for a, b in zip(P, P[1:] + P[:1])]; R = []
    for i, p in enumerate(P): a, b = N[i - 1], N[i]; m = a + b; R.append(p - m / max(.35, m @ m / 2) * d if (m @ m) > 1e-6 else p - b * d)
    return R
def fuera(P):
    """Signo de mitra(): comprueba que el contorno metido encierra menos superficie."""
    A = lambda Q: abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(Q, Q[1:] + Q[:1]))); return 1 if A(mitra(P, .1)) < A(orden(P)) else -1

def piscina(s, P, y=.05, borde='#efe6d6', agua='#4fb3c6', fondo=.18):
    """Vaso lleno: borde de piedra, pared de gresite y lámina de agua que refleja. P en coordenadas de la obra."""
    P = orden(P); k = fuera(P); I = mitra(P, .42 * k)
    for a, b, c, d in zip(P, P[1:] + P[:1], I[1:] + I[:1], I): losa(s, [a, b, c, d], y + .07, borde, ENLUCIDO); M = fachada(a, b); s.fondo(M, rect(0, largo(a, b), y - .5, y + .07), 0, borde, ENLUCIDO); N = fachada(c, d); s.fondo(N, rect(0, largo(c, d), y - fondo, y + .07), 0, '#8fd0da', LISO)
    losa(s, I, y - fondo + .06, agua, VIDRIO)

GRES, RAYA, BARRO, VINO, CREMA = '#b7a997', '#937a69', '#a77a67', '#6b2c2d', '#cdbb9b'
@obra('lamangasur_hexagonal', 164695)
def hexagonal(s):
    H = [np.array(p, float) - s.ancla for p in huella(164695)]; s.extra |= dict(mugre=[.72, .64, .56], foco=1.0, quita=[164691, 164692]); P = orden(H); n = len(P); y0, hp, yt = 3.05, 2.9, 9.25
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; l = largo(a, b); M = fachada(a, b)
        if l < .05: continue
        if 6.3 < l < 8.4:      # terraza
            for k in range(2): logia(s, M, l, y0 + k * hp, hp, VINO, '#43191b', BARRO, '#c9b292', s.rnd.choice([1.25, 1.35, 1.35, 1.6, 0]), relleno=s.rnd.choice([None, '#dfe0dd']))
            s.caja(M, 0, l, yt - .45, yt + .1, -.3, .04, BARRO, ENLUCIDO, 't'); continue
        hs = []
        if l > 8.4:            # paño de gres con la tira central de barro
            m = l * .5
            for k in range(2):
                y = y0 + k * hp; hs += [rect(m - .6, m + .6, y + .75, y + 2.3), rect(l - 2.0, l - 1.0, y + .75, y + 2.1)]; q = rect(m - 2.6, m - 1.5, y + 1.9, y + 2.25); hs.append(q)
            for q in hs: big = q[2][1] - q[0][1] > 1; simple(s, M, q, .16 if big else .08, persiana='#efeee9' if big and s.rnd.random() < .65 else None, vidrio=None if big else '#e9e8e3', jamba=GRES)
            for v0, v1 in ((y0, y0 + .75), (y0 + 2.3, y0 + hp + .75), (y0 + hp + 2.3, yt)): s.fondo(M, rect(m - .6, m + .6, v0, v1), .008, BARRO, ENLUCIDO)
        s.pared(M, rect(0, l, y0 - .05, yt + .12), hs, GRES, ENLUCIDO); l > 1.2 and juntas(s, M, l, y0, yt, .62, .31, RAYA, hs)
    losa(s, P, yt, '#9c4f45', LISO); petos(s, P, yt, .12, .25, '#a9574b'); techo(s, P, y0 - .05, '#b9a58b')
    # bajos metidos, con trasteros de puertas blancas y pilares negros
    G = [P[0]]
    for p in P[1:]:
        if largo(G[-1], p) > 2.4: G.append(p)
    if largo(G[-1], G[0]) < 2.4: G.pop()
    G = mitra(G, 1.5 * fuera(G)); G = orden(G)
    for a, b in zip(G, G[1:] + G[:1]):
        l = largo(a, b); M = fachada(a, b); q = [rect(u, u + .95, .05, 2.15) for u in np.arange(.9, l - 1.4, 2.7)]; s.pared(M, rect(0, l, -.6, y0), q, CREMA); [(s.jambas(M, r, .08, '#cbb897'), s.fondo(M, r, -.08, '#e6e3da', LISO)) for r in q]; x = 0
        for r in q + [rect(l, l, 0, 0)]: (r[0][0] - x > .1) and s.fondo(M, rect(x + .02, r[0][0] - .02, 0, .95), .01, '#83604f', LISO); x = r[1][0]
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; l = largo(a, b); M = fachada(a, b)
        if l > 6.3: [s.barra(M(u, -.3, -.25), M(u, y0, -.25), .2, '#232425') for u in ((.3, l - .3) if l < 8.4 else (.3, l / 2, l - .3))]
    # lucernarios de la cubierta: nueve cristales con cerco blanco, uno por célula
    for x, z, g in ((12677.0, 7067.6, 10), (12690.0, 7073.6, 8), (12694.8, 7096.5, -35), (12683.5, 7111.9, 8), (12669.8, 7113.2, 8), (12652.0, 7129.0, 15), (12653.3, 7143.0, 18)):
        c = np.array((x, z)) - s.ancla; t = math.radians(g); M = Marco(up(c, yt), (math.cos(t), 0, math.sin(t)), (0, 1, 0), (-math.sin(t), 0, math.cos(t)))
        s.caja(M, -1.9, 1.9, 0, .35, -1.9, 1.9, '#d9d5cc', ENLUCIDO, 'a')
        for i in range(3):
            for j in range(3): u, w = -1.8 + i * 1.22, -1.8 + j * 1.22; s.caja(M, u + .05, u + 1.12, .35, .47, w + .05, w + 1.12, '#3a464b', VIDRIO, 'a')
        for v in (-1.8, -.6, .62, 1.84): s.caja(M, v - .05, v + .05, .35, .53, -1.9, 1.9, '#eeede8', LISO, 'a'); s.caja(M, -1.9, 1.9, .35, .53, v - .05, v + .05, '#eeede8', LISO, 'a')

    K = lambda L: [np.array((12480 + x * .14667, 7000 + z * .14667)) - s.ancla for x, z in L]; yg = cota(12665, 7088) - cota(*s.ancla)
    piscina(s, K([(1180, 508), (1212, 520), (1210, 612), (1282, 598), (1300, 646), (1160, 696), (1150, 676)]), yg + .12)

ORO, ORO2 = '#a8996f', '#85774f'
@obra('lamangasur_torre', 164693)
def torre(s):
    W = lambda x, z: np.array((x, z), float) - s.ancla; s.extra |= dict(mugre=[.70, .60, .44], foco=1.4, quita=[164694]); y0, hp, nv = 3.3, 2.87, 14; yt = y0 + nv * hp; yp = yt + 2.1
    V = orden([W(12628.0, 7113.0), W(12617.9, 7116.8), W(12616.6, 7121.6), W(12615.9, 7127.0), W(12624.2, 7133.7), W(12632.9, 7130.3), W(12634.5, 7129.8), W(12635.9, 7119.6)])
    V = orden([W(12628.0, 7113.0), W(12617.9, 7116.8), W(12615.9, 7127.0), W(12624.2, 7133.7), W(12634.5, 7129.8), W(12635.9, 7119.6)])
    for i, (a, b) in enumerate(zip(V, V[1:] + V[:1])):
        l = largo(a, b); M = fachada(a, b); m_ = (a + b) / 2 + s.ancla; piedra = min(math.hypot(m_[0] - x, m_[1] - z) for x, z in ((12623, 7114.9), (12620, 7130.3), (12635.2, 7124.7))) < 1.5
        if piedra:             # paño ciego de piedra dorada, con la tira de ventanas en medio y respiraderos
            hs = [rect(l / 2 - .55, l / 2 + .55, y0 + k * hp + .8, y0 + k * hp + 2.2) for k in range(nv)]; rs = [rect(u, u + .7, y0 + k * hp + 1.85, y0 + k * hp + 2.1) for k in range(nv) for u in (l / 2 + 1.5, l / 2 + 2.35)]; ve = []
            for q in hs: simple(s, M, q, .28, persiana='#efeee9' if s.rnd.random() < .6 else None, jamba=ORO2)
            for q in rs: simple(s, M, q, .07, vidrio='#e4e0d4', jamba=ORO)
            for q in ve: simple(s, M, q, .15, jamba=ORO)
            s.pared(M, rect(0, l, -.8, yp), hs + rs + ve, ORO, SILLAR); juntas(s, M, l, 0, yp, .95, .6, ORO2, hs + rs + ve, .016)
            s.cara([M(l, yt, -.3), M(0, yt, -.3), M(0, yp, -.3), M(l, yp, -.3)], ORO, ENLUCIDO); s.caja(M, 0, l, yp, yp + .06, -.3, .02, '#b79d66', ENLUCIDO, 'a'); s.caja(M, 0, .01, yt, yp, -.3, 0, ORO, ENLUCIDO, 'atdf'); s.caja(M, l - .01, l, yt, yp, -.3, 0, ORO, ENLUCIDO, 'atif')
        else:                  # terrazas entre dos retornos de piedra
            e = .55
            for u0, u1 in ((0, e), (l - e, l)): s.pared(M, rect(u0, u1, -.8, yp), [], ORO, SILLAR); s.caja(M, u0, u1, -.8, yp, -2, 0, ORO, ENLUCIDO, 'abf'); s.caja(M, u0, u1, yp, yp + .06, -.5, .02, '#b79d66', ENLUCIDO, 'a')
            N = M.mover(e)
            for k in range(nv): logia(s, N, l - 2 * e, y0 + k * hp, hp, '#d8d9d4', '#8f918c', '#b3a274', '#b9a077', s.rnd.choice([1.15, 1.3, 1.3, 1.3, 2.3, 0]), relleno=s.rnd.choice(['#d2c199', '#d2c199', None]))
            s.caja(N, 0, l - 2 * e, yt - .1, yt + .45, -.3, .04, '#b3a274', ENLUCIDO, 't'); lamas(s, N.mover(0, 0, -1.2), .2, l - 2 * e - .2, yt + .45, yt + 1.5, 0, '#8c4a3c', '#6b3328')
    losa(s, V, yt, '#8b8880'); techo(s, V, y0 - .1, '#a08c62'); G = mitra(V, 2.2 * fuera(V))
    prisma(s, G, -.6, y0, lambda M, l, i: [], '#cdb98f')
    for a, b in zip(V, V[1:] + V[:1]): M = fachada(a, b); l = largo(a, b); [s.barra(M(u, -.4, -.4), M(u, y0, -.4), .42, ORO, ENLUCIDO) for u in (.5, l / 2, l - .5)]
    c = W(12625.2, 7122.6); M = Marco(up(c, yt), (.94, 0, .34), (0, 1, 0), (-.34, 0, .94)); s.caja(M, -3.4, 3.4, 0, 3.0, -2.6, 2.6, '#b9a882', ENLUCIDO, 'a')
    for u, w, h in ((-2.6, 1.6, 4.6), (-1.5, -1.2, 5.6), (2.3, 1.2, 4.2), (.4, 0, 3.4)): s.barra(M(u, 3, w), M(u, 3 + h, w), .09, '#8b8d8c', lados=6); [s.caja(M, u - .16 + d, u + .16 + d, 3 + h - 1.8, 3 + h - .2, w - .1, w + .1, '#dcdcd8') for d in (-.35, .35)] if h > 4.5 else 0

MUR, SAL_, TER, BLA = '#dfcba6', '#bd9473', '#e9d8b8', '#eeece5'
@obra('lamangasur_entremares', 167055)
def entremares(s):
    W = lambda x, z: np.array((x, z), float) - s.ancla; s.extra |= dict(mugre=[.76, .64, .46], foco=1.5, quita=[167056, 167057, 167058, 167059, 167061, 167062, 167063, 167064, 167065, 167066]); Y0, hp, nv = 3.9, 2.93, 8; yt = Y0 + nv * hp; yp = yt + .95
    def balcones(M, l, nb, k0, k1, sal=1.15):
        """Habitaciones con terraza corrida: machones color albero, puerta blanca, aire acondicionado, forjado volado y baranda blanca."""
        p = l / nb; hs = []
        for k in range(k0, k1):
            y = Y0 + k * hp
            for i in range(nb):
                e = .13 if sal else .5; q = rect(i * p + e, (i + 1) * p - e, y + .1, y + (2.68 if sal else 2.45)); hs.append(q); s.jambas(M, q, 1.0, SAL_); s.fondo(M, q, -1.0, SAL_, ENLUCIDO); a, b = q[0][0], q[1][0]; c = a + (b - a) * .38
                s.fondo(M, rect(c, b - .1, y + .12, y + 2.3), -.97, cristal(s), VIDRIO, luz=.5 if s.rnd.random() < .4 else 0); [s.fondo(M, rect(*g), -.95, '#efeee9', LISO) for g in (((b + c) / 2 - .05, (b + c) / 2 + .05, y + .12, y + 2.3), (c - .07, b - .03, y + 2.28, y + 2.38), (c - .07, c + .02, y + .12, y + 2.3))]
                if s.rnd.random() < .6: s.fondo(M, rect(c + .03, c + s.rnd.uniform(.5, 1.3), y + .15, y + 2.28), -.955, '#e4e1d8', LISO)
                f, s.fino = s.fino, True; s.caja(M, a + .18, a + .92, y + 1.75, y + 2.3, -1.0, -.7, '#4b4b49', LISO, 'tbi'); s.fino = f
                if sal: s.barra(M(i * p, y + .1, sal - .06), M(i * p, y + hp - .05, sal - .06), .045, BLA)
            if sal:
                s.caja(M, -.15, l + .15, y - .12, y + .1, 0, sal, TER, ENLUCIDO, 't'); baranda(s, M, -.1, l + .1, y + .2, y + 1.05, sal - .06, BLA, vuelta=sal - .1)
            else:
                for i in range(nb): baranda(s, M, i * p + .15, (i + 1) * p - .15, y + .2, y + 1.05, -.06, BLA)
        if sal: s.caja(M, -.15, l + .15, Y0 + k1 * hp - .12, Y0 + k1 * hp + .1, 0, sal, TER, ENLUCIDO, 't')
        return hs
    def sencilla(M, l, y0=0, k0=0):
        hs = []
        n = int((l - 1.2) / 3.4)
        for k in range(k0, nv):
            for i in range(n): u = (l - n * 3.4) / 2 + i * 3.4 + 1.0; q = rect(u, u + 1.4, Y0 + k * hp + .95, Y0 + k * hp + 2.2); hs.append(q); simple(s, M, q, .18, jamba=MUR, hojas=2)
        return hs
    P = orden([W(*p) for p in huella(167055)]); cerca = lambda M, l, x, z: largo(XZ(M(l / 2, 0, 0)) + s.ancla, (x, z)) < 2.5
    for a, b in zip(P, P[1:] + P[:1]):
        l = largo(a, b); M = fachada(a, b); hs = []
        if cerca(M, l, 12558.7, 6864.2):       # calle Entremares: bajo con escaparates, dos plantas enrasadas y seis voladas
            hs = balcones(M, l, 10, 2, nv) + balcones(M, l, 10, 0, 2, 0); p = l / 10
            for i in range(10):
                q = arco(i * p + .75, (i + 1) * p - .75, .15, 3.25, .3, 6); hs.append(q); s.jambas(M, q, .35, TER); s.ventana(M, q, .32, '#f0efea', 3, (.3,), .07, '#46545a', .4); s.marco(M, q, .16, .05, TER, abierto=True)
            s.caja(M, 0, l, 3.55, 3.75, 0, .12, TER, ENLUCIDO, 't')
        elif cerca(M, l, 12584.3, 6877.6): hs = balcones(M, l, 4, 1, nv)
        elif cerca(M, l, 12600, 6855.7): hs = balcones(M, l, 10, 1, nv)
        elif cerca(M, l, 12614.1, 6834.5): hs = balcones(M, l, 3, 1, nv)
        elif cerca(M, l, 12609.8, 6801.4): hs = balcones(M, l, 10, 1, nv)
        elif l > 9: hs = sencilla(M, l, k0=1)
        s.pared(M, rect(0, l, -1.2, yp), hs, MUR)
    losa(s, P, yt, '#b3a890'); petos(s, P, yt, .95, .22, MUR, TER)
    # placas solares en filas, como se ven en la foto aérea, y torre de ascensores
    def placas(a, b, n, an):
        a, b = W(*a), W(*b); e = b - a; M = fachada(a, b); l = largo(a, b)
        for i in range(n): u = l * (i + .5) / n; [s.cara([M(u - .55, yt + .25, w), M(u + .55, yt + 1.05, w), M(u + .55, yt + 1.05, w - an), M(u - .55, yt + .25, w - an)][::o], '#232b3a' if o > 0 else '#8d9092', VIDRIO if o > 0 else LISO) for w in (-1.2, -1.2 - an - 1.0) for o in (1, -1)]
    placas((12618.0, 6818.0), (12601.0, 6784.5), 11, 6.0); placas((12592.5, 6871.0), (12607.5, 6838.5), 11, 3.6)
    T = [W(*p) for p in huella(167065)]; prisma(s, T, yt - .2, 31.6, lambda M, l, i: [], MUR); losa(s, T, 31.6, '#b3a890')
    # rótulo sobre la calle (solo el oficio y las estrellas: sin marca)
    a, b = W(12549.4, 6845.6), W(12568.0, 6882.9); M = fachada(a, b) if fachada(a, b).ez[0] < 0 else fachada(b, a); l = largo(a, b); N = M.mover(l * .62, yp + .35, -.5); letras(s, N, 'HOTEL', 2.0, .22, '#a3262b', 1.15)
    for i in range(4): c = M(l * .62 - 9.2 + i * 1.25, yp + 1.2, -.5); s.cara([c + M.ex * (.5 if j % 2 == 0 else .22) * math.sin(j * math.pi / 5) + M.ey * (.5 if j % 2 == 0 else .22) * math.cos(j * math.pi / 5) for j in range(10)][::-1], '#e9b62c', LISO)
    for u in np.arange(-10, 6, 1.8): s.barra(M(l * .62 + u, yp, -.9), M(l * .62 + u, yp + 1.6, -.6), .05, '#77787a')
    # cuerpos bajos de la zona del mar y del patio, y la marquesina blanca corrida sobre pilares
    def bajo(M, l, i):
        if l < 4: return []
        H = [rect(u, u + 2.2, .5, 3.0) for u in np.arange(.9, l - 2.6, 2.9)]; [simple(s, M, q, .2, jamba=TER, hojas=2) for q in H]; return H
    for i, h in ((167064, 6.4), (167063, 6.4), (167061, 4.2)): Q = [W(*p) for p in huella(i)]; prisma(s, Q, -1.0, h, bajo, MUR); losa(s, Q, h - .5, '#b9b08f' if i != 167061 else '#7f8a63'); petos(s, Q, h - .5, .5, .2, MUR, TER)
    Q = orden([W(*p) for p in huella(167058)]); losa(s, Q, 5.3, '#eceae2'); techo(s, Q, 4.95, '#ddd9cd')
    for a, b in zip(Q, Q[1:] + Q[:1]):
        M = fachada(a, b); l = largo(a, b); s.caja(M, 0, l, 4.95, 5.3, -.1, 0, BLA, ENLUCIDO, 'atid'); [s.barra(M(u, -.4, -.4), M(u, 4.95, -.4), .3, BLA, ENLUCIDO, 8) for u in np.arange(.6, l - .3, 4.4)]
    # entrada: marquesina blanca entre dos pilares de roca artificial, escalinata y vestíbulo acristalado
    E_ = [W(*p) for p in huella(167059)]; c = sum(E_) / 4; a, b = W(12568.0, 6882.9), W(12574.0, 6895.0); M = fachada(a, b) if fachada(a, b).ez[0] < 0 else fachada(b, a); l = largo(a, b)
    s.caja(M, -.6, l + .8, 4.5, 5.15, -9, 2.2, '#f3f3f0', ENLUCIDO); s.fondo(M, rect(.3, l - .3, .9, 4.5), -4.5, '#222c30', VIDRIO, luz=.7); [s.caja(M, u - .05, u + .05, .9, 4.5, -4.5, -4.4, '#d9d9d5', LISO, 'tab') for u in np.arange(.3, l, 1.6)]
    for k in range(5): s.caja(M, 1.6, l - 1.6, 0, .9 - k * .18, -4.5, -2.6 + k * .36, '#cdbfa4', SILLAR, 'at')
    for u0 in (.1, l - 1.9):
        rn = random.Random(int(u0 * 10)); y = -.4
        while y < 4.5: h = rn.uniform(.7, 1.2); d = rn.uniform(-.18, .22); s.caja(M, u0 - d, u0 + 1.8 + rn.uniform(-.2, .25), y, min(4.5, y + h), -2.6 - d, .5 + d, rn.choice(['#a9793f', '#b98a4d', '#8f6532']), MAMPUESTO, 't'); y += h
    s.caja(M, 0, .2, 0, 4.5, -9, -2.6, MUR, ENLUCIDO); s.caja(M, l - .2, l, 0, 4.5, -9, -2.6, MUR, ENLUCIDO); [s.barra(M(0, v, 1.6), M(l, v, 1.6), .035, '#c9cbca') for v in (5.35, 5.6, 5.85, 6.1)]; R_ = M.mover(l / 2, 5.25, 1.7); letras(s, R_, 'Hotel', 1.0, .08, '#2b5fa8', 1.0)
    s.extra['apoyo'] = [list(map(float, W(*p))) for p in ((12556, 6864), (12590, 6880), (12612, 6800))]

    K = lambda L: [np.array((12490 + x * .14667, 6740 + z * .14667)) - s.ancla for x, z in L]; yg = cota(12624, 6852) - cota(*s.ancla)
    piscina(s, K([(940, 680), (992, 757), (950, 795), (948, 862), (918, 868), (905, 815), (862, 842), (832, 800), (846, 750), (886, 712)]), yg + .15); c = (1082, 948); piscina(s, K([(c[0] + 30 * math.cos(k * math.pi / 9), c[1] + 30 * math.sin(k * math.pi / 9)) for k in range(18)]), yg + .15)
    # umbráculo de lamas junto a la piscina y carpas blancas del jardín (foto aérea)
    for q, h in (([(825, 875), (905, 830), (945, 905), (865, 940)], 2.9), ([(950, 815), (1000, 790), (1035, 850), (985, 880)], 2.9)):
        q = orden(K(q)); [s.barra(up(p, yg - .3), up(p, yg + h), .16, '#efece4') for p in q]; a, b, d = q[0], q[1], q[3]; n = 16
        for i in range(n + 1): p, r = a + (b - a) * i / n, d + (q[2] - d) * i / n; s.barra(up(p, yg + h), up(r, yg + h), .13, '#f1eee6')

@obra('lamangasur_galerias', 167054)
def galerias(s):
    """Galerías comerciales: nave baja de cubierta gris y racimo de hexágonos con tejadillos rojos y crudos (foto aérea; fachadas estimadas)."""
    H = [np.array(p, float) - s.ancla for p in huella(167054)]; s.extra |= dict(mugre=[.76, .68, .58], foco=1.0); P = orden(H); W = lambda x, z: np.array((12330 + x * .14667, 6750 + z * .14667)) - s.ancla; r = s.rnd; h = 4.3
    for a, b in zip(P, P[1:] + P[:1]):
        l = largo(a, b); M = fachada(a, b)
        if l < .1: continue
        hs = [rect(u, u + 2.5, .35, 2.75) for u in np.arange(.5, l - 2.6, 3.1)]
        for q in hs: s.jambas(M, q, .25, '#a5523f'); s.fondo(M, q, -.25, cristal(s), VIDRIO, luz=.5 if r.random() < .5 else 0); u = (q[0][0] + q[1][0]) / 2; s.caja(M, u - .03, u + .03, .35, 2.75, -.25, -.18, '#e6e2d8', LISO)
        s.pared(M, rect(0, l, -.8, h), hs, '#dfcfb4', ENLUCIDO); s.caja(M, 0, l, h - .75, h + .15, 0, .22, '#a06252', ENLUCIDO, 'a')
        if l > 4: s.caja(M, .3, l - .3, 2.85, 2.97, 0, 1.1, '#efe8da', ENLUCIDO, 't'); r.random() < .6 and s.caja(M, .8, min(l - .8, 4.2), 3.05, 3.55, .05, .14, r.choice(('#2f6d8f', '#d9b25a', '#8a2f2c', '#3d6b4a')), LISO, 't')
    losa(s, P, h, '#8d8b86')
    def hexa(c, R, y, al, col, g=.0):
        V = [c + R * np.array((math.cos(k * math.pi / 3 + g), math.sin(k * math.pi / 3 + g))) for k in range(6)]; V = orden(V)
        for a, b in zip(V, V[1:] + V[:1]): M = fachada(a, b); l = largo(a, b); s.fondo(M, rect(0, l, h - .1, y), 0, '#e8dcc6', ENLUCIDO); s.caja(M, -.1, l + .1, y - .12, y + .06, -.1, .28, '#a06252', ENLUCIDO); s.cara([up(a, y), up(b, y), up(c, y + al)], col, ENLUCIDO); s.barra(up(a, y + .03), up(c, y + al + .03), .12, '#e9e2d4')
        s.barra(up(c, y + al - .1), up(c, y + al + .7), .14, '#d9d4c8')
    R_, C_, B_ = '#94473e', '#cbb698', '#e6e2d8'
    for x, z, c in ((1150, 1020, C_), (1242, 1062, R_), (1160, 1098, R_), (1075, 1145, C_), (1230, 1153, B_), (1142, 1200, C_), (1312, 1197, C_), (1140, 1285, C_), (1300, 1300, R_), (1214, 1345, C_), (1297, 1390, C_), (1390, 1350, B_), (1214, 1436, C_)): hexa(W(x, z), 7.0, h + .85, 1.9, c, math.radians(10))
    M = Marco(up(W(1200, 812), h), (1, 0, 0), (0, 1, 0), (0, 0, 1)); s.caja(M, -7, 7, 0, 1.6, -5, 5, '#7f7d79', ENLUCIDO, 'a')
    for x, z in ((800, 1000), (930, 940), (1000, 1020), (880, 1080), (1060, 900), (1260, 800)): s.caja(Marco(up(W(x, z), h), (.9, 0, .43), (0, 1, 0), (-.43, 0, .9)), -1, 1, 0, 1.1, -.7, .7, '#c9c9c5', LISO, 'a')
