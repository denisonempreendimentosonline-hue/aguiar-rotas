#!/usr/bin/env python3
"""Catálogo da Aguiar em PDF, SEM preços (decisão do Denison, 20/12).

Lê os produtos do site (view loja_produtos, chave anon pública do config.js), monta a página
tools/catalogo.html, fotografa cada página com o Chromium do Playwright e junta em loja/catalogo-aguiar.pdf.
Cada produto tem o link "Ver no site" (loja/?p=<começo do id>, que rola até o produto);
capa, rodapé e última página têm QR Code do site.

Uso:  pip install qrcode pillow pypdf && python3 tools/catalogo_pdf.py
Rodar de novo sempre que entrar, sair ou mudar foto/nome de produto.
"""
import html, io, json, os, re, subprocess, sys, tempfile, urllib.request
import qrcode, qrcode.image.svg
from PIL import Image
from pypdf import PdfReader, PdfWriter
from pypdf.annotations import Link

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://aguiardistribuicao.com.br/loja/"
# --impressao: versão para imprimir e mostrar ao cliente: cada produto leva um QR Code (no papel não dá para tocar).
IMP = "--impressao" in sys.argv
SAIDA = os.path.join(RAIZ, "loja", "catalogo-aguiar-impressao.pdf" if IMP else "catalogo-aguiar.pdf")
CATS = [("Biscoitos de goma", "#1D5BD8"), ("Paçocas", "#C9851B"), ("Pé de moleque e crocantes", "#8A4B1F"),
        ("Doces de leite e chocolate", "#6B3A2A"), ("Doces de fruta", "#2E8B3E"), ("Temperos", "#5B6B86")]
UN = {"pote": "Pote", "fardo": "Fardo", "pacote": "Pacote", "caixa": "Caixa", "display": "Display", "un": "Unidade"}

cfg = open(os.path.join(RAIZ, "config.js")).read()
URL = re.search(r"supabaseUrl:'([^']+)'", cfg).group(1)
KEY = re.search(r"supabaseKey:'([^']+)'", cfg).group(1)


def rest(q):
    r = urllib.request.Request(f"{URL}/rest/v1/{q}", headers={"apikey": KEY, "Authorization": "Bearer " + KEY})
    return json.load(urllib.request.urlopen(r, timeout=30))


def qr(url, cor="#0B1F45"):
    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, border=1, box_size=10)
    s = img.to_string(encoding="unicode")
    s = re.sub(r"<\?xml[^>]*>", "", s).replace('fill="#000000"', f'fill="{cor}"')
    return s


def foto(p):
    u = p.get("foto_url") or ""
    nome = u.split("/")[-1].split("?")[0]
    local = os.path.join(RAIZ, "loja", "fotos", nome)
    return "file://" + local if nome and os.path.exists(local) else u


e = html.escape
# Esgotado sai do catálogo. Para manter um que está só esperando reposição: MANTER=9e930524 (começo do id, separados por vírgula).
MANTER = [x for x in os.environ.get("MANTER", "").split(",") if x]
prods = [p for p in rest("loja_produtos?select=*&order=categoria,nome") if p.get("disponivel") is not False or p["id"][:8] in MANTER]
info = (rest("loja_info?select=*") or [{}])[0]
zap = re.sub(r"\D", "", str(info.get("whatsapp") or ""))
zapTxt = info.get("whatsapp") or ""
ordem = [c for c, _ in CATS] + sorted({p["categoria"] or "Outros" for p in prods} - {c for c, _ in CATS})
cor = dict(CATS)


