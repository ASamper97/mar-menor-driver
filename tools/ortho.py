#!/usr/bin/env python3
"""
Ortofoto PNOA del IGN (teselas WMTS GoogleMapsCompatible, nivel 16, ~1,9 m/píxel en la zona):
- atlas JPEG por bloques de 8 × 8 trozos del juego (4 km), reproyectados a las coordenadas del juego;
- color medio del tejado de cada edificio.

Fuente: PNOA cedido por © Instituto Geográfico Nacional de España (CC BY 4.0).
"""
import os, math
import numpy as np
from PIL import Image
from scipy import ndimage

Z = 16
N = 2 ** Z


def merc_px(lat, lon):
    x = (lon + 180) / 360 * N * 256
    r = np.radians(lat)
    y = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * N * 256
    return x, y


class Ortho:
    def __init__(self, folder, unproj):
        """unproj: (x, z) del juego -> (lat, lon)"""
        self.folder = folder; self.unproj = unproj; self.cache = {}
        self.have = set()
        base = os.path.join(folder, str(Z))
        for xs in os.listdir(base):
            for f in os.listdir(os.path.join(base, xs)):
                self.have.add((int(xs), int(f.split('.')[0])))

    def tile(self, tx, ty):
        k = (tx, ty)
        if k not in self.cache:
            if k in self.have:
                self.cache[k] = np.asarray(Image.open(os.path.join(self.folder, str(Z), str(tx), f'{ty}.jpg')).convert('RGB'))
            else:
                self.cache[k] = None
        return self.cache[k]

    def mosaic(self, px0, py0, px1, py1):
        """Mosaico de píxeles globales [px0, px1) × [py0, py1). Devuelve (imagen, máscara de validez)."""
        tx0, ty0, tx1, ty1 = int(px0 // 256), int(py0 // 256), int(px1 // 256), int(py1 // 256)
        W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
        img = np.zeros((H, W, 3), np.uint8); ok = np.zeros((H, W), bool)
        for ty in range(ty0, ty1 + 1):
            for tx in range(tx0, tx1 + 1):
                t = self.tile(tx, ty)
                if t is None: continue
                img[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = t
                ok[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = True
        return img, ok, tx0 * 256, ty0 * 256

    def render(self, x0, z0, size, res):
        """Imagen res × res del cuadrado del juego [x0, x0+size] × [z0, z0+size]. None si no hay ortofoto."""
        g = (np.arange(res) + 0.5) * size / res
        GX, GZ = np.meshgrid(x0 + g, z0 + g)
        lat, lon = self.unproj(GX, GZ)
        px, py = merc_px(lat, lon)
        img, ok, ox, oy = self.mosaic(px.min() - 2, py.min() - 2, px.max() + 2, py.max() + 2)
        if not ok.any(): return None, 0
        cy, cx = py - oy - 0.5, px - ox - 0.5
        out = np.stack([ndimage.map_coordinates(img[..., c], [cy, cx], order=1, mode='nearest') for c in range(3)], -1)
        cov = ndimage.map_coordinates(ok.astype(np.uint8), [cy, cx], order=0, mode='nearest')
        return out.astype(np.uint8), float(cov.mean())

    def roof_color(self, poly):
        """Color medio de la cubierta (muestreo dentro de la huella encogida 0,8 m). None si no hay datos."""
        inner = poly.buffer(-0.8)
        if inner.is_empty: inner = poly.representative_point().buffer(0.5)
        minx, minz, maxx, maxz = inner.bounds
        n = 5 if inner.area < 400 else 8
        xs, zs = np.meshgrid(np.linspace(minx, maxx, n), np.linspace(minz, maxz, n))
        from shapely import prepared
        from shapely.geometry import Point
        pp = prepared.prep(inner)
        pts = [(x, z) for x, z in zip(xs.ravel(), zs.ravel()) if pp.contains(Point(x, z))]
        if not pts:
            c = inner.representative_point(); pts = [(c.x, c.y)]
        cols = []
        for x, z in pts:
            lat, lon = self.unproj(np.array(x), np.array(z))
            px, py = merc_px(lat, lon)
            t = self.tile(int(px // 256), int(py // 256))
            if t is None: continue
            cols.append(t[int(py % 256), int(px % 256)])
        if not cols: return None
        return np.median(np.array(cols, np.float32), axis=0)
