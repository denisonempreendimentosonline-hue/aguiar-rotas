// Dados INVENTADOS para o treinamento (vídeo e PDF). Nenhum cliente, valor ou meta aqui é de verdade.
// Os mesmos dados alimentam a Rota (banco falso, banco.js) e o CRM (modo de exemplo).
window.__mkDados = () => {
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d) };
  const HOJE = ago(0);
  // semente fixa: os números não mudam de uma gravação para outra
  let sm = 7; const rnd = () => (sm = (sm * 16807) % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const lista = [
    // quinta da Zona Sul (dia do treinamento)
    ['Mercadinho Boa Esperança', 'Orlando Dantas', -10.9702, -37.0772], ['Mercearia do Bairro', 'Orlando Dantas', -10.9718, -37.0760],
    ['Padaria Pão Dourado', 'Orlando Dantas', -10.9690, -37.0751], ['Mercadinho Bom Vizinho', 'São Conrado', -10.9655, -37.0850],
    ['Lanchonete Sabor da Tarde', 'São Conrado', -10.9640, -37.0868], ['Mercadinho Três Irmãos', 'Augusto Franco', -10.9790, -37.0655],
    ['Conveniência Ponto Certo', 'Augusto Franco', -10.9808, -37.0668], ['Mercearia Flor do Campo', 'Augusto Franco', -10.9800, -37.0690],
    ['Mercadinho Sol Nascente', 'Luzia', -10.9420, -37.0660], ['Padaria Trigo Bom', 'Inácio Barbosa', -10.9530, -37.0600], ['Mercadinho Avenida', 'Luzia', -10.9435, -37.0680],
    ['Mercearia da Estrada', 'Sobrado', -10.9300, -37.1300], ['Mercadinho Pare Aqui', 'Sobrado', -10.9310, -37.1310],
    ['Mercadinho Beira Mar', 'Farolândia', -10.9750, -37.0580], ['Padaria Santa Clara', 'Santa Maria', -10.9900, -37.0900], ['Mercadinho Novo Dia', 'Aeroporto', -10.9860, -37.0750],
    ['Mercearia Vizinhança', 'Ponto Novo', -10.9360, -37.0740], ['Mercadinho Castelo', 'Castelo Branco', -10.9340, -37.0790], ['Padaria Bom Dia', 'Jabotiana', -10.9400, -37.0950],
    ['Mercadinho Central', 'América', -10.9200, -37.0780], ['Mercearia Paraíso', 'Novo Paraíso', -10.9180, -37.0820], ['Bomboniere Doce Mel', 'Centro', -10.9110, -37.0510],
    ['Mercadinho Primavera', 'Santos Dumont', -10.8880, -37.0730], ['Padaria Alvorada', 'Bugio', -10.8900, -37.0900], ['Mercadinho Bela Vista', 'Siqueira Campos', -10.9160, -37.0660],
    ['Mercearia Progresso', 'Getúlio Vargas', -10.9130, -37.0590], ['Mercadinho da Praça', 'Industrial', -10.8980, -37.0560], ['Lanchonete Ponto Bom', 'Cirurgia', -10.9170, -37.0600]];
  const ruas = ['Rua das Flores', 'Rua do Comércio', 'Avenida Principal', 'Rua da Paz', 'Travessa Boa Vista', 'Rua São Jorge'];
  const clientes = lista.map(([nome, bairro, lat, lng], i) => ({ id: 'tr' + p2(i + 1), cod: i + 1, nome, bairro, cidade: 'Aracaju', end: ruas[i % 6] + ', ' + (40 + i * 13), tel: '79 90000-' + String(1000 + i * 7), lat, lng, status: 'ativo', prazo: 14, dias: [], nfOk: i % 3 !== 2, semNota: i % 3 === 2,
    ...(i % 4 === 0 ? { cnpj: '00.000.000/0001-' + p2(i + 1), ie: '27000000' + p2(i) } : {}), ultVenda: ago(14 + i % 9), ultValor: 90 + i * 7 }));
  clientes[3].obs = 'Recebe só até 11h'; clientes[6].aprox = true; clientes[7].ultVenda = ago(75);
  clientes.push({ id: 'tr90', cod: 90, nome: 'Mercadinho Antigo', bairro: 'Centro', cidade: 'Aracaju', status: 'inativo', dias: [], ultVenda: ago(240), ultValor: 60 });
  const dist = [
    { id: 'd1', nome: 'Fábrica de Doces Modelo', situacao: 'parceiro', comissao_pct: 0, prazo_pagamento_dias: 28, pedido_minimo: 500, cidade: 'Itabaiana', uf: 'SE', telefone: '79900001111', linha: 'Paçocas e pé de moleque' },
    { id: 'd2', nome: 'Biscoitos Exemplo', situacao: 'parceiro', prazo_pagamento_dias: 21, pedido_minimo: 400, cidade: 'Lagarto', uf: 'SE', telefone: '79900002222', linha: 'Biscoito de goma' },
    { id: 'd3', nome: 'Temperos da Feira', situacao: 'contato', linha: 'Temperos', cidade: 'Aracaju', uf: 'SE', telefone: '79900003333' },
    { id: 'd4', nome: 'Balas do Nordeste', situacao: 'oportunidade', linha: 'Balas e pirulitos', cidade: 'Feira de Santana', uf: 'BA' }];
  const P = (id, nome, unidade, preco, custo, estoque, categoria, distribuidor_id, foto) => ({ id, nome, unidade, preco, custo, estoque, categoria, distribuidor_id, ativo: true, no_site: true, ncm: '1704.90.90', un_por_emb: unidade === 'fardo' ? 20 : 50, foto_url: foto ? '../loja/fotos/' + foto + '.jpg' : null });
  const produtos = [
    P('p1', 'Bolachinha de goma 35g', 'fardo', 30, 21, 42, 'Biscoitos de goma', 'd2', 'rio-real-35g'), P('p2', 'Biscoito de goma 70g', 'fardo', 48, 34, 25, 'Biscoitos de goma', 'd2', 'rio-real-70g'),
    P('p3', 'Paçoca Big Rolha', 'pote', 26, 18, 4, 'Paçocas', 'd1', 'pacoca-big-rolha'), P('p4', 'Paçoca Molecão', 'pote', 24, 16.5, 31, 'Paçocas', 'd1', 'pacoca-molecao'),
    P('p5', 'Pé de moça', 'pote', 32, 22, 18, 'Doces de leite e chocolate', 'd1', 'pe-de-moca'), P('p6', 'Doce de banana', 'pote', 28, 19, 3, 'Doces de fruta', 'd1', 'doce-de-banana'),
    P('p7', 'Pé de moleque crocante', 'pote', 27, 18.5, 22, 'Pé de moleque e crocantes', 'd1', 'pe-de-moleque-crocante'), P('p8', 'Tempero nordestino', 'pacote', 15, 9.5, 40, 'Temperos', 'd3', 'tempero-nordestino')].sort((a, b) => a.nome.localeCompare(b.nome));
  const pedidos = [], itens = [], fin = [], visitas = [], dias = {};
  let num = 100;
  const F = { dinheiro: 'Dinheiro', pix: 'Pix', cartao: 'Cartão', fiado: 'A prazo (fiado)', boleto: 'Boleto' }, CT = { dinheiro: 'k1', pix: 'k5', cartao: 'k3' };
  const venda = (c, data, its, f, h, nf) => {
    const id = 'o' + (++num), total = its.reduce((s, [p, q]) => s + produtos.find(x => x.id === p).preco * q, 0);
    pedidos.push({ id, numero: num, cliente_id: c.id, distribuidor_id: null, data, criado_em: data + 'T' + h + ':00', status: 'entregue', origem: 'rota', visita_id: data + '|' + c.id, total, desconto: 0, forma_pagamento: F[f], nf_status: nf || 'dispensada' });
    its.forEach(([p, q]) => { const x = produtos.find(y => y.id === p); itens.push({ id: 'i' + itens.length, pedido_id: id, produto_id: p, descricao: x.nome, qtd: q, preco: x.preco, subtotal: x.preco * q }) });
    const pago = f in CT, v = new Date(data + 'T12:00'); v.setDate(v.getDate() + (pago ? 0 : 14));
    fin.push({ id: 'f' + num, tipo: 'receber', descricao: 'Venda na rota nº ' + num, categoria: 'Vendas', cliente_id: c.id, pedido_id: id, valor: total, vencimento: iso(v), pago_em: pago ? data : null, valor_pago: pago ? total : null, forma: F[f], conta_id: CT[f] || null, obs: 'auto-rota' });
    c.ultVenda = data; c.ultValor = total; return { id, total }
  };
  const ds = []; for (let i = 52; i > 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); if (d.getDay() % 6 && !['2026-12-25', '2027-01-01'].includes(iso(d))) ds.push(iso(d)) }
  ds.forEach((data, di) => {
    const cs = clientes.slice(8, 28).filter((_, i) => (i + di) % 3 === 0).slice(0, 7), res = {}; let hh = 8 * 60 + 20;
    cs.forEach((c, i) => {
      const h = p2(hh / 60 | 0) + ':' + p2(hh % 60); hh += 35 + Math.floor(rnd() * 20); const r = rnd();
      if (r < .72) { const its = [[pick(['p1', 'p2']), 1 + Math.floor(rnd() * 3)], [pick(['p4', 'p5', 'p7', 'p8']), 1 + Math.floor(rnd() * 2)]], f = pick(['dinheiro', 'pix', 'pix', 'cartao', 'fiado']);
        const v = venda(c, data, its, f, h, null); res[c.id] = { h, r: 'venda', v: v.total, f, it: its.map(([p, q]) => ({ p, q, n: produtos.find(x => x.id === p).nome, pu: produtos.find(x => x.id === p).preco })) }; visitas.push({ id: 'v' + visitas.length, cliente_id: c.id, data, hora: h, resultado: 'venda', valor: v.total }) }
      else { const t = r < .9 ? 'sem_venda' : 'fechado'; res[c.id] = { h, r: t }; visitas.push({ id: 'v' + visitas.length, cliente_id: c.id, data, hora: h, resultado: t }) }
    });
    dias[data] = { kmIni: 85000 + di * 46, kmFim: 85000 + di * 46 + 38 + di % 9, gpsKm: 38 + di % 9, kmOk: true, res, inicio: '08:05', fim: '16:40' };
  });
  fin.forEach(f => { if (!f.pago_em && f.vencimento < ago(9)) { f.pago_em = f.vencimento; f.valor_pago = f.valor; f.conta_id = 'k5' } });
  // conta em aberto do cliente do exemplo + notas em cada situação
  const o1 = venda(clientes[1], ago(16), [['p1', 2], ['p4', 1]], 'fiado', '09:10', 'enviada'), v0 = venda(clientes[5], ago(9), [['p2', 2]], 'fiado', '10:20', 'pendente');
  venda(clientes[0], ago(2), [['p1', 3], ['p5', 1]], 'pix', '09:15', 'pendente'); venda(clientes[12], ago(3), [['p2', 2], ['p7', 1]], 'boleto', '11:00', 'emitida');
  const pd = i => pedidos.find(x => x.id === i); Object.assign(pd(o1.id), { nf_numero: '000131', nf_em: ago(15), nf_arquivo: 'x/nota.pdf', nf_enviada_em: ago(15) });
  Object.assign(pedidos[pedidos.length - 1], { nf_numero: '000132', nf_em: ago(2), nf_arquivo: 'y/nota.pdf' });
  pedidos.slice(8, 12).forEach((p, i) => Object.assign(p, { nf_status: 'enviada', nf_numero: '00012' + i, nf_em: p.data, nf_arquivo: 'z' + i + '/nota.pdf', nf_enviada_em: p.data }));
  // pedido pago pelo site, com entrega hoje
  pedidos.push({ id: 'site1', numero: ++num, cliente_id: clientes[2].id, data: ago(1), criado_em: ago(1) + 'T15:00:00', status: 'confirmado', origem: 'site', total: 134, desconto: 0, forma_pagamento: 'Pix', contato: { nome: 'Padaria Pão Dourado', tel: '79900001014', bairro: 'Orlando Dantas', end: 'Avenida Principal, 66' }, pag_status: 'pago', pag_metodo: 'pix', entrega_prevista: HOJE, nf_status: 'dispensada' });
  [['p1', 2], ['p4', 2], ['p6', 1]].slice(0, 2).forEach(([p, q]) => { const x = produtos.find(y => y.id === p); itens.push({ id: 'i' + itens.length, pedido_id: 'site1', produto_id: p, descricao: x.nome, qtd: q, preco: x.preco, subtotal: x.preco * q }) });
  itens[itens.length - 1].qtd = 3; pedidos[pedidos.length - 1].total = 132; itens[itens.length - 1].subtotal = 72;
  fin.push({ id: 'fs1', tipo: 'receber', descricao: 'Pedido do site nº ' + num, categoria: 'Vendas', cliente_id: clientes[2].id, pedido_id: 'site1', valor: 132, vencimento: ago(1), pago_em: ago(1), valor_pago: 132, forma: 'Pix', conta_id: 'k6' });
  // saídas
  let g = 0; const sai = (descricao, categoria, valor, venc, pago, forma, conta_id) => fin.push({ id: 'g' + (++g), tipo: 'pagar', descricao, categoria, valor, vencimento: venc, pago_em: pago ? venc : null, valor_pago: pago ? valor : null, forma, conta_id: pago ? conta_id : null, obs: 'Registrado no Rota' });
  sai('Abastecimento · 20,0 L a R$ 6,84', 'Combustível', 136.8, ago(15), 1, 'Pix', 'k5'); sai('Abastecimento · 22,0 L a R$ 6,84', 'Combustível', 150.48, ago(7), 1, 'Pix', 'k5'); sai('Almoço na rota', 'Alimentação', 22, ago(8), 1, 'Dinheiro', 'k1'); sai('Almoço na rota', 'Alimentação', 25, ago(2), 1, 'Dinheiro', 'k1');
  sai('Troca de óleo', 'Manutenção do carro', 180, ago(10), 1, 'Pix', 'k5'); sai('Retirada para casa · Mercado e compras', 'Pró-labore', 350, ago(6), 1, 'Pix', 'k5'); sai('Retirada para casa · Contas fixas da casa · energia', 'Pró-labore', 210, ago(3), 1, 'Pix', 'k5');
  sai('Plano do celular', 'Telefone/internet', 60, ago(-4), 0, 'Boleto'); sai('DAS do MEI', 'Impostos', 80, ago(-1), 0, 'Boleto'); sai('Boleto Fábrica de Doces Modelo', 'Compra de mercadoria', 420, ago(-9), 0, 'Boleto');
  const pf = (g, p, q, u, em, chega, cu, k, n, v, venc, pago) => fin.push({ id: g + k, tipo: 'pagar', descricao: 'Pedido ao fornecedor · ' + produtos.find(x => x.id === p).nome + ' · ' + q + ' ' + u, categoria: 'Compra de mercadoria', distribuidor_id: 'd1', parcela: n > 1 ? k + '/' + n : null, valor: v, vencimento: venc, pago_em: pago ? venc : null, valor_pago: pago ? v : null, conta_id: pago ? 'k5' : null, obs: 'estoque-pedido:' + JSON.stringify({ g, p, q, u, em, chega, cu, ce: q * cu, pg: n > 1 ? 'dup' : 'entrega' }) });
  pf('pfa', 'p7', 24, 'potes', ago(3), ago(-2), 18.5, 1, 1, 444, ago(-2)); [1, 2, 3].forEach(k => pf('pfb', 'p5', 30, 'potes', ago(5), ago(-1), 22, k, 3, 220, ago(-20 - 7 * k)));
  const compras = [{ id: 'nf1', distribuidor_id: 'd2', fornecedor_nome: 'Biscoitos Exemplo', numero: '1842', serie: '1', entrada: ago(8), emissao: ago(9), origem: 'xml', valor_produtos: 1310, frete: 40, desconto: 0, icms: 0, icms_st: 0, ipi: 0, total: 1350, itens: [{ n: 1, produto_id: 'p1', descricao: 'BOLACHINHA GOMA 35G FD', codigo_forn: 'BG35', ncm: '19053100', unidade_nf: 'FD', qtd_nf: 30, fator: 1, qtd: 30, valor_total: 630, custo_unit: 21.65, entrou: true }, { n: 2, produto_id: 'p2', descricao: 'BISCOITO GOMA 70G FD', codigo_forn: 'BG70', ncm: '19053100', unidade_nf: 'FD', qtd_nf: 20, fator: 1, qtd: 20, valor_total: 680, custo_unit: 35.05, entrou: true }] }];
  fin.push({ id: 'cp1', tipo: 'pagar', descricao: 'Nota nº 1842 · Biscoitos Exemplo', categoria: 'Compra de mercadoria', distribuidor_id: 'd2', parcela: '1/1', valor: 1350, vencimento: ago(8), pago_em: ago(8), valor_pago: 1350, conta_id: 'k5', obs: 'compra:nf1' });
  const ini = '2026-11-20', K = (id, nome, tipo, formas, s, ordem) => ({ id, nome, tipo, formas, saldo_inicial: s, saldo_inicial_em: ini, ativo: true, ordem });
  const contas = [K('k1', 'Dinheiro em mãos', 'dinheiro', ['Dinheiro'], 0, 1), K('k2', 'Caixa', 'banco', [], 300, 2), K('k3', 'SumUp', 'maquininha', ['Cartão'], 0, 3), K('k5', 'Banco Inter', 'banco', ['Pix', 'Boleto', 'Transferência'], 2500, 4), K('k6', 'InfinitePay (site)', 'online', [], 0, 5)];
  const rec1 = fin.filter(f => f.conta_id === 'k1' && f.tipo === 'receber').reduce((s, f) => s + f.valor_pago, 0) - 47;
  const transf = [{ id: 't1', de_conta: 'k1', para_conta: 'k2', valor: Math.max(0, Math.round((rec1 - 185) / 10) * 10), data: ago(6), obs: 'Depósito registrado no Rota' }, { id: 't2', de_conta: 'k2', para_conta: 'k5', valor: 400, data: ago(5), obs: 'Caixa → Inter registrado no Rota' }];
  const prospects = [
    { id: 'x1', nome: 'Mercadinho Boa Compra', tipo: 'Mercadinho', bairro: 'Augusto Franco', cidade: 'Aracaju', end: 'Rua da Paz, 210', status: 'novo', tel: '79900004001', lat: -10.9795, lng: -37.0672 },
    { id: 'x2', nome: 'Padaria Delícia', tipo: 'Padaria', bairro: 'Orlando Dantas', cidade: 'Aracaju', end: 'Rua do Comércio, 88', status: 'novo', lat: -10.9708, lng: -37.0755 },
    { id: 'x3', nome: 'Mercearia Economia', tipo: 'Mercearia', bairro: 'São Conrado', cidade: 'Aracaju', end: 'Rua das Flores, 15', status: 'interessado', etapa: 'proposta', prox: 'levar amostras', lat: -10.9648, lng: -37.0859 },
    { id: 'x4', nome: 'Restaurante Maré Alta', tipo: 'Restaurante', bairro: 'Atalaia', cidade: 'Aracaju', end: 'Avenida da Praia, 500', status: 'novo', noite: true, nota: 'ótima', horas: ['17:00-23:00', '17:00-23:00', '17:00-23:00', '17:00-23:00', '17:00-23:00', '17:00-00:00', '17:00-00:00'], lat: -10.9870, lng: -37.0480 },
    { id: 'x5', nome: 'Bar Vento Sul', tipo: 'Bar', bairro: 'Atalaia', cidade: 'Aracaju', end: 'Avenida da Praia, 720', status: 'novo', noite: true, nota: 'boa', horas: ['18:00-00:00', '', '18:00-00:00', '18:00-00:00', '18:00-00:00', '18:00-01:00', '18:00-01:00'], lat: -10.9890, lng: -37.0490 },
    { id: 'x6', nome: 'Pousada Maresia', tipo: 'Pousada', bairro: 'Atalaia', cidade: 'Aracaju', end: 'Rua do Farol, 60', status: 'novo', lat: -10.9860, lng: -37.0500 },
    { id: 'x7', nome: 'Mercadinho Ideal', tipo: 'Mercadinho', bairro: 'Ponto Novo', cidade: 'Aracaju', status: 'interessado', etapa: 'contato', lat: -10.9365, lng: -37.0745 }];
  const tarefas = [{ id: 't1', titulo: 'Levar amostras de pé de moça', cliente_id: 'tr04', vence_em: HOJE, prioridade: 'alta', feita: false }, { id: 't2', titulo: 'Ligar para o fornecedor de biscoito', vence_em: ago(-1), prioridade: 'normal', feita: false }, { id: 't3', titulo: 'Conferir validade do estoque', vence_em: ago(-4), prioridade: 'normal', feita: false }, { id: 't4', titulo: 'Pagar o DAS', vence_em: ago(1), prioridade: 'alta', feita: true }];
  const interacoes = [{ id: 'n1', cliente_id: 'tr02', tipo: 'cobranca', resumo: 'Cobrança enviada pelo WhatsApp', quando: ago(1) + 'T10:00:00' }];
  const metas = { padrao: 12000, meses: { '2026-12': 6000 }, semana: 2500, dia: 500, lucro_bruto: 5200, despesas: 1200, investir: 300, inicio: '2027-01-01' };
  const financeiro = { margem_media: 30, prolabore: { valor: 3000 }, limites: { 'Alimentação': 300, 'Combustível': 800, 'Manutenção do carro': 500 } };
  const empresa = { cnpj: '00.000.000/0001-00', ie: '000.000.000', razao_social: 'Empresa Exemplo', nome_comercial: 'Aguiar Representações', cep: '49000-000', end: 'Rua Exemplo', num: '100', bairro: 'América', cidade: 'Aracaju', uf: 'SE', tel: '79 90000-0000', email: 'exemplo@exemplo.com', nat: 'Venda de mercadoria', cfop: '5102', conferido: true };
  const geral = { nome: 'Aguiar (base)', lat: -10.9245, lng: -37.0790, volta: true, vel: 25, par: 10, consumo: 10, preco: 6.84, raio: 100, inativoDias: 180, estoqueAviso: 5, roteiro: window.__ROTEIRO, feriados: window.__FERIADOS, regioes: [], estoquePedido: {} };
  const avar = { a1: { p: 'p1', q: 2, un: 'emb', te: 2, cu: 21, v: 42, em: ago(8), mot: 'Quebrado ou amassado', compra: 'nf1', d: 'd2', st: 'pend' }, a2: { p: 'p2', q: 1, un: 'emb', te: 0, cu: 34, v: 34, em: ago(8), mot: 'Embalagem aberta ou rasgada', compra: 'nf1', d: 'd2', st: 'desconto', res: { em: ago(6), desc: 34 } } };
  return { clientes, dist, produtos, pedidos, itens, fin, visitas, dias, contas, transf, prospects, tarefas, interacoes, metas, financeiro, empresa, geral, compras, avar };
};
// O CRM no modo de exemplo usa este formato
window.__demoCRM = () => { const d = window.__mkDados();
  return { cli: d.clientes, pro: d.prospects, dist: d.dist, prod: d.produtos, ped: d.pedidos, fin: d.fin, tar: d.tarefas, int: d.interacoes, vis: d.visitas, contas: d.contas, transf: d.transf, itens: d.itens.map(i => ({ p: i.pedido_id, pr: i.produto_id, d: i.descricao, q: i.qtd, v: i.subtotal })), meta: d.metas, fincfg: d.financeiro, geral: d.geral, empresa: d.empresa, compras: d.compras, ccfg: {}, avar: d.avar, nfant: {} } };
