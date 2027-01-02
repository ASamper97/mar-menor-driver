"""Mobiliario y jardinería de las plazas: farolas antiguas, bancos, maceteros, setos, flores, quiosco, anclas…
Formas leídas en fotos libres de los seis pueblos (docs/pueblos/*.md). Uso: python adornos.py
Todas las piezas salen juntas en assets/models/lugar_adornos.glb, con el formato de lugares.py, y el juego las funde por manzanas
(src/adornos.js). La ficha de cada pueblo dice dónde van («adornos»). El frente de cada pieza mira a +z; origen en el suelo.
"""
import sys, os, math, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lugares as L
from lugares import Obra, Marco, LISO, VIDRIO, TABLA, SILLAR, MARMOL, ENLUCIDO, LADRILLO, TEJA, MAMPUESTO, rect, hexa, n_

from lugares_plantas import monton as L_MONTON, TRAPOS as L_TRAPOS
PIEZAS = {}
def pieza(f): PIEZAS[f.__name__] = f; return f
M0 = lambda x=0, y=0, z=0, g=0: Marco((x, y, z), (math.cos(g), 0, -math.sin(g)), (0, 1, 0), (math.sin(g), 0, math.cos(g)))
FUND, NEGRO, LUZ = '#2c312f', '#1d2021', '#fff0cf'
V = lambda *p: np.array(p, float)

# ---------------------------------------------------------------- hojas y flores: rombos opacos sobre un bulto oscuro
def hoja(o, p, n, t, a, tinte, giro=None):
    """Rombo de largo t y ancho a·t apoyado en p; la normal es la del bulto para que la luz quede suave."""
    n = n_(n); r = o.rnd; u = np.cross(n, (r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))); u = n_(u); v = np.cross(n, u); e = n * t * r.uniform(.1, .5)
    k = r.uniform(.78, 1.2); c = tuple(min(255, int(x * k)) for x in hexa(tinte)); N = n_(n + V(0, .25, 0))
    o.cara([p - u * t * .5, p - v * t * a * .5 + e * .3, p + u * t * .5 + e, p + v * t * a * .5 + e * .3], c, LISO, N=[N] * 4)
def copa(o, c, r, n, tintes, t=.09, a=.6, nucleo='#22300f', aplasta=1.0, abajo=-.75, flores=(), nf=0, tf=.07, seg=8):
    """Mata redonda. r: radio; aplasta: alto/ancho."""
    c = V(*c); R = o.rnd; f, o.fino = o.fino, False; o.rug = .9
    A = np.linspace(max(-1.45, math.asin(max(-1, abajo)) - .2), 1.5, 6); o.torno(c, [(r * .9 * math.cos(x), r * .9 * aplasta * math.sin(x)) for x in A], nucleo, LISO, seg); o.fino = True; o.rug = .82
    for k in range(n + nf):
        y = R.uniform(abajo, 1); g = R.uniform(0, 6.283); q = math.sqrt(1 - y * y); d = V(q * math.cos(g), y, q * math.sin(g)); p = c + d * V(1, aplasta, 1) * r * R.uniform(.88, 1.03)
        if k < n: hoja(o, p, d + V(R.uniform(-.4, .4), R.uniform(-.2, .6), R.uniform(-.4, .4)), t * R.uniform(.7, 1.25), a, R.choice(tintes))
        else: hoja(o, p + d * .03, d + V(R.uniform(-.25, .25), R.uniform(0, .3), R.uniform(-.25, .25)), tf * R.uniform(.8, 1.2), .95, R.choice(flores))
    o.fino = f; o.rug = None
def macizo(o, x0, x1, z0, z1, y0, y1, n, tintes, t=.09, a=.6, nucleo='#22300f', flores=(), nf=0, tf=.07, onda=.03, puntas=False):
    """Bloque vegetal (seto o parterre) con hojas en la tapa y los costados."""
    f, o.fino = o.fino, False; o.rug = .9; m = M0(); o.caja(m, x0 + .03, x1 - .03, y0, y1 - .04, z0 + .03, z1 - .03, nucleo, LISO, 'a'); o.fino = True; o.rug = .82; R = o.rnd
    w, h, d = x1 - x0, y1 - y0, z1 - z0; S = [w * d, w * h, w * h, d * h, d * h]
    for k in range(n + nf):
        c = R.choices(range(5), S if k < n else [S[0] * 2, S[1], S[2], S[3], S[4]])[0]; a_, b_ = R.random(), R.random(); z = R.uniform(-onda, onda)
        p, q = ((x0 + w * a_, y1 + z, z0 + d * b_), (0, 1, 0)) if c == 0 else ((x0 + w * a_, y0 + h * b_, z1 + z), (0, .3, 1)) if c == 1 else ((x0 + w * a_, y0 + h * b_, z0 - z), (0, .3, -1)) if c == 2 else ((x1 + z, y0 + h * b_, z0 + d * a_), (1, .3, 0)) if c == 3 else ((x0 - z, y0 + h * b_, z0 + d * a_), (-1, .3, 0))
        d_ = V(*q) + V(R.uniform(-.5, .5), R.uniform(-.1, .5), R.uniform(-.5, .5))
        if k < n: hoja(o, V(*p), d_, t * R.uniform(.7, 1.3), a, R.choice(tintes))
        else: hoja(o, V(*p) + V(*q) * .035, d_ * V(.4, 1, .4) + V(*q), tf * R.uniform(.8, 1.25), .95, R.choice(flores))
    o.fino = f; o.rug = None
def penca(o, c, d, largo, ancho, tinte, cae=.5, n=3, canal=.25):
    """Hoja larga y curva (palmito, agave, platanera): tira doblada por el nervio, con sus dos caras."""
    c, d = V(*c), n_(V(*d)); l = np.cross(d, (0, 1, 0)); l = n_(l) if np.linalg.norm(l) > .05 else V(1, 0, 0); P = []; p = c.copy(); v = d.copy()
    for i in range(n + 1):
        s = i / n; w = ancho * (math.sin(math.pi * min(.97, .16 + s * .84)) ** .7) / 2; P.append((p - l * w + V(0, w * canal, 0), p.copy(), p + l * w + V(0, w * canal, 0))); v = n_(v + V(0, -cae / n * (.4 + s * 1.3), 0)); p = p + v * largo / n
    k = o.rnd.uniform(.85, 1.15); t = tuple(min(255, int(x * k)) for x in hexa(tinte)); t2 = tuple(int(x * .7) for x in t)
    for (a0, b0, c0), (a1, b1, c1) in zip(P, P[1:]):
        for q in ((a0, b0, b1, a1), (b0, c0, c1, b1)):
            up = np.cross(q[1] - q[0], q[3] - q[0]); q = q if up[1] > 0 else q[::-1]; o.cara(list(q), t, LISO); o.cara(list(q[::-1]), t2, LISO)

VERDE, BOJ, CESPED = ['#4f6b2a', '#5d7a31', '#3f5a24', '#6c8a3a'], ['#47622a', '#5a7733', '#38502a'], ['#3c7a22', '#4a8f2a', '#2f671c']
ROJO, ROSA, MALVA = ['#c8202a', '#d8323a', '#a81a28'], ['#e0607f', '#d23a55', '#f0a0b4', '#c8283c'], ['#c9a0c0', '#e6cfe0', '#b583ad']

