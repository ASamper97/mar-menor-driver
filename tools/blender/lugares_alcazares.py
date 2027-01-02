"""Los Alcázares. Referencia: fotos de la web municipal (losalcazares.es) y ortofoto PNOA; URL y fechas en docs/pueblos/alcazares.md."""
from lugares import *

def menudo(s):
    """Lo que dibuja la función va a la parte fina del modelo, que solo se pinta de cerca."""
    def d(f):
        def g(*a, **k): v, s.fino = s.fino, True; f(*a, **k); s.fino = v
        return g
    return d

def prisma(s, M, q, w0, w1, t, capa=ENLUCIDO, tapa=None):
    """Contorno (antihorario) del plano del marco extruido de w0 a w1, con su tapa delantera."""
    s.fondo(M, q, w1, tapa or t, capa); s.jambas(M.mover(w=w1), q[::-1], w1 - w0, t, capa)

def letras(s, M, t, alto, fondo, tinte, capa=ENLUCIDO, fino=True):
    """Letras corpóreas centradas en el origen del marco."""
    c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = alto / .7; c.resolution_u = 1; c.align_x = 'CENTER'; c.extrude = fondo / 2; c.offset = .03 * alto; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o)
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); f, s.fino = s.fino, fino
    for p in me.polygons:
        v = [me.vertices[i].co for i in p.vertices]; n = p.normal; k = 1 + (s.rnd.random() - .5) * .12; col = tuple(min(255, int(x * k)) for x in hexa(tinte)); q = [M(a.x, a.y, a.z) for a in v]
        if np.cross(q[1] - q[0], q[2] - q[0]) @ (M.ex * n.x + M.ey * n.y + M.ez * n.z) < 0: q.reverse()
        s.cara(q, col, capa)
    s.fino = f; bpy.data.objects.remove(o)

def rejo(s, M, u0, u1, v0, v1, w, nu, nv, cols, junta='#23362f', luz=.04, g=.03, sal=.06, dentro=None):
    """Muro cortina: vidrios sueltos de varios tonos y retícula. dentro(u, v): dónde hay vidrio."""
    du, dv = (u1 - u0) / nu, (v1 - v0) / nv
    for i in range(nu):
        for j in range(nv):
            u, v = u0 + i * du, v0 + j * dv
            if dentro and not dentro(u + du / 2, v + dv / 2): continue
            s.cara([M(u, v, w), M(u + du, v, w), M(u + du, v + dv, w), M(u, v + dv, w)], s.rnd.choice(cols), VIDRIO, luz=.28 if s.rnd.random() < .16 else luz)
    f, s.fino = s.fino, True
    for i in range(nu + 1):
        u = u0 + i * du; s.caja(M, u - g, u + g, v0, v1, w, w + sal, junta, LISO, 'tab')
    for j in range(nv + 1): v = v0 + j * dv; s.caja(M, u0, u1, v - g, v + g, w, w + sal * .8, junta, LISO, 'tid')
    s.fino = f

