#!/usr/bin/env python3
"""
Lee los edificios del Catastro (INSPIRE Buildings, ficheros *.buildingpart.gml y *.building.gml)
y devuelve partes de edificio con su número real de plantas, uso y año, en coordenadas del juego.

Fuente: © Dirección General del Catastro (INSPIRE Buildings, servicio ATOM), con reconocimiento de la fuente.
"""
import glob, os
from lxml import etree
from pyproj import Transformer

NS = {
    'gml': 'http://www.opengis.net/gml/3.2',
    'bu-ext2d': 'http://inspire.jrc.ec.europa.eu/schemas/bu-ext2d/2.0',
    'bu-core2d': 'http://inspire.jrc.ec.europa.eu/schemas/bu-core2d/2.0',
    'base': 'urn:x-inspire:specification:gmlas:BaseTypes:3.2',
}
G = '{%s}' % NS['gml']; EXT = '{%s}' % NS['bu-ext2d']; CORE = '{%s}' % NS['bu-core2d']


def _rings(el):
    out = []
    for pp in el.iter(G + 'PolygonPatch'):
        ext = pp.find(f'{G}exterior/{G}LinearRing/{G}posList')
        if ext is None: continue
        holes = [h.text for h in pp.iterfind(f'{G}interior/{G}LinearRing/{G}posList') if h.text]
        out.append((ext.text, holes))
    return out


def _pairs(txt):
    v = [float(x) for x in txt.split()]
    return list(zip(v[0::2], v[1::2]))


def load(folder, proj):
    """proj: función (lat, lon) -> (x, z) del juego."""
    t = Transformer.from_crs(25830, 4326, always_xy=True)
    def conv(pairs):
        out = []
        for e, n in pairs:
            lon, lat = t.transform(e, n)
            out.append(proj(lat, lon))
        return out

    uses, years = {}, {}
    for f in glob.glob(os.path.join(folder, '**', '*.building.gml'), recursive=True):
        for _, el in etree.iterparse(f, tag=EXT + 'Building', huge_tree=True):
            ref = el.findtext(f'.//{CORE}reference') or ''
            u = el.findtext(f'{EXT}currentUse') or ''
            uses[ref] = u.split('_')[-1] if u else ''
            y = el.findtext(f'.//{CORE}end') or el.findtext(f'.//{CORE}beginning') or ''
            years[ref] = int(y[:4]) if y[:4].isdigit() else 0
            el.clear()
            while el.getprevious() is not None: del el.getparent()[0]
    parts = []
    for f in glob.glob(os.path.join(folder, '**', '*.buildingpart.gml'), recursive=True):
        for _, el in etree.iterparse(f, tag=EXT + 'BuildingPart', huge_tree=True):
            lid = el.findtext(f'.//{{{NS["base"]}}}localId') or ''
            ref = lid.split('_part')[0]
            fl = el.findtext(f'{EXT}numberOfFloorsAboveGround')
            floors = int(fl) if fl and fl.strip().isdigit() else 0
            for ext, holes in _rings(el):
                parts.append(dict(ref=ref, floors=floors, use=uses.get(ref, ''), year=years.get(ref, 0),
                                  pts=conv(_pairs(ext)), holes=[conv(_pairs(h)) for h in holes]))
            el.clear()
            while el.getprevious() is not None: del el.getparent()[0]
    # partes descargadas del servicio WFS (tools/fetch-catastro-wfs.html): [localId, plantas, anillo, huecos]
    # en decímetros EPSG:25830; sirve para los municipios que no están en el servicio ATOM (Cartagena, La Unión)
    import json
    seen = set()
    for f in glob.glob(os.path.join(folder, '**', '*.parts.json'), recursive=True):
        for lid, floors, ext, holes in json.load(open(f)):
            if lid in seen: continue
            seen.add(lid)
            ref = lid.split('_part')[0]
            dm = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
            parts.append(dict(ref=ref, floors=int(floors), use='', year=0, pts=conv(dm(ext)), holes=[conv(dm(h)) for h in holes]))
    return parts