def card(p):
    nome = re.sub(r"\s*\([^)]*\)\s*$", "", p["nome"])
    specs = [UN.get(str(p.get("unidade") or "").lower(), p.get("unidade") or "")]
    if p.get("un_por_emb"): specs.append(f"{int(p['un_por_emb'])} unidades")
    if p.get("peso"): specs.append(p["peso"])
    link = SITE + "?p=" + p["id"][:8]
    return f"""<a class="card" href="{link}"><div class="ph"><img src="{e(foto(p))}" alt=""></div>
<div class="cb"><h3>{e(nome)}</h3><p>{e(' · '.join(s for s in specs if s))}</p>{f'<div class="vq">{qr(link)}<span>Aponte a câmera<br>para comprar</span></div>' if IMP else '<span class="ver">Ver no site e comprar ›</span>'}</div></a>"""


secoes = []
for c in ordem:
    ps = [p for p in prods if (p["categoria"] or "Outros") == c]
    if not ps: continue
    secoes.append(f"""<section class="cat" style="--cc:{cor.get(c, '#5B6B86')}"><h2><span></span>{e(c)}<small>{len(ps)} {'produto' if len(ps) == 1 else 'produtos'}</small></h2>
<div class="grade">{''.join(card(p) for p in ps)}</div></section>""")

