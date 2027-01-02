"""La Unión: Casa del Piñón (Ayuntamiento), iglesia de Nuestra Señora del Rosario, Museo Minero (antiguo Liceo de Obreros),
Casa Cortés y monumento al Minero. Referencia: fotos de la web municipal y ortofoto PNOA (docs/pueblos/launion.md)."""
from lugares import *

P2 = lambda *l: [np.array(p, float) for p in l]
xz = lambda p: np.asarray(p)[[0, 2]]

def trazo(s, M, p, w, g, tinte, capa=LISO):
    """Cinta plana de ancho g por los puntos p, a la distancia w del plano."""
    for a, b in zip(p, p[1:]):
        a, b = np.array(a, float), np.array(b, float); t = n_(b - a); q = np.array([-t[1], t[0]]) * g / 2; s.cara([M(*(a - q), w), M(*(b - q), w), M(*(b + q), w), M(*(a + q), w)], tinte, capa)

def plano(s, M, u0, u1, v0, v1, w, tinte, capa=LISO, luz=0.0): s.cara([M(u0, v0, w), M(u1, v0, w), M(u1, v1, w), M(u0, v1, w)], tinte, capa, luz=luz)

def barandal(s, M, g, h, vuelo, tinte, paso=.17):
    """Balcón de hierro ligero: pletinas planas al frente y a los costados."""
    for R, L in ((M.mover(-g), 2 * g), (Marco(M(-g, 0, -vuelo), M.ez, M.ey, -M.ex), vuelo), (Marco(M(g, 0, 0), -M.ez, M.ey, M.ex), vuelo)):
        for y, e in ((h, .05), (.08, .035)): s.caja(R, 0, L, y - e / 2, y + e / 2, -.03, 0, tinte, LISO, 'tida')
        f, s.fino = s.fino, True; n = round(L / paso)
        for k in range(n + 1): u = L * k / n; e = .02 if k % n else .035; plano(s, R, u - e / 2, u + e / 2, .08, h, 0, tinte)
        s.fino = f

def almohadillado(s, M, a, b, y0, y1, n, w, tinte, raya):
    """Machón liso con las juntas horizontales marcadas."""
    s.caja(M, a, b, y0, y1, 0, w, tinte, ENLUCIDO, 'tab'); f, s.fino = s.fino, True
    for j in range(1, n): y = y0 + j * (y1 - y0) / n; plano(s, M, a, b, y - .025, y + .025, w + .006, raya)
    s.fino = f

def palmeta(s, M, u, v, r, tinte, n=5, w=.02, sal=.12):
    """Palmeta de pétalos en relieve, abierta hacia arriba."""
    f, s.fino = s.fino, True
    for k in range(n):
        a = (k - (n - 1) / 2) * 2.5 / n; d = np.array([math.sin(a), math.cos(a)]); e = np.array([d[1], -d[0]]) * r * .16; l = r * (1 - .22 * abs(a)); o = np.array([u, v]); q = [o, o + d * l * .7 + e, o + d * l, o + d * l * .7 - e]; c = o + d * l * .68
        for i in range(4): s.cara([M(*q[i], w), M(*q[(i + 1) % 4], w), M(*c, w + sal)], tinte, ENLUCIDO)
    s.fino = f

def balaustres(s, M, u0, u1, y, h, tinte, w=0.0, paso=.4, cada=None, dado=.5):
    """Balaustrada ligera entre dados: zócalo, balaustres de cuatro caras y pasamanos. cada: posiciones de los dados."""
    s.caja(M, u0, u1, y, y + h * .16, w - .13, w + .13, tinte, ENLUCIDO, 'a'); s.caja(M, u0, u1, y + h * .82, y + h, w - .16, w + .16, tinte, ENLUCIDO, 'id')
    D = sorted(cada if cada is not None else [u0 + dado / 2, u1 - dado / 2])
    for u in D: s.caja(M, u - dado / 2, u + dado / 2, y, y + h * 1.03, w - .19, w + .19, tinte, ENLUCIDO, 'a')
    f, s.fino = s.fino, True
    for a, b in zip(D, D[1:]):
        a, b = a + dado / 2, b - dado / 2; n = max(1, round((b - a) / paso / 1.3))
        if b - a < .3: continue
        for k in range(n): s.torno(M(a + (k + .5) * (b - a) / n, y + h * .15, w), [(.05, 0), (.105, h * .26), (.05, h * .68)], tinte, ENLUCIDO, 3)
    s.fino = f

def modillon(s, M, u, y0, y1, vuelo, g, tinte, w=0.0):
    """Ménsula de perfil curvo colgada de la cornisa."""
    p = [(w, y0), (w + vuelo * .38, y0 + (y1 - y0) * .2), (w + vuelo * .9, y0 + (y1 - y0) * .66), (w + vuelo, y1)]
    for a, b in zip(p, p[1:]): s.cara([M(u - g / 2, a[1], a[0]), M(u + g / 2, a[1], a[0]), M(u + g / 2, b[1], b[0]), M(u - g / 2, b[1], b[0])], tinte, ENLUCIDO)
    s.cara([M(u - g / 2, v, x) for x, v in [(w, y1)] + p], tinte, ENLUCIDO); s.cara([M(u + g / 2, v, x) for x, v in ([(w, y1)] + p)[::-1]], tinte, ENLUCIDO)

