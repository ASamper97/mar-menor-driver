"""Camión recolector de carga lateral (9 × 2,5 m, tres ejes, cabina baja). Escribe assets/models/camion.glb y sus texturas.
PH=<carpeta de Poly Haven> TMPCAM=<temporal> TAM=2048 HILOS=1 python camion.py
Coordenadas del juego: x hacia la izquierda del camión, y arriba, z hacia delante; el brazo va en x < 0, z = 1,75."""
from camion_base import *
TAM = int(os.environ.get('TAM', 2048)); taller.SAL = os.environ.get('SALIDA', taller.SAL); nueva()
W, F, T, HB, ARM = 2.5, 4.5, -4.5, 3.35, 1.75
BZ0, BZ1 = T + 0.75, ARM - 0.76
EJES = (3.0, -2.1, -3.2)

# ---------------------------------------------------------------- librea lateral: 9 × 3,6 m
def librea():
    f = os.path.join(TMP, 'librea.png'); w, h = 4096, 1638; z = np.linspace(-4.5, 4.5, w * 2)[None, :]; y = np.linspace(3.6, 0, h * 2)[:, None]
    onda = lambda a, b, c, k: a + b * np.sin((z + c) * k)
    a = np.empty((h * 2, w * 2, 3), np.uint8); a[:] = (226, 228, 223)
    for (l, col) in ((onda(1.86, .30, 0.2, .62), (98, 176, 160)), (onda(1.76, .30, 0.0, .62), (26, 108, 70)), (onda(1.42, .22, 0.5, .62), (16, 74, 50))): a[y[:, 0][:, None] < l] = col
    Image.fromarray(a).resize((w, h), Image.LANCZOS).save(f); return f
LIB = librea()

# ---------------------------------------------------------------- materiales
blanco = chapa('blanco', rug=0.26, desc=0.22, churre=0.5, barro=0.75, alto=1.25, mugre=0.7, img=LIB, abolla=0.1)
cajaM = chapa('caja', rug=0.3, desc=0.4, churre=0.6, barro=0.55, alto=1.7, mugre=0.8, img=LIB, abolla=0.35, piel=0.5)
verde = chapa('verde', (0.012, 0.13, 0.062), 0.32, desc=0.7, churre=0.6, barro=0.6, alto=1.6, mugre=0.8, abolla=0.2)
puertaM = chapa('verde_t', (0.012, 0.13, 0.062), 0.34, desc=0.85, churre=0.95, barro=0.7, alto=2.2, mugre=0.9, abolla=0.3)
amar = chapa('amarillo', (0.72, 0.36, 0.006), 0.4, desc=1.5, churre=0.45, barro=0.35, alto=None, mugre=0.95, base=(0.16, 0.14, 0.12))
amarF = chapa('amarillo_f', (0.72, 0.36, 0.006), 0.4, desc=1.2, churre=0.5, barro=0.5, alto=1.5, mugre=0.9)
chas = chapa('chasis', (0.022, 0.024, 0.026), 0.5, desc=0.4, churre=0, barro=0.85, alto=1.5, mugre=0.7, polvo=0.6)
plas = chapa('plastico', (0.028, 0.03, 0.032), 0.55, desc=0, churre=0.25, barro=0.65, alto=1.3, mugre=0.5, piel=0.9)
goma = chapa('goma', (0.012, 0.012, 0.012), 0.72, desc=0, churre=0.1, barro=0.4, alto=1.4, mugre=0.4)
hondo = chapa('hondo', (0.006, 0.006, 0.006), 0.9, desc=0, churre=0, barro=0.3, alto=1.0, mugre=0)
acero = chapa('acero', (0.42, 0.43, 0.43), 0.42, 0.85, desc=0.5, churre=0.4, barro=0.4, alto=1.4, mugre=0.8)
alu = chapa('aluminio', (0.55, 0.56, 0.57), 0.34, 0.9, desc=0, churre=0.4, barro=0.6, alto=1.4, mugre=0.7)
cromo = chapa('cromo', (0.78, 0.79, 0.8), 0.08, 1, desc=0, churre=0, barro=0.1, alto=None, mugre=0.2, polvo=0, piel=0)
roce = chapa('roce', (0.3, 0.28, 0.26), 0.45, 0.7, desc=1.6, churre=1.1, barro=0.5, alto=2.5, mugre=1, oxido=1)
espejo = chapa('espejo', (0.7, 0.73, 0.76), 0.05, 1, desc=0, churre=0, barro=0, alto=None, mugre=0.1, polvo=0, piel=0)
reflec = chapa('reflector', (0.85, 0.86, 0.87), 0.1, 1, desc=0, churre=0, barro=0, alto=None, mugre=0.15, polvo=0, piel=0)
rejilla = chapa('rejilla', (0.03, 0.03, 0.03), 0.6, 0.2, desc=0, churre=0, barro=0.5, alto=1.4, relieve=lambda x, y, z: (((x * 260).op('SINE') * (y * 260).op('SINE')) * 0.004, 0.25 + ((x * 260).op('SINE') * (y * 260).op('SINE')).rampa(-0.2, 0.3)))
peld = chapa('peldano', (0.5, 0.51, 0.52), 0.4, 0.85, desc=0, churre=0, barro=0.7, alto=1.2, relieve=lambda x, y, z: (((x * 190).op('SINE') * (z * 190).op('SINE')).rampa(0.3, 0.6) * 0.004, 0.75 + ((x * 190).op('SINE') * (z * 190).op('SINE')).rampa(0.2, 0.7) * 0.4))
forro = chapa('forro', (0.05, 0.053, 0.057), 0.75, desc=0, churre=0, barro=0, alto=None, mugre=0.3, polvo=0.3, piel=1)
claro = chapa('techo_int', (0.3, 0.3, 0.29), 0.9, desc=0, churre=0, barro=0, alto=None, mugre=0.3, polvo=0)
tela = chapa('tela', (0.035, 0.05, 0.065), 0.95, desc=0, churre=0, barro=0, alto=None, mugre=0.4, polvo=0.2, piel=2)
chaleco = chapa('chaleco', (0.42, 0.62, 0.02), 0.8, desc=0, churre=0, barro=0, alto=None, mugre=0.4, polvo=0, relieve=lambda x, y, z: (0, 1 + ((y - 1.82).op('ABSOLUTE').rampa(0.03, 0.024) + (y - 1.62).op('ABSOLUTE').rampa(0.03, 0.024)) * 0.7))
azul = chapa('mono', (0.02, 0.035, 0.08), 0.9, desc=0, churre=0, barro=0, alto=None, mugre=0.3, polvo=0)
piel = chapa('carne', (0.42, 0.2, 0.12), 0.6, desc=0, churre=0, barro=0, alto=None, mugre=0.2, polvo=0, piel=0)
nar = chapa('catadioptrico', (0.6, 0.16, 0.01), 0.18, desc=0, churre=0, barro=0.4, alto=1.3, mugre=0.3)
rojo = chapa('catadioptrico_r', (0.45, 0.012, 0.008), 0.18, desc=0, churre=0, barro=0.4, alto=1.3, mugre=0.3)
CR = (0, 6.0, 9.0)   # donde se hornean las ruedas
def dibujo(x, y, z):   # banda de rodadura: tres surcos en zigzag, tacos y laminillas; anillos en el flanco
    dy, dz = y - CR[1], z - CR[2]; a = E(dy.op('ARCTAN2', dz).k) * 0.5; r = (dy * dy + dz * dz).pot(0.5); s = lambda n: (a * n).op('SINE')
    zig = s(88) * 0.007; sur = 0
    for c in (-0.078, 0, 0.078): q = (x - c - zig).op('ABSOLUTE').rampa(0.011, 0.007); sur = q if c == -0.078 else sur.op('MAXIMUM', q)
    ax = x.op('ABSOLUTE'); hombro = s(88).rampa(0.35, 0.6) * ax.rampa(0.095, 0.1); lam = s(352).rampa(0.9, 0.97) * 0.35 * ax.rampa(0.075, 0.07); banda = r.rampa(0.482, 0.49)
    h = sur.op('MAXIMUM', hombro).op('MAXIMUM', lam) * banda; an = ((r * 520).op('SINE').rampa(0.6, 0.9) * r.rampa(0.455, 0.45) * r.rampa(0.38, 0.385)) * 0.5
    return h * -0.012 + an * 0.0012, 1 - h * 0.6