logo = "file://" + os.path.join(RAIZ, "loja", "logo-medalha.jpg")
aguia = "file://" + os.path.join(RAIZ, "loja", "aguia.png")
qrSite = qr(SITE)
pagina = f"""<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Catálogo Aguiar Representações</title>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
@page{{size:A4;margin:0}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{font-family:Inter,sans-serif;color:#0B1F45;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
a{{color:inherit;text-decoration:none}}
.pg{{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always}}
.capa{{background:radial-gradient(circle at 50% 38%,#2452B0 0,#163676 38%,#0B1F45 75%);color:#fff;text-align:center}}
.capa .aro{{position:absolute;inset:9mm;border:1.2px solid rgba(232,175,61,.7);border-radius:6mm}}
.capa .aro:after{{content:"";position:absolute;inset:2.2mm;border:.6px solid rgba(232,175,61,.35);border-radius:4.5mm}}
.capa .estr{{position:absolute;inset:0;background-image:radial-gradient(1.2px 1.2px at 20% 18%,#F5C451,transparent),radial-gradient(1px 1px at 78% 12%,#fff,transparent),radial-gradient(1.4px 1.4px at 88% 40%,#F5C451,transparent),radial-gradient(1px 1px at 12% 52%,#fff,transparent),radial-gradient(1.2px 1.2px at 30% 86%,#F5C451,transparent),radial-gradient(1px 1px at 70% 80%,#fff,transparent),radial-gradient(1px 1px at 50% 6%,#fff,transparent);opacity:.9}}
.capa .med{{width:104mm;height:104mm;border-radius:50%;margin:34mm auto 0;padding:3mm;background:conic-gradient(from 20deg,#8A6420,#F7DC8C,#C9921F,#FFF0B8,#B07A1A,#F5C451,#8A6420);box-shadow:0 0 18mm rgba(245,196,81,.35)}}
.capa .med img{{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block}}
.capa .kick{{margin-top:14mm;font:600 11pt Inter;letter-spacing:.42em;color:#F5C451}}
.capa h1{{font:700 30pt Cinzel,serif;letter-spacing:.06em;margin-top:3mm;color:#F5C451;text-shadow:0 .6mm 0 rgba(0,0,0,.25)}}
.capa .sub{{font-size:13pt;margin-top:4mm;color:#DCE6FF}}
.capa .slogan{{font:italic 500 12pt Inter;color:#F5C451;margin-top:3mm}}
.capa .pe{{position:absolute;left:0;right:0;bottom:20mm;display:flex;align-items:center;justify-content:center;gap:7mm}}
.capa .q{{width:31mm;height:31mm;background:#fff;border-radius:3mm;padding:1.6mm;border:1.5mm solid #F5C451}}
.capa .q svg,.fim .q svg,.rod .q svg{{width:100%;height:100%;display:block}}
.capa .pe .t{{text-align:left;font-size:11pt;line-height:1.5}}
.capa .pe b{{display:block;font-size:13.5pt;color:#F5C451}}
.miolo{{background:#F4F7FD}}
.cab{{height:24mm;background:linear-gradient(90deg,#1B3E8C,#0B1F45);display:flex;align-items:center;gap:4mm;padding:0 12mm;color:#fff;border-bottom:1.2mm solid #E8AF3D}}
.cab img{{height:14mm}}
.cab .n{{font:700 15pt Cinzel,serif;color:#F5C451;letter-spacing:.05em}}
.cab .s{{margin-left:auto;font-size:9pt;color:#C9D6F5;text-align:right}}
.corpo{{padding:5mm 12mm 0}}
.cat{{margin-bottom:4mm;break-inside:avoid-page}}
.cat h2{{display:flex;align-items:center;gap:3mm;font:800 14pt Inter;color:var(--cc);margin-bottom:3mm;text-transform:uppercase;letter-spacing:.03em}}
.cat h2 span{{width:3mm;height:9mm;border-radius:2mm;background:var(--cc)}}
.cat h2 small{{margin-left:auto;font:600 9pt Inter;color:#6A7A9C;text-transform:none}}
.grade{{display:grid;grid-template-columns:repeat(4,1fr);gap:3.5mm}}
.card{{display:block;background:#fff;border-radius:4mm;overflow:hidden;border:.4mm solid #DCE4F5;box-shadow:0 1mm 3mm rgba(11,31,69,.08);break-inside:avoid}}
.card .ph{{aspect-ratio:5/4;background:#0E2A66}}
.card .ph img{{width:100%;height:100%;object-fit:cover;display:block}}
.card .cb{{padding:2.6mm 3mm 3mm;border-top:1mm solid var(--cc)}}
.card h3{{font:700 10pt Inter;line-height:1.25;min-height:8.6mm}}
.card p{{font-size:8pt;color:#5A6A8C;margin-top:1mm;min-height:7mm}}
.card .vq{{display:flex;align-items:center;gap:2mm;margin-top:1mm}}.card .vq svg{{width:12mm;height:12mm;flex:none}}{'.card .ph{aspect-ratio:4/3}.card p{min-height:6mm}.cat{margin-bottom:3mm}.card .cb{padding-top:2mm;padding-bottom:2mm}' if IMP else ''}.card .vq span{{font:700 7.6pt Inter;color:#1B3E8C;line-height:1.25}}
.card .ver{{display:block;margin-top:2mm;text-align:center;background:#1B3E8C;color:#fff;font:700 8.4pt Inter;padding:1.8mm;border-radius:2mm}}
.rod{{position:absolute;left:0;right:0;bottom:0;height:19mm;background:#0B1F45;color:#fff;display:flex;align-items:center;gap:4mm;padding:0 12mm;border-top:1mm solid #E8AF3D}}
.rod .q{{width:14mm;height:14mm;background:#fff;border-radius:1.5mm;padding:.8mm}}
.rod .t{{font-size:9pt;line-height:1.45}}.rod .t b{{color:#F5C451;font-size:10pt}}
.rod .np{{margin-left:auto;font:700 9pt Cinzel,serif;color:#F5C451}}

.porque{{background:linear-gradient(120deg,#1B3E8C,#0B1F45);color:#fff;border-radius:5mm;padding:7mm 8mm;border:.5mm solid #E8AF3D;display:grid;grid-template-columns:1fr 1fr;gap:5mm 7mm;margin-top:2mm}}
.porque h2{{grid-column:1/-1;font:700 15pt Cinzel,serif;color:#F5C451}}
.porque div{{display:flex;gap:3mm;align-items:flex-start}}.porque i{{font-style:normal;font-size:16pt;line-height:1}}
.porque b{{display:block;font-size:11pt}}.porque span{{font-size:9pt;color:#CFDBFA}}
.fim{{background:radial-gradient(circle at 50% 30%,#2452B0 0,#163676 40%,#0B1F45 80%);color:#fff;text-align:center;padding:24mm 18mm}}
.fim h2{{font:700 24pt Cinzel,serif;color:#F5C451}}
.fim .l{{margin:10mm auto 0;display:grid;gap:5mm;max-width:150mm;text-align:left}}
.fim .p{{display:flex;gap:5mm;align-items:center;background:rgba(255,255,255,.07);border:.4mm solid rgba(245,196,81,.45);border-radius:4mm;padding:4.5mm 6mm}}
.fim .p i{{font:800 16pt Inter;font-style:normal;width:11mm;height:11mm;border-radius:50%;background:#F5C451;color:#0B1F45;display:grid;place-items:center;flex:none}}
.fim .p b{{display:block;font-size:12.5pt}}.fim .p span{{font-size:10pt;color:#CFDBFA}}
.fim .q{{width:58mm;height:58mm;background:#fff;border-radius:4mm;padding:2.5mm;margin:11mm auto 4mm;border:2mm solid #F5C451}}
.fim .url{{font:800 15pt Inter;color:#F5C451}}
.fim .bt{{display:inline-block;margin-top:5mm;background:#F5C451;color:#0B1F45;font:800 12pt Inter;padding:3.5mm 9mm;border-radius:10mm}}
.fim .zap{{margin-top:8mm;font-size:10.5pt;color:#CFDBFA}}
.fim .ag{{width:30mm;opacity:.9;margin-top:6mm}}
</style></head><body>
<div class="pg capa"><div class="estr"></div><div class="aro"></div>
<div class="med"><img src="{logo}" alt=""></div>
<div class="kick">CATÁLOGO DE PRODUTOS</div>
<h1>Aguiar Representações</h1>
<div class="sub">Doces e biscoitos para o seu comércio · Aracaju e região</div>
<div class="slogan">Representação que voa alto</div>
<a class="pe" href="{SITE}"><div class="q">{qrSite}</div><div class="t"><b>Compre pelo site</b>aguiardistribuicao.com.br<br>Aponte a câmera do celular para o código</div></a>
</div>
"""