@obra('alcazares', 57051)
def los_alcazares(s):
    """Casa Consistorial: fachada curva a la plaza (este) y muro cortina con marquesina a la avenida (oeste)."""
    H = huella(57051) - s.ancla; RO, PI, CO, BL, MA = '#d07a62', '#e2d2b0', '#e9cdb0', '#eee7d8', '#70492a'; s.extra |= dict(mugre=[.82, .75, .66], foco=.9, quita=[57052, 57053, 57055])
    B0, HC, HA, HT = 1.55, 8.7, 15.4, 18.3
    def paño(a, b, vanos, corto=False):   # corto: caras traseras, sin tondos
        M = fachada(a, b); L = largo(a, b); q1 = [rect(u - .72, u + .72, 2.35, 4.0) for u in vanos]; q2 = [arco(u - .68, u + .68, 6.45, 7.9, .3, 4) for u in vanos]; q3 = [rect(u - .62, u + .62, 9.15, 11.35) for u in vanos]; q4 = [rect(u - .62, u + .62, 12.9, 14.25) for u in vanos]; q0 = [] if corto else [rect(u - .75, u + .75, .3, 1.05) for u in vanos]
        s.pared(M, rect(0, L, -1.5, HC), q0 + q1 + q2, PI, SILLAR); s.pared(M, rect(0, L, HC, HA), q3 + q4, RO)
        @menudo(s)
        def carp(a, b, y0, y1, u, tr):
            for x0, x1, z0, z1 in [(a, a + .07, y0, y1), (b - .07, b, y0, y1), (u - .05, u + .05, y0, y1), (a, b, y0, y0 + .08)] + [(a, b, y0 + (y1 - y0) * t - .03, y0 + (y1 - y0) * t + .03) for t in tr]: s.fondo(M, rect(x0, x1, z0, z1), -.17, MA, LISO)
        def hu(q, m, sal, tr):
            if not corto and m > .15: return s.hueco(M, q, .22, m, sal, BL, MA, 2, tr)
            s.jambas(M, q, .22, BL); s.marco(M, q, m, sal, BL, ENLUCIDO); s.fondo(M, q, -.2, cristal(s), VIDRIO, luz=.4); a, b, y0, y1 = q[0][0], q[1][0], q[0][1], max(p[1] for p in q); u = (a + b) / 2; carp(a, b, y0, y1, u, tr)   # carpintería plana
        for q in q1 + q2 + q4: hu(q, .13, .04, (.5,))
        for q in q3: hu(q, .16, .05, (.3, .75)); u = (q[0][0] + q[1][0]) / 2; s.cara([M(u - .85, 11.52, .05), M(u + .85, 11.52, .05), M(u, 11.8, .05)], BL, ENLUCIDO); s.reja(M, u - .6, u + .6, 9.2, 10.15, -.06, tinte='#2c2a28')
        for q in q0: s.jambas(M, q, .2, PI, SILLAR); s.fondo(M, q, -.19, '#3b3328', LISO)
        for u in vanos:  # entrepaño blanco con tondo y recuadros bajo las ventanas
            s.fondo(M, rect(u - .7, u + .7, 4.45, 6.2), .03, BL, ENLUCIDO); s.fino = True; s.barrido(M, rect(u - .7, u + .7, 4.45, 6.2), [(0, 0), (0, .03)], BL, ENLUCIDO, True); s.barrido(M, ovalo(u, 5.35, .46, .46, 11 if not corto else 8), [(.06, .03), (0, .07), (-.06, .03)], '#d8d2c4', ENLUCIDO, True)
            s.caja(M, u - .07, u + .07, HC - .75, HC - .5, 0, .16, '#2b2b2b', LISO, 't'); s.fino = False; s.caja(M, u - .72, u + .72, 1.72, 2.12, 0, .03, BL, ENLUCIDO, 't')
        return M
    alas = [((H[19], H[20]), [2.1 + 4.05 * k for k in range(5)][::-1]), ((H[4], H[5]), [2.1 + 4.05 * k for k in range(5)])]
    for (a, b), v in alas: L = largo(a, b); paño(a, b, [L - x for x in v] if a is H[19] else v, True)
    for a, b, v in ((H[17], H[18], [4.9, 10.2, 15.6, 21.2]), (H[6], H[7], [3.7, 9.3, 14.7, 20.0]), (H[18], H[19], [3.0, 8.4, 13.9]), (H[5], H[6], [2.8, 8.3, 13.8])): paño(a, b, v, largo(a, b) < 18)
    pts = [H[17], H[18], H[19], H[20]]; pts2 = [H[4], H[5], H[6], H[7]]
    for p in (pts, pts2):
        s.zoc(p, B0, '#b98062', LADRILLO, .08); s.corn(p, HC - .12, .14, .26, BL); s.corn(p, HA - .55, .7, .62, '#d9cdb6', perfil=[(0, 0), (.15, .05), (.18, .3), (.45, .38), (.5, .6), (.95, .7), (1, .95), (0, 1)])
        r = [np.array([*q]) for q in p]; e = []
        for i, q in enumerate(r):
            d = []; [d.append(fachada(r[j], r[j + 1]).ez[[0, 2]]) for j in (i - 1, i) if 0 <= j < 3]; v = sum(d); e.append(q + v * .72 / (max(.5, (v @ d[0]))))
        ce = (r[0] + r[1] + r[2] + r[3]) / 4; la = n_((r[2] + r[1]) / 2 - (r[3] + r[0]) / 2) if largo(r[0], r[1]) > largo(r[1], r[2]) else n_((r[1] + r[2] - r[0] - r[3]) / 2)
        up = lambda q, h: np.array([q[0], h, q[1]]); c1, c2 = ce + la * 2.5, ce - la * 2.5; E4 = [up(q, HA + .08) for q in e]; R1, R2 = up(c1, HA + 2.6), up(c2, HA + 2.6)
        for i in range(4):
            a, b = E4[i], E4[(i + 1) % 4]; f = lambda q: R1 if np.linalg.norm(q - R1) < np.linalg.norm(q - R2) else R2; q = [a, b, f(b)] + ([f(a)] if f(a) is not f(b) else []); s.tejado(q, '#a5684a'); i < 3 and s.alero(a, b, (up(ce, 0) - (a + b) / 2) * (1, 0, 1), '#a5684a', caida=.3, paso=.52, r=.13)
    # ------------------------------------------------ cuerpo central: dos tambores, paño con arco y muros cortina
    a, b = H[19] * 0 + H[20], H[4]; F = fachada(a, b); W = largo(a, b); c = W / 2; zc = .9; X = lambda u, w: F(u, 0, w)[[0, 2]]
    cur = [X(c + 6.2 * math.sin(t) * 1.17, zc - 2.6 * (1 - math.cos(t)) * 1.6) for t in np.linspace(-1.25, 1.25, 13)]; tam_ = cur; cur = [X(-.7, -.6)] + cur + [X(W + .7, -.6)]
    uA, uB = ((F.ex @ (np.array([p[0], 0, p[1]]) - F.o)) for p in (tam_[2], tam_[-3])); zA = F.ez @ (np.array([tam_[2][0], 0, tam_[2][1]]) - F.o)
    s.pared(fachada(X(uB, -5.5), X(uA, -5.5)), rect(0, uB - uA, HA - .5, HT), [], CO); s.pared(fachada(tam_[-3], X(uB, -5.5)), rect(0, 5.5 + zA, HA - .5, HT), [], CO); s.pared(fachada(X(uA, -5.5), tam_[2]), rect(0, 5.5 + zA, HA - .5, HT), [], CO); s.cara([(p[0], HT - .35, p[1]) for p in (X(uA, -5.5), tam_[2], tam_[-3], X(uB, -5.5))][::-1], '#8b8478', LISO); s.cara([(p[0], HA, p[1]) for p in (H[20], H[4], H[7], H[17])], '#8b8478', LISO)
    for p, q in zip(cur, cur[1:]):
        M = fachada(p, q); L = largo(p, q); u = (F.ex @ (M(L / 2, 0) - F.o)) - c
        if abs(u) < 4.9 and abs(u) > 2.6:  # muro cortina verde
            s.pared(M, rect(0, L, -1.5, 1.6), [], CO); s.pared(M, rect(0, L, 14.6, HT), [], CO)
            for k in range(9):
                y0, y1 = 1.6 + k * 1.445, 1.6 + (k + 1) * 1.445
                for j in range(2): s.cara([M(L * j / 2, y0, -.12), M(L * (j + 1) / 2, y0, -.12), M(L * (j + 1) / 2, y1, -.12), M(L * j / 2, y1, -.12)], s.rnd.choice(['#1d4a40', '#225548', '#1a4139', '#2a5f52']), VIDRIO, luz=.25 if s.rnd.random() < .2 else .03)
                s.caja(M, 0, L, y0 - .03, y0 + .03, -.12, -.05, '#23362f', LISO, 'tid')
            for u_ in (0, L / 2): s.caja(M, u_ - .03, u_ + .03, 1.6, 14.6, -.12, -.04, '#23362f', LISO, 'tab')
            s.caja(M, 0, L, 14.6, 14.85, -.12, .12, BL, ENLUCIDO, 't'); s.caja(M, 0, L, 1.35, 1.6, -.12, .12, BL, ENLUCIDO, 't')
        else: s.pared(M, rect(0, L, HT - 2.4 if abs(u) < 2.2 else -1.5, HT if abs(u) < uB - c else HA + .7), [], CO)
    s.barrido(SUELO(HT - .02), [(p[0], -p[1]) for p in tam_[2:-2]], [(0, 0), (.1, .04), (.1, .28), (-.35, .28), (-.35, -.4)], BL); s.cara([(p[0], HT - .35, p[1]) for p in tam_[2:-2]], '#8b8478', LISO)
    s.zoc(cur, 1.45, '#d9b496', ENLUCIDO, .06)
    P = F.mover(c, 0, zc + .55); w = 2.55; ah = arco(-1.95, 1.95, 1.3, HT - 1.75, n=16); pr = arco(-1.0, 1.0, 1.3, 4.35, .55, 8); vs = [rect(-.42, .42, 8.9, 11.0), rect(-.42, .42, 12.2, 14.2), arco(-.45, .45, 6.25, 7.5, .35, 6)]
    fr = [(-w, -1.5), (w, -1.5), (w, HT - .45)] + [(w * math.cos(t), HT - .45 + .75 * math.sin(t)) for t in np.linspace(.35, math.pi - .35, 9)] + [(-w, HT - .45)]
    s.pared(P, fr, [ah], CO); s.jambas(P, ah, .4, CO, suelo=False); s.marco(P, ah, .16, .06, BL, abierto=True); s.barrido(P, [(w, -1.5), (w, HT - .45)] + fr[3:-1] + [(-w, HT - .45), (-w, -1.5)], [(0, -1.2), (0, .05), (-.14, .05), (-.14, 0)], CO)
    I = P.mover(w=-.4); s.pared(I, ah, [pr] + vs, CO)
    for q in vs: s.hueco(I, q, .2, .0, 0, CO, '#2d5c4e', 2, (.25, .5, .75))
    s.jambas(I, pr, .45, CO, suelo=False); s.fondo(I, pr, -.42, '#17120f', VIDRIO, luz=.4); s.reja(I, -.97, .97, 1.35, 3.8, -.3, '#241d18', .16, .025, horiz=(2.6,)); reloj(s, I.mover(0, HT - 3.15, .03), .55, (12, 29), '#eceae2', '#3a3a38')
    s.torno(P(0, HT + .28, -.2), [(.22, 0), (.16, .12), (.05, .2), (0, .5)], BL, ENLUCIDO, 8)
    for sg in (-1, 1): s.caja(F, c + sg * 5.35 - .55, c + sg * 5.35 + .55, 12.6, 14.1, .1 - 1.3, .35 - 1.0, CO, ENLUCIDO, 't')
    # marquesina circular rotulada sobre dos columnas amarillas, y escalinata
    R = 2.45; am = np.linspace(math.pi, 0, 17); arc = lambda r, y: [P(r * math.cos(t), y, r * math.sin(t) * .95 - .1) for t in am]
    s.rejilla([[p, q] for p, q in zip(arc(R, 5.1), arc(R, 6.6))], '#d58a72', ENLUCIDO); s.cara(arc(R, 6.6), '#c9bfae', ENLUCIDO); s.cara(arc(R, 5.1)[::-1], CO, ENLUCIDO)
    for y in (5.05, 6.55): s.rejilla([[a_, b_, c_] for a_, b_, c_ in zip(arc(R, y), arc(R + .07, y + .02), arc(R + .07, y + .12))], BL, ENLUCIDO); s.cara(arc(R + .07, y + .12), BL, ENLUCIDO)
    def enarco(y0): return lambda x, y: P((R + .03) * math.sin(x / R), y0 + y, (R + .03) * math.cos(x / R) * .95 - .1)
    s.texto(enarco(5.95), 'CASA CONSISTORIAL', .36, '#2a2420'); s.texto(enarco(5.42), 'AÑO MMIV', .3, '#2a2420')
    for sg in (-1, 1): p = P(sg * 1.55, 0, 1.55); s.torno(p, [(.46, 1.3), (.46, 1.42), (.38, 1.5), (.38, 5.1)], '#e0b23c', ENLUCIDO, 12)
    nE = 8; s.fino = True
    for k in range(nE):
        y = 1.3 - k * 1.3 / nE; r = 3.0 + k * .34; q = [P(r * 1.32 * math.cos(t), 0, r * math.sin(t) * .9 - .4) for t in np.linspace(math.pi, 0, 13)]
        s.rejilla([[p + (0, y - 1.3 / nE - .02, 0), p + (0, y, 0)] for p in q], '#a98672', ENLUCIDO); s.cara([p + (0, y, 0) for p in q], '#c2a28e', MARMOL)
    s.fino = False
    # cubiertas metálicas a los lados del remate
    for sg in (-1, 1):
        q = [[F(c + sg * (1.9 + 2.7 * t), HT + .2 + 1.05 * math.cos(t * 1.45), z) for z in ((-1.2, -4.2) if sg > 0 else (-4.2, -1.2))] for t in np.linspace(0, 1, 7)]; s.rejilla(q[::-1] if sg > 0 else q[::-1], '#4a4750', LISO); s.rejilla([x[::-1] for x in (q[::-1])], '#4a4750', LISO)
        for a_, b_ in zip(q, q[1:]): s.barra(a_[0], b_[0], .07, '#5b5866'); s.barra(a_[0], a_[1], .05, '#5b5866')
        s.fino, f = True, s.fino; [s.barra(x[0], x[0] * (1, 0, 1) + (0, HT, 0), .045, '#5b5866') for x in q]; s.fino = f
    # banderas
    for k, col in enumerate((('#8f1f2c',) * 3, ('#a3222c', '#e0b325', '#a3222c'), ('#4f9ac0', '#e6e6e2', '#4f9ac0'))):
        o = P(-1.15 + 1.15 * k, 6.6, 1.0); t = o + P.ey * 1.9 + P.ez * .75; s.barra(o, t, .035, '#d6d6d2'); d = P.ex * .42 - P.ey * .5
        for j in range(3):
            g = [[t + d * (i / 4) + (P.ey * -1) * (.95 * (j + z) / 3) + P.ez * .06 * math.sin(i * 1.7 + k) for z in (1, 0)] for i in range(5)]; s.rejilla(g, col[j], LISO); s.rejilla([x[::-1] for x in g], col[j], LISO)
    # ------------------------------------------------ fachada a la avenida: muro cortina verde, nicho del reloj y marquesina curva
    WB = 15.6; d = n_(np.array([H[17] - H[7]]).sum(0)); d3 = np.array([d[0], 0, d[1]]); no = np.cross(d3, (0, 1, 0)); mi = (H[7] + H[17]) / 2; o = np.array([mi[0], 0, mi[1]]) - d3 * WB / 2 + no * 1.0; A = Marco(o, d3, (0, 1, 0), no); c = WB / 2; CR = '#ecdfc6'; ME = '#dcab8c'
    VE = ['#2f8a86', '#2a7a7a', '#3a9a90', '#46aa98', '#286c70']; T1, T2 = 17.35, 18.0
    rejo(s, A, .4, WB - .4, 1.3, T1, 0, 14, 16, VE); rejo(s, A, 3.1, WB - 3.1, T1, T2, 0, 9, 1, VE)
    s.pared(A, rect(.4, WB - .4, -1.5, 1.3), [], CR); bomba = [(c + 2.7 * math.cos(t), T2 + .75 * math.sin(t)) for t in np.linspace(0, math.pi, 11)]; s.fondo(A, bomba, 0, VE[1], VIDRIO, luz=.05)
    for sg in (0, 1): q = (0, .4) if not sg else (WB - .4, WB); s.caja(A, *q, -1.5, T1 + .3, -3.4, .3, CR, ENLUCIDO, 't')
    for sg in (-1, 1):
        x = lambda k: sorted((c + sg * k[0], c + sg * k[1])); s.caja(A, *x((c - 2.75, c)), T1, T1 + .3, -3, .3, CR, ENLUCIDO, 't'); s.caja(A, *x((c - 3.25, c - 2.7)), 13.55, T2 + .3, -.02, .34, CR, ENLUCIDO, 't')
        s.caja(A, *x((2.0, c - 2.7)), 13.55, 14.05, -.02, .34, CR, ENLUCIDO, 't'); s.caja(A, *x((2.7, c - 2.7)), T2, T2 + .3, -3, .34, CR, ENLUCIDO, 't'); s.caja(A, *x((c - 2.6, c - 1.2)), T1 + .3, T1 + .85, -1.6, -.5, RO, ENLUCIDO, 'a')
    s.barrido(A, [(c + 2.7 * math.cos(t), T2 + .75 * math.sin(t)) for t in np.linspace(0, math.pi, 15)], [(0, -3), (0, .34), (.3, .34), (.3, -3)], CR); s.caja(A, c - .5, c + .5, T2 + 1.0, T2 + 1.18, -.4, .4, CR)
    ni = arco(c - 2.05, c + 2.05, 1.3, 16.35, n=16); ve1, ve2, pu = rect(c - .62, c + .62, 11.2, 13.35), rect(c - .85, c + .85, 5.0, 7.1), arco(c - 1.35, c + 1.35, 1.35, 4.4, .55, 8)
    N = A.mover(w=.2); s.pared(N, ni, [ve1, ve2, pu], ME); s.barrido(A, ni[2:], [(.0, 0), (.0, .42), (-.42, .42), (-.42, .2)][::-1], CR)
    for q in (ve1, ve2): s.jambas(N, q, .3, ME); rejo(s, N, q[0][0], q[1][0], q[0][1], q[2][1], -.28, 3, 5, VE)
    s.jambas(N, pu, .5, ME, suelo=False); s.fondo(N, pu, -.45, '#17130f', VIDRIO, luz=.5); s.reja(N, c - 1.33, c + 1.33, 1.4, 3.85, -.3, '#241d18', .16, .025, horiz=(2.6,)); reloj(s, N.mover(c, 14.75, .03), .66, (7, 41), '#eef0ee', '#2c3138')
    # marquesina
    hc, fl = 6.7, 4.5; R_ = (hc * hc + fl * fl) / (2 * fl); a0 = math.asin(hc / R_); cen = lambda t, r, y: A(c + r * math.sin(t), y, .1 + fl - R_ + r * math.cos(t)); ts = np.linspace(-a0, a0, 19); y0, y1 = 7.25, 8.85
    s.rejilla([[cen(t, R_, y0), cen(t, R_, y1)] for t in ts], RO, ENLUCIDO); s.cara([cen(t, R_, y1) for t in ts], '#b9aa98', LISO); s.cara([cen(t, R_, y0 + .02) for t in ts][::-1], '#e6d8c2', ENLUCIDO)
    for y in (y0 - .06, y1 - .06): s.rejilla([[cen(t, R_, y), cen(t, R_ + .09, y), cen(t, R_ + .09, y + .14), cen(t, R_, y + .14)] for t in ts], CR, ENLUCIDO)
    s.texto(lambda x, y: cen(x / R_, R_ + .04, 8.02 + y), 'CASA CONSISTORIAL', .56, '#3a2a24', sep=1.12); s.texto(lambda x, y: cen(x / R_, R_ + .04, 7.45 + y), 'AÑO MMIV', .34, '#3a2a24', sep=1.1)
    for t in (-.83, -.55, -.23, .23, .55, .83): p = cen(t, R_ - .6, 0); s.torno(p, [(.47, 1.3), (.47, 1.45), (.41, 1.5), (.39, 6.85), (.46, 6.95), (.46, 7.27)], '#efd9bd', ENLUCIDO, 10)
    nE = 8; s.fino = True
    for k in range(nE):
        y = 1.3 - k * 1.3 / nE; e = lambda t, y_: A(c + (6.9 + k * .3) * math.sin(t), y_, (5.3 + k * .36) * math.cos(t)); tt = np.linspace(-math.pi / 2, math.pi / 2, 17)
        s.rejilla([[e(t, y - 1.3 / nE - .02), e(t, y)] for t in tt], '#a08773', ENLUCIDO); s.cara([e(t, y) for t in tt], '#b89f8b', MARMOL)
    s.fino = False
    # cuerpo y bóveda de cubierta entre las dos fachadas centrales
    E0 = F(W / 2, 0, -2.0); D0 = A(c, 0, -.4); la = n_(E0 - D0); tr = np.cross(la, (0, 1, 0)); lg = np.linalg.norm(E0 - D0)
    for sg in (-1, 1): q = [D0 + tr * sg * 4.4, E0 + tr * sg * 3.4]; q = q if sg > 0 else q[::-1]; M = fachada(q[0][[0, 2]], q[1][[0, 2]]); M = M if M.ez @ (tr * sg) > 0 else fachada(q[1][[0, 2]], q[0][[0, 2]]); s.pared(M, rect(0, lg, HA - .6, 17.2), [], CO)
    G = [[D0 + tr * 4.6 * x + (0, 17.1 + 1.0 * (1 - x * x), 0), E0 + tr * 3.6 * x + (0, 17.1 + 1.0 * (1 - x * x), 0)] for x in np.linspace(-1, 1, 9)]; s.rejilla(G if np.cross(G[4][1] - G[4][0], G[5][0] - G[4][0])[1] < 0 else G[::-1], '#565a5e', LISO)
    s.cara([A(u, T1 + .02, z) for u, z in ((0, -3.4), (WB, -3.4), (WB, 0), (0, 0))][::-1], '#8b8478', LISO); s.cara([A(u, T1 + .02, z) for u, z in ((0, -3.4), (WB, -3.4), (WB, 0), (0, 0))], '#8b8478', LISO)
    # delante: letras de seto, mástiles y macetones
    L_ = np.array((243.6, -3756.2)) - s.ancla; e = n_(np.array([1, 0, -.2])); L3 = Marco((L_[0], -.28, L_[1]), e, (0, 1, 0), np.cross(e, (0, 1, 0)))
    n = n_(np.array([5.5, -1.4])); ct = np.array([246.2, -3757.8]) - s.ancla; L3 = Marco((ct[0], L3.o[1], ct[1]), (-n[1], 0, n[0]), (0, 1, 0), (-n[0], 0, -n[1])); L3 = L3 if np.cross(L3.ex, L3.ey) @ L3.ez > 0 else Marco(L3.o, -L3.ex, L3.ey, L3.ez)   # ortofoto: la fila sigue la avenida, entre (245,5, -3755) y (246,9, -3760,5), y mira a la calzada
    letras(s, L3.mover(-1.55, 1.3, 0), 'LOS', 1.12, .55, '#3f6a2a'); letras(s, L3.mover(0, .08, .1), 'ALCÁZARES', 1.12, .55, '#386226')
    for k, (col) in enumerate((('#8e1f2c', '#8e1f2c'), ('#b3202a', '#e0a81e'), ('#4f9fd0', '#f0f0ee'))):
        b = A(-3.6 - 1.7 * k, -.3, 4.4); s.barra(b, b + (0, 9.2, 0), .11, '#d5d7d8', lados=6, g2=.07); s.rug = .8; P2 = lambda i, j: b + (0, 9.0 - 1.1 * j / 4 - .3 * (i / 6) ** 1.4, 0) + d3 * -1.45 * i / 6 + no * .14 * math.sin(i * 1.2 + j * .3)
        for i in range(6):
            for j in range(4): q = [P2(i, j), P2(i, j + 1), P2(i + 1, j + 1), P2(i + 1, j)]; h = col[1] if j in (1, 2) else col[0]; s.cara(q, h, LISO); s.cara(q[::-1], h, LISO)
        s.rug = None
    s.extra['apoyo'] = [list(map(float, A(c, 0, 7)[[0, 2]])), list(map(float, F(W / 2, 0, 3)[[0, 2]]))]

