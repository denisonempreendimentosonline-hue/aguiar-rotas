# Titi em 3D (Blender/Cycles, gratuito). Uso: python titi3d.py saida.png 900 30 oi|ideia|festa
# Preparar: uv venv -p 3.13 v && uv pip install -p v bpy==5.2.6 fonttools brotli  (cerca de 40 s por pose)
# PROPOSTA de 25/12/2026: ainda não substitui o Titi de loja/titi.js. Esperar o sim do Denison.
import bpy, math, sys, random
from mathutils import Vector, Matrix, Quaternion
out, W, SPP, POSE = __import__('os').path.abspath(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), (sys.argv[4] if len(sys.argv) > 4 else 'oi')
import os, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
D = tempfile.mkdtemp()+'/'
for n in ('cinzel', 'montserrat'):
    f = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fontes', n+'.woff2')); f.flavor = None
    if 'fvar' in f: f = instantiateVariableFont(f, {'wght': max(a.maxValue for a in f['fvar'].axes if a.axisTag == 'wght')})
    f.save(D+n+'.ttf')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; col = sc.collection
random.seed(4)

def lin(h):
    c = [int(h[i:i+2], 16)/255 for i in (1, 3, 5)]
    return [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def mat(n, cor, rough=.5, sss=0, coat=0, metal=0, sheen=0, emit=0, bump=0):
    m = bpy.data.materials.new(n); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']; I = b.inputs
    I['Base Color'].default_value = lin(cor); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    I['Subsurface Weight'].default_value = sss; I['Subsurface Radius'].default_value = (.12, .06, .04)
    I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .06; I['Sheen Weight'].default_value = sheen
    if emit: I['Emission Color'].default_value = lin(cor); I['Emission Strength'].default_value = emit
    if bump:
        t = m.node_tree; nz = t.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = bump; nz.inputs['Detail'].default_value = 6
        bp = t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .18; bp.inputs['Distance'].default_value = .02
        tc = t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'], nz.inputs['Vector'])
        t.links.new(nz.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], I['Normal'])
    return m
NAVY = mat('navy', '#0a3790', .6, sheen=.08); NAVY2 = mat('navy2', '#2f74e6', .55, sheen=.08)
BRANCO = mat('branco', '#fffdf8', .6, sss=.1); OURO = mat('bico', '#f59a0c', .3, sss=.12, coat=.5)
PE = mat('pe', '#f08c0a', .4, sss=.12, coat=.2); BONE = mat('bone', '#1a5bdc', .75, sheen=.1, bump=160)
ABA = mat('aba', '#0c3f9c', .4, coat=.25); METAL = mat('metal', '#f7b52a', .3, metal=.45, coat=.6)
TINTA = mat('tinta', '#061a5c', .4); PAPEL = mat('papel', '#b9743a', .8, bump=45); FITA = mat('fita', '#f2ae22', .3, coat=.5)
ESC = mat('esclera', '#ffffff', .12, coat=1); IRIS = mat('iris', '#7a3c08', .2, coat=1); PUP = mat('pupila', '#050a18', .08, coat=1)
PELO = mat('pelo', '#ffffff', .7, emit=.04)
LUZ = mat('luz', '#ffffff', .3, emit=2.5); BOCA = mat('boca', '#7a1e2b', .5); LING = mat('lingua', '#e8697a', .4, sss=.2)

def add(o, m=None, smooth=True, sub=0):
    col.objects.link(o) if o.name not in col.objects else None
    if m: o.data.materials.append(m)
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
    if sub:
        s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = sub
    return o
