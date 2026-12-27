# python3 video.py rota|crm|whatsapp [quadro t1 t2 ...] -> midia/treinamento/treinamento-<app>.mp4 (720x1280, H.264 + AAC, próprio para WhatsApp)
import json, sys, os, subprocess, wave, functools, bisect
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageEnhance
from fontTools.ttLib import TTFont
AQ = os.path.dirname(os.path.abspath(__file__)); app = sys.argv[1]; D = f'{AQ}/saida/{app}/'; SAI = f'{AQ}/../../midia/treinamento'; os.makedirs(SAI, exist_ok=True)
FPS = 25; W, H = 720, 1280; TX, TY, TW, TH = 60, 124, 600, 985; E = TW / 390; OURO = (240, 192, 80)
ttf = f'{AQ}/saida/mont.ttf'
if not os.path.exists(ttf): t = TTFont(f'{AQ}/../social/fontes/montserrat.woff2'); t.flavor = None; t.save(ttf + str(os.getpid())); os.replace(ttf + str(os.getpid()), ttf)
@functools.lru_cache(None)
def fonte(tam, peso): f = ImageFont.truetype(ttf, tam); f.set_variation_by_axes([peso]); return f
J = json.load(open(D + 'linha.json')); L = J['linha']; Z = json.load(open(D + 'voz.json')); CAPS = json.load(open(D + 'caps.json'))['caps']
# ---- linha do tempo: lista de estados (t, tipo, dados) ----
EST = []; AUD = []; TAP = []; SINO = []; LEG = []; IND = []; CAB = []; t = 0.0; capa = None
def est(t, **k): EST.append((round(t, 3), k))
for i, (l, z) in enumerate(zip(L, Z)):
    if l['cap'] != capa:
        capa = l['cap']; n = CAPS.index(capa) + 1; IND.append((t, capa))
        if n > 1: est(t, img=f'c-cap{n}.png', cheio=1); SINO.append(t + .1); LEG.append((t, '')); t += 1.7
        CAB.append((t, n))
    ini = t + (.7 if i == 0 else .3); AUD.append((ini, z['arq'])); fimv = ini + z['fim']
    for a, s in z['leg']: LEG.append((ini + a - .05, s))
    if 'cartao' in l:
        est(t, img=f'c-{i}-0.png', cheio=1)
        for k, m in enumerate(z['marcas']): est(ini + m - .1, img=f'c-{i}-{k+1}.png', cheio=1)
    else:
        M = z['marcas']; G = l['ev']; x = len(G) - len(M); quando = [0.0] * max(0, x) + M; livre = t
        if not EST or EST[-1][1].get('cheio'): # volta do cartão: mostra a tela em que o passo começa
            e0 = G[0][0]; est(t, img=(e0.get('rola') or [e0.get('antes') or e0['img']])[0])
        for g, m in zip(G, quando):
            c = max(livre, ini + m - .35); z_ = .6 if c > ini + m + .3 else 1  # atrasou? anda mais depressa
            for e in g:
                for f in e.get('rola') or []: est(c, img=f, corte=1); c += .048
                k = e['k']
                if k in 'vte' and 'r' in e:
                    est(c, img=e['antes'], r=e['r'])
                    if k == 't': TAP.append(c + .62); est(c + .62, img=e['antes'], r=e['r'], toque=1); c += .87; est(c, img=e['img']); c += .75 * z_
                    elif k == 'e':
                        c += .55; dg = e.get('dig') or []
                        for f in dg: est(c, img=f, r=e['r'], corte=1); c += min(.11, 1.1 / len(dg)) * z_
                        est(c, img=e['img'], r=e.get('r2') or e['r'], corte=1); c += .5
                    else: c += .9 * z_
                elif k != 'r': est(c, img=e['img']); c += .2 if k in ('some', 'js', 'fecha', 'sem') else .45
            livre = c
        if livre > fimv + .6 and len(sys.argv) == 2: print('passos passaram da fala', i, round(livre - fimv, 1))
        fimv = max(fimv, livre)
    t = fimv + (.55 if i + 1 < len(L) and L[i+1]['cap'] == l['cap'] else .9)
    LEG.append((fimv + .35, ''))
