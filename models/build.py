# Builds every model of the game in Blender and writes src/assets/models.glb.
#   npm run models        (needs Blender 4.2 or newer; uses /Applications/Blender.app on a Mac)
# Blender axes here: X right, Y forward (the nose), Z up. The game sees that as x, -z, y.
# Each model becomes one mesh with three things stored per corner:
#   colour  = paint times baked shadow in the creases
#   _pbr    = roughness, metalness, glow
# so the game draws a model in one call with one material.
import bpy, bmesh, os, sys
from math import sin, cos, pi, radians, copysign
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = ARGS[0] if ARGS else None

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
COL = scene.collection

PAINT = {  # name: (colour, roughness, metalness, glow)
    # your ship
    'white': (0xe6eaf2, .34, .25, 0), 'pblue': (0x8f9bbb, .4, .45, 0), 'blue': (0x2a5cd6, .38, .3, 0), 'glass': (0x0b2f8e, .06, .85, 0),
    'red': (0xc73a2a, .4, .3, 0), 'black': (0x15171b, .5, .5, 0),
    # enemy hardware: gunmetal, steel and iron, with hazard yellow
    'gun': (0x515a66, .5, .55, 0), 'steel': (0x8a929c, .42, .6, 0), 'iron': (0x23272e, .55, .5, 0), 'yellow': (0xf2b01e, .5, .15, 0),
    'orange': (0xe8601a, .5, .15, 0), 'rust': (0x8a4a22, .85, .15, 0), 'burnt': (0x24262b, .9, .2, 0),
    # living things
    'shell': (0xf07b22, .32, .3, 0), 'shell2': (0xd9541a, .32, .3, 0), 'wing': (0x8f2f10, .45, .3, 0), 'dark': (0x2a1410, .5, .3, 0),
    'rib': (0x2746b8, .32, .4, 0), 'rib2': (0x3f6cf0, .32, .4, 0), 'rib3': (0x6f9bff, .32, .4, 0),
    'ring': (0xf2f5ff, .3, .4, 0), 'bombring': (0xffb02e, .35, .4, 0),
    # lights
    'jet': (0x2f8dff, .5, 0, 3.4), 'lime': (0x7dff2a, .5, 0, 3.4), 'amber': (0xff9a1e, .5, 0, 3.4), 'fire': (0xff6a14, .5, 0, 3.4), 'cyan': (0x35c8ff, .5, 0, 3.4),
    'redglow': (0xff2a1a, .5, 0, 3.4), 'crystal': (0x2affc6, .3, 0, 3.0), 'bombred': (0xff1e0e, .3, 0, 2.6), 'ember': (0x7a2408, .8, 0, 3.0),
}
lin = lambda c: ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
rgb = lambda h: tuple(lin(((h >> s) & 255) / 255) for s in (16, 8, 0))
MAT = {}
for k, (h, *_r) in PAINT.items():
    MAT[k] = bpy.data.materials.new(k); MAT[k].diffuse_color = (*rgb(h), 1)

# ---------------------------------------------------------------- shapes
CUR, OPT = [], {}

def make(verts, faces, paint, bevel=0.03, mirror=False, sharp=42, loc=None, rot=None, scale=None, mat=None, seg=2):
    """One part of a model. Order of the moves: scale, turn, place (or one matrix)."""
    me = bpy.data.meshes.new('part'); me.from_pydata([tuple(v) for v in verts], [], faces)
    M = Matrix.Identity(4)
    if scale: M = Matrix.Diagonal((*scale, 1))
    if rot: M = Euler(rot).to_matrix().to_4x4() @ M
    if loc: M = Matrix.Translation(loc) @ M
    if mat: M = mat @ M
    me.transform(M)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > radians(sharp): e.smooth = False
    bm.to_mesh(me); bm.free()
    me.materials.append(MAT[paint])
    ob = bpy.data.objects.new('part', me); COL.objects.link(ob)
    OPT[ob.name] = dict(bevel=bevel, mirror=mirror, seg=seg); CUR.append(ob); return ob

def box(sx, sy, sz, paint='gun', **k):
    x, y, z = sx / 2, sy / 2, sz / 2
    v = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    return make(v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], paint, **k)