# Uma página do miolo por bloco de categorias (cabem duas fileiras de 3 cartões, mais ou menos 6 cartões por página)
paginas, atual, carga = [], [], 0
for s, c in zip(secoes, [c for c in ordem if any((p["categoria"] or "Outros") == c for p in prods)]):
    n = sum(1 for p in prods if (p["categoria"] or "Outros") == c)
    fil = (n + 3) // 4
    if atual and carga + fil > 3: paginas.append(atual); atual, carga = [], 0
    atual.append(s); carga += fil
if atual: paginas.append(atual)
total = len(paginas) + 2
PORQUE = """<div class="porque"><h2>Por que comprar com a Aguiar</h2>
<div><i>🚚</i><p><b>Entrega no seu comércio</b><span>No dia da rota do seu bairro, em Aracaju e região.</span></p></div>
<div><i>📦</i><p><b>Preço e estoque na hora</b><span>Você vê o preço de cada produto no site antes de pedir.</span></p></div>
<div><i>💳</i><p><b>Pix ou cartão de crédito</b><span>Pagamento pelo site, rápido e seguro.</span></p></div>
<div><i>💬</i><p><b>Atendimento de verdade</b><span>Dúvidas? É só chamar a gente no WhatsApp.</span></p></div></div>"""
for i, bl in enumerate(paginas):
    extra = PORQUE if i == len(paginas) - 1 and sum(s.count('class="card"') for s in bl) <= 4 else ''
    pagina += f"""<div class="pg miolo"><div class="cab"><img src="{aguia}" alt=""><div class="n">Aguiar</div><div class="s">Catálogo de produtos<br>Preços e estoque atualizados no site</div></div>
<div class="corpo">{''.join(bl)}{extra}</div>
<a class="rod" href="{SITE}"><div class="q">{qr(SITE)}</div><div class="t"><b>Peça pelo site: aguiardistribuicao.com.br</b><br>{'Aponte a câmera do celular para o código de cada produto' if IMP else 'Toque em “Ver no site e comprar” ou aponte a câmera para o código'}</div><div class="np">{i + 2} / {total}</div></a></div>
"""