neum = chapa('neumatico', (0.021, 0.02, 0.019), 0.82, desc=0, churre=0, barro=0.42, alto=None, mugre=0.35, polvo=0, radio=0.003, relieve=dibujo)
llanta = chapa('llanta', (0.5, 0.51, 0.51), 0.45, 0.25, desc=0.5, churre=0, barro=0.72, alto=None, mugre=1, polvo=0)
tuerca = chapa('tuerca', (0.4, 0.4, 0.4), 0.4, 0.8, desc=0.8, churre=0, barro=0.5, alto=None, mugre=0.8, polvo=0)
testigo = chapa('testigo', (0.75, 0.42, 0.01), 0.5, desc=0, churre=0, barro=0.4, alto=None, mugre=0.4, polvo=0)

L = Lote(); caja, tubo, loft, torno, disco, panel = L.caja, L.tubo, L.loft, L.torno, L.disco, L.panel

# ================================================================ cabina baja
L.grupo('cuerpo')
HW, ZF, RE = 1.235, 4.44, 0.2           # semiancho, frente y radio de esquina
def deforma(x, y, z):                   # costados que se cierran y frente inclinado
    t = max(0, y - 1.3); k = min(1, max(0, (z - 3.35) / 0.8)); s = 1 if x > 0 else -1
    return (x - s * 0.034 * (t / 1.6) ** 2 * min(1, abs(x) / 1.0), y, z - k * (0.085 * t + 0.02 * t * t))
lado = lambda X, s=1: (lambda u, v, c: deforma(s * (X + c), v, u))
LR = PI / 2 * RE; UF = HW - RE + LR
def frente(u, v, c):                    # u: arco desde el centro; dobla las esquinas
    s = 1 if u >= 0 else -1; a = abs(u); xr = HW - RE; bom = 0.03 * (1 - min(1, a / xr) ** 2)
    if a <= xr: p = (a, ZF - 0.03 + bom + c)
    elif a <= UF: q = (a - xr) / RE; p = (xr + math.sin(q) * (RE + c), ZF - 0.03 - RE + math.cos(q) * (RE + c))
    else: p = (HW + c, ZF - 0.03 - RE - (a - UF))
    return deforma(s * p[0], v, p[1])
ZE = ZF - 0.03 - RE                     # donde acaba la esquina en el costado (4,21)
arc = [(3.0 + math.cos(a) * 0.63, 0.5 + math.sin(a) * 0.63) for a in np.linspace(math.radians(134), math.radians(54), 9)]
L.mit = 1; L.peso = 1.1
# puerta baja, con ventana grande y mirilla inferior
arP = [(3.0 + math.cos(a) * 0.655, 0.5 + math.sin(a) * 0.655) for a in np.linspace(math.radians(48), math.radians(12), 6)]
pue = redondea([(3.42, 2.76), (3.42, 1.06), *arP, (3.655, 0.42), (ZE - 0.006, 0.42), (ZE - 0.006, 2.76)], [.05, 0, *[0] * 6, .03, .02, .02], 3)
ven = redondea([(3.52, 1.36), (3.86, 1.36), (4.13, 1.22), (4.13, 2.66), (3.52, 2.66)], [.07, .12, .06, .07, .07], 3); mir = rect(3.78, .64, 4.13, 1.02, .05, 3)
corte = (1.75, 2.2); panel(pue, lado(HW), blanco, [ven, mir], 0.045, 0.006, cv=corte)
panel(pue, lambda u, v, c: deforma(HW - 0.05 - c, v, u), forro, [ven, mir], 0, peso=0.3)
tra = redondea([(2.56, 2.8), (2.56, arc[0][1]), *arc, (3.412, 1.01), (3.412, 2.8)], 0); vt = rect(2.74, 1.62, 3.3, 2.62, .07, 3)
panel(tra, lado(HW), blanco, [vt], 0.045, 0.004, cv=corte); panel(tra, lambda u, v, c: deforma(HW - 0.05 - c, v, u), forro, [vt], 0, peso=0.3)
panel(rect(3.42, 2.768, ZE, 2.8), lado(HW), blanco, (), 0.03, 0)
anillo = lambda P, a, b: (crece(P, a), [crece(P, -b)])
for P in (ven, vt, mir): c, h = anillo(P, 0.006, 0.026); panel(c, lado(HW - 0.004), goma, h, 0.02, 0, cv=corte, peso=0.8)
# aleta de goma del paso de rueda y guardabarros interior
al = arco(3.0, .5, .665, math.radians(140), math.radians(8), 14) + arco(3.0, .5, .615, math.radians(8), math.radians(140), 14)
panel(al, lado(HW + 0.028), plas, (), 0.09, 0.012)
G = arco(3.0, .5, .61, math.radians(172), math.radians(6), 12); L.malla([(x, y, z) for x in (0.72, HW - 0.03) for z, y in G], [(i, i + 1, i + 14, i + 13) for i in range(12)], plas, cierra=False, peso=0.35)
# estribos iluminados, tirador, bisagras, goteras
caja((0.16, 0.1, 0.52), (HW - 0.07, 0.35, 3.93), plas, 0.015); caja((0.2, 0.02, 0.46), (HW - 0.09, 0.405, 3.93), peld, 0.004); caja((0.05, 0.3, 0.05), (1.0, 0.45, 3.93), chas, 0)
caja((0.012, 0.1, 0.2), (HW + 0.001, 1.2, 3.58), hondo, 0.004); caja((0.03, 0.032, 0.17), (HW + 0.018, 1.215, 3.58), plas, 0.01, 2); disco(0.012, 0.012, (HW + 0.004, 1.12, 3.58), 'x', acero, 10)
for y in (0.72, 1.25, 1.95): caja((0.03, 0.09, 0.05), deforma(HW + 0.008, y, ZE - 0.006), plas, 0.01)
tubo([deforma(HW + 0.0, 1.5, 3.475), deforma(HW + 0.045, 1.54, 3.475), deforma(HW + 0.045, 2.3, 3.475), deforma(HW + 0.0, 2.34, 3.475)], 0.013, plas, 7)
caja((0.012, 0.045, 0.1), (HW + 0.004, 1.42, 2.66), nar, 0.005)
# retrovisores: brazo doble, espejo principal y gran angular
bm0 = deforma(HW - 0.02, 2.58, 4.14); XM, ZM = 1.43, 4.3
tubo([bm0, (HW + 0.08, 2.64, 4.24), (XM, 2.62, ZM)], 0.017, plas, 8); tubo([deforma(HW - 0.02, 1.86, 4.16), (HW + 0.06, 1.8, 4.24), (XM, 1.82, ZM)], 0.017, plas, 8)
tubo([(XM, 2.66, ZM), (XM, 1.76, ZM)], 0.014, plas, 7)
for y, h in ((2.36, 0.42), (1.98, 0.24)):
    A = [[(XM + x * k, y + v * k2, ZM + d) for x, v in redondea([(-.1, -h / 2), (.1, -h / 2), (.1, h / 2), (-.1, h / 2)], .04, 2)] for d, k, k2 in ((-0.04, 1, 1), (0.02, 1, 1), (0.06, 0.86, 0.93), (0.078, 0.55, 0.75))]
    loft(A, plas, liso=50); panel(rect(-.084, -h / 2 + .016, .084, h / 2 - .016, .03, 3), lambda u, v, c, y=y: (XM + u, y + v, ZM - 0.043 - c), espejo, (), 0)