# ---------------------------------------------------------------- faroles y farolas
def farol(o, c, h=.62, r=.17, metal=FUND, lados=6, tapa=True):
    """Farol clásico de vidrio cónico con corona: c es la base."""
    c = V(*c); k = 1 if lados > 4 else 1.15
    o.torno(c, [(0, 0), (r * .35 * k, 0), (r * .55 * k, h * .06), (r * .58 * k, h * .1)], metal, LISO, lados)
    i = len(o.F); o.torno(c, [(r * .55 * k, h * .1), (r * k, h * .62)], LUZ, LISO, lados); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
    f, o.fino = o.fino, True
    for j in range(lados): a = 2 * math.pi * j / lados; e = V(math.cos(a), 0, -math.sin(a)); o.barra(c + e * r * .57 * k + V(0, h * .1, 0), c + e * r * 1.02 * k + V(0, h * .62, 0), .016, metal, lados=3)
    o.fino = f
    if tapa: o.torno(c, [(r * 1.0 * k, h * .6), (r * 1.14 * k, h * .62), (r * 1.14 * k, h * .68), (r * .75 * k, h * .76), (r * .52 * k, h * .84), (r * .3 * k, h * .86), (r * .2 * k, h * .92), (r * .07, h * .95), (r * .09, h), (0, h * 1.04)], metal, LISO, lados)
def columna_f(o, h, r=.045, base=.16, metal=FUND, pie='#2c312f', seg=8):
    """Columna de fundición: basa moldurada, fuste y anillos, hasta la altura h."""
    o.torno((0, 0, 0), [(base * 1.25, 0), (base * 1.25, .07), (base * 1.05, .1), (base, .16), (base * .9, .55), (base * 1.05, .6), (base * .8, .68), (base * .5, .8), (base * .55, .9), (r * 1.5, 1.0), (r * 1.9, 1.08), (r * 1.35, 1.16)], pie, LISO, seg)
    o.torno((0, 0, 0), [(r * 1.35, 1.16), (r * 1.15, h * .6), (r, h)], metal, LISO, seg)
    f, o.fino = o.fino, True
    for y in (h * .55, h * .78): o.torno((0, y, 0), [(r * 1.1, 0), (r * 1.7, .025), (r * 1.7, .05), (r * 1.1, .075)], metal, LISO, seg)
    o.fino = f
def voluta(o, c, eje, R, a0, a1, metal, g=.018, n=7, k=.55):
    """Espiral de pletina en el plano vertical del vector eje."""
    c, e = V(*c), V(*eje); P = [c + (e * math.cos(t) + V(0, 1, 0) * math.sin(t)) * R * (1 - k * s) for s, t in ((i / n, a0 + (a1 - a0) * i / n) for i in range(n + 1))]
    for a, b in zip(P, P[1:]): o.barra(a, b, g, metal, lados=4)

@pieza
def farola_villa(o):   # una luz, tipo «villa»: plazas de La Unión, San Javier y San Pedro
    columna_f(o, 3.25, .042, .14); o.torno((0, 3.2, 0), [(.045, 0), (.09, .05), (.05, .1)], FUND, LISO, 8); farol(o, (0, 3.3, 0), .74, .2)
@pieza
def farola_brazos(o):   # dos faroles sobre crucero de volutas: paseo de la Feria y avenida de la Libertad (Los Alcázares)
    columna_f(o, 4.3, .05, .17, '#3b4a46', '#3b4a46'); m = '#3b4a46'; o.torno((0, 4.28, 0), [(.05, 0), (.075, .03), (.03, .1), (.045, .16), (0, .2)], m, LISO, 8)
    for s in (1, -1):
        e = V(s, 0, 0); o.barra(V(0, 3.55, 0), V(s * .82, 3.55, 0), .03, m); voluta(o, (s * .36, 3.72, 0), e, .2, -1.57, 4.2, m, .022, 8); voluta(o, (s * .36, 3.38, 0), e, .16, 1.57, -4.0, m, .02, 7); voluta(o, (s * .72, 3.62, 0), e, .1, -1.57, 2.6, m, .018, 5, .2)
        o.barra(V(s * .1, 4.1, 0), V(s * .7, 3.75, 0), .02, m); o.torno((s * .82, 3.5, 0), [(.02, 0), (.06, .04), (.06, .09), (.03, .13)], m, LISO, 8); farol(o, (s * .82, 3.62, 0), .7, .19, m)
@pieza
def farola_flores(o):   # avenida Fontes (Torre-Pacheco): farol alto con bola de gitanillas a media columna
    columna_f(o, 3.75, .05, .17, NEGRO, NEGRO); farol(o, (0, 3.8, 0), .78, .2, NEGRO); o.torno((0, 2.5, 0), [(.05, 0), (.3, .06), (.34, .16), (.05, .17)], NEGRO, LISO, 8)
    copa(o, (0, 2.78, 0), .47, 70, VERDE, .1, .7, '#4a1420', .82, -.95, ROSA + ROJO, 260, .085)
@pieza
def farola_cuatro(o):   # plaza de Joaquín Costa (La Unión): mástil alto con cuatro proyectores
    g = '#3a3f42'; o.torno((0, 0, 0), [(.2, 0), (.2, .03), (.1, .05), (.095, 1.2), (.085, 1.24), (.07, 6), (.055, 9.3), (0, 9.34)], g, LISO, 10)
    for i, (y, a) in enumerate(((8.95, .5), (8.95, 2.6), (8.35, 1.5), (8.35, 4.4))):
        d = V(math.cos(a), 0, math.sin(a)); o.barra(V(0, y, 0), V(0, y, 0) + d * .5, .05, g); c = V(0, y + .02, 0) + d * .62; M = Marco(c, V(-d[2], 0, d[0]), n_(V(0, 1, 0) + d * .35), n_(d - V(0, .35, 0))); o.caja(M, -.2, .2, -.15, .15, -.14, .06, '#8d9496')
        i = len(o.F); o.cara([M(-.17, -.12, .065), M(.17, -.12, .065), M(.17, .12, .065), M(-.17, .12, .065)], LUZ, LISO); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
@pieza
def farola_disco(o):   # plaza del Arsenal (Cartagena): poste esbelto con plato
    g = '#8b9194'; o.torno((0, 0, 0), [(.22, 0), (.22, .03), (.11, .05), (.105, 1.3), (.09, 1.36), (.05, 8.6), (.05, 8.9)], g, LISO, 10); o.torno((0, 8.72, 0), [(.3, 0), (.62, .06), (.64, .1), (.5, .17), (.12, .24), (0, .25)], g, LISO, 16)
    i = len(o.F); o.torno((0, 8.66, 0), [(0, 0), (.24, .01), (.32, .06)], LUZ, LISO, 14); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
@pieza
def farola_globo(o):   # globo sobre columna baja: Asunción y La Unión
    columna_f(o, 3.3, .04, .12); i = len(o.F); o.torno((0, 3.34, 0), [(.06, 0), (.16, .05), (.22, .18), (.2, .3), (.1, .41), (0, .44)], LUZ, LISO, 12); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]; o.torno((0, 3.26, 0), [(.04, 0), (.1, .04), (.09, .1)], FUND, LISO, 8)
@pieza
def farola_parque(o):   # parque Almansa: poste fino gris con luminaria alargada
    g = '#a9adac'; o.torno((0, 0, 0), [(.14, 0), (.14, .02), (.06, .04), (.06, 4.3), (0, 4.31)], g, LISO, 8); o.caja(M0(), -.09, .09, 4.2, 4.3, .0, .62, g); i = len(o.F); o.caja(M0(), -.07, .07, 4.185, 4.2, .12, .58, LUZ, LISO, 'b'); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
@pieza
def farol_pared(o):   # farol de fachada sobre palomilla; el origen es el punto de anclaje
    o.caja(M0(), -.05, .05, -.24, .2, 0, .025, FUND); o.barra(V(0, -.12, .02), V(0, -.12, .5), .028, FUND); voluta(o, (0, -.0, .24), (0, 0, 1), .13, -1.57, 3.6, FUND, .018, 7); o.barra(V(0, .15, .02), V(0, -.1, .36), .018, FUND); farol(o, (0, -.1, .5), .62, .16)

