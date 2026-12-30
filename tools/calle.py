#!/usr/bin/env python3
"""Atlas de piezas del suelo de la calle: tapas de registro, imbornales, alcorques, baldosa podotáctil, parches, grietas, aceite y hojas.
Escribe assets/tex/calle.webp (color y transparencia) y assets/tex/calle_n.jpg (R,G normal, B rugosidad). Lo usa src/calle.js.
La tierra y las hojas salen de dos materiales escaneados de Poly Haven (CC0: dirt_floor y dry_decay_leaves); el resto se calcula aquí
a partir de medidas normales de las piezas españolas. Uso: python3 tools/calle.py <carpeta con las descargas 2k>"""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, label
C, A = 256, 1024                       # celda y atlas
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'tex'); SRC = sys.argv[1]
col = np.zeros((A, A, 4), np.float32); nor = np.zeros((A, A, 3), np.float32); nor[..., :2] = 0.5; nor[..., 2] = 0.9
rng = np.random.default_rng(12)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ruido(h, w, beta, lo=1):
    k = np.hypot(*np.meshgrid(np.fft.fftfreq(w) * w, np.fft.fftfreq(h) * h)); f = np.fft.fft2(rng.standard_normal((h, w)))
    r = np.fft.ifft2(f * np.where(k >= lo, 1 / np.maximum(k, 1) ** beta, 0)).real; return ((r - r.mean()) / r.std()).astype(np.float32)
def malla(w=C, h=C, mw=1.0, mh=1.0):   # coordenadas centradas, en metros
    return np.meshgrid((np.arange(w) + 0.5) / w * mw - mw / 2, (np.arange(h) + 0.5) / h * mh - mh / 2)
def pon(i, j, rgb, al, alt, rug, metros, fuerza=1.0):
    """i,j celda; rgb lineal; al transparencia; alt altura en mm"""
    h, w = al.shape; px = metros * 1000 / w; y, x = j * C, i * C
    gx = np.gradient(alt, axis=1) / px * fuerza; gy = np.gradient(alt, axis=0) / px * fuerza; l = np.sqrt(gx * gx + gy * gy + 1)
    col[y:y + h, x:x + w, :3] = np.clip(rgb, 0, 1) ** (1 / 2.2); col[y:y + h, x:x + w, 3] = np.clip(al, 0, 1)
    nor[y:y + h, x:x + w] = np.stack([-gx / l * 0.5 + 0.5, -gy / l * 0.5 + 0.5, np.clip(rug * np.ones_like(al), 0, 1)], -1)
def foto(n, k, m, tam):                # recorte de m metros de un material de tam metros
    im = Image.open(os.path.join(SRC, f'{n}_{k}_2k.jpg')).convert('RGB'); s = int(im.width * m / tam); a = np.asarray(im.crop((0, 0, s, s)).resize((C, C), Image.LANCZOS), np.float32) / 255
    return a ** 2.2 if k == 'Diffuse' else a
hierro = lambda n: np.stack([0.088 + 0.009 * n, 0.079 + 0.006 * n, 0.07 + 0.004 * n], -1)      # fundición con óxido mate y polvo
polvo = np.array([0.2, 0.175, 0.14], np.float32)

# 0,0 tapa redonda de fundición, 60 cm, con marco y dibujo de rombos
X, Y = malla(mw=0.8, mh=0.8); R = np.hypot(X, Y); n = ruido(C, C, 1.2)
u, v = (X + Y) / 0.045, (X - Y) / 0.045; rom = ss(0.1, 0.22, np.minimum(np.abs(u % 1 - 0.5), np.abs(v % 1 - 0.5)) * -1 + 0.36)
tapa = ss(0.300, 0.296, R); marco = ss(0.352, 0.348, R) * ss(0.303, 0.307, R)
centro = ss(0.078, 0.074, R); aro = ss(0.092, 0.089, R) * ss(0.078, 0.081, R)
alt = tapa * (5 * rom * (1 - ss(0.095, 0.092, R)) * ss(0.282, 0.279, R) + 5 * aro + 3 * centro * (np.abs(((X + 0.4) / 0.02) % 1 - 0.5) < 0.25) + 5 * ss(0.282, 0.286, R)) + 6 * marco
for s in (-1, 1): alt -= 9 * tapa * ss(0.017, 0.012, np.hypot(X - s * 0.235, Y))              # ojos para levantarla
hueco = (1 - tapa) * (1 - marco) * ss(0.352, 0.348, R); alt -= 9 * hueco
hondo = 1 - ss(-1, 3.5, gaussian_filter(alt, 1.0)); rgb = hierro(n) * (1.35 - 0.95 * hondo[..., None]); rgb = rgb + polvo * 0.08 * (hondo * (0.6 + 0.3 * n)).clip(0, 1)[..., None]
rgb *= (1 - 0.8 * hueco)[..., None]
bor = ss(0.4, 0.352, R + 0.012 * ruido(C, C, 1.6, 3)) * (1 - ss(0.352, 0.348, R))              # mortero de recibido alrededor
rgb = np.where((R > 0.351)[..., None], np.array([0.05, 0.048, 0.046]), rgb); pon(0, 0, rgb, np.maximum(ss(0.355, 0.35, R), bor * 0.75), gaussian_filter(alt, 0.7), 0.62 + 0.25 * hondo, 0.8, 0.9)

