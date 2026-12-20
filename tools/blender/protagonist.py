"""Protagonista de Mar Menor Driver modelado en Blender por código (fase 4, bloque 4.4).

  python3 tools/blender/protagonist.py [--render out.png]   (necesita el módulo bpy: pip install bpy)

Cuerpo: esqueleto de vértices con modificador Piel (Skin) y subdivisión; cabeza, pelo, nariz, orejas, ojos y zapatillas
aparte. Ropa por zonas (polo, chinos, zapatillas). Esqueleto propio con pesos automáticos y animaciones hechas por
fotogramas clave: reposo, andar, correr, caído y levantarse. Exporta assets/models/protagonist.glb.
Sin recursos de terceros: todo sale de este archivo.
"""
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'assets/models/protagonist.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def link(o): S.collection.objects.link(o); return o

# ---------------------------------------------------------------- cuerpo (Skin)
# Blender: Z arriba, el personaje mira a -Y (en glTF queda mirando a +Z, como el jugador del juego)
J = {
  'pelvis': (0, 0, 0.98), 'waist': (0, 0.005, 1.12), 'chest': (0, 0.0, 1.30), 'neckb': (0, 0.01, 1.46), 'neck': (0, 0.0, 1.53),
  'hipL': (0.095, 0, 0.94), 'kneeL': (0.105, -0.01, 0.52), 'ankleL': (0.11, 0.02, 0.09),
  'shL': (0.19, 0.01, 1.43), 'elL': (0.255, 0.03, 1.16), 'wrL': (0.285, 0.0, 0.92), 'haL': (0.29, -0.01, 0.84),
}
for k in list(J):
    if k.endswith('L'): x, y, z = J[k]; J[k[:-1] + 'R'] = (-x, y, z)
RAD = {  # (ancho, fondo)
  'pelvis': (0.165, 0.11), 'waist': (0.145, 0.1), 'chest': (0.185, 0.118), 'neckb': (0.075, 0.07), 'neck': (0.058, 0.058),
  'hip': (0.085, 0.085), 'knee': (0.058, 0.06), 'ankle': (0.04, 0.042),
  'sh': (0.068, 0.066), 'el': (0.047, 0.046), 'wr': (0.035, 0.03), 'ha': (0.04, 0.018),
}
names = list(J); idx = {n: i for i, n in enumerate(names)}
E = [('pelvis', 'waist'), ('waist', 'chest'), ('chest', 'neckb'), ('neckb', 'neck'), ('chest', 'shL'), ('chest', 'shR')]
for s in 'LR':
    E += [('pelvis', 'hip' + s), ('hip' + s, 'knee' + s), ('knee' + s, 'ankle' + s), ('sh' + s, 'el' + s), ('el' + s, 'wr' + s), ('wr' + s, 'ha' + s)]
me = bpy.data.meshes.new('skel'); me.from_pydata([J[n] for n in names], [(idx[a], idx[b]) for a, b in E], [])
sk = link(bpy.data.objects.new('skel', me))
sm = sk.modifiers.new('skin', 'SKIN'); sm.use_smooth_shade = True; sm.branch_smoothing = 0.6
for n, v in zip(names, sk.data.skin_vertices[0].data):
    base = n[:-1] if n[-1] in 'LR' and n not in RAD else n
    v.radius = RAD[base]
sk.data.skin_vertices[0].data[idx['pelvis']].use_root = True
sub = sk.modifiers.new('sub', 'SUBSURF'); sub.levels = 2; sub.render_levels = 2
dg = bpy.context.evaluated_depsgraph_get()
body = link(bpy.data.objects.new('body', bpy.data.meshes.new_from_object(sk.evaluated_get(dg))))
bpy.data.objects.remove(sk)

# ---------------------------------------------------------------- piezas aparte
def uvsphere(name, loc, scale, seg=24, rings=16):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free()
    o = link(bpy.data.objects.new(name, m)); o.location = loc; o.scale = scale
    for p in m.polygons: p.use_smooth = True
    return o