# ---------------------------------------------------------------- bancos, terrazas y cosas de la plaza
@pieza
def banco_forja(o):   # listones de madera y costados de fundición con volutas
    W = '#5b4029'; m = M0()
    for i in range(4): o.caja(m, -.9, .9, .43, .465, -.16 + i * .115, -.06 + i * .115, W, TABLA, '')
    for i, (y, z) in enumerate(((.6, -.23), (.72, -.26), (.84, -.285))): o.caja(Marco((0, y, z), (1, 0, 0), n_(V(0, 1, -.22)), n_(V(0, .22, 1))), -.9, .9, -.05, .05, -.016, .016, W, TABLA, '')
    for x in (-.78, .78):
        o.barra(V(x, .44, -.19), V(x, .92, -.31), .045, NEGRO); o.barra(V(x, .41, -.2), V(x, .41, .32), .045, NEGRO); o.barra(V(x, .41, .28), V(x, 0, .34), .05, NEGRO); o.barra(V(x, .41, -.16), V(x, 0, -.3), .05, NEGRO)
        voluta(o, (x, .2, .04), (0, 0, 1), .15, 1.57, -4.2, NEGRO, .028, 8); o.barra(V(x, .66, -.24), V(x, .66, .24), .04, NEGRO); voluta(o, (x, .56, .24), (0, 0, 1), .1, 1.57, -2.4, NEGRO, .03, 5, .2)
@pieza
def banco_piedra(o):   # parque Almansa: losa clara sobre dos apoyos
    m = M0(); t = '#dcd8cf'; o.caja(m, -1.2, 1.2, .3, .46, -.28, .28, t, SILLAR, ''); [o.caja(m, x - .22, x + .22, 0, .3, -.2, .2, '#c9c5bb', SILLAR, 'a') for x in (-.75, .75)]
@pieza
def banco_bloque(o):   # plaza del Ayuntamiento de Torre-Pacheco: bloque de hormigón
    m = M0(); o.caja(m, -1.05, 1.05, .06, .48, -.36, .36, '#b9b6ae', SILLAR, 'a'); o.caja(m, -.95, .95, 0, .06, -.28, .28, '#4a4946', LISO, 'ab')
@pieza
def terraza(o):   # mesa con cuatro sillas y sombrilla recogida
    al, W = '#aeb3b4', '#d9d6cf'; o.torno((0, 0, 0), [(.24, 0), (.22, .03), (.03, .05), (.03, .7)], al, LISO, 8); o.torno((0, .7, 0), [(0, 0), (.38, 0), (.38, .025), (0, .03)], W, LISO, 12)
    for a in (.4, 1.97, 3.54, 5.11):
        m = M0(math.sin(a) * .78, 0, math.cos(a) * .78, a + math.pi)
        o.caja(m, -.2, .2, .43, .455, -.2, .2, al)
        for y in (.62, .72, .82): o.caja(m, -.2, .2, y, y + .05, -.215, -.2, al)
        for x in (-.2, .2): o.barra(m(x, 0, -.2), m(x, .88, -.21), .022, al); o.barra(m(x, 0, .2), m(x, .44, .2), .022, al); o.barra(m(x, .64, -.2), m(x, .64, .17), .02, al); o.barra(m(x, .44, .2), m(x, .64, .17), .02, al)
@pieza
def sombrilla_roja(o): o.torno((0, 0, 0), [(.28, 0), (.28, .08), (.03, .1), (.03, 1.1)], '#c9c6bf', LISO, 8); o.torno((0, 1.0, 0), [(.05, 0), (.13, .1), (.12, .6), (.07, 1.3), (.03, 1.6), (.02, 1.75), (0, 1.77)], '#a3242a', LISO, 8)
@pieza
def sombrilla_blanca(o):   # parasol cuadrado abierto de cuatro aguas
    o.torno((0, 0, 0), [(.4, 0), (.4, .1), (.05, .12), (.05, 2.75)], '#dedbd4', LISO, 8); P = [V(-1.9, 2.35, 1.9), V(1.9, 2.35, 1.9), V(1.9, 2.35, -1.9), V(-1.9, 2.35, -1.9)]; c = V(0, 2.95, 0)
    for a, b in zip(P, P[1:] + P[:1]): o.cara([a, b, c], '#eeebe2', LISO); o.cara([c, b, a], '#cfcabc', LISO); o.cara([a - V(0, .2, 0), b - V(0, .2, 0), b, a], '#eeebe2', LISO); o.cara([a, b, b - V(0, .2, 0), a - V(0, .2, 0)], '#cfcabc', LISO)
@pieza
def toldo_rojo(o):   # toldo de terraza sujeto a la fachada (fondo en z = 0), 4 m de ancho
    a, b, c, d = V(-2, 3.05, 0), V(2, 3.05, 0), V(2, 2.45, 2.3), V(-2, 2.45, 2.3); t, s = '#a5262c', '#6d181c'; o.cara([d, c, b, a], t, LISO); o.cara([a, b, c, d], s, LISO)
    for i in range(10): x = -2 + i * .4; q = [V(x, 2.45, 2.3), V(x + .03, 2.27, 2.3), V(x + .2, 2.22, 2.3), V(x + .37, 2.27, 2.3), V(x + .4, 2.45, 2.3)]; o.cara(q, t, LISO); o.cara(q[::-1], s, LISO)
    for x in (-1.9, 1.9): o.barra(V(x, 2.4, 0), V(x, 2.42, 2.25), .035, '#d8d5ce')
@pieza
def toldo_azul(o):   # La Encarnación: lona azul inclinada de la planta baja, 4 m de ancho
    a, b, c, d = V(-2, 3.3, 0), V(2, 3.3, 0), V(2, 2.5, 2.6), V(-2, 2.5, 2.6); t, s = '#2f7fc4', '#1f5a8e'; o.cara([d, c, b, a], t, LISO); o.cara([a, b, c, d], s, LISO); q = [d - V(0, .22, 0), c - V(0, .22, 0), c, d]; o.cara(q, '#3b8bd0', LISO); o.cara(q[::-1], s, LISO)
    for x in (-1.95, 1.95): o.barra(V(x, 0, 2.55), V(x, 2.5, 2.55), .045, '#e6e3dc')
@pieza
def quiosco(o):   # quiosco de prensa de la plaza de Joaquín Costa
    m = M0(); c = '#d9c9a6'; o.caja(m, -1.15, 1.15, 0, 2.35, -1.05, 1.05, c, SILLAR, 'ab'); o.caja(m, -1.2, 1.2, 0, .18, -1.1, 1.1, '#8f8676', SILLAR, 'a'); o.caja(m, -1.3, 1.3, 2.35, 2.62, -1.2, 1.2, '#efe9dc', LISO, '')
    P = [V(-1.5, 2.6, 1.4), V(1.5, 2.6, 1.4), V(1.5, 2.6, -1.4), V(-1.5, 2.6, -1.4)]; k = V(0, 3.75, 0)
    for a, b in zip(P, P[1:] + P[:1]): o.cara([a, b, k], '#7d5a48', TEJA if False else LISO); o.cara([a - V(0, .07, 0), b - V(0, .07, 0), b, a], '#5f4436', LISO)
    o.cara([p - V(0, .07, 0) for p in P[::-1]], '#a99e8c', LISO); o.torno((0, 3.7, 0), [(.06, 0), (.1, .06), (0, .2)], '#5f4436', LISO, 6)
    o.caja(m, -.55, .55, 1.05, 2.0, 1.05, 1.07, '#2b2a27', LISO, 't'); o.caja(m, -.62, .62, .98, 1.05, 1.05, 1.3, '#bdb39c', LISO, 't'); o.caja(m, .45, 1.0, .25, .9, 1.05, 1.08, '#b02a22', LISO, 't'); [o.caja(M0(0, 0, 0, s * math.pi / 2), -.6, .6, .9, 1.9, 1.15, 1.17, '#8d8577', LISO, 't') for s in (1, -1)]
    o.texto(lambda x, y: V(x, 2.43 + y, 1.212), 'TABACO Y PRENSA', .13, '#22201d')