def losange(s, M, u, v, r, t, w=.03):
    s.fondo(M, ovalo(u, v, r, r, 20), w, t, ENLUCIDO)

@obra('alcazares_asuncion', 59959, 512)
def asuncion(s):
    """Iglesia parroquial de la Asunción: nave a dos aguas, ábside ochavado y torre centrada en la fachada."""
    H = huella(59959) - s.ancla; CR, BL, MO, TE = '#e9d9ae', '#f0e6cd', '#c9b48a', '#c06a4a'; s.extra |= dict(mugre=[.84, .78, .68], foco=.9)
    # la planta del catastro: 3-4-...-9 fachada con la torre saliente (5-6-7), ábside en el extremo noroeste
    a, b, c_, d = H[2], H[3], H[8], H[9]; HE, HR = 6.4, 9.3
    Fr = fachada(b, c_); Fr = Fr if Fr.ez @ np.array([1, 0, 1.]) > 0 else fachada(c_, b); L = largo(b, c_); cu = L / 2
    # laterales
    for p, q in ((a, b), (c_, d)):
        M = fachada(p, q); l = largo(p, q); n = 7; us = [l * (k + .5) / n for k in range(n)]; vs = [rect(u - .42, u + .42, 1.55, 3.0) for u in us]; oj = [ovalo(u, 4.75, .36, .36, 12) for u in us]; s.pared(M, rect(0, l, -1, HE), vs + oj, CR)
        for v in vs: s.hueco(M, v, .3, .08, .03, BL, '#5a3a26', 2, (.5,), luz=.4)
        for v in oj: s.jambas(M, v, .25, BL); s.fondo(M, v, -.23, '#3c4a50', VIDRIO, luz=.4); s.barrido(M, v, [(0, 0), (0, .05), (.12, .05), (.12, 0)][::-1], MO, SILLAR, True)
        for k in range(n + 1): u = min(max(l * k / n, .25), l - .25); s.caja(M, u - .25, u + .25, -1, HE - .4, 0, .16, BL, ENLUCIDO, 't')
        s.caja(M, 0, l, -1, 1.05, 0, .1, '#8d7a68', SILLAR, 't')
    # hastial de los pies
    V = [rect(u - .55, u + .55, 3.3, 5.3) for u in (1.6, L - 1.6)]; s.pared(Fr, [(0, -1), (L, -1), (L, HE), (cu, HR), (0, HE)], V, CR)
    for v in V: s.hueco(Fr, v, .28, .12, .04, MO, '#5a3a26', 2, (.5,), luz=.4)
    s.caja(Fr, 0, L, -1, 1.05, 0, .1, '#8d7a68', SILLAR, 't')
    for u in (.3, L - .3): s.caja(Fr, u - .3, u + .3, -1, HE - .2, 0, .14, BL, SILLAR, 't')
    # ábside
    ab = [d, H[0], H[1], a]
    for p, q in zip(ab, ab[1:]): M = fachada(p, q); l = largo(p, q); s.pared(M, rect(0, l, -1, HE - .4), [], CR); s.caja(M, 0, l, -1, 1.05, 0, .1, '#8d7a68', SILLAR, 't')
    ex = Fr.ex[[0, 2]]; ez = Fr.ez[[0, 2]]; up = lambda q, h: np.array([q[0], h, q[1]]); mF, mA = (b + c_) / 2, (a + d) / 2; sg = lambda q: 1 if (q - mF) @ ex > 0 else -1
    P = lambda q, h, o=0, w=0: up(q + ex * sg(q) * o + ez * w, h)
    for p, q in ((b, a), (c_, d)):
        t = [P(p, HE - .12, .45, .25), P(q, HE - .12, .45), up(mA, HR), up(mF + ez * .25, HR)]; n = np.cross(t[1] - t[0], t[2] - t[0]); s.tejado(t if n[1] > 0 else t[::-1], TE)
        p2 = [P(p, HE - .3, .45, .25), P(q, HE - .3, .45), P(q, HE - .3), P(p, HE - .3, 0, .25)]; n = np.cross(p2[1] - p2[0], p2[2] - p2[0]); s.cara(p2 if n[1] < 0 else p2[::-1], BL, ENLUCIDO)
    for p, q in zip(ab, ab[1:]): t = [up(p + n_(p - mA) * .35, HE - .5), up(q + n_(q - mA) * .35, HE - .5), up(mA, HR - 1.1)]; n = np.cross(t[1] - t[0], t[2] - t[0]); s.tejado(t if n[1] > 0 else t[::-1], TE)
    M = fachada(d, a); M = M if M.ez @ up(-ez, 0) > 0 else fachada(a, d); l = largo(a, d); s.pared(M, [(0, HE - 1), (l, HE - 1), (l, HE), (l / 2, HR), (0, HE)], [], CR)
    # torre: puerta de medio punto, dos óculos, hornacina con la imagen, cornisa volada, campanario y chapitel de pizarra
    tw, tp = 4.1, 3.3; o = up(mF, 0) + Fr.ez * tp; e = Fr.ex; C = up(mF, 0) + Fr.ez * (tp - tw / 2); HT, HB = 13.4, 17.6
    for k in range(4):
        ang = k * math.pi / 2; n2 = Fr.ez * math.cos(ang) + e * math.sin(ang); x2 = np.cross((0, 1, 0), n2); T = Marco(C + n2 * tw / 2 - x2 * tw / 2, x2, (0, 1, 0), n2); m = tw / 2
        if k == 0:
            pu, ho = arco(m - 1.15, m + 1.15, 0, 3.3, 1.1, 10), arco(m - .75, m + .75, 9.6, 12.5, .75, 8); oc = [ovalo(m, 5.3, .5, .5, 14), ovalo(m, 7.9, .5, .5, 14)]
            s.pared(T, rect(0, tw, -1, HT), [pu, ho] + oc, BL); s.jambas(T, pu, .5, MO, SILLAR, suelo=False); s.fondo(T, pu, -.48, '#4a2c1c', TABLA); s.barrido(T, pu[2:], [(0, 0), (.0, .1), (.32, .1), (.32, 0)][::-1], MO, SILLAR)
            for x in (m - .55, m, m + .55): s.caja(T, x - .035, x + .035, 0, 3.0, -.48, -.42, '#2e1a10', LISO, 't')
            for q in oc: s.jambas(T, q, .3, BL); s.fondo(T, q, -.28, '#8a5240', VIDRIO, luz=.4); s.barrido(T, q, [(0, 0), (0, .08), (.2, .08), (.2, 0)][::-1], MO, SILLAR, True)
            s.jambas(T, ho, 1.1, BL); s.fondo(T, ho, -1.05, '#8d7a5e', ENLUCIDO); s.barrido(T, ho, [(0, 0), (0, .07), (.18, .07), (.18, 0)][::-1], MO, SILLAR, True); s.torno(T(m, 9.6, -.5), [(.32, 0), (.3, .5), (.36, 1.1), (.26, 1.45), (.12, 1.55), (.16, 1.75), (.0, 1.95)], '#8fa9c4', LISO, 10)
        elif k == 2: s.pared(T, rect(0, tw, HE - 1, HT), [], BL)
        else:       # costados: arco ciego, dos óculos y ventana de medio punto
            pu, ho = arco(m - .95, m + .95, 1.05, 3.2, .9, 8), arco(m - .55, m + .55, 9.7, 12.4, .55, 8); oc = [ovalo(m, 5.3, .42, .42, 12), ovalo(m, 7.9, .42, .42, 12)]
            s.pared(T, rect(0, tw, -1, HT), [pu, ho] + oc, BL); s.jambas(T, pu, .18, BL); s.fondo(T, pu, -.17, BL, ENLUCIDO)
            for q in [ho] + oc: s.jambas(T, q, .3, BL); s.fondo(T, q, -.28, '#8a5240', VIDRIO, luz=.4)
            for q, g in [(pu[2:], .16), (ho, .2)] + [(q, .18) for q in oc]: s.barrido(T, q, [(0, 0), (0, .07), (g, .07), (g, 0)][::-1], MO, SILLAR, q is not pu[2:] and len(q) != len(pu[2:]))
        for v, h, w in ((4.15, .16, .09), (6.6, .16, .09), (9.15, .18, .12), (HT - .12, .2, .3), (HT + .08, .3, .42)): s.caja(T, -w, tw + w, v, v + h, 0, w, MO, ENLUCIDO, 'tab')
        for u in (.24, tw - .24): s.caja(T, u - .24, u + .24, -1, HT - .12, 0, .06, '#e3d4ae', SILLAR, 't')
        i = .55; T2 = T.mover(w=-i); vb = arco(m - .72, m + .72, HT + 1.15, HT + 3.3, .72, 8); s.pared(T2, rect(i, tw - i, HT + .3, HB), [vb], BL); s.jambas(T2, vb, .35, BL); s.barrido(T2, vb[2:], [(0, 0), (0, .06), (.16, .06), (.16, 0)][::-1], MO, SILLAR)
        s.reja(T2, m - .7, m + .7, HT + 1.15, HT + 1.95, -.18, tinte='#2f2b28'); s.caja(T, 0, tw, HT + .38, HT + .5, -.1, 0, MO, ENLUCIDO); s.caja(T2, i - .15, tw - i + .15, HB - .1, HB + .2, 0, .2, MO, ENLUCIDO, 'tab')
        q = [T2(i - .35, HB + .15, .38), T2(tw - i + .35, HB + .15, .38), C + (0, HB + 2.5, 0)]; s.cara(q, '#3f4449', ESCAMA)
    s.cara([C + e * x + Fr.ez * z + (0, HT + .36, 0) for x, z in ((-2.2, -2.2), (2.2, -2.2), (2.2, 2.2), (-2.2, 2.2))][::-1], '#a8a090', LISO); s.cara([C + e * x + Fr.ez * z + (0, HT + .37, 0) for x, z in ((-2.2, -2.2), (2.2, -2.2), (2.2, 2.2), (-2.2, 2.2))], '#a8a090', LISO)
    campana(s, C + (0, HT + 2.75, 0), .42); s.barra(C + (-.9, HT + 2.85, 0), C + (.9, HT + 2.85, 0), .1, '#4a3a2c'); s.barra(C + (0, HB + 2.4, 0), C + (0, HB + 3.6, 0), .06, '#3a3a3a'); s.barra(C + e * -.28 + (0, HB + 3.2, 0), C + e * .28 + (0, HB + 3.2, 0), .05, '#3a3a3a')
    for k in range(2): s.caja(Marco(o - e * (1.9 + .3 * k), e, (0, 1, 0), Fr.ez), 0, 3.8 + .6 * k, -.6, .0 - .15 * k, -.2, .5 + .35 * k, '#b98a6a', SILLAR)
    s.extra['apoyo'] = [list(map(float, o[[0, 2]]))]