# ==================================================================== Casa del Piñón
@obra('launion_pinon', 90392)
def pinon(s):
    """Edificio en esquina de tres alturas (Pedro Cerdán): arcos, balcón corrido, ladrillo visto y cúpula de zinc."""
    s.extra |= dict(mugre=[.74, .69, .6], foco=.9, quita=[90393, 90394, 90395])
    PB, PI, PO, LA, LR, MA, MO, HI, ZN, RAY = '#d6cfc2', '#a5a199', '#a4695f', '#c09a79', '#99654a', '#7d482b', '#5a3120', '#24272a', '#b9bebd', '#9b958a'
    A, B, C, D = (np.array(p) - s.ancla for p in ((-2059.0, 9716.9), (-2019.5, 9705.6), (-2018.6, 9701.4), (-2041.5, 9672.6)))
    pie = lambda t: -1.9 * t   # la calle de Jacinto Conesa baja 1,9 m hasta el final de la fachada
    Y1, Y2, Y3, YC, YB = 6.25, 11.5, 15.6, 17.75, 18.65
    MAYOR = ([2.7, 5.95, 10.0, 14.1, 17.35, 20.6, 23.85, 27.1, 31.2, 35.25, 38.5], [2, 8], 5); JAC = ([2.45, 5.7, 9.85, 14.0, 17.2, 20.4, 23.6, 26.8, 30.0, 33.2], [2], None)
    def carpin(M, q, w, hojas=2, trav=.72):
        us, vs = [p[0] for p in q], [p[1] for p in q]; u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs); s.fondo(M, q, w, cristal(s), luz=s.rnd.choice([0, 0, .35, .6])); t = v0 + (v1 - v0) * trav
        for a, b in ((u0, u0 + .09), (u1 - .09, u1), ((u0 + u1) / 2 - .06, (u0 + u1) / 2 + .06)): plano(s, M, a, b, v0, v1, w + .05, MA)
        for a, b in ((v0, v0 + .35), (t - .05, t + .05), (v1 - .09, v1)): plano(s, M, u0, u1, a, b, w + .056, MA)
    def mirador(M, u, g, y0, y1, sal, n=4):
        Z = M.mover(u); s.caja(Z, -g, g, y0, y0 + .22, 0, sal, MA, LISO, 't'); s.caja(Z, -g - .06, g + .06, y1 - .22, y1, 0, sal + .06, MA, LISO, 't')
        for R, L in ((Z.mover(-g, 0, sal), 2 * g), (Marco(Z(-g, 0, 0), M.ez, M.ey, -M.ex), sal), (Marco(Z(g, 0, sal), -M.ez, M.ey, M.ex), sal)):
            s.cara([R(0, y0 + .2, -.05), R(L, y0 + .2, -.05), R(L, y1 - .2, -.05), R(0, y1 - .2, -.05)], '#8fa3a6', VIDRIO, luz=.45); k = n if L > 1 else 1
            for i in range(k + 1): x = L * i / k; e = .07 if i in (0, k) else .05; s.caja(R, max(0, x - e), min(L, x + e), y0 + .2, y1 - .2, -.04, .02, MA, LISO, 'tab')
            t = y0 + (y1 - y0) * .52; s.caja(R, 0, L, t - .045, t + .045, -.04, .03, MA, LISO, 'tid')
    def recerco(M, u, a, y0, y1, yt, orla):
        """Jambas y dintel de piedra artificial con ménsulas y cartela."""
        for sg in (-1, 1):
            s.caja(M, u + (sg * a if sg > 0 else -a - .4), u + (a + .4 if sg > 0 else -a), y0, y1, 0, .1, PI, ENLUCIDO, 'tab'); x = u + sg * (a + .26)
            if orla: modillon(s, M, x, y1 - .62, y1 + .12, .3, .2, PI, .1)
        s.caja(M, u - a - .5, u + a + .5, y1, yt - .16, 0, .14, PI, ENLUCIDO, 'ta'); s.caja(M, u - a - .62, u + a + .62, yt - .16, yt, 0, .27, PI, ENLUCIDO, 't')
        if orla: s.fino = True; s.torno(M(u, (y1 + yt) / 2 - .24, .12), [(0, 0), (.3, .1), (.3, .2), (0, .3)], PI, ENLUCIDO, 6, esc=(1, .3)); s.fino = False
        else: palmeta(s, M, u, y1 + .2, .55, PI, 3, .15)
    def frontis(M, L, ejes, acc, mir, slope):
        d = lambda u: pie(u / L) if slope else 0.0; ar = [arco(u - .9, u + .9, d(u) - .02, 4.7, None, 8) for u in ejes]
        s.pared(M, rect(0, L, -3.6, 5.85), ar, PB)
        for q, u in zip(ar, ejes):
            s.jambas(M, q, .38, PB); a = ejes.index(u) in acc; t = MO if a else MA; w = -.36; s.fondo(M, q, w, '#171310', VIDRIO, luz=.3); s.caja(M, u - .9, u + .9, d(u), 3.62, w, w + .07, t, LISO, 'tid')
            for x in (-.44, .44): plano(s, M, u + x - .3, u + x + .3, d(u) + .25, 1.35, w + .1, '#59301c'); s.cara([M(u + x - .27, 1.55, w + .08), M(u + x + .27, 1.55, w + .08), M(u + x + .27, 3.4, w + .08), M(u + x - .27, 3.4, w + .08)], '#3a2417' if a else '#1c1f20', LISO if a else VIDRIO, luz=0 if a else .4)
            s.fino = True; s.barrido(M, [(u + .55 * math.cos(x), 3.75 + .55 * math.sin(x)) for x in np.linspace(0, math.pi, 7)], [(.02, w + .05), (-.02, w + .05)], HI, LISO, tapas=False)
            for x in np.linspace(.5, math.pi - .5, 4): trazo(s, M, [(u + .1 * math.cos(x), 3.75 + .1 * math.sin(x)), (u + .88 * math.cos(x), 3.75 + .88 * math.sin(x))], w + .05, .035, HI)
            s.fino = False
            s.barrido(M, [(u + .9 * math.cos(x), 3.8 + .9 * math.sin(x)) for x in np.linspace(0, math.pi, 9)], [(.62, 0), (.6, .16), (.1, .05), (0, .05)], PB)
            modillon(s, M, u, 4.75, 5.8, .42, .32, PB, .06)
        lim = [0] + [(a + b) / 2 for a, b in zip(ejes, ejes[1:])] + [L]
        for k, u in enumerate([0] + lim[1:-1] + [L]):   # machones: zócalo rosado, sillares y faja de imposta
            i = [ejes[k - 1] + .98 if k else 0, ejes[k] - .98 if k < len(ejes) else L]; a, b = i; y = d(u); s.caja(M, a, b, -3.6, y + .82, 0, .24, PO, ENLUCIDO, 'ta')
            n = 4; e = .14 if 0 < k < len(ejes) else 0
            almohadillado(s, M, a + e, b - e, y + .8, 2.86, n, .14, PB, RAY)
            s.caja(M, a, b, 2.86, 3.25, 0, .15, PB, ENLUCIDO, 'ta'); s.caja(M, a - .06, b + .06, 3.25, 3.52, 0, .28, PB, ENLUCIDO, 't')
            if 0 < k < len(ejes): modillon(s, M, u, 5.15, 5.8, .5, .42, PB)
        # balcón corrido de piedra
        s.caja(M, -.3, L + .3, 5.8, 6.02, 0, .82, PB, ENLUCIDO, 't'); s.caja(M, -.36, L + .36, 6.02, Y1, 0, .95, PB, ENLUCIDO, 't')
        dados = [.05] + [x for x in lim[1:-1]] + [L - .05]; balaustres(s, M, -.2, L + .2, Y1, 1.0, '#cfc8bb', .74, .47, dados)
        # planta primera y segunda
        h1 = [rect(u - .7, u + .7, Y1, 9.6) for k, u in enumerate(ejes) if k != mir]; h2 = [rect(u - .68, u + .68, Y2 + .05, 14.9) for u in ejes]
        s.pared(M, rect(0, L, Y1 - .1, 11.0), h1, LA, LADRILLO); s.pared(M, rect(0, L, 11.0, Y3), h2, LA, LADRILLO)
        for q in h1 + h2: s.jambas(M, q, .26, PI, suelo=False); carpin(M, q, -.24)
        for k, u in enumerate(ejes):
            if k == mir: mirador(M, u, 1.95, Y1 + .02, 10.3, .62)
            else: recerco(M, u, .7, Y1, 9.6, 10.95, True)
            recerco(M, u, .68, Y2, 14.9, 15.45, False)
            s.caja(M, u - 1.28, u + 1.28, 11.36, 11.54, 0, .72, PI, ENLUCIDO, 't'); [modillon(s, M, u + x, 10.85, 11.38, .6, .22, PI) for x in (-.95, .95)]
            Z = M.mover(u, 11.54, .66); barandal(s, Z, 1.22, .98, .62, HI)
            s.fino = True; [trazo(s, Z, [(x + .16 * math.cos(t), .52 + .26 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7)], .012, .025, HI) for x in (-.6, .6)]; s.fino = False
        for k in range(1, len(lim) - 1):
            a, b = ejes[k - 1] + 1.24, ejes[k] - 1.24
            if k - 1 in acc or k in acc or b - a < .3: continue
            s.caja(M, a, b, 10.1, 10.95, 0, .03, LR, LADRILLO, 'tid'); s.fino = True; n = max(1, round((b - a) / .4)); [plano(s, M, a + (i + .5) * (b - a) / n - .09, a + (i + .5) * (b - a) / n + .09, y, y + .12, .04, '#5f4032') for i in range(n) for y in ((10.3, 10.62) if i % 2 else (10.46,))]; s.fino = False
        s.caja(M, 0, L, 10.95, 11.3, 0, .12, PI, ENLUCIDO, 'tid'); s.caja(M, 0, L, 11.3, 11.48, 0, .22, PI, ENLUCIDO, 'tid')
        for a, b in ((0, .95), (L - .95, L)):   # esquinas almohadilladas
            for y0, y1, n in ((Y1, 10.95, 9), (Y2, Y3, 8)):
                almohadillado(s, M, a, b, y0, y1, n, .13, PI, '#77726a')
        for k in acc:   # eje de acceso: pilastras gigantes, cabezas de león y frontón curvo
            u = ejes[k]
            for sg in (-1, 1):
                x = u + sg * 1.93; w1 = .54; s.caja(M, x - w1, x + w1, Y1, 10.6, 0, .3, PI, ENLUCIDO, 'ta'); s.caja(M, x - w1 - .08, x + w1 + .08, 10.6, 10.85, 0, .4, PI, ENLUCIDO, 't'); s.caja(M, x - w1, x + w1, Y2, 15.1, 0, .3, PI, ENLUCIDO, 'ta'); s.caja(M, x - w1 - .1, x + w1 + .1, 15.1, 15.5, 0, .45, PI, ENLUCIDO, 't')
                palmeta(s, M, x, 9.6, .7, PI, 7, .3); palmeta(s, M, x, 14.2, .7, PI, 7, .3); trazo(s, M, [(x, 7.6), (x, 9.5)], .31, .05, '#8f8a80'); trazo(s, M, [(x, 12.3), (x, 14.1)], .31, .05, '#8f8a80')
                modillon(s, M, x, 4.35, 5.8, .75, .8, PB, .1); s.torno(M(x, 4.55, .5), [(.1, 0), (.27, .12), (.33, .34), (.26, .55), (.08, .66)], PB, ENLUCIDO, 8); s.torno(M(x, 4.5, .78), [(.05, 0), (.13, .1), (.12, .24), (0, .3)], PB, ENLUCIDO, 6)
            R = 1.95; Z = M.mover(u, YC - .05, .35); n = 13; pt = lambda r, t: (r * math.cos(t), .15 + r * .98 * math.sin(t))
            s.pared(Z, [(-R, 0), (R, 0)] + [pt(R, t) for t in np.linspace(0, math.pi, 15)], [], PI); s.pared(Marco(Z(0, 0, -.7), -M.ex, M.ey, -M.ez), [(-R, 0), (R, 0)] + [pt(R, t) for t in np.linspace(0, math.pi, 15)], [], PI)
            s.barrido(Z, [pt(R, t) for t in np.linspace(0, math.pi, 13)], [(.12, -.7), (.12, .16), (0, .2), (-.16, .16), (-.16, 0)], PI)
            for i in range(n):
                if i % 2 == 0: t0, t1 = math.pi * i / n, math.pi * (i + 1) / n; s.cara([Z(*p, .02) for p in (pt(1.2, t0), pt(1.72, t0), pt(1.72, t1), pt(1.2, t1))], '#4f4a44', ENLUCIDO)
            s.barrido(Z, [pt(1.1, t) for t in np.linspace(0, math.pi, 11)], [(.09, 0), (.09, .14), (-.05, .14), (-.05, 0)], PI)
            for sg in (-1, 1): palmeta(s, Z, sg * 2.45, .05, 1.35, PI, 7, 0, .22); s.caja(Z, sg * 2.45 - .62, sg * 2.45 + .62, 0, .2, -.4, .2, PI, ENLUCIDO, 'a')
        # friso, ménsulas y cornisa
        s.pared(M, rect(0, L, Y3, 17.4), [], PI); s.caja(M, 0, L, 16.0, 16.12, 0, .12, PI, ENLUCIDO, 'tid'); m = round(L / 1.28)
        for i in range(m): modillon(s, M, (i + .5) * L / m, 16.15, 17.2, .78, .3, PI)
        cortes = [0] + [x for k in acc for x in (ejes[k] - 3.0, ejes[k] + 3.0)] + [L]
        for a, b in zip(cortes[::2], cortes[1::2]):
            nd = max(1, round((b - a) / 3.25)); balaustres(s, M, a, b, YC - .02, YB + .25 - YC, '#c4beb2', .3, .5, [a + .25 + (b - a - .5) * i / nd for i in range(nd + 1)])
    F1, F2 = fachada(A, B), fachada(C, D); frontis(F1, largo(A, B), *MAYOR, False); frontis(F2, largo(C, D), *JAC, True)
    # ------------------------------------------------ chaflán con dos miradores
    M = fachada(B, C); L = largo(B, C); c = L / 2; q = arco(c - 1.05, c + 1.05, 0, 4.85, None, 10); s.pared(M, rect(0, L, -3.6, 5.85), [q], PB); s.jambas(M, q, .4, PB); s.fondo(M, q, -.38, '#15171a', VIDRIO, luz=.5); s.caja(M, c - 1.05, c + 1.05, 3.45, 3.75, -.38, -.2, MA, LISO, 'tid')
    for x in (-1, 1): s.caja(M, c + x * .98 - .07, c + x * .98 + .07, 0, 3.6, -.38, -.2, MA, LISO, 't')
    s.fino = True; [s.barrido(M, [(c + r * math.cos(x), 3.8 + r * math.sin(x)) for x in np.linspace(.1, math.pi - .1, 8)], [(.025, -.3), (-.025, -.3)], HI, LISO, tapas=False) for r in (.35, .7)]; [trazo(s, M, [(c + .2 * math.cos(x), 3.8 + .2 * math.sin(x)), (c + 1.0 * math.cos(x), 3.8 + 1.0 * math.sin(x))], -.3, .04, HI) for x in np.linspace(.4, math.pi - .4, 6)]; s.fino = False
    s.barrido(M, [(c + 1.05 * math.cos(x), 3.8 + 1.05 * math.sin(x)) for x in np.linspace(0, math.pi, 12)], [(.62, 0), (.62, .13), (.5, .17), (.42, .1), (.2, .1), (.12, .05), (0, .05)], PB)
    for a, b in ((0, c - 1.1), (c + 1.1, L)):
        s.caja(M, a, b, -3.6, .82, 0, .24, PO, ENLUCIDO, 'ta'); almohadillado(s, M, a, b, .82, 2.86, 4, .14, PB, RAY); s.caja(M, a, b, 2.86, 3.25, 0, .15, PB, ENLUCIDO, 'ta'); s.caja(M, a, b, 3.25, 3.52, 0, .28, PB, ENLUCIDO, 't')
    for x in (.5, c, L - .5): modillon(s, M, x, 4.95, 5.8, .55, .42, PB)
    s.caja(M, -.12, L + .12, 5.8, 6.02, 0, .82, PB, ENLUCIDO, 't'); s.caja(M, -.15, L + .15, 6.02, Y1, 0, .95, PB, ENLUCIDO, 't'); balaustres(s, M, 0, L, Y1, 1.0, '#cfc8bb', .74, .47, [.25, L - .25])
    s.pared(M, rect(0, L, Y1 - .1, 17.4), [], PI)
    for a, b in ((0, .8), (L - .8, L)): almohadillado(s, M, a, b, Y1, 10.95, 9, .13, PI, '#77726a'); almohadillado(s, M, a, b, Y2, 15.95, 9, .13, PI, '#77726a')
    s.caja(M, 0, L, 10.95, 11.48, 0, .22, PI, ENLUCIDO, 'tid'); mirador(M, c, 1.5, Y1 + .02, 10.4, .5, 4); s.caja(M, c - 1.15, c + 1.15, 11.36, 11.54, 0, .75, PI, ENLUCIDO, 't'); [modillon(s, M, c + x, 10.5, 11.38, .65, .26, PI) for x in (-.8, .8)]
    mirador(M, c, .98, Y2 + .05, 15.2, .45, 4); barandal(s, M.mover(c, 11.54, .7), 1.1, 1.0, .6, HI); s.caja(M, 0, L, 16.0, 16.12, 0, .12, PI, ENLUCIDO, 'tid')
    for x in (.35, 1.55, 2.75, L - .35): modillon(s, M, x, 16.15, 17.2, .78, .3, PI)
    balaustres(s, M, 0, L, YC - .02, YB + .25 - YC, '#c4beb2', .3, .5, [.25, L - .25])
    s.corn([A, B, C, D], 17.15, 1.05, .6, PI)
    # ------------------------------------------------ patio, medianeras y azotea (estimados: solo se ven en la ortofoto)
    T = [np.array(p) - s.ancla for p in ((-2049.0, 9678.9), (-2046.0, 9682.5), (-2035.3, 9697.8), (-2041.7, 9699.7), (-2044.4, 9690.8), (-2065.0, 9697.1))]
    for a, b in zip([D] + T, T + [A]):
        N = fachada(a, b); l = largo(a, b); n = int(l // 4.2); hs = [rect((i + .5) * l / n - .5, (i + .5) * l / n + .5, y, y + 1.9) for i in range(n) for y in (2.2, 7.4, 12.4)][::2] if n and b is not A else []; s.pared(N, rect(0, l, -3.6, YB), hs, '#d8c6a4')
        for q in hs: s.jambas(N, q, .2, '#d8c6a4'); s.fondo(N, q, -.18, cristal(s), VIDRIO, luz=.2)
    s.cara([np.array([p[0], 17.72, p[1]]) for p in [A, B, C, D] + T], '#c5a47b', PLANA)
    # ------------------------------------------------ cúpula de zinc con linterna
    c = np.array((-2030.8, 9698.7)) - s.ancla; up = lambda r, t, y: np.array([c[0] + r * math.cos(t), y, c[1] + r * math.sin(t)]); n = 12
    s.torno(up(0, 0, 0), [(3.55, 17.6), (3.55, 19.5)], LA, LADRILLO, n); s.torno(up(0, 0, 0), [(3.55, 19.5), (3.85, 19.6), (3.85, 19.85), (3.45, 19.95)], PI, ENLUCIDO, n)
    for k in range(n): t = 2 * math.pi * (k + .5) / n; Z = Marco(up(3.5, t, 0), (-math.sin(t), 0, math.cos(t)), (0, 1, 0), (math.cos(t), 0, math.sin(t))); Z = Z if np.cross(Z.ex, Z.ey) @ Z.ez > 0 else Marco(Z.o, -Z.ex, Z.ey, Z.ez); s.pared(Z, arco(-.55, .55, 19.9, 20.75, .5, 6), [], '#8f8a7e'); palmeta(s, Z, 0, 20.0, .85, '#9d978a', 5, .02, .12)
    s.torno(up(0, 0, 0), [(3.42 * math.cos(a), 19.9 + 3.5 * math.sin(a)) for a in np.linspace(0, 1.16, 7)], ZN, ESCAMA, 24); s.torno(up(0, 0, 0), [(1.45, 23.05), (1.6, 23.15), (1.55, 23.35), (1.3, 23.4)], '#a9aca8', LISO, 8)
    s.torno(up(0, 0, 0), [(1.25, 23.35), (1.25, 24.75)], '#5d7078', VIDRIO, 8); [s.barra(up(1.3, t, 23.3), up(1.3, t, 24.8), .13, '#8b8f8c') for t in np.arange(8) * math.pi / 4]; s.torno(up(0, 0, 0), [(1.3, 24.0), (1.34, 24.05), (1.3, 24.1)], '#8b8f8c', LISO, 8)
    s.torno(up(0, 0, 0), [(1.3, 24.7), (1.95, 24.62), (1.95, 24.8), (1.2, 25.25), (.35, 25.65), (.12, 25.8), (.1, 26.3), (.2, 26.45), (.05, 26.6), (.03, 28.0), (0, 28.02)], '#9ba09d', LISO, 8)
    s.extra['apoyo'] = [list(map(float, xz(M(c_, 0, 2)))) for c_ in (0, L)] + [list(map(float, xz(F1(u, 0, 2)))) for u in (20, 40)]

# ==================================================================== iglesia de Nuestra Señora del Rosario
@obra('launion_iglesia', 96865)
def iglesia(s):
    """Fachada escalonada color melocotón con torre ochavada, reloj y cúpula (Justo Millán, 1902). Costados y cabecera, estimados."""
    s.extra |= dict(mugre=[.78, .68, .56], foco=.8, quita=[96864])
    PA, MO, ZO, TE, CU, BL, VI, PU = '#ecc6a1', '#b5866c', '#cdc4b2', '#a98a6c', '#5e4245', '#e7ddc9', '#33454f', '#8d7350'
    A, B = (np.array(p) - s.ancla for p in ((-1786.5, 9484.7), (-1783.9, 9514.1))); W = largo(A, B); F = fachada(A, B).mover(W / 2); X = lambda u, d: F(u, 0, -d)[[0, 2]]; P3 = lambda u, d, y: F(u, y, -d); H2 = W / 2
    def ojo(M, u, v, r=.66):
        q = ovalo(u, v, r, r, 16); s.jambas(M, q, .25, PA); s.fondo(M, q, -.24, VI, VIDRIO, luz=.5); s.barrido(M, q, [(.24, 0), (.24, .09), (0, .09), (0, 0)], BL, ENLUCIDO, True)
        s.fino = True; trazo(s, M, [(u - r, v), (u + r, v)], -.2, .05, '#c9c4b8'); trazo(s, M, [(u, v - r), (u, v + r)], -.2, .05, '#c9c4b8'); s.fino = False; return q
    def saetera(M, u, v0, v1, a=.27, marco=True):
        q = arco(u - a, u + a, v0, v1, None, 6); s.jambas(M, q, .25, PA); s.fondo(M, q, -.24, VI, VIDRIO, luz=.45); marco and s.marco(M, q, .1, .05, MO)
        s.fino = True; [trazo(s, M, [(u - a, y), (u + a, y)], -.2, .035, '#c9c4b8') for y in np.arange(v0 + .4, v1 - .2, .4)]; s.fino = False; return q
    def puerta(M, u, a, v1, prof=.4):
        q = arco(u - a, u + a, -.1, v1, None, 10); s.jambas(M, q, prof, PA, suelo=False); s.fondo(M, q, -prof, PU, TABLA); s.fino = True; trazo(s, M, [(u, 0), (u, v1)], -prof + .02, .05, '#4d3d2a')
        for y in (.25, 1.5, 2.8): [s.caja(M, u + x - a * .36, u + x + a * .36, y, y + 1.05, -prof, -prof + .05, '#7f6747', TABLA, 't') for x in (-a / 2, a / 2) if y + 1.05 < v1 - a * .6]
        s.fino = False; return q
    def filete(M, p, e=.16, h=.3, w=0.0): p = p if p[0][0] < p[-1][0] else p[::-1]; s.barrido(M, p, [(.02, w), (0, w + e * .4), (-h * .45, w + e), (-h, w + e), (-h, w - .3), (0, w - .3)], MO)
    def faldon(q): s.cara(q, TE, TEJA); s.cara(q[::-1], TE, TEJA)
    # ------------------------------------------------ cuerpo central
    Z = F.mover(0, 0, .55); c1, c2 = 5.9, 2.65
    cont = [(-c1, -1.5), (c1, -1.5), (c1, 17.3), (5.15, 17.3), (5.15, 18.9), (c2, 20.0), (0, 21.4), (-c2, 20.0), (-5.15, 18.9), (-5.15, 17.3), (-c1, 17.3)]
    nicho = arco(-1.65, 1.65, 8.9, 18.5, None, 14); lat = [(sg * 4.05, a, b) for sg in (-1, 1) for a, b in ((3.0, 5.3), (7.9, 10.1), (13.7, 15.9))]; hs = [arco(u - .27, u + .27, a, b, None, 6) for u, a, b in lat]
    s.pared(Z, cont, [nicho] + hs, PA); [saetera(Z, *l) for l in lat]; N = Z.mover(0, 0, -.32); s.jambas(Z, nicho, .32, PA)
    vv = [arco(u - .42, u + .42, 8.95, 10.75, None, 6) for u in (-.72, .72)]; oj = ovalo(0, 15.0, .85, .85, 16); s.pared(N, rect(-1.7, 1.7, 8.8, 18.6), [oj] + vv, PA); ojo(N, 0, 15.0, .85); [saetera(N, u, 8.95, 10.75, .42) for u in (-.72, .72)]
    s.barrido(Z, nicho[1:] + [nicho[0]], [(.16, 0), (.16, .08), (0, .08)], MO, tapas=False)
    for sg in (-1, 1):   # pilastras del gran arco y contrafuertes de esquina
        for a, b, h, w in ((1.75, 2.6, 16.7, .16), (5.05, 5.9, 16.7, .14), (3.0, 3.25, 16.7, .07), (4.85, 5.0, 16.7, .07)): u = sorted((sg * a, sg * b)); s.caja(Z, *u, 0 if a > 3 else 7.4, h, 0, w, PA, ENLUCIDO, 'ta')
        u = sorted((sg * 1.62, sg * 6.05)); [s.caja(Z, u[0], u[1], y, y + h, 0, e, MO, ENLUCIDO, 't') for y, h, e in ((16.65, .2, .14), (16.85, .2, .24), (17.05, .25, .36))]
        s.caja(Z, *sorted((sg * 5.15, sg * 5.95)), 17.3, 18.1, -1.0, -.02, PA, ENLUCIDO, 'a'); s.caja(Z, *sorted((sg * 5.1, sg * 6.05)), 18.1, 18.3, -1.1, .08, MO, ENLUCIDO, 'a')
    filete(Z, [(5.15, 18.9), (c2, 20.0)]); filete(Z, [(-c2, 20.0), (-5.15, 18.9)]); filete(Z, [(c2 + .15, 20.0), (0, 21.4), (-c2 - .15, 20.0)], .3, .34)
    for sg in (-1, 1): s.caja(Z, *sorted((sg * (c2 - .02), sg * (c2 + .05))), 18.2, 20.0, 0, .1, MO, ENLUCIDO, 't')
    s.rejilla([[Z(u, v, 0), Z(u, v, -3.0)] for u, v in cont[3:10]], TE, ENLUCIDO, suave=False)
    for sg in (-1, 1): s.pared(Marco(Z(sg * c1, 0, -.6 if sg < 0 else 0), F.ez * (1 if sg < 0 else -1), F.ey, F.ex * sg), rect(0, .6, -1.5, 17.3), [], PA)
    # portada saliente con frontón
    Q = Z.mover(0, 0, 1.0); g = 3.85; ap = [(-g, -1.5), (g, -1.5), (g, 7.35), (0, 8.6), (-g, 7.35)]; q = arco(-1.45, 1.45, -.1, 6.2, None, 14); s.pared(Q, ap, [q], PA); puerta(Q, 0, 1.45, 6.2, .8); filete(Q, [(g + .1, 7.3), (0, 8.6), (-g - .1, 7.3)], .3, .3)
    s.barrido(Q, [(2.05 * math.cos(x), 4.75 + 2.05 * math.sin(x)) for x in np.linspace(0, math.pi, 15)], [(.12, 0), (.12, .1), (0, .1), (0, 0)], MO)
    for sg in (-1, 1): s.pared(Marco(Q(sg * g, 0, -1.0 if sg < 0 else 0), F.ez * (1 if sg < 0 else -1), F.ey, F.ex * sg), rect(0, 1.0, -1.5, 7.35), [], PA); u = sorted((sg * 1.55, sg * (g + .1))); s.caja(Q, *u, 4.65, 4.95, 0, .18, MO, ENLUCIDO, 't'); s.caja(Q, *u, -1.5, 1.65, 0, .1, ZO, ENLUCIDO, 't')
    s.cara([Q(-g, 7.4, 0), Q(0, 8.65, 0), Q(0, 8.65, -1.0), Q(-g, 7.4, -1.0)], TE, TEJA); s.cara([Q(0, 8.65, 0), Q(g, 7.4, 0), Q(g, 7.4, -1.0), Q(0, 8.65, -1.0)], TE, TEJA); s.caja(Q, 2.35, 2.95, 2.6, 3.6, 0, .04, '#4d4038', LISO, 't')
    for sg in (-1, 1): s.caja(Z, *sorted((sg * g, sg * 6.0)), -1.5, 1.65, 0, .17, ZO, ENLUCIDO, 'ta')
    # ------------------------------------------------ naves laterales escalonadas
    for sg in (-1, 1):
        o = lambda a, b: sorted((sg * a, sg * b)); pol = lambda l: [(sg * u, v) for u, v in l][::sg]
        s.pared(F, pol([(c1, -1.5), (11.3, -1.5), (11.3, 12.3), (c1, 14.0)]), [ovalo(sg * 8.2, y, .66, .66, 16) for y in (10.45, 6.35)] + [arco(sg * 8.2 - .9, sg * 8.2 + .9, -.1, 4.8, None, 10)], PA); [ojo(F, sg * 8.2, y) for y in (10.45, 6.35)]; puerta(F, sg * 8.2, .9, 4.8)
        s.pared(F, pol([(11.3, -1.5), (H2, -1.5), (H2, 9.0), (11.3, 10.0)]), [ovalo(sg * 12.75, 6.4, .66, .66, 16)], PA); ojo(F, sg * 12.75, 6.4)
        filete(F, [(sg * u, v) for u, v in ((11.3, 12.3), (c1, 14.0))][::sg], .2, .22); filete(F, [(sg * u, v) for u, v in ((H2, 9.0), (11.3, 10.0))][::sg], .2, .22)
        for a, b, h in ((10.4, 11.4, 13.0), (13.95, H2 + .12, 9.6)): s.caja(F, *o(a, b), -1.5, h, -.9, .3, '#d9c9b0', ENLUCIDO, 'a'); s.caja(F, *o(a - .1, b + .1), h, h + .18, -1.0, .4, MO, ENLUCIDO, 'a')
        for a, b in ((c1, 7.25), (9.15, 10.4), (11.4, 13.95)): s.caja(F, *o(a, b), -1.5, 1.65, 0, .1, ZO, ENLUCIDO, 'ta')
        # costados y cubiertas a un agua
        D0, D1, D2 = 24.0, 37.5, 54.0; K = fachada(X(sg * H2, 0), X(sg * H2, D0)) if sg > 0 else fachada(X(-H2, D0), X(-H2, 0)); hs = [ovalo((i + .5) * D0 / 5, 5.6, .6, .6, 14) for i in range(5)]; s.pared(K, rect(0, D0, -2, 9.0), hs, PA); [ojo(K, (i + .5) * D0 / 5, 5.6, .6) for i in range(5)]
        for i in range(1, 5): s.caja(K, i * D0 / 5 - .3, i * D0 / 5 + .3, -2, 8.3, 0, .35, PA, ENLUCIDO, 'ta')
        s.caja(K, 0, D0, 8.8, 9.05, -.1, .3, MO, ENLUCIDO, 't'); s.caja(K, 0, D0, -2, 1.4, 0, .12, ZO, ENLUCIDO, 'ta')
        for u0, v0, u1, v1, h0 in ((H2 + .3, 9.0, 11.2, 10.1, 9), (11.3, 12.3, c1, 14.1, 10)):
            q = [P3(sg * u0, .1, v0), P3(sg * u0, D0, v0), P3(sg * u1, D0, v1), P3(sg * u1, .1, v1)]; s.cara(q if sg > 0 else q[::-1], TE, TEJA)
        for u, y0, y1 in ((11.3, 9.8, 12.3), (c1 - .3, 13.8, 17.3)): K2 = fachada(X(sg * u, 0), X(sg * u, D0)) if sg > 0 else fachada(X(-u, D0), X(-u, 0)); hh = [arco((i + .5) * D0 / 5 - .4, (i + .5) * D0 / 5 + .4, 14.6, 16.4, None, 6) for i in range(5)] if y1 > 15 else []; s.pared(K2, rect(0, D0, y0, y1), hh, PA); [saetera(K2, (i + .5) * D0 / 5, 14.6, 16.4, .4, False) for i in range(5) if hh]; s.caja(K2, 0, D0, y1 - .25, y1, -.1, .25, MO, ENLUCIDO, 't')
        q = [P3(sg * 5.95, 1.5, 17.3), P3(sg * 5.95, D0, 17.3), P3(0, D0, 19.7), P3(0, 1.5, 19.7)]; s.cara(q if sg > 0 else q[::-1], TE, TEJA)
        # crucero y sacristías
        E = fachada(X(sg * H2, D0), X(sg * H2, D1)) if sg > 0 else fachada(X(-H2, D1), X(-H2, D0)); L = D1 - D0; hs = [ovalo(L / 2, 10.6, 1.1, 1.1, 18), arco(L / 2 - 3.4, L / 2 - 2.8, 3.6, 7.0, None, 6), arco(L / 2 + 2.8, L / 2 + 3.4, 3.6, 7.0, None, 6)]; s.pared(E, [(0, -2), (L, -2), (L, 14.2), (L / 2, 17.0), (0, 14.2)], hs, PA); ojo(E, L / 2, 10.6, 1.1); [saetera(E, L / 2 + x, 3.6, 7.0, .3) for x in (-3.1, 3.1)]
        filete(E, [(L, 14.2), (L / 2, 17.0), (0, 14.2)], .25, .28); [s.caja(E, a, a + .8, -2, 14.0, 0, .3, PA, ENLUCIDO, 'ta') for a in (0, L - .8)]; s.caja(E, 0, L, -2, 1.4, 0, .4, ZO, ENLUCIDO, 'ta')
        for d, w in ((D0, 0), (D1, 1)): a, b = X(sg * H2, d), X(sg * 4, d); k = (sg > 0) == (w == 0); G = fachada(b, a) if k else fachada(a, b); s.pared(G, rect(0, H2 - 4, 6, 14.2), [], PA)
        for d0, d1, k in ((D0, (D0 + D1) / 2, 0), (D1, (D0 + D1) / 2, 1)): q = [P3(sg * (H2 + .2), d0 + (-.2 if k == 0 else .2), 14.2), P3(sg * (H2 + .2), d1, 17.05), P3(0, d1, 17.05), P3(0, d0 + (-.2 if k == 0 else .2), 14.2)]; faldon(q)
        G = fachada(X(sg * H2, D1), X(sg * (H2 - .4), D2)) if sg > 0 else fachada(X(-H2 + .4, D2), X(-H2, D1)); l = D2 - D1; hs = [rect((i + .5) * l / 4 - .5, (i + .5) * l / 4 + .5, 1.6, 3.4) for i in range(4)]; s.pared(G, rect(0, l, -2.5, 5.8), hs, PA); s.caja(G, 0, l, 5.6, 5.85, -.1, .25, MO, ENLUCIDO, 't'); s.caja(G, 0, l, -2.5, 1.2, 0, .1, ZO, ENLUCIDO, 'ta')
        for h in hs: s.hueco(G, h, .25, .12, .04, BL, '#5d4a38')
    s.pared(fachada(X(H2 - .4, 54.0), X(-H2 + .4, 54.0)), rect(0, W - .8, -2.5, 5.8), [], PA); s.cara([P3(-H2, 37.4, 5.75), P3(H2, 37.4, 5.75), P3(H2 - .4, 54, 5.75), P3(-H2 + .4, 54, 5.75)][::1], '#c2a277', PLANA); s.cara([P3(-H2, 37.4, 5.75), P3(H2, 37.4, 5.75), P3(H2 - .4, 54, 5.75), P3(-H2 + .4, 54, 5.75)][::-1], '#c2a277', PLANA)
    # ábside y cúpula mayor
    ax = lambda r, t, d0: X(r * math.sin(t), d0 + r * math.cos(t)); up = lambda p, y: np.array([p[0], y, p[1]])
    Ts = np.linspace(math.pi / 2, -math.pi / 2, 6); V = [ax(5.6, t, 37.5) for t in Ts]
    for a, b in zip(V, V[1:]): s.pared(fachada(a, b), rect(0, largo(a, b), 5, 12.4), [], PA); s.tejado([up(a, 12.4), up(b, 12.4), up(X(0, 37.5), 15.2)], TE)
    C = up(X(0, (24.0 + 37.5) / 2), 0); s.torno(C, [(6.35, 14), (6.35, 19.6)], PA, ENLUCIDO, 8, math.pi / 8 + .09, 2 * math.pi + math.pi / 8 + .09); s.torno(C, [(6.35, 19.4), (6.75, 19.6), (6.75, 19.9), (6.1, 20.0)], MO, ENLUCIDO, 16)
    s.torno(C, [(6.2 * math.cos(a), 19.9 + 5.4 * math.sin(a)) for a in np.linspace(0, 1.42, 8)], '#33343f', ESCAMA, 24); s.torno(C, [(1.0, 25.1), (1.0, 26.3), (1.25, 26.4), (.7, 27.0), (.15, 27.4), (.1, 27.9), (0, 27.95)], BL, ENLUCIDO, 8); s.cruz(C + (0, 27.8, 0), 1.5, .07, eje=F.ex)
    for k in range(8): t = k * math.pi / 4 + .3; s.barrido(Marco(C, (math.cos(t), 0, math.sin(t)), (0, 1, 0), (math.sin(t), 0, -math.cos(t))), [(6.2 * math.cos(a), 19.9 + 5.4 * math.sin(a)) for a in np.linspace(.02, 1.42, 7)][::-1], [(-.1, -.12), (-.1, .12)], '#b9b2a4', LISO, tapas=False) if False else [s.barra(C + (6.24 * math.cos(a) * math.cos(t), 19.92 + 5.44 * math.sin(a), 6.24 * math.cos(a) * math.sin(t)), C + (6.24 * math.cos(b) * math.cos(t), 19.92 + 5.44 * math.sin(b), 6.24 * math.cos(b) * math.sin(t)), .2, '#aaa598', LISO, 3) for a, b in zip(np.linspace(.02, 1.4, 7), np.linspace(.02, 1.4, 7)[1:])]
    c2_ = up(X(-3.5, 44.5) if False else X(4.2, 45.5), 0); s.torno(c2_, [(3.1, 5.6), (3.1, 7.4)], PA, ENLUCIDO, 8); s.torno(c2_, [(3.2 * math.cos(a), 7.4 + 2.6 * math.sin(a)) for a in np.linspace(0, 1.5, 6)], '#33343f', ESCAMA, 16)
    # ------------------------------------------------ torre ochavada con campana y reloj
    T0 = F(0, 0, -2.35); a8 = 2.42; r8 = a8 / math.cos(math.pi / 8); lado = 2 * a8 * math.tan(math.pi / 8)
    for k in range(8):
        t = k * math.pi / 4; ez = F.ez * math.cos(t) + F.ex * math.sin(t); ex = np.cross((0, 1, 0), ez); M = Marco(T0 + ez * a8, ex, (0, 1, 0), ez); l = lado / 2; h = []
        if k % 2 == 0: h = [arco(-.6, .6, 22.6, 24.9, None, 8)]
        s.pared(M, rect(-l, l, 18.0, 27.6), h, PA)
        for q in h:
            s.jambas(M, q, .5, PA); s.marco(M, q, .12, .05, MO); s.fondo(M, q, -.9, '#241c18', LISO)
        [s.caja(M, x - .11, x + .11, 22.2, 27.3, 0, .07, PA, ENLUCIDO, 'ta') for x in (-l + .11, l - .11)]
        for y, h_, e in ((21.75, .22, .16), (27.35, .2, .1), (27.55, .2, .24), (27.75, .3, .42)): m = l + e * math.tan(math.pi / 8); s.caja(M, -m, m, y, y + h_, -.2, e, MO, ENLUCIDO, 't')
        s.caja(M, -.42, .42, 21.2, 21.5, 0, .05, MO, ENLUCIDO, 't'); s.caja(M, -.5, .5, 26.95, 27.12, 0, .05, MO, ENLUCIDO, 't')
        if k == 0: reloj(s, M.mover(0, 26.1, .03), .72, (4, 38), '#f1efe8', '#3b3634'); campana(s, M(0, 23.2, -.35), .42)
    s.torno(T0, [(2.95, 28.0), (2.72, 28.15), (2.6, 28.9), (2.15, 29.65), (1.35, 30.2), (.5, 30.5), (.3, 30.55)], CU, TEJA, 16); s.torno(T0, [(.36, 30.45), (.34, 30.7), (.12, 31.0), (.1, 31.3), (0, 31.35)], '#c9c7c0', LISO, 8); s.cruz(T0 + (0, 31.2, 0), 1.2, .06, eje=F.ex)
    # ------------------------------------------------ columna de la Virgen delante de la puerta
    V0 = F(0, -.55, 11.5); K = Marco(V0, F.ex, F.ey, F.ez); G_ = '#d8d3c8'
    s.caja(K, -1.35, 1.35, -.9, .75, -.6, .6, G_, MARMOL, 'a'); s.caja(K, -1.45, 1.45, .75, .95, -.7, .7, G_, MARMOL, 'a'); s.caja(K, -1.25, 1.25, .95, 1.0, -.5, .5, '#3f5a2c', LISO, 'a')
    s.fino = True; rr = random.Random(3); [s.torno(K(rr.uniform(-1.1, 1.1), .95, rr.uniform(-.4, .4)), [(.2, 0), (.26, .18), (.1, .42), (0, .5)], rr.choice(['#4a6a33', '#3e5b2b', '#5a7a3d']), LISO, 5) for _ in range(14)]; s.fino = False
    s.torno(K(0, .9, 0), [(.42, 0), (.42, .2), (.33, .3), (.31, 5.6), (.4, 5.7), (.42, 5.9)], '#cbc8c0', MARMOL, 12)
    s.torno(K(0, 6.8, 0), [(.36, 0), (.33, .5), (.26, 1.15), (.31, 1.55), (.27, 1.8), (.12, 1.95), (.15, 2.05), (.17, 2.2), (.12, 2.38), (0, 2.44)], '#e2dfd8', MARMOL, 10, esc=(1, .8)); s.barra(K(-.26, 8.3, .12), K(0, 8.1, .32), .14, '#e2dfd8', MARMOL, 5); s.barra(K(.26, 8.3, .12), K(0, 8.1, .32), .14, '#e2dfd8', MARMOL, 5)
    s.fino = True; s.barrido(K, ovalo(0, 9.05, .36, .36, 14), [(.02, 0), (-.02, 0)], '#8a7440', LISO, True); s.barrido(K.dentro(), ovalo(0, 9.05, .36, .36, 14), [(.02, 0), (-.02, 0)], '#8a7440', LISO, True); s.fino = False
    s.extra['apoyo'] = [list(map(float, xz(F(u, 0, 2)))) for u in (-12, 0, 12)]

# ==================================================================== Museo Minero (antiguo Liceo de Obreros)
@obra('launion_museo', 90123)
def museo(s):
    """Liceo de 1901 restaurado en 2023: alas bajas con recercados de ladrillo, portada con herramientas y ampliación de hormigón y zinc."""
    s.extra |= dict(mugre=[.8, .74, .64], foco=.7, quita=[90124, 90125])
    PA, OC, LA, HI, ZO, TE, PI, HO, ZN, CO = '#e6e0d5', '#cfa371', '#987850', '#30373c', '#b7b7b4', '#ab8c6c', '#ab9c86', '#cda98b', '#a3abb0', '#5a3223'
    N, E, S_, O = (np.array(p) - s.ancla for p in ((-2170.1, 9579.3), (-2141.4, 9595.6), (-2162.0, 9621.6), (-2186.3, 9593.7))); HC, up = 5.5, lambda p, y: np.array([p[0], y, p[1]])
    def hueco(M, u, a, y0=1.95, y1=3.6):
        q = arco(u - a, u + a, y0, y1, .14, 5); s.jambas(M, q, .28, PA); s.fondo(M, q, -.26, '#26343c', VIDRIO, luz=.4)
        for x0, x1 in ((-a, -a + .07), (a - .07, a), (-.05, .05)): plano(s, M, u + x0, u + x1, y0, y1 - .1, -.2, HI)
        for y in (y0 + .04, y1 - .45): plano(s, M, u - a, u + a, y - .04, y + .04, -.195, HI)
        s.barrido(M, [(u + a, y1 - .75), q[2]] + q[3:-1] + [q[-1], (u - a, y1 - .75)], [(.36, 0), (.36, .1), (.04, .1), (.04, 0)], LA, LADRILLO); s.caja(M, u - .22, u + .22, y1 + .3, y1 + .62, 0, .13, LA, LADRILLO, 't')
        for sg in (-1, 1): s.caja(M, *sorted((u + sg * (a + .04), u + sg * (a + .48))), y1 - 1.0, y1 - .35, 0, .12, LA, LADRILLO, 't')
        s.caja(M, u - a - .1, u + a + .1, y0 - .3, y0, 0, .16, OC, ENLUCIDO, 't'); s.caja(M, u - a - .24, u + a + .24, y0 - .52, y0 - .3, 0, .24, OC, ENLUCIDO, 't'); return q
    def ala(M, L, hs, extra=(), corte=None):
        """Fachada baja: zócalo gris, paño blanco, friso de ladrillo con dientes y canalón."""
        q = [hueco(M, u, a) for u, a in hs]; s.pared(M, rect(0, L, -1.8, 4.4), q + list(extra), PA); s.pared(M.mover(w=.05), rect(0, L, 4.35, HC), [], LA, LADRILLO); s.caja(M, 0, L, 4.35, 4.42, 0, .1, LA, LADRILLO, 'tid')
        t = [(0, L)] if corte is None else [(0, corte[0]), (corte[1], L)]
        for a, b in t:
            s.caja(M, a, b, -1.8, 1.05, 0, .07, ZO, MARMOL, 'ta'); s.caja(M, a, b, 4.98, 5.06, .05, .16, LA, LADRILLO, 'tid'); s.caja(M, a, b, 5.24, HC, .05, .3, LA, LADRILLO, 'tid'); s.fino = True
            for k in range(int((b - a) / .26)): u = a + .13 + k * .26; s.caja(M, u - .06, u + .06, 4.7, 4.98, .05, .13, LA, LADRILLO, 'tb'); s.caja(M, u - .06, u + .06, 5.06, 5.24, .05, .22, '#7f5e39', LADRILLO, 'tb')
            s.fino = False; s.caja(M, a, b, HC, HC + .13, .05, .52, '#5c5c58', LISO, 't')
    # ------------------------------------------------ fachada principal a la plaza
    L = largo(O, N); F = fachada(N, O); c = L / 2; p = rect(c - .95, c + .95, .95, 3.75); ala(F, L, [(c + sg * d, a) for sg in (-1, 1) for d, a in ((3.35, .48), (6.45, .66), (9.45, .48))], [p], (c - 2.3, c + 2.3))
    s.caja(F, c - 2.3, c - .95, -1.8, 1.05, 0, .07, ZO, MARMOL, 'ta'); s.caja(F, c + .95, c + 2.3, -1.8, 1.05, 0, .07, ZO, MARMOL, 'ta')
    s.jambas(F, p, .4, PA); s.fondo(F, p, -.38, '#b4b8c4', LISO)
    for x in (-.48, .48):
        for y0, y1 in ((1.05, 1.95), (2.05, 3.0), (3.1, 3.6)): s.caja(F, c + x - .36, c + x + .36, y0, y1, -.38, -.33, '#c3c6d0', LISO, 't')
    s.caja(F, c - .02, c + .02, .95, 3.75, -.38, -.34, '#7d818c', LISO, 't')
    CR = '#e8d9b4'; Z = F.mover(c, 0, .3); ti = arco(-.98, .98, 4.42, 5.35, .93, 10); s.pared(Z, [(-1.85, 4.1), (1.85, 4.1), (1.85, 5.2), (2.4, 5.2), (2.4, 6.05), (0, 7.35), (-2.4, 6.05), (-2.4, 5.2), (-1.85, 5.2)], [ti], CR)
    s.jambas(Z, ti, .16, OC); s.fondo(Z, ti, -.15, OC, ENLUCIDO); s.cara([Z(u, v, -.6) for u, v in [(-2.4, 5.2), (-2.4, 6.05), (0, 7.35), (2.4, 6.05), (2.4, 5.2)]], CR, ENLUCIDO)
    for a, b in (((-2.4, 6.05), (0, 7.35)), ((0, 7.35), (2.4, 6.05))): s.cara([Z(*a, .12), Z(*b, .12), Z(*b, -.6), Z(*a, -.6)], CR, ENLUCIDO); s.barrido(Z, [a, b], [(0, .12), (-.3, .12), (-.36, 0)][::1], CR); s.cara([Z(a[0], a[1], .12), Z(a[0], a[1] - .34, .12), Z(b[0], b[1] - .34, .12), Z(b[0], b[1], .12)], CR, ENLUCIDO)
    for sg in (-1, 1): s.pared(Marco(Z(sg * 2.4, 0, -.6 if sg < 0 else 0), F.ez * (1 if sg < 0 else -1), F.ey, F.ex * sg), rect(0, .6, 5.2, 6.05), [], CR); s.cara([Z(sg * 1.85, 4.1, -.3), Z(sg * 1.85, 4.1, 0), Z(sg * 1.85, 5.2, 0), Z(sg * 1.85, 5.2, -.3)][::sg], CR, ENLUCIDO)
    for sg in (-1, 1):   # ménsulas estriadas, paños de hojas y dovelas
        u = sg * 2.08
        for k in range(5): x = u + (k - 2) * .13; modillon(s, Z, x, 4.75, 5.5, .3, .09, OC if k % 2 else CR)
        s.caja(Z, u - .38, u + .38, 5.5, 5.68, 0, .34, CR, ENLUCIDO, 't')
        s.cara([Z(sg * .32, 6.45, .02), Z(sg * 1.45, 5.85, .02), Z(sg * 1.45, 5.35, .02), Z(sg * .32, 5.95, .02)][::-sg], OC, ENLUCIDO)
        for k in range(4): palmeta(s, Z, sg * (.5 + k * .27), 5.88 - k * .145, .4, CR, 3, .03, .08)
    s.caja(Z, -.17, .17, 5.55, 7.1, 0, .16, CR, ENLUCIDO, 't'); s.caja(Z, -.4, .4, 6.1, 6.24, 0, .34, CR, ENLUCIDO, 't')
    for k in range(5): modillon(s, Z, (k - 2) * .13, 5.72, 6.1, .3, .09, OC if k % 2 else CR)
    s.fino = True
    for k in range(17): a = .12 + (math.pi - .24) * k / 16; trazo(s, Z, [(1.06 * math.cos(a), 4.42 + 1.0 * math.sin(a)), (1.36 * math.cos(a), 4.42 + 1.28 * math.sin(a))], .03, .1, OC if k % 2 else '#f0e6c9')
    G = '#c9c9cc'   # compás, escuadra, pala, pico y nivel
    for q in ([(-.32, 4.5), (0, 5.2), (.32, 4.5)], [(-.2, 4.75), (.2, 4.75)], [(-.62, 4.85), (0, 4.5), (.55, 5.0)], [(-.75, 4.55), (-.35, 4.95)], [(.35, 4.6), (.7, 4.95)], [(.45, 4.78), (.82, 4.78)], [(.62, 4.78), (.5, 4.48)], [(.62, 4.78), (.76, 4.48)], [(-.86, 4.62), (-.52, 4.62)]): trazo(s, Z, q, -.08, .06, G)
    s.fino = False
    s.caja(Z, -1.6, 1.6, 3.86, 4.42, -.3, .1, CR, ENLUCIDO, 't'); s.texto(lambda x, y: Z(x, 4.0 + y, .11), 'LICEO DE OBREROS', .22, '#c4ab78', sep=1.1)
    for sg in (-1, 1): [modillon(s, Z, sg * 1.3 + (k - 1.5) * .15, 3.45, 3.86, .16, .1, OC if k % 2 else CR, -.28) for k in range(4)]
    s.caja(Z, -.42, .42, 7.0, 7.42, -.45, .16, OC, ENLUCIDO, 'a'); s.caja(Z, -.3, .3, 7.42, 7.6, -.4, .1, OC, ENLUCIDO, 'a'); s.torno(Z(0, 7.55, -.15), [(.1, 0), (.24, .12), (.3, .34), (.24, .56), (.1, .68), (0, .7)], '#d9d4c5', MARMOL, 10)
    for k in range(5):   # peldaños de mármol claro: cada uno es una U alrededor del anterior, sin caras escondidas que ensucien la oclusión
        y, h, w0, w1, c_ = .95 - k * .19, 1.25 + k * .42, (.75 + .36 * (k - 1) if k else 0), .75 + .36 * k, ('#efe9dd', '#e2dacb')[k % 2]; s.caja(F, c - h, c + h, 0, y, w0, w1, c_, MARMOL, 'ta')
        if k: [s.caja(F, a, a + .42, 0, y, 0, w0, c_, MARMOL, 'tafi' if a > c else 'tafd') for a in (c - h, c + h - .42)]
    # ------------------------------------------------ alas laterales
    def corrida(L, n, a=.42): return [((k + .5) * L / n, a) for k in range(n)]
    DN = n_(E - N); DS = n_(S_ - E); A1 = N + DN * 15.6; A2 = S_ - DS * 17.6; ala(fachada(A1, N), 15.6, corrida(15.6, 5)); ala(fachada(S_, A2), 17.6, corrida(17.6, 6)); LO = largo(S_, O); ala(fachada(O, S_), LO, corrida(LO, 12))
    def teja(a, b, da, db):
        """Dos faldones: del alero a la cumbrera y de ella al patio; da, db: ingletes de los extremos."""
        a, b = np.array(a), np.array(b); t = n_(b - a); q = np.array([t[1], -t[0]]) * -1; q = q if np.dot(q, np.mean([N, E, S_, O], 0) - a) > 0 else -q; I = lambda p, k, m: p + q * k + t * m * k
        for k0, y0, k1, y1 in ((-.45, HC + .1, 3.6, 7.3), (3.6, 7.3, 7.0, 5.7)): r = [up(I(a, k0, da), y0), up(I(b, k0, db), y0), up(I(b, k1, db), y1), up(I(a, k1, da), y1)]; s.cara(r, TE, TEJA); s.cara(r[::-1], TE, TEJA)
    teja(O, N, 1, -1); teja(N, A1, 1, 0); teja(A2, S_, 0, -1); teja(S_, O, 1, -1)
    m = lambda p, a, b: p + a * DN + b * DS; s.cara([up(p, 5.7) for p in (N, E, S_, O)][::1], '#c6c1b6', PLANA); s.cara([up(p, 5.7) for p in (N, E, S_, O)][::-1], '#c6c1b6', PLANA)
    # ------------------------------------------------ ampliación: esquina de hormigón estriado y volúmenes de zinc
    def zinc(P, y0, y1):
        """Prisma de chapa plegada; y1: altura de cada esquina."""
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]; M = fachada(a, b); l = largo(a, b); h0, h1 = y1[i], y1[(i + 1) % len(P)]; s.pared(M, [(0, y0), (l, y0), (l, h1), (0, h0)], [], ZN, LISO); s.fino = True; r = random.Random(int(l * 10)); u = .3
            while u < l: h = h0 + (h1 - h0) * u / l; s.caja(M, u - .02, u + .02, y0, h, 0, .05, '#c6ccd0', LISO, 'tab'); w = r.choice([.35, .5, .7]); u + w < l and r.random() < .45 and plano(s, M, u + .02, u + w - .02, y0, h0 + (h1 - h0) * (u + w * .5) / l - .05, .012, r.choice(['#8d959a', '#b3babe'])); u += w
            s.fino = False
        s.cara([up(p, y) for p, y in zip(P, y1)], '#8f979b', LISO); s.cara([up(p, y) for p, y in zip(P, y1)][::-1], '#8f979b', LISO); s.cara([up(p, y0) for p in P][::-1], '#7d858a', LISO)
    K1, K2 = E - DN * 12.4, E + DS * 14.8; T = 9.6; M1, M2 = fachada(E, K1), fachada(K2, E); l1, l2 = largo(K1, E), largo(E, K2)
    v1 = rect(l1 - 5.4, l1 - 3.7, 5.0, 8.2); p1, p2 = rect(l2 - 3.9, l2 - 2.0, -1.8, 7.9), rect(.3, 5.6, -1.8, 4.9); s.pared(M1, [(0, -1.8), (l1, -1.8), (l1, T - .9), (0, T)], [v1], HO); s.pared(M2, [(0, -1.8), (l2, -1.8), (l2, T), (0, T - 1.6)], [p1, p2], HO)
    for M, q, d in ((M1, v1, .5), (M2, p1, .5), (M2, p2, .9)): s.jambas(M, q, d, CO, LISO, suelo=False); s.fondo(M, q, -d, '#6b3d2a', LISO)
    plano(s, M2, l2 - 3.85, l2 - 2.05, -1.8, 3.4, -.44, '#432017'); s.caja(M2, 1.6, 4.4, -1.8, 3.0, -.9, -.8, '#4d271b', LISO, 't'); plano(s, M2, 2.98, 3.02, -1.8, 3.0, -.79, '#2c1610')
    s.fino = True
    for M, l, top, hs in ((M1, l1, lambda u: T - .9 * u / l1, [v1]), (M2, l2, lambda u: T - 1.6 + 1.6 * u / l2, [p1, p2])):   # estrías del encofrado
        for k in range(int(l / .3)):
            u = .15 + k * .3; vs = [(-1.8, top(u))]
            for q in hs:
                if q[0][0] - .05 < u < q[1][0] + .05: vs = [(a, b) for a, b in ((-1.8, q[0][1]), (q[2][1], top(u))) if b - a > .1]
            [s.cara([M(u - .05, a, 0), M(u, a, .05), M(u, b, .05), M(u - .05, b, 0)], '#dcbb9d', ENLUCIDO) or s.cara([M(u, a, .05), M(u + .05, a, 0), M(u + .05, b, 0), M(u, b, .05)], '#b8957a', ENLUCIDO) for a, b in vs]
    s.fino = False; I = E - DN * 12.4 + DS * 14.8; s.pared(fachada(I, K2), rect(0, l1, 4, T - 1.6), [], HO); s.pared(fachada(K1, I), rect(0, l2, 4, T - 1.6), [], HO); s.cara([up(p, T - 1.7) for p in (K1, E, K2, I)], '#b9b3a8', PLANA); s.cara([up(p, T - 1.7) for p in (K1, E, K2, I)][::-1], '#b9b3a8', PLANA)
    b = lambda a0, a1, b0, b1: [E - DN * a1 + DS * b0, E - DN * a1 + DS * b1, E - DN * a0 + DS * b1, E - DN * a0 + DS * b0]
    zinc(b(3.6, 17.5, 4.6, 11.8), T - 2.0, [12.6, 12.2, 13.8, 14.2]); zinc(b(9.4, 14.2, -1.3, 5.0), 4.7, [9.8, 9.8, 10.4, 10.4]); zinc(b(4.5, 11, 14.0, 19.5), 5.4, [8.2, 8.2, 8.2, 8.2])
    # entrada de acero entre el ala antigua y el hormigón
    G1 = fachada(K1, A1); lg = largo(A1, K1); g = rect(.4, lg - .4, -1.8, 4.2); s.pared(G1.mover(w=-.8), rect(0, lg, -1.8, 5.6), [g], CO, LISO); s.fondo(G1.mover(w=-.8), g, -.2, '#2b2522', LISO, luz=.3); s.caja(G1, 0, lg, 4.7, 5.7, -.8, -.1, '#d9d4c8', ENLUCIDO, 't')
    s.texto(lambda x, y: G1(lg / 2 + x, 5.05 + y, -.09), 'MUSEO MINERO', .3, '#6b6a66', sep=1.05)
    s.extra['apoyo'] = [list(map(float, xz(F(u, 0, 3)))) for u in (1, c, L - 1)]

