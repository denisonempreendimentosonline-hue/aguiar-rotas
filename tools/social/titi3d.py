# Titi em 3D (Blender/Cycles, gratuito): o Titi OFICIAL, aprovado pelo Denison em 25/12/2026.
# Uso: python titi3d.py saida.png 900 30 oi|ideia|festa|triste|susto|desconfiado|amor
# Preparar: uv venv -p 3.13 v && uv pip install -p v bpy==5.2.6 fonttools brotli  (cerca de 40 s por pose)
# As artes usam os recortes de midia/titi3d/recorte/; a loja usa loja/titi/*.webp.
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
NAVY = mat('navy', '#00408f', .6, sheen=.08); NAVY2 = mat('navy2', '#2f74e6', .55, sheen=.08)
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


NAVY3 = mat('navy3', '#0350a8', .55, sheen=.08); AZUL = mat('azul', '#1080e8', .5, sheen=.08)
GARRA = mat('garra', '#141a2c', .25, coat=.6); MEL = mat('mel', '#f0a11a', .15, coat=1); BR2 = mat('br2', '#e9eef8', .6, sss=.1)
Z = Vector((0, 0, 1))
def suave(t): t = max(0, min(1, t)); return t*t*(3-2*t)
_m = {}
def malha_pena(m, ponta, curva, cava):
    k = (m.name, ponta, curva, cava)
    if k in _m: return _m[k]
    nt, ns = 16, 9; v, f = [], []
    for i in range(nt):
        t = i/(nt-1)
        if ponta == 'r': w = (.45+.55*suave(t/.55))*(1 if t < .72 else math.sqrt(max(0, 1-((t-.72)/.28)**2)))
        else: w = (.55+.45*suave(t/.4))*(1 if t < .42 else 1-((t-.42)/.58)**1.7)
        w = max(w, .015)
        for j in range(ns):
            u = -1+2*j/(ns-1); q = .035*math.exp(-(u/.16)**2)*(1-t)
            v.append((u*w, t, -cava*u*u*w+q+curva*t*t))
    for i in range(nt-1):
        for j in range(ns-1): a = i*ns+j; f.append((a, a+1, a+ns+1, a+ns))
    me = bpy.data.meshes.new('pena'); me.from_pydata(v, [], f); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    _m[k] = me; return me
def pena(base, d, n, comp, larg, m, ponta='r', curva=0., cava=.35):
    d = Vector(d).normalized(); n = Vector(n); n = (n-d*n.dot(d)).normalized(); l = d.cross(n)
    o = bpy.data.objects.new('pena', malha_pena(m, ponta, curva, cava)); col.objects.link(o)
    M = Matrix((l*larg, d*comp, n*larg)).transposed().to_4x4(); M.translation = Vector(base); o.matrix_world = M
    k = o.modifiers.new('e', 'SOLIDIFY'); k.thickness = .10; k.offset = -1
    b = o.modifiers.new('s', 'SUBSURF'); b.levels = b.render_levels = 1
    return o
def massa(n, bolas, m, voxel=.035, it=10):
    os = [esfera(n, l, e, m, r, 32) for l, e, r in bolas]
    bpy.ops.object.select_all(action='DESELECT')
    for o in os: o.select_set(True)
    bpy.context.view_layer.objects.active = os[0]; bpy.ops.object.join(); o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    k = o.modifiers.new('k', 'SMOOTH'); k.factor = .6; k.iterations = it
    for x in ('r', 'k'): bpy.ops.object.modifier_apply(modifier=x)
    bpy.ops.object.shade_smooth(); return o
def superficie(o, org, d):
    ok, p, n, _ = o.ray_cast(org, d); return (p, n) if ok else None
def escamas(o, eixo, z0, z1, linhas, qtd, comp, larg, mats, ponta='r', abre=.16, filtro=None):
    """fileiras de penas de baixo para cima, cada uma cobrindo a de baixo"""
    for r in range(linhas):
        z = z0+(z1-z0)*r/(linhas-1)
        for i in range(qtd):
            a = (i+.5*(r % 2))/qtd*math.tau; dr = Vector((math.sin(a), -math.cos(a), 0))
            h = superficie(o, Vector((eixo[0], eixo[1], z))+dr*3, -dr)
            if not h: continue
            p, n = h
            if filtro and not filtro(p, dr): continue
            t = (-Z+n*n.z); t = t.normalized() if t.length > .05 else dr
            pena(p+n*(.016+.022*(i % 2)), t+n*abre, n, comp*random.uniform(.94, 1.06), larg, mats[(r+i) % len(mats)], ponta, -.05, .22)
