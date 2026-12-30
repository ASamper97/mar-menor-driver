"""Contenedores de carga lateral (3200 l) y campana de vidrio. Escribe assets/models/contenedor.glb y sus texturas.
El plástico se hornea en blanco: el canal B del ORM guarda dónde se aplica el color de cada fracción.
Origen en el suelo, en el centro; la acera queda en x < 0 y el camión en x > 0 (allí se abre la tapa)."""
from camion_base import *
TAM = int(os.environ.get('TAM', 2048)); taller.SAL = os.environ.get('SALIDA', taller.SAL); nueva()
BW, BH, BL, BY, PY = 1.3, 1.6, 1.8, 1.27, 0.95     # ancho, alto, largo, boca y altura de los bulones
pl = dict(rug=0.5, desc=0.9, base=(0.82, 0.82, 0.8), oxido=0, churre=0.75, barro=0.75, alto=0.75, mugre=0.85, polvo=0.45, piel=1.1, tinte=True)
plastico = chapa('pe', (0.8, 0.8, 0.8), **pl); tapaM = chapa('pe_tapa', (0.86, 0.86, 0.86), **{**pl, 'alto': None, 'barro': 0.12, 'churre': 1.0, 'polvo': 0.42})
fibra = chapa('fibra', (0.8, 0.8, 0.8), **{**pl, 'rug': 0.38, 'piel': 0.5, 'churre': 0.9})
dentro = chapa('dentro', (0.45, 0.45, 0.44), 0.7, desc=0, churre=1, barro=0.9, alto=1.2, mugre=1, tinte=True)
galva = chapa('galva', (0.4, 0.41, 0.41), 0.45, 0, desc=0, churre=0.5, barro=0.6, alto=0.6, mugre=0.9)
negro = chapa('negro', (0.022, 0.023, 0.024), 0.65, desc=0, churre=0.2, barro=0.6, alto=0.6, mugre=0.4, piel=1); hondo = chapa('hondo', (0.004, 0.004, 0.004), 0.95, desc=0, churre=0, barro=0, mugre=0, polvo=0)
L = Lote(); caja, tubo, loft, torno, disco, panel = L.caja, L.tubo, L.loft, L.torno, L.disco, L.panel

# ---------------------------------------------------------------- cuba con nervios (media, x > 0)
L.grupo('cuba'); L.mit = 1; HX, HZ, R = BW / 2 - .025, BL / 2 - .03, .13
def nervio(c, a): return [(c - a - .02, 0), (c - a, 1), (c + a, 1), (c + a + .02, 0)]
P = [(0, -HZ, 0, -1, 0)]
for t, q in nervio(.36, .05): P.append((t, -HZ, 0, -1, q))
def esq(cx, cz, a0):
    for i in range(4): a = a0 + i / 3 * PI / 2; P.append((cx + math.cos(a) * R, cz + math.sin(a) * R, math.cos(a), math.sin(a), 0))
esq(HX - R, -HZ + R, -PI / 2)
for c in (-.62, .62):
    for t, q in nervio(c, .055): P.append((HX, t, 1, 0, q))
esq(HX - R, HZ - R, 0)
for t, q in nervio(.36, .05)[::-1]: P.append((t, HZ, 0, 1, q))
P.append((0, HZ, 0, 1, 0)); P = P[::-1]
k = lambda y: .84 + .16 * min(1, max(0, (y - .1) / 1.08)) ** .85
def fila(y, n, e): return [(x * k(y) + nx * (q * n * .024 + e), y, z * k(y) + nz * (q * n * .024 + e)) for x, z, nx, nz, q in P]
loft([fila(*q) for q in ((.09, 0, -.05), (.12, 0, -.004), (.2, 1, 0), (.98, 1, 0), (1.04, 0, 0), (1.065, 0, .022), (1.15, 0, .022), (1.215, 0, .004), (1.225, 0, .03), (BY, 0, .032), (BY, 0, -.012))], plastico, cierra=False, liso=42, orienta=False, bisel=0)
loft([fila(BY, 0, -.012), fila(.2, 0, -.045)], dentro, cierra=False, liso=50, orienta=False, peso=.45)
q = fila(.09, 0, -.05); L.malla([(0, .09, 0)] + q, [(0, i + 1, i) for i in range(1, len(q))], plastico, cierra=False, peso=.3)   # chapa inferior: se ve al volcar
L.mit = 0; panel(rect(-.5, -.7, .5, .7), lambda u, v, c: (u, .2 + c, -v), dentro, (), 0, peso=.4); L.mit = 1
# patas, herrajes de los costados y refuerzo de la boca
for z in (-.6, .6): caja((.2, .1, .22), (.36, .05, z), negro, 0)
L.mit = 0
for s in (-1, 1):
    z = s * (HZ * k(PY) + .012); panel(redondea([(-.24, -.2), (.24, -.2), (.2, .14), (-.2, .14)], .04, 2), lambda u, v, c, s=s: (u, PY + v, s * (abs(z) + .014 + c)), galva, (), .03, .004)
    disco(.036, .06, (0, PY, s * .885), 'z', galva, 9); disco(.05, .014, (0, PY, s * .918), 'z', galva, 10)
    for x, y in ((-.18, -.15), (.18, -.15), (-.15, .09), (.15, .09)): caja((.024, .024, .014), (x, PY + y, s * (abs(z) + .02)), galva, 0, sin='-z' if s > 0 else '+z')