head = uvsphere('head', (0, -0.005, 1.655), (0.092, 0.105, 0.118))
jaw = uvsphere('jaw', (0, -0.02, 1.605), (0.072, 0.078, 0.068))
nose = uvsphere('nose', (0, -0.112, 1.655), (0.018, 0.03, 0.03), 12, 8)
earL = uvsphere('earL', (0.09, -0.004, 1.655), (0.011, 0.022, 0.032), 10, 8); earR = uvsphere('earR', (-0.09, -0.004, 1.655), (0.011, 0.022, 0.032), 10, 8)
eyeL = uvsphere('eyeL', (0.035, -0.092, 1.68), (0.014, 0.01, 0.011), 10, 8); eyeR = uvsphere('eyeR', (-0.035, -0.092, 1.68), (0.014, 0.01, 0.011), 10, 8)
browL = uvsphere('browL', (0.037, -0.097, 1.705), (0.022, 0.008, 0.006), 10, 6); browR = uvsphere('browR', (-0.037, -0.097, 1.705), (0.022, 0.008, 0.006), 10, 6)
# pelo corto: casquete un poco mayor que el cráneo, recortado por delante y a los lados
hair = uvsphere('hair', (0, 0.008, 1.675), (0.099, 0.113, 0.118), 28, 18)
bm = bmesh.new(); bm.from_mesh(hair.data)
cut = [v for v in bm.verts if (v.co.z < -0.05 and v.co.y < 0.3) or (v.co.z < -0.45) or (v.co.y < -0.8 and v.co.z < 0.55)]
bmesh.ops.delete(bm, geom=cut, context='VERTS'); bm.to_mesh(hair.data); bm.free()
sol = hair.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = 0.12
shoes = []
for s, x in (('L', 0.11), ('R', -0.11)):
    o = uvsphere('shoe' + s, (x, -0.035, 0.055), (0.052, 0.135, 0.05), 20, 12); shoes.append(o)
    sole = uvsphere('sole' + s, (x, -0.035, 0.022), (0.056, 0.14, 0.022), 20, 8); shoes.append(sole)
hands = []
for s, x in (('L', 0.292), ('R', -0.292)):
    hands.append(uvsphere('hand' + s, (x, -0.01, 0.8), (0.03, 0.045, 0.075), 14, 10))
    hands.append(uvsphere('thumb' + s, (x * 0.96, -0.045, 0.835), (0.016, 0.018, 0.035), 10, 8))
# cuello del polo y cinturón
collar = uvsphere('collar', (0, 0.005, 1.475), (0.072, 0.068, 0.016), 20, 8)
belt = uvsphere('belt', (0, 0.0, 1.005), (0.162, 0.112, 0.025), 28, 6)

# ---------------------------------------------------------------- materiales por zonas
def mat(n, c, rough=0.75):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
    return m
lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5))
M = {k: mat(k, lin(v), r) for k, (v, r) in {
  'skin': ('#c99a78', 0.55), 'shirt': ('#1f2f4f', 0.85), 'pants': ('#cdbf9f', 0.8), 'shoe': ('#f2f2ef', 0.5), 'sole': ('#3a3a3a', 0.9),
  'hair': ('#2a1d15', 0.6), 'eye': ('#141414', 0.2), 'belt': ('#3b2a1e', 0.5)}.items()}
# cuerpo: polo (tronco y brazo hasta media altura), chinos (de la cintura a los tobillos), piel (resto)
me = body.data
for k in ('skin', 'shirt', 'pants'): me.materials.append(M[k])
for p in me.polygons:
    c = p.center; arm = abs(c.x) > 0.17 and c.z > 0.8
    if arm: p.material_index = 1 if c.z > 1.24 else 0
    elif c.z > 1.47: p.material_index = 0
    elif c.z > 1.0: p.material_index = 1
    elif c.z > 0.1: p.material_index = 2
    else: p.material_index = 2