# ---------- corpo em V, sem barriga branca ----------
corpo = massa('corpo', [((0, -.02, 1.74), (.82, .60, .54), (0, 0, 0)), ((0, -.16, 1.76), (.60, .54, .46), (0, 0, 0)), ((0, .0, 1.38), (.60, .50, .50), (0, 0, 0)), ((0, .02, 1.10), (.50, .43, .48), (0, 0, 0)), ((.24, 0, .98), (.32, .38, .36), (0, 0, 0)), ((-.24, 0, .98), (.32, .38, .36), (0, 0, 0)),
    ((.52, .02, 1.92), (.30, .32, .32), (0, 0, 0)), ((-.52, .02, 1.92), (.30, .32, .32), (0, 0, 0)), ((0, 0, 2.15), (.40, .38, .40), (0, 0, 0))], NAVY)
escamas(corpo, (0, 0), .74, 1.78, 10, 20, .25, .112, [NAVY, NAVY3], abre=.26)
# coxas "de calça", típicas de águia
for sx in (-1, 1):
    cx_ = massa('coxa', [((sx*.33, -.04, .82), (.29, .32, .34), (0, 0, 0)), ((sx*.35, -.05, .58), (.20, .21, .26), (0, 0, 0))], NAVY)
    escamas(cx_, (sx*.34, -.045), .46, .84, 5, 11, .20, .100, [NAVY3, NAVY], abre=.24)
# cauda branca em leque
for k, (n_, L) in enumerate([(9, 1.12), (8, .80)]):
    for i in range(n_):
        a = math.radians(-58+116*i/(n_-1)); pena((math.sin(a)*.12, .42-.03*k+.004*i, 1.05), (math.sin(a), .42, -math.cos(a)*.86), (0, -1, -.35), L, .155, BRANCO if k == 0 else BR2, 'r', .05, .2)
# ---------- pés com garras ----------
def dedo(o, a, L, r):
    d = Vector((math.sin(a), -math.cos(a), 0)); l = Vector((math.cos(a), math.sin(a), 0)); s = []
    for i in range(9):
        t = i/8; z = .10+.075*math.sin(t*math.pi*.9)-.02*t; g = r*(1.05-.28*t)*(1+.10*math.cos(t*math.pi*6))
        s.append((o+d*L*t+Z*(z-.02), l, Z, g, g*.86))
    tubo('dedo', s, PE, 20, 1); b = o+d*L+Z*.075; q = []
    for i in range(7):
        t = i/6; an = math.radians(12-88*t); 
        if i: b = b+(d*math.cos(an)+Z*math.sin(an))*.042
        tg = d*math.cos(an)+Z*math.sin(an); up = tg.cross(l); q.append((b+Z*.012, l, up, .062*(1-t)**.8+.004, .066*(1-t)**.8+.004))
    tubo('garra', q, GARRA, 16, 1)
for sx in (-1, 1):
    o = Vector((sx*.35, -.10, 0))
    tubo('perna', [((sx*.35, -.05, z), (1, 0, 0), (0, 1, 0), r, r) for z, r in [(.62, .13), (.45, .115), (.28, .105), (.14, .125), (.06, .11)]], PE, 24, 1)
    for a in (-38, 0, 38): dedo(o, math.radians(a+sx*10), .34, .098)
    dedo(o+Vector((0, .08, 0)), math.radians(180), .16, .085)
# ---------- asas ----------
def dirp(sx, g, y=-.05): a = math.radians(g); return Vector((sx*math.cos(a), y, math.sin(a)))
def interp(P, t):
    t *= len(P)-1; i = min(int(t), len(P)-2); return Vector(P[i]).lerp(Vector(P[i+1]), t-i)
