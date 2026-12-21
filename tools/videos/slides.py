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
 dict(a='s1',k='lista',tag='NOTA FISCAL · PASSO 5 · SEFAZ',t='Entrar no emissor da Sefaz',it=[('1','Serviço "Emitir Nota Fiscal Avulsa Eletrônica (NFA-e)"'),('2','Toque em "Acessar Portal Fazendário"'),('3','Entre com a conta gov.br ou com a inscrição estadual e a senha'),('4','Na primeira vez: "Habilitar a NFA-e"')]),
 dict(a='s2',k='lista',tag='NOTA FISCAL · PASSO 6 · SEFAZ',t='Emitir: Dados da Nota',it=[('1','Toque em "Emitir"'),('2','Operação: Saída'),('3','Natureza da operação: Venda')]),
 dict(a='s3',k='tela',img='r-nf-dados.png',tag='NOTA FISCAL · PASSO 7 · SEFAZ',t='Identificação: copie os dados do cliente',chain=['CNPJ','Nome','Endereço','Estado','Cidade']),
 dict(a='s4',k='tela',img='r-nf-prod.png',tag='NOTA FISCAL · PASSO 8 · SEFAZ',t='Produtos, conferir e transmitir',chain=['Descrição','NCM','Quantidade','Valor','Transmitir']),
 dict(a='s5',k='mock',m='baixar',tag='NOTA FISCAL · PASSO 9',t='Imprimir Nota e baixar o PDF'),
 dict(a='s6',k='mock',m='pasta',tag='NOTA FISCAL · PASSO 10',t='Onde fica: pasta Downloads'),
 dict(a='f7',k='tela',img='r-nf-emitir.png',tag='NOTA FISCAL · PASSO 11',t='Na Rota: PDF, número e "Marcar como emitida"',chain=['PDF da nota','Downloads ou Recentes','escolha a nota']),
 dict(a='f8',k='tela',img='r-nf-enviar.png',tag='NOTA FISCAL · PASSO 12',t='Enviar ao cliente pelo WhatsApp'),
 dict(a='f9b',k='tela',img='r-enviadas.png',tag='NOTA FISCAL · ONDE FICA',t='Notas › Enviadas: tudo guardado'),
 dict(a='t2',k='secao',t='Mais novidades',sub='dessas semanas'),
 dict(a='w1',k='largo',img='w-lista-c.png',tag='CRM · WHATSAPP',t='Atendimento: o WhatsApp no CRM',chain=['Número oficial','Sem bloqueio','Sem custo']),
 dict(a='w2',k='largo',img='c-chat-crop.png',tag='CRM · WHATSAPP',t='O robô responde a qualquer hora',chain=['Boas-vindas','Catálogo em PDF','Dia da entrega','Atendente']),
 dict(a='w3',k='largo',img='w-lista-c.png',tag='CRM · WHATSAPP',t='Três listas e os contadores',chain=['Em atendimento','Pendentes','Concluídos']),
 dict(a='w4',k='largo',img='w-quadro-c.png',tag='CRM · WHATSAPP',t='Quadro do funil',chain=['Atendimento','Pedido','Pagou','Na rota','Concluído']),
 dict(a='w5',k='largo',img='w-chat-c.png',tag='CRM · WHATSAPP',t='Na conversa',chain=['Respostas prontas','Vincular','Concluir atendimento']),
 dict(a='w6',k='largo',img='w-catalogo-c.png',tag='CRM · WHATSAPP',t='Botão Catálogo',chain=['Por categoria','Com ou sem preço','Link do site']),
 dict(a='w7',k='largo',img='w-avisos-c.png',tag='CRM · WHATSAPP',t='Avisos no celular',chain=['Toda mensagem','Só quando pede atendente','Número no ícone']),
 dict(a='n6',k='lista',tag='ROTA E CRM',t='E também',it=[('📅','Venda a prazo com data no calendário'),('💵','Conta antiga paga na visita'),('⛽','Despesas e gasolina no dia certo'),('📦','Pedido ao fornecedor com parcelas')]),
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
.mk{background:#f3f4f7;color:#1b2333;font-family:Inter}.mk-top{background:#20123a;color:#fff;font-size:30px;font-weight:700;padding:34px 30px}.mk-pdf{margin:34px;background:#fff;border:2px solid #d5d9e2;border-radius:10px;padding:34px;display:flex;flex-direction:column;gap:20px}.mk-pdf b{font-size:44px}.mk-pdf span{font-size:24px;color:#555}.mk-pdf i{display:block;height:16px;background:#e4e7ee;border-radius:8px}
.mk-bar{position:absolute;left:24px;right:24px;bottom:34px;background:#2b2a33;color:#fff;border-radius:18px;padding:26px 28px;display:flex;justify-content:space-between;align-items:center;font-size:30px;font-weight:700;outline:5px solid #E8AF3D;outline-offset:5px}.mk-bar small{font-weight:500;color:#cfd3dc;font-size:24px}.mk-bar em{font-style:normal;color:#8ab4ff}
.mk-li{margin:20px 26px 0;background:#fff;border-radius:16px;padding:26px;display:flex;flex-direction:column;gap:6px;border:2px solid #dde1ea}.mk-li b{font-size:32px}.mk-li small{font-size:24px;color:#667}.hl2{outline:5px solid #E8AF3D;outline-offset:4px}.mk-or{margin:40px 26px;font-size:30px;color:#334}
.ilu{position:absolute;top:1615px;width:100%;text-align:center;color:#8ea2cc;font-size:24px;letter-spacing:2px}
.li div span{font-size:40px}
'''
def top(): return '<div class="bg"></div><div class="top"><img src="logo-medalha.jpg"><div><b>AGUIAR</b><span>Rota e CRM · novidades</span></div></div>'
def page(s):
  e=html.escape;b=''
  if s['k']=='capa': b=f'<div class="bg"></div><div class="cen"><img class="m" src="logo-medalha.jpg"><div class="l"></div><h2>{e(s["t"])}</h2><p>{e(s["sub"])}</p></div>'
  elif s['k']=='fim': b=f'<div class="bg"></div><div class="cen"><img class="m" src="logo-medalha.jpg"><h2 style="font-size:92px">{e(s["t"])}</h2><div class="l"></div><p>{e(s["sub"])}</p></div>'
  elif s['k']=='secao': b=top()+f'<div class="cen"><div class="l"></div><h2 style="font-size:130px">{e(s["t"])}</h2><p style="font-size:56px">{e(s["sub"])}</p></div>'
  elif s['k']=='lista': b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1><div class="li">'+''.join(f'<div><em>{e(a)}</em><span>{e(t)}</span></div>' for a,t in s['it'])+'</div>'
  elif s['k']=='mock':
    if s['m']=='baixar':
      inner='<div class="mk-top">Firefox</div><div class="mk-pdf"><b>DANFE</b><span>Nota Fiscal Avulsa Eletrônica</span><i></i><i></i><i style="width:60%"></i><i></i><i style="width:75%"></i></div><div class="mk-bar"><span>⬇ Download concluído<br><small>NFA-e.pdf</small></span><em>Abrir</em></div>'
      cap=['Imprimir Nota','Baixar ⬇','Download concluído']
    else:
      inner='<div class="mk-top">📁 Arquivos › Downloads</div><div class="mk-li hl2"><b>📄 NFA-e.pdf</b><small>agora · PDF</small></div><div class="mk-li"><b>📄 catalogo-aguiar.pdf</b><small>ontem</small></div><div class="mk-li"><b>🖼 foto-produto.jpg</b><small>18/12</small></div><div class="mk-or">ou no Firefox: <b>⋮</b> › <b>Downloads</b></div>'
      cap=['App Arquivos','Downloads','o mais novo no topo']
    b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1><div class="ch" style="top:440px">'+'<i>→</i>'.join(f'<span>{e(c)}</span>' for c in cap)+f'</div><div class="ph mk" style="top:600px;width:520px;height:1000px">{inner}</div><p class="ilu">ilustração</p>'
  elif s['k']=='largo':
    b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1><div class="ch" style="top:440px">'+''.join(f'<span>{e(c)}</span>' for c in s['chain'])+f'</div><div class="ph" style="top:560px;width:1000px;border-radius:34px"><img src="{s["img"]}"></div>'
  else:
    ch='';ptop=450;w=540
    if s.get('chain'):
      ch='<div class="ch" style="top:'+('500' if len(s['t'])>34 else '440')+'px">'+'<i>→</i>'.join(f'<span>{e(c)}</span>' for c in s['chain'])+'</div>';ptop=(680 if len(s['t'])>34 else 620);w=(440 if len(s['t'])>34 else 470)
    b=top()+f'<div class="tag">{e(s["tag"])}</div><h1>{e(s["t"])}</h1>{ch}<div class="ph" style="top:{ptop}px;width:{w}px"><img src="{s["img"]}"></div>'
  return f'<!doctype html><meta charset="utf-8"><style>{CSS}</style><body>{b}</body>'
for i,s in enumerate(S): open(f'slide{i:02d}.html','w').write(page(s))
json.dump(S,open('slides.json','w'),ensure_ascii=False)
print(len(S))
