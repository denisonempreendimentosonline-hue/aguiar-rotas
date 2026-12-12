# Prints do Instagram -> recorte (rembg) + fundo quente do modelo (caixas desfocadas). Rodado em 12/12.
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
L=1000; I='/tmp/claude-0/-home-user/6fdb38f6-b4f9-5477-a7f0-ef03413835e0/images/'
F='/home/user/aguiar-rotas/loja/fotos/'
m=Image.open(I+'1.jpg').convert('RGB')  # fundo de caixas de papelão do modelo
s=max(L/m.width,L/m.height); m=m.resize((int(m.width*s)+1,int(m.height*s)+1))
m=m.crop((0,0,L,L)).filter(ImageFilter.GaussianBlur(55))
fundo=ImageEnhance.Brightness(ImageEnhance.Color(m).enhance(.9)).enhance(.95)
# vinheta
v=Image.new('L',(L,L),0); ImageDraw.Draw(v).ellipse((-250,-200,L+250,L+300),fill=255); v=v.filter(ImageFilter.GaussianBlur(120))
fundo=Image.composite(fundo,ImageEnhance.Brightness(fundo).enhance(.6),v)
esc={11:'u2',12:'u2',13:'cut',14:'u2',15:'cut',16:'cut'}
slug={11:'pe-de-moleque-crocante',12:'chocope-crocante',13:'pe-de-moca',14:'pacoca-caseira',15:'pacoca-molecao',16:'pacoca-caseira-palito'}
for i,p in esc.items():
    c=Image.open(f'{p}{i}.png').convert('RGBA'); c=c.crop(c.getchannel('A').point(lambda a:255 if a>30 else 0).getbbox())
    k=min(880/c.width,900/c.height); c=c.resize((int(c.width*k),int(c.height*k)),Image.LANCZOS)
    rgb=c.convert('RGB'); rgb=ImageEnhance.Color(rgb).enhance(1.15); rgb=ImageEnhance.Contrast(rgb).enhance(1.08)
    rgb=rgb.filter(ImageFilter.UnsharpMask(2,80,2)); pr=rgb.convert('RGBA'); pr.putalpha(c.getchannel('A'))
    t=fundo.copy().convert('RGBA'); x=(L-pr.width)//2; y=L-40-pr.height
    sh=Image.new('L',(L,L),0); ImageDraw.Draw(sh).ellipse((x+pr.width*.06,L-75,x+pr.width*.94,L-20),fill=170); sh=sh.filter(ImageFilter.GaussianBlur(22))
    t.alpha_composite(Image.merge('RGBA',(Image.new('L',(L,L),20),)*3+(sh,)))
    t.alpha_composite(pr,(x,y))
    Image.open(I+f'{i}.jpg').convert('RGB').save(F+'orig/'+slug[i]+'.jpg',quality=92)
    t.convert('RGB').save(F+slug[i]+'.jpg',quality=88,optimize=True); print(slug[i])