def asa_aberta(sx):
    om, co, pu, po = (sx*.52, .02, 1.98), (sx*.98, .10, 2.06), (sx*1.32, .06, 2.50), (sx*1.45, .05, 2.78)
    osso = [om, co, pu, po]; N = (0, -1, 0)
    # remiges: das secundárias (perto do corpo) às primárias (ponta)
    n = 15
    for i in range(n):
        t = i/(n-1); b = interp(osso, .10+.88*t); g = -72+150*suave(t*.98)**.95; L = .62+.62*math.sin(math.pi*(.12+.62*t))
        pena(b+Vector((0, .10-.006*i, 0)), dirp(sx, g), N, L, .150-.02*t, NAVY if i % 2 else NAVY3, 'r', .0, .18)
    for (cam, comp, larg, m, y, q, a0, a1) in [(1, .56, .125, AZUL, .035, 14, -74, 78), (2, .34, .105, NAVY3, -.035, 13, -76, 84), (3, .22, .092, AZUL, -.095, 12, -78, 92)]:
        for i in range(q):
            t = i/(q-1); b = interp(osso, .04+.94*t); g = a0+(a1-a0)*suave(t)
            pena(b+Vector((0, y-.004*i, 0))-dirp(sx, g)*.05, dirp(sx, g), N, comp*(.85+.25*math.sin(math.pi*t)), larg, m, 'r', .06, .30)
    s = []
    for i in range(12):
        t = i/11; p = interp(osso, t); tg = (interp(osso, min(1, t+.05))-interp(osso, max(0, t-.05))).normalized(); ex = tg.cross(Vector((0, 1, 0))).normalized()
        r = .20*(1-t)+.07; s.append((p+Vector((0, -.03, 0)), ex, ex.cross(tg), r, r*.75))
    tubo('osso', s, NAVY3, 24, 2)
def asa_fechada(sx):
    """asa recolhida ao lado do corpo, como águia pousada"""
    for i in range(5):  # pontas longas atrás
        t = i/4; pena((sx*(.80-.02*i), .02+.10*i, 1.30), (-sx*.12, .16, -1), (sx, -.35+.2*i, .1), .74-.05*i, .125, NAVY if i % 2 else NAVY3, 'r', -.04, .25)
    a = massa('asaf', [((sx*.72, .02, 1.94), (.22, .29, .25), (0, 0, 0)), ((sx*.80, .06, 1.66), (.17, .30, .34), (0, 0, 0)), ((sx*.80, .10, 1.36), (.12, .25, .30), (0, 0, 0))], NAVY3)
    escamas(a, (sx*.79, .07), 1.22, 1.50, 3, 11, .34, .115, [NAVY, NAVY3], abre=.12)
    escamas(a, (sx*.79, .07), 1.58, 1.74, 2, 12, .26, .105, [AZUL], abre=.14)
    escamas(a, (sx*.76, .05), 1.83, 2.06, 3, 12, .20, .095, [NAVY3, NAVY], abre=.16)
if POSE in ('festa', 'susto'): asa_aberta(1); asa_aberta(-1)
elif POSE in ('triste', 'desconfiado', 'amor'): asa_fechada(1); asa_fechada(-1)
else: asa_aberta(1); asa_fechada(-1)
# ---------- cabeça (montada na origem e girada para o bico aparecer) ----------
antes = set(bpy.data.objects); HZ = 0
# ---------- expressão de cada pose ----------
# baixo/cima = pálpebras (altura no meio, altura nos cantos; -1 a 1, None = sem); sob = sobrancelha (sobe no meio do rosto, sobe na ponta, arco)
# olhar = desvio da pupila; pup = tamanho; ab = bico aberto; boch = bochecha
FESTA = dict(arco=True, baixo=None, cima=None, sob=(.10, -.05, .05), olhar=(0, 0), pup=1, ab=.24, boch=.04)
EXP = {'oi': dict(baixo=(-.34, -.80), cima=None, sob=(.055, -.05, .03), olhar=(0, .01), pup=1.08, ab=.11, boch=.03),
       'ideia': dict(baixo=None, cima=None, sob=(.10, -.03, .045), olhar=(-.035, .045), pup=1, ab=.07, boch=0),
       'festa': FESTA,
       'triste': dict(baixo=None, cima=None, sob=(.13, -.16, -.01), olhar=(0, -.02), pup=1.06, ab=.03, boch=0, lagrima=True),
       'susto': dict(baixo=None, cima=None, sob=(.12, .03, .05), olhar=(0, 0), pup=.62, ab=.26, boch=0),
       'desconfiado': dict(baixo=(-.45, -.62), cima=(.16, .16), sob=(-.03, -.03, .0), olhar=(.05, -.01), pup=.95, ab=.01, boch=0),
       'amor': dict(coracao=True, baixo=None, cima=None, sob=(.10, -.04, .05), olhar=(0, 0), pup=1, ab=.20, boch=.03)}[POSE]