@pieza
def buzon(o):   # buzón amarillo de columna, sin rótulo
    t = '#f2c200'; o.torno((0, 0, 0), [(.235, 0), (.235, .1), (.215, .12), (.215, 1.2), (.24, 1.22), (.245, 1.3), (.2, 1.38), (.1, 1.42), (0, 1.43)], t, LISO, 16); o.caja(M0(), -.13, .13, 1.04, 1.08, .19, .222, '#1c1c1a', LISO, 't')
@pieza
def bolardo_f(o): o.torno((0, 0, 0), [(.09, 0), (.09, .05), (.055, .09), (.05, .7), (.075, .74), (.075, .8), (.04, .84), (.055, .9), (0, .96)], NEGRO, LISO, 8)
@pieza
def baranda(o):   # tramo de 2 m de barandilla de forja
    for y, g in ((.95, .05), (.12, .03), (.82, .025)): o.barra(V(-1, y, 0), V(1, y, 0), g, NEGRO)
    for x in (-1, 1): o.barra(V(x, 0, 0), V(x, 1.02, 0), .05, NEGRO)
    o.fino = True; [o.barra(V(x, .12, 0), V(x, .82, 0), .016, NEGRO, lados=3) for x in np.linspace(-.87, .87, 14)]; o.fino = False
@pieza
def ancla(o):   # ancla de Cavite, de pie, con 4 m de cadena hacia +x
    h = '#5d6163'; o.barra(V(0, .12, 0), V(0, 1.55, 0), .11, h, lados=6, g2=.08); o.barra(V(-.42, 1.32, 0), V(.42, 1.32, 0), .06, h, lados=6)
    for x in (-.42, .42): o.torno((x, 1.27, 0), [(0, 0), (.055, .05), (0, .1)], h, LISO, 6)
    voluta(o, (0, 1.66, 0), (1, 0, 0), .1, 0, 6.283, h, .03, 8, 0)
    for s in (1, -1):
        P = [V(s * .62 * math.sin(t), .62 - .52 * math.cos(t), 0) for t in np.linspace(0, 1.45, 5)]
        for a, b in zip(P, P[1:]): o.barra(a, b, .1, h, lados=5)
        e = P[-1]; o.cara([e + V(s * .1, -.16, .09), e + V(s * .04, .2, 0), e + V(-s * .12, -.02, .09)][::s], h, LISO); o.cara([e + V(s * .1, -.16, -.09), e + V(s * .04, .2, 0), e + V(-s * .12, -.02, -.09)][::-s], h, LISO); o.cara([e + V(s * .1, -.16, .09), e + V(s * .1, -.16, -.09), e + V(s * .04, .2, 0)][::s], h, LISO)
    o.torno((0, 0, 0), [(.3, 0), (.26, .1), (0, .12)], '#8f8c86', SILLAR, 8); o.fino = True
    for i in range(20):
        f = lambda u: V(4 * u, 1.3 - 1.9 * u * (1 - u), 0); a, b = f(i / 20), f((i + 1.15) / 20); d = (b - a) * .5; c = (a + b) / 2; l = V(0, 0, .035) if i % 2 else n_(np.cross(d, (0, 0, 1))) * .035
        for s in (1, -1): o.barra(c - d + l * s * .6, c + d + l * s * .6, .022, h, lados=3)
    o.fino = False
@pieza
def minero(o):   # monumento de la plaza: figura de bronce con rueda sobre roca y parterre octogonal
    b = '#3a3b35'; o.torno((0, 0, 0), [(2.3, 0), (2.3, .2), (2.1, .2), (2.1, .14), (0, .16)], '#cfc8ba', SILLAR, 8); o.torno((0, .15, 0), [(2.08, 0), (1.9, .05), (0, .09)], '#5f7a34', LISO, 8)
    o.torno((0, .2, 0), [(.85, 0), (.78, .5), (.8, .55), (.55, .7), (.5, 1.25), (.56, 1.3), (0, 1.32)], '#b08f80', SILLAR, 5)
    y = 1.5
    for s in (1, -1): o.barra(V(s * .1, y, .04 * s), V(s * .1, y + .48, 0), .15, b, lados=6, g2=.17); o.barra(V(s * .1, y + .46, 0), V(s * .07, y + .92, 0), .17, b, lados=6, g2=.2); o.caja(M0(s * .1, y, .07), -.05, .05, 0, .08, -.1, .14, b)
    o.torno((0, y + .88, 0), [(.17, 0), (.16, .12), (.2, .38), (.19, .52), (.08, .6), (.065, .66)], b, LISO, 8, esc=(1, .68)); o.torno((0, y + 1.5, 0), [(.05, 0), (.095, .08), (.1, .16), (.15, .19), (.1, .25), (0, .3)], b, LISO, 8)
    o.barra(V(.2, y + 1.38, 0), V(.36, y + 1.08, .1), .09, b, lados=6); o.barra(V(.36, y + 1.08, .1), V(.3, y + .82, .28), .075, b, lados=6); o.barra(V(-.2, y + 1.38, 0), V(-.34, y + 1.08, .06), .09, b, lados=6); o.barra(V(-.34, y + 1.08, .06), V(-.22, y + .85, .25), .075, b, lados=6)
    voluta(o, (.42, y + .4, .22), (.8, 0, .6), .42, 0, 6.283, b, .06, 12, 0); [o.barra(V(.42, y + .4, .22) - V(.8 * math.cos(t), math.sin(t), .6 * math.cos(t)) * .4, V(.42, y + .4, .22) + V(.8 * math.cos(t), math.sin(t), .6 * math.cos(t)) * .4, .035, b) for t in (.3, 1.35, 2.4)]
    for k in range(6):
        a = k * 1.047 + .5; c = V(1.45 * math.cos(a), .2, 1.45 * math.sin(a))
        for j in range(9): t = j * .698; penca(o, c, (math.cos(t), 1.1, math.sin(t)), .62, .07, '#4c6a34', .9, 3)