L.mit = 0; L.peso = 1.15
# frente: marco del parabrisas, con las esquinas dobladas
lun = redondea([(-1.13, 1.33), (0, 1.27), (1.13, 1.33), (1.1, 2.7), (0, 2.72), (-1.1, 2.7)], [.1, 0, .1, .1, 0, .1], 4); CU = [q * s for s in (-1, 1) for q in (.4, .8, HW - RE, HW - RE + .07, HW - RE + .14, HW - RE + .22)]
calm = rect(-.8, .93, .8, 1.17, .04, 3)
panel(rect(-UF, .86, UF, 2.8), frente, blanco, [lun, calm], 0.045, 0.004, cu=CU, cv=(1.3, 1.75, 2.2, 2.74))
panel(rect(-UF, .86, UF, 2.8), lambda u, v, c: frente(-u, v, -0.05 - c), forro, [redondea([(-p[0], p[1]) for p in lun], 0)], 0, cu=CU, cv=(1.3, 2.2), peso=0.3)
c, h = anillo(lun, 0.006, 0.05); panel(c, lambda u, v, c: frente(u, v, c - 0.004), goma, h, 0.02, 0, cu=CU, cv=(1.75, 2.2))
# calandra: malla al fondo y tres lamas
panel(rect(-.82, .91, .82, 1.19), lambda u, v, c: frente(u, v, c - 0.035), rejilla, (), 0, cu=(-.5, 0, .5))
c, h = anillo(calm, 0.012, 0.012); panel(c, lambda u, v, c: frente(u, v, c + 0.006), plas, h, 0.04, 0.005, cu=(-.5, 0, .5))
for y in (.99, 1.05, 1.11): panel(rect(-.785, y - .017, .785, y + .017), lambda u, v, c, y=y: (lambda p: (p[0], p[1], p[2] + 0.02 * (y - v) / .017 * .3))(frente(u, v, c + 0.002)), plas, (), 0.03, 0.007, seg=2, cu=(-.5, 0, .5))
# junta bajo la luna, tapa del depósito de agua y tapa frontal
panel(rect(-1.02, 1.205, 1.02, 1.213), lambda u, v, c: frente(u, v, c + 0.0015), hondo, (), 0, cu=(-.7, -.35, 0, .35, .7))
for s in (-1, 1): panel(rect(.86 * s - .004, .87, .86 * s + .004, 1.21), lambda u, v, c: frente(u, v, c + 0.0015), hondo, (), 0)
# limpiaparabrisas
for x0, x1 in ((0.86, 0.02), (-0.1, -0.93)):
    p = lambda u, v, c: frente(u, v, c); a, b = p(x0, 1.285, .035), p((x0 + x1) / 2 - .1, 1.42, .04)
    disco(0.026, 0.05, p(x0, 1.285, .015), 'z', plas, 10); tubo([a, b], 0.011, plas, 5); tubo([p(x0 - .05, 1.37, .025), p((x0 + x1) / 2, 1.385, .03), p(x1, 1.4, .025)], [.007, .012, .007], goma, 5)
# techo: tapa redondeada con canalón
def planta(d, n=3):   # contorno en planta metido d hacia dentro
    o = []
    r = max(.03, RE - d); X, Z1, Z0 = HW - d - .031, ZE + RE - d - .16, 2.56 + d
    for cx, cz, a0, rr in ((X - r, Z1 - r, 0, r), (-X + r, Z1 - r, 1, r), (-X + .05, Z0 + .05, 2, .05), (X - .05, Z0 + .05, 3, .05)):
        for i in range(n + 1): a = (a0 + i / n) * PI / 2; o.append((cx + math.cos(a) * rr, cz + math.sin(a) * rr))
    return o
bajo = lambda P, y: [(x, y, z) for x, z in P]
loft([bajo(planta(-.004), 2.785), bajo(planta(-.012), 2.80), bajo(planta(-.012), 2.83), bajo(planta(.004), 2.87), bajo(planta(.05), 2.925), bajo(planta(.13), 2.965), bajo(planta(.3), 2.99), bajo(planta(.7), 3.0)], blanco, tapas=(False, True), liso=60, peso=0.7)
caja((2.3, .012, 1.6), (0, 2.77, 3.4), claro, 0, sin='+y+x-x+z-z', peso=0.25)
panel(rect(-1.2, .9, 1.2, 2.8), lambda u, v, c: (-u, v, 2.56 - c), blanco, (), 0, peso=0.3); panel(rect(-1.2, .9, 1.2, 2.8), lambda u, v, c: (u, v, 2.6 + c), forro, (), 0, peso=0.25)
# visera con luces de gálibo, bases de rotativos, bocina, antena y escotilla
panel(redondea([(-1.0, 2.62), (1.0, 2.62), (1.02, 2.76), (-1.02, 2.76)], .03, 2), lambda u, v, c: frente(u, v, c + .02 + (2.76 - v) * .9), plas, (), 0.02, 0.006, cu=(-.7, -.35, 0, .35, .7), dorso=True)
for x in (-.75, .75): disco(.1, .1, (x, 3.02, 3.5), 'y', plas, 16, .012)
caja((.62, .05, .52), (0, 3.02, 3.05), plas, .02, 2, peso=.6); tubo([(.5, 2.99, 2.8), (.52, 3.65, 2.6)], [.008, .004], plas, 5)
for x in (-.13, .13): torno([(-.22, .02), (-.05, .022), (.1, .032), (.17, .058), (.16, .05), (.05, .02)], cromo, 12, 'z', (x, 3.05, 3.55)); caja((.03, .06, .05), (x, 3.0, 3.42), chas, 0)
# paragolpes envolvente con hueco de faros
UB = UF + .02; far = lambda s: redondea([(s * .6, .52), (s * 1.1, .55), (s * 1.12, .8), (s * .66, .8)][::s], .035, 2); ent = rect(-.5, .42, .5, .64, .03, 3)
panel(redondea([(-UB, .42), (-1.0, .31), (1.0, .31), (UB, .42), (UB, .855), (-UB, .855)], [.02, .1, .1, .02, .02, .02], 3), lambda u, v, c: (lambda p: (p[0], p[1], p[2]))(frente(u, v, c + .062 - .05 * max(0, (v - .8) / .055) ** 2 * .3)), blanco, [far(1), far(-1), ent], .06, .014, 1, cu=CU, cv=(.6,))
panel(rect(-.52, .4, .52, .66), lambda u, v, c: frente(u, v, c + .02), rejilla, (), 0, cu=(0,)); caja((.98, .025, .03), (0, .53, ZF + .035), plas, .008)
caja((.56, .13, .014), (0, .375, ZF + .058), plas, .004); caja((.16, .12, .012), (.72, .4, ZF + .038), plas, .004); disco(.018, .03, (.72, .4, ZF + .045), 'z', acero, 10)
panel(redondea([(-.95, .24), (.95, .24), (1.02, .33), (-1.02, .33)], .02, 2), lambda u, v, c: frente(u, v, c + .02), plas, (), .03, .008, cu=CU)
for s in (-1, 1):
    panel(rect(s * .88 - .3, .5, s * .88 + .3, .82), lambda u, v, c: frente(u, v, c - .045), plas, (), 0, cu=[s * q for q in (HW - RE, HW - RE + .07, HW - RE + .14)])
    for x, r in ((.755, .098), (.965, .088)):
        q = frente(s * x, .67, .0); torno([(-.045, .03), (-.03, r * .6), (0, r * .88), (.028, r), (.034, r * 1.07), (.02, r * 1.12), (-.04, r * 1.12)], reflec, 16, 'z', q); disco(r * .42, .03, (q[0], q[1], q[2] - .03), 'z', cromo, 14)
    disco(.05, .02, (s * .8, .37, ZF + .045), 'z', plas, 14); disco(.04, .022, (s * .8, .37, ZF + .047), 'z', reflec, 14)

# ---------------------------------------------------------------- interior
L.peso = .4
caja((2.36, .04, 1.75), (0, .74, 3.42), forro, 0, sin='-y'); caja((2.2, .5, .85), (0, 1.0, 3.0), forro, .02, sin='-y')
sal = [(3.9, 1.05), (3.86, 1.2), (3.9, 1.36), (4.0, 1.42), (4.22, 1.36), (4.3, 1.3), (4.3, 1.05)]; loft([[(x, y, z) for z, y in sal] for x in (-1.16, 1.16)], forro, bisel=.012)
caja((.5, .13, .02), (.55, 1.345, 3.89), hondo, .006, giro=(-.5, 0, 0)); caja((.3, .2, .025), (.08, 1.36, 3.9), hondo, .008, giro=(-.3, .35, 0)); caja((.3, .5, .3), (0, .98, 3.98), forro, .02)
P0 = np.array((.55, 1.5, 3.74)); ti = math.radians(35); U1, U2 = np.array((1, 0, 0)), np.array((0, math.cos(ti), math.sin(ti)))
an = [tuple(P0 + (U1 * math.cos(a) + U2 * math.sin(a)) * .225) for a in np.linspace(0, 2 * PI, 17)]; tubo(an, .016, goma, 5, tapas=False)
for a in (PI, 0, -PI / 2): tubo([tuple(P0), tuple(P0 + (U1 * math.cos(a) + U2 * math.sin(a)) * .22)], .016, forro, 5, tapas=False)
disco(.06, .04, tuple(P0), 'z', forro, 12); tubo([tuple(P0), (.55, 1.25, 3.98)], .035, forro, 8)
def asiento(x, w):
    caja((w, .15, .5), (x, 1.33, 3.2), tela, .05); caja((w * .96, .68, .13), (x, 1.75, 2.93), tela, .05, giro=(.14, 0, 0)); caja((w * .55, .19, .1), (x, 2.2, 2.87), tela, .04, giro=(.14, 0, 0))