# 1,0 arqueta cuadrada de telecomunicaciones / electricidad, 60 cm: marco y tapa con botones en cuadrícula
X, Y = malla(mw=0.7, mh=0.7); D = np.maximum(np.abs(X), np.abs(Y)); n = ruido(C, C, 1.2)
lad = ss(0.29, 0.287, D); mar = ss(0.335, 0.332, D) * ss(0.293, 0.296, D); g = 0.036
bot = ss(0.32, 0.24, np.hypot((X / g) % 1 - 0.5, (Y / g) % 1 - 0.5)) * (D < 0.27)
placa = (np.abs(X) < 0.11) & (np.abs(Y) < 0.04); bot = bot * ~placa; alt = lad * (4.5 * bot + 3 * ss(0.27, 0.273, D) + 2.5 * (placa & ((np.abs(X) > 0.1) | (np.abs(Y) > 0.032)))) + 5 * mar - 8 * (1 - lad) * (1 - mar) * (D < 0.33)
for sx in (-1, 1): alt -= 8 * ss(0.014, 0.01, np.hypot(X - sx * 0.23, Y - 0.23))
hondo = 1 - ss(-1, 3, gaussian_filter(alt, 0.9)); rgb = hierro(n) * 1.25; rgb = rgb * (1.1 - 0.75 * hondo[..., None]) + polvo * (0.1 * hondo * (0.7 + 0.3 * n).clip(0, 1))[..., None]
rgb *= (1 - 0.8 * ((1 - lad) * (1 - mar) * (D < 0.33)))[..., None]; pon(1, 0, rgb, ss(0.338, 0.334, D), gaussian_filter(alt, 0.7), 0.6 + 0.25 * hondo, 0.7, 0.9)

# 2,0 imbornal: rejilla de barras, 75 x 30 cm (la celda se estira)
X, Y = malla(mw=0.8, mh=0.35); n = ruido(C, C, 1.2); dx, dy = np.abs(X), np.abs(Y)
mar = (dx < 0.385) & (dy < 0.16) & ~((dx < 0.355) & (dy < 0.13)); den = (dx < 0.355) & (dy < 0.13)
bar = ss(0.30, 0.38, 0.5 - np.abs((X / 0.046) % 1 - 0.5)) + (dy < 0.011); bar = np.clip(bar, 0, 1) * den
rgb = hierro(n) * (1.15 + 0.35 * n[..., None] * 0.3) * np.where(mar | (bar > 0.5), 1.0, 0.09)[..., None]; rgb += (np.array([0.05, 0.043, 0.03]) * (den & (bar < 0.3) & (ruido(C, C, 1.3, 4) > 0.9))[..., None])
al = ((dx < 0.385) & (dy < 0.16)).astype(np.float32); alt = 8.0 * (mar | (bar > 0.5)); pon(2, 0, rgb, gaussian_filter(al, 0.6), gaussian_filter(alt, 1.0), 0.62, 0.8, 0.6)

# 3,0 tapa pequeña de agua, 20 cm
X, Y = malla(mw=0.26, mh=0.26); D = np.maximum(np.abs(X), np.abs(Y)); R = np.hypot(X, Y); n = ruido(C, C, 1.2)
alt = 3 * ((D < 0.108) & (D > 0.092)) + 2.5 * (R < 0.066) * (np.abs((X / 0.018) % 1 - 0.5) < 0.24) + 2.5 * ((R > 0.07) & (R < 0.078)) - 5 * ((D > 0.108) & (D < 0.112)) + 3 * ((D >= 0.112) & (D < 0.123))
hondo = 1 - ss(-1, 2, gaussian_filter(alt, 1.2)); rgb = hierro(n) * 1.4 * (1 - 0.68 * hondo[..., None]) + polvo * (0.08 * hondo)[..., None]; pon(3, 0, rgb, ss(0.125, 0.122, D), gaussian_filter(alt, 1.2), 0.62, 0.26, 0.35)

