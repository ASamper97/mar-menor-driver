"""Taller común de Blender (pip install bpy): materiales procedurales con desgaste, horneado y exportación.

Unidades en metros. En Blender: X derecha, Y HACIA ATRÁS (el frente mira a -Y), Z arriba; al exportar queda
Y arriba y el frente en +Z, que es el de los vehículos del juego.
"""
import bpy, os, numpy as np
from PIL import Image
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); SAL = os.path.join(RAIZ, 'assets', 'models')

def nueva():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('HILOS', 2)); s.cycles.samples = 16; return s

def activar(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; return o

def caja(n, tam, pos=(0, 0, 0), bisel=0.01, seg=2, mat=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos); o = bpy.context.object; o.name = n; o.scale = tam
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bisel: biselar(o, bisel, seg)
    if mat: o.data.materials.append(mat)
    return o

def cilindro(n, r, h, pos=(0, 0, 0), eje='Z', lados=24, bisel=0.0, mat=None, r2=None):
    rot = {'Z': (0, 0, 0), 'X': (0, np.pi / 2, 0), 'Y': (np.pi / 2, 0, 0)}[eje]
    bpy.ops.mesh.primitive_cone_add(vertices=lados, radius1=r, radius2=r if r2 is None else r2, depth=h, location=pos, rotation=rot)
    o = bpy.context.object; o.name = n
    if bisel: biselar(o, bisel, 2)
    if mat: o.data.materials.append(mat)
    return o

def biselar(o, ancho, seg=2, angulo=35):
    m = o.modifiers.new('bisel', 'BEVEL'); m.width = ancho; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = np.radians(angulo); m.harden_normals = True

def aplicar(o):
    activar(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    return o

def unir(objs, nombre):
    objs = [aplicar(o) for o in objs]; bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = nombre
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True); return o

def material(n, color, rug=0.5, metal=0.0, desgaste=0.3, suciedad=0.3, bajo=0.5, desgaste_col=(0.35, 0.34, 0.33), grano=0.02, rel=0.15, sucio_col=(0.16, 0.13, 0.095), img=None):
    """Pintura/plástico/metal con arista gastada (Bevel), mugre en rincones (AO), barro hasta `bajo` metros y micro-relieve."""
    m = bpy.data.materials.new(n); m.use_nodes = True; t = m.node_tree; N, K = t.nodes, t.links; b = N.get('Principled BSDF')
    def nodo(k, **p):
        x = N.new(k)
        for a, v in p.items(): setattr(x, a, v)
        return x
    def mix(f, a, c):
        x = nodo('ShaderNodeMix', data_type='RGBA'); I = x.inputs
        for s, v in ((I[0], f), (I[6], a), (I[7], c)):
            if hasattr(v, 'links') or hasattr(v, 'is_output'): K.new(v, s)
            else: s.default_value = v if not isinstance(v, tuple) else (*v, 1)[:4]
        return x.outputs[2]
    def mat_(op, a, c=0.0, clamp=True):
        x = nodo('ShaderNodeMath', operation=op, use_clamp=clamp)
        for s, v in zip(x.inputs, (a, c)):
            if hasattr(v, 'is_output'): K.new(v, s)
            else: s.default_value = v
        return x.outputs[0]
    def ruido(e, d=6, r=0.6):
        x = nodo('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = e; x.inputs['Detail'].default_value = d; x.inputs['Roughness'].default_value = r
        K.new(co.outputs['Object'], x.inputs['Vector']); return x.outputs[0]
    co = nodo('ShaderNodeTexCoord'); geo = nodo('ShaderNodeNewGeometry')
    if img: im = nodo('ShaderNodeTexImage', image=bpy.data.images.load(img)); base = im.outputs[0]
    else: base = nodo('ShaderNodeRGB'); base.outputs[0].default_value = (*color, 1); base = base.outputs[0]
    amplio, fino = ruido(1.7), ruido(38, 4)
    base = mix(mat_('MULTIPLY', mat_('SUBTRACT', amplio, 0.42), 1.2), base, mix(0.25, base, sucio_col))
    bv = nodo('ShaderNodeBevel', samples=6); bv.inputs[0].default_value = 0.012
    d = nodo('ShaderNodeVectorMath', operation='DOT_PRODUCT'); K.new(bv.outputs[0], d.inputs[0]); K.new(geo.outputs['Normal'], d.inputs[1])
    ar = mat_('MULTIPLY', mat_('MULTIPLY', mat_('SUBTRACT', 1.0, d.outputs['Value']), 7.0), mat_('MULTIPLY', mat_('SUBTRACT', fino, 0.38), 5.0)); ar = mat_('MULTIPLY', ar, desgaste)
    ao = nodo('ShaderNodeAmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = 0.12
    mg = mat_('MULTIPLY', mat_('POWER', mat_('SUBTRACT', 1.0, ao.outputs['AO']), 0.8), 1.3)
    sp = nodo('ShaderNodeSeparateXYZ'); K.new(geo.outputs['Position'], sp.inputs[0])
    ba = mat_('SUBTRACT', 1.0, mat_('DIVIDE', sp.outputs[2], max(bajo, 1e-3))) if bajo else 0.0
    mg = mat_('MULTIPLY', mat_('ADD', mg, mat_('MULTIPLY', ba, mat_('ADD', amplio, 0.1))), suciedad)
    c = mix(mg, mix(ar, base, desgaste_col), sucio_col); K.new(c, b.inputs['Base Color'])
    r = mat_('ADD', mat_('ADD', rug, mat_('MULTIPLY', mat_('SUBTRACT', fino, 0.5, False), 0.18, False)), mat_('MULTIPLY', mg, 0.45)); K.new(r, b.inputs['Roughness'])
    K.new(mat_('MULTIPLY', mat_('MAXIMUM', metal, mat_('MULTIPLY', ar, 0.7)), mat_('SUBTRACT', 1.0, mg)), b.inputs['Metallic'])
    bp = nodo('ShaderNodeBump'); bp.inputs['Strength'].default_value = rel; bp.inputs['Distance'].default_value = grano; K.new(ruido(140, 3), bp.inputs['Height']); K.new(bp.outputs[0], b.inputs['Normal'])
    return m

def desplegar(o, margen=0.004, angulo=66):
    activar(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=np.radians(angulo), island_margin=margen, correct_aspect=True); bpy.ops.object.mode_set(mode='OBJECT')

def _pix(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[::-1, :, :3]

def hornear(bajo, nombre, tam=1024, alto=None, jaula=0.02, q=88):
    """Hornea color, relieve y ORM en el UV activo de `bajo`; si hay malla `alto` (alta densidad), desde ella."""
    s = bpy.context.scene; s.render.bake.margin = 8; s.render.bake.use_selected_to_active = bool(alto); s.render.bake.cage_extrusion = jaula
    mats = [m for m in bajo.data.materials] or [None]
    if alto and not bajo.data.materials: bajo.data.materials.append(bpy.data.materials.new('vacio')); bajo.data.materials[0].use_nodes = True
    fuente = {m for o in ([alto] if alto else [bajo]) for m in o.data.materials}
    def paso(tipo, ns=False, **k):
        im = bpy.data.images.new('h_' + tipo, tam, tam, float_buffer=False); im.colorspace_settings.name = 'sRGB' if tipo == 'COL' else 'Non-Color'
        for m in bajo.data.materials:
            n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
        bpy.ops.object.select_all(action='DESELECT')
        if alto: alto.select_set(True)
        bajo.select_set(True); bpy.context.view_layer.objects.active = bajo; bpy.ops.object.bake(type='EMIT' if tipo in ('COL', 'MET') else tipo, **k); return _pix(im)
    def emitir(entrada):
        g = []
        for m in fuente:
            t = m.node_tree; b = t.nodes.get('Principled BSDF'); out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); e = t.nodes.new('ShaderNodeEmission'); i = b.inputs[entrada]
            if i.links: t.links.new(i.links[0].from_socket, e.inputs[0])
            else: v = i.default_value; e.inputs[0].default_value = tuple(v) if hasattr(v, '__len__') else (v, v, v, 1)
            t.links.new(e.outputs[0], out.inputs[0]); g.append((t, b, out, e))
        return g
    def volver(g):
        for t, b, out, e in g: t.links.new(b.outputs[0], out.inputs[0]); t.nodes.remove(e)
    s.cycles.samples = 8; g = emitir('Base Color'); col = paso('COL'); volver(g); g = emitir('Metallic'); met = paso('MET'); volver(g)
    rug = paso('ROUGHNESS'); nor = paso('NORMAL', normal_space='TANGENT'); s.cycles.samples = 48; ao = paso('AO')
    os.makedirs(SAL, exist_ok=True); G = lambda a, n, q=q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(SAL, f'{nombre}_{n}.jpg'), quality=q, subsampling=0 if n == 'nor' else 2)
    G(col, 'col'); G(nor, 'nor', 90); G(np.stack([ao[..., 0], rug[..., 0], met[..., 0]], -1), 'orm')

def exportar(objs, nombre):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(SAL, nombre + '.glb'), use_selection=True, export_format='GLB', export_materials='NONE', export_yup=True, export_tangents=False, export_apply=True)
    print('GLB', nombre, sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons), 'tris', os.path.getsize(os.path.join(SAL, nombre + '.glb')) // 1024, 'KB')
