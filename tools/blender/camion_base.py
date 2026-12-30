"""Piezas y materiales propios del camión y los contenedores (sobre taller.py).

Todo se escribe en coordenadas del juego (x izquierda del camión, y arriba, z adelante) y se guarda en Blender como
(x, -z, y). Un Lote junta las piezas por grupos, las despliega en un solo atlas, las hornea y las exporta separadas.
"""
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np
from mathutils import Vector
from PIL import Image, ImageFilter
import taller
from taller import nueva, exportar
PI = math.pi
PH = os.environ.get('PH', 'ph')            # carpeta con las texturas *_Diffuse_1k.jpg de Poly Haven
TMP = os.environ.get('TMPCAM', '/tmp'); os.makedirs(TMP, exist_ok=True)
B = lambda p: Vector((p[0], -p[2], p[1]))

# ---------------------------------------------------------------- expresiones de nodos
class E:
    """Salida de un nodo con operadores: e*2+1, e.pot(.5), e.rampa(a, b)…"""
    t = None
    def __init__(s, k): s.k = k
    def op(s, o, a=None, b=None, clamp=False):
        n = E.t.nodes.new('ShaderNodeMath'); n.operation = o; n.use_clamp = clamp
        for i, v in zip(n.inputs, (s, a, b)):
            if isinstance(v, E): E.t.links.new(v.k, i)
            elif v is not None: i.default_value = v
        return E(n.outputs[0])
    def __add__(s, o): return s.op('ADD', o)
    __radd__ = __add__
    def __sub__(s, o): return s.op('SUBTRACT', o)
    def __rsub__(s, o): return (s * -1) + o
    def __mul__(s, o): return s.op('MULTIPLY', o)
    __rmul__ = __mul__
    def __truediv__(s, o): return s.op('DIVIDE', o)
    def pot(s, e): return s.op('POWER', e)
    def sat(s): return s.op('ADD', 0.0, clamp=True)
    def rampa(s, a, b): return ((s - a) * (1 / (b - a))).sat()     # 0 en a, 1 en b
def une(f, a, b):
    n = E.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'
    for i, v in ((n.inputs[0], f), (n.inputs[6], a), (n.inputs[7], b)):
        if isinstance(v, E): E.t.links.new(v.k, i)
        else: i.default_value = v if not isinstance(v, tuple) else (*v, 1)[:4]
    return E(n.outputs[2])
def por(c, f):   # color × escalar
    n = E.t.nodes.new('ShaderNodeVectorMath'); n.operation = 'SCALE'
    if isinstance(c, E): E.t.links.new(c.k, n.inputs[0])
    else: n.inputs[0].default_value = c[:3]
    E.t.links.new(f.k, n.inputs[3]) if isinstance(f, E) else setattr(n.inputs[3], 'default_value', f); return E(n.outputs[0])
def nodo(k, **p):
    n = E.t.nodes.new(k)
    for a, v in p.items(): setattr(n, a, v)
    return n

# máscaras: la luminosidad de una foto, ecualizada, para que un umbral equivalga a un porcentaje de superficie
def mascara(ident, vert=0, borra=0):
    f = os.path.join(TMP, f'm_{ident}_{vert}_{borra}.png')
    if not os.path.exists(f):
        a = np.asarray(Image.open(os.path.join(PH, ident + '_Diffuse_1k.jpg')).convert('L'), np.float32)
        if borra: b = np.asarray(Image.fromarray(np.tile(a, (3, 3)).astype(np.uint8)).filter(ImageFilter.GaussianBlur(borra)), np.float32)[1024:2048, 1024:2048]; a = a - b
        if vert:   # arrastra en vertical: churretes
            k = np.fft.rfft(np.exp(-np.arange(1024) / vert)); a = np.fft.irfft(np.fft.rfft(a, axis=0) * k[:, None], 1024, axis=0)
        r = np.empty(a.size); r[np.argsort(a, axis=None, kind='stable')] = np.linspace(0, 255, a.size); Image.fromarray(r.reshape(a.shape).astype(np.uint8)).save(f)
    return f
def foto(f, tam, gris=True):
    n = nodo('ShaderNodeTexImage', projection='BOX', projection_blend=0.2, image=bpy.data.images.load(f, check_existing=True))
    if gris: n.image.colorspace_settings.name = 'Non-Color'
    e = nodo('ShaderNodeVectorMath', operation='SCALE'); e.inputs[3].default_value = 1 / tam
    E.t.links.new(nodo('ShaderNodeNewGeometry').outputs['Position'], e.inputs[0]); E.t.links.new(e.outputs[0], n.inputs[0]); return E(n.outputs[0])
ph = lambda i: os.path.join(PH, i + '_Diffuse_1k.jpg')

