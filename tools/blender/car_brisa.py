"""«Brisa»: utilitario de cinco puertas propio, modelado en Blender por código (fase 4, bloque 4.4).

  python3 tools/blender/car_brisa.py [--render out.png] [--view 3q|side|rear|front]

Carrocería: secciones transversales a lo largo del coche (jaula de subdivisión) con simetría, subdivisión y pasos de
rueda recortados con booleanas. Lunas, faros, pilotos, calandra, paragolpes y bajos se asignan por zonas de la malla
subdividida (sin texturas). Ruedas con neumático redondeado, llanta de cinco radios y buje. Exporta
assets/models/car_brisa.glb con las convenciones de los coches del juego: el frente hacia +Z, ruedas WheelFrontL/…,
materiales «paint 1», «glass», «headlight», «brakelight» y matrículas PlateFront/PlateRear. Sin recursos de terceros.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'assets/models/car_brisa.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
def link(o): S.collection.objects.link(o); return o

# ---------------------------------------------------------------- secciones (Blender: X ancho, -Y delante, Z arriba)
# y, suelo, línea de cintura, techo (o capó), semiancho, semiancho del techo
ST = [
  (-1.975, 0.30, 0.6, 0.67, 0.66, 0.50),
  (-1.90, 0.23, 0.71, 0.78, 0.82, 0.62),
  (-1.62, 0.21, 0.80, 0.865, 0.865, 0.66),
  (-1.25, 0.21, 0.875, 0.915, 0.875, 0.66),
  (-0.95, 0.21, 0.93, 0.965, 0.88, 0.66),
  (-0.62, 0.21, 0.95, 1.19, 0.88, 0.64),
  (-0.28, 0.21, 0.97, 1.41, 0.885, 0.66),
  (0.02, 0.21, 0.98, 1.44, 0.885, 0.665),
  (0.12, 0.21, 0.982, 1.445, 0.885, 0.668),
  (0.30, 0.21, 0.985, 1.45, 0.885, 0.67),
  (0.90, 0.21, 0.995, 1.43, 0.88, 0.66),
  (1.32, 0.21, 1.0, 1.38, 0.87, 0.63),
  (1.68, 0.22, 0.98, 1.17, 0.85, 0.60),
  (1.88, 0.25, 0.92, 1.00, 0.82, 0.56),
  (1.975, 0.30, 0.84, 0.90, 0.70, 0.48),
]
def section(y, zb, belt, top, hw, rhw):
    green = top > belt + 0.08
    pts = [(0, zb), (hw * 0.9, zb), (hw, zb + 0.16), (hw * 1.0, belt - 0.12), (hw * 0.975, belt)]
    if green:
        pts += [(hw * 0.86, belt + 0.03), (rhw + 0.03, top - 0.06), (rhw * 0.6, top - 0.005), (0, top)]
    else:  # capó o portón: superficie casi plana que sube hacia el centro
        pts += [(hw * 0.86, top - 0.03), (hw * 0.6, top - 0.005), (hw * 0.3, top), (0, top + 0.005)]
    return [(x, y, z) for x, z in pts]
secs = [section(*s) for s in ST]
n = len(secs[0])
bm = bmesh.new()
V = [[bm.verts.new(p) for p in s] for s in secs]
# materiales en la jaula: los bordes de lunas, pilares y bajos siguen las aristas de la jaula y quedan limpios al subdividir
P, GL, TR, GR, HD, TL = range(6)
def cage_mat(i, k):
    y0, y1 = ST[i][0], ST[i + 1][0]; green = ST[i][3] > ST[i][2] + 0.08 and ST[i + 1][3] > ST[i + 1][2] + 0.08
    if k <= 1: return TR                                        # bajos y taloneras
    if k == 2 and (i == 0 or i == len(ST) - 2): return GR       # paragolpes
    if not green: return P
    if k == 5:                                                  # ventanillas
        if -0.62 <= y0 and y1 <= 1.68 and not (y0 >= 0.0 and y1 <= 0.12): return GL
        return TR if (y0 >= 0.0 and y1 <= 0.12) else P
    if k >= 6 and (-0.95 <= y0 and y1 <= -0.28): return GL      # parabrisas
    if k >= 6 and (1.32 <= y0 and y1 <= 1.88): return GL        # luna del portón
    return P
for i in range(len(V) - 1):
    for k in range(n - 1):
        f = bm.faces.new((V[i][k], V[i][k + 1], V[i + 1][k + 1], V[i + 1][k])); f.material_index = cage_mat(i, k)
# tapas delantera y trasera
for i in (0, len(V) - 1):
    f = bm.faces.new(V[i] if i else list(reversed(V[i]))); f.material_index = P
# pliegues: línea de hombros, base de las lunas, borde del techo, talonera y contorno del frontal y la trasera
CR = bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
CRK = {2: 0.55, 4: 0.75, 5: 0.6, 6: 0.55}
for i in range(len(V) - 1):
    for k, c in CRK.items():
        e = bm.edges.get((V[i][k], V[i + 1][k]))
        if e: e[CR] = c
for i, c in ((0, 0.6), (len(V) - 1, 0.6)):
    for k in range(n - 1):
        e = bm.edges.get((V[i][k], V[i][k + 1]))
        if e: e[CR] = c
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
me = bpy.data.meshes.new('body'); bm.to_mesh(me); bm.free()
body = link(bpy.data.objects.new('Body', me))
for k in range(6): me.materials.append(bpy.data.materials.new('slot%d' % k))
mir = body.modifiers.new('mir', 'MIRROR'); mir.use_clip = True; mir.use_mirror_merge = True; mir.merge_threshold = 0.002
sub = body.modifiers.new('sub', 'SUBSURF'); sub.levels = 3; sub.render_levels = 3
dg = bpy.context.evaluated_depsgraph_get()
body.data = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); body.modifiers.clear()

# pasos de rueda: cilindros restados
WB = 2.48; YF, YR = -1.25, 1.23; R = 0.315; TRACK = 0.77
def cyl(name, loc, r, depth, axis='X', seg=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=depth, location=loc, rotation=(0, math.pi / 2, 0) if axis == 'X' else (0, 0, 0))
    o = bpy.context.active_object; o.name = name; return o
for y in (YF, YR):
    c = cyl('arch', (0, y, R + 0.02), R + 0.075, 3.0); c.data.materials.append(body.data.materials[2])
    b = body.modifiers.new('arch', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'
    bpy.context.view_layer.objects.active = body; bpy.ops.object.modifier_apply(modifier=b.name)
    bpy.data.objects.remove(c)
for p in body.data.polygons: p.use_smooth = True

# ---------------------------------------------------------------- materiales
def mat(n, c, rough=0.5, metal=0.0, emis=None):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emis: b.inputs['Emission Color'].default_value = (*emis, 1); b.inputs['Emission Strength'].default_value = 0.0
    return m
M = {
  'paint': mat('paint 1', (0.62, 0.04, 0.03), 0.28, 0.3), 'glass': mat('glass', (0.02, 0.025, 0.03), 0.05),
  'trim': mat('trim', (0.025, 0.025, 0.027), 0.6), 'grey': mat('plastic', (0.06, 0.06, 0.065), 0.55),
  'head': mat('headlight', (0.85, 0.87, 0.9), 0.08, 0.2, (1, 0.95, 0.85)), 'tail': mat('brakelight', (0.55, 0.02, 0.02), 0.15, 0.0, (1, 0.1, 0.05)),
  'chrome': mat('chrome', (0.85, 0.85, 0.86), 0.12, 1.0), 'tire': mat('tire', (0.03, 0.03, 0.03), 0.85), 'rim': mat('rim', (0.6, 0.62, 0.65), 0.25, 1.0),
  'plate': mat('plate', (0.9, 0.9, 0.9), 0.4),
}
# huecos de la jaula → materiales reales (la booleana puede añadir huecos: se reasigna por nombre)
REAL = {'slot0': M['paint'], 'slot1': M['glass'], 'slot2': M['trim'], 'slot3': M['grey'], 'slot4': M['head'], 'slot5': M['tail']}
for i, m in enumerate(body.data.materials): body.data.materials[i] = REAL.get(m.name if m else '', M['trim'])

parts = [body]
# pasarruedas negros por dentro
for y in (YF, YR):
    for s in (1, -1):
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=R + 0.07, depth=0.2, location=(s * 0.76, y, R + 0.02), rotation=(0, math.pi / 2, 0), end_fill_type='NOTHING')
        o = bpy.context.active_object; o.data.materials.append(M['trim'])
        # solo la mitad de arriba (por debajo del eje no se ve y asomaba bajo la carrocería)
        bm2 = bmesh.new(); bm2.from_mesh(o.data); bmesh.ops.delete(bm2, geom=[v for v in bm2.verts if v.co.x > 0.02], context='VERTS'); bm2.to_mesh(o.data); bm2.free()
        bm = bmesh.from_edit_mesh(o.data) if False else None
        parts.append(o)
# faros, pilotos y calandra: piezas encastradas en la carrocería
def ell(loc, sc, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1, location=loc, rotation=rot); o = bpy.context.active_object
    o.scale = sc; o.data.materials.append(m); parts.append(o); return o
for s in (1, -1):
    ell((s * 0.47, -1.875, 0.72), (0.22, 0.055, 0.055), M['head'], (0, 0, s * -0.5))
    ell((s * 0.62, 1.94, 0.88), (0.17, 0.042, 0.07), M['tail'], (0, 0, s * 0.42))
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -1.945, 0.52)); o = bpy.context.active_object; o.scale = (0.56, 0.06, 0.11)
bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.04; bv.segments = 3; o.data.materials.append(M['trim']); parts.append(o)
# retrovisores, manillas, escape
for s in (1, -1):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(s * 0.93, -0.66, 1.04)); o = bpy.context.active_object; o.scale = (0.11, 0.075, 0.07)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = 0.03; bv.segments = 3; o.data.materials.append(M['paint']); parts.append(o)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(s * 0.89, -0.66, 1.0)); o = bpy.context.active_object; o.scale = (0.06, 0.05, 0.04); o.data.materials.append(M['trim']); parts.append(o)
    for y in (-0.38, 0.55):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(s * 0.89, y, 0.86)); o = bpy.context.active_object; o.scale = (0.02, 0.12, 0.025)
        o.data.materials.append(M['trim']); parts.append(o)
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.035, depth=0.2, location=(-0.45, 1.93, 0.27), rotation=(math.pi / 2, 0, 0))
o = bpy.context.active_object; o.data.materials.append(M['chrome']); parts.append(o)
# unir carrocería
for o in parts:
    for m in o.modifiers: bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
for p in body.data.polygons: p.use_smooth = True
bpy.ops.object.shade_auto_smooth(angle=math.radians(40)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None

# ---------------------------------------------------------------- ruedas
def wheel(name, x, y):
    side = 1 if x > 0 else -1
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=R, depth=0.2, location=(0, 0, 0), rotation=(0, math.pi / 2, 0))
    tire = bpy.context.active_object; tire.data.materials.append(M['tire'])
    bv = tire.modifiers.new('b', 'BEVEL'); bv.width = 0.04; bv.segments = 5; bv.limit_method = 'NONE'
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.205, depth=0.21, location=(0, 0, 0), rotation=(0, math.pi / 2, 0))
    rim = bpy.context.active_object; rim.data.materials.append(M['rim'])
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.17, depth=0.215, location=(0, 0, 0), rotation=(0, math.pi / 2, 0))
    well = bpy.context.active_object; well.data.materials.append(M['trim'])
    pcs = [tire, rim, well]
    for k in range(5):
        a = k / 5 * 2 * math.pi
        bpy.ops.mesh.primitive_cube_add(size=1, location=(side * 0.108, math.cos(a) * 0.09, math.sin(a) * 0.09), rotation=(a, 0, 0))
        sp = bpy.context.active_object; sp.scale = (0.02, 0.045, 0.17); sp.data.materials.append(M['rim']); pcs.append(sp)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.05, depth=0.03, location=(side * 0.112, 0, 0), rotation=(0, math.pi / 2, 0))
    hub = bpy.context.active_object; hub.data.materials.append(M['chrome']); pcs.append(hub)
    for o in pcs:
        for m in o.modifiers: bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in pcs: o.select_set(True)
    bpy.context.view_layer.objects.active = tire; bpy.ops.object.join()
    tire.name = name; tire.location = (x, y, R)
    for p in tire.data.polygons: p.use_smooth = True
    return tire
wheels = [wheel('WheelFrontL', TRACK, YF), wheel('WheelFrontR', -TRACK, YF), wheel('WheelRearL', TRACK, YR), wheel('WheelRearR', -TRACK, YR)]
# matrículas
plates = []
for name, y, z in (('PlateFront', -1.985, 0.42), ('PlateRear', 1.985, 0.62)):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, y, z), rotation=(math.pi / 2, 0, 0 if name == 'PlateRear' else math.pi))
    o = bpy.context.active_object; o.scale = (0.52, 0.11, 1); o.name = name; o.data.materials.append(M['plate']); plates.append(o)

# ---------------------------------------------------------------- exportar
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT')
for o in [body, *wheels, *plates]: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=False)
print('exportado', OUT, os.path.getsize(OUT), 'bytes,', sum(len(o.data.polygons) for o in [body, *wheels]), 'caras')

if '--render' in sys.argv:
    png = sys.argv[sys.argv.index('--render') + 1]; view = sys.argv[sys.argv.index('--view') + 1] if '--view' in sys.argv else '3q'
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); S.camera = cam; cam.data.lens = 45
    pos = {'3q': (4.6, -5.4, 1.7), 'side': (7.0, 0.0, 0.9), 'rear': (-3.6, 5.6, 1.6), 'front': (0.0, -7.0, 1.0)}[view]
    cam.location = pos; d = Vector((0, 0, 0.62)) - Vector(pos); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))); sun.rotation_euler = (math.radians(40), math.radians(15), math.radians(-35)); sun.data.energy = 4
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.7, 0.8, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.9
    bpy.ops.mesh.primitive_plane_add(size=20); fl = bpy.context.active_object; fl.data.materials.append(mat('floor', (0.35, 0.35, 0.36), 0.8))
    S.render.engine = 'CYCLES'; S.cycles.samples = 32; S.cycles.device = 'CPU'
    S.render.resolution_x = 960; S.render.resolution_y = 600; S.render.filepath = png
    bpy.ops.render.render(write_still=True); print('render', png)