def loft(rs, paint, caps=(True, True), **k):
    """Skin over a row of rings that each have the same number of points."""
    n = len(rs[0]); v = [p for r in rs for p in r]; f = []
    for i in range(len(rs) - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n; f.append((a, b, b + n, a + n))
    if caps[0]: f.append(tuple(range(n)))
    if caps[1]: f.append(tuple(range((len(rs) - 1) * n, len(rs) * n)))
    return make(v, f, paint, **k)

def lathe(profile, paint='gun', n=16, axis='z', **k):
    """Turned shape. profile is [(radius, height)] from one end to the other; radius 0 closes an end to a point."""
    def pt(r, h, a):
        c, s = cos(a) * r, sin(a) * r
        return (c, s, h) if axis == 'z' else (s, h, c) if axis == 'y' else (h, c, s)
    k.setdefault('bevel', 0.02)
    return loft([[pt(r, h, 2 * pi * j / n) for j in range(n)] for r, h in profile], paint, caps=(profile[0][0] > 1e-6, profile[-1][0] > 1e-6), **k)

def cyl(r0, r1, h, paint='gun', n=16, axis='z', **k): return lathe([(r0, -h / 2), (r1, h / 2)], paint, n, axis, **k)

def sphere(r, paint='gun', n=16, m=10, **k):
    k.setdefault('bevel', 0)
    return lathe([(r * sin(pi * i / m), -r * cos(pi * i / m)) for i in range(m + 1)], paint, n, **k)

def torus(R, r, paint='gun', n=24, m=8, **k):
    v = [((R + r * cos(2 * pi * j / m)) * cos(2 * pi * i / n), (R + r * cos(2 * pi * j / m)) * sin(2 * pi * i / n), r * sin(2 * pi * j / m)) for i in range(n) for j in range(m)]
    f = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n) for j in range(m)]
    k.setdefault('bevel', 0); return make(v, f, paint, **k)

def hull(stations, paint='gun', n=14, p=2.3, **k):
    """Body along Y. stations are (y, half width, height above, depth below[, centre height]); p 2 is round, higher is boxier."""
    rs = []
    for s in stations:
        y, w, top, bot = s[:4]; zc = s[4] if len(s) > 4 else 0; ring = []
        for j in range(n):
            a = 2 * pi * (j + 0.5) / n; c, q = cos(a), sin(a)
            ring.append((w * copysign(abs(c) ** (2 / p), c), y, zc + (top if q >= 0 else bot) * copysign(abs(q) ** (2 / p), q)))
        rs.append(ring)
    k.setdefault('bevel', 0); k.setdefault('sharp', 60)
    return loft(rs, paint, **k)

def prism(poly, z0, z1, paint='gun', taper=1.0, shift=(0, 0), **k):
    """Flat outline in XY pulled up from z0 to z1; the top can shrink (taper) and slide (shift)."""
    cx, cy = sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly)
    top = [(cx + (x - cx) * taper + shift[0], cy + (y - cy) * taper + shift[1], z1) for x, y in poly]
    return loft([[(x, y, z0) for x, y in poly], top], paint, **k)

def fin(poly, x, t, paint='gun', **k):
    """Upright plate: outline in (y, z), thickness t, standing at x."""
    return loft([[(x - t / 2, y, z) for y, z in poly], [(x + t / 2, y, z) for y, z in poly]], paint, **k)

def tube(a, b, r, paint='steel', n=10, r2=None, **k):
    """Pipe from point a to point b."""
    a, b = Vector(a), Vector(b); d = b - a
    M = Matrix.Translation((a + b) / 2) @ Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    return cyl(r, r if r2 is None else r2, d.length, paint, n, mat=M, **k)

def ngon(n, r, turn=0): return [(r * cos(turn + 2 * pi * i / n), r * sin(turn + 2 * pi * i / n)) for i in range(n)]
def rect(w, d, cut=0):
    """Rectangle outline; cut chamfers the corners."""
    x, y = w / 2, d / 2
    return [(-x, -y), (x, -y), (x, y), (-x, y)] if not cut else [(-x + cut, -y), (x - cut, -y), (x, -y + cut), (x, y - cut), (x - cut, y), (-x + cut, y), (-x, y - cut), (-x, -y + cut)]

# ---------------------------------------------------------------- joining, shadow, export data
HEMI = []
for i in range(22):                      # rays over a half sphere, more of them near the pole
    u, a = (i + 0.5) / 22, i * 2.39996
    HEMI.append(((1 - u) ** 0.5 * cos(a), (1 - u) ** 0.5 * sin(a), u ** 0.5))
MODELS, SHOW = [], None