asiento(.55, .5); asiento(-.28, .46); asiento(-.8, .46); caja((.4, .2, .4), (.55, 1.18, 3.2), forro, .02)
# conductor: esqueleto con grosor, suavizado
def cuerpo(nodos, aristas, mat, caras, sub=2, peso=.6):
    me = bpy.data.meshes.new('sk'); me.from_pydata([B(p[:3]) for p in nodos], aristas, []); o = bpy.data.objects.new('sk', me); bpy.context.collection.objects.link(o); taller.activar(o)
    o.modifiers.new('s', 'SKIN'); bpy.context.view_layer.update()
    for v, p in zip(me.skin_vertices[0].data, nodos): v.radius = p[3:5]
    o.modifiers.new('u', 'SUBSURF').levels = sub; d = o.modifiers.new('d', 'DECIMATE'); dg = bpy.context.evaluated_depsgraph_get(); n = len(o.evaluated_get(dg).data.polygons); d.ratio = min(1, caras / (n * 2)); taller.aplicar(o)
    V = [(v.co.x, v.co.z, -v.co.y) for v in o.data.vertices]; Q = [tuple(p.vertices) for p in o.data.polygons]; bpy.data.objects.remove(o); L.malla(V, Q, mat, liso=80, peso=peso)
cx = .55
cuerpo([(cx, 1.42, 3.12, .16, .12), (cx, 1.62, 3.07, .15, .11), (cx, 1.84, 3.06, .175, .115), (cx, 1.97, 3.07, .1, .08), (cx + .19, 1.93, 3.08, .07, .07), (cx - .19, 1.93, 3.08, .07, .07), (cx + .235, 1.82, 3.14, .058, .058), (cx - .235, 1.82, 3.14, .058, .058)], [(0, 1), (1, 2), (2, 3), (3, 4), (3, 5), (4, 6), (5, 7)], chaleco, 320)
for s in (-1, 1):
    cuerpo([(cx + s * .235, 1.84, 3.13, .052, .052), (cx + s * .275, 1.62, 3.3, .042, .042), (cx + s * .235, 1.57, 3.42, .036, .036), (cx + s * .2, 1.58, 3.62, .03, .03), (cx + s * .19, 1.59, 3.7, .034, .026)], [(0, 1), (1, 2), (2, 3), (3, 4)], azul, 90)
    cuerpo([(cx + s * .1, 1.44, 3.14, .085, .08), (cx + s * .13, 1.46, 3.5, .07, .07), (cx + s * .13, 1.15, 3.62, .052, .052), (cx + s * .13, .84, 3.66, .05, .05), (cx + s * .13, .8, 3.8, .045, .04)], [(0, 1), (1, 2), (2, 3), (3, 4)], azul, 90)
cuerpo([(cx, 1.96, 3.06, .06, .06), (cx, 2.03, 3.08, .057, .062), (cx, 2.105, 3.11, .068, .088), (cx, 2.2, 3.1, .083, .102)], [(0, 1), (1, 2), (2, 3)], piel, 200); caja((.026, .04, .03), (cx, 2.125, 3.2), piel, .01); caja((.15, .034, .05), (cx, 2.158, 3.183), hondo, .012)   # gafas de sol
for s in (-1, 1): caja((.02, .05, .03), (cx + s * .083, 2.13, 3.09), piel, .008); disco(.042, .075, (cx + s * .19, 1.6, 3.72), 'z', piel, 8, .018)
torno([(2.185, .1), (2.23, .104), (2.275, .088), (2.3, .05), (2.305, 0)], azul, 14, 'y', (cx, 0, 3.095)); caja((.15, .012, .1), (cx, 2.195, 3.215), azul, .005)

# ================================================================ bastidor
L.peso = .36; L.mit = 1; ZT = EJES[1:]
CC = [(.0, -.135), (.07, -.135), (.07, -.127), (.008, -.127), (.008, .127), (.07, .127), (.07, .135), (0, .135)]
loft([[(.39 + (.07 - a), .74 + b, z) for a, b in CC] for z in (T + .2, 3.9)], chas); caja((.1, .1, BZ1 - BZ0), (.42, .95, (BZ0 + BZ1) / 2), chas, 0)
for z in ZT:   # ballestas, asiento y bridas
    for i in range(4): caja((.09, .016, 1.05 - i * .2), (.53, .665 - i * .02, z), chas, 0)
    caja((.13, .1, .16), (.53, .58, z), chas, .01); disco(.2, .05, (.86, .5, z), 'x', chas, 16)
    for d in (-.06, .06): tubo([(.49, .72, z + d), (.49, .52, z + d)], .011, acero, 5); tubo([(.57, .72, z + d), (.57, .52, z + d)], .011, acero, 5)
    A = arco(z, .5, .59, math.radians(155 if z == ZT[1] else 88), math.radians(92 if z == ZT[1] else 25), 6); L.malla([(x, y, zz) for x in (.92, 1.23) for zz, y in A] + [(x, y - .012, zz) for x in (.92, 1.23) for zz, y in A], [(i, i + 1, i + 8, i + 7) for i in range(6)] + [(i + 14, i + 21, i + 22, i + 15) for i in range(6)] + [(i + 7, i + 8, i + 22, i + 21) for i in range(6)], plas, cierra=False, peso=.7, liso=60)
caja((.31, .02, .52), (1.075, 1.0, -2.65), plas, .004, peso=.7)
for i in range(4): caja((.09, .016, 1.3 - i * .25), (.55, .665 - i * .02, 3.0), chas, 0)
for x in (.93,): caja((.3, .55, .014), (1.075, .5, ZT[1] - .62), goma, .004, peso=.8); caja((.32, .04, .03), (1.075, .79, ZT[1] - .62), acero, .005)
for z in (-3.65, -.3): caja((.75, .08, .06), (.83, .93, z), chas, .006)
# protección lateral de aluminio
L.peso = .8
for y in (.5, .8): loft([[(1.2 + a, y + b, z) for a, b in redondea([(-.014, -.055), (.014, -.055), (.014, .055), (-.014, .055)], .012, 2)] for z in (-1.46, -.32)], alu, liso=50)
for z in (-1.3, -.5): caja((.05, .52, .06), (1.165, .7, z), chas, .006); tubo([(1.15, .92, z), (.46, .82, z)], .028, chas, 6, tapas=False, peso=.4)
# trasera: pilotos en su caja, soporte
caja((.6, .2, .08), (.94, .76, -4.43), plas, .02, 2); caja((.09, .16, .36), (.7, .76, -4.25), chas, 0); caja((.1, .1, .012), (.735, .76, -4.476), rojo, .004); caja((.13, .06, .012), (1.0, .56, -4.44), rojo, .005)
for z in (-3.3, -1.2, .6): caja((.018, .05, .1), (1.226, .955, z), nar, .006)
L.mit = 0; L.peso = .4
for z in (-4.05, -2.65, -1.2, .4, 1.7, 3.55): caja((.76, .16, .08), (0, .74, z), chas, 0)
for z in ZT: tubo([(-.95, .5, z), (-.25, .5, z), (-.18, .5, z), (.18, .5, z), (.25, .5, z), (.95, .5, z)], [.075, .08, .17, .17, .08, .075], chas, 12); torno([(-.2, .07), (-.12, .16), (0, .19), (.05, .19)], chas, 14, 'z', (0, .5, z + .1))
tubo([(0, .5, ZT[0] + .2), (0, .66, 2.2)], .055, acero, 10); tubo([(0, .5, ZT[1]), (0, .5, ZT[0])], .045, acero, 8); tubo([(-.95, .5, 3.0), (-.6, .44, 3.0), (.6, .44, 3.0), (.95, .5, 3.0)], .06, chas, 8)
caja((.75, .6, 1.2), (0, .72, 3.05), chas, .05); caja((.5, .4, .8), (0, .66, 1.9), chas, .05); torno([(-.3, .1), (-.2, .13), (.2, .13), (.3, .1)], acero, 12, 'z', (0, .66, 1.2))
for x in (.2, -.2): tubo([(x, .78, -4.2), (x + .02, .8, 0), (x, .78, 2.4)], .014, goma, 5, tapas=False)
for z in (-1.0, -.45): torno([(-.24, 0), (-.23, .08), (-.19, .115), (.19, .115), (.23, .08), (.24, 0)], chas, 14, 'x', (0, .52, z), peso=.4)
caja((2.36, .14, .1), (0, .47, -4.4), chas, .015, peso=.8); caja((1.24, .03, .2), (0, .87, -4.32), peld, .006, peso=.7); caja((.62, .16, .014), (0, .66, -4.462), plas, .004); caja((.7, .22, .1), (0, .7, -4.4), chas, .01)
for s in (-1, 1): caja((.08, .3, .08), (s * .5, .6, -4.32), chas, 0)
# izquierda: depósito de gasóleo, aditivo y calderín; derecha: escape, baterías
L.peso = .85; dep = rect(-.27, -.28, .27, .28, .12, 4)
loft([[(.93 + a * k, .67 + b * k, z) for a, b in dep] for z, k in ((-.12, .93), (-.1, 1), (1.02, 1), (1.04, .93))], alu, liso=50)
for z in (.12, .8): c = crece(dep, .008); panel(c, lambda u, v, c, z=z: (.93 + u, .67 + v, z + .03 + c), acero, [dep], .06, 0, dorso=True, peso=.5); caja((.06, .5, .05), (.63, .72, z), chas, 0)
disco(.055, .05, (1.21, .83, .9), 'x', plas, 14, .008); disco(.07, .02, (1.195, .83, .9), 'x', acero, 14)
caja((.4, .44, .4), (.96, .66, 1.33), plas, .035, 2); disco(.045, .04, (1.17, .78, 1.33), 'x', chapa('azul_aditivo', (.02, .12, .45), .5, desc=0), 12, .006)
caja((.36, .5, .55), (.98, .68, 1.95), plas, .03, 2); tubo([(1.0, .95, 1.75), (1.0, 1.02, 1.75)], .03, acero, 8)
caja((.44, .5, .7), (-.95, .68, -.0), acero, .05, 2)   # silencioso
for i in range(7): caja((.01, .03, .56), (-1.174, .52 + i * .052, 0), chas, .003, peso=.5)
tubo([(-.95, .46, -.2), (-.95, .33, -.24), (-1.08, .3, -.28), (-1.18, .3, -.3)], .05, acero, 10); caja((.4, .4, .5), (-.97, .66, .72), plas, .03, 2)
for z in (.6, .84): caja((.01, .08, .04), (-1.176, .8, z), acero, .003)