def chapa(nombre, color=(0.8, 0.8, 0.8), rug=0.35, metal=0.0, desc=0.3, churre=0.4, barro=0.6, alto=1.1, mugre=0.6, polvo=0.25, oxido=0.7, base=(0.42, 0.4, 0.37),
          radio=0.006, abolla=0.0, piel=0.25, relieve=None, img=None, tinte=False):
    """Superficie pintada, plástica o metálica. desc: desconchones; churre: chorreones; barro hasta `alto` metros (None: por igual);
    relieve(x, y, z) -> (altura, factor de color) añade dibujo; img: librea proyectada de lado; tinte: guarda en el canal metal dónde va el color."""
    m = bpy.data.materials.new(nombre); m.use_nodes = True; t = E.t = m.node_tree; b = t.nodes.get('Principled BSDF'); L = t.links
    g = nodo('ShaderNodeNewGeometry'); sp = nodo('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'], sp.inputs[0]); X, Zn, Y = [E(o) for o in sp.outputs]; Z = Zn * -1
    sn = nodo('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], sn.inputs[0]); NY = E(sn.outputs[2])
    if img:
        n = nodo('ShaderNodeTexImage', image=bpy.data.images.load(img, check_existing=True), extension='EXTEND'); c = nodo('ShaderNodeCombineXYZ')
        L.new(((Z + 4.5) / 9.0).k, c.inputs[0]); L.new((Y / 3.6).k, c.inputs[1]); L.new(c.outputs[0], n.inputs[0]); col = E(n.outputs[0])
    else: col = nodo('ShaderNodeRGB'); col.outputs[0].default_value = (*color, 1); col = E(col.outputs[0])
    mancha, gris, chorro, oxi = foto(mascara('rusty_metal_02', borra=60), 2.3), foto(mascara('green_metal_rust'), 1.7), foto(mascara('weathered_pvc_tank', vert=160, borra=40), 1.9), foto(mascara('rusty_metal_04', borra=90), 1.1)
    col = por(col, 0.88 + gris * 0.16)
    alt = 0
    if relieve: alt, k = relieve(X, Y, Z); col = por(col, k)
    # aristas: diferencia entre la normal redondeada y la real
    bv = nodo('ShaderNodeBevel', samples=6); bv.inputs[0].default_value = 0.014; d = nodo('ShaderNodeVectorMath', operation='DOT_PRODUCT'); L.new(bv.outputs[0], d.inputs[0]); L.new(g.outputs['Normal'], d.inputs[1])
    arista = ((1 - E(d.outputs['Value'])) * 5).sat()
    ao = nodo('ShaderNodeAmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = 0.16; rinc = (1 - E(ao.outputs['AO'])).sat()
    zona = foto(mascara('rusty_metal_02', borra=60), 5.1)
    salta = (oxi - (1 - ((arista * 0.5 + 0.012) * desc * (zona * 1.6)))).rampa(0, 0.03) if desc else E(nodo('ShaderNodeValue').outputs[0]) * 0
    fondo = une((oxi * oxido + mancha * 0.3).rampa(0.35, 0.8), base, por(foto(ph('rusty_metal_04'), 0.5, False), 0.8))
    col = une(salta * 0.95, col, fondo)
    # suciedad: rincones, chorreones, barro y polvo
    s1 = (rinc.pot(0.8) * 1.15 * (0.45 + mancha * 0.7) * mugre).sat(); s2 = (chorro.rampa(0.5, 1.0).pot(1.8) * (0.12 + zona.rampa(0.4, 0.9)) * churre * (1 - NY.op('ABSOLUTE'))).sat()
    bajo = (1 - Y / alto).sat() if alto else None
    # polvo pegado que se aclara hacia arriba y, encima, salpicaduras
    fino = foto(mascara('rusty_metal_04', borra=25), 0.55); s3 = ((bajo * 1.0).pot(1.6) * (0.4 + mancha * 0.6) * 0.75 + (fino - (1 - bajo.pot(1.4) * 0.5)).rampa(0, 0.22) * 0.55 if alto else (0.2 + mancha * 0.45 + rinc * 0.5)); s3 = (s3 * barro * (1.0 if alto else 0.8)).sat() * 0.9; s4 = (NY.rampa(0.4, 0.95) * (0.35 + mancha * 0.8) * polvo).sat()
    col = une(s1, col, (0.035, 0.03, 0.024)); col = une(s2 * 0.75, col, (0.06, 0.05, 0.036)); lodo = une(0.5, por(foto(ph('brown_mud_dry'), 1.3, False), 1.3), (0.23, 0.2, 0.155)); col = une(s3, col, lodo); col = une(s4, col, (0.2, 0.175, 0.135))
    s = s1.op('MAXIMUM', s2 * 0.6).op('MAXIMUM', s3).op('MAXIMUM', s4)
    L.new(col.k, b.inputs['Base Color'])
    r = rug + (gris - 0.5) * 0.12 + salta * (0.75 - rug); L.new((r + s * (0.93 - rug)).op('MINIMUM', 0.98).op('MAXIMUM', 0.05).k, b.inputs['Roughness'])
    me = (1 - salta * 0.85) * (1 - s.rampa(0.55, 0.95)) if tinte else (metal + salta * 0.25) * (1 - s)
    L.new(me.k, b.inputs['Metallic'])
    # relieve: canto redondeado, piel de la pintura, abolladuras y borde del desconchón
    bw = nodo('ShaderNodeBevel', samples=6); bw.inputs[0].default_value = radio; N = bw.outputs[0]
    h = alt * 1.0 - (oxi - (1 - 0.02 * desc)).rampa(0, 0.03) * 0.0012 + s3 * 0.0012 * mancha
    if piel: h = h + foto(mascara('rusty_metal_02'), 0.33) * 0.0009 * piel
    if abolla:
        q = nodo('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = 2.6; q.inputs['Detail'].default_value = 1.5; L.new(g.outputs['Position'], q.inputs['Vector']); h = h + E(q.outputs[0]) * 0.02 * abolla
    bp = nodo('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = 1.0; L.new(h.k, bp.inputs['Height']); L.new(N, bp.inputs['Normal']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m

# ---------------------------------------------------------------- geometría 2D
def redondea(P, r, seg=4):
    """Redondea las esquinas de un polígono; r: radio común o lista."""
    out, n = [], len(P)
    for i, p in enumerate(P):
        ri = r[i] if isinstance(r, (list, tuple)) else r; p = np.array(p, float)
        if not ri: out.append(tuple(p)); continue
        a, b = np.array(P[i - 1]) - p, np.array(P[(i + 1) % n]) - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); a /= la; b /= lb
        an = math.acos(np.clip(a @ b, -1, 1)); d = min(ri / math.tan(an / 2), la * 0.49, lb * 0.49); rr = d * math.tan(an / 2); c = p + (a + b) / np.linalg.norm(a + b) * rr / math.sin(an / 2)
        u, v = p + a * d - c, p + b * d - c; w = math.acos(np.clip(u @ v / (rr * rr), -1, 1))
        for k in range(seg + 1): q = k / seg; out.append(tuple(c + (u * math.sin((1 - q) * w) + v * math.sin(q * w)) / math.sin(w)))
    return out
rect = lambda x0, y0, x1, y1, r=0, seg=4: redondea([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], r, seg) if r else [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
arco = lambda cx, cy, r, a0, a1, n: [(cx + math.cos(a0 + (a1 - a0) * i / n) * r, cy + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)]
def crece(P, d):   # desplaza un contorno convexo hacia fuera
    P = np.array(P, float); n = len(P); ar = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); s = 1 if ar > 0 else -1; out = []
    for i in range(n):
        a, b = P[i] - P[i - 1], P[(i + 1) % n] - P[i]; na, nb = np.array([a[1], -a[0]]) / np.linalg.norm(a) * s, np.array([b[1], -b[0]]) / np.linalg.norm(b) * s; m = na + nb; out.append(tuple(P[i] + m * d / max(0.3, 1 + na @ nb)))
    return out

# ---------------------------------------------------------------- lote de piezas
class Lote:
    def __init__(s): s.g = {}; s.g0 = 'cuerpo'; s.mats = {}; s.peso = 1.0; s.mit = 0; s.loc = {}
    def grupo(s, n, loc=(0, 0, 0)): s.g0 = n; s.loc.setdefault(n, loc); s.g.setdefault(n, []); s.mit = 0; s.peso = 1.0; return s
    def mete(s, bm, mat, liso=40, peso=None, mapa=None, uv=None):
        """Guarda un bmesh (ya en coordenadas del juego, o pasadas por `mapa`)."""
        bm.normal_update(); lim = math.radians(liso); agudo = {tuple(sorted((e.verts[0].index, e.verts[1].index))) for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > lim} if bm.verts.index_update() is None else 0
        V = [tuple(v.co) for v in bm.verts]; F = [[v.index for v in f.verts] for f in bm.faces]
        if mapa:
            p = np.mean(V, 0); e = 1e-4; J = np.array([(np.array(mapa(*(p + np.eye(3)[i] * e))) - np.array(mapa(*p))) / e for i in range(3)]); V = [tuple(mapa(*v)) for v in V]
            if np.linalg.det(J) < 0: F = [f[::-1] for f in F]
        s.g.setdefault(s.g0, []).append(dict(V=V, F=F, S=agudo, mat=mat, peso=s.peso if peso is None else peso, mit=s.mit, uv=uv)); bm.free()
    def malla(s, V, F, mat, bisel=0, seg=1, cierra=True, **k):
        bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]
        for f in F: bm.faces.new([vs[i] for i in f])
        bm.normal_update()
        if cierra: bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bisel: s._bisel(bm, bisel, seg)
        s.mete(bm, mat, **k)
    @staticmethod
    def _bisel(bm, w, seg, ang=35):
        es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(ang)]
        bmesh.ops.bevel(bm, geom=es, offset=w, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True, material=-1); bm.normal_update()
    def caja(s, tam, pos, mat, bisel=0.008, seg=1, giro=None, mapa=None, sin='', **k):
        """Caja biselada; giro=(rx, ry, rz) alrededor de su centro; sin: caras que se quitan, p. ej. '-y+x'."""
        w, h, d = [t / 2 for t in tam]; seg = seg if min(tam) > .12 else 1; V = [(x, y, z) for x in (-w, w) for y in (-h, h) for z in (-d, d)]; bm = bmesh.new(); vs = [bm.verts.new(v) for v in V]
        for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bisel: s._bisel(bm, min(bisel, min(w, h, d) * 0.9), seg)
        if sin:
            eje = {'x': 0, 'y': 1, 'z': 2}; q = [(eje[sin[i + 1]], 1 if sin[i] == '+' else -1) for i in range(0, len(sin), 2)]; bm.normal_update()
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if any(f.normal[a] * g > 0.9 for a, g in q)], context='FACES')
        R = np.eye(3)
        if giro:
            a, b, c = giro; ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
            R = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]]) @ np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])
        for v in bm.verts:
            p = R @ np.array(v.co) + np.array(pos); v.co = mapa(*p) if mapa else p
        s.mete(bm, mat, **k)
    def loft(s, anillos, mat, cierra=True, tapas=(True, True), bisel=0, seg=1, orienta=True, **k):
        n = len(anillos[0]); V = [p for a in anillos for p in a]; F = []; m = n if cierra else n - 1
        for i in range(len(anillos) - 1):
            for j in range(m): a, b = i * n + j, i * n + (j + 1) % n; F.append((a, b, b + n, a + n))
        if cierra and tapas[0]: F.append(tuple(range(n - 1, -1, -1)))
        if cierra and tapas[1]: F.append(tuple(range(len(V) - n, len(V))))
        s.malla(V, F, mat, bisel, seg, cierra=orienta, **k)
    def tubo(s, P, r, mat, lados=8, tapas=True, liso=60, **k):
        """Tubo por una línea quebrada; r: radio común o lista."""
        P = [np.array(p, float) for p in P]; A = []; T = [P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)] for i in range(len(P))]; u = None
        for i, (p, t) in enumerate(zip(P, T)):
            t = t / np.linalg.norm(t)
            if u is None: q = np.array([0, 1, 0]) if abs(t[1]) < 0.9 else np.array([0, 0, 1]); u = np.cross(t, q)
            u = u - t * (u @ t); u /= np.linalg.norm(u); v = np.cross(t, u); ri = r[i] if isinstance(r, (list, tuple)) else r
            A.append([tuple(p + (u * math.cos(a) + v * math.sin(a)) * ri) for a in [2 * PI * j / lados for j in range(lados)]])
        s.loft(A, mat, tapas=(tapas, tapas), liso=liso, **k)
    def torno(s, perfil, mat, lados=24, eje='x', pos=(0, 0, 0), liso=32, giro=0, cerrado=False, **k):
        """Superficie de revolución: perfil [(a lo largo del eje, radio)]."""
        A = []
        for h, r in perfil:
            r = max(r, 1e-4); c = [(h, math.cos(a) * r, math.sin(a) * r) for a in [2 * PI * j / lados + giro for j in range(lados)]]
            A.append([tuple(np.array(pos) + (q if eje == 'x' else (q[1], q[0], q[2]) if eje == 'y' else (q[1], q[2], q[0]))) for q in c])
        bm = bmesh.new(); vs = [[bm.verts.new(p) for p in a] for a in A]
        for i in range(len(A) - 1):
            for j in range(lados):
                bm.faces.new((vs[i][j], vs[i][(j + 1) % lados], vs[i + 1][(j + 1) % lados], vs[i + 1][j]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4); bm.normal_update()
        # orientación: hacia fuera del eje en el tramo de mayor radio
        i = max(range(len(perfil)), key=lambda i: perfil[i][1]); f = max(bm.faces, key=lambda f: np.linalg.norm(np.array(f.calc_center_median()) - np.array(pos)))
        if f.normal.dot(f.calc_center_median() - Vector(pos)) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        s.mete(bm, mat, liso=liso, **k)
    def disco(s, r, h, pos, eje, mat, lados=12, bisel=0.0, r2=None, **k):
        r2 = r if r2 is None else r2; p = [(-h / 2, 0), (-h / 2, r - bisel), (-h / 2 + bisel, r), (h / 2 - bisel, r2), (h / 2, r2 - bisel), (h / 2, 0)] if bisel else [(-h / 2, 0), (-h / 2, r), (h / 2, r2), (h / 2, 0)]
        s.torno(p, mat, lados, eje, pos, **k)
    def panel(s, cont, mapa, mat, huecos=(), esp=0.03, bisel=0.005, seg=1, cu=(), cv=(), dorso=False, uvr=None, **k):
        """Chapa recortada: contorno y huecos en (u, v), grosor hacia −c; mapa(u, v, c) la coloca. cu, cv: cortes para curvarla."""
        bm = bmesh.new(); ed = []
        for P in (cont, *huecos): vs = [bm.verts.new((*p, 0)) for p in P]; ed += [bm.edges.new((vs[i - 1], vs[i])) for i in range(len(vs))]
        bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=ed, normal=(0, 0, 1)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if sum(f.normal.z * f.calc_area() for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        if esp:
            frente = list(bm.faces); r = bmesh.ops.extrude_face_region(bm, geom=frente); nv = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
            for v in nv: v.co.z = 0
            for v in bm.verts:
                if v not in set(nv): v.co.z = -esp
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
            if bisel:
                es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6 and all(v.co.z > -1e-5 for v in e.verts)]
                bmesh.ops.bevel(bm, geom=es, offset=bisel, offset_type='OFFSET', segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True, material=-1); bm.normal_update()
            if not dorso: bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.9], context='FACES')
        for eje, cortes in ((0, cu), (1, cv)):
            for c in cortes: n = [0, 0, 0]; n[eje] = 1; p = [0, 0, 0]; p[eje] = c; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p, plane_no=n, dist=1e-5)
        uv = None
        if uvr:   # pegatina: coordenadas del rótulo (u0, v0, u1, v1) sobre el rectángulo del contorno
            q = np.array(cont); a, b = q.min(0), q.max(0); bm.verts.index_update(); uv = [(uvr[0] + (v.co.x - a[0]) / (b[0] - a[0]) * (uvr[2] - uvr[0]), uvr[1] + (v.co.y - a[1]) / (b[1] - a[1]) * (uvr[3] - uvr[1])) for v in bm.verts]
        s.mete(bm, mat, mapa=mapa, uv=uv, **k)

    # ------------------------------------------------------------ del lote al atlas
    def objeto(s, grupos, nombre, espejo=False):
        V, F, mi, pe, mt, gr, ag, UV = [], [], [], [], [], [], [], []; mats = []
        for gi, g in enumerate(grupos):
            loc = s.loc.get(g, (0, 0, 0))
            for p in s.g[g]:
                if espejo and not p['mit']: continue
                o = len(V); k = -1 if espejo else 1; V += [B((k * (x + loc[0]), y + loc[1], z + loc[2])) for x, y, z in p['V']]
                F += [[i + o for i in (f[::-1] if espejo else f)] for f in p['F']]; ag += [(a + o, b + o) for a, b in p['S']]
                if p['mat'] not in mats: mats.append(p['mat'])
                n = len(p['F']); mi += [mats.index(p['mat'])] * n; pe += [p['peso']] * n; mt += [p['mit']] * n; gr += [gi] * n
                if p['uv']: UV += [p['uv'][i] for f in p['F'] for i in f]
        me = bpy.data.meshes.new(nombre); me.from_pydata(V, [], F); o = bpy.data.objects.new(nombre, me); bpy.context.collection.objects.link(o)
        for m in mats: me.materials.append(m if not isinstance(m, str) else None)
        me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', [True] * len(F))
        for n, v, t in (('peso', pe, 'FLOAT'), ('mit', mt, 'INT'), ('grupo', gr, 'INT')): a = me.attributes.new(n, t, 'FACE'); a.data.foreach_set('value', v)
        S = set(tuple(sorted(e)) for e in ag); a = me.attributes.new('sharp_edge', 'BOOLEAN', 'EDGE'); a.data.foreach_set('value', [tuple(sorted(e.vertices)) in S for e in me.edges])
        if UV: a = me.uv_layers.new(name='UVMap'); a.data.foreach_set('uv', [c for q in UV for c in q])
        m = o.modifiers.new('pn', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 50; taller.activar(o); bpy.ops.object.modifier_apply(modifier='pn'); return o
    def quita_ocultas(s, o, extra=(), dirs=40, salvo=()):
        """Elimina las caras que no se ven desde ningún punto exterior (rayos desde cada cara)."""
        from mathutils.bvhtree import BVHTree
        me = o.data; V, F = [], []
        for q in (o, *extra): k = len(V); V += [v.co.copy() for v in q.data.vertices]; F += [[i + k for i in p.vertices] for p in q.data.polygons]
        k = len(V); V += [Vector(p) for p in ((-90, -90, -.02), (90, -90, -.02), (90, 90, -.02), (-90, 90, -.02))]; F.append([k, k + 1, k + 2, k + 3]); T = BVHTree.FromPolygons(V, F)
        R = [Vector((math.cos(i * 2.39996) * math.sqrt(1 - z * z), math.sin(i * 2.39996) * math.sqrt(1 - z * z), z)) for i, z in enumerate(np.linspace(-.99, .99, dirs * 2))]; fuera = []
        salvo = {i for i, m in enumerate(me.materials) if m and m.name in salvo}
        for p in me.polygons:
            if p.material_index in salvo: continue
            n = p.normal; c = p.center; vs = [me.vertices[i].co for i in p.vertices]; pts = [c] + [c.lerp(v, .85) for v in vs[::max(1, len(vs) // 4)]]
            if not any(T.ray_cast(q + n * 2e-3, d, 7)[0] is None for q in pts for d in R if d.dot(n) > .08): fuera.append(p.index)
        bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in fuera], context='FACES'); bm.to_mesh(me); bm.free(); print('caras ocultas', len(fuera), 'de', len(fuera) + len(me.polygons))
    def desplegar(s, o, px=2048, borde=2):
        """Atlas propio: desdobla cada pieza como un recortable (sin deformar) y coloca las islas por línea de cielo."""
        import heapq
        me = o.data; co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); P = [tuple(p.vertices) for p in me.polygons]; nor = np.array([p.normal[:] for p in me.polygons]); ar = np.array([p.area for p in me.polygons])
        peso = np.empty(len(P), np.float32); me.attributes['peso'].data.foreach_get('value', peso); ari = {}
        for i, f in enumerate(P):
            for j in range(len(f)): a, b = f[j - 1], f[j]; ari.setdefault((min(a, b), max(a, b)), []).append(i)
        libre = np.ones(len(P), bool); UV = [None] * len(P); islas = []
        def plano(i):   # la cara en su plano, con el lado mayor en horizontal
            q = co[list(P[i])]; d = q - np.roll(q, 1, 0); e = d[np.argmax((d ** 2).sum(1))]; e = e / max(1e-9, np.linalg.norm(e)); return np.stack([q @ e, q @ np.cross(nor[i], e)], 1)
        tr = lambda u: [u[[0, k, k + 1]] for k in range(1, len(u) - 1)]
        def corta(t, TT):   # ¿se pisa algún triángulo ya puesto? (ejes separadores, encogido un 4 %)
            c = t.mean(0); t = c + (t - c) * .96; ok = np.ones(len(TT), bool)
            for A, uno in ((t, True), (TT, False)):
                for k in range(3):
                    if uno: e = A[k] - A[k - 1]; n = np.array([-e[1], e[0]]); a = t @ n; b = TT @ n; ok &= (b.max(1) > a.min() + 1e-7) & (b.min(1) < a.max() - 1e-7)
                    else: e = A[:, k] - A[:, k - 1]; n = np.stack([-e[:, 1], e[:, 0]], 1); a = n @ t.T; b = np.einsum('ijk,ik->ij', TT, n); ok &= (b.max(1) > a.min(1) + 1e-7) & (b.min(1) < a.max(1) - 1e-7)
            return ok.any()
        for i0 in np.argsort(-ar):
            if not libre[i0]: continue
            u = plano(i0); UV[i0] = u; libre[i0] = False; isla = [i0]; pos = {v: u[k] for k, v in enumerate(P[i0])}; TT = tr(u); lo, hi = u.min(0), u.max(0); A = ar[i0]; cola = []
            def vecinos(i):
                f = P[i]
                for j in range(len(f)):
                    a, b = f[j - 1], f[j]
                    for k in ari[(min(a, b), max(a, b))]:
                        if k != i and libre[k]: heapq.heappush(cola, (-np.linalg.norm(co[a] - co[b]) * (1.3 + nor[i] @ nor[k]), int(k), i, a, b))
            vecinos(i0)
            while cola:
                _, k, i, a, b = heapq.heappop(cola)
                if not libre[k]: continue
                f = P[k]; q = plano(k); fi = P[i]; A2, B2 = UV[i][fi.index(a)], UV[i][fi.index(b)]; a1, b1 = q[f.index(a)], q[f.index(b)]; e, g = b1 - a1, B2 - A2; l = max(1e-12, np.linalg.norm(e) * np.linalg.norm(g)); c, sn = (e @ g) / l, (e[0] * g[1] - e[1] * g[0]) / l
                w = (q - a1) @ np.array([[c, sn], [-sn, c]]) + A2; d = math.sqrt(ar[k]) * .12 + 1e-4
                for j, v in enumerate(f):
                    if v in pos and np.linalg.norm(pos[v] - w[j]) < d: w[j] = pos[v]
                l2, h2 = np.minimum(lo, w.min(0)), np.maximum(hi, w.max(0)); v0, v1 = A / max(1e-9, np.prod(hi - lo)), (A + ar[k]) / max(1e-9, np.prod(h2 - l2))
                if v1 < .62 and v1 < v0 * .985 and ar[k] < A * .9 and (np.prod(h2 - l2) - np.prod(hi - lo)) * peso[k] ** 2 > 4e-4: continue
                t = tr(w); T0 = np.array(TT)
                if any(corta(x, T0) for x in t): continue
                UV[k] = w; libre[k] = False; isla.append(k); TT += t; A += ar[k]; lo, hi = l2, h2; vecinos(k)
                for j, v in enumerate(f): pos.setdefault(v, w[j])
            q = np.concatenate([UV[i] for i in isla]); mejor = None   # gira la isla hasta la caja más ajustada
            for t in np.radians(np.arange(0, 90, 3)):
                M = np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]]); w = q @ M; l, h = w.min(0), w.max(0); a2 = np.prod(h - l)
                if mejor is None or a2 < mejor[0] * .995: mejor = (a2, M, l, h)
            for i in isla: UV[i] = UV[i] @ mejor[1]
            islas.append((isla, mejor[2], mejor[3]))
        R = [((h - l) * peso[i[0]], i, l) for i, l, h in islas]
        # las largas se tumban; línea de cielo con la escala mayor que quepa
        R = [(d, i, l, d[1] > d[0]) for d, i, l in R]; R.sort(key=lambda r: (-min(r[0]), -max(r[0])))
        def coloca(e):
            cielo = [(0, 0, px)]; out = []
            for d, i, l, g in R:
                w, h = [int(math.ceil(max(v * e, 1))) + 2 * borde for v in ((d[1], d[0]) if g else d)]; mejor = None
                for a, b in ((w, h), (h, w)) if max(w, h) < px * .35 else ((w, h),):
                    for j, (x, y, _) in enumerate(cielo):
                        if x + a > px: break
                        yy = y; k = j; q = x
                        while q < x + a: yy = max(yy, cielo[k][1]); q = cielo[k][0] + cielo[k][2]; k += 1
                        if yy + b <= px and (mejor is None or (yy + b, x) < mejor[0]): mejor = ((yy + b, x), x, yy, a, b)
                if mejor is None: return None
                _, x, y, a, b = mejor; out.append((x, y, a != w, a, b)); n = []
                for cx, cy, cw in cielo:
                    if cx + cw <= x or cx >= x + a: n.append((cx, cy, cw)); continue
                    if cx < x: n.append((cx, cy, x - cx))
                    if cx + cw > x + a: n.append((x + a, cy, cx + cw - x - a))
                n.append((x, y + b, a)); n.sort(); cielo = []
                for c in n:
                    if cielo and cielo[-1][1] == c[1]: cielo[-1] = (cielo[-1][0], c[1], cielo[-1][2] + c[2])
                    else: cielo.append(c)
            return out
        a, b = 20.0, 600.0; best = None
        for _ in range(9):
            m = (a + b) / 2; r = coloca(m)
            if r: best = (m, r); a = m
            else: b = m
        e, r = best; L = me.uv_layers.new(name='UVMap').data; ocup = 0
        for (d, isla, l, g), (x, y, gg, a, b) in zip(R, r):
            for i in isla:
                q = (UV[i] - l) * peso[isla[0]] * e; h = d[1] * e
                if g: q = np.stack([h - q[:, 1], q[:, 0]], 1); w0, h0 = d[1] * e, d[0] * e
                else: w0, h0 = d * e
                if gg: q = np.stack([h0 - q[:, 1], q[:, 0]], 1)
                q = (q + [x + borde, y + borde]) / px; p = me.polygons[i]
                for k, c in zip(p.loop_indices, q): L[k].uv = c
                ocup += ar[i] * (peso[i] * e / px) ** 2
        print(f'atlas: {len(islas)} islas, ocupa {ocup:.2f}, {e:.0f} px por metro')
    def separar(s, o, grupos, salida):
        """salida: {nombre: [(grupo, (dx, dy, dz))]} -> mallas finales con las mitades reflejadas."""
        me = o.data; nl = len(me.loops); co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); vi = np.empty(nl, int); me.loops.foreach_get('vertex_index', vi)
        no = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get('vector', no); no = no.reshape(-1, 3); uv = np.empty(nl * 2, np.float32); hay = bool(me.uv_layers)
        if hay: me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        gr = np.empty(len(me.polygons), int); me.attributes['grupo'].data.foreach_get('value', gr); mt = gr.copy(); me.attributes['mit'].data.foreach_get('value', mt); out = []
        for nombre, comp in salida.items():
            V, F, N, U, W0 = [], [], [], [], {}
            for g, d in comp:
                gi = grupos.index(g); loc = np.array(s.loc.get(g, (0, 0, 0))) - np.array(d)
                for k in (1, -1):
                    for p in me.polygons:
                        if gr[p.index] != gi or (k < 0 and not mt[p.index]): continue
                        r = list(p.loop_indices); r = r[::-1] if k < 0 else r; f = []
                        for l in r: W0[len(V)] = mt[p.index]; c = co[vi[l]]; f.append(len(V)); V.append((k * (c[0] - loc[0]), c[1] + loc[2], c[2] - loc[1])); N.append((k * no[l][0], no[l][1], no[l][2])); hay and U.append(uv[l])
                        F.append(f)
            for i, v in enumerate(V):   # en el plano de simetría la normal no se inclina a un lado: así no se ve la junta
                if any(mt) and abs(v[0]) < 1e-4 and abs(N[i][0]) < .5 and W0.get(i): q = math.hypot(N[i][1], N[i][2]); N[i] = (0, N[i][1] / q, N[i][2] / q)
            # suelda vértices iguales
            clave = {}; idx = []
            for i, v in enumerate(V): idx.append(clave.setdefault((round(v[0], 5), round(v[1], 5), round(v[2], 5)), len(clave)))
            W = [None] * len(clave)
            for i, j in enumerate(idx): W[j] = V[i]
            m2 = bpy.data.meshes.new(nombre); m2.from_pydata(W, [], [[idx[i] for i in f] for f in F]); q = bpy.data.objects.new(nombre, m2); bpy.context.collection.objects.link(q)
            m2.polygons.foreach_set('use_smooth', [True] * len(F))
            if hay: m2.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(U, np.float32).ravel())
            m2.normals_split_custom_set(N); out.append(q); print(nombre, sum(len(f) - 2 for f in F), 'tri')
        return out