def build(name, ground=None, reach=0.9):
    """Join the parts made since the last call into one model and bake colour, shadow and surface values into it."""
    global CUR
    for ob in CUR:
        o = OPT[ob.name]
        if o['mirror']: m = ob.modifiers.new('m', 'MIRROR'); m.use_axis = (True, False, False); m.use_mirror_merge = True; m.merge_threshold = 1e-4
        if o['bevel']:
            m = ob.modifiers.new('b', 'BEVEL'); m.width = o['bevel']; m.segments = o['seg']; m.limit_method = 'ANGLE'; m.angle_limit = radians(35); m.harden_normals = False
        m = ob.modifiers.new('n', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for ob in CUR:
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        ob.modifiers.clear(); ob.data = me
    for ob in bpy.context.view_layer.objects: ob.select_set(False)
    for ob in CUR: ob.select_set(True)
    bpy.context.view_layer.objects.active = CUR[0]
    if len(CUR) > 1:
        with bpy.context.temp_override(active_object=CUR[0], object=CUR[0], selected_objects=CUR, selected_editable_objects=CUR): bpy.ops.object.join()
    ob = CUR[0]; ob.name = name; me = ob.data; me.name = name; CUR = []
    paints = [PAINT[s.material.name] for s in ob.material_slots]
    verts = [v.co.copy() for v in me.vertices]; polys = [tuple(p.vertices) for p in me.polygons]
    if ground is not None:
        g = len(verts); verts += [Vector((-30, -30, ground)), Vector((30, -30, ground)), Vector((30, 30, ground)), Vector((-30, 30, ground))]; polys.append((g, g + 1, g + 2, g + 3))
    bvh = BVHTree.FromPolygons(verts, polys)
    normals = [c.vector.copy() for c in me.corner_normals]
    me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); me.attributes.new('_pbr', 'FLOAT_VECTOR', 'CORNER')
    col, pbr = me.color_attributes['Col'], me.attributes['_pbr']; cache = {}
    for p in me.polygons:
        h, rough, metal, glow = paints[p.material_index]; c = rgb(h)
        for li, vi in zip(p.loop_indices, p.vertices):
            n = normals[li]; key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2)); shade = cache.get(key)
            if shade is None:
                o = verts[vi] + n * 0.02; t = n.orthogonal().normalized(); b = n.cross(t); hit = 0.0
                for x, y, z in HEMI:
                    d = t * x + b * y + n * z; r = bvh.ray_cast(o, d, reach)
                    if r[0] is not None: hit += 1 - r[3] / reach
                shade = cache[key] = 0.4 + 0.6 * (1 - hit / len(HEMI)) ** 1.3
            k = 1 if glow else shade
            col.data[li].color = (c[0] * k, c[1] * k, c[2] * k, 1); pbr.data[li].vector = (rough, metal, glow)
    me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = me.color_attributes.find('Col')
    me.materials.clear(); me.materials.append(SHOW); me.polygons.foreach_set('material_index', [0] * len(me.polygons)); me.update()
    MODELS.append(ob); print(f'{name}: {sum(len(p.vertices) - 2 for p in me.polygons)} triangles'); return ob

def show_material():
    m = bpy.data.materials.new('baked'); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; s = nt.nodes.new('ShaderNodeAttribute'); s.attribute_name = '_pbr'; x = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(a.outputs['Color'], b.inputs['Base Color']); nt.links.new(s.outputs['Vector'], x.inputs[0])
    nt.links.new(x.outputs['X'], b.inputs['Roughness']); nt.links.new(x.outputs['Y'], b.inputs['Metallic'])
    nt.links.new(a.outputs['Color'], b.inputs['Emission Color']); nt.links.new(x.outputs['Z'], b.inputs['Emission Strength'])
    return m
SHOW = show_material()

# ---------------------------------------------------------------- your ship, in four layers that switch on with power
def pod(x, y0, y1, r, z=0, body='white', tip='blue', **k):
    """Cannon pod along Y from the nose y0 to the tail y1."""
    L = y0 - y1
    hull([(y0 - L * .1, r * .5, r * .5, r * .5, z), (y0 - L * .3, r, r, r * .9, z), (y1 + L * .2, r, r, r * .9, z), (y1, r * .6, r * .6, r * .6, z)], body, n=10, p=2, mirror=True, loc=(x, 0, 0), **k)
    hull([(y0, .012, .012, .012, z), (y0 - L * .09, r * .46, r * .46, r * .46, z), (y0 - L * .12, r * .56, r * .56, r * .56, z)], tip, n=10, p=2, mirror=True, loc=(x, 0, 0))
    tube((x, y0 - L * .02, z), (x, y0 + .16, z), .035, 'black', n=8, mirror=True, bevel=0)