cab = massa('cabeca', [*([((sx*.335, -.36, -.20+EXP['boch']), (.215, .22+EXP['boch'], .165), (0, 0, 0)) for sx in (-1, 1)] if EXP['boch'] else []), ((0, .04, .04), (.60, .62, .56), (0, 0, 0)), ((0, -.34, -.06), (.36, .34, .32), (0, 0, 0)), ((0, .12, -.36), (.50, .48, .40), (0, 0, 0)),
    ((.30, -.20, -.20), (.27, .30, .25), (0, 0, 0)), ((-.30, -.20, -.20), (.27, .30, .25), (0, 0, 0))], BRANCO, .03, 12)
def palpebra(f, curva, sinal):
    RX, RY, RZ = .222, .200, .242; n, k = 25, 13; v, fc, bd = [], [], []
    for i in range(n):
        u = -.985+1.97*i/(n-1); h = math.sqrt(1-u*u); lim = max(-h, min(h, curva[1]+(curva[0]-curva[1])*(1-u*u)))
        for j in range(k):
            z = sinal*h+(lim-sinal*h)*j/(k-1); v.append(f(u*RX, z*RZ, RY*math.sqrt(max(0, 1-u*u-z*z))-.01))
        bd.append(v[-1])
    for i in range(n-1):
        for j in range(k-1): a = i*k+j; fc.append((a, a+k, a+k+1, a+1))
    me = bpy.data.meshes.new('palp'); me.from_pydata(v, [], fc); me.materials.append(BRANCO); o = bpy.data.objects.new('palp', me); col.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    m = o.modifiers.new('e', 'SOLIDIFY'); m.thickness = .02; m.offset = 0
    q = []
    for i, p in enumerate(bd):
        t = (bd[min(n-1, i+1)]-bd[max(0, i-1)]).normalized(); fr = (f(0, 0, 1)-f(0, 0, 0)).normalized(); rr = (.013 if sinal < 0 else .026)*(.35+.65*math.sin(math.pi*i/(n-1)))
        q.append((p, fr, t.cross(fr), rr, rr))
    tubo('borda', q, BRANCO if sinal < 0 else GARRA, 12, 1)