def esfera(n, loc, sc_, m, rot=(0, 0, 0), seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg//2, location=loc, rotation=rot)
    o = bpy.context.object; o.name = n; o.scale = sc_; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def tubo(n, secoes, m, seg=32, sub=1):
    """secoes: (centro, eixo_x, eixo_y, raio_x, raio_y)"""
    v, f = [], []
    for c, ex, ey, rx, ry in secoes:
        for i in range(seg):
            a = i/seg*math.tau; v.append(Vector(c)+Vector(ex)*rx*math.cos(a)+Vector(ey)*ry*math.sin(a))
    k = len(secoes)
    for s in range(k-1):
        for i in range(seg):
            j = (i+1) % seg; f.append((s*seg+i, s*seg+j, (s+1)*seg+j, (s+1)*seg+i))
    f += [tuple(range(seg))[::-1], tuple((k-1)*seg+i for i in range(seg))]
    me = bpy.data.meshes.new(n); me.from_pydata(v, [], f); me.update()
    o = bpy.data.objects.new(n, me); add(o, m, sub=sub)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
    return o
def texto(t, fonte, tam, loc, rot, m, ext=.008):
    c = bpy.data.curves.new(t, 'FONT'); c.body = t; c.font = bpy.data.fonts.load(D+fonte); c.size = tam
    c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = ext; c.bevel_depth = .002
    o = bpy.data.objects.new(t, c); o.location = loc; o.rotation_euler = rot; col.objects.link(o); c.materials.append(m); return o
def penugem(o, m_i, qtd, comp, raio, peso, filhos=12, para_baixo=.0):
    """peso(co) -> 0..1 densidade e comprimento"""
    g = o.vertex_groups.new(name='d')
    for v in o.data.vertices: g.add([v.index], max(0, min(1, peso(o.matrix_world @ v.co))), 'REPLACE')
    md = o.modifiers.new('pelo', 'PARTICLE_SYSTEM'); ps = md.particle_system; st = ps.settings
    st.type = 'HAIR'; st.count = qtd; st.hair_step = 4; st.hair_length = comp
    st.normal_factor = .012; st.object_align_factor = (0, .004, -para_baixo); st.factor_random = .003
    st.child_type = 'INTERPOLATED'; st.rendered_child_count = filhos; st.child_percent = 1
    st.clump_factor = .55; st.roughness_1 = .012; st.roughness_endpoint = .02; st.child_length = 1
    st.root_radius = raio; st.tip_radius = raio*.15; st.radius_scale = 1; st.material = m_i
    st.use_modifier_stack = True
    ps.vertex_group_density = 'd'; ps.vertex_group_length = 'd'

bpy.context.view_layer.update()
def rampa(x, a, b): return max(0, min(1, (x-a)/(b-a)))
# ---------- corpo ----------
corpo = esfera('corpo', (0, 0, 1.18), (.80, .70, .98), NAVY, seg=64)
corpo.data.materials.append(BRANCO)
bpy.context.view_layer.update()
def barriga(p): return (p.x/.56)**2+((p.z-1.12)/.80)**2 < 1 and p.y < -.1
for p in corpo.data.polygons:
    if barriga(corpo.matrix_world @ p.center): p.material_index = 1
penugem(corpo, 1, 5200, .10, .010, lambda p: 0 if barriga(p) else 1, para_baixo=.010)
ven = esfera('ventre', (0, 0, 1.18), (.80, .70, .98), BRANCO, seg=64); ven.scale = (.795, .695, .975)
bpy.context.view_layer.update()
ven.data.materials.append(PELO)
penugem(ven, 2, 5200, .11, .010, lambda p: 1 if barriga(p) else 0, para_baixo=.012)
# ---------- cabeça ----------
HZ = 2.55
cab = esfera('cabeca', (0, -.04, HZ), (.86, .78, .78), BRANCO, seg=96)
bpy.context.view_layer.update()
def face(p):
    if p.z > HZ+.42: return 0
    d = 1
    for sx in (-1, 1):
        d = min(d, rampa(math.hypot((p.x-sx*.34)/.27, (p.z-HZ-.04)/.33) if p.y < 0 else 9, .95, 1.5))
    d = min(d, rampa(math.hypot(p.x/.25, (p.z-HZ+.22)/.22) if p.y < 0 else 9, .9, 1.5))
    return .25+.75*d if d > .02 else 0
cab.data.materials.append(PELO)
penugem(cab, 2, 9000, .13, .009, face, filhos=14, para_baixo=.013)
# gola: tufos de penas brancas
for k in range(2):
    n = 17
    for i in range(n):
        a = (i+.5*k)/n*math.tau; r = .56+.05*k; x, y = math.sin(a)*r*1.12, -math.cos(a)*r
        o = esfera('gola', (x, y, 1.98-.09*k), (.13, .055, .24), BRANCO, rot=(math.radians(28), 0, a), seg=20)
# olhos
for sx in (-1, 1):
    c = Vector((sx*.335, -.60, HZ+.05)); q = Vector((sx*.16, -1, .0)).normalized()
    rot = q.to_track_quat('-Y', 'Z').to_euler()
    esfera('olho', c, (.215, .16, .265), PUP, rot)
    f = lambda dx, dz, prof: c+Matrix.Rotation(rot.z, 3, 'Z') @ Vector((dx, -prof, dz))
    olhar = -sx*.035
    esfera('iris', f(olhar*.4, -.03, .080), (.172, .092, .205), IRIS, rot)
    esfera('pup', f(olhar*.4, .0, .108), (.138, .076, .172), PUP, rot)
    esfera('b1', f(olhar+.05, .075, .178), (.058, .018, .068), LUZ, rot, 24)
    esfera('b2', f(olhar-.05, -.075, .178), (.028, .012, .032), LUZ, rot, 24)
    # sobrancelha de penas (ar de águia, mas simpática)
    alto = .05 if POSE != 'oi' else .02
    for j in range(6):
        t = j/5; esfera('sob', (sx*(.15+.40*t), -.77+.14*t*t, HZ+.345+alto+.045*math.sin(t*math.pi)-.10*t), (.085, .05, .042), BRANCO, (0, sx*(-.05+.75*t), sx*.35*t), 20)
# bico em gancho
def bico(n, pts, m):
    s = []
    for i, (y, z, rx, rz) in enumerate(pts):
        a = pts[max(0, i-1)]; b = pts[min(len(pts)-1, i+1)]; t = Vector((0, b[0]-a[0], b[1]-a[1])).normalized()
        s.append(((0, y, z), (1, 0, 0), t.cross(Vector((1, 0, 0))), rx, rz))
    return tubo(n, s, m, 32, 2)
BZ = HZ-.17
bico('bicoS', [(-.62, BZ+.06, .20, .13), (-.76, BZ+.065, .195, .135), (-.90, BZ+.05, .165, .125), (-1.02, BZ, .125, .105), (-1.10, BZ-.08, .08, .075), (-1.125, BZ-.17, .04, .04), (-1.115, BZ-.215, .012, .012)], OURO)
ab = {'ideia': -.035, 'oi': .075, 'festa': .11}[POSE]
bico('boca', [(-.62, BZ-.06, .15, .06), (-.80, BZ-.07-ab*.4, .14, .06), (-.95, BZ-.09-ab*.7, .09, .045)], BOCA)
bico('ling', [(-.70, BZ-.08-ab*.3, .08, .03), (-.85, BZ-.085-ab*.5, .08, .035), (-.96, BZ-.09-ab*.8, .04, .025)], LING)
bico('bicoI', [(-.60, BZ-.12, .15, .05), (-.76, BZ-.135-ab*.6, .145, .05), (-.90, BZ-.145-ab, .11, .042), (-.99, BZ-.14-ab*1.1, .05, .025)], OURO)
for sx in (-1, 1):
    for j in range(5):
        t = j/4; esfera('canto', (sx*(.165+.085*t), -.735+.055*t, BZ-.045+.075*t*t), (.028*(1-.55*t), .03, .026*(1-.5*t)), OURO, seg=16)
for sx in (-1, 1): esfera('narina', (sx*.105, -.865, BZ+.135), (.022, .035, .012), BOCA, (0, sx*.6, 0), 16)
# ---------- boné ----------
bz = HZ+.36
def perfil():
    s = []
    for r, z in [(.80, 0), (.845, .07), (.86, .17), (.80, .32), (.64, .44), (.40, .515), (.14, .545), (.02, .55)]:
        s.append(((0, .0, z), (1, 0, 0), (0, 1, 0), r, r*.93))
    return s
bn = tubo('bone', perfil(), BONE, 64, 2)
fx = tubo('faixa', [((0, 0, z), (1, 0, 0), (0, 1, 0), r, r*.93) for r, z in [(.80, -.01), (.835, 0), (.84, .06), (.845, .11), (.80, .12)]], ABA, 64, 1)
bt = esfera('botao', (0, 0, .555), (.06, .06, .03), ABA, seg=24)
# aba curva
v, fc = [], []; nu, nv = 25, 9
for lado in (0, 1):
    for i in range(nu):
        a = math.radians(-74+148*i/(nu-1))
        for j in range(nv):
            t = j/(nv-1); r = .79+.40*t*math.cos(a*.98)**.6
            x = math.sin(a)*r; y = -math.cos(a)*(.735+.46*t); z = .035-.13*t**1.5-.17*(x/.8)**2*(.35+.65*t) - .028*lado
            v.append((x, y, z))
for lado in (0, 1):
    for i in range(nu-1):
        for j in range(nv-1):
            b = lado*nu*nv+i*nv+j; q = (b, b+1, b+nv+1, b+nv); fc.append(q if lado else q[::-1])
def ij(l, i, j): return l*nu*nv+i*nv+j
for i in range(nu-1):
    fc.append((ij(0, i, nv-1), ij(0, i+1, nv-1), ij(1, i+1, nv-1), ij(1, i, nv-1)))
me = bpy.data.meshes.new('aba'); me.from_pydata(v, [], fc); aba = add(bpy.data.objects.new('aba', me), ABA, sub=2)
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.165, depth=.05, location=(0, -.79, .235), rotation=(math.radians(76), 0, 0))
md = bpy.context.object; md.data.materials.append(METAL); bb = md.modifiers.new('b', 'BEVEL'); bb.width = .015; bb.segments = 4; bpy.ops.object.shade_smooth()
ta = texto('A', 'cinzel.ttf', .25, (0, -.822, .238), (math.radians(76), 0, 0), TINTA, .006)
piv = bpy.data.objects.new('piv', None); col.objects.link(piv)
for o in (bn, fx, bt, aba, md, ta): o.parent = piv
piv.location = (0, -.01, bz); piv.rotation_euler = (math.radians(-11), math.radians(3), 0)
# ---------- asas ----------
def pena(base, dir_, normal, comp, larg, m, curva=.08):
    d = Vector(dir_).normalized(); nn = Vector(normal); nn = (nn-d*nn.dot(d)).normalized(); lado = d.cross(nn)
    s = []
    for i in range(9):
        t = i/8; w = larg*(math.sin(math.pi*min(1, t*.86+.14))**.6 if t < 1 else 0)*(1 if t < 1 else 0)+.004
        s.append((Vector(base)+d*comp*t+nn*curva*comp*(t*t), lado, nn, w, max(.004, w*.24)))
    return tubo('pena', s, m, 20, 1)