# pedal hacia la acera
tubo([(-.52, .3, -.5), (-.7, .2, -.5), (-.7, .2, .5), (-.52, .3, .5)], .017, galva, 5); caja((.09, .012, .5), (-.7, .222, 0), negro, .004)
for z in (-.5, .5): caja((.03, .1, .07), (-.555, .3, z), galva, .006)
tubo([(-.6, .3, .5), (-.655, .8, .66), (-.67, 1.24, .7)], .01, galva, 5)
# charnelas
for z in (-.62, 0, .62): tubo([(-BW / 2 - .012, BY + .004, z - .07), (-BW / 2 - .012, BY + .004, z + .07)], .022, negro, 5); caja((.03, .07, .1), (-BW / 2 + .005, BY - .035, z), negro, 0)

# ---------------------------------------------------------------- tapas abombadas (media, x > 0)
SEC = [(.678, -.035), (.678, .045), (.655, .075), (.6, .125), (.5, .2), (.38, .265), (.22, .31), (0, .328)]
def cascara(nerv):
    L.mit = 1; filas = [(-.932, -.07, .96), (-.925, -.02, .985), (-.905, 0, 1)]
    for c in nerv: filas += [(c - .05, 0, 1), (c - .035, .016, 1), (c + .035, .016, 1), (c + .05, 0, 1)]
    filas += [(.905, 0, 1), (.925, -.02, .985), (.932, -.07, .96)]
    def an(z, e, kx): return [(x * kx + (e * .6 * min(1, x / .2) if y > .05 else 0), BY + (y if y < 0 else y + e * min(1, y / .26)), z) for x, y in SEC]
    A = [an(*f) for f in filas]; loft(A, tapaM, cierra=False, liso=40, orienta=False)
    for s, a in ((-1, A[0]), (1, A[-1])):   # testeros
        V = a + [(0, BY - .035, a[0][2])]; F = [(i, i + 1, len(a)) for i in range(len(a) - 1)]; L.malla(V, [f if s > 0 else f[::-1] for f in F], tapaM, cierra=False, liso=40)
        q = [(x * .97, BY + y * .93, s * .9) for x, y in SEC]; L.malla(q + [(0, BY - .033, s * .9)], [f[::-1] if s > 0 else f for f in F], dentro, cierra=False, peso=.4)
    loft([[(x * .97, BY + (y * .93), z) for x, y in SEC][::-1] for z in (-.9, .9)], dentro, cierra=False, liso=50, orienta=False, peso=.4)
ang = math.atan2(.14, .22); C0 = np.array((.5, BY + .2)); U = np.array((-math.cos(ang), math.sin(ang))); N = np.array((math.sin(ang), math.cos(ang)))
def falda(u, v, c): p = C0 + U * v + N * c; return (p[0], p[1], -u)   # plano tangente a la vertiente
def comunes():
    L.mit = 0
    for z in (-.62, 0, .62): caja((.05, .035, .1), (-.672, BY + .03, z), negro, 0)
    tubo([(.67, BY + .01, -.24), (.72, BY + .0, -.22), (.72, BY + .0, .22), (.67, BY + .01, .24)], .012, negro, 6)
