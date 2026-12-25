# Recorta os quadros e junta em folhas webp. Uso: python3 folhas.py <quadros> <loja>
import sys,glob,json,os
from PIL import Image
ent,loja=sys.argv[1:3];LADO=2400;ALT=1100;PARTES=4   # ALT = altura da tela a que os quadros correspondem
fs=sorted(glob.glob(ent+'/*.png'));q=[];os.makedirs(loja+'/voo',exist_ok=True)
folhas=[];por=-(-len(fs)//PARTES)
for n in range(0,len(fs),por):
    itens=[]
    for f in fs[n:n+por]:
        im=Image.open(f).convert('RGBA').resize((ALT,ALT),Image.LANCZOS,reducing_gap=3.0)
        bx=im.getchannel('A').point(lambda v:255 if v>6 else 0).getbbox() or (0,0,2,2)
        itens.append((im.crop(bx),bx))
    x=y=h=0;L=2000;pos=[]
    for im,bx in itens:
        if x+im.width>L:x=0;y+=h+2;h=0
        pos.append((x,y));x+=im.width+2;h=max(h,im.height)
    fo=Image.new('RGBA',(L,y+h))
    for (im,bx),(px,py) in zip(itens,pos):
        fo.paste(im,(px,py))
        # folha, x, y, largura, altura, e o canto do recorte medido a partir do meio da tela
        q.append([len(folhas),px,py,im.width,im.height,round(bx[0]-ALT/2),round(bx[1]-ALT/2)])
    nome=f'voo/aguia-{len(folhas)+1}.webp';fo.save(f'{loja}/{nome}',quality=72,alpha_quality=80,method=6);folhas.append(nome)
    if n+por>=len(fs):  # águia de asas abertas para a tela "Toque para entrar"
        im=max((i for i,_ in itens),key=lambda i:i.height);im.save(f'{loja}/voo/porta.webp',quality=82,method=6)
for a,f in zip(q,fs):
    cx,cy=json.load(open(f[:-3]+'json'));a+=[round(cx*ALT/2,1),round(-cy*ALT/2,1)]   # meio do corpo (x, y), para alargar a volta no computador e soltar os brilhos
print('const Q='+json.dumps(q,separators=(',',':'))+';',file=open(ent+'/dados.js','w'))