def asa(ombro, sx, ang0, ang1, comp, normal=(0, -1, 0), n=7, camada=True):
    """leque de penas no plano frontal; angulos medidos do eixo +x*sx, subindo"""
    for c in range(2 if camada else 1):
        for i in range(n):
            t = i/(n-1); a = math.radians(ang0+(ang1-ang0)*t); d = Vector((sx*math.cos(a), -.10, math.sin(a)))
            L = comp*(.72+.28*math.sin(math.pi*(.25+.6*(1-t))))*(1 if c == 0 else .60)
            b = Vector(ombro)+Vector((0, .03*i*.5-.075*c, 0))
            pena(b, d, normal, L, .125 if c == 0 else .115, NAVY if c == 0 else NAVY2, -.06)
def braco(pts, raios, m=NAVY):
    s = []
    for i, p in enumerate(pts):
        a = Vector(pts[max(0, i-1)]); b = Vector(pts[min(len(pts)-1, i+1)]); t = (b-a).normalized()
        ex = t.cross(Vector((0, 1, 0))).normalized(); ey = ex.cross(t); s.append((p, ex, ey, raios[i], raios[i]*.8))
    return tubo('braco', s, m, 28, 2)
def asa_erguida(sx, z0=1.72):
    o = (sx*.62, -.02, z0); c = (sx*1.02, -.12, z0+.18)
    braco([(sx*.45, 0, z0-.06), o, (sx*.85, -.08, z0+.07), c, (sx*1.12, -.13, z0+.30)], [.2, .21, .17, .13, .05])
    asa(c, sx, 8, 96, .92)
