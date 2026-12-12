"""Fotos já editadas (prints do Instagram) -> loja/fotos/<slug>.jpg, 1000x1000.

A foto fica inteira, centralizada; as sobras do quadrado são preenchidas com a
própria foto ampliada e desfocada. Uso: python3 tools/fotos_prontas.py foto.jpg slug [foto2.jpg slug2 ...]
"""
import sys, os
from PIL import Image, ImageFilter, ImageEnhance, ImageOps
L = 1000
DEST = os.path.join(os.path.dirname(__file__), '..', 'loja', 'fotos')

def quadrar(img):
    img = ImageOps.exif_transpose(img).convert('RGB')
    s = max(L / img.width, L / img.height)
    bg = img.resize((int(img.width * s) + 1, int(img.height * s) + 1), Image.LANCZOS)
    bg = bg.crop(((bg.width - L) // 2, (bg.height - L) // 2, (bg.width - L) // 2 + L, (bg.height - L) // 2 + L))
    bg = ImageEnhance.Brightness(bg.filter(ImageFilter.GaussianBlur(40))).enhance(.8)
    s = min(L * .96 / img.width, L * .96 / img.height)
    fg = img.resize((int(img.width * s), int(img.height * s)), Image.LANCZOS)
    bg.paste(fg, ((L - fg.width) // 2, (L - fg.height) // 2))
    return bg

if __name__ == '__main__':
    a = sys.argv[1:]
    for f, slug in zip(a[::2], a[1::2]):
        im = Image.open(f)
        os.makedirs(os.path.join(DEST, 'orig'), exist_ok=True)
        im.convert('RGB').save(os.path.join(DEST, 'orig', slug + '.jpg'), quality=92)
        quadrar(im).save(os.path.join(DEST, slug + '.jpg'), quality=88, optimize=True)
        print('ok', slug)