# ================================================================ tolva de carga
L.peso = .85; Z0, Z1, XR = ARM - .75, ARM + .73, -1.09
caja((.05, 1.95, 1.48), (1.195, 1.98, ARM), verde, .006, sin='-x'); caja((.05, 1.75, 1.48), (XR - .02, 1.88, ARM), verde, .006, sin='+x'); caja((2.4, 1.98, .05), (0, 1.99, Z1 + .02), verde, .006, sin='-z', peso=.6)
L.peso = .4
caja((.012, 1.7, 1.44), (1.16, 2.1, ARM), roce, 0, sin='+x'); caja((.012, 1.5, 1.44), (XR + .015, 2.0, ARM), roce, 0, sin='-x'); caja((2.26, 1.75, .012), (0, 2.1, Z1 - .01), roce, 0, sin='+z'); caja((2.26, .02, 1.46), (0, 1.27, ARM), roce, 0, sin='-y')
caja((2.24, 1.0, .05), (0, 1.8, Z0 + .03), roce, .01); caja((2.24, .08, .5), (0, 2.32, Z0 + .22), roce, .012); caja((2.3, .9, .03), (0, 2.8, Z0 + .01), hondo, 0)
for x in (-.7, 0, .7): caja((.1, .9, .04), (x, 1.8, Z0 + .07), roce, .01)
caja((2.3, .05, 1.5), (0, 1.02, ARM), chas, 0)
L.peso = 1
caja((.09, .08, 1.5), (1.195, 2.98, ARM), verde, .012, 2); caja((.09, .08, 1.5), (XR - .02, 2.78, ARM), roce, .012, 2); caja((2.46, .08, .1), (0, 3.0, Z1 + .02), verde, .012, 2)
for z in (Z0 + .1, ARM - .02, Z1 - .08): caja((.05, 1.86, .09), (1.225, 1.98, z), verde, .008); caja((.05, 1.66, .08), (XR - .055, 1.88, z), verde, .008)
for y in (1.12, 2.05): caja((.045, .09, 1.46), (1.222, y, ARM), verde, .008)
panel(rect(-.2, -.24, .2, .24, .03, 3), lambda u, v, c: (1.228 + c, 1.55 + v, ARM + .36 - u), verde, (), .02, .005); caja((.02, .09, .03), (1.24, 1.55, ARM + .21), acero, .005)
for y in (1.38, 1.72): caja((.03, .06, .03), (1.236, y, ARM + .57), acero, .005)
caja((.09, .34, .26), (1.27 - .02, 2.45, ARM + .33), plas, .012); disco(.022, .03, (1.302, 2.54, ARM + .33), 'x', rojo, 12); disco(.03, .012, (1.292, 2.54, ARM + .33), 'x', testigo, 12)
for i, y in enumerate((2.46, 2.4, 2.34)): disco(.012, .016, (1.298, y, ARM + .28), 'x', acero, 8); disco(.012, .016, (1.298, y, ARM + .38), 'x', acero, 8)
# escalerilla
for z in (Z0 + .16, Z0 + .52): tubo([(1.24, 1.0, z), (1.285, 1.06, z), (1.285, 2.95, z), (1.24, 3.0, z)], .015, alu, 7)
for i in range(7): tubo([(1.285, 1.14 + i * .28, Z0 + .16), (1.285, 1.14 + i * .28, Z0 + .52)], .013, alu, 6, tapas=False)
# grupo hidráulico: latiguillos y electroválvulas
for i in range(4): tubo([(-.55 - i * .05, 3.4, BZ1 - .1), (-.6 - i * .05, 3.2, Z0 + .05), (-1.0, 2.9 - i * .05, Z0 + .06 + i * .02), (-1.13, 2.3, ARM - .56 + i * .025), (-1.13, 1.2, ARM - .56 + i * .025)], .012, goma, 6, tapas=False, peso=.6)
caja((.12, .22, .26), (-1.16, 1.18, ARM - .56), acero, .01)

# guías del elevador en U, pletinas, cilindro y topes
for d in (-.35, .35):
    U = [(-.055, -.07), (.055, -.07), (.055, .07), (-.055, .07), (-.055, .054), (.04, .054), (.04, -.054), (-.055, -.054)]
    loft([[(-1.195 + a, y, ARM + d + b) for a, b in U] for y in (.6, 3.28)], acero)
    for y in (.95, 1.6, 2.25, 2.85): caja((.09, .16, .2), (-1.13, y, ARM + d * 1.18), verde, .008)
    for y in (.7, 3.18):
        for b in (-.03, .03): disco(.012, .012, (-1.262, y + b, ARM + d * .8), 'x', acero, 6)
for y in (.64, 3.24): caja((.13, .12, .86), (-1.19, y, ARM), amarF, .012, 2)
for d in (-.35, .35): caja((.75, .1, .08), (-.8, .7, ARM + d), chas, .006, peso=.5)
tubo([(-1.18, .7, ARM), (-1.18, 2.0, ARM)], .046, plas, 12); tubo([(-1.18, 2.0, ARM), (-1.18, 3.2, ARM)], .026, cromo, 10); torno([(1.98, .05), (2.04, .05)], acero, 12, 'y', (-1.18, 0, ARM))

# ================================================================ caja compactadora: chapa curvada, cercos y refuerzo inferior
def seccion(d=0, n=6, bom=.028, y0=1.0, y1=3.36, r=.26):   # contorno (x, y) de media caja, desde abajo; d: hacia fuera
    X = 1.215 + d; o = []
    for i in range(6): q = i / 5; y = y0 + (y1 - r - y0) * q; o.append((X - bom + bom * math.sin(PI * min(1, q * .5 + .25)) * 1.0 + (0), y))
    xk = o[-1][0]
    for i in range(1, n + 1): a = i / n * PI / 2; o.append((xk - r + math.cos(a) * r, y1 - r + math.sin(a) * (r + d)))
    o.append((0, y1 + d + .025)); return o