pagina += f"""<div class="pg fim"><h2>Como comprar</h2>
<div class="l">
<div class="p"><i>1</i><div><b>Escolha no site</b><span>Veja o preço e o estoque de cada produto.</span></div></div>
<div class="p"><i>2</i><div><b>Pague por Pix ou cartão de crédito</b><span>Pedido mínimo de R$ 100, tudo pelo site, com segurança.</span></div></div>
<div class="p"><i>3</i><div><b>Receba no dia da rota do seu bairro</b><span>A gente leva até o seu comércio, em Aracaju e região.</span></div></div>
</div>
<a href="{SITE}"><div class="q">{qr(SITE)}</div><div class="url">aguiardistribuicao.com.br</div><span class="bt">Fazer meu pedido ›</span></a>
{f'<div class="zap">Dúvidas? WhatsApp {e(zapTxt)}</div>' if zap else ''}
<img class="ag" src="{aguia}" alt=""><div class="slogan" style="color:#F5C451;font-style:italic">Representação que voa alto</div>
</div></body></html>"""

arq = os.path.join(RAIZ, "tools", "catalogo-impressao.html" if IMP else "catalogo.html")
open(arq, "w").write(pagina)
# Cada página vira UMA imagem JPEG pronta, com os links por cima. O PDF direto do Chromium tinha dezenas de
# degradês, sombras e máscaras de transparência, e os leitores do celular (Android e iPhone) mostravam páginas em branco.
DPI = 250 if IMP else 200
with tempfile.TemporaryDirectory() as tmp:
    js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();
const p=await b.newPage({{viewport:{{width:794,height:1123}},deviceScaleFactor:{DPI}/96}});
await p.goto('file://{arq}',{{waitUntil:'networkidle'}});await p.evaluate(()=>document.fonts.ready);
if(!await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth)&&[...document.fonts].some(f=>f.status==='loaded')))throw new Error('foto ou fonte não carregou');
const pgs=await p.$$('.pg');for(let i=0;i<pgs.length;i++)await pgs[i].screenshot({{path:{json.dumps(tmp)}+'/'+i+'.png'}});
const l=await p.$$eval('.pg',ps=>ps.map(g=>{{const r=g.getBoundingClientRect();return [...g.querySelectorAll('a[href]')].map(a=>{{const q=a.getBoundingClientRect();
return {{u:a.href,x0:(q.left-r.left)/r.width,x1:(q.right-r.left)/r.width,y0:(q.top-r.top)/r.height,y1:(q.bottom-r.top)/r.height}}}})}}));
require('fs').writeFileSync({json.dumps(tmp)}+'/links.json',JSON.stringify(l));await b.close()}})().catch(e=>{{console.error(e);process.exit(1)}})"""
    subprocess.run(["node", "-e", js], check=True)
    links = json.load(open(os.path.join(tmp, "links.json")))
    W, H = 595.28, 841.89
    pdf = PdfWriter()
    for i, ls in enumerate(links):
        buf = io.BytesIO()
        img = Image.open(os.path.join(tmp, f"{i}.png")).convert("RGB")
        img.save(buf, "PDF", resolution=DPI, quality=88)
        pg = pdf.add_page(PdfReader(buf).pages[0])
        pg.scale_to(W, H)
        for a in ls:
            pdf.add_annotation(i, Link(rect=(a["x0"] * W, (1 - a["y1"]) * H, a["x1"] * W, (1 - a["y0"]) * H), url=a["u"]))
    pdf.add_metadata({"/Title": "Catálogo Aguiar Representações"})
    pdf.write(SAIDA)
print("ok:", SAIDA, os.path.getsize(SAIDA) // 1024, "KB,", len(prods), "produtos,", total, "páginas")
