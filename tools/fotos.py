"""Baixa as fotos do catálogo e gera a versão de vitrine (fundo de estúdio azul, sombra e reflexo).

Roda no GitHub Actions (ver .github/workflows/fotos.yml). Entrada: loja/fotos/lista.json.
Saída: loja/fotos/orig/<slug>.jpg (original) e loja/fotos/<slug>.jpg (tratada, 1000x1000).
"""
import json, io, os, sys, urllib.request
from PIL import Image, ImageEnhance, ImageFilter, ImageDraw, ImageOps

BASE = os.path.join(os.path.dirname(__file__), '..', 'loja', 'fotos')
LADO = 1000


def baixar(url):
    cands = [url.replace('-thumb-', '-'), url]
    for u in cands:
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=30) as r:
                dados = r.read()
            img = Image.open(io.BytesIO(dados)); img.load()
            return ImageOps.exif_transpose(img).convert('RGB'), u
        except Exception as e:  # tenta a próxima
            print('falhou', u, e)
    return None, None


def recortar(img):
    try:
        from rembg import remove, new_session
        sess = recortar.sess = getattr(recortar, 'sess', None) or new_session('isnet-general-use')
        out = remove(img, session=sess, post_process_mask=True)
        return out.convert('RGBA')
    except Exception as e:
        print('rembg indisponível:', e)
        return None


def fundo():
    bg = Image.new('RGB', (LADO, LADO))
    px = bg.load()
    cx, cy = LADO * .5, LADO * .4
    r_max = (LADO ** 2 * 2) ** .5 * .62
    c1, c2, c3 = (88, 150, 255), (18, 64, 214), (6, 26, 92)
    for y in range(LADO):
        for x in range(LADO):
            d = min(1, ((x - cx) ** 2 + (y - cy) ** 2) ** .5 / r_max)
            if d < .45:
                t = d / .45; c = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
            else:
                t = (d - .45) / .55; c = tuple(int(c2[i] + (c3[i] - c2[i]) * t) for i in range(3))
            px[x, y] = c
    # piso levemente mais claro
    piso = Image.new('L', (LADO, LADO), 0)
    ImageDraw.Draw(piso).ellipse((80, 700, 920, 1060), fill=70)
    piso = piso.filter(ImageFilter.GaussianBlur(60))
    bg = Image.composite(Image.new('RGB', (LADO, LADO), (120, 170, 255)), bg, piso)
    return bg


FUNDO = None


def compor(rgba):
    global FUNDO
    if FUNDO is None:
        FUNDO = fundo()
    bbox = rgba.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    alvo_h, alvo_w = 700, 760
    s = min(alvo_w / rgba.width, alvo_h / rgba.height)
    rgba = rgba.resize((max(1, int(rgba.width * s)), max(1, int(rgba.height * s))), Image.LANCZOS)
    # realce do produto
    rgb = rgba.convert('RGB')
    rgb = ImageEnhance.Color(rgb).enhance(1.18)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.10)
    rgb = ImageEnhance.Brightness(rgb).enhance(1.05)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=2, percent=90, threshold=2))
    prod = rgb.convert('RGBA'); prod.putalpha(rgba.getchannel('A'))
    tela = FUNDO.copy().convert('RGBA')
    x = (LADO - prod.width) // 2
    y = 820 - prod.height
    # reflexo
    ref = ImageOps.flip(prod)
    mask = Image.linear_gradient('L').resize(ref.size)
    mask = ImageOps.invert(mask).point(lambda v: int(v * .28))
    ref_a = Image.composite(ref.getchannel('A'), Image.new('L', ref.size, 0), mask)
    ref.putalpha(Image.eval(ref_a, lambda v: min(v, 70)))
    tela.alpha_composite(ref, (x, 822))
    # sombra
    sombra = Image.new('L', (LADO, LADO), 0)
    ImageDraw.Draw(sombra).ellipse((x + prod.width * .08, 800, x + prod.width * .92, 846), fill=150)
    sombra = sombra.filter(ImageFilter.GaussianBlur(18))
    tela.alpha_composite(Image.merge('RGBA', (*(Image.new('L', (LADO, LADO), 4),) * 3, sombra)))
    # contorno de luz
    glow = prod.getchannel('A').filter(ImageFilter.GaussianBlur(14)).point(lambda v: int(v * .35))
    luz = Image.new('RGBA', (prod.width, prod.height), (255, 255, 255, 0)); luz.putalpha(glow)
    tela.alpha_composite(luz, (x, y))
    tela.alpha_composite(prod, (x, y))
    return tela.convert('RGB')


def main():
    lista = json.load(open(os.path.join(BASE, 'lista.json'), encoding='utf-8'))
    os.makedirs(os.path.join(BASE, 'orig'), exist_ok=True)
    feitos = []
    for it in lista:
        img, origem = baixar(it['url'])
        if img is None:
            continue
        img.save(os.path.join(BASE, 'orig', it['slug'] + '.jpg'), quality=92)
        rec = recortar(img)
        if rec is None:
            continue
        compor(rec).save(os.path.join(BASE, it['slug'] + '.jpg'), quality=88, optimize=True)
        feitos.append({'slug': it['slug'], 'origem': origem, 'tamanho': img.size})
        print('ok', it['slug'], img.size)
    json.dump(feitos, open(os.path.join(BASE, 'feitos.json'), 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    sys.exit(main())