def jet(x, y, z=0.02, r=.15):
    cyl(r * .88, r, .16, 'iron', n=12, axis='y', loc=(x, y - .06, z), mirror=True)
    lathe([(0, -.85), (r * .8, -.12), (r * .7, 0)], 'jet', n=10, axis='y', loc=(x, y - .1, z), mirror=True, bevel=0)

def player_1():
    hull([(2.0, .06, .06, .05), (1.5, .17, .15, .1), (0.7, .28, .24, .14), (-0.3, .36, .27, .16), (-1.2, .34, .22, .15), (-1.6, .22, .15, .12)], 'white', n=16, p=2.5)
    hull([(2.22, .012, .012, .012), (2.02, .058, .058, .05), (1.94, .085, .08, .062)], 'blue', n=16, p=2.5)
    sphere(1, 'glass', scale=(.17, .52, .15), loc=(0, .5, .2))
    hull([(1.05, .2, .03, .0, .25), (.5, .23, .03, .0, .3), (-.1, .2, .03, .0, .31)], 'pblue', n=8, p=2)                       # canopy frame
    prism([(.26, .5), (1.12, -.72), (1.12, -1.12), (.26, -1.2)], -.03, .07, 'white', mirror=True, bevel=.03)                     # wings
    prism([(.98, -.5), (1.16, -.76), (1.16, -1.14), (.98, -1.16)], -.045, .085, 'blue', mirror=True, bevel=.02)
    prism([(.3, .42), (.5, .14), (.5, -.1), (.3, .0)], -.04, .08, 'blue', mirror=True, bevel=.02)                                # wing root flash
    pod(.72, .8, -.45, .12)
    hull([(-.2, .06, .06, .06, .03), (-.5, .2, .2, .16, .03), (-1.45, .21, .2, .17, .03), (-1.7, .17, .16, .14, .03)], 'pblue', n=12, p=2.4, mirror=True, loc=(.45, 0, 0))   # engines
    box(.3, .06, .2, 'black', loc=(.45, -.42, .05), mirror=True, bevel=.02)                                                       # intakes
    jet(.45, -1.72)
    fin([(-.8, .12), (-1.38, .58), (-1.62, .58), (-1.5, .12)], .45, .05, 'blue', mirror=True, bevel=.015, rot=(0, radians(14), 0))
    build('player_1')

def player_2():
    prism([(1.08, -.3), (2.0, -.92), (2.0, -1.22), (1.08, -1.2)], -.03, .06, 'pblue', mirror=True, bevel=.03)
    prism([(1.86, -.82), (2.03, -.94), (2.03, -1.23), (1.86, -1.22)], -.045, .075, 'blue', mirror=True, bevel=.02)
    pod(1.5, .6, -1.24, .2)
    build('player_2')

def player_3():
    prism([(1.95, -.72), (2.62, -1.22), (2.62, -1.5), (1.95, -1.34)], -.03, .05, 'white', mirror=True, bevel=.025)
    fin([(-.7, .05), (-1.3, .68), (-1.52, .68), (-1.42, .05)], 1.5, .07, 'blue', mirror=True, bevel=.02, rot=(0, radians(-8), 0))
    pod(2.35, 0, -1.6, .17)
    jet(1.5, -1.3, r=.13)
    build('player_3')

def player_4():
    hull([(1.5, .1, .1, .1, .3), (1.3, .16, .16, .16, .3), (-.2, .16, .16, .16, .3), (-.1, .24, .24, .2, .3), (.9 - 1.8, .2, .2, .18, .3), (-1.0, .08, .08, .08, .3)], 'red', n=12, p=2, mirror=True, loc=(1.1, 0, 0))
    hull([(1.75, .012, .012, .012, .3), (1.52, .1, .1, .1, .3), (1.46, .12, .12, .12, .3)], 'black', n=12, p=2, mirror=True, loc=(1.1, 0, 0))
    box(.1, .7, .2, 'pblue', loc=(1.1, -.2, .12), mirror=True, bevel=.02)                                                         # pylon
    cyl(.175, .175, .1, 'white', n=12, axis='y', loc=(1.1, .9, .3), mirror=True, bevel=.01)                                        # band
    build('player_4')

