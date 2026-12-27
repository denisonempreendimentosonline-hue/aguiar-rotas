# python3 voz.py rota|crm|whatsapp -> saida/<app>/voz/*.mp3 + voz.json (duração, instante de cada {} e das legendas). Voz grátis da Microsoft (edge-tts).
import asyncio, edge_tts, ssl, json, sys, os, re, subprocess, edge_tts.communicate as ec
if os.path.exists('/root/.ccr/ca-bundle.crt'): ec.SSL_CTX = ssl.create_default_context(cafile='/root/.ccr/ca-bundle.crt')
app = sys.argv[1]; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'saida', app); V = D + '/voz'; os.makedirs(V, exist_ok=True)
VOZ = 'pt-BR-ThalitaMultilingualNeural'; FALA = {'Waze': 'Uêize', 'Sefaz': 'Sefáz'}  # como se fala (a legenda fica como se escreve)
L = json.load(open(D + '/linha.json'))['linha']; sem = asyncio.Semaphore(6)
def legendas(limpo, ini):  # trechos de até 64 letras, quebrando de preferência na pontuação
    pal = [(m.start(), m.group()) for m in re.finditer(r'\S+', limpo)]; out = []; a = 0
    while a < len(pal):
        b = a; tam = 0; bom = None
        while b < len(pal) and tam + len(pal[b][1]) + 1 <= 64:
            tam += len(pal[b][1]) + 1; b += 1
            if re.search(r'[.!?]$', pal[b-1][1]) and tam > 14: bom = b; break
            if re.search(r'[,:;]$', pal[b-1][1]) and tam > 26: bom = b
        if b == len(pal) and (bom is None or b - a < 99) and tam <= 64: 
            if bom is None or not re.search(r'[.!?]$', pal[bom-1][1]): bom = b
        f = bom or b
        if len(pal) - f == 1 and not re.search(r'[.!?]$', pal[f-1][1]) and f - a > 2: f -= 1
        out.append([ini(pal[a][0]), ' '.join(p[1] for p in pal[a:f])]); a = f
    return out
async def uma(i, l):
    n = l['n']; limpo = ''; marcas = []
    for k, ped in enumerate(n.split('{}')):
        if k: marcas.append(len(limpo))
        limpo += ped
    fala = ''; mapa = []; j = 0   # mapa: posição na legenda -> posição na fala
    while j < len(limpo):
        t = next((t for t in FALA if limpo.startswith(t, j)), None)
        if t: mapa += [len(fala)] * len(t); fala += FALA[t]; j += len(t)
        else: mapa.append(len(fala)); fala += limpo[j]; j += 1
    async with sem:
        for tent in range(5):
            try:
                a = b''; w = []
                async for x in edge_tts.Communicate(fala, VOZ, boundary='WordBoundary').stream():
                    if x['type'] == 'audio': a += x['data']
                    else: w.append((x['text'], x['offset'] / 1e7, x['duration'] / 1e7))
                if a: break
            except Exception as e:
                if tent == 4: raise
                await asyncio.sleep(2 + tent * 2)
    f = f'{V}/{i:03}.mp3'; open(f, 'wb').write(a); cur = 0; tempos = []
    for t, o, d in w:
        p = fala.find(t, cur)
        if p >= 0: tempos.append((p, o)); cur = p + len(t)
        else: print('  palavra não casou', i, t)
    ini = lambda pos: next((o for p, o in tempos if p >= mapa[min(pos, len(mapa) - 1)] - 1), tempos[-1][1])
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
    return {'arq': f'voz/{i:03}.mp3', 'dur': dur, 'fim': w[-1][1] + w[-1][2], 'marcas': [ini(m) for m in marcas], 'leg': legendas(limpo, ini)}
async def tudo(): return await asyncio.gather(*[uma(i, l) for i, l in enumerate(L)])
r = asyncio.run(tudo()); json.dump(r, open(D + '/voz.json', 'w'), ensure_ascii=False)
for i, (l, v) in enumerate(zip(L, r)):
    g = len(l['cartao'].get('i', [])) if 'cartao' in l else len(l['ev'])
    if g != len(v['marcas']): print(f'  fala {i}: {len(v["marcas"])} marca(s) para {g} passo(s)')
print(app, len(r), 'falas', round(sum(v['fim'] for v in r) / 60, 1), 'min; legenda mais longa', max(len(x[1]) for v in r for x in v['leg']))