# ==================================================================== Casa Cortés
@obra('launion_cortes', 108195)
def cortes(s):
    """Casa modernista de la calle Mayor (1906): sillares grises, azulejo bajo arcos y crestería de hierro."""
    s.extra |= dict(mugre=[.7, .68, .64], foco=.6)
    PI, SI, JU, MA, HI = '#958f89', '#77756f', '#aaa69d', '#8d6038', '#2f3335'; H = huella(108195) - s.ancla; A, B = (np.array(p) - s.ancla for p in ((-1870.0, 9674.7), (-1878.1, 9674.7))); L = largo(A, B); F = fachada(A, B); ej = [1.6, 4.13, 6.6]; Y1, YT = 4.35, 8.05
    bajos = [rect(u - a, u + a, 0, 3.3) for u, a in zip(ej, (.72, .72, .68))]; altos = [arco(u - .56, u + .56, Y1, 6.95, .16, 6) for u in ej]
    cr = lambda u: 8.45 + .32 * math.sin(math.pi * ((u - .35) / (L - .7) * 3 % 1)); us = [.35 + (L - .7) * k / 24 for k in range(25)]; bordes = [(u, cr(u) if k % 8 else 8.45) for k, u in enumerate(us)]
    s.pared(F, [(0, -1.5), (L, -1.5), (L, 8.5)] + bordes[::-1] + [(0, 8.5)], bajos + altos, SI)
    s.fino = True   # juntas claras de los sillares
    for y0, y1, n, hs in ((.85, 4.05, 10, bajos), (Y1 + .1, 6.3, 6, altos)):
        g = (y1 - y0) / n
        for j in range(n + 1):
            y = y0 + j * g; x = .3; corte = sorted((min(p[0] for p in q) - .2, max(p[0] for p in q) + .2) for q in hs if y < max(p[1] for p in q) + (.12 if hs is bajos else 0))
            for a, b in corte + [(L - .3, L)]: a - x > .1 and plano(s, F, x, a, y - .022, y + .022, .012, JU); x = b
            if j < n:
                for k in range(16):
                    u = .3 + (k + (.5 if j % 2 else 0)) * .62
                    if u < L - .3 and not any(a < u < b for a, b in corte): plano(s, F, u - .02, u + .02, y, y + g, .012, JU)
    s.fino = False
    for a, b in ((0, .3), (L - .3, L)): s.caja(F, a, b, -1.5, 8.5, 0, .09, PI, ENLUCIDO, 'ta')
    s.caja(F, 0, L, -1.5, .8, 0, .08, '#857c76', ENLUCIDO, 'ta'); s.caja(F, 0, L, 4.1, 4.32, 0, .14, PI, ENLUCIDO, 'tid')
    for k, (q, u) in enumerate(zip(bajos, ej)):
        a = q[1][0] - u; s.jambas(F, q, .3, PI); s.marco(F, q, .16, .1, PI, abierto=True); s.fondo(F, q, -.28, '#2b3338' if k < 2 else MA, VIDRIO if k < 2 else TABLA, luz=.5 if k < 2 else 0)
        if k == 2:
            for x in (-.34, .34): [s.caja(F, u + x - .24, u + x + .24, y0, y1, -.28, -.22, '#9b6b3e', TABLA, 't') for y0, y1 in ((.2, 1.1), (1.25, 2.1), (2.25, 3.0))]
            plano(s, F, u - .02, u + .02, 0, 3.3, -.2, '#5a3a1e')
        else: [plano(s, F, u + x - .03, u + x + .03, 0, 3.3, -.25, '#8c9294') for x in (-.68, 0, .68)]; plano(s, F, u - a, u + a, 2.65, 3.3, -.24, '#6e7274')
    # azulejo entre el sillar y los arcos
    az = lambda u: 7.55 + .5 * abs(math.sin(math.pi * ((u - .35) / (L - .7) * 3 % 1))) ** .8
    for a, b in zip(us, us[1:]): y0 = 7.05 if any(abs((a + b) / 2 - e) < .62 for e in ej) else 6.45; s.cara([F(a, y0, .015), F(b, y0, .015), F(b, az(b), .015), F(a, az(a), .015)], '#b48d69', LISO)
    s.fino = True
    for i in range(int((L - .7) / .2)):
        u = .46 + i * .2
        for j in range(8):
            v = 6.56 + j * .2
            if v < az(u) - .1 and not any(abs(u - e) < .85 and v < 7.45 for e in ej): s.cara([F(u - .075, v, .022), F(u, v - .075, .022), F(u + .075, v, .022), F(u, v + .075, .022)], '#4f6da0' if (i + j) % 2 else '#7d8fb0', LISO)
    s.fino = False; s.caja(F, .3, L - .3, 6.32, 6.46, 0, .1, PI, ENLUCIDO, 'tid')
    s.barrido(F, [(u, az(u)) for u in us], [(0, 0), (0, .12), (-.12, .2), (-.2, .06), (-.42, .04), (-.42, 0)], PI)
    for a, b in zip(us, us[1:]): s.cara([F(a, az(a) + .1, .05), F(b, az(b) + .1, .05), F(b, dict(bordes)[b], .05), F(a, dict(bordes)[a], .05)], PI, ENLUCIDO)
    s.barrido(F, bordes, [(.16, 0), (.12, .14), (0, .3), (-.1, .3), (-.1, -.35)], PI)
    for q, u in zip(altos, ej):
        s.jambas(F, q, .25, PI); s.fondo(F, q, -.24, '#8d9da3', VIDRIO, luz=.4); s.caja(F, u - .56, u + .56, 6.2, 6.32, -.24, -.14, MA, TABLA, 'tid')
        for x in (-.52, -.03, .03, .52): plano(s, F, u + x - .05, u + x + .05, Y1, 6.25 if abs(x) < .1 else 6.85, -.17, MA)
        plano(s, F, u - .56, u + .56, Y1, Y1 + .75, -.165, MA); s.barrido(F, q[1:] + [q[0]], [(.3, 0), (.3, .12), (.18, .16), (.06, .08), (0, .08), (0, 0)], PI); s.caja(F, u - .8, u + .8, 7.02, 7.3, 0, .14, PI, ENLUCIDO, 't')
        s.barrido(F, [(u + .95 * math.sin(x), 6.55 + .95 * math.cos(x)) for x in np.linspace(.95, -.95, 8)], [(.1, 0), (.1, .2), (-.04, .14), (-.04, 0)], PI)
        palmeta(s, F, u, 7.3, .5, PI, 5, .16, .14)
        for sg in (-1, 1): s.torno(F(u + sg * .88, 6.95, .08), [(.03, 0), (.13, .1), (.13, .22), (.04, .34)], PI, ENLUCIDO, 6); palmeta(s, F, u + sg * .88, 7.18, .28, PI, 3, .08, .1)
        s.caja(F, u - .98, u + .98, Y1 - .1, Y1 + .06, 0, .55, PI, ENLUCIDO, 't'); s.caja(F, u - .88, u + .88, Y1 - .22, Y1 - .1, 0, .45, PI, ENLUCIDO, 't'); Z = F.mover(u, Y1 + .06, .5); barandal(s, Z, .92, .98, .48, HI, .12)
        s.fino = True; [trazo(s, Z, [(x - .09, .2), (x, .32), (x + .09, .2), (x, .08), (x - .09, .2)], .02, .022, HI) for x in np.linspace(-.78, .78, 7)]; s.fino = False
    for k in range(4):   # remates de los machones con la planta en relieve
        u = .35 + (L - .7) * k / 3; s.caja(F, u - .32, u + .32, 8.1, 8.85, -.35, .2, PI, ENLUCIDO, 'a'); s.barrido(F, [(u + .36 * math.cos(t), 8.82 + .3 * math.sin(t)) for t in np.linspace(0, math.pi, 9)], [(0, -.35), (.08, -.35), (.08, .3), (-.06, .3), (-.06, .2)], PI); s.cara([F(u + .36 * math.cos(t), 8.82 + .3 * math.sin(t), .2) for t in np.linspace(0, math.pi, 9)], PI, ENLUCIDO)
        palmeta(s, F, u, 8.35, .62, '#b3a69b', 7, .21, .1); palmeta(s, F, u, 7.85, .5, '#b3a69b', 5, .12, .16); s.torno(F(u, 7.45, .1), [(0, 0), (.1, .15), (.14, .35), (.05, .5)], '#b3a69b', ENLUCIDO, 6)
    f = True; s.fino = True   # crestería de hierro
    for k in range(3):
        a, b = .35 + (L - .7) * k / 3 + .38, .35 + (L - .7) * (k + 1) / 3 - .38; y = lambda u: 8.95 + .32 * math.sin(math.pi * (u - a) / (b - a)); q = np.linspace(a, b, 9)
        for h in (0, .3): trazo(s, F, [(u, y(u) - .02 + h) for u in q], .05, .03, HI); trazo(s, F.dentro(), [(-u, y(u) - .02 + h) for u in q], .05, .03, HI)
        for u in np.linspace(a + .1, b - .1, 7): trazo(s, F, [(u + .13 * math.cos(t), y(u) + .14 + .13 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 7)], .05, .022, HI)
    s.fino = False
    n = len(H); rev = sum(H[i][0] * H[(i + 1) % n][1] - H[(i + 1) % n][0] * H[i][1] for i in range(n)) > 0; Q = H[::-1] if rev else H
    for i in range(n):
        a, b = Q[i], Q[(i + 1) % n]
        if largo(a, A) + largo(b, B) > .5: s.pared(fachada(a, b), rect(0, largo(a, b), -1.5, 8.3), [], '#cbb999')
    s.cara([np.array([p[0], 8.2, p[1]]) for p in Q], '#b08a62', PLANA); s.cara([np.array([p[0], 8.2, p[1]]) for p in Q][::-1], '#b08a62', PLANA)
    s.extra['apoyo'] = [list(map(float, xz(F(u, 0, 1.5)))) for u in (1, L - 1)]