# ---------------------------------------------------------------- maceteros y plantas
CUENCO = [(.16, 0), (.2, .03), (.17, .08), (.3, .14), (.47, .3), (.55, .34), (.55, .39), (.47, .39), (.42, .33), (0, .33)]
def cuenco(o, t=NEGRO, k=1.0): o.torno((0, 0, 0), [(r * k, y * k) for r, y in CUENCO], t, LISO, 12)
@pieza
def maceta_boj(o): cuenco(o); o.barra(V(0, .3, 0), V(0, .75, 0), .05, '#5a4735', lados=5); copa(o, (0, .98, 0), .36, 230, BOJ, .075, .6, '#1f2c12', 1.1)   # boj redondo: avenida Fontes, Casa del Piñón
@pieza
def maceta_flores(o): cuenco(o); copa(o, (0, .36, 0), .42, 90, VERDE, .09, .6, '#2b3d17', .55, .0, ROSA + ROJO, 90, .075)
@pieza
def tiesto_flores(o): o.torno((0, 0, 0), [(.17, 0), (.24, .28), (.27, .29), (.27, .34), (.23, .34), (0, .31)], '#b5b0a5', SILLAR, 10); copa(o, (0, .36, 0), .27, 60, VERDE, .08, .6, '#2b3d17', .7, .0, MALVA, 70, .06)
@pieza
def macetero_madera(o):   # cajón de tablas del paseo de la Feria con ciprés enano
    m = M0(); W = '#7d6344'
    for i in range(4): o.caja(m, -.85, .85, .04 + i * .15, .18 + i * .15, -.33, .33, W, TABLA, 'ab')
    for x in (-.8, .8): o.caja(m, x - .05, x + .05, 0, .66, .33, .36, '#6a5237', TABLA, 't'); o.caja(m, x - .05, x + .05, 0, .66, -.36, -.33, '#6a5237', TABLA, 'f')
    o.caja(m, -.85, .85, .55, .58, -.33, .33, '#3a2c1f', LISO, 'atfid'); o.fino = False; copa(o, (0, 1.1, 0), .42, 230, ['#6f8c3a', '#83a046', '#567030'], .1, .5, '#2a3a15', 1.35)
@pieza
def macetero_cubo(o):   # cubo de acero de la plaza de España (San Javier); el árbol va en la ficha
    m = M0(); t = '#5a5148'; o.caja(m, -.72, .72, .05, .88, -.72, .72, t, LISO, 'ab'); o.caja(m, -.72, .72, .84, .88, .66, .72, t, LISO, 'a'); o.caja(m, -.72, .72, .84, .88, -.72, -.66, t); o.caja(m, -.7, .7, .74, .78, -.7, .7, '#4a3a2a', LISO, 'atfid'); macizo(o, -.64, .64, -.64, .64, .78, .9, 60, VERDE, .1)
@pieza
def macetero_cajon(o):   # cajón de madera con platanera: Santísima Trinidad
    m = M0(); o.caja(m, -.4, .4, .05, .62, -.4, .4, '#7a4526', TABLA, 'ab'); [o.caja(m, x - .04, x + .04, 0, .66, z - .04, z + .04, '#653719', TABLA, 'a') for x in (-.39, .39) for z in (-.39, .39)]; o.caja(m, -.38, .38, .56, .58, -.38, .38, '#3a2c1f', LISO, 'atfid')
    for k in range(4): a = k * 1.6 + .3; o.barra(V(math.cos(a) * .08, .55, math.sin(a) * .08), V(math.cos(a) * .2, 1.5 + .25 * (k % 2), math.sin(a) * .2), .07, '#7d8f45', lados=5, g2=.045)
    for k in range(13): a = k * 2.399; y = 1.05 + k * .075; penca(o, (math.cos(a) * .12, y, math.sin(a) * .12), (math.cos(a), 1.25, math.sin(a)), 1.15 + .25 * (k % 3), .34, o.rnd.choice(['#7fa03c', '#93b048', '#6c8d34']), 1.5, 4, .5)
@pieza
def jardinera_ladrillo(o):   # pie de las palmeras del Museo de San Javier
    m = M0(); o.caja(m, -1.5, 1.5, 0, .42, -.9, .9, '#a8705a', LADRILLO, 'ab'); o.caja(m, -1.55, 1.55, .42, .48, -.95, .95, '#b98872', SILLAR, 'a'); macizo(o, -1.4, 1.4, -.8, .8, .46, .66, 240, VERDE, .11, flores=ROJO + ROSA, nf=40)
@pieza
def seto(o): macizo(o, -1.02, 1.02, -.33, .33, 0, .85, 330, BOJ, .1, .6, '#243313', onda=.035)   # tramo de 2 m
@pieza
def seto_alto(o): macizo(o, -1.02, 1.02, -.45, .45, 0, 1.6, 430, ['#7d9a3a', '#93ad48', '#64832f'], .125, .5, '#34481a', onda=.06)
@pieza
def flores_rojas(o): macizo(o, -1.02, 1.02, -.45, .45, 0, .26, 130, VERDE, .11, .5, '#33401a', ROJO, 210, .085, .05)   # parterre de 2 m
@pieza
def flores_mixtas(o): macizo(o, -1.02, 1.02, -.45, .45, 0, .24, 150, VERDE, .11, .5, '#33401a', ROSA + ['#f2f0e6', '#f4d34a'], 130, .075, .05)
@pieza
def lantana(o): copa(o, (0, .75, 0), .95, 330, ['#3f5f26', '#54742f', '#2f4a1e'], .15, .65, '#1c2a10', .95, -.7, ['#f0a51e', '#f4c22e', '#e8861c'], 90, .1)
@pieza
def mata(o): copa(o, (0, .5, 0), .62, 230, VERDE, .12, .6, '#25340f', .95, -.7, seg=7)
@pieza
def agave(o):
    for k in range(17): a = k * 2.399; penca(o, (0, .05, 0), (math.cos(a), .25 + k * .12, math.sin(a)), .85 - k * .015, .15, '#7f957d', .25, 3, .5)
@pieza
def palmito(o):
    for k in range(18): a = k * 2.399; penca(o, (0, .1, 0), (math.cos(a), .45 + k * .09, math.sin(a)), 1.0, .22, o.rnd.choice(['#5f7f3c', '#6f8f44', '#4f6f34']), 1.0, 3, .35)
@pieza
def banderas(o):   # balcón con cuatro banderas: Casa del Piñón; origen en la barandilla
    for i, C in enumerate((('#c8202a', '#f2c200', '#c8202a'), ('#a3162a',) * 3, ('#1f4fa3',) * 3, ('#f0eee6', '#c8202a', '#f0eee6'))):
        x = -1.5 + i; a, b = V(x, 0, 0), V(x, 1.5, 1.2); o.barra(a, b, .035, '#d9d6cc'); d = n_(b - a)
        for j, t in enumerate(C):
            G = [[b - d * (.05 + (j + u) * .3) + V(.05 * math.sin(s * 7 + i), -s * 1.1, -.1 * s + .05 * math.sin(s * 9 + j)) for s in np.linspace(0, 1, 6)] for u in (0, 1)]; o.rejilla(G, t, LISO); o.rejilla(G[::-1], t, LISO)

# ---------------------------------------------------------------- plantas de residuos (formas leídas en la ortofoto)
def bala(o, M, a, b, c, tonos, col, ve):
    """Bala prensada: caja algo hinchada, con la cara partida en retales de color y dos flejes."""
    R = o.rnd; K = lambda q, u, v: q[0] * (1 - u) * (1 - v) + q[1] * u * (1 - v) + q[2] * u * v + q[3] * (1 - u) * v
    x0, x1, y0, y1, z0, z1 = -a / 2, a / 2, 0, b, -c / 2, c / 2; C = M(0, b / 2, 0)
    for cara, q in enumerate((((x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)), ((x1, y0, z0), (x0, y0, z0), (x0, y1, z0), (x1, y1, z0)), ((x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (x0, y1, z0)), ((x1, y0, z1), (x1, y0, z0), (x1, y1, z0), (x1, y1, z1)), ((x0, y1, z1), (x1, y1, z1), (x1, y1, z0), (x0, y1, z0)))):
        if not ve[cara]: continue
        q = [M(*p) for p in q]; n = n_(np.cross(q[1] - q[0], q[3] - q[0])); G = [[K(q, i / 3, j / 2) + n * (R.uniform(.0, .08) if 0 < i < 3 or j == 1 else -.02) for j in range(3)] for i in range(4)]
        for i in range(3):
            for j in range(2): k = R.uniform(.72, 1.15); e = hexa(R.choice(tonos) if R.random() < .5 else col); o.cara([G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]], tuple(min(255, int(x * k)) for x in e), LISO)