L.grupo('tapa_resto', (0, 0, 4)); cascara((-.76, .76)); comunes(); L.mit = 1
panel(rect(-.58, -.17, .58, .15, .05, 3), lambda u, v, c: falda(u, v, c + .03 - abs(v) * .04), tapaM, (), .045, .01, cv=(-.08, 0, .08))
tubo([falda(-.4, -.13, .02), falda(-.38, -.14, .075), falda(.38, -.14, .075), falda(.4, -.13, .02)], .013, negro, 7)
for u in (-.45, .45): caja((.07, .04, .09), falda(u, .165, .015), negro, .008)
L.grupo('tapa_envases', (0, 0, 8)); cascara((-.78, 0, .78)); comunes(); L.mit = 1
for u in (-.42, .42):
    p = np.array(falda(u, -.02, 0)); RT = .15
    def aro(r, c, n=14): return [falda(u + math.cos(a) * r, -.02 + math.sin(a) * r, c) for a in [2 * PI * i / n for i in range(n)]]
    loft([aro(RT + .035, -.03), aro(RT + .028, .034), aro(RT, .038), aro(RT - .012, -.005)], negro, tapas=(False, False), liso=50, orienta=False); loft([aro(RT - .01, .0), aro(.03, -.03)], hondo, tapas=(False, True), liso=80, orienta=False, peso=.4)
L.grupo('tapa_papel', (0, 0, 12)); cascara((-.78, .78)); comunes(); L.mit = 1
panel(rect(-.66, -.13, .66, .09, .03, 2), lambda u, v, c: falda(u, v, c + .034), negro, [rect(-.6, -.075, .6, .045, .02, 2)], .05, .008); panel(rect(-.62, -.09, .62, .06), lambda u, v, c: falda(u, v, .004 + c), hondo, (), 0, peso=.4)
loft([[falda(u, v, c) for v, c in ((.12, .02), (.075, .062), (-.06, .115), (-.062, .1), (.07, .045), (.11, .01))] for u in (-.67, .67)], tapaM, liso=40, bisel=.003)