# sobrancelha firme: desce para o meio
for sx in (-1, 1):
    s = []
    P = [(.09, -.625, .245), (.19, -.630, .280), (.31, -.575, .290), (.44, -.450, .285), (.55, -.27, .255), (.61, -.08, .21)]
    for i, (x, y, z) in enumerate(P):
        a = Vector(P[max(0, i-1)]); b = Vector(P[min(5, i+1)]); tg = (b-a).normalized(); ex = tg.cross(Z).normalized(); r = [.035, .066, .078, .066, .042, .012][i]
        z += EXP['sob'][0]*(1-i/5)+EXP['sob'][1]*i/5+EXP['sob'][2]*math.sin(math.pi*i/5); s.append(((sx*x*(1-.02*i), y-.02+.012*i, z), (ex.x*sx, ex.y, ex.z), (0, 0, 1), r*1.15, r*.72))
    tubo('sobr', s, BRANCO, 24, 2)
    c = Vector((sx*.272, -.452, .060)); q = Vector((sx*.60, -1, .02)).normalized(); rot = q.to_track_quat('-Y', 'Z').to_euler()
    f = lambda dx, dz, pr: c+Matrix.Rotation(rot.z, 3, 'Z') @ Vector((dx, -pr, dz))
    ox = -sx*.022+EXP['olhar'][0]; oz = EXP['olhar'][1]
    if EXP.get('coracao'):  # olhos de coração
        esfera('palp', f(0, 0, 0), (.200, .130, .205), BRANCO, rot); n = 48; v = [f(0, .0, .20)]; fc = []
        for i in range(n):
            t = math.tau*i/n; x = 16*math.sin(t)**3; z = 13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)
            v += [f(x*.0068, z*.0068+.005, .178), f(x*.0110, z*.0110+.012, .125)]
        for i in range(n): a, b = 1+2*i, 1+2*((i+1) % n); fc += [(0, a, b), (a, a+1, b+1, b)]
        me = bpy.data.meshes.new('cor'); me.from_pydata(v, [], fc); me.materials.append(mat('cor', '#e8283f', .2, coat=1)); o = bpy.data.objects.new('cor', me); col.objects.link(o)
        for p in me.polygons: p.use_smooth = True
        k = o.modifiers.new('s', 'SUBSURF'); k.levels = k.render_levels = 2; continue
    if EXP.get('arco'):  # olho fechado de quem ri: um arco limpo sobre a pálpebra branca
        esfera('palp', f(0, 0, 0), (.200, .150, .205), BRANCO, rot); q = []; n = 21
        pt = lambda u: f(sx*.022+.150*u, -.050+.125*(1-u*u), .150*math.sqrt(max(0, 1-((sx*.022+.150*u)/.200)**2-((-.050+.125*(1-u*u))/.205)**2))+.006)
        for i in range(n):
            u = -1+2*i/(n-1); t = (pt(min(1, u+.05))-pt(max(-1, u-.05))).normalized(); fr = (f(0, 0, 1)-f(0, 0, 0)).normalized(); rr = .034*(.45+.55*math.sin(math.pi*i/(n-1)))
            q.append((pt(u), fr, t.cross(fr), rr*.7, rr))
        tubo('arco', q, GARRA, 16, 2); continue
    esfera('orla', f(0, 0, -.01), (.202, .122, .222), GARRA, rot); esfera('olho', f(0, 0, .012), (.196, .134, .216), ESC, rot)
    esfera('iris', f(ox*.8, oz*.8, .052), (.160, .104, .178), MEL, rot); esfera('pup', f(ox, oz, .086), (.118*EXP['pup'], .080, .134*EXP['pup']), PUP, rot)
    esfera('b1', f(ox-.045, .062+oz*.6, .150), (.046, .020, .052), LUZ, rot, 24); esfera('b2', f(ox+.045, -.050, .150), (.016, .012, .017), LUZ, rot, 24)
    if EXP.get('lagrima') and sx > 0:
        for z, q in ((-.285, .066), (-.22, .046), (-.17, .026)): esfera('lag', f(.03, z, .125), (q, q*.8, q*1.15), mat('lagrima', '#5cc3ff', .05, coat=1), rot, 32)
    if EXP['baixo']: palpebra(f, EXP['baixo'], -1)
    if EXP['cima']: palpebra(f, EXP['cima'], 1)
def bico(n, pts, m, quilha=0):
    s = []
    for i, (y, z, rx, rz) in enumerate(pts):
        a = pts[max(0, i-1)]; b = pts[min(len(pts)-1, i+1)]; t = Vector((0, b[0]-a[0], b[1]-a[1])).normalized()
        s.append(((0, y, z), (1, 0, 0), t.cross(Vector((1, 0, 0))), rx, rz))
    return tubo(n, s, m, 32, 2)
bico('bicoS', [(-.50, -.030, .215, .130), (-.62, -.050, .220, .155), (-.76, -.075, .198, .165), (-.90, -.095, .165, .150), (-1.03, -.150, .125, .125), (-1.12, -.240, .085, .092), (-1.155, -.345, .046, .055), (-1.145, -.425, .010, .012)], OURO)
ab = EXP['ab']
bico('boca', [(-.50, -.14, .175, .05), (-.74, -.205-ab*.4, .150, .065), (-.92, -.225-ab*.7, .09, .045)], BOCA)
bico('ling', [(-.62, -.215-ab*.3, .09, .03), (-.80, -.215-ab*.6, .085, .035), (-.93, -.225-ab*.9, .04, .022)], LING)
bico('bicoI', [(-.48, -.190, .200, .050), (-.66, -.245-ab*.5, .170, .058), (-.82, -.280-ab*.9, .125, .052), (-.94, -.275-ab*1.15, .055, .028)], OURO)
for sx in (-1, 1):
    s = []   # canto da boca subindo: sorriso
    for i in range(6):
        t = i/5; r = .040*(1-.75*t); s.append(((sx*(.185+.135*t), -.60+.13*t, -.195+.085*t*t), (0, 0, 1), (sx*.5, .85, 0), r, r))
    esfera('narina', (sx*.150, -.735, .035), (.016, .040, .017), BOCA, (0, 0, 0), 16)