# ---------------------------------------------------------------- flyers
def beetle():
    for i, (y0, y1, w, top, paint) in enumerate([(.62, -.12, .62, .34, 'shell'), (.06, -.6, .52, .29, 'shell2'), (-.42, -1.0, .38, .23, 'shell')]):
        L = y0 - y1
        hull([(y0, w * .55, top * .5, .1), (y0 - L * .3, w, top, .15), (y1 + L * .2, w * .95, top * .95, .15), (y1, w * .62, top * .7, .1)], paint, n=14, p=2.3, loc=(0, 0, -i * .015))
    hull([(1.0, .14, .08, .06), (.82, .3, .16, .1), (.55, .34, .2, .12)], 'dark', n=12, p=2.2)                                    # head
    sphere(.115, 'lime', n=10, m=6, loc=(.2, .84, .13), mirror=True)
    prism([(.1, .9), (.34, 1.28), (.22, 1.34), (.03, .96)], -.04, .04, 'wing', mirror=True, bevel=.015)                           # jaws
    prism([(.42, .2), (1.34, .9), (1.3, .56), (.5, -.3)], -.02, .07, 'shell2', mirror=True, bevel=.03)                            # scythe wings, swept forward
    prism([(.42, .22), (1.36, .93), (1.33, .78), (.47, .06)], -.035, .085, 'wing', mirror=True, bevel=.02)
    prism([(.36, -.4), (1.06, -1.2), (.98, -1.24), (.3, -.74)], -.02, .05, 'wing', mirror=True, bevel=.02)                        # hind blades
    for y in (.3, -.24, -.7): box(.07, .26, .07, 'dark', loc=(0, y, .32 - abs(y) * .1), bevel=.02)                                # spine
    sphere(.13, 'fire', n=10, m=6, loc=(0, -1.0, 0), scale=(1, .7, .8))
    build('beetle')

def rib():
    sphere(1, 'rib', n=12, m=8, scale=(.34, .32, .24))
    cyl(.085, .085, 1.2, 'dark', n=8, axis='y', bevel=0)                                                                           # the cord between vertebrae
    sphere(.115, 'cyan', n=10, m=6, loc=(0, 0, .2))
    prism([(.12, .3), (1.06, -.2), (1.06, -.34), (.12, -.02)], 0, .09, 'rib2', mirror=True, bevel=.025)
    prism([(.12, -.06), (.8, -.56), (.78, -.68), (.12, -.32)], -.04, .04, 'rib3', mirror=True, bevel=.02)
    prism([(.92, -.12), (1.08, -.2), (1.08, -.36), (.92, -.3)], -.015, .105, 'rib3', mirror=True, bevel=.02)
    build('rib')

# ---------------------------------------------------------------- guns and bases
def head():
    """Gun head. The barrels point along -Y here, which is +z in the game."""
    cyl(.95, .82, .26, 'steel', n=20, loc=(0, 0, .13))
    prism([(-.5, -.66), (.5, -.66), (.8, -.12), (.62, .62), (-.62, .62), (-.8, -.12)], .24, .66, 'gun', taper=.8, bevel=.05)
    prism([(-.34, -.1), (.34, -.1), (.4, .46), (-.4, .46)], .64, .72, 'iron', taper=.9, bevel=.025)                               # hatch
    cyl(.15, .13, .08, 'fire', n=12, loc=(0, .2, .76), bevel=0)                                                                    # sensor
    box(.13, .5, .03, 'yellow', loc=(.5, .2, .655), mirror=True, bevel=.01, rot=(0, radians(-11), 0))
    box(.9, .36, .34, 'iron', loc=(0, -.62, .42), bevel=.04)                                                                       # mantlet
    for s in (-1, 1):
        tube((s * .26, -.7, .42), (s * .26, -1.72, .42), .085, 'black', n=10, bevel=0)
        tube((s * .26, -.78, .42), (s * .26, -1.12, .42), .125, 'steel', n=10)
        tube((s * .26, -1.6, .42), (s * .26, -1.8, .42), .13, 'iron', n=10)
    build('head')

def base_plate(size):
    prism(rect(size, size, .28), 0, .44, 'steel', taper=.93, bevel=.04)
    prism(rect(size - .7, size - .7, .2), .44, .5, 'gun', taper=.97, bevel=.02)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl(.1, .1, .08, 'iron', n=8, loc=(sx * (size / 2 - .22), sy * (size / 2 - .5), .46), bevel=.01)

def turret():
    base_plate(3.1)
    cyl(1.42, 1.38, .12, 'yellow', n=16, loc=(0, 0, .55))
    cyl(1.28, 1.12, .3, 'iron', n=16, loc=(0, 0, .68))
    for i in range(4):                                                                                                             # ammo lockers and lamps in the corners
        a = pi / 4 + i * pi / 2; x, y = cos(a) * 1.72, sin(a) * 1.72
        box(.5, .5, .3, 'gun', loc=(x, y, .62), rot=(0, 0, a), bevel=.04)
        sphere(.09, 'amber', n=8, m=5, loc=(x, y, .82))
    build('turret', ground=0)

