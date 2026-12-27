// Banco falso, em memória, no lugar do supabase-js: a Rota roda igual, sem tocar no banco de verdade.
(() => {
  const D = window.__mkDados(), doc = a => a.map(x => ({ id: x.id, data: x }));
  const T = window.__T = {
    clientes: doc(D.clientes), prospects: doc(D.prospects), dias: Object.entries(D.dias).map(([id, data]) => ({ id, data })),
    config: [['geral', D.geral], ['empresa', D.empresa], ['metas', D.metas], ['financeiro', D.financeiro]].map(([id, data]) => ({ id, data })),
    crm_produtos: D.produtos, crm_pedidos: D.pedidos, crm_pedido_itens: D.itens, crm_financeiro: D.fin, crm_contas: D.contas, crm_distribuidores: D.dist, crm_transferencias: D.transf, crm_visitas: D.visitas };
  const saldos = () => T.crm_contas.map(c => ({ ...c, saldo: c.saldo_inicial + T.crm_financeiro.filter(f => f.conta_id === c.id && f.pago_em).reduce((s, f) => s + (f.tipo === 'receber' ? 1 : -1) * (+f.valor_pago || 0), 0) + T.crm_transferencias.reduce((s, t) => s + (t.para_conta === c.id ? +t.valor : 0) - (t.de_conta === c.id ? +t.valor : 0), 0) }));
  let seq = 5000; const C = x => JSON.parse(JSON.stringify(x));
  // o que o gatilho do banco faz de verdade: a venda marcada na Rota vira pedido, conta e baixa de estoque
  const sync = (id, data) => { if (!/^\d{4}-\d\d-\d\d$/.test(id)) return;
    Object.entries(data.res || {}).forEach(([cid, r]) => { const vid = id + '|' + cid; if (r.r !== 'venda' || T.crm_pedidos.some(p => p.visita_id === vid)) return;
      const n = ++seq, cli = T.clientes.find(c => c.id === cid); T.crm_pedidos.push({ id: 'o' + n, numero: 218, cliente_id: cid, data: id, status: 'entregue', origem: 'rota', visita_id: vid, total: r.v, forma_pagamento: r.f, nf_status: cli && cli.data.semNota ? 'dispensada' : 'pendente' });
      (r.it || []).forEach(i => { T.crm_pedido_itens.push({ id: 'i' + ++seq, pedido_id: 'o' + n, produto_id: i.p, descricao: i.n, qtd: i.q, preco: i.pu, subtotal: i.q * i.pu }); const p = T.crm_produtos.find(x => x.id === i.p); if (p && p.estoque != null) p.estoque -= i.q }) ;
      const ag = !['dinheiro', 'pix', 'cartao'].includes(r.f), v = new Date(id + 'T12:00'); v.setDate(v.getDate() + (ag ? +r.pz || 7 : 0));
      T.crm_financeiro.push({ id: 'f' + n, tipo: 'receber', descricao: 'Venda na rota', cliente_id: cid, valor: r.v, vencimento: v.toISOString().slice(0, 10), pago_em: ag ? null : id, valor_pago: ag ? null : r.v, conta_id: { dinheiro: 'k1', pix: 'k5', cartao: 'k3' }[r.f] || null }) }) };
  const from = t => { const fs = []; let op = 'select', body, um = false, sel = '', ord = [], lim;
    const val = (r, k) => k.split('.').reduce((a, b) => a && a[b], r);
    const junta = r => { r = C(r); if (t === 'crm_pedidos' && /crm_pedido_itens/.test(sel)) r.crm_pedido_itens = C(T.crm_pedido_itens.filter(i => i.pedido_id === r.id)).map(i => ({ ...i, crm_produtos: C(T.crm_produtos.find(p => p.id === i.produto_id) || null) })); if (t === 'crm_pedido_itens') r.crm_pedidos = C(T.crm_pedidos.find(p => p.id === r.pedido_id) || null); return r };
    const run = () => { const tb = T[t] = T[t] || []; let rows;
      if (op === 'insert') { rows = [].concat(body).map(o => ({ id: 'n' + ++seq, ...C(o) })); tb.push(...rows) }
      else if (op === 'upsert') { rows = [].concat(body).map(o => { const i = tb.findIndex(x => x.id === o.id); if (i < 0) tb.push(C(o)); else tb[i] = { ...tb[i], ...C(o) }; if (t === 'dias') sync(o.id, o.data); return o }) }
      else { rows = tb.filter(r => { const j = fs.some(f => f[0].includes('.')) ? junta(r) : r; return fs.every(([k, f]) => f(val(j, k))) }); if (op === 'update') rows.forEach(r => Object.assign(r, C(body))); if (op === 'delete') T[t] = tb.filter(r => !rows.includes(r)) }
      let o = rows.map(junta); ord.forEach(([k, a]) => o.sort((x, y) => (String(x[k]) > String(y[k]) ? 1 : -1) * (a ? 1 : -1))); if (lim) o = o.slice(0, lim);
      return { data: um ? o[0] || null : o, error: null } };
    const q = { select: s => (sel = s || '', q), insert: b => (op = 'insert', body = b, q), upsert: b => (op = 'upsert', body = b, q), update: b => (op = 'update', body = b, q), delete: () => (op = 'delete', q),
      eq: (k, v) => (fs.push([k, x => x === v]), q), neq: (k, v) => (fs.push([k, x => x !== v]), q), gte: (k, v) => (fs.push([k, x => x >= v]), q), lte: (k, v) => (fs.push([k, x => x <= v]), q), gt: (k, v) => (fs.push([k, x => x > v]), q), lt: (k, v) => (fs.push([k, x => x < v]), q), in: (k, v) => (fs.push([k, x => v.includes(x)]), q), is: (k, v) => (fs.push([k, x => x == v]), q), not: (k, o, v) => (fs.push([k, x => x != v]), q), or: () => q,
      order: (k, o) => (ord.push([k, !(o && o.ascending === false)]), q), limit: n => (lim = n, q), abortSignal: () => q, single: () => (um = true, q), maybeSingle: () => (um = true, q), then: (a, b) => Promise.resolve().then(run).then(a, b), catch: f => Promise.resolve().then(run).catch(f) };
    return q };
  let sessao = !window.__SEM_LOGIN;
  const ses = () => ({ data: { session: sessao ? { user: { email: 'vendedor@exemplo.com' } } : null }, error: null });
  window.supabase = { createClient: () => ({ from, rpc: async n => ({ data: n === 'crm_saldos' ? C(saldos()) : null, error: null }), auth: { getSession: async () => ses(), getUser: async () => ({ data: { user: ses().data.session?.user } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() { } } } }), signOut: async () => ({}), signInWithPassword: async () => ({ error: null }) },
    storage: { from: () => ({ upload: async () => ({ data: {}, error: null }), download: async () => ({ data: new Blob(['%PDF-1.4']), error: null }), createSignedUrl: async () => ({ data: { signedUrl: '#' }, error: null }) }) }, channel: () => ({ on() { return this }, subscribe() { return this } }), functions: { invoke: async () => ({ data: {} }) } }) };
})();