# ==================================================================== monumento al Minero, en la plaza de Joaquín Costa
@obra('launion_minero', 318)
def minero(s):
    """Estatua de bronce sobre pedestal rosado (Esteban Bernal), con la rueda detrás. Mira a la calle Mayor."""
    del s.extra['edificio']; s.ancla = np.array([-1815.6, 9700.3]); BR, RO, B2 = '#4a4940', '#b08a7c', '#38372f'; s.extra |= dict(mugre=[.7, .66, .6], foco=.5)
    M = Marco((0, 0, 0), (-1, 0, 0), (0, 1, 0), (0, 0, -1)); C = np.zeros(3)
    s.torno(C, [(2.3, -.6), (2.3, .3), (2.05, .32), (2.0, .22)], '#b5aa9c', ENLUCIDO, 8); s.torno(C, [(2.05, .22), (0, .3)], '#56702f', LISO, 8)
    s.caja(M, -1.0, 1.0, 0, .9, -.8, .8, RO, SILLAR, 'a'); s.caja(M, -.8, .8, .9, 1.5, -.65, .65, RO, SILLAR, 'a'); s.caja(M, -.55, .55, 1.5, 2.3, -.5, .5, RO, SILLAR, 'a'); s.caja(M, -.62, .62, 2.3, 2.42, -.56, .56, RO, SILLAR); s.texto(lambda x, y: M(x, 1.95 + y, .51), 'LA UNIÓN', .13, '#4d3a33'); s.texto(lambda x, y: M(x, 1.7 + y, .51), 'AL MINERO', .13, '#4d3a33')
    s.fino = True; r = random.Random(4)
    for k in range(5):
        a = k * 1.256 + .5; o = np.array([1.45 * math.cos(a), .25, 1.45 * math.sin(a)])
        for j in range(9): b = j * .7 + r.uniform(-.2, .2); d = np.array([math.cos(b), 0, math.sin(b)]); s.barra(o, o + d * .3 + (0, .35, 0), .05, '#4d6b3a', g2=.035, lados=3); s.barra(o + d * .3 + (0, .35, 0), o + d * .55 + (0, .22, 0), .035, '#5a7a45', g2=.01, lados=3)
    s.fino = False; y = 2.42
    for sg in (-1, 1): s.torno(M(sg * .15, y, .02), [(.13, 0), (.13, .16), (.1, .3), (.115, .5), (.1, .62), (.14, .95), (.15, 1.1)], BR, LISO, 8); s.caja(M, sg * .15 - .09, sg * .15 + .09, y, y + .13, .05, .28, BR, LISO, 'a')
    s.torno(M(0, y, 0), [(.26, 1.0), (.25, 1.2), (.22, 1.3), (.27, 1.6), (.31, 1.82), (.26, 1.94), (.1, 2.0), (.09, 2.1)], BR, LISO, 10, esc=(1, .7)); s.torno(M(0, y + 2.06, .02), [(.05, 0), (.12, .06), (.14, .17), (.13, .27), (.07, .35), (0, .37)], BR, LISO, 10); s.torno(M(0, y + 2.27, .02), [(.18, 0), (.16, .04), (.13, .13), (0, .17)], B2, LISO, 10)
    for sg, h, e in ((-1, (.42, 1.45, .1), (.3, 1.15, .32)), (1, (.44, 1.42, .05), (.42, 1.05, .22))): a, b, c = M(sg * .29, y + 1.83, 0), M(sg * h[0], y + h[1], h[2]), M(sg * e[0], y + e[1], e[2]); s.barra(a, b, .17, BR, g2=.13, lados=6); s.barra(b, c, .13, BR, g2=.1, lados=6); s.torno(c - (0, .06, 0), [(.03, 0), (.07, .05), (.05, .13), (0, .15)], BR, LISO, 6)
    s.barra(M(-.3, y + .75, .32), M(-.28, y + 1.55, .34), .05, B2, lados=5); s.barra(M(.42, y, .3), M(.42, y + 1.35, .2), .055, B2, lados=5); s.barra(M(.22, y + 1.35, .2), M(.66, y + 1.28, .2), .07, B2, g2=.04, lados=5)
    R = M.mover(.25, y + .55, -.32)
    for a, b in ((.55, .42),): [s.barrido(q, ovalo(0, 0, a, a, 18), [(.05, -.06), (.05, .06), (-.08, .06), (-.08, -.06)], B2, LISO, True) for q in (R,)]
    for k in range(6): a = k * math.pi / 3; s.barra(R(0, 0, 0), R(.5 * math.cos(a), .5 * math.sin(a), 0), .06, B2)
    s.extra['apoyo'] = [[0.0, 0.0]]