def pump():
    base_plate(3.2)
    cyl(1.22, 1.12, 1.1, 'yellow', n=20, loc=(0, 0, 1.0))                                                                          # sludge tank
    for z in (.62, 1.32): cyl(1.24, 1.24, .13, 'iron', n=20, loc=(0, 0, z), bevel=.02)
    lathe([(1.12, 1.55), (1.0, 1.72), (.62, 1.82), (.62, 1.86)], 'gun', n=20, bevel=.02)
    torus(.56, .07, 'iron', n=20, m=6, loc=(0, 0, 1.86))
    cyl(.5, .5, .05, 'lime', n=20, loc=(0, 0, 1.87), bevel=0)                                                                      # the sludge shows through the lid
    for s, h in ((1, 2.3), (-1, 1.8)):                                                                                             # stacks at the front, piped into the tank
        cyl(.32, .27, h, 'steel', n=12, loc=(s * 1.15, -1.1, h / 2 + .4))
        cyl(.34, .34, .16, 'iron', n=12, loc=(s * 1.15, -1.1, h + .34), bevel=.02)
        cyl(.34, .34, .12, 'yellow', n=12, loc=(s * 1.15, -1.1, h * .62), bevel=.02)
        tube((s * 1.15, -1.1, .8), (s * .6, -.6, .8), .16, 'steel', n=10, bevel=0)
    tube((-1.2, .2, .62), (-1.2, 1.1, .62), .34, 'rust', n=12)                                                                     # side tank
    tube((0, 1.05, .9), (0, 1.5, .9), .12, 'steel', n=8, bevel=0)
    torus(.2, .04, 'orange', n=12, m=6, loc=(0, 1.52, .9), rot=(radians(90), 0, 0))                                                # valve wheel
    build('pump', ground=0)

def wreck():
    prism(rect(3.2, 3.2, .28), 0, .24, 'burnt', taper=.95, bevel=.04)
    lathe([(1.3, .24), (1.2, .36), (.95, .3), (.9, .2)], 'black', n=11, bevel=0)
    for i in range(8):
        a = i * 0.9 + .3; r = 1.0 + (i * 37 % 10) * .06
        box(.5 + (i % 3) * .14, .22, .14 + (i % 2) * .12, 'rust' if i % 3 == 0 else 'iron', loc=(cos(a) * r, sin(a) * r, .34), rot=(i * .5, i * .37, i * 1.3), bevel=.03)
    tube((-.5, .2, .3), (.3, .75, .62), .1, 'steel', n=8, bevel=0)
    tube((.5, -.4, .3), (.1, -.9, .5), .13, 'iron', n=8, bevel=0)
    for i in range(5): sphere(.11, 'ember', n=8, m=5, loc=(cos(i * 1.4) * .5, sin(i * 1.4) * .5, .3), scale=(1, 1, .5))
    build('wreck', ground=0)

def raft():
    t = pi / 8
    prism(ngon(8, 1.5, t), -.15, .42, 'gun', taper=1.14, bevel=.04)
    prism(ngon(8, 1.76, t), .3, .44, 'black', bevel=.05)                                                                           # rubbing strake
    prism(ngon(8, 1.6, t), .44, .5, 'yellow', bevel=.02)
    prism(ngon(8, 1.34, t), .5, .66, 'iron', taper=.94, bevel=.03)
    for i in range(4):
        a = i * pi / 2; c, s = cos(a), sin(a)
        tube((c * 1.78 - s * .62, s * 1.78 + c * .62, .02), (c * 1.78 + s * .62, s * 1.78 - c * .62, .02), .24, 'steel', n=10)      # floats
        b = a + pi / 4; cyl(.06, .05, .3, 'iron', n=6, loc=(cos(b) * 1.42, sin(b) * 1.42, .62), bevel=0)
        sphere(.1, 'amber', n=8, m=5, loc=(cos(b) * 1.42, sin(b) * 1.42, .8))
    build('raft', ground=-.25)

def mine():
    sphere(.62, 'iron', n=18, m=12)
    torus(.62, .065, 'yellow', n=18, m=6)
    for i in range(10):
        d = Vector((cos(i * 2.4), sin(i * 2.4), i / 5 - .6)).normalized()
        tube(d * .56, d * .68, .14, 'black', n=8, bevel=.01)
        tube(d * .66, d * 1.0, .085, 'steel', n=8, r2=.02, bevel=0)
    sphere(.2, 'redglow', n=10, m=6, loc=(0, 0, .55))
    build('mine')