FIM = t + 1.2; EST.sort(key=lambda e: e[0]); TE = [e[0] for e in EST]; TL = [a[0] for a in LEG]; TC = [a[0] for a in CAB]
# ---- desenho ----
def cantos(w, h, r): m = Image.new('L', (w*3, h*3), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, w*3-1, h*3-1], r*3, fill=255); return m.resize((w, h), Image.LANCZOS)
FUNDO = Image.open(D + 'c-fundo.png').convert('RGB'); MASC = cantos(TW, TH, 30); MOLD = Image.new('RGB', (TW+8, TH+8), (52, 78, 138)); MM = cantos(TW+8, TH+8, 34)
@functools.lru_cache(60)
def arq(f): return Image.open(D + f).convert('RGB')
@functools.lru_cache(200)
def tela(f): return arq(f).resize((TW, TH), Image.LANCZOS)
@functools.lru_cache(60)
def cena(f, cheio, r, toque):  # quadro sem cabeçalho nem legenda
    if cheio: return arq(f)
    im = tela(f)
    if r:
        im = im.copy(); x, y, w, h = [v * E for v in r]; p = 7; bx = [max(3, x-p), max(3, y-p), min(TW-4, x+w+p), min(TH-4, y+h+p)]; s = 2
        m = Image.new('L', (TW*s, TH*s), 0); ImageDraw.Draw(m).rounded_rectangle([v*s for v in bx], 14*s, fill=255); m = m.resize((TW, TH), Image.LANCZOS)
        area = (bx[2]-bx[0]) * (bx[3]-bx[1]) / TW / TH; esc = ImageEnhance.Brightness(im).enhance(.45 if area < .35 else .62); im = Image.composite(im, esc, m)
        a = Image.new('L', (TW*s, TH*s), 0); ImageDraw.Draw(a).rounded_rectangle([v*s for v in bx], 14*s, outline=255, width=5*s); im.paste(OURO, (0, 0), a.resize((TW, TH), Image.LANCZOS))
    o = FUNDO.copy(); o.paste(MOLD, (TX-4, TY-4), MM); o.paste(im, (TX, TY), MASC); return o
def onda(im, r, k):  # círculo do toque, k de 0 a 1
    x, y, w, h = [v * E for v in r]; cx, cy = TX + x + w/2, TY + y + h/2; R = 70; s = 3; m = Image.new('L', (2*R*s, 2*R*s), 0); d = ImageDraw.Draw(m)
    r1 = (20 + 42 * k) * s; d.ellipse([R*s-r1, R*s-r1, R*s+r1, R*s+r1], outline=int(255 * (1-k)), width=5*s); r2 = (22 - 6 * min(1, k*2)) * s; d.ellipse([R*s-r2, R*s-r2, R*s+r2, R*s+r2], fill=int(215 * (1 - k*.5)))
    im.paste((255, 255, 255), (int(cx-R), int(cy-R)), m.resize((2*R, 2*R), Image.LANCZOS))
@functools.lru_cache(8)
def cabeca(n):
    im = FUNDO.crop((0, 0, W, TY-6)); d = ImageDraw.Draw(im); d.text((TX, 16), f'TREINAMENTO · {app.upper()}', font=fonte(19, 700), fill=OURO); d.text((W-TX, 17), 'dados inventados', font=fonte(18, 500), fill=(150, 170, 212), anchor='ra')
    tam = 36
    while d.textlength(CAPS[n-1], font=fonte(tam, 800)) > 510: tam -= 1
    d.text((TX, 64), CAPS[n-1], font=fonte(tam, 800), fill='white', anchor='lm'); d.text((W-TX, 64), f'{n}/{len(CAPS)}', font=fonte(24, 700), fill=(196, 209, 238), anchor='rm')
    N = len(CAPS); g = 5; w = (TW - g*(N-1)) / N
    for k in range(N): d.rounded_rectangle([TX+k*(w+g), 97, TX+k*(w+g)+w, 103], 3, fill=OURO if k < n else (38, 60, 112))
    return im
@functools.lru_cache(16)
def legenda(s, cheio):
    y0 = TY + TH + 8 if not cheio else 1110; im = FUNDO.crop((0, y0, W, H)); 
    if not s: return im, y0
    d = ImageDraw.Draw(im); f = fonte(35, 700); pal = s.split(); lin = [s]
    if d.textlength(s, font=f) > 640:
        op = [(max(d.textlength(' '.join(pal[:k]), font=f), d.textlength(' '.join(pal[k:]), font=f)), k) for k in range(1, len(pal))]; lar, k = min(op); lin = [' '.join(pal[:k]), ' '.join(pal[k:])]
        if lar > 680: f = fonte(int(35 * 680 / lar), 700)
    meio = 1196 - y0
    for q, a in enumerate(lin): d.text((W/2, meio + (q - (len(lin)-1)/2) * 46), a, font=f, fill='white', anchor='mm')
    return im, y0
def suave(k): return k * k * (3 - 2 * k)
def chave(tt):  # tudo que define o quadro; quadros iguais são reaproveitados
    i = max(0, bisect.bisect_right(TE, tt) - 1); d = tt - TE[i]; e = EST[i][1]; fd = 1.0
    if not e.get('corte') and i: fd = min(1, d / (.3 if e.get('cheio') or EST[i-1][1].get('cheio') else .16))
    toq = round(min(1, d / .25), 2) if e.get('toque') else None
    a = LEG[max(0, bisect.bisect_right(TL, tt) - 1)]; c = CAB[max(0, bisect.bisect_right(TC, tt) - 1)][1]; ext = round(min(1, tt / .4, max(0, (FIM - .1 - tt) / .5)), 2)
    return i, round(fd, 2) if not e.get('toque') else 1, toq, a[1] if tt >= a[0] else '', c, ext
