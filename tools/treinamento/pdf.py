# python3 pdf.py rota|crm|whatsapp -> midia/treinamento/treinamento-<app>.pdf (uma imagem por página: abre igual em qualquer celular)
import sys, glob, os
from PIL import Image
A = os.path.dirname(os.path.abspath(__file__)); a = sys.argv[1]; o = f'{A}/../../midia/treinamento/treinamento-{a}.pdf'; os.makedirs(os.path.dirname(o), exist_ok=True)
im = [Image.open(f) for f in sorted(glob.glob(f'{A}/saida/{a}/s-*.jpg'))]
im[0].save(o, save_all=True, append_images=im[1:], resolution=150, quality=86, title='Treinamento ' + {'rota': 'Aguiar Rota', 'crm': 'Aguiar CRM', 'whatsapp': 'WhatsApp da Aguiar'}[a], author='Aguiar Representações'); print(o, len(im), 'páginas', round(os.path.getsize(o) / 1e6, 1), 'MB')
