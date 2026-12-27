// Roteiro do treinamento da Rota. Em cada fala, {} marca a palavra em que o passo acontece.
// Passos: v = destacar, t = tocar, e = digitar, r = rolar, x = tirar destaque, foto = guardar imagem para o PDF.
const DIA = [['v', '#days']];
module.exports = {
  login: true, nome: 'Aguiar Rota', sub: 'O aplicativo do dia na rua',
  caps: [
    { t: 'Boas-vindas', b: [
      { cartao: { tipo: 'abre' }, n: 'Olá! Este é o treinamento do Aguiar Rota, o aplicativo que organiza o seu dia na rua.' },
      { cartao: { tipo: 'lista', t: 'O que você vai aprender', i: ['Ver a rota do dia e mudar quando precisar', 'Chegar no cliente e registrar a venda', 'Receber conta em aberto', 'Cuidar de estoque, clientes e notas', 'Fechar o dia com tudo certo'] }, n: 'Vou mostrar passo a passo: {}a rota do dia, {}como registrar a venda, {}como receber uma conta em aberto, {}o estoque, os clientes e as notas, {}e como fechar o dia. Os clientes e os valores que aparecem aqui são inventados, só para o treino.' }] },
    { t: 'Entrar no aplicativo', b: [
      { n: 'Abra o aplicativo pelo ícone Aguiar Rota. Na primeira vez, {}digite o seu e-mail, {}a sua senha, {}e toque em Entrar.', s: [['v', '#lEmail'], ['v', '#lSenha'], [['v', '#fLogin >> txt=Entrar'], ['foto', 'login', ['#lEmail', '#lSenha', '#fLogin >> txt=Entrar', '#lEsq']]]] },
      { n: 'Se esquecer a senha, {}toque em Esqueci a senha, e chega um e-mail para criar outra.', s: [['v', '#lEsq']] },
      { n: '{}Depois disso, o aplicativo já abre direto. {}Aqui em cima ficam as seis abas: Rota, Clientes, Novos negócios, {}Resumo do dia, Notas e Ajustes. É só arrastar para o lado para ver todas.', s: [[['sem'], ['some']], ['v', '.tabs'], ['v', '.tabs [data-v=resumo]']] },
      { n: '{}Quando aparece Sincronizado, está tudo salvo e o CRM já recebeu.', s: [['v', '#status']] }] },
    { t: 'A rota do dia', b: [
      { n: 'Ao abrir, o aplicativo já mostra a rota de hoje. {}Nesta linha ficam os dias da semana, e o número é a quantidade de clientes de cada dia.', s: [['js', "document.querySelector('.tabs').scrollLeft=0"], ['v', '#days']] },
      { n: '{}Aqui aparece a semana. Uma semana é da Zona Sul e a outra é da Zona Norte e Centro. Por isso, cada bairro é visitado de quinze em quinze dias.', s: [['v', '#rctl .box']] },
      { n: '{}Tocando em Ver os próximos dias de rota, {}você já sabe para onde vai em cada dia, com as paradas e os quilômetros.', s: [['t', '#rctl >> txt=Ver os próximos dias'], ['v', '.prxs']] },
      { n: '{}Este quadro resume o dia: quantas paradas, quantos quilômetros, o tempo estimado, a gasolina e quantas visitas você já fez.', s: [[['js', "document.querySelectorAll('#rctl details').forEach(d=>d.open=false)"], ['v', '#kpis'], ['foto', 'dia', ['#kpis']]]] },
      { n: '{}No mapa, a linha liga as paradas na ordem. {}Este botão abre a rota no Google Maps.', s: [['v', '#fig'], ['v', '#gm']] },
      { n: 'E aqui está {}a lista de clientes, na ordem certa. O aplicativo termina um bairro antes de passar para o outro. A parada com {}a bolinha dourada é a próxima.', s: [['v', '#stops .stop'], ['v', '#stops .stop .num']] },
      { n: 'Fique de olho nas etiquetas. {}Em aberto quer dizer que o cliente tem conta para pagar. {}Levar pedido do site quer dizer que ele comprou pela internet e você entrega.', s: [[['v', '#stops >> txt=em aberto']], ['v', '#stops >> txt=levar pedido']] }] },
    { t: 'Mudar a rota', b: [
      { n: 'A rota não é engessada. Se um cliente de outro bairro pedir mercadoria, {}toque em Incluir um cliente na rota de hoje.', s: [['t', '#incBox button']] },
      { n: '{}Digite o nome ou o bairro. {}Incluir e ir agora coloca ele como a próxima parada. {}Incluir no caminho encaixa ele onde fica mais perto.', s: [['e', '#icBusca', 'central'], ['v', '#icLista >> txt=Incluir e ir agora'], [['v', '#icLista >> txt=Incluir no caminho'], ['foto', 'incluir', ['#icBusca', '#icLista >> txt=Incluir e ir agora', '#icLista >> txt=Incluir no caminho']]]] },
      { n: '{}Para mudar a ordem, segure este botão de setas e arraste, ou só toque nele {}e escolha o lugar. {}A mudança vale só para hoje.', s: [[['fecha'], ['t', '#stops .grip']], ['v', '#ordOps'], [['foto', 'ordem', ['#ordOps']], ['fecha']]] },
      { n: 'Se quiser fazer outra região no dia, {}toque em Trocar região {}e escolha. A rota é refeita na hora.', s: [['t', '#rctl >> txt=Trocar região'], ['v', '#rctl .reg']] },
      { n: '{}Em Personalizar rota, você sobe, desce ou tira paradas. {}E se não for trabalhar, toque em Folga neste dia. O dia fica vermelho, sem clientes, e a meta passa para o próximo dia de trabalho. Para voltar atrás, é só tirar a folga.', s: [[['js', "[...document.querySelectorAll('#rctl button')].find(b=>b.innerText.startsWith('Trocar regi')).click()"], ['v', '#rctl >> txt=Personalizar rota']], [['v', '#rctl >> txt=Folga neste dia'], ['foto', 'mudar', ['#rctl >> txt=Trocar região', '#rctl >> txt=Personalizar rota', '#rctl >> txt=Folga neste dia']]]] }] },
    { t: 'Começar o dia', b: [
      { n: 'Antes de sair, {}abra o quadro Quilometragem do dia {}e anote o quilômetro do painel.', s: [['t', '#kmBox summary'], ['e', '#kmBox input', '85690']] },
      { n: 'Depois, {}toque em Iniciar rota de hoje. O GPS liga, conta os quilômetros e avisa quando você chegar perto de cada cliente.', s: [['t', '#bStart']] },
      { n: 'Em cada parada, {}o botão Waze abre o caminho até o cliente. {}Maps faz o mesmo pelo Google, {}e WhatsApp abre a conversa com ele.', s: [['v', '#stops .stop >> txt=Waze'], ['v', '#stops .stop >> txt=Maps'], [['v', '#stops .stop >> txt=WhatsApp'], ['foto', 'parada', ['#stops .stop .num', '#stops .stop >> txt=Cheguei', '#stops .stop >> txt=Waze', '#stops .stop >> txt=WhatsApp', '#stops .stop .grip']]]] }] },
    { t: 'Registrar uma venda', b: [
      { n: 'Agora a parte mais importante: a venda. {}Quando você chega, esta janela abre sozinha. Se não abrir, {}toque em Cheguei na parada do cliente.', s: [['gps', -10.9640, -37.0868], ['v', '#aNome']] },
      { n: 'Você tem quatro respostas: {}Houve venda, {}Sem venda, {}Fechado ou ausente {}e Pular hoje. Marque sempre uma delas, mesmo quando não vender.', s: [['v', '#dArr [data-r=venda]'], ['v', '#dArr [data-r=sem_venda]'], ['v', '#dArr [data-r=fechado]'], [['v', '#dArr [data-r=pulou]'], ['foto', 'cheguei', ['#dArr [data-r=venda]', '#dArr [data-r=sem_venda]', '#dArr [data-r=fechado]', '#dArr [data-r=pulou]']]]] },
      { n: 'Vendeu? {}Toque em Houve venda. {}Aparecem os produtos, e os que ele costuma levar vêm primeiro.', s: [['t', '#dArr [data-r=venda]'], ['v', '#aProds']] },
      { n: '{}Toque no mais para colocar a quantidade. {}Aqui foram dois fardos de bolachinha {}e um pote de paçoca. O valor é somado sozinho.', s: [['t', '#aProds [data-p=p1]'], ['t', '#aProds [data-p=p1]'], ['t', '#aProds [data-p=p4]']] },
      { n: 'Depois ele pergunta se houve desconto ou acréscimo. {}Se foi o preço da tabela, toque em Não. Se mudou, toque em Sim e digite o preço que você cobrou.', s: [['t', '#aAj [data-aj="0"]']] },
      { n: '{}Esse cliente emite nota fiscal? {}Toque em Sim ou Não. O aplicativo guarda a resposta para a próxima vez.', s: [['v', '#aNf'], ['t', '#aNf [data-nf="1"]']] },
      { n: '{}Agora, como ele pagou: Dinheiro, Cartão, Pix, Boleto ou A prazo. {}Aqui foi Pix.', s: [['v', '#aPag'], ['t', '#aPag [data-f=pix]']] },
      { n: 'Confira {}e toque em Confirmar venda. Pronto. O estoque baixa, o dinheiro entra no financeiro e a venda aparece no CRM, tudo sozinho.', s: [[['foto', 'venda', ['#aNf', '#aPag', '#aOk']], ['t', '#aOk', 900], ['some']]] },
      { n: 'Em seguida, aparece o pedido para imprimir. {}Com a impressora Bluetooth ligada, toque em Imprimir pedido. {}Ou mande para o cliente pelo WhatsApp. {}Se não precisar, toque em Agora não.', s: [['v', '#impBt'], ['v', '#impShare'], [['foto', 'imprimir', ['#impPre', '#impBt', '#impShare', '#impFech']], ['t', '#impFech']]] }] },
    { t: 'Venda a prazo e outros casos', b: [
      { n: 'E quando o cliente vai pagar depois? {}Registre a venda do mesmo jeito: toque em Houve venda, coloque os produtos {}e, em Como pagou, escolha A prazo.', s: [[['js', "document.querySelector('[data-arr=tr04]').click()"], ['t', '#dArr [data-r=venda]'], ['r', '#aProds'], ['t', '#aProds [data-p=p2]']], ['t', '#aPag [data-f=fiado]']] },
      { n: '{}Toque em sete, quatorze, vinte e um ou vinte e oito dias, {}ou escolha a data no calendário. A conta vai sozinha para as Cobranças do CRM.', s: [['t', '#aPrazo [data-p="14"]'], [['v', '#aVData'], ['foto', 'prazo', ['#aPag [data-f=fiado]', '#aPrazo', '#aVData']]]] },
      { n: 'Com o Boleto é igual. Só que, por enquanto, o boleto precisa ser emitido por você no aplicativo do Banco Inter.', s: [['x']] },
      { n: 'Se ele não comprou, {}toque em Sem venda, {}e pode escrever o motivo na observação. {}Errou? O botão Desfazer apaga a marcação e você faz de novo.', s: [[['fecha'], ['js', "document.querySelector('[data-arr=tr04]').click()"], ['v', '#dArr [data-r=sem_venda]']], ['e', '#aObs', 'Dono viajou, volta quinta'], [['t', '#dArr [data-r=sem_venda]', 900], ['some'], ['v', '#stops [data-undo=tr04]'], ['foto', 'desfazer', ['#stops [data-undo=tr04]']]]] }] },
    { t: 'Receber conta em aberto', b: [
      { n: 'Este cliente tem uma conta em aberto. {}Quando você toca em Cheguei, {}o aplicativo já mostra quanto ele deve e quando venceu.', s: [['t', '[data-arr=tr02]'], ['v', '#aDeve .deve']] },
      { n: 'Se ele pagou, {}marque a conta, {}escolha como ele pagou, {}e toque em Registrar pagamento. Marque só o que ele pagou de verdade.', s: [['t', '#aDeve [data-rs]'], ['t', '#rcPag [data-rf=pix]'], [['foto', 'receber', ['#aDeve [data-rs]', '#rcPag', '#rcOk', '#dArr [data-r=venda]']], ['v', '#rcOk']]] },
      { n: 'O aplicativo pede uma confirmação e a conta sai das cobranças. {}Se ele levar mercadoria nova, toque em Houve venda, normalmente.', s: [[['t', '#rcOk', 1200], ['some'], ['v', '#dArr [data-r=venda]']]] }] },
    { t: 'Entregas do site', b: [
      { n: 'Quando alguém compra pelo site, a entrega entra no seu dia. {}Aqui aparece o que você precisa colocar no carro antes de sair.', s: [['fecha'], ['v', '.carga']] },
      { n: '{}E aqui está o pedido, com o cliente, os produtos e se já foi pago.', s: [['v', '.sent']] },
      { n: 'Entregou, {}toque em Entregue. Se não deu, {}toque em Remarcar e escolha outro dia. O aplicativo prepara um aviso para o cliente no WhatsApp.', s: [['v', '[data-se-ok]'], [['v', '[data-se-rem]'], ['foto', 'site', ['.carga', '[data-se-ok]', '[data-se-rem]']]]] }] },
    { t: 'Estoque acabando', b: [
      { n: 'Quando um produto está no fim, {}este quadro vermelho aparece no alto da aba Rota.', s: [['v', '#estBox']] },
      { n: '{}Dá para chamar o fornecedor no WhatsApp. {}Depois de pedir, toque em Já pedi.', s: [['v', '#estBox >> txt=WhatsApp do fornecedor'], [['foto', 'estoque', ['#estBox >> txt=WhatsApp do fornecedor', '#estBox >> txt=Já pedi', '#estBox >> txt=Lembrar mais tarde']], ['t', '#estBox >> txt=Já pedi']]] },
      { n: '{}Anote a quantidade, a previsão de chegada {}e como vai pagar: no pedido, na entrega, a prazo ou parcelado. {}Salve, e o pedido vai para o CRM, com a conta a pagar.', s: [['v', '#pdQtd'], ['v', '#pdPg'], ['v', '#pdOk']] }] },
    { t: 'Clientes', b: [
      { n: '{}Na aba Clientes está a sua carteira completa. {}Procure pelo nome, pelo bairro ou pelo código.', s: [[['fecha'], ['t', '.tabs [data-v=clientes]']], ['e', '#busca', 'padaria']] },
      { n: '{}Os filtros mostram os ativos, os inativos e os que ainda estão sem o local exato no mapa. {}Incluir hoje coloca o cliente na rota de agora.', s: [['v', '#filtros'], [['v', '#lista >> txt=Incluir hoje'], ['foto', 'clientes', ['#bNovo', '#busca', '#filtros', '#lista >> txt=Incluir hoje', '#lista >> txt=Editar']]]] },
      { n: 'Cliente novo? {}Toque em Novo cliente. {}Preencha o nome, o endereço, {}o bairro, a cidade e o WhatsApp. O bairro é importante, porque é ele que coloca o cliente no dia certo da rota.', s: [['t', '#bNovo'], ['e', '#fNome', 'Mercadinho Exemplo'], [['e', '#fBairro', 'Luzia'], ['foto', 'novo', ['#fNome', '#fBairro', '#fTel']]]] },
      { n: 'Se você estiver na porta dele, {}toque em Estou no cliente, usar minha localização. {}No fim, toque em Salvar.', s: [['v', '#fAqui'], ['v', '#fCli >> txt=Salvar']] }] },
    { t: 'Novos negócios', b: [
      { n: '{}Novos negócios é a lista de comércios que ainda não compram da Aguiar.', s: [[['fecha'], ['t', '.tabs [data-v=negocios]']]] },
      { n: 'Viu um comércio novo na rua? {}Toque em Anotar oportunidade. {}Visitou algum da lista? Toque em Visitei e diga se virou cliente, se ficou interessado ou se não quis.', s: [['v', '#bNovaOpp'], [['v', '#negL >> txt=Visitei'], ['foto', 'negocios', ['#v-negocios [data-prosp-abrir]', '#bNovaOpp', '#negL >> txt=Visitei']]]] },
      { n: 'Para tirar um dia só para isso, {}toque em Dia de prospecção. {}Escolha o dia da visita, {}depois a região, {}e toque no botão do final. O aplicativo monta a rota.', s: [['t', '#v-negocios [data-prosp-abrir]'], ['v', '#psDias'], ['t', '#psRegs >> txt=Orlando Dantas'], ['v', '#psOk']] },
      { n: 'Existe também {}a Rota da noite, com bares e restaurantes da Orla. Ela fica separada, e a rota do dia não muda.', s: [[['fecha'], ['t', '.tabs [data-v=rota]'], ['v', '#prospBox']]] }] },
    { t: 'Notas fiscais', b: [
      { n: '{}Na aba Notas ficam as vendas que precisam de nota fiscal. {}São três etapas: Para emitir, Falta enviar e Enviadas.', s: [['t', '.tabs [data-v=notas]'], ['v', '#nfFil']] },
      { n: 'Primeiro, {}toque em Dados para a nota. {}Cada linha tem uma informação do cliente ou do produto. {}Tocou, copiou. Depois é só colar no site da Sefaz.', s: [['t', '#nfList >> txt=Dados para a nota'], ['v', '#nfCampos'], ['t', '#nfCampos .cp']] },
      { n: '{}O site da Sefaz abre por este botão. No celular, ele abre no Firefox, porque no Chrome o arquivo da nota não baixa.', s: [[['foto', 'copiar', ['#nfCampos .cp']], ['fecha'], ['some'], ['v', '#nfPortal'], ['foto', 'notas', ['#nfPortal', '#nfFil', '#nfList >> txt=Dados para a nota']]]] },
      { n: 'Com a nota emitida e baixada, volte aqui, abra a venda {}e toque em Escolher o PDF da nota. Ela fica guardada, e você pode enviar para o cliente.', s: [[['js', "[...document.querySelectorAll('#nfList button')].find(b=>b.innerText.startsWith('Dados para a nota')).click()"], ['v', '#nfEsc'], ['foto', 'pdf', ['#nfEsc', '#nfDisp']]]] }] },
    { t: 'Resumo e fechamento do dia', b: [
      { n: 'No fim do dia, {}abra o Resumo do dia. {}Aqui estão as visitas, as vendas e o total vendido.', s: [[['fecha'], ['t', '.tabs [data-v=resumo]']], ['v', '#rk']] },
      { n: '{}Logo abaixo, a meta de hoje, da semana e do mês, com quanto falta.', s: [[['v', '#metaRes'], ['foto', 'resumo', ['#rk', '#metaRes']]]] },
      { n: '{}Anote o quilômetro do painel na volta. {}Se abasteceu, digite o valor pago, os litros e registre.', s: [['e', '#kmFim', '85728'], [['v', '#gasBox'], ['foto', 'km', ['#kmIni', '#kmFim', '#gasBox input']]]] },
      { n: 'Neste quadro fica o dinheiro que está com você. {}Quando depositar na Caixa, digite o valor e toque em Depositei na Caixa. {}Quando passar da Caixa para o Banco Inter, registre aqui.', s: [['v', '#bDep'], [['v', '#bTrf'], ['foto', 'caixa', ['#ckp', '#bDep', '#bTrf']]]] },
      { n: 'Gastou alguma coisa? {}Vá em Lançar saída de dinheiro. {}Primeiro, diga se é da empresa ou uso pessoal. {}As barras mostram quanto ainda pode gastar no mês.', s: [['v', '#saiTit'], ['v', '#saiD'], [['v', '#limEmp'], ['foto', 'limites', ['#saiD', '#limEmp']]]] },
      { n: '{}Coloque o valor. {}Escreva o que foi, por exemplo, almoço na rota. {}Escolha o tipo, {}e diga se já pagou ou se ainda vai pagar. {}Depois, toque em Registrar saída.', s: [['e', '#saiVal', '25'], ['e', '#saiDesc', 'Almoço na rota'], ['t', '#saiCat >> txt=Almoço'], ['v', '#saiP'], [['foto', 'saida', ['#saiVal', '#saiDesc', '#saiCat', '#saiP']], ['v', '#bSai']]] },
      { n: '{}Aqui embaixo ficam as contas a pagar. Pagou, é só tocar em Paguei.', s: [['v', '#aPagar']] },
      { n: 'Para terminar, {}Copiar resumo ou Enviar no WhatsApp manda o relatório do dia pronto.', s: [['v', '#bWpp']] },
      { n: 'E se esqueceu de marcar um dia? {}Escolha a data lá em cima, preencha, e depois volte para hoje.', s: [['v', '#rdata']] },
      { n: 'Importante: às seis da tarde, quem ficou sem marcação vira Não visitado, sozinho. Dá para corrigir com o Desfazer.', s: [['x']] }] },
    { t: 'Ajustes e falta de sinal', b: [
      { n: '{}Em Ajustes ficam o ponto de partida, {}o consumo do carro, o preço da gasolina, {}o aviso de estoque {}e o teste da impressora. Mudou, toque em Salvar ajustes.', s: [['t', '.tabs [data-v=ajustes]'], ['v', '#cCons'], ['v', '#cEstAv'], [['v', '#tImpBle'], ['foto', 'ajustes', ['#tImpBle', '#tImpRaw', '#fCfg >> txt=Salvar ajustes']]]] },
      { cartao: { tipo: 'lista', t: 'Ficou sem internet?', i: ['Continue marcando as visitas e as vendas', 'Fica tudo guardado no celular', 'Aparece o aviso “Falta enviar”', 'Quando o sinal volta, vai sozinho'], d: 'Receber conta, lançar gasto e depósito precisam de internet.' }, n: 'E se ficar sem internet? {}Continue marcando as visitas e as vendas. {}Fica tudo guardado no celular, {}com o aviso Falta enviar. {}Quando o sinal volta, ele envia sozinho. Já receber conta, lançar gasto e registrar depósito precisam de internet.' }] },
    { t: 'A rotina em um minuto', b: [
      { cartao: { tipo: 'lista', t: 'Antes de sair', i: ['Abra a aba Rota e confira o dia', 'Veja o que carregar para o site', 'Anote o km do painel', 'Toque em Iniciar rota'] }, n: 'Vamos resumir. Antes de sair: {}confira a rota, {}veja o que precisa carregar, {}anote o quilômetro {}e inicie a rota.' },
      { cartao: { tipo: 'lista', t: 'Em cada cliente', i: ['Receba a conta em aberto, se tiver', 'Marque a visita, com venda ou sem', 'Confira produtos e pagamento', 'Siga para a próxima parada'] }, n: 'Em cada cliente: {}receba a conta em aberto, se tiver, {}marque a visita, com venda ou sem venda, {}confira os produtos e o pagamento, {}e siga para a próxima.' },
      { cartao: { tipo: 'lista', t: 'No fim do dia', i: ['Anote o km da volta', 'Lance abastecimento, almoço e gastos', 'Registre o depósito', 'Confira o resumo e envie'] }, n: 'No fim do dia: {}anote o quilômetro da volta, {}lance os gastos, {}registre o depósito {}e confira o resumo.' },
      { cartao: { tipo: 'fim', d: 'Próximo vídeo: o CRM' }, n: 'É isso! Use um dia de cada vez, e logo fica automático. No próximo vídeo, eu mostro o CRM. Aguiar Representações: representação que voa alto.' }] }]
};