# ---------------------------------------------------------------- campana de vidrio en dos cascos
def planta(k, d=0, n=24):   # superelipse
    o = []
    for i in range(n // 2 + 1):
        a = -PI / 2 + PI * i / (n // 2); c, s = math.cos(a), math.sin(a); f = lambda v, p=.74: math.copysign(abs(v) ** p, v); o.append(((.625 * k + d) * f(c), (.86 * k + d) * f(s)))
    return o[::-1]
aro = lambda y, k, d=0: [(x, y, z) for x, z in planta(k, d)]; UY = .98
L.grupo('iglu', (0, 0, 16)); L.mit = 1
loft([aro(.0, .9), aro(.05, .935), aro(.3, .985), aro(.62, 1.0), aro(.9, .99), aro(.915, .99, .03), aro(UY - .012, .99, .03)], fibra, cierra=False, liso=45, orienta=False)
loft([aro(UY - .012, .99, .03), aro(UY - .012, .96), aro(.4, .95), aro(.1, .9)], dentro, cierra=False, liso=50, orienta=False, peso=.4); L.malla([(0, .1, 0)] + aro(.1, .9), [(0, i, i + 1) for i in range(1, 13)], dentro, cierra=False, peso=.3); L.malla([(0, 0, 0)] + aro(.0, .9), [(0, i + 1, i) for i in range(1, 13)], fibra, cierra=False, peso=.3)
L.mit = 0
for s in (-1, 1):
    panel(redondea([(-.2, -.17), (.2, -.17), (.16, .1), (-.16, .1)], .03, 2), lambda u, v, c, s=s: (u, .8 + v * 1.0 + .0, s * (.873 + c)), galva, (), .05, .004); disco(.034, .05, (0, PY - .06, s * .89), 'z', galva, 9); disco(.05, .014, (0, PY - .06, s * .918), 'z', galva, 10)
L.grupo('iglu_tapa', (0, 0, 20)); L.mit = 1; dom = [(UY, .99, .03), (UY + .05, .99, .03), (UY + .065, .985, 0), (1.14, .955, 0), (1.25, .89, 0), (1.36, .785, 0), (1.45, .65, 0), (1.52, .48, 0), (1.565, .27, 0), (1.58, .08, 0)]
loft([aro(*q) for q in dom], fibra, cierra=False, liso=45, orienta=False, peso=1); loft([aro(1.5, .5), aro(1.25, .86), aro(UY, .96), aro(UY, .99, .03)], dentro, cierra=False, liso=50, orienta=False, peso=.35)
def bola(u, v, c, z0): a = 1.02; q = np.array((.585, 1.2)); t, n = np.array((-math.sin(.62), math.cos(.62))), np.array((math.cos(.62), math.sin(.62))); p = q + t * v + n * c; return (p[0], p[1], z0 - u)
for z0 in (-.34, .34):
    ar = lambda r, c, n=14: [bola(math.cos(a) * r, math.sin(a) * r, c, z0) for a in [2 * PI * i / n for i in range(n)]]
    loft([ar(.15, -.09), ar(.148, .038), ar(.118, .044), ar(.105, -.01)], negro, tapas=(False, False), liso=50, orienta=False); loft([ar(.107, .0), ar(.02, -.02)], hondo, tapas=(False, True), liso=80, orienta=False, peso=.4)
L.mit = 0; torno([(1.565, .11), (1.6, .1), (1.605, .03), (1.6, 0)], galva, 12, 'y'); tubo([(0, 1.6, -.05), (0, 1.67, -.045), (0, 1.69, 0), (0, 1.67, .045), (0, 1.6, .05)], .011, galva, 6)

# ---------------------------------------------------------------- rótulos: rectángulos del lienzo de 1536 × 1024 que dibuja src/truck.js
D = Lote(); ROT = dict(etiq=(0, 0, 640, 420), bandas=(1290, 0, 120, 480), pega=(1290, 490, 230, 150), firma=(1290, 650, 240, 200), num=(1290, 860, 240, 90))
def rot(n, mapa, w, h, cv=(), cu=()): a, b, c, d = ROT[n]; D.panel(rect(-w / 2, -h / 2, w / 2, h / 2), mapa, 'v', (), 0, cu=cu, cv=cv, uvr=((a + 2) / 1536, 1 - (b + d - 2) / 1024, (a + c - 2) / 1536, 1 - (b + 2) / 1024))
D.grupo('rot_cuba')
for s in (-1, 1):
    X = lambda y: HX * k(y) + .004
    rot('etiq', lambda u, v, c, s=s: (s * X(.64 + v), .64 + v, -s * u), .92, .6, cv=(-.15, 0, .15)); rot('num', lambda u, v, c, s=s: (s * (HX + .03), 1.11 + v, -s * (u + .45)), .2, .065)
    for q in (-1, 1): rot('bandas', lambda u, v, c, s=s, q=q: (s * (X(.6 + v) + .024), .6 + v, q * .62 - s * u), .1, .44, cv=(0,))
rot('pega', lambda u, v, c: ((-.45 + u), .62 + v, HZ * k(.62 + v) + .004), .2, .13) ; rot('firma', lambda u, v, c: (.14 + u, .5 + v, HZ * k(.5 + v) + .004), .42, .33); rot('firma', lambda u, v, c: (-.1 - u, .45 + v, -HZ * k(.45 + v) - .004), .36, .3)
D.grupo('rot_iglu'); f74 = lambda z: .625 * max(1e-3, 1 - min(.999, abs(z) / .86) ** (2 / .74)) ** .37
for s in (-1, 1): rot('etiq', lambda u, v, c, s=s: (s * (f74(u) * (.992 + .008 * v) + .008), .5 + v, -s * u), .84, .55, cu=(-.35, -.28, -.2, -.1, 0, .1, .2, .28, .35), cv=(-.1, .1))

if __name__ == '__main__':
    GR = list(L.g); o = L.objeto(GR, 'todo'); esp = L.objeto(GR, 'espejo', True)
    L.desplegar(o, TAM if TAM > 1500 else 2048)
    if os.environ.get('CUENTA'): np.save(os.path.join(TMP, 'uv.npy'), np.array([c for p in o.data.polygons for i in range(1, p.loop_total - 1) for j in (0, i, i + 1) for c in o.data.uv_layers.active.data[p.loop_start + j].uv]))
    me = bpy.data.meshes.new('suelo'); me.from_pydata([(-30, -30, -.15), (30, -30, -.15), (30, 30, -.15), (-30, 30, -.15)], [], [(0, 1, 2, 3)]); bpy.context.collection.objects.link(bpy.data.objects.new('suelo', me))   # solo para la oclusión
    if os.environ.get('HORNO', '1') == '1': horno(o, 'contenedor', TAM, 82, 74, .8)
    Z = (0, 0, 0); sal = L.separar(o, GR, {g: [(g, Z)] for g in GR}); GD = list(D.g); r = D.objeto(GD, 'rot'); sal += D.separar(r, GD, {g: [(g, Z)] for g in GD}); exportar(sal, 'contenedor')