L.mit = 1; za, zb = BZ0 + .13, BZ1 - .11; S0 = seccion()
loft([[(x, y, z) for x, y in S0[:9]] for z in (za, (za + zb) / 2, zb)], cajaM, cierra=False, liso=50, peso=1.25, orienta=False)
L.mit = 0
Sr = [(-x, y) for x, y in S0[8:-1]] + [S0[-1]] + [(x, y) for x, y in S0[8:-1]][::-1]; loft([[(x, y, z) for x, y in Sr[::-1]] for z in (za, zb)], cajaM, cierra=False, liso=50, peso=.6, orienta=False)
L.mit = 1
def cerco(z0, z1, d, mat, hueco=.13, bis=.01, **k):   # aro que abraza la caja (media sección)
    a = seccion(d); b = [(max(0, x - hueco), y if y < 1.1 else y - (hueco if i > 5 else 0) * min(1, (i - 5) / 6)) for i, (x, y) in enumerate(a)]; c = a + b[::-1]; n = len(c); V = [(x, y, z) for z in (z0, z1) for x, y in c]; m = len(a)
    Q = [(i, i + 1, i + 1 + n, i + n) for i in range(m - 1)] + [(i, i + 1, i + 1 + n, i + n) for i in range(m, n - 1)] + [(n - 1, 0, n, 2 * n - 1)] + [(i, n - 1 - i, n - 2 - i, i + 1) for i in range(m - 1)] + [(i + n, i + 1 + n, 2 * n - 2 - i, 2 * n - 1 - i) for i in range(m - 1)]
    L.malla(V, Q, mat, bis, 1, liso=50, **k)
cerco(BZ0 + .0, BZ0 + .15, .02, verde); cerco(BZ1 - .13, BZ1, .02, verde); zm = (za + zb) / 2
caja((.07, .15, zb - za), (1.2, 1.05, zm), verde, .01, 2); caja((.5, .05, zb - za + .2), (.95, .98, zm), chas, 0, peso=.4)
for z in np.linspace(za + .3, zb - .3, 7): caja((.05, .1, .05), (1.1, .955, z), chas, 0, peso=.4)
for z in (BZ0 + .075, BZ1 - .065): caja((.05, .1, .09), (1.17, 3.36, z), verde, .015); disco(.03, .012, (1.198, 3.375, z), 'x', hondo, 12)
caja((.05, .05, zb - za - .1), (.82, 3.40, zm), blanco, .01, peso=.5)
for y in (1.35, 3.0): caja((.016, .045, .1), (1.24, y, BZ1 - .065), nar, .005)
caja((.07, .2, .17), (1.21, HB - 1.86, BZ0 - .02), verde, .02); disco(.03, .13, (1.2, HB - 1.86, BZ0 - .05), 'x', acero, 12, .004)
caja((.14, .1, .08), (.9, 3.46, BZ0 + .1), plas, .02, 2); caja((.12, .08, .01), (.9, 3.46, BZ0 + .056), reflec, .003); caja((.03, .06, .03), (.9, 3.4, BZ0 + .1), chas, 0)
L.mit = 0; L.peso = .45
panel(rect(-1.07, 1.1, 1.07, 3.25), lambda u, v, c: (-u, v, BZ0 + 1.1 + c * -1), roce, (), 0)   # placa expulsora al fondo
for s in (-1, 1): panel(rect(BZ0, 1.05, BZ0 + 1.12, 3.25), lambda u, v, c, s=s: (s * (1.08 - c), v, u), roce, (), 0)
caja((2.2, .02, 1.12), (0, 1.1, BZ0 + .56), roce, 0, sin='-y+x-x'); caja((2.2, .02, 1.12), (0, 3.26, BZ0 + .56), roce, 0, sin='+y+x-x')
for x in (-.6, 0, .6): caja((.09, 2.0, .05), (x, 2.15, BZ0 + 1.06), roce, .01)
panel([(-1.1, 1.0), (1.1, 1.0), (1.1, 3.2), (-1.1, 3.2)], lambda u, v, c: (u, v, BZ1 - .02 + c), verde, (), 0)
caja((.8, .07, .6), (0, 3.42, zm + .9), blanco, .02, 2); tubo([(-.2, 3.46, zm + .68), (-.2, 3.5, zm + .68), (.2, 3.5, zm + .68), (.2, 3.46, zm + .68)], .011, acero, 6); disco(.1, .05, (0, 3.42, BZ0 + .2), 'y', plas, 16, .008)
for x in (-.55, -.6, -.65, -.7): tubo([(x, 3.425, BZ0 + .1), (x, 3.425, BZ1 - .05)], .012, goma, 5, tapas=False)
for z in (za + .5, zm, zb - .5): caja((.24, .02, .05), (-.62, 3.435, z), acero, .004)

# ================================================================ portón (respecto a su bisagra)
L.grupo('porton', (0, HB, BZ0 - 8)); PER = [(0, 0), (.36, -.1), (.45, -.2), (.69, -1.05), (.7, -1.17), (.62, -2.16), (.56, -2.25), (0, -2.3)]
def atras(y):
    for (a, b), (c, d) in zip(PER[1:-1], PER[2:]):
        if d <= y <= b: return a + (c - a) * (b - y) / (b - d)
    return 0
cont = redondea([(-z, y) for z, y in PER], [0, .1, .12, .1, .1, .08, .05, 0], 3); wp = 1.12
def losa(x0, x1, d, bis=.008, **k): c = crece(cont, -d) if d else cont; panel(c, lambda u, v, c: (x1 + c, v, u), puertaM, (), x1 - x0, bis, dorso=True, liso=50, **k)
c0 = crece(cont, -.05); loft([[(x, y, z) for z, y in c0][::-1] for x in (-wp + .03, wp - .03)], puertaM, tapas=(False, False), orienta=False, liso=50, peso=1.1)
losa(wp - .07, wp, 0, peso=.85); losa(-wp, -wp + .07, 0, peso=.85)
for x in (-.38, .38): losa(x - .035, x + .035, .012, peso=.75)
rec = lambda y: math.atan2(atras(y - .05) - atras(y + .05), .1)
for y, h in ((-.52, .07), (-1.11, .11), (-2.1, .13)): caja((2 * wp - .12, h, .07), (0, y, -atras(y) + .03), puertaM, .01, giro=(rec(y), 0, 0))
caja((2 * wp - .1, .1, .5), (0, -2.33, -.3), chas, .02); caja((2 * wp + .02, .06, .12), (0, -2.32, -.03), goma, .01); tubo([(.5, -2.35, -.46), (.5, -2.5, -.46)], .028, acero, 8)
panel(rect(-wp + .05, -2.24, wp - .05, -.04), lambda u, v, c: (u, v, -.012 + c), roce, (), 0, peso=.45)
tubo([(-1.06, .03, -.03), (1.06, .03, -.03)], .034, acero, 10)
for x in (-.95, -.38, .38, .95): caja((.08, .12, .24), (x, .02, -.1), puertaM, .015, 2)
L.mit = 1
za1 = -atras(-1.45); tubo([(.98, -1.22, za1 + .02), (.98, -1.22, za1 - .055), (.98, -1.62, za1 - .04), (.98, -1.62, za1 + .04)], .014, amarF, 7)
caja((.05, .32, .12), (1.135, -2.1, -.1), acero, .015); disco(.04, .06, (1.16, -2.0, -.1), 'x', roce, 14, .006); disco(.03, .1, (1.16, -.78, -.3), 'x', acero, 12, .004); caja((.05, .18, .18), (1.13, -.78, -.3), puertaM, .03, 2)
yl = -.3; caja((.34, .13, .05), (.86, yl, -atras(yl) - .0), plas, .02, 2)
# tablero de franjas
yb = -1.78; L.mit = 0; it = rec(yb); caja((2.02, .34, .02), (0, yb, -atras(yb) - .02), acero, .004, giro=(it, 0, 0))
for x in (-.9, -.3, .3, .9):
    for d in (-.14, .14): disco(.011, .01, (x, yb + d, -atras(yb + d) - .034), 'z', acero, 6)