// O Atendimento de exemplo, ajustado para o treinamento: aviso e promoção ligados e uma conversa inteira do robô.
window.__demoWA = (d, WA) => {
  WA.cfg = { pagos: { ligado: true, limite: 30 }, numero: '79900000000' };
  const m = n => new Date(Date.now() - n * 6e4).toISOString(), por = id => d.conv.find(c => c.id === id), R = (id, texto, n, x) => ({ id, direcao: 'out', texto, em: m(n), status: 'lida', enviado_por: 'robo', ...x }), C = (id, texto, n, x) => ({ id, direcao: 'in', texto, em: m(n), status: 'recebida', ...x });
  d.msgs.w6 = [C('f1', 'Bom dia, vocês vendem paçoca?', 9), ...d.msgs.w6.slice(1, 4).map((x, i) => ({ ...x, em: m(9) })),
    C('f5', 'Dia da entrega', 7, { tipo: 'interactive' }), R('f6', 'Me diga o nome do seu *bairro* (ou da sua *cidade*, se for fora de Aracaju) que eu te falo o dia em que a nossa rota passa aí. 📍', 7), C('f7', 'Luzia', 6),
    R('f8', 'A nossa rota passa em *Luzia* de 15 em 15 dias. A próxima passagem é *segunda-feira, 01/02*. 🚚\n\nFazendo o pedido pelo site, ele é entregue na próxima passagem: https://aguiardistribuicao.com.br/loja/', 6),
    R('f9', 'Posso te ajudar com mais alguma coisa?', 6), C('f10', 'Falar com atendente', 3, { tipo: 'interactive' }), R('f11', 'Certo! Já avisei a nossa equipe e logo um atendente te responde por aqui. 😊', 2)];
  d.msgs.w4 = [C('h1', 'Fiz o pedido no site agora, chega quinta?', 130)]; d.msgs.w5 = [C('i1', 'Pix feito ✅', 300)];
  por('w2').ultima_msg = d.msgs.w2[0].texto = 'Vocês entregam no Santa Maria?';
  return d;
};