def barge():
    """Bow at +Y. The gun sits on the foredeck."""
    out = [(-1.1, -2.6), (1.1, -2.6), (1.25, 1.6), (.5, 2.9), (-.5, 2.9), (-1.25, 1.6)]; grow = lambda k: [(x * k, y * k + (.15 if k < 1 else 0) * 0) for x, y in out]
    prism(grow(.9), -.1, .5, 'gun', taper=1.11, bevel=.05)
    prism(grow(1.03), .38, .5, 'black', bevel=.04)
    prism(grow(.99), .5, .58, 'yellow', bevel=.02)
    prism(grow(.9), .56, .62, 'iron', bevel=.015)
    box(1.7, 1.2, .62, 'steel', loc=(0, -1.75, .92), bevel=.05)                                                                    # wheelhouse
    box(1.86, 1.34, .1, 'gun', loc=(0, -1.75, 1.27), bevel=.03)
    box(1.36, .06, .17, 'amber', loc=(0, -1.14, 1.0), bevel=0)
    cyl(.17, .14, .7, 'iron', n=10, loc=(.5, -2.1, 1.6)); cyl(.18, .18, .1, 'yellow', n=10, loc=(.5, -2.1, 1.7), bevel=.01)
    for x in (-.45, .45):
        for j, y in enumerate((.38, -.5)):
            cyl(.37, .37, .72, 'yellow' if j else 'orange', n=14, loc=(x, y, .98))
            for z in (.78, 1.18): cyl(.385, .385, .07, 'iron', n=14, loc=(x, y, z), bevel=.01)
    box(1.9, .1, .12, 'iron', loc=(0, .9, .68), bevel=.02); box(1.9, .1, .12, 'iron', loc=(0, -1.02, .68), bevel=.02)                # cargo rails
    cyl(.62, .66, .1, 'iron', n=14, loc=(0, 1.6, .65))                                                                             # gun ring
    for y in (.9, -.6, -2.0): torus(.2, .09, 'black', n=10, m=6, loc=(1.24, y, .3), rot=(0, radians(90), 0), mirror=True)          # tyres
    build('barge', ground=-.2)

# ---------------------------------------------------------------- pick-ups
def capsule():
    torus(.62, .11, 'ring', n=24, m=8)
    torus(.44, .03, 'pblue', n=20, m=6)
    for i in range(3):
        a = i * 2 * pi / 3
        box(.24, .3, .26, 'steel', loc=(cos(a) * .62, sin(a) * .62, 0), rot=(0, 0, a), bevel=.03)
        tube((cos(a) * .5, sin(a) * .5, 0), (cos(a) * .3, sin(a) * .3, 0), .03, 'pblue', n=6, bevel=0)
    lathe([(0, -.46), (.3, 0), (0, .46)], 'crystal', n=6, bevel=0, sharp=10)
    build('capsule')

def bomb():
    torus(.62, .11, 'bombring', n=24, m=8)
    for i in range(3):
        a = i * 2 * pi / 3 + .5
        box(.24, .3, .26, 'iron', loc=(cos(a) * .62, sin(a) * .62, 0), rot=(0, 0, a), bevel=.03)
        tube((cos(a) * .5, sin(a) * .5, 0), (cos(a) * .34, sin(a) * .34, 0), .03, 'iron', n=6, bevel=0)
    sphere(.35, 'bombred', n=16, m=10)
    torus(.35, .035, 'black', n=16, m=6, rot=(radians(90), 0, 0))
    cyl(.1, .08, .12, 'black', n=8, loc=(0, 0, .37))
    build('bomb')