# ================================================================ cilindros del portón
L.grupo('camisa', (0, 6, 12)); L.mit = 1; tubo([(1.2, 0, 0), (1.2, 1.0, 0)], .037, chas, 12); disco(.043, .05, (1.2, 1.0, 0), 'y', acero, 12, .006); disco(.045, .05, (1.2, .02, 0), 'x', acero, 12, .006)
L.grupo('vastago', (0, 9, 12)); L.mit = 1; tubo([(1.2, -.94, 0), (1.2, 0, 0)], .021, cromo, 10)

# ================================================================ brazo
L.grupo('carro', (-6, 6, 0)); caja((.03, .46, .84), (0, 0, 0), amar, .01)
for y in (-.17, .17): caja((.05, .07, .62), (-.03, y, 0), amar, .012)
for z in (-.35, .35):
    for y in (-.16, .16): disco(.045, .05, (.02, y, z), 'x', acero, 12, .006); disco(.014, .012, (-.02, y, z), 'x', acero, 6)
for z in (-.2, .2): caja((.1, .3, .025), (-.055, 0, z), amar, .01)
caja((.03, .2, .05), (-.02, .05, .36), goma, .008)
L.grupo('viga', (-9, 6, 0))
def tramo(x0, x1, h, w, m): loft([[(x, a, b) for a, b in rect(-h / 2, -w / 2, h / 2, w / 2, .02, 2)] for x in (x0, x1)], m, liso=50)
tramo(-.42, 0, .18, .36, amar); tramo(-.8, -.38, .14, .29, amar); tramo(-1.0, -.76, .1, .22, acero); caja((.03, .2, .38), (-.41, 0, 0), amar, .006); caja((.025, .16, .31), (-.79, 0, 0), amar, .006)
tubo([(0, .13, .06), (-.55, .13, .06)], .03, plas, 10); tubo([(-.55, .13, .06), (-.95, .13, .06)], .017, cromo, 8); tubo([(0, .11, -.09), (-.5, .16, -.1), (-.9, .08, -.08)], .012, goma, 6)
BW, BL = 1.3, 1.8; DP, PZ = BW / 2 + .055, BL / 2 + .078
L.grupo('pinza', (-13, 6, 0)); loft([[(DP + a, b, z) for a, b in rect(-.032, -.1, .032, .1, .018, 2)] for z in (-PZ - .05, PZ + .05)], amar, liso=50); caja((.05, .32, .52), (DP + .01, 0, 0), amar, .015, 2)
for s in (-1, 1): disco(.036, .28, (DP, 0, s * PZ), 'y', acero, 14, .008); disco(.02, .32, (DP, 0, s * PZ), 'y', acero, 6); caja((.035, .15, .24), (DP - .035, 0, s * .55), goma, .012); tubo([(DP + .05, .06, s * .2), (DP + .05, .06, s * .62)], .024, plas, 9); tubo([(DP + .05, .06, s * .62), (DP + .03, .04, s * .85)], .013, cromo, 7)
for z in (-.18, .18):
    for y in (-.11, .11): disco(.013, .012, (DP - .02, y, z), 'x', acero, 6)
L.grupo('dedo', (-17, 6, 0))   # se usa en los dos lados; el de z < 0 va reflejado
loft([[(x, a, b) for a, b in rect(-h / 2, -.024, h / 2, .024, .012, 2)] for x, h in ((.03, .17), (-.3, .17), (-.88, .13), (-.96, .07))], amar, liso=50); caja((.62, .11, .03), (-.56, 0, -.035), goma, .01); caja((.72, .03, .08), (-.36, .055, .018), amar, .008); caja((.72, .03, .08), (-.36, -.055, .018), amar, .008)
for x in (-.32, -.8): disco(.012, .012, (x, 0, .03), 'z', acero, 6)

# ================================================================ ruedas (cara vista hacia +x)
L.grupo('neum', CR); perf = [(-.15, .36), (-.16, .42), (-.146, .468), (-.128, .492), (0, .5), (.128, .492), (.146, .468), (.16, .42), (.158, .37), (.118, .292)]
torno(perf, neum, 32, liso=50, peso=1.6)
def bulones(xt, r=.1425):
    for i in range(10): a = (i + .5) / 10 * 2 * PI; p = (xt, math.cos(a) * r, math.sin(a) * r); disco(.017, .03, p, 'x', tuerca, 6, peso=1.3); q = a + 1.2; L.malla([(xt - .006, p[1] + math.cos(q + t) * h, p[2] + math.sin(q + t) * h) for t, h in ((-.3, .017), (0, .038), (.3, .017))], [(0, 1, 2)], testigo, cierra=False)
def ojales(x, r, inc, ax=.034):   # diez agujeros de mano
    for i in range(10):
        a = i / 10 * 2 * PI; n = 7; V = []
        for k, d in ((1.0, .0025), (.8, -.004)):
            for j in range(n): t = j / n * 2 * PI; rr = math.cos(t) * .024 * k; V.append((x + d - rr * inc, r + rr, math.sin(t) * ax * k))
        V = [(p[0], p[1] * math.cos(a) - p[2] * math.sin(a), p[1] * math.sin(a) + p[2] * math.cos(a)) for p in V]; L.malla(V, [(j, (j + 1) % n, (j + 1) % n + n, j + n) for j in range(n)], llanta, cierra=False, peso=1); L.malla(V[n:], [tuple(range(n))], hondo, cierra=False, peso=.6)
L.grupo('neum_int', (12, CR[1], CR[2])); torno([(-.155, .4), (-.125, .492), (.125, .492), (.155, .4)], goma, 18, liso=50, peso=.7)
L.grupo('disco_d', (4, CR[1], CR[2])); torno([(.12, .302), (.142, .3), (.142, .285), (.115, .276), (.06, .266), (.055, .252), (.105, .205), (.128, .185), (.13, .115), (.13, .1), (.18, .094), (.215, .078), (.222, .05), (.223, 0)], llanta, 24, liso=30, peso=1.3); bulones(.145); ojales(.0845, .2285, -1.05)
L.grupo('disco_t', (8, CR[1], CR[2])); torno([(.12, .302), (.142, .3), (.142, .285), (.115, .272), (.0, .262), (-.05, .245), (-.075, .2), (-.078, .13), (-.075, .125), (.05, .118), (.085, .105), (.095, .06), (.097, 0)], llanta, 24, liso=30, peso=1.3); bulones(-.062, .16); ojales(-.0625, .2225, .55, .03)
for i in range(8): a = (i + .5) / 8 * 2 * PI; disco(.011, .012, (.09, math.cos(a) * .085, math.sin(a) * .085), 'x', tuerca, 6)

# ================================================================ sin textura: lunas, luces y rótulos
D = Lote(); D.grupo('lunas'); D.mit = 1; vid = lambda P: crece(P, -.012)
for P in (ven, vt, mir): D.panel(vid(P), lado(HW - .016), 'v', (), 0, cv=corte)
D.mit = 0; D.panel(vid(lun), lambda u, v, c: frente(u, v, c - .016), 'v', (), 0, cu=CU, cv=(1.3, 1.75, 2.2))
D.grupo('tulipas')
for s in (-1, 1): D.panel(far(s), lambda u, v, c: frente(u, v, c + .05), 'v', (), 0, cu=[s * q for q in (HW - RE, HW - RE + .06, HW - RE + .12)])
D.grupo('faros')
for s in (-1, 1):
    for x, r in ((.755, .045), (.965, .04)): q = frente(s * x, .67, .0); D.torno([(-.02, r), (0, r * .9), (.012, r * .5), (.015, 0)], 'v', 10, 'z', q)
    D.disco(.036, .012, (s * .8, .37, ZF + .055), 'z', 'v', 10)