def caras2(s, q, t, capa=LISO, env=None):   # env: color del envés
    s.cara(q, t, capa); s.cara(q[::-1], env or t, capa)

@obra('alcazares_feria', 58643, 768)
def feria(s):
    """Real de la Feria: bajos con arcos, gran arco rebajado de paso, franja de ventanas, galería corrida y cubierta de teja con terrazas."""
    H = huella(58643) - s.ancla; BL, ZO, OC, TE, CA = '#efece4', '#8f9294', '#d3a878', '#93705a', '#5a4a3e'; s.extra |= dict(mugre=[.84, .8, .74], foco=.7, quita=[58636, 58642])
    if largo(H[0], H[1]) < 30: H = np.roll(H, -1, 0)
    Hs = [H[i] for i in range(4)]; ce = sum(Hs) / 4; HF, HG, HE = 6.45, 7.35, 9.75
    VI = ['#4a5a60', '#3d4b52', '#5a6c72', '#6a7a7e']
    for i in range(4):
        a, b = Hs[i], Hs[(i + 1) % 4]; M = fachada(a, b); L = largo(a, b)
        if M.ez @ np.array([*(a + b) / 2 - ce, 0])[[0, 2, 1]] < 0: M = fachada(b, a)
        oeste = L > 35 and M.ez[0] < 0; n = round(L / 4.4); hu = []; P = 0
        if oeste: w0, w1 = 12.2, 23.2; tr = [(0, w0), (w1, L)]
        else: tr = [(0, L)]
        q1, q2 = [], []
        for x0, x1 in tr:
            n = max(1, round((x1 - x0) / 4.3)); p = (x1 - x0) / n
            for k in range(n): u = x0 + (k + .5) * p; q1.append(arco(u - 1.2, u + 1.2, 0, 3.15, .62, 8)); q2.append(rect(u - 1.55, u + 1.55, 4.55, 5.85))
        gran = [arco(w0 + .45, w1 - .45, 0, 5.7, 1.35, 14)] if oeste else []
        s.pared(M, rect(0, L, -1, HF), q1 + q2 + gran, BL)
        for q in q1:
            s.jambas(M, q, .45, BL, suelo=False); s.fondo(M, q, -.43, s.rnd.choice(['#2e3a40', '#39464c', '#2a2f33']), VIDRIO, luz=.75); u = (q[0][0] + q[1][0]) / 2
            s.caja(M, u - .04, u + .04, 0, 3.0, -.43, -.36, CA, LISO, 't'); s.caja(M, u - 1.2, u + 1.2, 2.3, 2.4, -.43, -.36, CA, LISO, 't')
        for q in q2: s.jambas(M, q, .2, BL); rejo(s, M, q[0][0], q[1][0], q[0][1], q[2][1], -.18, 5, 2, VI, '#d8d6cf', .3, .025, .04)
        cu = 0
        for q in sorted(q1 + gran, key=lambda q: q[0][0]): s.caja(M, cu, q[0][0], -1, .75, 0, .06, ZO, SILLAR, 't'); cu = q[1][0]
        s.caja(M, cu, L, -1, .75, 0, .06, ZO, SILLAR, 't')
        if oeste:      # soportal: arco grande con el rótulo y el reloj; al fondo, tres arcos y cuatro ventanales
            g = gran[0]; D = 6.0; s.jambas(M, g, D, BL, suelo=False); B = M.mover(w=-D); m = (w0 + w1) / 2; W = w1 - w0
            ar = [arco(m + d - 1.55, m + d + 1.55, 0, 2.75, .7, 8) for d in (-3.5, 0, 3.5)]; ve = [rect(m + d - 1.5, m + d + 1.5, 3.55, 4.75) for d in (-1.8, 1.8)]
            s.pared(B, [(x, y) for x, y in g], ar + ve, BL)
            for q in ar: s.jambas(B, q, .4, BL, suelo=False); s.fondo(B, q, -.38, '#3a3630', LISO, luz=.8)
            for q in ve: s.jambas(B, q, .15, BL); rejo(s, B, q[0][0], q[1][0], q[0][1], q[2][1], -.13, 5, 2, VI, '#d8d6cf', .3, .025, .04)
            s.barrido(M, g[2:], [(0, 0), (0, .08), (.22, .08), (.22, 0)][::-1], BL)
            reloj(s, M.mover(m + 1.0, 6.02, .04), .36, (12, 10), '#e8e4d8', '#6b6a66')
            for t, d in (('REAL', -3.7), ('DE', -1.4), ('LA', 2.5), ('FERIA', 4.1)): s.texto(lambda x, y, d=d: M(m + d + x, 5.72 + y, .03), t, .34, '#5d5c58', sep=1.1)
            for x in (w0 + .1, w1 - .1): s.caja(M, x - .35, x + .35, 0, 3.2, 0, .12, BL, ENLUCIDO, 't')
            s.caja(M, 5.0, 11.8, 3.65, 3.85, 0, 1.0, TE, TEJA, 'tab')      # tejadillo sobre los toldos
            for x0, x1 in ((.6, 3.8), (5.0, 8.0), (8.6, 11.8)): caras2(s, [M(x0, 3.4, .1), M(x1, 3.4, .1), M(x1, 2.75, 1.5), M(x0, 2.75, 1.5)], '#5a1c2e')
        # forjado ocre volado, antepecho y galería retranqueada
        s.caja(M, -.5, L + .5, HF - .1, HF + .32, 0, .55, OC, ENLUCIDO, 'tab'); s.caja(M, -.5, L + .5, HF + .32, HG, .42, .52, '#b9a696', ENLUCIDO, 'ta'); s.caja(M, -.5, L + .5, HG, HG + .07, .38, .56, '#e4e0d6', LISO, 'ta')
        s.fino = True
        for u in np.arange(.3, L, 1.32): s.barra(M(u, HF - .12, .02), M(u, HF - .12, .5), .11, CA, lados=4)
        s.fino = False
        G = M.mover(w=-.9); s.pared(G, rect(0, L, HF, HE), [rect(.6, L - .6, HF + .75, HE - .55)], BL); nq = round((L - 1.2) / 1.25); rejo(s, G, .6, L - .6, HF + .75, HE - .55, -.06, nq, 2, VI + ['#8a9698'], '#e6e4dc', .25, .035, .06)
        s.cara([M(0, HF + .3, 0), M(L, HF + .3, 0), M(L, HF + .3, -.9), M(0, HF + .3, -.9)], '#a99a88', LISO)
        for u in np.arange(4.4, L - 2, 4.4): s.caja(M, u - .12, u + .12, HF + .3, HE, -.9, -.55, BL, ENLUCIDO, 't')
        if oeste:
            for x0, x1, c in ((1.5, 6.5, '#5a1c2e'), (7.2, 12, '#5d1c30')): caras2(s, [G(x0, HE - .5, .1), G(x1, HE - .5, .1), G(x1, HE - 1.0, 1.3), G(x0, HE - 1.0, 1.3)], c)
    # cubierta a cuatro aguas con alero de canecillos claros
    up = lambda q, h: np.array([q[0], h, q[1]]); ej = n_(Hs[1] - Hs[0]) if largo(Hs[0], Hs[1]) > 30 else n_(Hs[2] - Hs[1]); r1, r2 = ce - ej * 8.8, ce + ej * 8.8; HR = HE + 4.1
    ale = [q + n_(q - ce) * 1.55 for q in Hs]; E4 = [up(q, HE + .12) for q in ale]
    for i in range(4):
        a, b = E4[i], E4[(i + 1) % 4]; pr = lambda q: r1 if (q[[0, 2]] - ce) @ ej < 0 else r2; q = [a, b, up(pr(b), HR)] + ([up(pr(a), HR)] if pr(a) is not pr(b) else [])
        n = np.cross(q[1] - q[0], q[2] - q[0]); s.tejado(q if n[1] > 0 else q[::-1], TE)
        h1, h2 = up(Hs[i], HE - .02), up(Hs[(i + 1) % 4], HE - .02); so = [a - (0, .14, 0), b - (0, .14, 0), h2, h1]; n = np.cross(so[1] - so[0], so[2] - so[0]); s.cara(so if n[1] < 0 else so[::-1], '#e8e3d8', TABLA)
        M = fachada(Hs[i], Hs[(i + 1) % 4]); L = largo(Hs[i], Hs[(i + 1) % 4]); sg = 1 if M.ez @ (up((Hs[i] + Hs[(i + 1) % 4]) / 2 - ce, 0)) > 0 else -1; f, s.fino = s.fino, True
        for u in np.arange(.4, L, .95): s.barra(M(u, HE - .12, 0), M(u, HE - .02, sg * 1.05), .12, '#e4ddcf', lados=4)
        s.fino = f
        lm = largo(ale[i], ale[(i + 1) % 4]); K = fachada(ale[i], ale[(i + 1) % 4]); s.caja(K, 0, lm, HE - .05, HE + .13, -.03, .03, '#e8e3d8', LISO, 'tab')
        # terrazas abiertas en el faldón
        ni = np.array([*((ce - (Hs[i] + Hs[(i + 1) % 4]) / 2))]); ni = n_(ni - n_(Hs[(i + 1) % 4] - Hs[i]) * (ni @ n_(Hs[(i + 1) % 4] - Hs[i]))); dd = n_(Hs[(i + 1) % 4] - Hs[i])
        for u in ([.24, .4, .56, .72] if L > 30 else [.35, .65]):
            c0 = Hs[i] + dd * L * u + ni * 1.5; base = HE + .95; Z = Marco(up(c0, base), up(dd, 0), (0, 1, 0), np.cross(up(dd, 0), (0, 1, 0))); f_ = 1 if Z.ez[[0, 2]] @ ni < 0 else -1
            s.caja(Z, -1.7, 1.7, -.5, .72, -1.9 if f_ > 0 else 0, 0 if f_ > 0 else 1.9, '#ece8de', ENLUCIDO, 'a'); w = 0 if f_ > 0 else 0
            for h in (.95, 1.25): s.barra(Z(-1.7, h, 0), Z(1.7, h, 0), .04, '#f0efea', lados=4)
            for x in (-1.7, 0, 1.7): s.barra(Z(x, .7, 0), Z(x, 1.25, 0), .04, '#f0efea', lados=4)
    for d, o in ((-7, 1.2), (-2, -1.5), (3, 1.4), (8, -1)):
        q = ce + ej * d + np.array([-ej[1], ej[0]]) * o; Z = Marco(up(q, HR - 1), (1, 0, 0), (0, 1, 0), (0, 0, 1)); s.caja(Z, -.4, .4, 0, 2.3, -.3, .3, '#9a7e68', LADRILLO, 't'); s.caja(Z, -.5, .5, 2.3, 2.45, -.4, .4, '#7d6655', LISO, 'tab')
    # plaza: vela triangular crema y postes verdes
    A3 = [np.array(q) - np.array([s.ancla[0], 0, s.ancla[1]]) for q in ((365.0, 5.6, -3688.6), (374.0, 6.4, -3692.2), (376.6, 4.9, -3682.2))]; ct = sum(A3) / 3 - (0, .55, 0); s.rug = .8; N = 8
    for i in range(3):
        a, b = A3[i], A3[(i + 1) % 3]; bor = [a + (b - a) * k / N + (ct - (a + b) / 2) * (1, 0, 1) * .32 * 4 * (k / N) * (1 - k / N) for k in range(N + 1)]
        for k in range(N): p_, q_ = bor[k], bor[k + 1]; m1, m2 = (p_ + ct) / 2 - (0, .12, 0), (q_ + ct) / 2 - (0, .12, 0); caras2(s, [p_, q_, m2, m1], '#efe7d2'); caras2(s, [m1, m2, ct], '#efe7d2')
    s.rug = None
    for q in A3: s.barra(np.array([q[0], -.3, q[2]]), q, .14, '#e8e6df', lados=8)
    for x, z, h in ((366, -3700.6, 4.4), (367.4, -3699.6, 4.0), (368.9, -3699, 4.6), (370, -3697.6, 3.8), (371.6, -3697.2, 4.3)): p = np.array([x - s.ancla[0], -.2, z - s.ancla[1]]); s.barra(p, p + (0, h, 0), .2, s.rnd.choice(['#5f7f5a', '#4d6b4c', '#8fa277']), lados=8)