# ==================================================================== bancos y maceteros blancos de la plaza del Liceo
@obra('launion_liceo', 89848)
def liceo(s):
    """Mobiliario de la reforma de 2024: cinco bancos corridos y cinco maceteros de hormigón blanco, contados en la foto municipal."""
    s.extra.pop('edificio', None); s.ancla = np.array([-2200.0, 9570.0]); s.extra |= dict(mugre=[.8, .78, .74], foco=.4)
    t = n_(np.array([22.8, 13.0])); q = np.array([-t[1], t[0]]); r = random.Random(7); alto = lambda p: .13 + .0355 * float((np.array(p) - s.ancla) @ t)   # la plaza sube un 3,5 % hacia el museo
    def caja(p, a, b, h):
        M = Marco((p[0] - s.ancla[0], alto(p), p[1] - s.ancla[1]), (t[0], 0, t[1]), (0, 1, 0), (q[0], 0, q[1])); s.caja(M, -a, a, -.5, h, -b, b, '#e4e3df', LISO); return M
    o = np.array([-2207.6, 9560.6])
    for k, (a, b) in enumerate(((2.4, 3.6), (6.6, 3.4), (11.0, 3.2), (14.2, 3.6), (17.0, 4.6))):
        M = caja(o + t * a + q * b, 1.15, .32, .4); [s.caja(M, -1.15, 1.15, .4, .45, x - .06, x + .06, '#9a6238', TABLA) for x in (-.24, -.08, .08, .24)]
        if k > 2: [s.caja(M, -1.15, 1.15, y, y + .13, .24, .29, '#9a6238', TABLA, 'idabft') for y in (.6, .78)]
    for a, b in ((4.6, 1.5), (8.4, 1.4), (12.0, 1.3), (15.6, 1.2), (19.2, 1.6)):
        p = o + t * a + q * b; M = caja(p, .36, .36, .55); s.cara([M(-.3, .56, .3), M(.3, .56, .3), M(.3, .56, -.3), M(-.3, .56, -.3)], '#4a3a2c', LISO)
        for j in range(7): x = r.uniform(0, 6.28); d = np.array([math.cos(x), 0, math.sin(x)]); s.barra(M(0, .5, 0), M(0, .5, 0) + d * .16 + (0, r.uniform(.4, .75), 0), .05, r.choice(['#4e6440', '#5d7449']), g2=.01, lados=3)
    s.extra['apoyo'] = [[0.0, 0.0]]
