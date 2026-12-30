#!/usr/bin/env python3
"""Genera las texturas de detalle de assets/tex: R,G = normal (tangente), B = luminosidad relativa (0,5 = neutra).
y assets/tex/*_c.jpg: R,B = tono relativo a G, y en el azul la rugosidad (ver src/detail.js).
Casi todas salen de materiales escaneados de Poly Haven (CC0; lista en FOTOS y autores en ATTRIBUTION.md):
python3 tools/textures.py --fotos <carpeta con las descargas> [capas]
El hormigón, que hace de desgaste genérico, se calcula aquí; las versiones calculadas del resto quedan de reserva.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFile
ImageFile.MAXBLOCK = 1 << 24   # texturas con mucho grano
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
N = 1024
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tex')
Y, X = np.mgrid[0:N, 0:N].astype(np.float32) / N

def noise(rng, beta, lo=1, hi=N // 2):
    """ruido repetible con espectro 1/f^beta entre las frecuencias lo y hi; media 0, desviación 1"""
    f = np.fft.fft2(rng.standard_normal((N, N)))
    k = np.hypot(*np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N))
    a = np.where((k >= lo) & (k <= hi), 1 / np.maximum(k, 1) ** beta, 0)
    r = np.fft.ifft2(f * a).real
    return ((r - r.mean()) / r.std()).astype(np.float32)

def blur(a, s): return gaussian_filter(a, s, mode='wrap')
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def voronoi(rng, n, jitter=0.9):
    """distancias a la 1ª y 2ª semilla e índice, en retícula alterada repetible de n x n"""
    g = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).reshape(-1, 2) + 0.5 + (rng.random((n * n, 2)) - 0.5) * jitter
    g = np.mod(g / n, 1)
    d, i = cKDTree(g, boxsize=1).query(np.stack([X, Y], -1).reshape(-1, 2), k=2)
    return (d[:, 0].reshape(N, N) * n).astype(np.float32), (d[:, 1].reshape(N, N) * n).astype(np.float32), i[:, 0].reshape(N, N)

def save(name, h, lum, meters, q=88):
    """h: altura en mm; lum: luminosidad relativa con media 1"""
    px = meters * 1000 / N
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    l = np.sqrt(gx * gx + gy * gy + 1); lum = lum / lum.mean()
    put(name, -gx / l, -gy / l, lum, q)

def put(name, nx, ny, lum, q=88):
    img = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, np.clip(lum * 0.5, 0, 1)], -1)
    p = os.path.join(OUT, name + '.jpg')
    Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).save(p, quality=q, subsampling=0, optimize=True)
    print(name, os.path.getsize(p) // 1024, 'KB', 'lum', round(float(np.std(np.clip(lum, 0, 2))), 3))

def cells(rng, idx, n, lo, hi): return (lo + (hi - lo) * rng.random(n))[idx].astype(np.float32)

def asfalto():      # 2,5 m
    r = np.random.default_rng(1)
    d1, d2, i = voronoi(r, 230); e = ss(0.06, 0.34, d2 - d1)
    t1, t2, j = voronoi(r, 90); b = ss(0.1, 0.3, t2 - t1) * (r.random(8100)[j] > 0.72)
    tone = cells(r, i, 52900, 0.62, 1.34); big = cells(r, j, 8100, 0.9, 1.75)
    h = 1.5 * e * cells(r, i, 52900, 0.4, 1) + 1.6 * b + 0.5 * noise(r, 1.2, 4, 60)
    lum = (0.62 + 0.42 * e) * tone; lum = lum * (1 - b) + (0.7 + 0.3 * e) * big * b
    lum *= 1 + 0.07 * noise(r, 1.4, 1, 24)
    # fisuras finas
    n = np.abs(noise(r, 1.9, 2, 90)); m = ss(0.2, 0.9, noise(r, 1.6, 1, 6)); c = (1 - ss(0.004, 0.022, n)) * m
    save('asfalto', h - 3 * blur(c, 1), lum * (1 - 0.55 * blur(c, 0.8)), 2.5, 84)

def enlucido():     # 3 m: monocapa raspado
    r = np.random.default_rng(2)
    d1, d2, i = voronoi(r, 200); g = 1 - ss(0.1, 0.55, d1)
    h = 0.75 * g * cells(r, i, 40000, 0, 1) + 0.7 * noise(r, 1.1, 20, 260) * 0.5 + 1.0 * noise(r, 1.7, 2, 30)
    pit = ss(1.9, 2.6, noise(r, 0.9, 30, 160)); h -= 1.6 * pit
    lum = 1 + 0.03 * noise(r, 1.5, 1, 20) + 0.035 * noise(r, 0.7, 40, 300) - 0.2 * pit
    f = np.abs(noise(r, 2.0, 1, 60)); c = (1 - ss(0.003, 0.014, f)) * ss(0.7, 1.3, noise(r, 1.8, 1, 5))
    save('enlucido', h - 1.2 * c, lum * (1 - 0.3 * c), 3.0)

def hormigon():     # 4 m
    r = np.random.default_rng(3)
    pit = ss(2.0, 2.5, noise(r, 0.5, 60, 200))
    h = 0.6 * noise(r, 1.2, 10, 300) + 1.2 * noise(r, 1.8, 1, 12) - 3 * pit
    lum = 1 + 0.08 * noise(r, 1.6, 1, 30) + 0.05 * noise(r, 0.9, 40, 400) - 0.3 * pit
    st = ss(0.8, 2.0, noise(r, 1.7, 2, 40)); f = np.abs(noise(r, 1.9, 1, 70)); c = (1 - ss(0.003, 0.012, f)) * ss(0.4, 1.0, noise(r, 1.8, 1, 5))
    save('hormigon', h - 2 * c, lum * (1 - 0.16 * st) * (1 - 0.3 * c), 4.0)

def teja():         # 2 m: 8 canales a lo ancho (u) y 5 hiladas (v, creciente hacia abajo)
    r = np.random.default_rng(4); cu, cv = 8, 5
    u = X * cu; k = np.floor(u).astype(int); f = u - k
    jit = r.random(cu) * 0.25; w = Y * cv + jit[k]; row = np.floor(w).astype(int) % cv; g = w - np.floor(w)
    cover = np.sqrt(np.clip(1 - ((f - 0.36) / 0.34) ** 2, 0, 1)); chan = -0.45 * np.sqrt(np.clip(1 - ((f - 0.86) / 0.18) ** 2, 0, 1)) * (f > 0.68) - 0.45 * np.sqrt(np.clip(1 - ((f + 0.14) / 0.18) ** 2, 0, 1)) * (f < 0.04)
    h = 62 * cover + 40 * chan + 16 * g + 1.0 * noise(r, 1.1, 10, 200)
    t = r.uniform(0.72, 1.28, (cv, cu))[row, k]
    low = np.where(f < 0.68, 1, 0.5); lum = t * low * (0.55 + 0.45 * ss(0, 0.09, g)) * (0.72 + 0.28 * np.maximum(cover, 0.3))
    lich = ss(0.9, 1.7, noise(r, 1.1, 6, 120)); lum = lum * (1 + 0.1 * noise(r, 1.0, 8, 200)) * (1 - 0.28 * lich)
    save('teja', blur(h, 1.2), lum, 2.0)

def tierra():       # 3 m: tierra con grava
    r = np.random.default_rng(5); h = 5 * noise(r, 1.6, 2, 60) + 1.2 * noise(r, 0.8, 60, 400); lum = 1 + 0.1 * noise(r, 1.4, 1, 60) + 0.1 * noise(r, 0.6, 60, 400)
    for n, p, H in ((170, 0.4, 2.2), (90, 0.16, 4), (48, 0.05, 6)):
        d1, d2, i = voronoi(r, n); on = r.random(n * n)[i] < p; R = cells(r, i, n * n, 0.2, 0.46) * (1 + 0.16 * noise(r, 1.3, n // 3, n * 2))
        s = np.clip(1.5 * np.sqrt(np.clip(1 - (d1 / R) ** 2, 0, 1)), 0, 1) * on; m = ss(0, 0.5, s)
        h = np.maximum(h, h * (1 - m) + H * s + 1); lum = lum * (1 - m) + m * cells(r, i, n * n, 0.85, 1.35) * (0.75 + 0.25 * s)
    save('tierra', h, lum, 3.0, 84)

def baldosa():      # 2 m: loseta de 20 cm con nueve tacos
    r = np.random.default_rng(6); n = 10
    i, j = np.floor(X * n).astype(int), np.floor(Y * n).astype(int); a, b = X * n - i, Y * n - j
    e = np.minimum(np.minimum(a, 1 - a), np.minimum(b, 1 - b)); body = ss(0.012, 0.045, e)
    p, q = np.mod(a * 3, 1) - 0.5, np.mod(b * 3, 1) - 0.5; taco = ss(0.47, 0.36, np.maximum(np.abs(p), np.abs(q)))
    tilt = (r.random((n, n)) - 0.5)[j, i] * 2.5 * (a - 0.5) + (r.random((n, n)) - 0.5)[j, i] * 2.5 * (b - 0.5)
    h = 6 * body + 2.2 * taco * body + tilt + 0.5 * noise(r, 1.0, 20, 300)
    tone = r.uniform(0.88, 1.1, (n, n)); tone[r.random((n, n)) < 0.05] *= 0.82
    lum = tone[j, i] * (0.45 + 0.55 * body) * (0.86 + 0.14 * taco) * (1 + 0.05 * noise(r, 0.8, 30, 400) + 0.07 * noise(r, 1.5, 1, 20))
    g = ss(2.4, 2.8, noise(r, 1.0, 14, 60)); lum *= 1 - 0.4 * g   # chicles y manchas
    save('baldosa', h, lum, 2.0)

def chapa():        # 2 m: persiana metálica / chapa plegada, 20 lamas de 10 cm horizontales (v)
    r = np.random.default_rng(7); f = np.mod(Y * 20, 1)
    h = 9 * np.clip(np.sin(np.pi * np.clip(f / 0.86, 0, 1)), 0, 1) ** 0.7 + 0.25 * noise(r, 1.0, 10, 200) + 1.2 * noise(r, 2.0, 1, 8)
    drip = gaussian_filter(r.standard_normal((N, N)), (90, 2), mode='wrap'); drip /= drip.std()
    lum = (0.62 + 0.38 * ss(0.0, 0.16, f) * ss(1.0, 0.84, f)) * (1 + 0.05 * drip + 0.04 * noise(r, 1.2, 4, 200)) * (1 - 0.25 * ss(1.6, 2.6, noise(r, 1.2, 4, 90)))
    save('chapa', h, lum, 2.0)

def ladrillo():     # 2 m: cara vista, 8 x 30 hiladas a soga
    r = np.random.default_rng(8); nx, ny = 8, 30
    j = np.floor(Y * ny).astype(int); u = X * nx + 0.5 * (j % 2); i = np.floor(u).astype(int) % nx; a, b = u - np.floor(u), Y * ny - j
    e = np.minimum(np.minimum(a, 1 - a) * 250, np.minimum(b, 1 - b) * 66.7) + 0.8 * noise(r, 1.0, 20, 200); m = ss(4.0, 7.5, e)
    h = 7 * m + 0.7 * noise(r, 0.9, 30, 400) + r.uniform(-1, 1, (ny, nx))[j, i]
    tone = r.uniform(0.74, 1.2, (ny, nx))[j, i]
    lum = (tone * (1 + 0.08 * noise(r, 0.7, 30, 400))) * m + 1.35 * (1 - m)
    save('ladrillo', h, lum, 2.0)

# --- materiales escaneados de Poly Haven (CC0): capa -> (material, girar 90 grados, contraste de color, relieve)
FOTOS = {'asfalto': ('asphalt_pit_lane', 0, 1.15, 1.1), 'enlucido': ('plastered_wall', 0, 1.6, 1.3), 'teja': ('clay_roof_tiles_02', 0, 0.85, 1.0), 'tierra': ('brown_mud_dry', 0, 1.0, 1.0),
         'baldosa': ('floor_pavement', 0, 1.3, 1.0), 'chapa': ('painted_metal_shutter', 0, 1.1, 1.0), 'ladrillo': ('red_brick', 0, 1.0, 1.0), 'asfalto2': ('asphalt_02', 0, 1.0, 1.0),
         'desconchado': ('white_rough_plaster', 0, 1.0, 1.0), 'arena': ('sand_01', 0, 1.0, 1.0), 'cesped': ('grass_ground', 0, 1.0, 1.0), 'muro': ('concrete_wall_008', 0, 1.3, 1.2), 'seco': ('withered_grass', 0, 1.0, 1.0)}

def foto(capa, carpeta):
    m, g, con, rel = FOTOS[capa]; im = lambda k, n=N: np.rot90(np.asarray(Image.open(os.path.join(carpeta, f'{m}_{k}_2k.jpg')).convert('RGB').resize((n, n), Image.LANCZOS), np.float32) / 255, g)
    c = im('Diffuse') ** 2.2; l = c @ [0.2126, 0.7152, 0.0722]
    baja = np.stack([gaussian_filter(l, N / 5, mode='wrap')] * 3, -1)[..., 0]; l = l / (0.5 * l.mean() + 0.5 * baja)   # quita manchas grandes: delatan la repetición
    n = im('nor_gl') * 2 - 1; put(capa, n[..., 0] * rel, -n[..., 1] * rel, np.clip(1 + (l / l.mean() - 1) * con, 0, 2))
    c = im('Diffuse', N // 2) ** 2.2; l = c @ [0.2126, 0.7152, 0.0722]; r = im('Rough', N // 2)[..., 0]   # color: cociente con su tono medio; B = rugosidad
    q = c / np.maximum(l, 1e-3)[..., None]; q /= np.median(q, (0, 1)); o = np.stack([q[..., 0] * 0.5, q[..., 2] * 0.5, r], -1)
    Image.fromarray((np.clip(o, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, capa + '_c.jpg'), quality=88, subsampling=0)
    print(capa, m, 'color medio', np.round(np.median(c, (0, 1)) , 3), 'rug', round(float(r.mean()), 2))

ALL = [asfalto, enlucido, hormigon, teja, tierra, baldosa, chapa, ladrillo]
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if len(sys.argv) > 1 and sys.argv[1] == '--pack':
        _, _, name, col, nor = sys.argv
        c = np.asarray(Image.open(col).convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 255; l = c @ [0.2126, 0.7152, 0.0722]
        n = np.asarray(Image.open(nor).convert('RGB').resize((N, N), Image.LANCZOS), np.float32) / 127.5 - 1
        put(name, n[..., 0], -n[..., 1], l / l.mean())   # OpenGL (Y arriba) -> v hacia abajo
    elif len(sys.argv) > 1 and sys.argv[1] == '--fotos':
        for k in sys.argv[3:] or FOTOS: foto(k, sys.argv[2])
    else:
        for f in ALL:
            if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: f()