def pila(o, nx, ny, nz, tonos, col):
    R = o.rnd; a, b, c = 1.25, .8, 1.05
    for y in range(ny):
        for x in range(nx - (y == ny - 1) * R.randint(0, 2)):
            for z in range(nz): bala(o, M0((x - (nx - 1) / 2) * (a + .05) + R.uniform(-.05, .05), y * b, (z - (nz - 1) / 2) * (c + .05) + R.uniform(-.05, .05), R.uniform(-.05, .05)), a, b, c, tonos, col, (z == nz - 1, z == 0, x == 0, x >= nx - 3, y >= ny - 2))   # solo las caras que se ven
@pieza
def balas_mezcla(o): pila(o, 5, 3, 2, L_TRAPOS, '#a9a9a4')
@pieza
def balas_verdes(o): pila(o, 5, 3, 2, ['#3f7f73', '#4f9486', '#2f5f58', '#c9d4cc', '#27423e'], '#467f72')
@pieza
def balas_carton(o): pila(o, 5, 3, 2, ['#b08a5c', '#c19a6b', '#8f6d47', '#d8cdb8', '#a67f52'], '#ad8759')
@pieza
def monton_mezcla(o): L_MONTON(o, (0, 0, 0), 5.2, 2.5, 420)
@pieza
def monton_compost(o): L_MONTON(o, (0, 0, 0), 5.6, 2.9, 130, '#3a2d22', ['#4a3a2b', '#2b2119', '#5a4733', '#6b5a41'], .3)
@pieza
def monton_poda(o): L_MONTON(o, (0, 0, 0), 4.8, 2.2, 420, '#4d4a2c', ['#6a6f35', '#57602c', '#7d7444', '#8a7b52', '#454d26'], .55)
def roll(o, col):
    """Caja abierta de gancho, de 6 m, con costillas."""
    m = M0(); g = tuple(int(x * .8) for x in hexa(col)); a, b, h = 3.0, 1.2, 2.1
    for M, w in ((M0(0, 0, b), a), (M0(0, 0, -b, math.pi), a), (M0(a, 0, 0, math.pi / 2), b), (M0(-a, 0, 0, -math.pi / 2), b)):
        o.cara([M(-w, .25, 0), M(w, .25, 0), M(w, h, 0), M(-w, h, 0)], col, ENLUCIDO); o.cara([M(w, .3, -.08), M(-w, .3, -.08), M(-w, h, -.08), M(w, h, -.08)], g, ENLUCIDO)
        n = int(w * 2 / .75); [o.caja(M, -w + w * 2 * i / n - .05, -w + w * 2 * i / n + .05, .25, h, 0, .07, col, LISO, 't') for i in range(n + 1)]; o.caja(M, -w - .07, w + .07, h - .06, h + .06, -.1, .09, col, LISO)
    o.caja(m, -a, a, .2, .3, -b, b, g, LISO); [o.caja(m, x - .5, x + .5, 0, .2, z - .1, z + .1, '#2c2d2c', LISO) for x in (-2.2, 2.2) for z in (-.6, .6)]
@pieza
def caja_verde(o): roll(o, '#3f6a4a')
@pieza
def caja_roja(o): roll(o, '#8a4a34'); L_MONTON(o, (0, 1.2, 0), 2.6, 1.0, 110, aplasta=.4)
@pieza
def valla_planta(o):   # tramo de 6 m de malla de simple torsión
    g = '#8f9796'
    for x in (-3, 0, 3): o.barra(V(x, -.3, 0), V(x, 2.05, 0), .055, g, lados=5)
    for y in (.1, 1.05, 2.0): o.barra(V(-3, y, 0), V(3, y, 0), .016, g, lados=3)
    o.fino = True
    for i in range(-7, 21):
        for s in (1, -1):
            x0 = -3 + i * .3 if s > 0 else 3 - i * .3; a, b = V(x0, .1, 0), V(x0 + s * 1.9, 2.0, 0)
            if x0 * s + 3 < 0: k = (-3 * s - x0) * s; a = a + V(s * k, k, 0)
            if (b[0] * s) > 3: k = b[0] * s - 3; b = b - V(s * k, k, 0)
            if b[1] > a[1] + .05: o.barra(a, b, .012, '#a5adab', lados=3)
    o.fino = False
@pieza
def muro_bloque(o):   # bloque de hormigón de los silos: 3 m
    m = M0()
    for y in (0, .8): o.caja(m, -1.5, 1.5, y, y + .79, -.4, .4, ['#a8a49a', '#b3afa5'][y > 0], ENLUCIDO, 'a'); [o.caja(m, x - .18, x + .18, y + .79, y + .86, -.18, .18, '#a29e94', ENLUCIDO, 'a') for x in (-.9, 0, .9)]
@pieza
def foco_torre(o):   # proyectores de patio, a 11 m
    g = '#9aa09f'; o.torno((0, 0, 0), [(.3, 0), (.3, .05), (.13, .08), (.11, 5), (.07, 11), (0, 11.02)], g, LISO, 8); o.caja(M0(), -1.1, 1.1, 10.75, 10.85, -.05, .05, g)
    for x in (-.85, .85):
        o.caja(M0(x, 10.55, .1), -.3, .3, -.18, .22, -.07, .07, '#3b4041', LISO); i = len(o.F); o.caja(M0(x, 10.53, .2), -.27, .27, -.16, .18, 0, .03, LUZ, LISO, 't'); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
@pieza
def garita(o):   # caseta prefabricada de la báscula
    m = M0(); o.caja(m, -2.6, 2.6, .18, 2.75, -1.2, 1.2, '#e3e2da', LISO); o.caja(m, -2.75, 2.75, 2.75, 2.93, -1.35, 1.35, '#4d6f86', LISO); o.caja(m, -2.6, 2.6, 0, .18, -1.1, 1.1, '#6d6c67', ENLUCIDO)
    for M, L_ in ((M0(0, 0, 1.2), ((-2.2, -.9), (-.6, .7))), (M0(0, 0, -1.2, math.pi), ((-1.9, -.5), (.4, 1.9)))):
        for a, b in L_: o.caja(M, a - .06, b + .06, 1.05, 2.25, 0, .04, '#8f979a', LISO, 't'); o.cara([M(a, 1.1, .05), M(b, 1.1, .05), M(b, 2.2, .05), M(a, 2.2, .05)], '#1b2226', VIDRIO, luz=.5)
    M = M0(0, 0, 1.2); o.caja(M, 1.1, 2.05, .2, 2.3, 0, .04, '#7f8b90', LISO, 't'); o.caja(M, 1.3, 1.85, 1.2, 2.1, .04, .05, '#1b2226', VIDRIO, 't'); o.caja(M, .95, 2.2, 0, .18, 0, .8, '#8b8a84', ENLUCIDO, 't')
@pieza
def bascula(o):   # plataforma de pesaje de 16 m, a ras, con bordillos amarillos, semáforo y visor
    m = M0(); o.caja(m, -8, 8, -.2, .05, -1.6, 1.6, '#8b8c89', ENLUCIDO, 'a')
    for i in range(8): o.caja(m, -8 + i * 2 - .02, -8 + i * 2 + .02, .05, .056, -1.6, 1.6, '#4b4c4a', LISO, 'a')
    for z in (-1.75, 1.75): o.caja(m, -8, 8, 0, .24, z - .09, z + .09, '#d8a91f', LISO, 'a')
    for x, s in ((-8.6, 1), (8.6, -1)):
        o.barra(V(x, 0, 2.2), V(x, 2.6, 2.2), .1, '#7d8486', lados=6); o.caja(M0(x, 2.6, 2.2), -.16, .16, 0, .7, -.16, .16, '#1e2122', LISO)
        M = M0(x, 2.6, 2.2, -s * math.pi / 2); o.caja(M, -.09, .09, .08, .26, .16, .17, '#2fd06a', LISO, 't'); o.F[-5:] = [(*f[:5], .9, *f[6:]) for f in o.F[-5:]]; o.caja(M, -.09, .09, .42, .6, .16, .17, '#4a1512', LISO, 't')
