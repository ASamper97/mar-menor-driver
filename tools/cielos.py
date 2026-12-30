"""Cielos fotográficos (Poly Haven, CC0) -> assets/sky/*.jpg + assets/sky/cielos.json

python3 tools/cielos.py <carpeta con los .hdr 4k>     (pip install opencv-python-headless numpy)
Cada imagen guarda solo el hemisferio superior, girado para que el sol quede en el centro (u = 0,5), dividido por su
luminancia mediana y codificado como sqrt(x / 8). El juego lo gira y lo estira en altura para seguir a su propio sol.
"""
import cv2, json, os, sys, numpy as np
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sky')
# nombre: (archivo, altura del sol en el juego en grados, luminancia mediana deseada, saturación, balance RGB)
C = {'alto': ('kloofendal_48d_partly_cloudy_puresky', 52, 0.25, 0.9, (0.93, 1.03, 0.98)), 'medio': ('kloofendal_38d_partly_cloudy_puresky', 30, 0.23, 1.1, (1, 1, 1)),
     'bajo': ('kloppenheim_06_puresky', 9, 0.17, 1.0, (1, 1, 1)), 'ocaso': ('qwantani_sunrise_puresky', 1.5, 0.10, 1.1, (1, 1, 1)),
     'crepusculo': ('qwantani_dusk_2_puresky', -4, 0.035, 1.0, (0.92, 1, 1.05)), 'nublado': ('kloofendal_overcast_puresky', None, 0.36, 1.0, (1, 1, 1)),
     'lluvia': ('overcast_soil_puresky', None, 0.22, 0.6, (0.97, 1, 1.05))}
K = np.array([.2126, .7152, .0722], np.float32); os.makedirs(OUT, exist_ok=True); info = {}
for n, (f, el, med, sat, wb) in C.items():
    a = cv2.imread(os.path.join(sys.argv[1], f + '.hdr'), cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32); h, w = a.shape[:2]
    b = cv2.GaussianBlur((a @ K)[:h // 2], (0, 0), 8); y, x = np.unravel_index(b.argmax(), b.shape); si = 90 - 180 * (y + .5) / h
    a = np.roll(a, w // 2 - x, 1)[:h // 2] * np.float32(wb); l = (a @ K)[..., None]; a = np.maximum(l + (a - l) * sat, 0); a /= np.median(l)
    a = np.minimum(a, 8)
    hz = a[int(h * .455):int(h * .49)]; ce = a[:h // 6]; pes = np.sin(np.pi * (np.arange(h // 2) + .5) / h)[:, None, None]
    info[n] = dict(sol=el, solFoto=round(float(si), 2), luz=med, horizonte=np.median(hz, (0, 1)).round(3).tolist(), cenit=np.median(ce, (0, 1)).round(3).tolist(), media=((a * pes).mean((0, 1)) / pes.mean()).round(3).tolist())
    o = np.sqrt(a / 8) * 255 + np.random.default_rng(1).uniform(-.5, .5, a.shape).astype(np.float32)
    cv2.imwrite(os.path.join(OUT, n + '.jpg'), np.clip(o + .5, 0, 255).astype(np.uint8)[..., ::-1], [cv2.IMWRITE_JPEG_QUALITY, 90]); print(n, info[n])
json.dump(info, open(os.path.join(OUT, 'cielos.json'), 'w'), indent=1)