def asa_segura():
    braco([(-.55, 0, 1.70), (-.82, -.16, 1.52), (-.92, -.48, 1.22), (-.80, -.82, 1.02)], [.17, .19, .16, .08])
    for i in range(4):
        pena((-.86, -.80-.012*i, 1.20-.125*i), (1, -.20, .10-.13*i), (0, -1, 0), .50-.035*i, .085, NAVY2 if i % 2 else NAVY, -.05)
if POSE == 'festa': asa_erguida(1); asa_erguida(-1)
else: asa_erguida(1); asa_segura()
# cauda
for i in range(5): pena((0, .5, .62), ((i-2)*.42, .9, -.42), (0, .3, 1), .75, .15, NAVY, 0)
# ---------- caixa ----------
def caixa(loc, rot):
    p = bpy.data.objects.new('cx', None); col.objects.link(p); os = []
    def cubo(l, s, m, b=.018):
        bpy.ops.mesh.primitive_cube_add(size=1, location=l); o = bpy.context.object; o.scale = s; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(m); k = o.modifiers.new('b', 'BEVEL'); k.width = b; k.segments = 3; bpy.ops.object.shade_smooth(); os.append(o)
    cubo((0, 0, 0), (.98, .52, .72), PAPEL)
    cubo((0, 0, .355), (1.0, .54, .02), PAPEL, .008)
    cubo((0, 0, 0), (.20, .528, .742), FITA, .01)
    os.append(texto('AGUIAR', 'montserrat.ttf', .135, (0, -.268, -.02), (math.radians(90), math.radians(-90), 0), TINTA, .002))
    for o in os: o.parent = p
    p.location = loc; p.rotation_euler = rot