def horno(o, nombre, tam, q=86, qn=84, oclu=1.2, pasos=5):
    """Como taller.hornear pero en tres pasadas: color, oclusión + rugosidad + metal juntas, y relieve. El ORM sale a la mitad."""
    s = bpy.context.scene; s.render.bake.margin = 8; s.render.bake.use_selected_to_active = False; s.cycles.samples = pasos; mats = [m for m in o.data.materials if m]
    def paso(tipo, modo):
        im = bpy.data.images.new('h_' + modo, tam, tam, float_buffer=False); im.colorspace_settings.name = 'sRGB' if modo == 'col' else 'Non-Color'; vuelta = []
        for m in mats:
            t = m.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = im; t.nodes.active = n
            if tipo != 'EMIT': continue
            b = t.nodes.get('Principled BSDF'); out = next(x for x in t.nodes if x.type == 'OUTPUT_MATERIAL'); e = t.nodes.new('ShaderNodeEmission'); L = lambda i, d: t.links.new(b.inputs[i].links[0].from_socket, d)
            if modo == 'col': L('Base Color', e.inputs[0])
            else:
                c = t.nodes.new('ShaderNodeCombineColor'); a = t.nodes.new('ShaderNodeAmbientOcclusion'); a.samples = 12; a.inputs['Distance'].default_value = oclu; t.links.new(a.outputs['AO'], c.inputs[0]); L('Roughness', c.inputs[1]); L('Metallic', c.inputs[2]); t.links.new(c.outputs[0], e.inputs[0])
            t.links.new(e.outputs[0], out.inputs[0]); vuelta.append((t, b, out))
        taller.activar(o); bpy.ops.object.bake(type=tipo, **({'normal_space': 'TANGENT'} if tipo == 'NORMAL' else {}))
        for t, b, out in vuelta: t.links.new(b.outputs[0], out.inputs[0])
        a = taller._pix(im); im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); f = os.path.join(taller.SAL, f'{nombre}_{modo}.jpg'); os.makedirs(taller.SAL, exist_ok=True)
        if modo == 'orm': im = im.resize((tam // 2, tam // 2), Image.LANCZOS)
        im.save(f, quality=qn if modo == 'nor' else q, subsampling=2 if modo == 'col' else 0); print(f, os.path.getsize(f) // 1024, 'KB', flush=True)
    paso('EMIT', 'orm'); paso('NORMAL', 'nor'); paso('EMIT', 'col')