# penas brancas: nuca, bochecha e gola pontuda sobre o peito
def rosto(p, dr): return dr.y > .12 or p.z < -.55
escamas(cab, (0, .05), -.62, .22, 8, 22, .27, .105, [BRANCO, BRANCO, BR2], 'p', .20, rosto)
for k, (n_, z, r, L, m) in enumerate([(20, -.56, .56, .50, BR2), (20, -.50, .54, .46, BRANCO), (19, -.42, .49, .40, BR2), (19, -.34, .46, .36, BRANCO), (18, -.26, .42, .34, BR2)]):
    for i in range(n_):
        a = (i+.5*(k % 2))/n_*math.tau; dr = Vector((math.sin(a), -math.cos(a), 0))
        pena(Vector((dr.x*r*1.04, .04+dr.y*r, z)), dr*.62-Z, dr+Z*.5, L*random.uniform(.92, 1.1), .150, m, 'p', -.05, .30)
for i, (g, L) in enumerate([(24, .34), (4, .42), (-18, .40)]):  # topete atrás do boné
    for sx in (-.5, .5): pena((sx*.24, .52, .18-.10*i), (sx*.5, 1, math.tan(math.radians(g))), (sx, 0, 1), L, .11, BRANCO, 'p', .05, .3)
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
piv.scale = (.835, .835, .82); piv.location = (0, .03, .285); piv.rotation_euler = (math.radians(-9 if POSE == 'oi' else -12), math.radians(2), 0)
cb = bpy.data.objects.new('cb', None); col.objects.link(cb)
for o in set(bpy.data.objects)-antes:
    if o is not cb and o.parent is None: o.parent = cb
cb.scale = (1.14,)*3; cb.location = (0, -.10, 2.74); cb.rotation_euler = (math.radians({'oi': 1, 'ideia': -3, 'festa': -7, 'triste': 1, 'susto': -5, 'desconfiado': 3, 'amor': -4}[POSE]), math.radians({'oi': 5, 'ideia': -4, 'festa': 5, 'triste': 6, 'susto': 0, 'desconfiado': -6, 'amor': 6}[POSE]), math.radians({'festa': -20, 'amor': -12, 'triste': -22}.get(POSE, -30)))
# ---------- caixas ----------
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

if POSE == 'festa': caixa((1.45, -.55, .37), (0, 0, math.radians(-14)))
elif POSE in ('oi', 'ideia'): caixa((-1.28, -.30, .37), (0, 0, math.radians(12)))
# ---------- acessórios de pose ----------
if POSE == 'ideia':
    vd = mat('vidro', '#ffd766', .1, coat=1, emit=1.6); c = Vector((-1.42, -.2, 3.22))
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
area((-3.2, -4.6, 5.6), (0, 0, 1.9), 430, 2.6, '#fbf8ff')
area((0, -7, 1.6), (0, 0, 2.3), 170, 3.0, '#ffffff')
area((4.5, -3.6, 2.6), (0, 0, 1.6), 130, 3.5, '#cfe0ff')
area((3.2, 3.4, 4.6), (0, 0, 2.0), 520, 2.0, '#7fb0ff')
area((-3.6, 2.8, 3.4), (0, 0, 2.0), 300, 2.0, '#ffe2a8')
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = lin('#b9cdf5'); w.node_tree.nodes['Background'].inputs[1].default_value = .45
# ---------- câmera ----------
cam = bpy.data.cameras.new('c'); cam.lens = 61; co = bpy.data.objects.new('c', cam); col.objects.link(co)
alvo = Vector((.26, 0, 1.80)); co.location = (-1.3, -10.6, 2.35); co.rotation_euler = (alvo-co.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = SPP; cy.use_denoising = True; cy.use_adaptive_sampling = True
cy.max_bounces = 6; cy.film_transparent_glass = False
sc.render.film_transparent = True; sc.render.resolution_x = W; sc.render.resolution_y = int(W*1.08); sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'Standard';
sc.view_settings.exposure = -.55
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = out
bpy.ops.render.render(write_still=True)