def setm(o, k): o.data.materials.clear(); o.data.materials.append(M[k])
for o in (head, jaw, nose, earL, earR, *hands): setm(o, 'skin')
for o in (eyeL, eyeR, browL, browR): setm(o, 'eye')
setm(hair, 'hair'); setm(collar, 'shirt'); setm(belt, 'belt')
for o in shoes: setm(o, 'sole' if o.name.startswith('sole') else 'shoe')
# aplicar el grosor del pelo y unir todo
dg = bpy.context.evaluated_depsgraph_get()
hm = bpy.data.meshes.new_from_object(hair.evaluated_get(dg)); hair.modifiers.clear(); hair.data = hm
bpy.ops.object.select_all(action='DESELECT')
for o in S.objects: o.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()
body.name = 'protagonista'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# ---------------------------------------------------------------- esqueleto
arm = bpy.data.armatures.new('rig'); rig = link(bpy.data.objects.new('rig', arm))
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
B = {}
def bone(n, h, t, parent=None):
    b = arm.edit_bones.new(n); b.head = Vector(h); b.tail = Vector(t)
    if parent: b.parent = B[parent]; b.use_connect = False
    B[n] = b; return b
bone('hips', (0, 0, 0.98), (0, 0, 1.12))
bone('spine', (0, 0, 1.12), (0, 0, 1.3), 'hips'); bone('chest', (0, 0, 1.3), (0, 0, 1.46), 'spine')
bone('neck', (0, 0, 1.46), (0, 0, 1.56), 'chest'); bone('head', (0, 0, 1.56), (0, 0, 1.8), 'neck')
for s, k in (('L', 1), ('R', -1)):
    bone('thigh.' + s, (0.095 * k, 0, 0.94), (0.105 * k, -0.01, 0.52), 'hips')
    bone('shin.' + s, (0.105 * k, -0.01, 0.52), (0.11 * k, 0.02, 0.09), 'thigh.' + s)
    bone('foot.' + s, (0.11 * k, 0.02, 0.09), (0.11 * k, -0.15, 0.03), 'shin.' + s)
    bone('upperarm.' + s, (0.19 * k, 0.01, 1.43), (0.255 * k, 0.03, 1.16), 'chest')
    bone('forearm.' + s, (0.255 * k, 0.03, 1.16), (0.285 * k, 0.0, 0.92), 'upperarm.' + s)
    bone('hand.' + s, (0.285 * k, 0.0, 0.92), (0.292 * k, -0.01, 0.76), 'forearm.' + s)
for b in arm.edit_bones: b.roll = 0
bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
# piezas sueltas (cabeza, cara, pelo, manos, zapatillas): pesos fijos a su hueso; los pesos automáticos las dejaban atrás
VG = body.vertex_groups
def only(v, name):
    for g in v.groups: VG[g.group].remove([v.index])
    VG[name].add([v.index], 1.0, 'REPLACE')
for v in body.data.vertices:
    x, y, z = v.co
    if z > 1.545: only(v, 'head')
    elif z < 0.115: only(v, 'foot.L' if x > 0 else 'foot.R')
    elif abs(x) > 0.262 and z < 0.875: only(v, 'hand.L' if x > 0 else 'hand.R')

# ---------------------------------------------------------------- animaciones (fotogramas clave)
rig.animation_data_create()
FPS = 30; S.render.fps = FPS
def act(name, frames, fn):
    a = bpy.data.actions.new(name); rig.animation_data.action = a
    for f in range(frames + 1):
        t = f / frames
        poses = fn(t)
        for pb in rig.pose.bones: pb.rotation_mode = 'XYZ'; pb.rotation_euler = (0, 0, 0); pb.location = (0, 0, 0)
        for bn, (rx, ry, rz, *loc) in poses.items():
            pb = rig.pose.bones[bn]; pb.rotation_euler = (rx, ry, rz)
            if loc: pb.location = loc
        for pb in rig.pose.bones:
            pb.keyframe_insert('rotation_euler', frame=f + 1); pb.keyframe_insert('location', frame=f + 1)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; st = tr.strips.new(name, 1, a); st.name = name
    rig.animation_data.action = None
    return a