@pieza
def pala(o):   # pala cargadora parada
    A, N = '#d9a21b', '#1c1d1d'
    for x in (-1.55, 1.55):
        for z in (-1.05, 1.05):
            for w in (-.24, .24): o.cara([V(x, .75, z) + V(.75 * math.cos(t), .75 * math.sin(t), w) for t in (np.linspace(0, 2 * math.pi, 14, endpoint=False) * (1 if w > 0 else -1))], N, LISO)
            o.rejilla([[V(x + .75 * math.cos(t), .75 + .75 * math.sin(t), z + w) for w in (-.24, .24)] for t in np.linspace(0, 2 * math.pi, 14, endpoint=False)][::-1], N, LISO, cerrada=True); s = 1 if z > 0 else -1
            o.cara([V(x, .75, z + s * .25) + V(.36 * math.cos(t) , .36 * math.sin(t), 0) for t in (np.linspace(0, 2 * math.pi, 10, endpoint=False) * s)], A, LISO)
    m = M0(); o.caja(m, -2.9, -.3, .75, 1.9, -.85, .85, A, LISO); o.caja(m, -2.95, -2.6, .7, 1.75, -.95, .95, '#3a3c3b', LISO); o.caja(m, .1, 2.0, .7, 1.25, -.6, .6, A, LISO)
    o.caja(m, -1.1, .35, 1.9, 2.0, -.8, .8, N, LISO); o.caja(m, -1.0, .3, 2.0, 3.0, -.72, .72, '#1b2328', VIDRIO); o.caja(m, -1.12, .4, 3.0, 3.15, -.82, .82, A, LISO); [o.caja(m, x - .05, x + .05, 1.9, 3.0, z - .05, z + .05, A, LISO) for x in (-1.0, .3) for z in (-.74, .74)]
    for z in (-.5, .5): o.barra(V(.3, 1.6, z), V(2.9, .7, z), .2, A); o.barra(V(.4, 1.1, z), V(1.9, .95, z), .1, '#b9bcbc', lados=6)
    G = [[V(2.9 + a, b, z) for a, b in ((0, 1.15), (-.1, .6), (.1, .15), (.95, .08))] for z in (-1.3, 1.3)]; o.rejilla(G, '#4a4b49', LISO); o.rejilla(G[::-1], '#5b5c59', LISO)
    for z in (-1.3, 1.3): q = [V(2.9 + a, b, z) for a, b in ((0, 1.15), (-.1, .6), (.1, .15), (.95, .08))]; o.cara(q, '#4a4b49', LISO); o.cara(q[::-1], '#4a4b49', LISO)
@pieza
def criba(o):   # trómel con cinta: la maquinaria naranja junto a la pila de compost
    A, g = '#c9622a', '#5d6466'; o.barra(V(-3.4, 2.1, 0), V(3.0, 1.75, 0), 2.0, '#77736a', lados=14); [o.barra(V(x, 2.05 - x * .05, 0), V(x + .16, 2.04 - x * .05, 0), 2.14, A, lados=14) for x in (-2.8, -.4, 2.2)]
    m = M0(); [o.caja(m, x - .1, x + .1, 0, 1.2, z - .1, z + .1, g, LISO) for x in (-3.1, 0, 2.7) for z in (-1, 1)]; o.caja(m, -3.5, 3.1, .95, 1.15, -1.15, 1.15, A, LISO); o.caja(m, -4.6, -3.3, 1.5, 3.2, -1, 1, A, LISO)
    a, b = V(3.1, .7, 0), V(7.3, 3.3, 0); [o.barra(a + V(0, 0, z), b + V(0, 0, z), .16, A) for z in (-.45, .45)]; o.cara([a + V(0, .12, .4), b + V(0, .12, .4), b + V(0, .12, -.4), a + V(0, .12, -.4)], '#1f2020', LISO); [o.barra(V(5.6, 0, z), V(6.0, 2.5, z), .1, g) for z in (-.5, .5)]

# ---------------------------------------------------------------- La Manga, plaza Bohemia
@pieza
def parasol_luz(o):   # pérgola de un solo mástil: membrana blanca tensa en forma de trompeta sobre tubo de acero
    g = '#a9adb0'; o.torno((0, 0, 0), [(.3, 0), (.3, .03), (.11, .05), (.11, 3.0), (.2, 3.05), (.24, 3.35), (.26, 3.5)], g, LISO, 12)
    o.torno((0, 3.45, 0), [(.24, 0), (.3, .22), (.52, .5), (1.05, .78), (1.9, .98), (2.75, 1.08), (2.82, 1.14), (2.75, 1.2), (1.5, 1.32), (0, 1.36)], '#f1efe9', LISO, 20); [o.caja(M0(0, 2.75, 0, k * math.pi / 2), -.1, .1, 0, .22, .12, .24, '#3c4043', LISO) for k in range(4)]
@pieza
def farola_naranja(o):   # fuste negro con plato bajo de color naranja
    o.torno((0, 0, 0), [(.2, 0), (.2, .03), (.085, .05), (.075, 1.2), (.05, 6.4), (.05, 6.6)], NEGRO, LISO, 10); o.torno((0, 6.5, 0), [(.3, 0), (.42, .05), (.4, .12), (.18, .2), (0, .22)], '#c9863f', LISO, 14)
    i = len(o.F); o.torno((0, 6.46, 0), [(0, 0), (.24, .01), (.31, .05)], LUZ, LISO, 12); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
@pieza
def farola_gv(o):   # Gran Vía: báculo alto crema con dos luminarias azules
    o.torno((0, 0, 0), [(.26, 0), (.26, .04), (.13, .06), (.12, 1.2), (.065, 9.9), (.05, 10.0)], '#d8cfbb', LISO, 10)
    for k in (-1, 1): o.barra(V(0, 9.85, 0), V(k * .75, 10.05, 0), .06, '#3f74a8'); m = Marco(V(k * 1.05, 10.06, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)); o.caja(m, -.36, .36, -.02, .12, -.15, .15, '#3f74a8', LISO, ''); i = len(o.F); o.caja(m, -.28, .28, -.035, -.02, -.11, .11, LUZ, LISO, 'b'); o.F[i:] = [(*f[:5], 1.0, *f[6:]) for f in o.F[i:]]
@pieza
def semaforo_arco(o):   # Gran Vía: báculo azul curvado sobre la calzada, pie a franjas amarilla, roja y blanca; el brazo sale hacia la izquierda (-x)
    az = '#2f74ad'; o.torno((0, 0, 0), [(.22, 0), (.22, .03), (.12, .05)], '#8b9194', LISO, 10)
    for y0, y1, c in ((.05, .5, '#e0b93c'), (.5, 1.25, '#c62a26'), (1.25, 1.55, '#e9e7e0'), (1.55, 2.1, '#e0b93c'), (2.1, 4.2, az)): o.barra(V(0, y0, 0), V(0, y1, 0), .2, c, lados=10)
    P = [V(0, 4.2, 0)] + [V(-1.9 + 1.9 * math.cos(a), 4.2 + 1.75 * math.sin(a), 0) for a in [k * math.pi / 14 for k in range(1, 8)]] + [V(-5.2, 5.8, 0)]
    for a, b in zip(P, P[1:]): o.barra(a, b, .14, az, lados=8)
    def caja(c, alto, caso):
        m = Marco(c, (1, 0, 0), (0, 1, 0), (0, 0, 1)); o.caja(m, -.17, .17, -alto / 2, alto / 2, -.12, .12, caso, LISO, '')
        for k, col in enumerate(('#d8281e', '#5a3f16', '#173a22')): o.barra(c + V(0, alto * (.32 - .32 * k), .12), c + V(0, alto * (.32 - .32 * k), .135), .2, col, lados=12); o.barra(c + V(0, alto * (.32 - .32 * k) + .1, .12), c + V(0, alto * (.32 - .32 * k) + .09, .27), .2, '#3a3c3e', lados=8)
    caja(V(-5.25, 5.35, 0), .95, az); caja(V(-.3, 2.75, 0), .85, '#e6e4dc')