# 0,1 alcorque de tierra, 1,1 m: bordillo fino de hormigón, tierra escaneada, hojas y humedad junto al tronco
X, Y = malla(mw=1.2, mh=1.2); D = np.maximum(np.abs(X), np.abs(Y)); n = ruido(C, C, 1.3); R = np.hypot(X, Y)
ti = foto('dirt_floor', 'Diffuse', 1.2, 2.1) * np.array([0.42, 0.40, 0.38]); ho = foto('dry_decay_leaves', 'Diffuse', 0.8, 2.0) * 0.75
lum = ho @ np.array([0.2126, 0.7152, 0.0722]); mh = ss(0.75, 1.0, ruido(C, C, 1.0, 5) + 0.6 * ss(0.25, 0.5, D) + 1.2 * (lum - lum.mean()) / lum.std() * 0.35)
rgb = ti * (0.75 + 0.35 * ss(0.12, 0.45, R))[..., None] * (1 + 0.12 * n[..., None]); rgb = rgb * (1 - mh[..., None]) + ho * mh[..., None]
bo = ss(0.505, 0.51, D) * ss(0.585, 0.58, D); som = ss(0.505, 0.43, D); rgb *= (0.5 + 0.5 * som)[..., None]
hor = np.array([0.27, 0.255, 0.23]) * (1 + 0.1 * ruido(C, C, 0.9)[..., None]); rgb = rgb * (1 - bo[..., None]) + hor * bo[..., None]
alt = 26 * bo + (1 - bo) * (3 * gaussian_filter(ruido(C, C, 1.0, 6), 0.8) + 5 * gaussian_filter(mh * lum / lum.mean(), 0.7)); pon(0, 1, rgb, ss(0.59, 0.584, D), gaussian_filter(alt, 0.8), 0.93, 1.2, 0.8)

# 1,1 alcorque con rejilla de fundición (plazas), 1,2 m
X, Y = malla(mw=1.2, mh=1.2); D = np.maximum(np.abs(X), np.abs(Y)); R = np.hypot(X, Y); n = ruido(C, C, 1.2); T = np.arctan2(Y, X)
ran = (np.abs(((R - 0.22) / 0.09) % 1 - 0.5) < 0.2) & (R > 0.25) & (D < 0.53) & (np.abs((T / (np.pi / 12)) % 1 - 0.5) < 0.42)
hue = R < 0.21; rgb = hierro(n) * 1.15; ti = foto('dirt_floor', 'Diffuse', 1.2, 2.1) * 0.28
rgb = np.where(hue[..., None], ti, np.where(ran[..., None], 0.012, rgb)); lin = (np.minimum(np.abs(X), np.abs(Y)) < 0.004) & ~hue; rgb = np.where(lin[..., None], 0.02, rgb)
mar = (D > 0.555) & (D < 0.59); rgb = np.where(mar[..., None], hor, rgb); alt = np.where(ran | hue, -9.0, 0) - 5 * lin + 5 * (np.abs(R - 0.225) < 0.014); pon(1, 1, rgb, ss(0.594, 0.588, D), gaussian_filter(alt, 0.8), 0.66, 1.2, 0.6)

# 2,1 baldosa de botones, 2 x 2 piezas de 40 cm; 3,1 baldosa acanalada
for q, (i, j) in enumerate(((2, 1), (3, 1))):
    X, Y = malla(mw=0.8, mh=0.8); fx, fy = (X / 0.4) % 1, (Y / 0.4) % 1; e = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * 400
    jun = 1 - ss(1.5, 4.5, e); g = 0.05 if q == 0 else 0.05
    rel = ss(0.30, 0.2, np.hypot((X / g) % 1 - 0.5, (Y / g) % 1 - 0.5)) if q == 0 else ss(0.32, 0.22, np.abs((X / g) % 1 - 0.5)) * ss(6, 12, e)
    tono = rng.uniform(0.92, 1.08, (2, 2))[(Y > 0).astype(int), (X > 0).astype(int)]; n = ruido(C, C, 1.0); suc = ss(0.4, 1.8, ruido(C, C, 1.5, 2))
    rgb = np.array([0.305, 0.115, 0.075])[None, None] * (tono * (1 + 0.07 * n) * (0.82 + 0.22 * rel) * (1 - 0.25 * suc))[..., None]
    rgb = rgb * (1 - 0.65 * jun[..., None]) + 0.05 * jun[..., None]; pon(i, j, rgb, np.ones((C, C)), gaussian_filter(5 * rel - 4 * jun, 0.8), 0.85, 0.8, 0.8)