# ---------------------------------------------------------------- the factory wreckage the Sludge Mother carries
G = lambda x, y, z: Vector((x, -z, y))          # a point given the way the game counts: x right, y up, z towards the player
STACKS = [(-2.9, 2.2, -1.5, -.25), (-1.2, 2.8, -2.1, -.08), (1.5, 2.75, -2, .1), (3.1, 2.1, -1.4, .28)]   # x, y, z, lean: the game puffs smoke from these
def junk():
    for x, y, z, a in STACKS:
        M = Matrix.Translation(G(x, y, z)) @ Euler((0, a, 0)).to_matrix().to_4x4()
        cyl(.62, .42, 2.6, 'gun', n=14, mat=M)
        for h, r, p in ((-.6, .6, 'iron'), (.5, .5, 'yellow'), (1.2, .5, 'iron')): cyl(r, r - .02, .18 if p == 'iron' else .3, p, n=14, mat=M @ Matrix.Translation((0, 0, h)), bevel=.02)
        cyl(.34, .34, .05, 'fire', n=12, mat=M @ Matrix.Translation((0, 0, 1.31)), bevel=0)
    for x, y, z, r in [(-3.9, 1.5, 1.1, 1), (3.8, 1.5, 1.3, -.8), (-2.4, 2.1, 2.2, .5), (2.6, 2.05, 2.1, 2), (4.6, 1, -.6, .3), (-4.7, 1, -.5, 1.4)]:   # drums
        M = Matrix.Translation(G(x, y, z)) @ Euler((0, -r, 2 * r)).to_matrix().to_4x4()
        cyl(.5, .5, 1.3, 'yellow', n=14, mat=M)
        for h in (-.4, .4): cyl(.52, .52, .09, 'iron', n=14, mat=M @ Matrix.Translation((0, 0, h)), bevel=.01)
    c = G(0, 2.55, -.9)                                                                                                            # machine housing
    box(3.6, 1.5, 1.2, 'steel', loc=c, bevel=.08, rot=(radians(-8), 0, 0))
    box(3.7, 1.0, .12, 'yellow', loc=c + Vector((0, -.1, .62)), bevel=.03, rot=(radians(-8), 0, 0))
    for sx in (-1.2, 0, 1.2): box(.7, .08, .5, 'iron', loc=c + Vector((sx, -.78, 0)), bevel=.02, rot=(radians(-8), 0, 0))            # vents towards the player
    tube(G(-2.0, 2.2, -.9), G(2.0, 2.2, -.9), .2, 'iron', n=10, bevel=0)
    tube(G(-1.9, 2.5, -1.2), G(-2.9, 2.6, -1.5), .16, 'steel', n=8, bevel=0); tube(G(1.9, 2.5, -1.2), G(3.1, 2.5, -1.4), .16, 'steel', n=8, bevel=0)
    build('junk', reach=1.4)

for f in (player_1, player_2, player_3, player_4, beetle, rib, head, turret, pump, wreck, raft, mine, barge, capsule, bomb, junk): f()

# ---------------------------------------------------------------- write the game file, the Blender file and a picture
for ob in bpy.context.view_layer.objects: ob.select_set(ob in MODELS)
out = os.path.join(ROOT, 'src', 'assets', 'models.glb')
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_apply=False, export_yup=True, export_normals=True, export_texcoords=False,
                          export_materials='NONE', export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True,
                          export_attributes=True, export_animations=False, export_cameras=False, export_lights=False)
print('wrote', out, os.path.getsize(out), 'bytes')

# lay the models out in rows so the Blender file is pleasant to open
SPOT = {'player_1': (-9, 8), 'player_2': (-9, 8), 'player_3': (-9, 8), 'player_4': (-9, 8), 'beetle': (-3, 8), 'rib': (1, 8), 'capsule': (4.5, 8), 'bomb': (7.5, 8), 'mine': (10.5, 8),
        'turret': (-9, 1.5), 'head': (-9, 1.5), 'pump': (-4, 1.5), 'wreck': (1, 1.5), 'raft': (6, 1.5), 'barge': (10.5, 0), 'junk': (0, -7)}
for ob in MODELS:
    x, y = SPOT[ob.name]; ob.location = (x, y, .7 if ob.name == 'head' else 0)
if PREVIEW:
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4; sun.rotation_euler = (radians(50), radians(8), radians(140)); COL.objects.link(sun)
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.25, .32, .42, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.1
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); COL.objects.link(cam); scene.camera = cam; cam.data.type = 'ORTHO'
    scene.render.engine = 'BLENDER_EEVEE'; scene.render.film_transparent = False; scene.view_settings.view_transform = 'Standard'
    def shot(name, centre, scale, w_px, h_px, down=62):
        t = Vector((centre[0], centre[1], 0)); e = radians(90 - down)
        cam.location = t + Vector((0, -sin(e) * 40, cos(e) * 40)); cam.rotation_euler = (e, 0, 0); cam.data.ortho_scale = scale
        scene.render.resolution_x, scene.render.resolution_y = w_px, h_px; scene.render.filepath = os.path.join(PREVIEW, name); bpy.ops.render.render(write_still=True)
    shot('all.png', (0.5, 1), 27, 1800, 1300)
    shot('air.png', (0.5, 8), 23, 1800, 520)
    shot('ground.png', (1, 1.2), 25, 1800, 620)
    shot('junk.png', (0, -5), 13, 1500, 800, down=50)
    for o in (sun, cam): bpy.data.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'sludge.blend'), compress=True)
print('done')