if POSE == 'festa': caixa((1.35, -.25, .38), (0, 0, math.radians(-16)))
else: caixa((-.20, -.98, 1.0), (0, math.radians(5), math.radians(-7)))
# ---------- pés ----------
for sx in (-1, 1):
    x = sx*.33
    tubo('perna', [((x, 0, z), (1, 0, 0), (0, 1, 0), r, r) for z, r in [(.42, .10), (.25, .085), (.10, .10)]], PE, 24, 1)
    for a in (-34, 0, 34):
        r = math.radians(a); d = Vector((math.sin(r), -math.cos(r), 0))
        for t, s in [(.0, .105), (.10, .10), (.20, .098), (.30, .092), (.38, .08)]:
            esfera('dedo', Vector((x, -.05, .085))+d*t, (s, s, .08), PE, seg=24)
        esfera('unha', Vector((x, -.05, .07))+d*.47, (.04, .075, .042), TINTA, (0, 0, r), 20)
# ---------- acessórios de pose ----------
if POSE == 'ideia':
    vd = mat('vidro', '#ffd766', .1, coat=1, emit=1.6); c = Vector((1.30, -.25, 3.12))
    esfera('lamp', c, (.24, .24, .27), vd); tubo('rosca', [(c+Vector((0, 0, z)), (1, 0, 0), (0, 1, 0), r, r) for z, r in [(-.20, .15), (-.28, .12), (-.31, .125), (-.34, .11), (-.37, .12), (-.41, .07)]], mat('aco', '#c9ced8', .25, metal=1), 32, 1)
if POSE == 'festa':
    cs = [mat('cf'+h, h, .4) for h in ('#efb73e', '#7be0a6', '#ff7a90', '#ffffff')]
    for i in range(26):
        x = random.uniform(-1.9, 1.9); z = random.uniform(2.2, 4.1)
        if abs(x) < 1.0 and z < 3.6: continue
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, random.uniform(-.6, .6), z), rotation=[random.uniform(0, 6) for _ in range(3)]); o = bpy.context.object; o.scale = (.10, .10, .015); o.data.materials.append(cs[i % 4])
# ---------- chão que só recebe sombra ----------
bpy.ops.mesh.primitive_plane_add(size=30); ch = bpy.context.object; ch.is_shadow_catcher = True
# ---------- luz ----------
def area(loc, alvo, e, tam, cor):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = tam; l.color = lin(cor)[:3]
    o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (Vector(alvo)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(o)
area((-3.2, -4.6, 5.6), (0, 0, 1.9), 430, 2.6, '#fff4e2')
area((0, -7, 1.6), (0, 0, 2.3), 170, 3.0, '#ffffff')
area((4.5, -3.6, 2.6), (0, 0, 1.6), 130, 3.5, '#cfe0ff')
area((3.2, 3.4, 4.6), (0, 0, 2.0), 520, 2.0, '#7fb0ff')
area((-3.6, 2.8, 3.4), (0, 0, 2.0), 300, 2.0, '#ffe2a8')
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('#b9cdf5'); w.node_tree.nodes['Background'].inputs[1].default_value = .45
# ---------- câmera ----------
cam = bpy.data.cameras.new('c'); cam.lens = 78; co = bpy.data.objects.new('c', cam); col.objects.link(co)
alvo = Vector((.20, 0, 1.74)); co.location = (-1.3, -10.6, 2.35); co.rotation_euler = (alvo-co.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = True; cy.use_adaptive_sampling = True
cy.max_bounces = 6; cy.film_transparent_glass = False
sc.render.film_transparent = True; sc.render.resolution_x = W; sc.render.resolution_y = int(W*1.08); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard';
sc.view_settings.exposure = -.60
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = out
bpy.ops.render.render(write_still=True)