# 0,2 parche de asfalto con junta de betún; 1,2 grietas en piel de cocodrilo
X, Y = malla(mw=2, mh=2); D = np.maximum(np.abs(X) + 0.012 * ruido(C, C, 1.4, 3), np.abs(Y) + 0.012 * ruido(C, C, 1.4, 3)); n = ruido(C, C, 0.5)
den = ss(0.92, 0.9, D); jun = ss(0.86, 0.89, D) * ss(0.96, 0.93, D); rgb = np.full((C, C, 3), 0.03) * (1 + 0.35 * n[..., None]); rgb[...] *= np.array([1, 0.98, 0.95])
al = np.maximum(den * (0.5 + 0.06 * n + 0.08 * ruido(C, C, 1.5)), jun * (0.86 - 0.25 * ss(0.2, 1.2, ruido(C, C, 1.3, 3)))); pon(0, 2, np.where(jun[..., None] > 0.4, 0.016, rgb), al, gaussian_filter(2.5 * jun + 1.2 * den, 1.2), 0.8 - 0.2 * jun, 2.0, 0.8)
def grietas(h, w, celdas, seed):
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); p = r.random((celdas, 2)) * [w, h]; YY, XX = np.mgrid[0:h, 0:w].astype(np.float32); XX = XX + 4 * ruido(h, w, 1.5, 3); YY = YY + 4 * ruido(h, w, 1.5, 3)
    d = cKDTree(p).query(np.stack([XX, YY], -1).reshape(-1, 2), k=2)[0]; return (d[:, 1] - d[:, 0]).reshape(h, w)
e = grietas(C, C, 95, 3); X, Y = malla(); mas = ss(0.47, 0.16, np.hypot(X, Y) + 0.09 * ruido(C, C, 1.6, 2)); g = ss(2.6, 0.7, e) * mas
hal = ss(9, 1, e) * mas * 0.25; pon(1, 2, np.full((C, C, 3), 0.012), np.maximum(g * 0.85, hal), -4 * gaussian_filter(g, 0.8), 0.95, 2.0, 0.7)

# 2,2 manchas de aceite y goma; 3,2 hojas y pinocha sueltas
X, Y = malla(); R = np.hypot(X, Y); a = np.zeros((C, C), np.float32)
for _ in range(26):
    x, y = rng.normal(0, 0.13, 2); r = rng.uniform(0.008, 0.05); a = np.maximum(a, rng.uniform(0.35, 0.8) * ss(r * 1.5, r * 0.5, np.hypot(X - x, Y - y) + 0.006 * ruido(C, C, 1.5, 4)))
a = np.maximum(a, 0.45 * ss(0.4, 0.05, R + 0.07 * ruido(C, C, 1.7, 2))); pon(2, 2, np.full((C, C, 3), 0.014), a * ss(0.5, 0.4, R), np.zeros((C, C)), 0.45, 1.2)
h2 = foto('dry_decay_leaves', 'Diffuse', 1.2, 2.0); al = np.zeros((C, C), np.float32); rgb = np.zeros((C, C, 3), np.float32); alt = np.zeros((C, C), np.float32)
for _ in range(150):                   # cada hoja: una elipse apuntada con el color de un punto del escaneo
    x, y = rng.normal(0, 0.19, 2); t = rng.uniform(0, 6.28); L = rng.uniform(0.018, 0.036); c, s = np.cos(t), np.sin(t); U = (X - x) * c + (Y - y) * s; V = -(X - x) * s + (Y - y) * c
    m = ss(1.0, 0.8, np.abs(V) / np.maximum(0.38 * L * (1 - (U / L) ** 2), 1e-5)) * (np.abs(U) < L); cc = h2[rng.integers(C), rng.integers(C)] * np.array([1.5, 1.45, 1.1]) + np.array([0.02, 0.03, 0.0]) * rng.random()
    f = (0.85 + 0.3 * ss(0, 0.3 * L, np.abs(V)))[..., None]; rgb = np.where(m[..., None] > 0.2, cc * f, rgb); al = np.maximum(al, m); alt = np.where(m > 0.2, 3 + 2 * V / L, alt)