# las rotaciones de los huesos son en su propio eje: X dobla hacia delante/atrás en piernas y brazos colgantes
def gait(t, amp_leg, amp_knee, amp_arm, lean, bob, elbow):
    w = t * 2 * math.pi; P = {}
    for s, ph in (('L', 0), ('R', math.pi)):
        sw = math.sin(w + ph)
        P['thigh.' + s] = (sw * amp_leg, 0, 0)
        P['shin.' + s] = (amp_knee * max(0, math.sin(w + ph + 1.9)) + 0.08, 0, 0)   # la rodilla dobla hacia atrás
        P['foot.' + s] = (-0.2 * max(0, -sw), 0, 0)
        P['upperarm.' + s] = (-sw * amp_arm, 0, 0.05 if s == 'L' else -0.05)
        P['forearm.' + s] = (elbow + 0.25 * max(0, -sw) * amp_arm, 0, 0)
    P['hips'] = (0, 0, 0.06 * math.sin(w), 0, abs(math.cos(w)) * bob, 0)
    P['spine'] = (lean, 0, -0.05 * math.sin(w)); P['chest'] = (lean * 0.5, 0, -0.07 * math.sin(w))   # X positivo: hacia delante (-Y)
    return P
act('idle', 60, lambda t: {'spine': (0.015 * math.sin(t * 2 * math.pi), 0, 0), 'chest': (0.01 * math.sin(t * 2 * math.pi), 0, 0),
                           'upperarm.L': (0, 0, 0.06), 'upperarm.R': (0, 0, -0.06), 'forearm.L': (0.18, 0, 0), 'forearm.R': (0.18, 0, 0),
                           'head': (0, 0.08 * math.sin(t * 2 * math.pi), 0)})
act('walk', 32, lambda t: gait(t, 0.45, 0.85, 0.4, 0.04, 0.03, 0.25))
act('run', 20, lambda t: gait(t, 0.75, 1.6, 0.55, 0.2, 0.07, 1.2))
# tumbado boca arriba (el juego gira el cuerpo entero); brazos y piernas sueltos
act('down', 10, lambda t: {'thigh.L': (0.25, 0, 0.1), 'thigh.R': (0.1, 0, -0.15), 'shin.L': (0.4, 0, 0), 'shin.R': (0.15, 0, 0),
                           'upperarm.L': (-0.3, 0, 0.9), 'upperarm.R': (-0.2, 0, -1.1), 'forearm.L': (0.5, 0, 0), 'forearm.R': (0.3, 0, 0), 'head': (0.3, 0.3, 0)})

# ---------------------------------------------------------------- exportar
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS',
                          export_apply=False, export_yup=True, export_skins=True, export_morph=False, export_texcoords=False)
print('exportado', OUT, os.path.getsize(OUT), 'bytes,', len(body.data.polygons), 'caras')

if '--render' in sys.argv:
    png = sys.argv[sys.argv.index('--render') + 1]
    anim = sys.argv[sys.argv.index('--anim') + 1] if '--anim' in sys.argv else 'walk'
    rig.animation_data.action = bpy.data.actions[anim]
    for tr in rig.animation_data.nla_tracks: tr.mute = True
    front = '--front' in sys.argv
    S.frame_set(int(sys.argv[sys.argv.index('--frame') + 1]) if '--frame' in sys.argv else (1 if front else 9))
    cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); cam.location = (0.6, -3.1, 1.25) if front else (3.1, -0.5, 1.1) if '--side' in sys.argv else (1.7, -2.6, 1.35)
    cam.rotation_euler = (math.radians(87), 0, math.radians(11 if front else 80 if '--side' in sys.argv else 33)); S.camera = cam; cam.data.lens = 50
    sun = link(bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))); sun.rotation_euler = (math.radians(45), math.radians(10), math.radians(30)); sun.data.energy = 3.5
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.62, 0.7, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
    bpy.ops.mesh.primitive_plane_add(size=6)
    S.render.engine = 'CYCLES'; S.cycles.samples = 24; S.cycles.device = 'CPU'
    S.render.resolution_x = 640; S.render.resolution_y = 720; S.render.filepath = png
    bpy.ops.render.render(write_still=True); print('render', png)