@pieza
def aparcabicis(o):   # cinco arcos de tubo
    for k in range(5):
        x = (k - 2) * .75; P = [V(x, 0, -.35), V(x, .55, -.35)] + [V(x, .55 + .3 * math.sin(a), -.35 * math.cos(a)) for a in [j * math.pi / 6 for j in range(1, 6)]] + [V(x, .55, .35), V(x, 0, .35)]
        for a, b in zip(P, P[1:]): o.barra(a, b, .05, '#b3b6b8', lados=6)
@pieza
def yuca(o):   # drácena de varios pies con penachos rígidos
    for k, (x, z, h, r) in enumerate(((0, 0, 1.55, .09), (.42, .2, 1.05, .075), (-.36, .3, .75, .07))):
        c = V(x * 1.35, h, z * 1.35); o.barra(V(x * .5, 0, z * .5), c, r * 2.2, '#8a7a63', lados=6, g2=r * 1.7)
        for j in range(20): a = j * 2.399 + k; penca(o, c + V(0, -.04 + .012 * j, 0), (math.cos(a), -.15 + j * .085, math.sin(a)), .62, .075, o.rnd.choice(['#6d8a5a', '#7d9a66', '#587348']), .25, 2, .3)
@pieza
def marquesina_coches(o):   # cubierta de aparcamiento de 5 x 5 m: chapa clara sobre ménsulas
    m = M0(); o.caja(m, -2.55, 2.55, 2.45, 2.53, -2.5, 2.5, '#dedbd2', LISO, ''); [o.caja(m, x, x + .1, 2.3, 2.45, -2.5, 2.5, '#9b9d9c', LISO, 'b') for x in (-2.5, -.05, 2.4)]
    for z in (-2.3, 2.3): o.caja(m, 2.15, 2.3, 0, 2.4, z - .07, z + .07, '#9b9d9c', LISO, 'ab'); o.barra(V(2.2, 1.7, z), V(.9, 2.35, z), .07, '#9b9d9c'); o.caja(m, -2.5, 2.5, 2.2, 2.34, z - .05, z + .05, '#9b9d9c', LISO, '')
@pieza
def marquesina_uralita(o):   # aparcamiento del Hexagonal: placa ondulada clara sobre postes blancos, 5 x 5 m
    g = '#b9b2a2'; n = 24
    for i in range(n):
        a, b = -2.5 + 5 * i / n, -2.5 + 5 * (i + 1) / n; c = (a + b) / 2
        for p, q, y0, y1 in ((a, c, 2.3, 2.38), (c, b, 2.38, 2.3)): h = lambda x, y, z: V(x, y + .02 * z, z); o.cara([h(p, y0, 2.6), h(q, y1, 2.6), h(q, y1, -2.6), h(p, y0, -2.6)], g, ENLUCIDO); o.cara([h(q, y1 - .01, 2.6), h(p, y0 - .01, 2.6), h(p, y0 - .01, -2.6), h(q, y1 - .01, -2.6)], '#8f8a7e', ENLUCIDO)
    m = M0(); [o.caja(m, -2.5, 2.5, 2.16, 2.28, z - .05, z + .05, '#e9e7e0', LISO, '') for z in (-2.2, 2.2)]; [o.barra(V(x, 0, z), V(x, 2.2, z), .1, '#eceae4', lados=6) for x in (-2.3, 2.3) for z in (-2.2, 2.2)]
@pieza
def sombrilla_brezo(o):   # sombrilla de playa de brezo, con flecos
    o.barra(V(0, 0, 0), V(0, 2.2, 0), .09, '#8a6a48', lados=6); n = 14
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n; p = lambda r, y, t: V(r * math.cos(t), y, r * math.sin(t))
        for r0, y0, r1, y1, c in ((.02, 2.75, .8, 2.38, '#8b7153'), (.72, 2.42, 1.5, 2.02, '#7c6449')): o.cara([p(r0, y0, a), p(r0, y0, b), p(r1, y1, b), p(r1, y1, a)], c, ENLUCIDO); o.cara([p(r0, y0 - .03, b), p(r0, y0 - .03, a), p(r1, y1 - .03, a), p(r1, y1 - .03, b)], '#4f3f2e', ENLUCIDO)
        o.cara([p(1.5, 2.02, a), p(1.5, 2.02, b), p(1.53, 1.86, (a + b) / 2)], '#7c6449', ENLUCIDO); o.cara([p(1.5, 2.02, b), p(1.5, 2.02, a), p(1.53, 1.86, (a + b) / 2)], '#7c6449', ENLUCIDO)
@pieza
def lentisco(o):   # mata grande de las laderas de Monte Blanco, más alta que una persona
    copa(o, (0, 1.0, 0), 1.15, 150, ['#4f6a2a', '#5f7a33', '#6f8a3c', '#465f25'], .27, .8, '#25340f', .95, -.7, seg=8); copa(o, (1.1, .7, .5), .8, 60, ['#5f7a33', '#6f8a3c', '#55702c'], .25, .75, '#25340f', .95, -.7, seg=7)

# ---------------------------------------------------------------- salida: cada pieza lejos de las demás para la oclusión, y luego todas al origen
def main():
    os.environ['HILOS'] = '1'; O = Obra('adornos', (0, 0, 0)); G, PASO, k = [], 18.0, 0
    for n, f in PIEZAS.items():
        p = Obra(n, (0, 0, 0)); p.rnd = random.Random(n); f(p); d = V(k * PASO, 0, 0); k += 1
        O.F += [([q + d for q in c[0]], *c[1:]) for c in p.F]; G += [n] * len(p.F)
    escribe = L.glb; nombres = list(PIEZAS)
    def funde(nombre, rec, idx, fino, extra):
        # los triángulos van por piezas y, en cada una, primero la malla ligera
        dx = np.round(rec[:, 0] / PASO); rec[:, 0] -= dx * PASO; g = dx[idx[:, 0]].astype(int); q = np.round(rec[:, :3], 3)
        a, b, c = (q[idx[:, i]] for i in range(3)); ok = np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-7; idx, fino, g = idx[ok], fino[ok], g[ok]
        orden = np.lexsort((fino, g)); idx, fino, g = idx[orden], fino[orden], g[orden]; T = {}
        for i, n in enumerate(nombres): w = np.flatnonzero(g == i); T[n] = [int(w[0]) * 3, int((~fino[w]).sum()) * 3, len(w) * 3]; print(f'  {n}: {T[n][1] // 3} + {(T[n][2] - T[n][1]) // 3}')
        rec[:, 8:10] = 0; escribe(nombre, rec, idx, np.zeros(len(idx), bool), dict(ancla=[0, 0, 0], foco=0.0, piezas=T))
    L.glb = funde; O.acabar()
if __name__ == '__main__': main()