D.grupo('pilotos'); D.mit = 1; lens = lambda t, p, **k: D.caja(t, p, 'v', .012, 1, sin='+z', **k)
lens((.15, .13, .04), (.9, .765, -4.475))
D.grupo('pilotos_p', (0, HB, BZ0)); D.mit = 1; D.caja((.15, .085, .03), (.93, yl, -atras(yl) - .03), 'v', .012, 1, sin='+z')
D.grupo('intermitentes'); D.mit = 1; lens((.12, .13, .04), (1.05, .765, -4.475))
D.panel(rect(UF - .15, .6, UF - .02, .75, .02, 2), lambda u, v, c: frente(u, v, c + .068), 'v', (), .02, .006, cu=(UF - .1, UF - .06)); D.caja((.02, .05, .11), (HW + .012, 1.28, 3.35), 'v', .006)
D.grupo('rotativos')
for p in ((-.75, 3.07, 3.5), (.75, 3.07, 3.5), (0, 3.445, BZ0 + .2)): D.torno([(0, .09), (.1, .086), (.137, .063), (.152, 0)], 'v', 12, 'y', p)
# rótulos: rectángulos del lienzo de 2048 × 2048 que dibuja src/truck.js (x, y, ancho, alto)
ROT = dict(lema=(0, 0, 1536, 470), aviso=(1536, 116, 512, 200), puerta=(1536, 320, 512, 290), num=(1536, 614, 252, 160), ang=(1796, 614, 252, 252), matr=(1536, 0, 512, 112), vel=(1540, 778, 120, 120), mano=(1666, 778, 120, 120), brazo=(1536, 904, 512, 132),
  cintaA=(0, 480, 1536, 24), cintaR=(0, 510, 1536, 24), franjas=(0, 540, 1536, 220), chorro=(1536, 1116, 512, 350), frontal=(0, 770, 1536, 120), puertab=(720, 1350, 512, 290), gasoil=(720, 900, 300, 110), telef=(720, 1020, 780, 110), presion=(720, 1140, 200, 200), tapa=(940, 1140, 360, 200))
def rot(n, mapa, w, h, mat='v', cv=(), cu=()): a, b, c, d = ROT[n]; D.panel(rect(-w / 2, -h / 2, w / 2, h / 2), mapa, mat, (), 0, cu=cu, cv=cv, uvr=((a + 2) / 2048, 1 - (b + d - 2) / 2048, (a + c - 2) / 2048, 1 - (b + 2) / 2048))
def xcaja(y):
    for (x0, y0), (x1, y1) in zip(S0[:6], S0[1:7]):
        if y <= y1: return x0 + (x1 - x0) * (y - y0) / (y1 - y0)
    return S0[6][0]
D.grupo('rot_cuerpo'); e = .003; hy = [S0[i][1] for i in range(1, 5)]
for s in (1, -1):
    en = lambda z, y, o=e, s=s: (lambda u, v, c: (s * (xcaja(y + v) + o), y + v, z - s * u))
    rot('lema', en(zm + (.1 if s > 0 else -.1), 2.52), 3.0, .918, cv=[q - 2.52 for q in hy]); rot('cintaA', en(zm, 3.02), zb - za - .1, .05); rot('cintaA', en(zm, 1.18), zb - za - .1, .05)
    rot('telef', en(za + 1.15 if s < 0 else zb - 1.15, 1.4), 2.0, .282, cv=[q - 1.4 for q in hy])
    rot('puertab', lambda u, v, c, s=s: deforma(s * (HW + e), 1.13 + v, 3.0 - s * u), .56, .317)
    rot('franjas', lambda u, v, c, s=s: (s * (1.235 + .0035), 1.05 + v, zm - s * u), zb - za - .06, .11)
rot('frontal', lambda u, v, c: frente(u, 2.69 + v, .02 + .021 + (2.76 - 2.69 - v) * .9), 1.5, .1, cu=(-.7, -.35, 0, .35, .7)); rot('num', lambda u, v, c: frente(u - .92, 1.02 + v, e), .22, .14)
rot('matr', lambda u, v, c: (u, .375 + v, ZF + .068), .52, .114); rot('matr', lambda u, v, c: (-u, .66 + v, -4.4715), .52, .114)
rot('gasoil', lambda u, v, c: (1.203, .62 + v, .45 - u), .3, .11)
rot('mano', lambda u, v, c: (XR - .0475, 2.5 + v, ARM + .18 + u), .22, .22); rot('brazo', lambda u, v, c: (XR - .0475, 1.55 + v, ARM + .18 + u), .3, .08); rot('chorro', lambda u, v, c: (XR - .0465, 2.3 + v, ARM + .2 + u), .4, .8); rot('mano', lambda u, v, c: (1.232, 1.6 + v, ARM + .4 - u), .16, .16)
D.grupo('rot_porton', (0, HB, BZ0))
po = lambda x, y, o=.004: (lambda u, v, c: (x - u, y + v, -atras(y + v) + .05 - o)); pn = lambda x, y, o=.004: (lambda u, v, c: (x - u, y + v * math.cos(it), -atras(yb) - .031 - o + v * math.sin(it)))
rot('franjas', pn(0, yb), 1.98, .29); rot('aviso', po(0, -.8), .66, .26); rot('num', po(.73, -.8), .4, .25); rot('ang', po(-.72, -.8), .26, .26); rot('vel', po(-.9, -1.42), .17, .17); rot('tapa', po(.0, -1.42), .5, .28); rot('chorro', po(-.72, -1.42), .5, .5); rot('chorro', po(.7, -1.45), .5, .5)
for s in (-1, 1): D.panel(rect(-.4, -.022, .4, .022), lambda u, v, c, s=s: (s * 1.085 - v, -.64 + u, -atras(-.64 + u) - .004), 'v', (), 0, uvr=(2 / 2048, 1 - 532 / 2048, 1534 / 2048, 1 - 512 / 2048)); D.panel(rect(-.4, -.022, .4, .022), lambda u, v, c, s=s: (s * 1.085 - v, -1.65 + u, -atras(-1.65 + u) - .004), 'v', (), 0, uvr=(2 / 2048, 1 - 532 / 2048, 1534 / 2048, 1 - 512 / 2048))
D.grupo('rot_pinza'); rot('brazo', lambda u, v, c: (DP - .036, v, -.0 + u), .44, .113)

if __name__ == '__main__':
    GR = list(L.g); o = L.objeto(GR, 'todo'); esp = L.objeto(GR, 'espejo', True); print('tri', sum(len(p.vertices) - 2 for p in o.data.polygons))
    for g in GR: print('  ', g, sum((len(f) - 2) * (2 if p['mit'] else 1) for p in L.g[g] for f in p['F']))
    L.quita_ocultas(o, (esp,), salvo=('rejilla', 'hondo')); print('tri vistos', sum((len(p.vertices) - 2) for p in o.data.polygons))
    if os.environ.get('CUENTA'):
        ap = {}
        for p in o.data.polygons: k = o.data.materials[p.material_index].name; ap[k] = ap.get(k, 0) + p.area * o.data.attributes['peso'].data[p.index].value ** 2
        print('m2', sorted(((round(v, 1), k) for k, v in ap.items()), reverse=True))
        q = sorted(((sum(len(f) - 2 for f in p['F']) * (2 if p['mit'] else 1), p['mat'].name, tuple(round(float(c), 2) for c in np.mean(p['V'], 0))) for p in L.g['cuerpo']), reverse=True); print(q[:70])
    L.desplegar(o)
    if os.environ.get('CUENTA'): np.save(os.path.join(TMP, 'uv.npy'), np.array([c for p in o.data.polygons for i in range(1, p.loop_total - 1) for j in (0, i, i + 1) for c in o.data.uv_layers.active.data[p.loop_start + j].uv]))
    me = bpy.data.meshes.new('suelo'); me.from_pydata([(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [], [(0, 1, 2, 3)]); bpy.context.collection.objects.link(bpy.data.objects.new('suelo', me))   # solo para la oclusión
    if os.environ.get('HORNO', '1') == '1': horno(o, 'camion', TAM)
    Z = (0, 0, 0); sal = L.separar(o, GR, dict(cuerpo=[('cuerpo', Z)], porton=[('porton', Z)], camisa=[('camisa', Z)], vastago=[('vastago', Z)], carro=[('carro', Z)], viga=[('viga', Z)], pinza=[('pinza', Z)], dedo=[('dedo', Z)], rueda_d=[('neum', Z), ('disco_d', Z)], rueda_t=[('neum', Z), ('neum_int', (-.345, 0, 0)), ('disco_t', Z)]))
    GD = list(D.g); d = D.objeto([g for g in GD if not g.startswith('rot_')], 'luces'); r = D.objeto([g for g in GD if g.startswith('rot_')], 'rot')
    ident = lambda G, q: {g: [(g, Z)] for g in G}
    for q in (d, r): q.modifiers.clear()
    sal += D.separar(d, [g for g in GD if not g.startswith('rot_')], ident([g for g in GD if not g.startswith('rot_')], 0)) + D.separar(r, [g for g in GD if g.startswith('rot_')], ident([g for g in GD if g.startswith('rot_')], 0))
    exportar(sal, 'camion')