@obra('alcazares_paseo', 58644, 768)
def paseo_feria(s):
    """Paseo de la Feria: los dos frentes que se miran, con soportal de arcos, dos plantas de balcones corridos de chapa blanca y alero de madera
    (foto antigua de Región de Murcia Digital), y los toldos en rombo de la ortofoto. Color y altura de las plantas, de la foto; número de vanos, estimado."""
    NA, NB, PI, BL, MA, TE, CA = '#cf8a5c', '#d99a6c', '#e3c9a2', '#e9e8e3', '#6b4a33', '#93705a', '#4b3a2e'; s.extra |= dict(mugre=[.8, .74, .66], foco=.9, quita=[58641, 58639]); W2 = lambda x, z: np.array((x, z)) - s.ancla; up = lambda q, h: np.array([q[0], h, q[1]])
    def cuerpo(a, b, fondo, pisos, seed):
        """Frente de a hasta b visto desde el paseo; el soportal ocupa los primeros 2,6 m del fondo."""
        M = fachada(a, b); L = largo(a, b); n = max(2, round(L / 4.1)); p = L / n; H0, DP = 3.75, 2.95; HE = H0 + DP * pisos; r = random.Random(seed)
        ar = [arco(k * p + .5, (k + 1) * p - .5, 0, 3.1, None if p < 4 else 1.45, 10) for k in range(n)]; s.pared(M, rect(0, L, -1, H0), ar, NA); R = M.mover(w=-2.6)
        for k, q in enumerate(ar):
            s.jambas(M, q, .42, NB, suelo=False)
            for u in (q[0][0], q[1][0]): s.caja(M, u - .12, u + .12, 1.55, 1.75, -.46, .07, PI, SILLAR)
            lo = rect(q[0][0] - .1, q[1][0] + .1, .25, 2.75); s.pared(R, rect(k * p, (k + 1) * p, -.5, H0), [lo], NB, luz=.12); s.fondo(R, lo, -.12, r.choice(['#2e3a40', '#39464c', '#20262a']), VIDRIO, luz=.75); m = (lo[0][0] + lo[1][0]) / 2
            [s.caja(R, x - .04, x + .04, .25, 2.75, -.12, -.03, CA, LISO, 't') for x in (lo[0][0] + .04, m, lo[1][0] - .04)]
        s.cara([M(0, H0 - .35, 0), M(0, H0 - .35, -2.6), M(L, H0 - .35, -2.6), M(L, H0 - .35, 0)][::-1], '#b98a66', ENLUCIDO)
        for f in range(pisos):   # balcón corrido volado: antepecho de chapa blanca, pies derechos y carpintería al fondo
            y = H0 + DP * f; s.caja(M, 0, L, y - .12, y + .1, -.1, 1.15, '#d8cdbd', ENLUCIDO, 't'); s.caja(M, 0, L, y + .1, y + 1.05, 1.06, 1.12, BL, LISO, ''); f_, s.fino = s.fino, True
            for u in np.arange(.15, L, .3): s.caja(M, u - .012, u + .012, y + .14, y + 1.0, 1.12, 1.135, '#b9bab6', LISO, 't')
            s.fino = f_; B = M.mover(w=-.9); hs = []
            for k in range(n): hs += [rect(k * p + .55, k * p + p - .55, y + .1, y + 2.25)] if (k + f) % 3 else [rect(k * p + .6, k * p + 1.5, y + .1, y + 2.25), rect(k * p + 2.3, k * p + p - .5, y + .95, y + 2.2)]
            s.pared(B, rect(0, L, y, y + DP), hs, NB if f else NA); s.cara([M(0, y + .1, 1.1), M(L, y + .1, 1.1), M(L, y + .1, -.9), M(0, y + .1, -.9)], '#b7a084', LISO); s.cara([M(0, y + DP - .12, -.9), M(L, y + DP - .12, -.9), M(L, y + DP - .12, 1.1), M(0, y + DP - .12, 1.1)], '#d9c4a6', ENLUCIDO)
            for q in hs: s.jambas(B, q, .12, NB); s.fondo(B, q, -.1, r.choice(['#35434a', '#46555c', '#5d6c72', '#c9c2b4']), VIDRIO if r.random() < .8 else TABLA, luz=.3 if r.random() < .3 else .06); m = (q[0][0] + q[1][0]) / 2; s.caja(B, m - .03, m + .03, q[0][1], q[2][1], -.1, -.04, BL, LISO, 'tab')
            for k in range(n + 1): u = min(L - .05, max(.05, k * p)); s.caja(M, u - .05, u + .05, y + 1.05, y + DP - .12, 1.02, 1.12, BL, LISO, 'ab')
            for k in range(n):
                if r.random() < .4: u = k * p + r.uniform(.6, p - .6); s.torno(M(u, y + 1.05, 1.09), [(.09, 0), (.13, .18), (.1, .3), (0, .42)], r.choice(['#55772f', '#6a8a3a', '#a8434a']), LISO, 6)
        # alero de madera y tejado a dos aguas
        e = 1.75; f_, s.fino = s.fino, True; [s.barra(M(u, HE - .05, -.9), M(u, HE - .22, e - .1), .1, MA, lados=4) for u in np.arange(.25, L, .8)]; s.fino = f_
        y0, y1 = HE - .1, HE - .1 + .34 * (fondo / 2 + e); s.tejado([M(-.3, y0, e), M(L + .3, y0, e), M(L + .3, y1, -fondo / 2), M(-.3, y1, -fondo / 2)], TE); s.tejado([M(L + .3, y0, -fondo - .6), M(-.3, y0, -fondo - .6), M(-.3, y1, -fondo / 2), M(L + .3, y1, -fondo / 2)], TE)
        s.cara([M(-.3, y0 - .06, -.9), M(L + .3, y0 - .06, -.9), M(L + .3, y0 - .06, e), M(-.3, y0 - .06, e)], '#8a6647', TABLA); s.caja(M, -.3, L + .3, y0 - .14, y0 + .04, e - .04, e + .02, MA, TABLA, '')
        for a_, b_ in (((0, 0), (0, -fondo)), ((0, -fondo), (L, -fondo)), ((L, -fondo), (L, 0))):   # testeros y trasera
            c, d = M(a_[0], 0, a_[1])[[0, 2]], M(b_[0], 0, b_[1])[[0, 2]]; N = fachada(c, d); l = largo(c, d); tri = a_[0] == b_[0]; g = [(0, -1), (l, -1), (l, HE), (0, HE)] if not tri else [(0, -1), (l, -1), (l, HE - .2), (l / 2, y1 - .1), (0, HE - .2)]; m = max(1, int(l // 4)); hs = [rect((k + .5) * l / m - .55, (k + .5) * l / m + .55, H0 + DP * f + .9, H0 + DP * f + 2.1) for k in range(m) for f in range(pisos)] + [rect((k + .5) * l / m - .9, (k + .5) * l / m + .9, .15, 2.6) for k in range(m)]
            s.pared(N, g, hs, NA)
            for q in hs: s.jambas(N, q, .16, NB); s.fondo(N, q, -.14, cristal(s), VIDRIO, luz=.3)
    # norte arriba: 58641 y 58639 miran al sur; 58644, al norte
    cuerpo(W2(405.3, -3713.9), W2(429.8, -3723.0), 7.0, 2, 3); cuerpo(W2(430.5, -3724.4), W2(450.7, -3732.0), 6.4, 2, 5)
    A, B, C, D = W2(415.0, -3682.6), W2(460.7, -3700.5), W2(452.3, -3721.8), W2(406.6, -3703.9); cuerpo(C, D, 11.0, 1, 7)
    # mitad sur del bloque grande (estimada)
    M = fachada(A, B); L = largo(A, B); n = round(L / 4.2); hs = [rect((k + .5) * L / n - 1, (k + .5) * L / n + 1, .1, 2.7) for k in range(n)] + [rect((k + .5) * L / n - .65, (k + .5) * L / n + .65, 4.6, 5.9) for k in range(n)]; s.pared(M, rect(0, L, -1, 6.7), hs, NA)
    for q in hs: s.jambas(M, q, .18, NB); s.fondo(M, q, -.16, cristal(s), VIDRIO, luz=.4)
    for a, b in ((B, C), (D, A)):
        N = fachada(a, b); l = largo(a, b); k0, k1 = ((0, l - 11) if a is B else (11, l)); s.pared(N, rect(k0, k1, -1, 6.7), [], NA)
    d = n_(np.array([*(B - A)])); q = np.array([C[0] - B[0], C[1] - B[1]]); q = q / np.linalg.norm(q); y0, y1 = 6.6, 9.7
    for o, r0, r1 in ((A, 0, 1),):
        P = [up(A - q * .8 - d * .3, y0), up(B - q * .8 + d * .3, y0), up(B + q * 11.9 + d * .3, y1), up(A + q * 11.9 - d * .3, y1)]; nn = np.cross(P[1] - P[0], P[2] - P[0]); s.tejado(P if nn[1] > 0 else P[::-1], TE)
    # toldos en rombo sobre el eje, a 7 m: tres filas al tresbolillo con los colores de la ortofoto
    o = W2(407.0, -3709.5); e = n_(np.array([.938, -.346])); w = np.array([-e[1], e[0]]); k = 0; s.rug = .85
    for i in range(36):
        for j in (-1, 1) if i % 2 else (-2, 0, 2):
            c = o + e * (i * 1.28 + .6) + w * (j * 1.02 + .4); h = 7.0 + .12 * math.sin(i * 1.7 + j); q_ = [up(c + e * 1.15, h), up(c + w * .95, h - .1), up(c - e * 1.15, h), up(c - w * .95, h - .1)]; t_ = ('#dfe98f', '#8fb08a', '#e9a877')[(i + (j + 2) * 2) % 3]; nn = np.cross(q_[1] - q_[0], q_[2] - q_[0]); q_ = q_ if nn[1] > 0 else q_[::-1]; s.cara(q_, t_, LISO); s.cara(q_[::-1], tuple(int(x * .82) for x in hexa(t_)), LISO)
    s.rug = None; s.fino = True; [s.barra(up(o + w * x, 7.05), up(o + e * 46 + w * x, 7.05), .02, '#50524f', lados=3) for x in (-1.7, .4, 2.5)]; s.fino = False
    s.extra['apoyo'] = [[float(x) for x in o], [float(x) for x in o + e * 40]]

@obra('alcazares_caridad', 57769, 512)
def caridad(s):
    """Iglesia de la Caridad: moderna, crema con albardilla ocre, campanario de dos pilas con cruz y reloj, y vanos rasgados con lamas blancas."""
    H = huella(57769) - s.ancla; CR, OC, MA, VI = '#f1e4c6', '#dba540', '#6b4128', '#332a26'; s.extra |= dict(mugre=[.86, .8, .7], foco=.9)
    a, b = H[9], H[8]; M = fachada(a, b); M = M if M.ez[2] < 0 else fachada(b, a); L = largo(a, b); u0 = 0.0      # u crece de este (puerta) a oeste
    if M(0, 0, 0)[0] < M(L, 0, 0)[0]: print('OJO: fachada al revés')
    # perfil visto desde la plaza: arranque inclinado, subida hasta el campanario y caída hacia la derecha
    tA, tB = 3.7, 7.0; Lx = -1.2
    per = [(Lx, -1), (L, -1), (L, 5.9), (tB, 7.35), (tA, 8.4), (-.15, 6.3), (Lx, 3.3)]; vs = [rect(u, u + 1.05, .35, h) for u, h in ((8.0, 5.95), (10.4, 5.35))]
    s.pared(M, per, vs, CR)
    for v in vs:
        s.jambas(M, v, .35, CR); s.fondo(M, v, -.33, VI, VIDRIO, luz=.7); s.caja(M, v[0][0], v[1][0], 3.25, 3.4, -.32, -.1, '#241d1a', LISO, 't')
        for k in range(1, 6): u = v[0][0] + 1.05 * k / 6; s.barra(M(u, .35, -.06), M(u, 3.3, -.06), .045, '#f3f1ea', lados=4)
        for y in (1.3, 2.3, 4.2, 5.0): s.caja(M, v[0][0], v[1][0], y - .03, y + .03, -.33, -.28, '#5a4a40', LISO, 't')
    for p, q in (((Lx, 3.3), (-.15, 6.3)), ((-.15, 6.3), (tA, 8.4)), ((tB, 7.35), (L, 5.9))):   # albardilla ocre
        d = n_(np.subtract(q, p)); n = np.array([-d[1], d[0]]); e = [np.array(p), np.array(q), np.array(q) - n * .62 * (1 if n[1] > 0 else -1), np.array(p) - n * .62 * (1 if n[1] > 0 else -1)]; ar = sum((e[i][0] * e[(i + 1) % 4][1] - e[(i + 1) % 4][0] * e[i][1]) for i in range(4)); e = e if ar > 0 else e[::-1]; prisma(s, M, [tuple(x) for x in e], -.35, .1, OC)
    # campanario: dos pilas altas unidas por el paño del reloj
    for x0, x1, h in ((tA, tA + 1.35, 13.2), (tB - .5, tB, 13.2)): s.caja(M, x0, x1, -1, h, -2.0, .4, CR, ENLUCIDO, 't')
    s.caja(M, tA + 1.35, tB - .5, -1, 6.35, -1.6, .12, CR, ENLUCIDO, 't'); s.caja(M, tA + 1.35, tB - .5, 6.35, 7.65, -1.7, .16, OC, ENLUCIDO, 't'); s.caja(M, tA, tB, 12.6, 13.2, -2.0, .4, CR, ENLUCIDO, 'tab')
    mc = (tA + 1.35 + tB - .5) / 2; K = M.mover(mc, 5.45, .14); f, s.fino = s.fino, False
    for k in range(12): t = k * math.pi / 6; r = lambda d, w: K(math.sin(t) * d + math.cos(t) * w, math.cos(t) * d - math.sin(t) * w, .02); s.cara([r(.5, -.045), r(.5, .045), r(.68, .045), r(.68, -.045)], '#4a3626', LISO)
    for t, l, w in ((math.radians(-8), .36, .05), (math.radians(222), .52, .035)): r = lambda d, x: K(math.sin(t) * d + math.cos(t) * x, math.cos(t) * d - math.sin(t) * x, .03); s.cara([r(-.1, -w), r(-.1, w), r(l, w), r(l, -w)], '#3a2a1e', LISO)
    s.fino = f
    for i, t in enumerate(('Iglesia', 'de la', 'Caridad')): s.texto(lambda x, y, i=i: M(mc + x, 4.05 - .36 * i + y, .14), t, .24, '#9a7a50')
    campana(s, M(mc, 10.0, -.8), .5); s.barra(M(tA + 1.2, 11.0, -.8), M(tB - .4, 11.0, -.8), .14, '#4a3a2c')
    cx = tA + .72; s.caja(M, cx - .08, cx + .08, 5.9, 12.3, .42, .56, MA, TABLA, 'tab'); s.caja(M, cx - .85, cx + .85, 10.6, 10.78, .42, .56, MA, TABLA, 'tab')
    # porche de entrada, más bajo y adelantado
    pu = rect(.1, 2.7, 0, 2.75); q = [(-1.6, -1), (tA, -1), (tA, 4.1), (-1.6, 3.3)]; Q = M.mover(w=1.5); s.pared(Q, q, [pu], CR); s.jambas(Q, pu, .5, MA, TABLA, suelo=False); s.fondo(Q, pu, -.48, '#2b211c', VIDRIO, luz=.8)
    for x in (.12, .75, 1.4, 2.05, 2.62): s.caja(Q, x - .06, x + .06, 0, 2.75, -.48, -.38, MA, TABLA, 't')
    s.caja(Q, .1, 2.7, 1.95, 2.07, -.48, -.38, MA, TABLA, 't'); s.barrido(Q, [(2.7, 0), (2.7, 2.75), (.1, 2.75), (.1, 0)], [(0, 0), (0, .07), (.16, .07), (.16, 0)][::-1], MA, TABLA)
    s.cara([Q(-1.6, 3.3, 0), Q(tA, 4.1, 0), Q(tA, 4.1, -1.5), Q(-1.6, 3.3, -1.5)], CR, ENLUCIDO)
    for u, sg in ((-1.6, -1), (tA, 1)): h = 3.3 if sg < 0 else 4.1; q = [Q(u, -1, 0), Q(u, -1, -1.5), Q(u, h, -1.5), Q(u, h, 0)]; s.cara(q if sg < 0 else q[::-1], CR, ENLUCIDO)
    # laterales y cubierta de teja en dos aguas hacia el sur
    up = lambda q, h: np.array([q[0], h, q[1]]); F0 = M(L, 0, 0)[[0, 2]]; F1 = M(Lx, 0, 0)[[0, 2]]; FC = M(5.3, 0, 0)[[0, 2]]; S0, S1 = H[0], H[1] if largo(H[0], H[1]) > 2 else H[2]; SC = (H[0] + H[2]) / 2
    for p, q, h in ((F0, S0, 5.6), (F1, H[2], 3.2), (S0, H[2], 5.2)):
        m = (F0 + F1 + S0 + H[2]) / 4; W = fachada(p, q); W = W if W.ez[[0, 2]] @ ((p + q) / 2 - m) > 0 else fachada(q, p); s.pared(W, rect(0, largo(p, q), -1, h), [], CR)
    for p, q, h in ((F0, S0, 5.75), (F1, H[2], 3.25)):
        t = [up(p, h), up(q, h), up(SC, 7.2), up(FC, 7.2)]
        for tt in ([t[0], t[1], t[2]], [t[0], t[2], t[3]]): n = np.cross(tt[1] - tt[0], tt[2] - tt[0]); s.tejado(tt if n[1] > 0 else tt[::-1], '#a85c48')
    s.cara([up(S0, 5.2), up(H[2], 5.2), up(SC, 7.2)] if np.cross(up(H[2] - S0, 0), up(SC - S0, 2))[1] < 1e9 and fachada(S0, H[2]).ez[2] > 0 else [up(H[2], 5.2), up(S0, 5.2), up(SC, 7.2)], CR, ENLUCIDO)
    s.extra['apoyo'] = [list(map(float, M(L / 2, 0, 1)[[0, 2]]))]

@obra('alcazares_balneario', 62, 512)
def balneario(s):
    """Balneario de madera de la playa de La Concha: listas azules y blancas, linterna y dos tejados, sobre pilotes. Sin edificio en catastro: anclado a mano sobre la ortofoto."""
    s.extra.pop('edificio', None); s.ancla = np.array([309.6, -3316.4]); AZ, BL, TE, SU = '#1f4fa6', '#f3f3ee', '#b3432c', '#9b8d7a'; s.extra |= dict(mugre=[.86, .84, .8], foco=.8)
    e = n_(np.array([5.6, 0, .55])); z = np.cross(e, (0, 1, 0)); O = np.array([308.2 - s.ancla[0], 0, -3315.2 - s.ancla[1]])      # esquina suroeste de la caseta; e al este, z al sur
    A, W, HP, HA = 5.5, 5.4, 0.0, 2.75      # largo, ancho, piso, alero
    lados = [Marco(O, e, (0, 1, 0), z), Marco(O + e * A - z * W, -e, (0, 1, 0), -z), Marco(O + e * A, -z, (0, 1, 0), e), Marco(O - z * W, z, (0, 1, 0), -e)]
    for i, M in enumerate(lados):
        L = A if i < 2 else W; n = 15; w = L / n; hu = []
        if i == 1: hu = [rect(1.6, 2.55, .95, 1.95)]
        if i == 3: hu = [arco(1.7, 3.5, 0, 2.45, .55, 6)]
        for k in range(n):
            t = AZ if k % 2 == 0 else BL
            for y0, y1 in ((-.05, HA),): s.caja(M, k * w, (k + 1) * w, y0, y1, -.04, .025 if k % 2 == 0 else 0, t, TABLA, '')
        s.caja(M, -.04, L + .04, HA - .12, HA + .02, 0, .06, AZ, TABLA, 't')
        for q in hu:
            if i == 1: s.marco(M, q, .08, .07, BL, TABLA); s.fondo(M, q, .04, '#26343c', VIDRIO, luz=.5); s.caja(M, 2.04, 2.1, .95, 1.95, .04, .08, BL, LISO, 't')
            else:
                s.fondo(M, q, .04, BL, TABLA)
                for k in range(10): x = 1.78 + k * .18; s.caja(M, x - .05, x + .05, .05, 2.35 - .4 * abs(k - 4.5) / 4.5, .05, .1, AZ if k in (5, 6) else BL, TABLA, 't')
                for y in (.4, 1.7): s.caja(M, 1.7, 3.5, y, y + .1, .1, .13, BL, TABLA, 'ta')
        if i > 1:      # hastial blanco escalonado hacia la linterna
            c = W / 2; s.pared(M, [(0, HA), (W, HA), (c + 1.05, 3.75), (c + 1.05, 4.75), (c, 5.4), (c - 1.05, 4.75), (c - 1.05, 3.75)], [], BL, TABLA)
            s.fondo(M, rect(c - .32, c + .32, 3.95, 4.75), .03, AZ, TABLA); s.barrido(M, rect(c - .32, c + .32, 3.95, 4.75), [(0, .02), (0, .05), (.06, .05), (.06, .02)][::-1], BL, TABLA, True)
            if i == 3: s.texto(lambda x, y: M(c + x, 2.98 + y, .03), 'BALNEARIO', .3, '#b02a22', sep=1.05)
        else:          # costados de la linterna: lamas blancas y postigo azul
            G = M.mover(w=-(W / 2 - 1.05)); s.pared(G, rect(0, A, 3.6, 4.75), [], BL, TABLA)
            for x0, x1, t in ((.3, 1.7, '#d9dcda'), (1.95, 3.55, AZ), (3.8, 5.2, '#d9dcda')):
                s.fondo(G, rect(x0, x1, 3.85, 4.6), .03, t, TABLA)
                if t != AZ:
                    s.fino = True; [s.caja(G, x0, x1, 3.88 + k * .12, 3.93 + k * .12, .03, .07, BL, LISO, 'ta') for k in range(6)]; s.fino = False
    P = lambda u, y, w: O + e * u + (0, y, 0) - z * w; vo = .45
    for y0, w0, y1, w1 in ((HA - .1, -.4, 3.85, W / 2 - 1.05), (HA - .1, W + .4, 3.85, W / 2 + 1.05), (4.68, W / 2 - 1.4, 5.55, W / 2), (4.68, W / 2 + 1.4, 5.55, W / 2)):
        q = [P(-vo, y0, w0), P(A + vo, y0, w0), P(A + vo, y1, w1), P(-vo, y1, w1)]; n = np.cross(q[1] - q[0], q[2] - q[0]); q = q if n[1] > 0 else q[::-1]; s.tejado([p + (0, .1, 0) for p in q], TE); s.cara([p + (0, .02, 0) for p in q][::-1], BL, TABLA)
        for u in (-vo, A + vo): a, b = P(u, y0 + .02, w0), P(u, y1 + .02, w1); d = n_(b - a); g = e * .03; h = np.array([0, .2, 0]); [s.cara(c, AZ, TABLA) for c in ([a - h * .6 - g, b - h * .6 - g, b + h * .5 - g, a + h * .5 - g], [b - h * .6 + g, a - h * .6 + g, a + h * .5 + g, b + h * .5 + g], [b - h * .6 - g, a - h * .6 - g, a + h * .5 - g, b + h * .5 - g], [a - h * .6 + g, b - h * .6 + g, b + h * .5 + g, a + h * .5 + g])]
    # tarima de madera, pilotes, barandillas blancas, pasarela y mástil
    D = Marco(O, e, (0, 1, 0), z)
    for u0, u1, w0, w1 in ((-2.6, A, 0, 5.4), (-2.6, 0, -W - .1, 0), (0, A, -W, 0)): s.caja(D, u0, u1, -.28, 0, w0, w1, SU, TABLA, 'tab')
    for u in np.linspace(-2.4, A - .2, 5):
        for w in (-W + .2, -2.6, .1, 2.7, 5.2): s.torno(D(u, -2.6, w), [(.2, 0), (.2, 2.35)], '#a9715a', ENLUCIDO, 8)
    def bar(p, q):
        l = np.linalg.norm(q - p); x = (q - p) / l; B = Marco(p, x, (0, 1, 0), np.cross(x, (0, 1, 0))); n = max(2, round(l / .17))
        for y in (.12, .95): s.caja(B, 0, l, y, y + .07, -.035, .035, BL, TABLA, 'tab')
        f, s.fino = s.fino, True
        for k in range(n + 1): s.caja(B, l * k / n - .035, l * k / n + .035, .0, 1.0, -.02, .02, BL, LISO, '')
        s.fino = f
        for k in range(round(l / 1.8) + 1): t = min(l, k * 1.8); s.caja(B, t - .05, t + .05, -.1, 1.1, -.05, .05, BL, TABLA, 't')
    for p, q in (((-2.55, 5.35), (A - .05, 5.35)), ((A - .05, 5.35), (A - .05, .05)), ((-2.55, -3.6), (-2.55, 5.35)), ((-2.55, -W), (-.05, -W))): bar(D(p[0], 0, p[1]), D(q[0], 0, q[1]))
    p, q = D(-2.6, 0, -4.4), np.array([290.4 - s.ancla[0], -.25, -3322.7 - s.ancla[1]]); d = n_((q - p) * (1, 0, 1)); l = np.linalg.norm(q - p); y = (q - p) / l; Z = Marco(p, y, np.cross(np.cross(d, (0, 1, 0)), y) * (1 if np.cross(np.cross(d, (0, 1, 0)), y)[1] > 0 else -1), np.cross(d, (0, 1, 0))); s.caja(Z, 0, l, -.12, 0, -.7, .7, '#a59987', TABLA, 'tab')
    s.barra(D(-1.6, 0, -3.0), D(-1.6, 6.0, -3.0), .07, '#8c9290', lados=6)
    s.extra['apoyo'] = [[float(q[0]), float(q[2])]]; s.extra['alza'] = .35

def tubo(s, a, b, r, t):
    """Perfil horizontal en rombo: ninguna cara queda vertical, así el motor lo deshace con la tela cuando se pega a la cámara (`velas`)."""
    d = n_(np.cross(b - a, (0, 1, 0))) * r; u = np.array([0, r, 0]); s.rejilla(np.array([[p + d, p + u, p - d, p - u, p + d] for p in (a, b)]), t, LISO, suave=False)

@obra('alcazares_toldos', 57766, 256)
def toldos(s):
    """Toldos de cuadros sobre la avenida 13 de Octubre y la plaza del Ayuntamiento. Cuadrícula, orden de los tres colores y huecos leídos celda a celda en la ortofoto; altura (5,5 m y 4,4 m) y postes, estimados."""
    s.extra.pop('edificio', None); s.ancla = np.array([276.0, -3692.0]); A0 = np.array([s.ancla[0], 0, s.ancla[1]]); s.extra |= dict(mugre=[.9, .9, .85], foco=.4); CO, CE = ['#dde8b4', '#a3ba8c', '#e2a677'], ['#f4f8dc', '#cfe0bb', '#fbd0a8']; GR = '#83888a'
    # (centro de la celda 0,0), paso a lo largo, paso a lo ancho, fase del color (f, di, dj), filas de celdas con tela, altura, vuelo hasta los postes del norte, celdas de armazón vacío a la izquierda
    for (ox, oz), u, v, (f, di, dj), M, h, vn, vac in (
            ((220.96, -3708.2), (1.81, .51), (-.42, 1.93), (0, 1, -1), ('1111111011', '1111111111', '1111111111', '1111101111'), 5.5, .9, 3),
            ((246.95, -3701.03), (1.84, .48), (-.46, 1.84), (1, 1, -1), ('111111', '111111', '111111', '111111'), 5.5, .9, 3),
            ((274.7, -3691.67), (1.77, .46), (-.57, 1.79), (0, 1, -1), ('111111', '111111', '111011'), 5.5, 2.6, 0),
            ((294.58, -3688.35), (1.77, .46), (-.5, 1.79), (1, 1, -1), ('000011', '111111', '111110', '111110'), 5.5, .55, 0),
            ((322.15, -3680.9), (1.81, .48), (-.46, 1.81), (1, 1, -1), ('111111', '111111', '111111', '001111'), 5.5, .55, 0),
            ((297.3, -3772.65), (1.91, .25), (-.2, 1.87), (2, -1, 1), ('1111110', '1111111', '1111111', '0000111') + ('0000011',) * 5, 4.4, 0, 0)):
        o, u, v = (np.array([x, 0, z], float) for x, z in ((ox, oz), u, v)); o = o - A0 + (0, h, 0); n, m = len(M[0]), len(M); P = lambda i, j, y=0.0: o + u * (i - .5) + v * (j - .5) + (0, y, 0); on = lambda i, j: 0 <= i < n and 0 <= j < m and M[j][i] == '1'; s.rug = .85
        for j in range(m):
            for i in range(n):
                if not on(i, j): continue
                g = .06; d = lambda: s.rnd.uniform(-.05, .05); caras2(s, [P(i + g, j + g, d()), P(i + g, j + 1 - g, d()), P(i + 1 - g, j + 1 - g, d()), P(i + 1 - g, j + g, d())], CO[c_ := (f + di * i + dj * j) % 3], LISO, CE[c_])
        s.rug = None; va = lambda i, j: on(i, j) or (-vac <= i < 0 and 0 <= j < m)      # armazón: solo donde hay celda a algún lado
        def tramo(a, b, hay):     # une celdas seguidas en una sola barra
            k = a
            while k < b:
                if not hay(k): k += 1; continue
                e = k
                while e < b and hay(e): e += 1
                yield k, e; k = e
        for i in range(-vac, n + 1):
            for a, b in tramo(0, m, lambda j: va(i, j) or va(i - 1, j)): tubo(s, P(i, a, .05), P(i, b, .05), .045, GR)
        for j in range(m + 1):
            for a, b in tramo(-vac, n, lambda i: va(i, j) or va(i, j - 1)): tubo(s, P(a, j, .05), P(b, j, .05), .045, GR)
        def poste(a, b):     # pie en b, brazo hasta el borde del armazón en a
            s.barra(b * (1, 0, 1) - (0, .3, 0), b + (0, .12, 0), .12, '#6a6f71', lados=6); s.caja(Marco(b * (1, 0, 1), (1, 0, 0), (0, 1, 0), (0, 0, 1)), -.16, .16, 0, .05, -.16, .16, '#5a5f61', LISO, 'a')
            if np.linalg.norm(a - b) > .1: tubo(s, b + (0, .05, 0), a + (0, .05, 0), .06, GR)
        nv = -n_(v)
        if h > 5:
            for i in (-vac, (n - vac) // 2, n): poste(P(i, 0), P(i, 0) + nv * vn); poste(P(i, m), P(i, m) - nv * .15)
        else:
            for i, j in ((0, 0), (3, 0), (0, 3), (4, 3), (5, 5), (5, 9)): poste(P(i, j), P(i, j))
    # armazones sin tela de la plaza
    for q, nu, nv_ in (([(290.7, -3775.9), (297.0, -3775.0), (296.6, -3769.4), (291.1, -3770.1)], 3, 3), ([(299.8, -3767.8), (303.4, -3767.3), (302.8, -3756.6), (298.0, -3757.4)], 2, 5)):
        q = [np.array([x, 4.45, z]) - A0 for x, z in q]; P = lambda a, b: (q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[3] * (1 - a) + q[2] * a) * b
        for k in range(nu + 1): tubo(s, P(k / nu, 0), P(k / nu, 1), .055, '#b9bbb6')
        for k in range(nv_ + 1): tubo(s, P(0, k / nv_), P(1, k / nv_), .055, '#b9bbb6')
        for p_ in q: s.barra(p_ * (1, 0, 1) - (0, .3, 0), p_, .12, '#9a9d9b', lados=6)
    s.extra['apoyo'] = [[0, 0]]

@obra('alcazares_encarnacion', 59268, 1024)
def encarnacion(s):
    """Hotel Balneario La Encarnación: dos plantas encaladas con remates granate de ladrillo, balcones negros con persiana azul, zócalo de mampostería, mirador al oeste y patio."""
    GR, BL, AZ, PI, TE, NE = '#74282a', '#f4f1ea', '#3d86c6', '#887a6c', '#948069', '#22242a'; s.extra |= dict(mugre=[.84, .8, .74], foco=.9, quita=[59269]); HT = 7.0
    V = lambda x, z: np.array([x, z]) - s.ancla; NO, W1, W2, SO1, SO2, SE1, SE2, NE_ = V(531.7, -3768.0), V(534.4, -3754.9), V(535.4, -3749.7), V(538.4, -3735.0), V(542.3, -3732.6), V(565.2, -3741.9), V(567.9, -3745.9), V(563.1, -3775.9)
    pts = [NO, W1, W2, SO1, SO2, SE1, SE2, NE_]; fila = lambda L, n, a=2.2: [a + (L - 2 * a) * k / (n - 1) for k in range(n)]
    def alto(M, u, hw=.55, doble=False):        # balcón de la planta noble
        q = rect(u - hw, u + hw, 4.02, 6.05); s.jambas(M, q, .24, BL); s.fondo(M, q, -.22, '#20262c', VIDRIO, luz=.45); w = hw + .3
        c = s.rnd.uniform(.25, .5); y = s.rnd.uniform(4.4, 4.75); caras2(s, [M(u - hw + .03, y, c), M(u + hw - .03, y, c), M(u + hw - .03, 6.03, .03), M(u - hw + .03, 6.03, .03)], AZ, TABLA)   # persiana echada por fuera de la baranda
        s.caja(M, u - w, u + w, 3.86, 4.0, 0, .5, BL, ENLUCIDO, 't'); s.reja(M, u - w + .04, u + w - .04, 4.06, 4.98, .46, NE, .36, .02, .46, (4.5,))
        s.caja(M, u - hw - .12, u + hw + .12, 6.22, 6.42, 0, .08, GR, LADRILLO, 't')
        s.fino = True; [s.caja(M, u - hw + .02 + k * .2, u - hw + .12 + k * .2, 6.14, 6.22, 0, .07, GR, LADRILLO, 'tb') for k in range(round(2 * hw / .2))]
        for x in ((u - hw - .42, u + hw + .42) if not doble else ()): s.caja(M, x - .04, x + .04, 5.75, 6.62, 0, .05, GR, LADRILLO, 'tb'); s.caja(M, x - .09, x + .09, 5.66, 5.75, 0, .07, GR, LADRILLO, 't')
        s.fino = False; return q
    def bajo(M, u, tipo, hw=.52):
        if tipo == 'liso': q = rect(u - hw, u + hw, .12 if s.rnd.random() < .4 else 1.05, 2.85); s.jambas(M, q, .25, BL); s.fondo(M, q, -.23, '#1b1e22', VIDRIO, luz=.7); y0 = q[0][1]; s.reja(M, u - hw, u + hw, y0 + .05, 2.5, -.06, NE, .2, .018, 0, (1.9,)); s.fino = True; [s.caja(M, x - .05, x + .05, y0, 2.85, -.22, -.15, '#5a1f22', TABLA, 'tab') for x in (u - hw + .05, u, u + hw - .05)]; [s.caja(M, u - hw, u + hw, y - .05, y + .05, -.22, -.15, '#5a1f22', TABLA, 'tid') for y in (2.2, 2.8)]; s.fino = False; return q
        q = rect(u - hw, u + hw, 1.05, 2.8); s.jambas(M, q, .25, GR, LADRILLO); s.fondo(M, q, -.23, '#1b1e22', VIDRIO, luz=.7)
        for x in (u - hw - .2, u + hw): s.caja(M, x, x + .2, 1.02, 2.8, 0, .06, GR, LADRILLO, 'ta')
        for x0, x1, y0, y1, w in ((u - hw - .3, u + hw + .3, 2.8, 3.02, .07), (u - hw - .1, u + hw + .1, 3.02, 3.16, .07), (u - .22, u + .22, 3.16, 3.32, .07), (u - .16, u + .16, 2.72, 3.1, .11)): s.caja(M, x0, x1, y0, y1, 0, w, GR, LADRILLO, 't')
        if tipo == 'azul': caras2(s, [M(u - hw + .03, 1.75, -.05), M(u + hw - .03, 1.75, -.05), M(u + hw - .03, 2.78, -.05), M(u - hw + .03, 2.78, -.05)], '#2f66ae', TABLA)
        s.reja(M, u - hw, u + hw, 1.1, 2.5, -.08, NE, .2, .018, 0, (1.8,)); return q
    def paño(a, b, al, ba, tipo, pil=(0, 0), y1=HT):
        M = fachada(a, b); L = largo(a, b); q = [alto(M, u) for u in al] + [bajo(M, u, tipo) for u in ba]; s.pared(M, rect(0, L, -1.2, y1), q, BL)
        for x0, x1, k in ((0, .36, pil[0]), (L - .36, L, pil[1])):
            if k: s.caja(M, x0, x1, 1.0, 6.62, 0, .07, GR if k == 1 else BL, LADRILLO if k == 1 else ENLUCIDO, 't')
        s.caja(M, 0, L, 6.62, 6.7, 0, .05, GR, LADRILLO, 't'); s.caja(M, 0, L, 3.5, 3.58, 0, .03, BL, ENLUCIDO, 't')      # listón bajo la cornisa e imposta
        s.fino = True; [s.caja(M, x, x + .16, 6.78, 6.96, .03, .2, GR, LADRILLO, 'tb') for x in np.arange(.1, L - .15, .7)]; s.fino = False
        return M, L
    # este, a la playa: posiciones de los balcones medidas en perspectiva sobre la foto
    ME, LE = fachada(SE2, NE_), largo(SE2, NE_); e = [LE - x for x in (2.3, 6.7, 9.3, 12.2, 16.6, 21.2, 24.4, 27.5)]; paño(SE2, NE_, e, e, 'liso', (2, 2)); s.caja(ME, LE - 4.95, LE - 4.55, 1.0, 6.62, 0, .07, BL, ENLUCIDO, 't')
    l = largo(NE_, NO); n = fila(l, 8); paño(NE_, NO, n, n, 'granate', (1, 1))
    l = largo(NO, W1); paño(NO, W1, [2.0, 5.1, 8.2, 11.3], [2.0, 5.1, 8.2, 11.3], 'azul', (1, 0))
    l = largo(W2, SO1); paño(W2, SO1, [2.2, 5.6, 9.0, 12.4], [2.2, 5.6, 9.0, 12.4], 'azul', (0, 1))
    l = largo(SO1, SO2); paño(SO1, SO2, [l / 2], [l / 2 - .95, l / 2 + .95], 'granate', (1, 1))
    l = largo(SO2, SE1); n = fila(l, 6); paño(SO2, SE1, n, n, 'granate', (1, 1))
    l = largo(SE1, SE2); paño(SE1, SE2, [l / 2], [l / 2 - .95, l / 2 + .95], 'liso', (2, 2))
    # mirador sobre la puerta: arco granate, balcón doble y última planta con tejado a cuatro aguas
    M = fachada(W1, W2); L = largo(W1, W2); c = L / 2; pu = arco(c - 1.0, c + 1.0, 0, 3.0, .7, 8); al = [rect(x - .5, x + .5, y, y + 2.0) for x in (c - .85, c + .85) for y in (4.02, 7.9)]; HM = 10.6
    s.pared(M, rect(0, L, -1.2, HM), [pu] + al, BL); s.jambas(M, pu, .4, GR, LADRILLO, suelo=False); s.barrido(M, pu[1:] + pu[:1], [(0, 0), (0, .08), (.3, .08), (.3, 0)][::-1], GR, LADRILLO); s.fondo(M, pu, -.38, '#3a2418', TABLA, luz=.5); s.caja(M, c - .035, c + .035, 0, 3.0, -.38, -.33, '#20130c', LISO, 'tab')
    for q in al:
        x = (q[0][0] + q[1][0]) / 2; y = q[0][1]; s.jambas(M, q, .24, BL); s.fondo(M, q, -.22, '#20262c', VIDRIO, luz=.45); caras2(s, [M(x - .47, y + .55, .2), M(x + .47, y + .55, .2), M(x + .47, y + 1.98, .02), M(x - .47, y + 1.98, .02)], AZ, TABLA); s.caja(M, x - .62, x + .62, y + 2.15, y + 2.33, 0, .08, GR, LADRILLO, 't')
    for y in (4.0, 7.88): s.caja(M, c - 1.75, c + 1.75, y - .14, y, 0, .55, BL, ENLUCIDO, 't'); s.reja(M, c - 1.7, c + 1.7, y + .06, y + .98, .5, NE, .23, .02, .5, (y + .5,))
    for x in (c - 1.6, c + 1.6): s.caja(M, x - .1, x + .1, 2.65, 3.0, .1, .3, '#15161a', LISO, ''); s.caja(M, x - .03, x + .03, 2.95, 3.25, 0, .2, '#15161a', LISO, 't')
    B1, B2 = V(540.9, -3756.3), V(541.9, -3751.0)
    for p, q in ((W2, B2), (B2, B1), (B1, W1)): K = fachada(p, q); s.pared(K, rect(0, largo(p, q), HT - .6, HM), [rect(largo(p, q) / 2 - .5, largo(p, q) / 2 + .5, 8.2, 9.9)], BL); k = largo(p, q) / 2; r_ = rect(k - .5, k + .5, 8.2, 9.9); s.jambas(K, r_, .2, BL); s.fondo(K, r_, -.18, AZ, TABLA); s.caja(K, k - .62, k + .62, 10.02, 10.2, 0, .07, GR, LADRILLO, 't')
    to = [W1, W2, B2, B1]; PC = [(0, 0), (.25, 0), (.3, .35), (.7, .45), (.75, .75), (1, .8), (1, 1), (0, 1)]; s.corn(to, HM - .3, .32, .34, GR, LADRILLO, True, PC); ct = sum(to) / 4; up = lambda q, h: np.array([q[0], h, q[1]])
    for i in range(4):
        a, b = to[i], to[(i + 1) % 4]; K = fachada(a, b); ex = lambda q: up(q + n_(q - ct) * .5, HM + .04); s.tejado([ex(a), ex(b), up(ct, HM + 1.35)], TE)
        for x0, x1 in ((0, .26), (largo(a, b) - .26, largo(a, b))): s.caja(K, x0, x1, HT + .3, HM - .3, 0, .06, GR, LADRILLO, 't')
    # cornisa, zócalo y tejado en torno al patio
    s.corn(pts, HT - .06, .42, .42, GR, LADRILLO, True, PC)
    s.zoc([W2, SO1, SO2, SE1, SE2, NE_, NO, W1], 1.02, PI, SILLAR, .09, 1.2)
    I = [V(542.6, -3761.6), V(555.7, -3764.8), V(558.3, -3748.5), V(546.0, -3744.3)]; HI, HC = 6.5, HT + 2.35; ce = sum(I) / 4
    cor = [(NO, 0), (SO1, 3), (SO2, 3), (SE1, 2), (SE2, 2), (NE_, 1)]; e_ = [q + n_(q - ce) * .62 for q, _ in cor]; ca = [(q + I[k]) / 2 if k not in (2, 3) else None for q, k in cor]; c3, c2 = ((SO1 + SO2) / 2 + I[3]) / 2, ((SE1 + SE2) / 2 + I[2]) / 2; ca = [ca[0], c3, c3, c2, c2, ca[5]]
    for i in range(6):
        j = (i + 1) % 6; a, b, p, q = up(e_[i], HT + .34), up(e_[j], HT + .34), up(ca[j], HC), up(ca[i], HC); s.tejado([a, b, p] + ([q] if np.linalg.norm(p - q) > .1 else []), TE)
    s.corn([e_[k] for k in range(6)], HT + .3, .07, .14, TE, TEJA, True, [(-4, 0), (1, 0), (1, 1), (0, 1)])      # canto de las tejas
    cr = [ca[0], ca[5], c2, c3]; nI = [q + n_(ce - q) * .45 for q in I]
    for i in range(4):
        j = (i + 1) % 4; s.tejado([up(nI[i], HI), up(nI[j], HI), up(cr[j], HC), up(cr[i], HC)], TE); p, q = I[i], I[j]; K = fachada(p, q); l = largo(p, q); s.pared(K, rect(0, l, -1, HI), [], BL)
        s.cara([K(0, 0, .12), K(l, 0, .12), K(l, 3.4, .12), K(0, 3.0, .12)], '#4f6b3a', ENLUCIDO); s.caja(K, 0, l, 3.3, 3.45, 0, .9, '#d8d4c8', ENLUCIDO, 't'); s.fino = True; s.barra(K(0, 4.35, .85), K(l, 4.35, .85), .05, NE); [s.fondo(K, rect(x - .45, x + .45, 3.45, 5.5), .02, '#2c3a44', VIDRIO, luz=.3) for x in np.arange(1.5, l - 1, 2.4)]; s.fino = False
        for a, b in ((cr[i], cr[j]),): s.barra(up(a, HC + .02), up(b, HC + .02), .2, '#9a7250', LISO, 6)
    for p in (ME(LE - .1, 0, -.15), ME(LE - 4.75, 0, -.15), up(SE2, 0), up(SE1, 0)):
        s.caja(Marco(p, ME.ex, ME.ey, ME.ez), -.34, .34, HT + .1, HT + .78, -.34, .34, '#d9cbb2', SILLAR, 'a'); s.torno(p + (0, HT + .78, 0), [(.3, 0), (.14, .12), (.11, .22), (.27, .42), (.3, .55), (.16, .72), (.1, .8), (.16, .92), (.1, 1.05), (.03, 1.25), (0, 1.3)], '#d9cbb2', SILLAR, 8)
    # terraza al paseo: seis lonas blancas de la ortofoto sobre postes, y balaustrada
    f0, f1 = V(570.2, -3775.0), V(577.6, -3747.4); nT = 6
    for k in range(nT):
        a0, a1 = 1.0 + (LE - 1.8) * (1 - k / nT), 1.0 + (LE - 1.8) * (1 - (k + 1) / nT); b0, b1 = f0 + (f1 - f0) * (k + .01) / nT, f0 + (f1 - f0) * (k + .99) / nT
        p = [ME(a0 - .05, 3.35, .1), up(b0, 2.85), up(b1, 2.85), ME(a1 + .05, 3.35, .1)]; s.cara(p if np.cross(p[1] - p[0], p[2] - p[0])[1] > 0 else p[::-1], '#f6f4ee', LISO); p = [x - (0, .05, 0) for x in p]; s.cara(p if np.cross(p[1] - p[0], p[2] - p[0])[1] < 0 else p[::-1], '#dedbd2', LISO)
        for x in (p[1], p[2]) if k == nT - 1 else (p[1],): s.barra(x * (1, 0, 1) - (0, 1.2, 0), x, .09, '#eceae4', lados=6)
        s.caja(fachada(b1, b0), 0, largo(b0, b1), 2.62, 2.86, -.03, .03, '#f6f4ee', LISO, '')
    b0, b1 = V(578.0, -3747.0), V(578.6, -3731.6)
    for a, b in ((V(566.2, -3737.6), V(578.6, -3731.6)), (b1, b0)):
        K = fachada(a, b); l = largo(a, b); s.caja(K, 0, l, -1.2, .16, -.14, .14, BL, ENLUCIDO, 'a'); s.caja(K, 0, l, .82, .96, -.13, .13, BL, ENLUCIDO, ''); s.fino = True; [s.barra(K(x, .16, 0), K(x, .82, 0), .11, BL, ENLUCIDO, 4) for x in np.arange(.3, l, .34)]; s.fino = False
        for x in np.arange(0, l + .1, l / max(1, round(l / 4))): s.caja(K, x - .16, x + .16, -1.2, 1.08, -.17, .17, BL, ENLUCIDO, 'a')
    s.extra['apoyo'] = [list(map(float, ME(LE / 2, 0, 2)[[0, 2]])), list(map(float, fachada(W1, W2)(L / 2, 0, 1)[[0, 2]]))]