al *= ss(0.5, 0.46, np.maximum(np.abs(X), np.abs(Y))); ind = distance_transform_edt(al < 0.2, return_distances=False, return_indices=True); pon(3, 2, rgb[tuple(ind)], al, gaussian_filter(alt, 0.8), 0.85, 1.6, 0.5)

# 0-1,3 (512 x 128) grieta larga sellada con betún; debajo, zanja de servicios reasfaltada; 2,3 mala hierba en la junta; 3,3 arena y polvo junto al bordillo
W, H = 512, 128
x = np.arange(W); c = H / 2 + 14 * gaussian_filter(np.cumsum(rng.normal(0, 1, W)) - np.linspace(0, 1, W) * 0, 6, mode='nearest'); c = c - np.linspace(c[0], c[-1], W) + H / 2; c = H / 2 + (c - H / 2) / max(1, np.abs(c - H / 2).max() / 34)
yy = np.arange(H)[:, None]; d = np.abs(yy - c[None]); an = 3.4 + 1.6 * ruido(H, W, 1.5, 2); al = ss(1.2, 0, d - an) * (0.85 - 0.45 * (ruido(H, W, 1.2, 4) > 1.1)); pon(0, 3, np.full((H, W, 3), 0.013), al, gaussian_filter(2 * al, 1.2), 0.5, 5.0, 1.0)
col[3 * C + H:4 * C, :W] = 0; b = np.abs(yy - H / 2) + 2.2 * ruido(H, W, 1.5, 3); den = ss(47, 45, b); jun = ss(41, 44, b) * ss(50, 47, b); al = np.maximum(den * (0.42 + 0.05 * ruido(H, W, 0.5)), jun * 0.8 * (0.75 + 0.25 * np.sign(ruido(H, W, 1.2, 3))))
col[3 * C + H:4 * C, :W, :3] = np.where(jun[..., None] > 0.4, 0.13, 0.2); col[3 * C + H:4 * C, :W, 3] = np.clip(al, 0, 1); nor[3 * C + H:4 * C, :W, 2] = 0.85
X, Y = malla(); al = np.zeros((C, C), np.float32); rgb = np.zeros((C, C, 3), np.float32)
for _ in range(340):                   # matas: briznas que salen de cinco o seis puntos de la junta (el centro de la celda)
    k = rng.integers(7); x0 = -0.42 + 0.14 * k + rng.normal(0, 0.012); t = rng.uniform(0, 6.28); L = rng.uniform(0.03, 0.12) * (0.5 + (k * 37 % 5) / 5); U = (X - x0) * np.cos(t) + Y * np.sin(t); V = -(X - x0) * np.sin(t) + Y * np.cos(t)
    m = ss(1.0, 0.6, np.abs(V + 0.6 * U * U) / np.maximum(0.0055 * (1 - U / L), 1e-5)) * (U > 0) * (U < L); g = rng.random(); cc = np.array([0.075, 0.115, 0.03]) * (1 - g) + np.array([0.24, 0.2, 0.09]) * g; rgb = np.where(m[..., None] > 0.2, cc * rng.uniform(0.6, 1.2), rgb); al = np.maximum(al, m)
ind = distance_transform_edt(al < 0.2, return_distances=False, return_indices=True); pon(2, 3, rgb[tuple(ind)], al, 3 * gaussian_filter(al, 0.8), 0.9, 1.0, 0.5)
X, Y = malla(); n = ruido(C, C, 1.4, 2); al = ss(0.5, -0.35, Y + 0.1 * n) * (0.55 + 0.25 * ruido(C, C, 0.6)); pon(3, 3, np.array([0.23, 0.185, 0.13]) * (1 + 0.15 * ruido(C, C, 0.4)[..., None]), al * 0.75, np.zeros((C, C)), 0.95, 1.0)

# el color sigue por fuera del borde: así los niveles pequeños no sacan un filo negro
for j in range(4):
    for i in range(4):
        s = np.s_[j * C:(j + 1) * C, i * C:(i + 1) * C]; a = col[s][..., 3]
        if a.min() < 0.02 < a.max(): ind = distance_transform_edt(a < 0.05, return_distances=False, return_indices=True); col[s][..., :3] = col[s][..., :3][tuple(ind)]
Image.fromarray((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'calle.webp'), quality=86, method=6, exact=True)
Image.fromarray((np.clip(nor, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'calle_n.jpg'), quality=90, subsampling=0)
print([(f, os.path.getsize(os.path.join(OUT, f)) // 1024) for f in ('calle.webp', 'calle_n.jpg')])