def base(i):
    e = EST[i][1]; return cena(e['img'], e.get('cheio', 0), tuple(e['r']) if e.get('r') else None, 0)
def quadro(ch):
    i, fd, toq, leg, cab, ext = ch; e = EST[i][1]; ch_ = e.get('cheio', 0); im = base(i)
    im = Image.blend(base(i-1), im, suave(fd)) if fd < 1 else im.copy()
    if toq is not None: onda(im, e['r'], toq)
    if not ch_: im.paste(cabeca(cab), (0, 0))
    g, y0 = legenda(leg, ch_); im.paste(g, (0, y0))
    return im if ext >= 1 else Image.blend(Image.new('RGB', (W, H), (6, 14, 34)), im, ext)
if len(sys.argv) > 2 and sys.argv[2] == 'quadro':
    ts = [float(a) for a in sys.argv[3:]]; o = Image.new('RGB', (len(ts) * 370, 640), 'white')
    for k, a in enumerate(ts): o.paste(quadro(chave(a)).resize((360, 640), Image.LANCZOS), (k * 370, 0))
    o.save(f'{D}quadros.png'); print('duração', round(FIM / 60, 2)); sys.exit()
if len(sys.argv) > 2 and sys.argv[2] == 'parte':
    a, b, f = int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-threads', '1', '-preset', 'slow', '-crf', '33' if app == 'rota' else '31', '-tune', 'animation', '-g', '250', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-vf', 'scale=out_color_matrix=bt709:out_range=tv', f], stdin=subprocess.PIPE)
    u = None; dados = b''
    for n in range(a, b):
        c = chave(n / FPS)
        if c != u: dados = quadro(c).tobytes(); u = c
        p.stdin.write(dados)
    p.stdin.close(); sys.exit(p.wait())
# ---- som ----
SR = 48000; mix = np.zeros((int(FIM * SR) + SR, 2), np.float32)
def pcm(f): return np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-']), np.float32)
with ThreadPoolExecutor(4) as ex: sons = list(ex.map(lambda a: pcm(D + a[1]), AUD))
for (a, _), s in zip(AUD, sons): p = int(a * SR); mix[p:p+len(s)] += s[:, None]
x = np.arange(int(.05 * SR)) / SR; clique = np.sin(2*np.pi*1150*x) * np.exp(-x*110) * .10
for a in TAP: p = int(a * SR); mix[p:p+len(clique)] += clique[:, None]
x = np.arange(int(1.5 * SR)) / SR; sino = sum(np.where(x > d, np.sin(2*np.pi*f*(x-d)) * np.exp(-(x-d)*4.5), 0) for f, d in ((659.3, 0), (987.8, .13))) * .055
for a in SINO: p = int(a * SR); mix[p:p+len(sino)] += sino[:, None]
mus = f'{AQ}/saida/musica.wav'
if os.path.exists(mus):
    m = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', mus, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-']), np.float32).reshape(-1, 2)
    m = m / np.abs(m).max(); fa = lambda n, i, f: np.minimum(1, np.minimum(np.arange(n) / SR / i, (n - np.arange(n)) / SR / f))[:, None]
    a = AUD[2][0] - 1.0; n = min(len(m), int(a * SR)); mix[:n] += m[:n] * .11 * fa(n, .3, 3); ia = AUD[-1][0] - .6; n = min(len(m), int((FIM - ia) * SR)); p = int(ia * SR); mix[p:p+n] += m[:n] * .13 * fa(n, 1.2, 1.8)
with wave.open(D + 'som.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix[:int(FIM*SR)], -1, 1) * 32767).astype(np.int16).tobytes())
# ---- imagem em 4 partes ao mesmo tempo ----
N = int(FIM * FPS); P = 4; cort = [N * k // P for k in range(P + 1)]
ps = [subprocess.Popen([sys.executable, __file__, app, 'parte', str(cort[k]), str(cort[k+1]), f'{D}p{k}.mp4']) for k in range(P)]
assert not any([p.wait() for p in ps]); open(D + 'partes.txt', 'w').write(''.join(f"file 'p{k}.mp4'\n" for k in range(P)))
out = f'{SAI}/treinamento-{app}.mp4'
subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-i', D + 'partes.txt', '-i', D + 'som.wav', '-c:v', 'copy', '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-c:a', 'aac', '-b:a', '56k' if app == 'rota' else '64k', '-ac', '1', '-movflags', '+faststart', '-shortest', out])
idx = '\n'.join(f'{int(a)//60}:{int(a)%60:02} {c}' for a, c in IND); open(D + 'capitulos.txt', 'w').write(idx); print(out, round(os.path.getsize(out) / 1e6, 1), 'MB', round(FIM / 60, 2), 'min'); print(idx)
