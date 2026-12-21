import json,os,html
D=os.getcwd()
CH=['América','Novo Paraíso','Olaria','Castelo Branco','Suíça','Siqueira Campos']
S=[
 dict(a='a1',k='capa',t='O que mudou no sistema',sub='Rota e CRM · dezembro de 2026'),
 dict(a='n2',k='tela',img='r-paradas.png',tag='NOVO · HOJE',t='Rota: um bairro de cada vez',chain=CH),
 dict(a='n3',k='tela',img='c-fin-filtro.png',tag='NOVO · HOJE',t='Financeiro: escolha o período'),
 dict(a='n4',k='tela',img='c-fin-prev.png',tag='NOVO · HOJE',t='Previsão: quanto entra e quanto sai'),
 dict(a='t1',k='secao',t='Nota fiscal',sub='passo a passo'),
 dict(a='f2',k='tela',img='r-venda-nf.png',tag='NOTA FISCAL · PASSO 1',t='Na venda: o cliente emite nota?'),
 dict(a='f3',k='tela',img='r-notas.png',tag='NOTA FISCAL · PASSO 2',t='Aba Notas: toque na venda pendente'),
 dict(a='f4',k='tela',img='r-nf-dados.png',tag='NOTA FISCAL · PASSO 3',t='Os dados prontos para copiar'),
 dict(a='f5',k='tela',img='r-firefox.png',tag='NOTA FISCAL · PASSO 4',t='Abra o emissor no Firefox'),
 dict(a='f6',k='lista',tag='NOTA FISCAL · PASSO 5',t='No portal da Sefaz',it=[('1','CNPJ do cliente'),('2','Nome e endereço'),('3','Produtos, quantidades e valores'),('4','Emitir a nota'),('5','Baixar o PDF (vai para Downloads)')]),
 dict(a='f7',k='tela',img='r-nf-emitir.png',tag='NOTA FISCAL · PASSO 6',t='Número, PDF e "Marcar como emitida"'),
 dict(a='f8',k='tela',img='r-nf-enviar.png',tag='NOTA FISCAL · PASSO 7',t='Enviar ao cliente pelo WhatsApp'),
 dict(a='f9b',k='tela',img='r-enviadas.png',tag='NOTA FISCAL · ONDE FICA',t='Notas › Enviadas: tudo guardado'),
 dict(a='t2',k='secao',t='Mais novidades',sub='dessas semanas'),
 dict(a='n5',k='largo',img='c-chat-crop.png',tag='CRM · ATENDIMENTO',t='WhatsApp no CRM, com robô',chain=['Boas-vindas','Catálogo','Dia da entrega','Aviso no celular']),
 dict(a='n6',k='lista',tag='ROTA E CRM',t='E também',it=[('📅','Venda a prazo com data no calendário'),('💵','Conta antiga paga na visita'),('⛽','Despesas e gasolina no dia certo'),('📦','Pedido ao fornecedor com parcelas'),('🔔','Aviso no celular quando chega mensagem')]),
 dict(a='n7',k='fim',t='Representação que voa alto',sub='aguiardistribuicao.com.br'),
]
CSS='''*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;overflow:hidden;font-family:Inter,sans-serif;color:#fff;background:radial-gradient(1200px 900px at 50% 20%,#1B3E8C 0%,#0B1F45 55%,#060F24 100%);position:relative}
.bg{position:absolute;inset:0;background:url(aguia.png) center 62%/900px no-repeat;opacity:.06}
.top{position:absolute;top:70px;left:70px;right:70px;display:flex;align-items:center;gap:22px}.top img{width:84px;height:84px;border-radius:50%;border:3px solid #E8AF3D}.top b{font-size:34px;letter-spacing:4px;color:#E8AF3D;font-family:'Inter Display',Inter;font-weight:800}.top span{display:block;font-size:24px;color:#B8C7E8;letter-spacing:1px;font-weight:500}
.tag{position:absolute;top:200px;left:70px;background:#E8AF3D;color:#0B1F45;font-weight:800;font-size:28px;letter-spacing:2px;padding:10px 24px;border-radius:40px}
h1{position:absolute;top:268px;left:70px;right:70px;font-size:64px;line-height:1.08;font-weight:800;font-family:'Inter Display',Inter}
.ph{position:absolute;left:50%;transform:translateX(-50%);border:14px solid #0a0f1c;border-radius:64px;overflow:hidden;box-shadow:0 40px 90px rgba(0,0,0,.55),0 0 0 3px #2a3d6b}.ph img{display:block;width:100%}
.ch{position:absolute;left:70px;right:70px;display:flex;flex-wrap:wrap;gap:12px;align-items:center}.ch span{background:rgba(61,139,255,.18);border:2px solid #3D8BFF;border-radius:30px;padding:8px 18px;font-size:28px;font-weight:700}.ch i{color:#E8AF3D;font-style:normal;font-size:30px;font-weight:800}
.cen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 80px;gap:34px}.cen img.m{width:420px;height:420px;border-radius:50%;border:8px solid #E8AF3D;box-shadow:0 0 120px rgba(232,175,61,.45)}
.cen h2{font-size:104px;line-height:1.02;font-weight:800;font-family:'Inter Display',Inter}.cen p{font-size:44px;color:#B8C7E8;font-weight:600}.cen .l{width:180px;height:8px;background:#E8AF3D;border-radius:8px}
.li{position:absolute;top:440px;left:70px;right:70px;display:flex;flex-direction:column;gap:26px}.li div{display:flex;align-items:center;gap:28px;background:rgba(14,30,69,.85);border:2px solid #2a4a8f;border-radius:28px;padding:30px 34px;font-size:42px;font-weight:700;line-height:1.15}.li em{flex:none;width:86px;height:86px;border-radius:50%;background:#E8AF3D;color:#0B1F45;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:46px;font-weight:800}
'''
def top(): return '<div class="bg"></div><div class="top"><img src="logo-medalha.jpg"><div><b>AGUIAR</b><span>Rota e CRM · novidades</span></div></div>'
def page(s):
  e=html.escape;b=''
  if s['k']=='capa': b=f'<div class="bg"></div><div class="cen"><img class="m" src="logo-medalha.jpg"><div class="l"></div><h2>{e(s["t"])}</h2><p>{e(s["sub"])}</p></div>'
  elif s['k']=='fim': b=f'<div class="bg"></div><div class="cen"><img class="m" src="logo-medalha.jpg"><h2 style="font-size:92px">{e(s["t"])}</h2><div class="l"></div><p>{e(s["sub"])}</p></div>'
  elif s['k']=='secao': b=top()+f'<div class="cen"><div class="l"></div><h2 style="font-size:130px">{e(s["t"])}</h2><p style="font-size:56px">{e(s["sub"])}</p></div>'
  elif s['k']=='lista': b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1><div class="li">'+''.join(f'<div><em>{e(a)}</em><span>{e(t)}</span></div>' for a,t in s['it'])+'</div>'
  elif s['k']=='largo':
    b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1><div class="ch" style="top:440px">'+''.join(f'<span>{e(c)}</span>' for c in s['chain'])+f'</div><div class="ph" style="top:560px;width:1000px;border-radius:34px"><img src="{s["img"]}"></div>'
  else:
    ch='';ptop=450;w=540
    if s.get('chain'):
      ch='<div class="ch" style="top:440px">'+'<i>→</i>'.join(f'<span>{e(c)}</span>' for c in s['chain'])+'</div>';ptop=620;w=470
    b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1>{ch}<div class="ph" style="top:{ptop}px;width:{w}px"><img src="{s["img"]}"></div>'
  return f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body>{b}</body>'
for i,s in enumerate(S): open(f'slide{i:02d}.html','w').write(page(s))
json.dump(S,open('slides.json','w'),ensure_ascii=False)
print(len(S))
