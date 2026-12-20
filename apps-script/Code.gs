/**
 * Painel Lolita Store · motor no Google
 *
 * Fica dentro de uma Planilha Google da loja (Extensões > Apps Script).
 * - Guarda avaliações, perguntas e vídeos na planilha (é o "banco de dados").
 * - Recebe o que as clientes mandam pelo site (fica "pendente" até a loja aprovar).
 * - Atende o painel (painel.storelolita.com.br). Para entrar, a dona digita o e-mail dela e recebe um código de 6 números.
 * - Publica só o que foi aprovado no arquivo dados.json do GitHub, que o site lê.
 *
 * Nada aqui precisa ser editado: a configuração é feita pelo menu "painel lolita" da planilha.
 */

var ABAS = {
  avaliacoes: ['id', 'status', 'data', 'nome', 'email', 'nota', 'texto', 'produto_nome', 'produto_link', 'tamanho', 'foto', 'home', 'foto_pendente', 'caimento', 'verificada', 'pedido'],
  perguntas: ['id', 'status', 'data', 'nome', 'email', 'produto_nome', 'produto_link', 'pergunta', 'resposta', 'todas'],
  videos: ['id', 'ativo', 'ordem', 'titulo', 'link', 'cta', 'video', 'capa'],
  site: ['chave', 'valor'],
  pedidos: ['token', 'pedido', 'numero', 'email', 'nome', 'produto_id', 'produto_nome', 'produto_link', 'foto', 'visto_em', 'enviado_em', 'avaliou'],
  campanhas: ['id', 'data', 'assunto', 'dados', 'total', 'enviados'],
  descadastros: ['email', 'data'],
  carrinhos: ['id', 'email', 'nome', 'link', 'produtos', 'total', 'criado', 'envio1', 'envio2', 'status', 'envio3'],
  clientes: ['email', 'nome', 'ultima_compra', 'marketing', 'criado', 'boasvindas_em', 'volta_em', 'obrigada_em', 'recompra_em'],
  envios: ['id', 'data', 'email', 'tipo', 'assunto', 'aberto_em', 'aberturas', 'clicou_em', 'cliques', 'link', 'comprou_em', 'valor', 'pedido', 'por']
};
var LOJA = 'https://storelolita.com.br';
var MAX_PENDENTES_HORA = 40;

/* ---------------------------------------------------------------- menu */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('painel lolita')
    .addItem('1. configurar', 'configurar')
    .addItem('quem pode entrar no painel', 'trocarDonos')
    .addItem('sair do painel em todos os aparelhos', 'sairTodos')
    .addItem('ligar com a nuvemshop', 'ligarNuvemshop')
    .addItem('publicar no site agora', 'publicarManual')
    .addItem('ver o link deste motor', 'mostrarLink')
    .addToUi();
}

function configurar() {
  var ui = SpreadsheetApp.getUi();
  var p = PropertiesService.getScriptProperties();
  criarAbas_();
  var dono = Session.getEffectiveUser().getEmail();
  if (!p.getProperty('EMAILS')) p.setProperty('EMAILS', dono);
  var perguntas = [
    ['API', 'cole o link do app da web (o que termina em /exec)', /^https:\/\/script\.google\.com\/.+\/exec$/],
    ['DONOS', 'e-mail de quem pode entrar no painel (pode ser hotmail, gmail…; para mais de um, separe por vírgula)', /@/],
    ['GITHUB_REPO', 'repositório do GitHub (ex.: storelolita/painel)', /^[\w.-]+\/[\w.-]+$/],
    ['GITHUB_TOKEN', 'chave do GitHub (o código que começa com github_pat_)', /^(github_pat_|ghp_)/]
  ];
  for (var i = 0; i < perguntas.length; i++) {
    var k = perguntas[i][0], atual = p.getProperty(k);
    var r = ui.prompt('configurar painel (' + (i + 1) + ' de ' + perguntas.length + ')', perguntas[i][1] + (atual ? (k === 'GITHUB_TOKEN' ? '\n\n(já configurado; deixe vazio para manter)' : '\n\natual: ' + atual + '\n(deixe vazio para manter)') : ''), ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) return;
    var v = r.getResponseText().trim();
    if (!v && atual) continue;
    if (!perguntas[i][2].test(v)) { ui.alert('isso não parece certo. confira e rode "configurar" de novo.'); return; }
    p.setProperty(k, k === 'DONOS' ? v.toLowerCase() : v);
  }
  try {
    ligarRotina_();
    importarIniciais_();
    publicar_();
    ui.alert('pronto! o painel está ligado.\n\nentre em https://' + dominio_() + ' usando o e-mail: ' + p.getProperty('DONOS'));
  } catch (e) {
    ui.alert('quase lá: ' + e.message);
  }
}

function trocarDonos() {
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties();
  var r = ui.prompt('quem pode entrar no painel', 'e-mails que podem entrar (separe por vírgula)\n\natual: ' + (p.getProperty('DONOS') || Session.getEffectiveUser().getEmail()), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var v = r.getResponseText().trim().toLowerCase();
  if (!/@/.test(v)) { ui.alert('escreva pelo menos um e-mail.'); return; }
  p.setProperty('DONOS', v);
  p.deleteProperty('SESSOES');
  ui.alert('salvo. quem estava no painel vai precisar entrar de novo.');
}

function sairTodos() {
  PropertiesService.getScriptProperties().deleteProperty('SESSOES');
  SpreadsheetApp.getUi().alert('pronto: o painel saiu de todos os aparelhos.');
}

function publicarManual() {
  publicar_();
  SpreadsheetApp.getUi().alert('publicado! em 1 ou 2 minutos aparece no site.');
}

function mostrarLink() {
  SpreadsheetApp.getUi().alert(ScriptApp.getService().getUrl() || 'ainda não implantado (Implantar > Nova implantação).');
}

/* ---------------------------------------------------------------- web */

function doGet(e) {
  e = e || { parameter: {} };
  if (e.parameter.code) return nsRetorno_(e);
  if (e.parameter.sair) return sairDaLista_(e);
  if (e.parameter.aprovar) return paginaAprovar_(e.parameter.aprovar, e.parameter.s);
  if (e.parameter.ab) { marcarEnvio_(e.parameter.ab, 'abriu'); return ContentService.createTextOutput(''); }
  return json_({ ok: true, painel: 'lolita' });
}

function doPost(e) {
  var body = {};
  try { body = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ ok: false, erro: 'pedido inválido' }); }
  try {
    var acao = body.acao;
    if (acao === 'enviarAvaliacao') return json_(enviarAvaliacao_(body));
    if (acao === 'clique') { if (body.s === assinatura_(String(body.e) + '|' + String(body.u))) marcarEnvio_(body.e, 'clicou', body.u); return json_({ ok: true }); }
    if (acao === 'enviarPergunta') return json_(enviarPergunta_(body));
    if (acao === 'pedirCodigo') return json_(pedirCodigo_(body));
    if (acao === 'entrar') return json_(entrar_(body));
    var sessao = checarSessao_(body.sessao);
    if (!sessao) return json_({ ok: false, erro: 'sessao', msg: 'entre de novo no painel.' });
    if (acao === 'listar') return json_(listar_());
    if (acao === 'salvar') return json_(salvar_(body.tipo, body.item));
    if (acao === 'excluir') return json_(excluir_(body.tipo, body.id));
    if (acao === 'ordenar') return json_(ordenar_(body.ids));
    if (acao === 'salvarLook') return json_(salvarLook_(body.look));
    if (acao === 'salvarSecoes') return json_(salvarSecoes_(body.ocultar));
    if (acao === 'emailsInfo') return json_(emailsInfo_());
    if (acao === 'salvarEmails') return json_(salvarEmails_(body.config || {}));
    if (acao === 'testeAvaliacao') return json_(testeAvaliacao_());
    if (acao === 'salvarAuto') return json_(salvarAuto_(body.chave, body.config || {}));
    if (acao === 'testeAuto') return json_(testeAuto_(body.chave));
    if (acao === 'campanha') return json_(campanha_(body));
    if (acao === 'contarClientes') return json_(contarClientes_());
    if (acao === 'arquivo') return json_(arquivo_(body));
    if (acao === 'verFoto') return json_(verFoto_(body.id));
    if (acao === 'produtos') return json_(produtos_(body.q));
    if (acao === 'produtosEmail') return json_(produtosBusca_(body.q));
    if (acao === 'peca') return json_(pecaPorLink_(body.link));
    if (acao === 'marca') return json_({ ok: true, marca: marca_() });
    if (acao === 'relatorio') return json_(relatorio_());
    if (acao === 'relatorioLista') return json_(relatorioLista_(body.tipo));
    if (acao === 'salvarMarca') return json_(salvarMarca_(body.marca || body.config || {}));
    if (acao === 'responderEmail') return json_(responderEmail_(body.id));
    if (acao === 'sair') { encerrarSessao_(body.sessao); return json_({ ok: true }); }
    return json_({ ok: false, erro: 'ação desconhecida' });
  } catch (err) {
    return json_({ ok: false, erro: String(err && err.message || err) });
  }
}

/* ---------------------------------------------------------------- clientes (site) */

function limite_() {
  var c = CacheService.getScriptCache();
  var n = parseInt(c.get('envios') || '0', 10);
  if (n >= MAX_PENDENTES_HORA) throw new Error('muitos envios agora, tente mais tarde.');
  c.put('envios', String(n + 1), 3600);
}

function limpa_(s, max) { return String(s || '').replace(/[<>]/g, '').trim().slice(0, max || 500); }
function linkLoja_(s) { s = String(s || '').trim(); return s.indexOf(LOJA + '/') === 0 ? s.split('?')[0] : ''; }

function enviarAvaliacao_(b) {
  if (b.robo) return { ok: true };
  var texto = limpa_(b.texto, 1200), nome = limpa_(b.nome, 60), email = limpa_(b.email, 120);
  if (!texto || !nome) return { ok: false, erro: 'preencha nome e avaliação.' };
  if (!b.av && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, erro: 'preencha seu e-mail.' };
  limite_();
  var id = novoId_('a');
  var fotos = (b.fotos || (b.foto ? [b.foto] : [])).slice(0, 5).filter(function (f) { return /^data:image\/(jpeg|png|webp);base64,/.test(f) && f.length < 3000000; });
  var fotoPend = fotos.map(function (f, k) { return salvarNoDrive_(id + '-' + k, f); }).join(',');
  var ped = null;
  if (b.av) {
    var pl = ler_('pedidos');
    ped = pl.filter(function (o) { return o.token === String(b.av); })[0] || null;
    if (ped) aba_('pedidos').getRange(ped._linha, ABAS.pedidos.indexOf('avaliou') + 1).setValue(new Date());
  }
  if (ped && !email) email = ped.email;
  var nota = Math.max(1, Math.min(5, parseInt(b.nota, 10) || 5));
  adicionar_('avaliacoes', { id: id, status: 'pendente', data: new Date(), nome: nome, email: email, nota: nota, texto: texto,
    produto_nome: limpa_(b.produto_nome, 160), produto_link: linkLoja_(b.produto_link), tamanho: limpa_(b.tamanho, 20), foto: '', home: 'sim', foto_pendente: fotoPend,
    caimento: ['pequeno', 'perfeito', 'grande'].indexOf(b.caimento) > -1 ? b.caimento : '', verificada: ped ? 'sim' : 'não', pedido: ped ? ped.numero : '' });
  avisarAvaliacao_({ id: id, nome: nome, nota: nota, texto: texto, peca: b.produto_nome, link: linkLoja_(b.produto_link), fotos: fotos.length, pedido: ped ? ped.numero : '', tamanho: limpa_(b.tamanho, 20) });
  if (false) avisar_('avaliação nova pra aprovar', nome + ' deu nota ' + nota + ' para ' + (b.produto_nome || 'uma peça') + ':\n\n"' + texto + '"' + (fotoPend ? '\n\n(veio com ' + fotos.length + (fotos.length > 1 ? ' fotos)' : ' foto)') : '') + (ped ? '\n\ncompra verificada: pedido #' + ped.numero : ''));
  return { ok: true };
}

function enviarPergunta_(b) {
  if (b.robo) return { ok: true };
  var pergunta = limpa_(b.pergunta, 800), nome = limpa_(b.nome, 60), email = limpa_(b.email, 120);
  if (!pergunta || !nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, erro: 'preencha nome, e-mail e pergunta.' };
  limite_();
  adicionar_('perguntas', { id: novoId_('p'), status: 'pendente', data: new Date(), nome: nome, email: email,
    produto_nome: limpa_(b.produto_nome, 160), produto_link: linkLoja_(b.produto_link), pergunta: pergunta, resposta: '', todas: 'não' });
  avisar_('pergunta nova no site', nome + ' perguntou sobre ' + (b.produto_nome || 'uma peça') + ':\n\n"' + pergunta + '"');
  return { ok: true };
}

function avisar_(assunto, texto) {
  var emails = PropertiesService.getScriptProperties().getProperty('EMAILS');
  if (!emails) return;
  assunto = String(assunto || ''); assunto = assunto.charAt(0).toUpperCase() + assunto.slice(1);
  try { MailApp.sendEmail(emails, 'Lolita · ' + assunto, texto + '\n\nResponda pelo painel: https://' + (dominio_() || 'painel') + '\n'); } catch (e) {}
}

function dominio_() {
  var repo = PropertiesService.getScriptProperties().getProperty('GITHUB_REPO') || '';
  var cname = PropertiesService.getScriptProperties().getProperty('DOMINIO');
  return cname || 'painel.storelolita.com.br';
}

/* ---------------------------------------------------------------- login */

function hash_(s) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}

function donos_() {
  var v = PropertiesService.getScriptProperties().getProperty('DONOS') || Session.getEffectiveUser().getEmail() || '';
  return v.toLowerCase().split(/[,;\s]+/).filter(Boolean);
}

/* login por código: a dona digita o e-mail, recebe 6 números e entra. sem senha pra lembrar. */
function pedirCodigo_(b) {
  var email = String(b.email || '').trim().toLowerCase();
  var c = CacheService.getScriptCache();
  var n = parseInt(c.get('pedidos') || '0', 10);
  if (n >= 20) return { ok: false, erro: 'muitos pedidos agora. espere alguns minutos.' };
  c.put('pedidos', String(n + 1), 900);
  /* resposta é sempre a mesma, para ninguém descobrir quais e-mails têm acesso */
  if (donos_().indexOf(email) < 0) { Utilities.sleep(600); return { ok: true }; }
  var codigo = String(100000 + Math.floor(Math.random() * 900000));
  c.put('codigo_' + hash_(email), JSON.stringify({ h: hash_(codigo), t: 0 }), 600);
  MailApp.sendEmail({
    to: email,
    subject: 'Seu código do Painel Lolita: ' + codigo,
    body: 'Seu código para entrar no painel da loja é:\n\n' + codigo + '\n\nEle vale por 10 minutos. Se não foi você que pediu, é só ignorar este e-mail.\n\nLolita Store',
    name: 'Painel Lolita'
  });
  return { ok: true };
}

function entrar_(b) {
  var email = String(b.email || '').trim().toLowerCase();
  var codigo = String(b.codigo || '').replace(/\D/g, '');
  var c = CacheService.getScriptCache();
  var chave = 'codigo_' + hash_(email);
  var salvo = JSON.parse(c.get(chave) || 'null');
  if (!salvo) return { ok: false, erro: 'código vencido. peça um novo.' };
  if (salvo.h !== hash_(codigo)) {
    salvo.t++;
    if (salvo.t >= 5) { c.remove(chave); return { ok: false, erro: 'código errado muitas vezes. peça um novo.' }; }
    c.put(chave, JSON.stringify(salvo), 600);
    Utilities.sleep(500);
    return { ok: false, erro: 'código errado. confira no e-mail.' };
  }
  c.remove(chave);
  if (donos_().indexOf(email) < 0) return { ok: false, erro: 'esse e-mail não tem acesso.' };
  var p = PropertiesService.getScriptProperties();
  var token = Utilities.getUuid() + Utilities.getUuid();
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sessoes = JSON.parse(p.getProperty('SESSOES') || '{}');
    var agora = Date.now();
    Object.keys(sessoes).forEach(function (k) { if (sessoes[k] < agora) delete sessoes[k]; });
    sessoes[hash_(token)] = agora + 60 * 24 * 3600 * 1000;
    p.setProperty('SESSOES', JSON.stringify(sessoes));
  } finally { lock.releaseLock(); }
  return { ok: true, sessao: token };
}

function checarSessao_(token) {
  if (!token) return false;
  var sessoes = JSON.parse(PropertiesService.getScriptProperties().getProperty('SESSOES') || '{}');
  var exp = sessoes[hash_(String(token))];
  return exp && exp > Date.now();
}

function encerrarSessao_(token) {
  var p = PropertiesService.getScriptProperties();
  var sessoes = JSON.parse(p.getProperty('SESSOES') || '{}');
  delete sessoes[hash_(String(token || ''))];
  p.setProperty('SESSOES', JSON.stringify(sessoes));
}

/* ---------------------------------------------------------------- planilha */

function criarAbas_() {
  var fila = SpreadsheetApp.getActive().getSheetByName('fila') || SpreadsheetApp.getActive().insertSheet('fila');
  if (fila.getRange(1, 1).getValue() === '') fila.getRange(1, 1, 1, 3).setValues([['campanha', 'email', 'nome']]).setFontWeight('bold');
  var ss = SpreadsheetApp.getActive();
  Object.keys(ABAS).forEach(function (nome) {
    var sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
    var cab = ABAS[nome];
    var atual = sh.getRange(1, 1, 1, cab.length).getValues()[0];
    if (atual.join('') === '') {
      sh.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
}

function aba_(nome) {
  var sh = SpreadsheetApp.getActive().getSheetByName(nome);
  /* aba antiga com menos colunas: cria as colunas que faltam no fim e escreve o cabeçalho completo */
  if (sh && ABAS[nome] && sh.getLastColumn() < ABAS[nome].length) {
    if (sh.getMaxColumns() < ABAS[nome].length) sh.insertColumnsAfter(sh.getMaxColumns(), ABAS[nome].length - sh.getMaxColumns());
    sh.getRange(1, 1, 1, ABAS[nome].length).setValues([ABAS[nome]]).setFontWeight('bold');
  }
  if (!sh) { criarAbas_(); sh = SpreadsheetApp.getActive().getSheetByName(nome); }
  return sh;
}

function ler_(nome) {
  var sh = aba_(nome), cab = ABAS[nome];
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cab.length).getValues().map(function (l, i) {
    var o = { _linha: i + 2 };
    cab.forEach(function (c, k) { o[c] = l[k] instanceof Date ? l[k].toISOString() : l[k]; });
    return o;
  }).filter(function (o) { var v = o[cab[0]]; return v !== '' && v !== null && v !== undefined; });
}

function adicionar_(nome, obj) {
  var cab = ABAS[nome];
  aba_(nome).appendRow(cab.map(function (c) { return obj[c] === undefined ? '' : obj[c]; }));
}

function novoId_(pre) { return pre + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

function listar_() {
  return { ok: true, avaliacoes: ler_('avaliacoes').map(semEmailPrivado_), perguntas: ler_('perguntas'), videos: ler_('videos'), look: lerSite_('look'), ocultar: lerSite_('ocultar') || [], site: dominio_(), loja: nsLigada_(), emailsAuto: configEmails_().auto };
}
function semEmailPrivado_(o) { delete o._linha; return o; }

function salvar_(tipo, item) {
  if (!ABAS[tipo] || !item) throw new Error('dados inválidos');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var cab = ABAS[tipo];
    var lista = ler_(tipo);
    var atual = item.id ? lista.filter(function (o) { return o.id === item.id; })[0] : null;
    var novo = atual || { id: novoId_(tipo.charAt(0)), data: new Date() };
    cab.forEach(function (c) { if (c !== 'id' && c !== 'data' && item[c] !== undefined) novo[c] = item[c]; });
    if (tipo === 'avaliacoes') {
      novo.nota = Math.max(1, Math.min(5, parseInt(novo.nota, 10) || 5));
      if (novo.status === 'aprovada' && novo.foto_pendente) {
        var urls = String(novo.foto || '').split(/\s+/).filter(Boolean);
        String(novo.foto_pendente).split(',').filter(Boolean).forEach(function (fid, k) { urls.push(enviarGitHubDoDrive_(fid, 'fotos/' + novo.id + '-' + k + '.jpg')); });
        novo.foto = urls.slice(0, 5).join(' ');
        novo.foto_pendente = '';
      }
    }
    if (tipo === 'perguntas' && novo.resposta && novo.status === 'pendente') novo.status = 'respondida';
    if (tipo === 'videos' && !novo.ordem) novo.ordem = lista.length + 1;
    var linha = cab.map(function (c) { return novo[c] === undefined ? '' : novo[c]; });
    if (atual) aba_(tipo).getRange(atual._linha, 1, 1, cab.length).setValues([linha]);
    else aba_(tipo).appendRow(linha);
    publicar_();
    delete novo._linha;
    return { ok: true, item: novo };
  } finally { lock.releaseLock(); }
}

function excluir_(tipo, id) {
  if (!ABAS[tipo]) throw new Error('tipo inválido');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var o = ler_(tipo).filter(function (x) { return x.id === id; })[0];
    if (o) aba_(tipo).deleteRow(o._linha);
    publicar_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function ordenar_(ids) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = aba_('videos'), col = ABAS.videos.indexOf('ordem') + 1;
    ler_('videos').forEach(function (v) {
      var k = ids.indexOf(v.id);
      if (k > -1) sh.getRange(v._linha, col).setValue(k + 1);
    });
    publicar_();
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ---------------------------------------------------------------- banner "gire o look" */

function lerSite_(chave) {
  var l = ler_('site').filter(function (o) { return o.chave === chave; })[0];
  try { return l && l.valor ? JSON.parse(l.valor) : null; } catch (e) { return null; }
}

function gravarSite_(chave, valor) {
  var l = ler_('site').filter(function (o) { return o.chave === chave; })[0];
  var txt = JSON.stringify(valor);
  if (l) aba_('site').getRange(l._linha, 2).setValue(txt); else adicionar_('site', { chave: chave, valor: txt });
}

function urlOk_(u) { u = String(u || ''); return /^https:\/\//.test(u) || /^[\w\/.-]+$/.test(u) ? u : ''; }

function salvarLook_(look) {
  if (!look) throw new Error('dados inválidos');
  var v = {
    ativo: look.ativo !== false,
    kicker: limpa_(look.kicker, 40), titulo: limpa_(look.titulo, 80), botao: limpa_(look.botao, 30),
    link: urlOk_(look.link), velocidade: Math.max(300, Math.min(4000, parseInt(look.velocidade, 10) || 1000)),
    celulas: (look.celulas || []).slice(0, 3).map(function (c) { return { fotos: (c && c.fotos || []).map(urlOk_).filter(Boolean).slice(0, 12) }; })
  };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { gravarSite_('look', v); publicar_(); } finally { lock.releaseLock(); }
  return { ok: true, look: v };
}

function salvarSecoes_(ocultar) {
  var v = (ocultar || []).map(function (s) { return String(s).replace(/[^\w-]/g, '').slice(0, 60); }).filter(Boolean).slice(0, 40);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { gravarSite_('ocultar', v); publicar_(); } finally { lock.releaseLock(); }
  return { ok: true, ocultar: v };
}

/* ---------------------------------------------------------------- arquivos */

function salvarNoDrive_(id, dataUrl) {
  var p = PropertiesService.getScriptProperties();
  var pastaId = p.getProperty('PASTA');
  var pasta;
  try { pasta = pastaId ? DriveApp.getFolderById(pastaId) : null; } catch (e) { pasta = null; }
  if (!pasta) { pasta = DriveApp.createFolder('painel lolita · fotos pendentes'); p.setProperty('PASTA', pasta.getId()); }
  var m = dataUrl.match(/^data:(image\/[a-z]+);base64,(.*)$/);
  var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], id + '.jpg');
  return pasta.createFile(blob).getId();
}

function verFoto_(id) {
  var o = ler_('avaliacoes').filter(function (x) { return x.id === id; })[0];
  if (!o || !o.foto_pendente) return { ok: false };
  var fotos = String(o.foto_pendente).split(',').filter(Boolean).map(function (fid) {
    var b = DriveApp.getFileById(fid).getBlob();
    return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
  });
  return { ok: true, foto: fotos[0], fotos: fotos };
}

function enviarGitHubDoDrive_(fileId, caminho) {
  var f = DriveApp.getFileById(fileId);
  var url = gitPut_(caminho, Utilities.base64Encode(f.getBlob().getBytes()), 'foto de avaliação aprovada');
  try { f.setTrashed(true); } catch (e) {}
  return url;
}

function arquivo_(b) {
  var nome = String(b.nome || 'arquivo').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '');
  var m = String(b.dados || '').match(/^data:([a-z]+\/[a-z0-9.+-]+);base64,(.*)$/);
  if (!m) throw new Error('arquivo inválido');
  var tipo = m[1];
  var pasta = tipo.indexOf('video/') === 0 ? 'videos' : 'fotos';
  if (pasta === 'fotos' && tipo.indexOf('image/') !== 0) throw new Error('envie uma foto ou um vídeo.');
  if (m[2].length > 68 * 1024 * 1024) throw new Error('arquivo grande demais mesmo depois de reduzido.');
  var caminho = pasta + '/' + Date.now().toString(36) + '-' + nome;
  return { ok: true, url: gitPut_(caminho, m[2], 'arquivo enviado pelo painel') };
}

/* ---------------------------------------------------------------- GitHub */

function gh_(metodo, caminho, corpo) {
  var p = PropertiesService.getScriptProperties();
  var repo = p.getProperty('GITHUB_REPO'), token = p.getProperty('GITHUB_TOKEN');
  if (!repo || !token) throw new Error('falta configurar o GitHub (planilha > painel lolita > configurar).');
  var op = { method: metodo, muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } };
  if (corpo) op.payload = JSON.stringify(corpo);
  var r = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/contents/' + caminho, op);
  return { code: r.getResponseCode(), body: r.getContentText() ? JSON.parse(r.getContentText()) : {} };
}

function gitPut_(caminho, base64, msg) {
  var atual = gh_('get', caminho);
  var corpo = { message: msg, content: base64 };
  if (atual.code === 200 && atual.body.sha) corpo.sha = atual.body.sha;
  var r = gh_('put', caminho, corpo);
  if (r.code !== 200 && r.code !== 201) throw new Error('GitHub recusou (' + r.code + '): ' + (r.body.message || ''));
  return 'https://' + dominio_() + '/' + caminho;
}

/* ---------------------------------------------------------------- publicar (dados.json) */

function slug_(link) {
  return String(link || '').split('?')[0].replace(/\/+$/, '').split('/').pop();
}

function publicar_() {
  var av = ler_('avaliacoes').filter(function (o) { return o.status === 'aprovada'; }).map(function (o) {
    return { id: o.id, nome: o.nome, nota: Number(o.nota) || 5, texto: o.texto, produto: o.produto_link, peca: slug_(o.produto_link), tamanho: o.tamanho, foto: String(o.foto || '').split(/\s+/)[0], fotos: String(o.foto || '').split(/\s+/).filter(Boolean), caimento: o.caimento || '', verificada: o.verificada !== 'não', home: o.home !== 'não', data: o.data };
  });
  var pg = ler_('perguntas').filter(function (o) { return (o.status === 'respondida' || o.status === 'aprovada') && o.resposta; }).map(function (o) {
    return { id: o.id, pergunta: o.pergunta, resposta: o.resposta, produto: o.produto_link, peca: o.todas === 'sim' ? '*' : slug_(o.produto_link) };
  });
  var vd = ler_('videos').filter(function (o) { return o.ativo !== 'não' && (o.video || o.capa); })
    .sort(function (a, b) { return (Number(a.ordem) || 99) - (Number(b.ordem) || 99); })
    .map(function (o) { return { id: o.id, titulo: o.titulo, link: o.link, cta: o.cta || 'ver a peça', video: o.video, capa: o.capa }; });
  var props = PropertiesService.getScriptProperties();
  var look = lerSite_('look');
  var dados = { atualizado: new Date().toISOString(), repo: props.getProperty('GITHUB_REPO') || '', api: props.getProperty('API') || ScriptApp.getService().getUrl(), avaliacoes: av, perguntas: pg, videos: vd, look: look || null, ocultar: lerSite_('ocultar') || [] };
  gitPut_('dados.json', Utilities.base64Encode(JSON.stringify(dados, null, 1), Utilities.Charset.UTF_8), 'painel: atualiza o site');
}

/* traz as avaliações que já estavam no site (dados.json inicial do GitHub) para a planilha, uma vez só */
function importarIniciais_() {
  if (ler_('avaliacoes').length || ler_('perguntas').length) return;
  var r = gh_('get', 'dados.json');
  if (r.code !== 200 || !r.body.content) return;
  var d = JSON.parse(Utilities.newBlob(Utilities.base64Decode(r.body.content.replace(/\n/g, ''))).getDataAsString('UTF-8'));
  (d.avaliacoes || []).forEach(function (o) {
    adicionar_('avaliacoes', { id: o.id || novoId_('a'), status: 'aprovada', data: o.data || new Date(), nome: o.nome, email: '', nota: o.nota, texto: o.texto,
      produto_nome: '', produto_link: o.produto || '', tamanho: o.tamanho || '', foto: o.foto || '', home: o.home === false ? 'não' : 'sim', foto_pendente: '' });
  });
  (d.perguntas || []).forEach(function (o) {
    adicionar_('perguntas', { id: o.id || novoId_('p'), status: 'respondida', data: new Date(), nome: '', email: '', produto_nome: '', produto_link: o.produto || '', pergunta: o.pergunta, resposta: o.resposta, todas: o.peca === '*' ? 'sim' : 'não' });
  });
  if (d.look && !lerSite_('look')) gravarSite_('look', d.look);
  if (d.ocultar && !lerSite_('ocultar')) gravarSite_('ocultar', d.ocultar);
  (d.videos || []).forEach(function (o, i) {
    adicionar_('videos', { id: o.id || novoId_('v'), ativo: 'sim', ordem: i + 1, titulo: o.titulo, link: o.link, cta: o.cta, video: o.video, capa: o.capa });
  });
}

/* ---------------------------------------------------------------- ajudas do painel */

function produtos_(q) {
  q = String(q || '').trim();
  if (q.length < 2) return { ok: true, lista: [] };
  if (nsLigada_()) {
    try {
      var ps = ns_('products?q=' + encodeURIComponent(q) + '&per_page=12&published=true&fields=id,name,handle,images,variants');
      var l = (ps || []).map(function (p) { var o = produtoNs_(p); return { id: o.id, link: o.link, nome: o.nome.toLowerCase(), foto: o.foto, preco: o.preco, precoTexto: o.preco ? moeda_(o.preco) : '' }; }).filter(function (p) { return p.link; });
      if (l.length) return { ok: true, lista: l };
    } catch (e) {}
  }
  var html = UrlFetchApp.fetch(LOJA + '/search/?q=' + encodeURIComponent(q), { muteHttpExceptions: true }).getContentText();
  var lista = [], vistos = {};
  var re = /href="(https:\/\/storelolita\.com\.br\/produtos\/[^"?]+)[^"]*"[^>]*title="([^"]+)"/g, m;
  while ((m = re.exec(html)) && lista.length < 12) {
    if (vistos[m[1]]) continue;
    vistos[m[1]] = 1;
    lista.push({ link: m[1], nome: m[2].toLowerCase() });
  }
  return { ok: true, lista: lista };
}

function responderEmail_(id) {
  var o = ler_('perguntas').filter(function (x) { return x.id === id; })[0];
  if (!o || !o.email || !o.resposta) return { ok: false, erro: 'pergunta sem e-mail ou sem resposta.' };
  enviar_({
    to: o.email,
    subject: '💬 Lolita Store · Sua pergunta foi respondida',
    body: 'Oi, ' + nomeBonito_(o.nome) + '!\n\nVocê perguntou sobre ' + (o.produto_nome || 'uma peça') + ':\n"' + o.pergunta + '"\n\nNossa resposta:\n' + o.resposta + '\n\n' + (o.produto_link || LOJA) + '\n\nBeijos,\nLolita Store',
    htmlBody: emailResposta_(o),
    name: 'Lolita Store', replyTo: responderPara_()
  });
  return { ok: true };
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------------------------------------------------------------- Nuvemshop: pedidos e clientes */
/*
 * A loja instala o "app" do painel (criado no portal de parceiros da Nuvemshop) e o painel passa a:
 * - saber quem comprou cada peça (selo "compra verificada");
 * - mandar sozinho o e-mail pedindo avaliação alguns dias depois do envio;
 * - mandar campanhas só para as clientes que aceitaram receber novidades.
 */
var NS_API = 'https://api.nuvemshop.com.br/2025-03/';

function ligarNuvemshop() {
  var ui = SpreadsheetApp.getUi(), p = PropertiesService.getScriptProperties();
  var r1 = ui.prompt('ligar com a nuvemshop (1 de 2)', 'cole o "ID do app" (app id) do portal de parceiros', ui.ButtonSet.OK_CANCEL);
  if (r1.getSelectedButton() !== ui.Button.OK) return;
  var r2 = ui.prompt('ligar com a nuvemshop (2 de 2)', 'cole o "client secret" do app', ui.ButtonSet.OK_CANCEL);
  if (r2.getSelectedButton() !== ui.Button.OK) return;
  var id = r1.getResponseText().trim(), sec = r2.getResponseText().trim();
  if (!/^\d+$/.test(id) || sec.length < 10) { ui.alert('isso não parece certo. confira e tente de novo.'); return; }
  p.setProperty('NS_APP_ID', id); p.setProperty('NS_SECRET', sec);
  var estado = Utilities.getUuid(); p.setProperty('NS_ESTADO', estado);
  ligarRotina_();
  var link = 'https://www.nuvemshop.com.br/apps/' + id + '/authorize?state=' + estado;
  var html = HtmlService.createHtmlOutput('<p style="font-family:sans-serif">abra o link abaixo, entre na nuvemshop e clique em <b>aceitar</b>:</p><p style="font-family:sans-serif"><a href="' + link + '" target="_blank">' + link + '</a></p>').setWidth(520).setHeight(160);
  ui.showModalDialog(html, 'ligar com a nuvemshop');
}

function nsRetorno_(e) {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('NS_ESTADO') || (e.parameter.state && e.parameter.state !== p.getProperty('NS_ESTADO'))) return pagina_('não deu certo', 'o link venceu. volte na planilha e use "ligar com a nuvemshop" de novo.');
  var r = UrlFetchApp.fetch('https://www.nuvemshop.com.br/apps/authorize/token', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ client_id: p.getProperty('NS_APP_ID'), client_secret: p.getProperty('NS_SECRET'), grant_type: 'authorization_code', code: e.parameter.code })
  });
  var d = {}; try { d = JSON.parse(r.getContentText()); } catch (x) {}
  if (!d.access_token) {
    var motivo = String(d.error_description || d.error || d.message || d.description || r.getContentText().slice(0, 120)).replace(/[<>&]/g, '');
    console.log('nuvemshop token: ' + r.getResponseCode() + ' ' + motivo);
    var dica = /client|secret|credential/i.test(motivo) ? ' parece que a chave (client secret) colada não é a certa: use "ligar com a nuvemshop" de novo e cole o client secret do app.' : ' tente de novo pelo link da planilha.';
    return pagina_('não deu certo', 'a nuvemshop não liberou o acesso (' + r.getResponseCode() + ': ' + motivo + ').' + dica);
  }
  p.setProperty('NS_TOKEN', d.access_token); p.setProperty('NS_LOJA', String(d.user_id || d.store_id));
  p.deleteProperty('NS_ESTADO');
  return pagina_('pronto, loja ligada!', 'o painel agora vê os pedidos da loja. pode fechar esta página.');
}

function pagina_(titulo, texto) {
  return HtmlService.createHtmlOutput('<div style="font-family:Montserrat,sans-serif;text-align:center;padding:60px 20px;text-transform:lowercase"><h2 style="font-weight:500">' + titulo + '</h2><p style="color:#6b6b6b">' + texto + '</p></div>').setTitle('painel lolita');
}

function nsLigada_() { var p = PropertiesService.getScriptProperties(); return !!(p.getProperty('NS_TOKEN') && p.getProperty('NS_LOJA')); }

function ns_(caminho) {
  var p = PropertiesService.getScriptProperties();
  var r = UrlFetchApp.fetch(NS_API + p.getProperty('NS_LOJA') + '/' + caminho, {
    muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + p.getProperty('NS_TOKEN'), 'User-Agent': 'Painel Lolita (' + (Session.getEffectiveUser().getEmail() || 'loja') + ')' }
  });
  if (r.getResponseCode() === 404) return [];
  if (r.getResponseCode() >= 400) throw new Error('nuvemshop respondeu ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}

function linkProduto_(id) {
  var c = CacheService.getScriptCache(), k = 'prod_' + id, v = c.get(k);
  if (v) return JSON.parse(v);
  var p = ns_('products/' + id + '?fields=id,handle,name');
  var h = p && p.handle ? (p.handle.pt || p.handle[Object.keys(p.handle)[0]]) : '';
  var o = { link: h ? LOJA + '/produtos/' + h + '/' : '', nome: p && p.name ? (p.name.pt || p.name[Object.keys(p.name)[0]] || '') : '' };
  c.put(k, JSON.stringify(o), 21600);
  return o;
}

/* roda sozinha de hora em hora */
function ligarRotina_() {
  var tem = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'rotina'; });
  if (!tem) ScriptApp.newTrigger('rotina').timeBased().everyHours(1).create();
}

/* hora limite da rodada: as buscas longas param antes e continuam na próxima (o Google corta em 6 minutos) */
var ATE_ = Infinity;
function acabouTempo_() { return Date.now() > ATE_; }
function rotina() {
  var lock = LockService.getDocumentLock(); if (!lock || !lock.tryLock(1000)) return;
  try {
    if (nsLigada_()) {
      var inicio = Date.now(); ATE_ = inicio + 285e3;
      var passo = function (f) { if (Date.now() - inicio > 270e3) return; try { f(); } catch (e) { console.log('rotina: ' + e); if (/quota|limit|cota/i.test(String(e))) throw e; } };
      passo(buscarCompras_); passo(buscarPedidos_); passo(buscarCarrinhos_); passo(buscarClientes_);
      if (configEmails_().auto) passo(pedirAvaliacoes_);
      passo(enviarAutomaticos_);
    }
  } catch (e) {} finally { lock.releaseLock(); }
  enviarFila_();
}

function buscarPedidos_() {
  var p = PropertiesService.getScriptProperties();
  var desde = p.getProperty('NS_DESDE') || new Date(Date.now() - 20 * 864e5).toISOString();
  var tp = tabela_('pedidos'), iP = tp.col('pedido'), iPr = tp.col('produto_id'), vistos = {}; tp.vals.forEach(function (l) { vistos[l[iP] + '_' + l[iPr]] = 1; });
  var agora = new Date(), pag0 = +p.getProperty('NS_PED_PAG') || 1, parou = 0;
  for (var pag = pag0; pag <= pag0 + 9; pag++) {
    if (acabouTempo_()) { parou = pag; break; }
    var l = ns_('orders?shipping_status=fulfilled&updated_at_min=' + encodeURIComponent(desde) + '&per_page=50&page=' + pag + '&fields=id,number,contact_email,contact_name,customer,products,status');
    if (!l || !l.length) break;
    l.forEach(function (o) {
      if (o.status === 'cancelled') return;
      var email = String(o.contact_email || (o.customer && o.customer.email) || '').toLowerCase();
      if (!email) return;
      var nome = String(o.contact_name || (o.customer && o.customer.name) || '').split(' ')[0];
      var feitos = {};
      (o.products || []).forEach(function (pr) {
        if (feitos[pr.product_id] || vistos[o.id + '_' + pr.product_id]) return;
        feitos[pr.product_id] = 1;
        var info = linkProduto_(pr.product_id);
        tp.add({ token: Utilities.getUuid().replace(/-/g, '').slice(0, 16), pedido: o.id, numero: o.number, email: email, nome: nome,
          produto_id: pr.product_id, produto_nome: String(pr.name || info.nome || '').toLowerCase(), produto_link: info.link, foto: pr.image && pr.image.src || '', visto_em: agora, enviado_em: '', avaliou: '' });
      });
    });
    if (l.length < 50) break;
  }
  salvarTabela_(tp);
  if (parou) { p.setProperty('NS_PED_PAG', String(parou)); return; }
  p.deleteProperty('NS_PED_PAG');
  p.setProperty('NS_DESDE', new Date(Date.now() - 3600e3).toISOString());
}

function descadastrados_() { var m = {}; ler_('descadastros').forEach(function (o) { m[String(o.email).toLowerCase()] = 1; }); return m; }

function pedirAvaliacoes_() {
  var cfg = configEmails_(), fora = descadastrados_(), limite = Date.now() - cfg.dias * 864e5;
  var porPedido = {};
  ler_('pedidos').forEach(function (o) {
    if (o.enviado_em || o.avaliou || !o.produto_link || fora[o.email]) return;
    if (new Date(o.visto_em).getTime() > limite) return;
    (porPedido[o.pedido] = porPedido[o.pedido] || []).push(o);
  });
  var sh = aba_('pedidos'), col = ABAS.pedidos.indexOf('enviado_em') + 1;
  Object.keys(porPedido).forEach(function (k) {
    if (cota_() < 5) return;
    var itens = porPedido[k];
    var marca = new Date();
    try { enviar_({ to: itens[0].email, subject: assunto_(cfg.assunto, itens[0].nome), htmlBody: emailAvaliacao_(cfg, itens), name: 'Lolita Store', replyTo: responderPara_(), tipo: 'avaliacao' }); }
    catch (e) { if (/quota|limit|cota/i.test(String(e))) return; marca = 'erro: e-mail inválido'; }
    itens.forEach(function (o) { sh.getRange(o._linha, col).setValue(marca); });
  });
}

/* ---------------------------------------------------------------- e-mails: visual (cabeçalho, rodapé, botões, produtos) */
/*
 * Tudo em tabelas e estilos na própria tag (é o que Gmail e Outlook entendem).
 * Cabeçalho e rodapé vêm da configuração "marca" (painel), usada por todos os e-mails.
 */
var FONTE = 'Montserrat,Arial,Helvetica,sans-serif';
var MARCA_PADRAO = { faixa: '', logo: '', cor: '#f49ec3', rodape: 'Lolita Store · Moda feminina', instagram: '', whatsapp: '', site: '' };
var MARCA_MEMO_ = null;

function marca_() {
  if (MARCA_MEMO_) return MARCA_MEMO_;
  var s = lerSite_('marca') || {}, m = {};
  Object.keys(MARCA_PADRAO).forEach(function (k) { m[k] = s[k] !== undefined && s[k] !== null ? String(s[k]) : MARCA_PADRAO[k]; });
  if (!/^https:\/\//.test(m.logo)) m.logo = 'https://' + dominio_() + '/assets/logo.png';
  if (!/^https:\/\//.test(m.site)) m.site = LOJA;
  if (!/^#[0-9a-f]{6}$/i.test(m.cor)) m.cor = MARCA_PADRAO.cor;
  MARCA_MEMO_ = m;
  return m;
}
function linkHttps_(u, campo) {
  u = String(u || '').trim();
  if (!u) return '';
  if (!/^https:\/\/[^\s"'<>]+$/.test(u) || u.length > 300) throw new Error('O link ' + campo + ' precisa começar com https:// (copie e cole o endereço completo).');
  return u;
}
function salvarMarca_(v) {
  v = v || {};
  var m = { faixa: limpa_(v.faixa, 90), rodape: limpa_(v.rodape, 300), logo: linkHttps_(v.logo, 'do logo'), site: linkHttps_(v.site, 'do site') };
  var cor = String(v.cor || '').trim();
  if (cor && !/^#[0-9a-f]{6}$/i.test(cor)) throw new Error('A cor precisa estar no formato #f49ec3.');
  m.cor = cor ? cor.toLowerCase() : MARCA_PADRAO.cor;
  var ig = String(v.instagram || '').trim();
  if (/^@?[A-Za-z0-9._]{1,30}$/.test(ig)) ig = 'https://instagram.com/' + ig.replace(/^@/, '');
  m.instagram = linkHttps_(ig, 'do Instagram');
  var wa = String(v.whatsapp || '').trim();
  if (wa && !/^https:\/\//.test(wa)) {
    wa = wa.replace(/\D/g, '');
    if (wa.length < 10 || wa.length > 13) throw new Error('Escreva o WhatsApp com DDD (ex.: 11 91234-5678).');
  } else wa = linkHttps_(wa, 'do WhatsApp');
  m.whatsapp = wa;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { gravarSite_('marca', m); } finally { lock.releaseLock(); }
  MARCA_MEMO_ = null;
  return { ok: true, marca: marca_() };
}
function waLink_(w) {
  w = String(w || '');
  if (/^https:\/\//.test(w)) return w;
  w = w.replace(/\D/g, '');
  return 'https://wa.me/' + (w.length <= 11 ? '55' : '') + w;
}

/* textos: escapa o que vem de fora e troca {nome} pelo primeiro nome da cliente */
function esc_(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function primeiraMaiuscula_(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
function nomeBonito_(n) { n = String(n || '').trim().split(/\s+/)[0] || ''; return n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : ''; }
function comNome_(s, nome) {
  nome = nomeBonito_(nome); s = String(s || '');
  return nome ? s.replace(/\{nome\}/g, function () { return nome; }) : s.replace(/,?\s*\{nome\}/g, '');
}
function txt_(s, nome) { return esc_(comNome_(s, nome)).replace(/\r?\n/g, '<br>'); }
function assunto_(s, nome) { return comNome_(s, nome).replace(/[\r\n]+/g, ' ').trim(); }
function previa_(s, nome) { return comNome_(s, nome).replace(/\s+/g, ' ').trim().slice(0, 120); }
function moeda_(v) {
  var p = (Math.round((Number(v) || 0) * 100) / 100).toFixed(2).split('.');
  return 'R$ ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1];
}

/* moldura de todos os e-mails: faixa colorida, logo, conteúdo e rodapé (sempre com o link de descadastro) */
function marcaEmail_(corpo, email, previa) {
  var m = marca_();
  var link = function (t, u) { return '<a href="' + esc_(u) + '" target="_blank" style="color:' + m.cor + ';text-decoration:none">' + t + '</a>'; };
  var redes = [];
  if (m.instagram) redes.push(link('📸 Instagram', m.instagram));
  if (m.whatsapp) redes.push(link('💬 WhatsApp', waLink_(m.whatsapp)));
  redes.push(link('🛍️ Visitar a loja', m.site));
  var sair = email ? linkSair_(email) : '#';
  return '<div style="margin:0;padding:0;background:#f3f3f3">' +
    (previa ? '<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">' + esc_(previa) + '</div>' : '') +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f3f3" style="background:#f3f3f3"><tr><td align="center" style="padding:24px 8px">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-collapse:collapse">' +
    (m.faixa
      ? '<tr><td align="center" bgcolor="' + m.cor + '" style="background:' + m.cor + ';padding:12px 16px;font-family:' + FONTE + ';font-size:13px;line-height:1.4;font-weight:700;letter-spacing:.03em;color:#111111">' + esc_(m.faixa) + '</td></tr>'
      : '<tr><td height="6" bgcolor="' + m.cor + '" style="background:' + m.cor + ';height:6px;font-size:0;line-height:0">&nbsp;</td></tr>') +
    '<tr><td align="center" style="padding:30px 24px 24px"><a href="' + esc_(m.site) + '" target="_blank"><img src="' + esc_(m.logo) + '" alt="Lolita Store" width="170" style="display:block;width:170px;max-width:170px;height:auto;border:0"></a></td></tr>' +
    '<tr><td style="padding:0 32px 36px;font-family:' + FONTE + ';color:#2b2b2b">' + corpo + '</td></tr>' +
    '<tr><td align="center" bgcolor="#111111" style="background:#111111;padding:28px 24px;font-family:' + FONTE + '">' +
      '<div style="font-size:14px;font-weight:700;line-height:1.8;margin:0 0 12px">' + redes.join('<span style="color:#666666">&nbsp;&nbsp;·&nbsp;&nbsp;</span>') + '</div>' +
      (m.rodape ? '<div style="font-size:13px;line-height:1.6;color:#e6e6e6;margin:0 0 14px">' + esc_(m.rodape).replace(/\r?\n/g, '<br>') + '</div>' : '') +
      '<div style="font-size:11px;line-height:1.6;color:#a6a6a6">Você recebeu este e-mail porque é cliente da Lolita Store.<br>' +
      '<a href="' + esc_(sair) + '" target="_blank" style="color:#a6a6a6;text-decoration:underline">Não quero mais receber e-mails</a></div>' +
    '</td></tr></table></td></tr></table></div>';
}
function titulo_(s) { return s ? '<h1 style="margin:0 0 14px;font-family:' + FONTE + ';font-size:28px;line-height:1.25;font-weight:800;color:#111111;text-align:center">' + s + '</h1>' : ''; }
function paragrafo_(s) { return '<p style="margin:0 0 26px;font-family:' + FONTE + ';font-size:16px;line-height:1.65;font-weight:400;color:#2b2b2b;text-align:center">' + s + '</p>'; }
function espaco_(h) { return '<div style="height:' + h + 'px;line-height:' + h + 'px;font-size:1px">&nbsp;</div>'; }
/* botão que funciona até no Outlook (cor no fundo da célula). texto já vem escapado. cheio = ocupa a largura toda */
function botao_(texto, link, cheio) {
  var cor = marca_().cor;
  return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto' + (cheio ? ';width:100%' : '') + '"><tr>' +
    '<td align="center" bgcolor="' + cor + '" style="background:' + cor + ';border-radius:4px">' +
    '<a href="' + esc_(link) + '" target="_blank" style="display:' + (cheio ? 'block' : 'inline-block') + ';padding:' + (cheio ? '11px 10px' : '16px 36px') + ';font-family:' + FONTE + ';font-size:' + (cheio ? '13px' : '15px') + ';line-height:1.2;font-weight:700;letter-spacing:.03em;color:#111111;text-decoration:none;text-align:center">' + texto + '</a>' +
    '</td></tr></table>';
}
function caixaCupom_(cupom) {
  if (!cupom) return '';
  var cor = marca_().cor;
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 26px"><tr>' +
    '<td align="center" bgcolor="' + cor + '" style="background:' + cor + ';padding:18px 16px;font-family:' + FONTE + ';color:#111111">' +
    '<div style="font-size:13px;font-weight:700;letter-spacing:.06em">🎁 Use o cupom</div>' +
    '<div style="font-size:28px;line-height:1.3;font-weight:800;letter-spacing:.1em;margin-top:4px">' + esc_(cupom) + '</div>' +
    '<div style="font-size:12px;margin-top:4px">É só colar no carrinho, na hora de finalizar.</div></td></tr></table>';
}

/* produtos dentro dos e-mails */
function produtoNs_(p) {
  var pt = function (x) { return x ? (typeof x === 'string' ? x : (x.pt || x[Object.keys(x)[0]] || '')) : ''; };
  var h = pt(p && p.handle), preco = 0, de = 0;
  ((p && p.variants) || []).forEach(function (v) {
    var cheio = Number(v.price) || 0, promo = Number(v.promotional_price) || 0;
    var final = promo && promo < cheio ? promo : cheio;
    if (final && (!preco || final < preco)) { preco = final; de = promo && promo < cheio ? cheio : 0; }
  });
  return { id: p && p.id ? String(p.id) : '', nome: String(pt(p && p.name)).trim(), link: h ? LOJA + '/produtos/' + h + '/' : '', foto: p && p.images && p.images[0] ? p.images[0].src : '', preco: preco, de: de };
}
function idsProdutos_(l) {
  return (Array.isArray(l) ? l : []).map(function (x) { return String(x && x.id !== undefined ? x.id : x).replace(/\D/g, ''); })
    .filter(function (x, i, a) { return x && a.indexOf(x) === i; }).slice(0, 6);
}
/* busca os produtos escolhidos na Nuvemshop (guarda 6 horas para não perguntar toda hora) */
function produtosEmail_(ids) {
  ids = idsProdutos_(ids);
  if (!ids.length || !nsLigada_()) return [];
  var c = CacheService.getScriptCache(), r = [];
  ids.forEach(function (id) {
    var k = 'pe_' + id, v = c.get(k), o = null;
    if (v) { try { o = JSON.parse(v); } catch (e) {} }
    if (!o) {
      try { var p = ns_('products/' + id + '?fields=id,handle,name,images,variants'); o = p && p.id ? produtoNs_(p) : { id: id, link: '' }; } catch (e) { o = null; }
      if (o) c.put(k, JSON.stringify(o), 21600);
    }
    if (o && o.link) r.push(o);
  });
  return r;
}
/* foto, nome e preço de uma peça pelo link do site (para a prévia do painel) */
function pecaPorLink_(link) {
  var m = String(link || '').match(/\/produtos\/([^\/?#]+)/);
  if (!m || !nsLigada_()) return { ok: true, peca: null };
  var h = decodeURIComponent(m[1]).slice(0, 150), c = CacheService.getScriptCache(), k = 'ph_' + h.slice(0, 200), v = c.get(k);
  if (v) return { ok: true, peca: JSON.parse(v) };
  var campos = '&fields=id,name,handle,images,variants', ps = [];
  try { ps = ns_('products?handle=' + encodeURIComponent(h) + campos) || []; } catch (e) { ps = []; }
  var o = (Array.isArray(ps) ? ps : [ps]).map(produtoNs_).filter(function (x) { return x.link.indexOf('/produtos/' + h + '/') > -1; })[0];
  if (!o) {
    try { ps = ns_('products?q=' + encodeURIComponent(h.replace(/-ref-.*$/, '').replace(/-/g, ' ')) + '&per_page=30' + campos) || []; } catch (e) { ps = []; }
    o = ps.map(produtoNs_).filter(function (x) { return x.link.indexOf('/produtos/' + h + '/') > -1; })[0];
  }
  if (!o) return { ok: true, peca: null };
  var r = { nome: o.nome, foto: o.foto, preco: o.preco ? moeda_(o.preco) : '', de: o.de ? moeda_(o.de) : '' };
  c.put(k, JSON.stringify(r), 21600);
  return { ok: true, peca: r };
}
/* o painel procura peças para colocar no e-mail (sem texto = as mais novas) */
function produtosBusca_(q) {
  if (!nsLigada_()) return { ok: true, ligada: false, lista: [], msg: 'Ligue a Nuvemshop para escolher as peças.' };
  q = String(q || '').trim().slice(0, 80);
  var campos = 'per_page=12&published=true&fields=id,name,handle,images,variants', ps;
  if (q) ps = ns_('products?q=' + encodeURIComponent(q) + '&' + campos);
  else { try { ps = ns_('products?sort_by=created-at-descending&' + campos); } catch (e) { ps = ns_('products?' + campos); } }
  var c = CacheService.getScriptCache();
  var lista = (ps || []).map(function (p) { return produtoNs_(p); }).filter(function (o) { return o.link && o.id; });
  lista.forEach(function (o) { c.put('pe_' + o.id, JSON.stringify(o), 21600); });
  return { ok: true, ligada: true, lista: lista.map(function (o) { return { id: o.id, nome: o.nome, foto: o.foto, preco: o.preco, precoDe: o.de, precoTexto: o.preco ? moeda_(o.preco) : '', link: o.link }; }) };
}
/* cartão de produto: foto, nome, preço e botão "Ver peça" (botao: '' = sem botão) */
function cartaoProduto_(o, largura) {
  var img = o.foto
    ? (o.link ? '<a href="' + esc_(o.link) + '" target="_blank">' : '') + '<img src="' + esc_(o.foto) + '" alt="' + esc_(o.nome) + '" width="' + largura + '" style="display:block;width:100%;max-width:' + largura + 'px;height:auto;border:0">' + (o.link ? '</a>' : '')
    : '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td height="' + Math.round(largura * 1.2) + '" align="center" bgcolor="#f6f6f6" style="background:#f6f6f6;height:' + Math.round(largura * 1.2) + 'px;font-family:' + FONTE + ';font-size:13px;font-weight:700;color:#b3b3b3">Lolita Store</td></tr></table>';
  var preco = o.preco ? '<span style="font-size:17px;font-weight:800;color:#111111">' + moeda_(o.preco) + '</span>' + (o.de ? '&nbsp; <span style="font-size:12px;color:#9a9a9a;text-decoration:line-through">' + moeda_(o.de) + '</span>' : '') : '';
  var botao = o.botao === '' || !o.link ? '' : '<tr><td style="padding:0 14px 16px">' + botao_(esc_(o.botao || 'Ver peça'), o.link, true) + '</td></tr>';
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #ececec;border-collapse:separate;background:#ffffff">' +
    '<tr><td>' + img + '</td></tr>' +
    '<tr><td style="padding:14px 14px 4px;font-family:' + FONTE + ';font-size:14px;line-height:1.4;font-weight:600;color:#2b2b2b">' + esc_(primeiraMaiuscula_(o.nome)) +
      (o.qtd > 1 ? ' <span style="color:#9a9a9a;font-weight:400">× ' + Number(o.qtd) + '</span>' : '') + '</td></tr>' +
    (preco ? '<tr><td style="padding:2px 14px 14px;font-family:' + FONTE + '">' + preco + '</td></tr>' : '<tr><td style="height:10px;font-size:1px;line-height:1px">&nbsp;</td></tr>') +
    botao + '</table>';
}
/* grade de 2 colunas (1 peça fica centralizada) */
function gradeProdutos_(lista, titulo) {
  lista = (lista || []).slice(0, 6);
  if (!lista.length) return '';
  var linhas = '';
  if (lista.length === 1) {
    linhas = '<tr><td align="center" style="padding:6px"><table role="presentation" width="300" align="center" cellpadding="0" cellspacing="0" border="0" style="width:300px;max-width:100%;margin:0 auto"><tr><td>' + cartaoProduto_(lista[0], 298) + '</td></tr></table></td></tr>';
  } else {
    for (var i = 0; i < lista.length; i += 2) {
      linhas += '<tr><td width="50%" valign="top" style="width:50%;padding:6px">' + cartaoProduto_(lista[i], 254) + '</td>' +
        '<td width="50%" valign="top" style="width:50%;padding:6px">' + (lista[i + 1] ? cartaoProduto_(lista[i + 1], 254) : '&nbsp;') + '</td></tr>';
    }
  }
  return (titulo ? '<div style="margin:0 0 12px;font-family:' + FONTE + ';font-size:19px;line-height:1.3;font-weight:800;color:#111111;text-align:center">' + titulo + '</div>' : '') +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px">' + linhas + '</table>';
}

function emailAvaliacao_(cfg, itens) {
  var a = automacoes_().avaliacao, nome = itens[0].nome;
  var lista = itens.map(function (o) {
    var link = o.produto_link + '?av=' + encodeURIComponent(o.token) + '#avaliar';
    return '<tr><td width="96" valign="middle" style="width:96px;padding:16px 0;border-top:1px solid #ececec">' +
      (o.foto ? '<a href="' + esc_(link) + '" target="_blank"><img src="' + esc_(o.foto) + '" alt="" width="84" style="display:block;width:84px;height:auto;border:0"></a>' : '&nbsp;') + '</td>' +
      '<td valign="middle" style="padding:16px 0 16px 14px;border-top:1px solid #ececec;font-family:' + FONTE + '">' +
      '<div style="font-size:15px;line-height:1.4;font-weight:600;color:#2b2b2b;margin:0 0 4px">' + esc_(primeiraMaiuscula_(o.produto_nome || 'Sua peça')) + '</div>' +
      '<div style="font-size:20px;line-height:1.2;letter-spacing:3px;color:#e25a95;margin:0 0 10px">★★★★★</div>' +
      botao_(txt_(cfg.botao || a.botao || 'Avaliar minha peça', nome), link, true) + '</td></tr>';
  }).join('');
  return marcaEmail_(titulo_(txt_(cfg.titulo || a.titulo, nome)) + paragrafo_(txt_(cfg.texto, nome)) +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border-bottom:1px solid #ececec">' + lista + '</table>' +
    '<p style="margin:0;font-family:' + FONTE + ';font-size:14px;line-height:1.6;color:#6b6b6b;text-align:center">📸 Na página da peça você também pode mandar foto.</p>', itens[0].email, previa_(cfg.texto, nome));
}
function emailResposta_(o) {
  return marcaEmail_(titulo_('Sua pergunta foi respondida! 💬') +
    paragrafo_(txt_('Oi, {nome}! Você perguntou sobre ', o.nome) + '<b>' + esc_(primeiraMaiuscula_(o.produto_nome || 'uma peça')) + '</b>:') +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px"><tr><td bgcolor="#f6f6f6" style="background:#f6f6f6;padding:16px 18px;font-family:' + FONTE + ';font-size:15px;line-height:1.6;font-style:italic;color:#2b2b2b">"' + esc_(o.pergunta).replace(/\r?\n/g, '<br>') + '"</td></tr></table>' +
    '<div style="font-family:' + FONTE + ';font-size:13px;font-weight:800;letter-spacing:.06em;color:#e25a95;margin:0 0 6px">Nossa resposta</div>' +
    '<p style="margin:0 0 26px;font-family:' + FONTE + ';font-size:16px;line-height:1.65;color:#2b2b2b">' + esc_(o.resposta).replace(/\r?\n/g, '<br>') + '</p>' +
    botao_('Ver a peça', o.produto_link || marca_().site), o.email, 'Respondemos sua pergunta sobre ' + (o.produto_nome || 'uma peça'));
}

/* descadastro: link assinado, ninguém consegue descadastrar outra pessoa */
function assinatura_(email) {
  var p = PropertiesService.getScriptProperties(), s = p.getProperty('SEGREDO');
  if (!s) { s = Utilities.getUuid(); p.setProperty('SEGREDO', s); }
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(String(email).toLowerCase(), s)).slice(0, 22);
}
function linkSair_(email) {
  var api = PropertiesService.getScriptProperties().getProperty('API') || ScriptApp.getService().getUrl();
  return api + '?sair=' + encodeURIComponent(Utilities.base64EncodeWebSafe(String(email).toLowerCase())) + '&s=' + assinatura_(email);
}
function sairDaLista_(e) {
  var email = '';
  try { email = Utilities.newBlob(Utilities.base64DecodeWebSafe(e.parameter.sair)).getDataAsString(); } catch (x) {}
  if (!email || assinatura_(email) !== e.parameter.s) return pagina_('link inválido', 'confira o link do e-mail.');
  if (!descadastrados_()[email]) adicionar_('descadastros', { email: email, data: new Date() });
  return pagina_('pronto', 'você não vai mais receber e-mails da lolita store.');
}

/* campanhas: vão para uma fila e saem aos poucos, dentro do limite diário do Gmail */
function clientesMarketing_() {
  var fora = descadastrados_(), lista = [], vistos = {};
  for (var pag = 1; pag <= 50; pag++) {
    var l = ns_('customers?per_page=200&page=' + pag + '&fields=email,name,accepts_marketing');
    if (!l || !l.length) break;
    l.forEach(function (c) {
      var em = String(c.email || '').toLowerCase();
      if (c.accepts_marketing && em && !fora[em] && !vistos[em]) { vistos[em] = 1; lista.push({ email: em, nome: String(c.name || '').split(' ')[0] }); }
    });
    if (l.length < 200) break;
  }
  return lista;
}
function emailCampanha_(c, nome, email) {
  var link = c.link || marca_().site;
  var itens = c.itens || [];
  return marcaEmail_(
    (c.imagem ? '<a href="' + esc_(link) + '" target="_blank"><img src="' + esc_(c.imagem) + '" alt="" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;margin:0 0 26px"></a>' : '') +
    titulo_(txt_(c.titulo, nome)) + paragrafo_(txt_(c.texto, nome)) + caixaCupom_(c.cupom) +
    botao_(txt_(c.botao || 'Ver novidades', nome), link) +
    (itens.length ? espaco_(34) + gradeProdutos_(itens, txt_(c.tituloProdutos || 'Separamos pra você ✨', nome)) : espaco_(8)),
    email, previa_(c.previa || c.texto, nome));
}
function cupom_(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 30); }
function imagemEmail_(u) {
  u = urlOk_(String(u || '').trim());
  if (u && !/^https:\/\//.test(u)) u = 'https://' + dominio_() + '/' + u.replace(/^\/+/, '');
  return u;
}
function campanha_(b) {
  var c = { assunto: limpa_(b.assunto, 120), titulo: limpa_(b.titulo, 120), texto: limpa_(b.texto, 3000), imagem: imagemEmail_(b.imagem), botao: limpa_(b.botao, 40),
    link: /^https:\/\/[^\s"<>]+$/.test(b.link || '') ? String(b.link).slice(0, 500) : '', cupom: cupom_(b.cupom), previa: limpa_(b.previa, 120),
    tituloProdutos: limpa_(b.tituloProdutos, 80), produtos: idsProdutos_(b.produtos) };
  if (!c.assunto || !c.texto) throw new Error('Preencha o assunto e o texto.');
  c.itens = produtosEmail_(c.produtos);
  if (b.teste) {
    donos_().forEach(function (em) { enviar_({ to: em, subject: '[teste] ' + assunto_(c.assunto, 'teste'), htmlBody: emailCampanha_(c, 'teste', ''), name: 'Lolita Store', replyTo: responderPara_() }); });
    return { ok: true, msg: 'Teste enviado para ' + donos_().join(', ') };
  }
  if (!nsLigada_()) throw new Error('Ligue a Nuvemshop primeiro (planilha > painel lolita > ligar com a nuvemshop).');
  var lista = clientesMarketing_();
  if (!lista.length) throw new Error('Nenhuma cliente aceitou receber novidades ainda.');
  var id = novoId_('c');
  adicionar_('campanhas', { id: id, data: new Date(), assunto: c.assunto, dados: JSON.stringify(c), total: lista.length, enviados: 0 });
  var sh = aba_('fila');
  sh.getRange(sh.getLastRow() + 1, 1, lista.length, 3).setValues(lista.map(function (x) { return [id, x.email, x.nome]; }));
  enviarFila_();
  return { ok: true, msg: 'Campanha começou: ' + lista.length + ' clientes. Sai sozinha, cerca de 90 por dia, até acabar.' };
}
function enviarFila_() {
  var trava = LockService.getUserLock(); if (!trava || !trava.tryLock(1000)) return;
  try { enviarFilaTravada_(); } finally { trava.releaseLock(); }
}
function enviarFilaTravada_() {
  var sh = aba_('fila'), n = sh.getLastRow() - 1;
  if (n < 1) return;
  var cota = cota_() - 10;
  if (cota < 1) return;
  var linhas = sh.getRange(2, 1, Math.min(n, cota), 3).getValues();
  var camp = {}; ler_('campanhas').forEach(function (c) { camp[c.id] = c; });
  var fora = descadastrados_(), cont = {}, feitas = 0;
  for (var i = 0; i < linhas.length; i++) {
    var l = linhas[i], c = camp[l[0]];
    if (c && !fora[String(l[1]).toLowerCase()]) {
      try {
        enviar_({ to: l[1], subject: assunto_(c.assunto, l[2]), htmlBody: emailCampanha_(JSON.parse(c.dados), l[2], l[1]), name: 'Lolita Store', replyTo: responderPara_(), tipo: 'camp:' + l[0] });
        cont[l[0]] = (cont[l[0]] || 0) + 1;
      } catch (e) { if (/quota|limit|cota/i.test(String(e))) break; }
    }
    feitas++;
  }
  if (feitas) sh.deleteRows(2, feitas);
  var colE = ABAS.campanhas.indexOf('enviados') + 1;
  Object.keys(cont).forEach(function (k) { var c = camp[k]; aba_('campanhas').getRange(c._linha, colE).setValue((Number(c.enviados) || 0) + cont[k]); });
}

/* o que a aba "e-mails" do painel mostra */
/* quantas clientes cada automático acharia agora (o painel mostra: "12 clientes sumidas recebem") */
function publico_() {
  var A = automacoes_(), fora = descadastrados_(), agora = Date.now(), r = { volta: 0, recompra: 0, boasvindas: 0, carrinhos: 0, assinantes: 0, clientes: 0 };
  var tempo = function (v) { var t = v ? new Date(v).getTime() : 0; return isNaN(t) ? 0 : t; };
  ler_('clientes').forEach(function (c) {
    if (!c.email || fora[c.email]) return;
    r.clientes++;
    if (c.marketing !== 'sim') return;
    r.assinantes++;
    var compra = tempo(c.ultima_compra), dias = compra ? (agora - compra) / 864e5 : 0;
    if (!c.boasvindas_em) r.boasvindas++;
    if (compra && dias >= A.recompra.dias && dias < A.recompra.dias + 15 && !(c.recompra_em && tempo(c.recompra_em) >= compra)) r.recompra++;
    if (compra && dias >= A.volta.dias && (!c.volta_em || String(c.volta_em) < String(c.ultima_compra))) r.volta++;
  });
  ler_('carrinhos').forEach(function (k) { if (!k.status && !fora[k.email]) r.carrinhos++; });
  return r;
}
function emailsInfo_() {
  var ped = ler_('pedidos').slice(-40).reverse().map(function (o) { return { numero: o.numero, nome: o.nome, produto: o.produto_nome, enviado: o.enviado_em, avaliou: o.avaliou }; });
  var camp = ler_('campanhas').slice(-10).reverse().map(function (c) { return { assunto: c.assunto, data: c.data, total: c.total, enviados: c.enviados }; });
  var cli = ler_('clientes').filter(function (c) { return c.marketing === 'sim'; }).length;
  return { ok: true, ligada: nsLigada_(), config: configEmails_(), automacoes: automacoes_(), resultados: resultados_(), publico: publico_(), pedidos: ped, campanhas: camp, cota: cota_(), remetente: remetente_(), descadastros: ler_('descadastros').length, assinantes: cli };
}
function salvarEmails_(c) {
  var v = { auto: c.auto !== false, dias: Math.max(1, Math.min(30, parseInt(c.dias, 10) || 7)), assunto: limpa_(c.assunto, 120), texto: limpa_(c.texto, 1500) };
  var t = lerSite_('automacoes') || {}, atual = automacoes_().avaliacao, n = {};
  Object.keys(atual).forEach(function (k) { n[k] = atual[k]; });
  n.on = v.auto; n.dias = v.dias; n.assunto = v.assunto || AUTO_PADRAO.avaliacao.assunto; n.texto = v.texto || AUTO_PADRAO.avaliacao.texto;
  t.avaliacao = n;
  gravarSite_('automacoes', t);
  return { ok: true, config: configEmails_() };
}
/* peças de exemplo para os e-mails de teste: as escolhidas, ou as mais novas da loja */
function amostra_(ids) {
  var l = produtosEmail_(ids || []);
  if (l.length) return l;
  try { return nsLigada_() ? produtosBusca_('').lista.slice(0, 2).map(function (o) { return { id: o.id, nome: o.nome, foto: o.foto, preco: o.preco, de: o.precoDe, link: o.link }; }) : []; } catch (e) { return []; }
}
function testeAvaliacao_() {
  var cfg = configEmails_(), p = amostra_()[0];
  var it = [{ email: donos_()[0], nome: 'teste', produto_nome: p ? p.nome : 'Peça de exemplo', produto_link: p ? p.link : LOJA + '/', token: 'teste', foto: p ? p.foto : '' }];
  donos_().forEach(function (em) { enviar_({ to: em, subject: '[teste] ' + assunto_(cfg.assunto, 'teste'), htmlBody: emailAvaliacao_(cfg, it), name: 'Lolita Store', replyTo: responderPara_() }); });
  return { ok: true, msg: 'Teste enviado para ' + donos_().join(', ') };
}
function contarClientes_() {
  if (!nsLigada_()) return { ok: true, total: 0, ligada: false };
  return { ok: true, total: clientesMarketing_().length, ligada: true };
}

/* ---------------------------------------------------------------- e-mails automáticos (régua completa) */
/* {nome} vira o primeiro nome da cliente. cupom: só um código que a loja criou na Nuvemshop (vazio = sem cupom). produtos: até 6 ids */
var AUTO_PADRAO = {
  carrinho1: { on: true, horas: 1, assunto: '🛍️ Esqueceu algo? Sua sacola está te esperando', titulo: 'Sua sacola está te esperando, {nome}! 🛍️', texto: 'Oi, {nome}! Vimos que você deixou algumas peças na sacola. Separamos tudo pra você: é só voltar e finalizar.', botao: 'Finalizar minha compra', cupom: '' },
  carrinho2: { on: true, horas: 24, assunto: '⏰ Suas peças ainda estão aqui (mas por pouco tempo)', titulo: 'Ainda dá tempo, {nome}! ⏰', texto: 'Oi, {nome}! As peças que você escolheu ainda estão na sua sacola, mas o estoque é pequeno. Não deixa pra depois.', botao: 'Voltar pra sacola', cupom: '' },
  carrinho3: { on: false, horas: 72, assunto: '✨ Última chamada: suas peças podem esgotar', titulo: 'Última chamada, {nome}! ✨', texto: 'Oi, {nome}! Esse é o nosso último lembrete: as peças da sua sacola podem esgotar a qualquer momento. Garanta as suas antes que acabem.', botao: 'Garantir minhas peças', cupom: '' },
  obrigada: { on: false, horas: 1, assunto: '🛍️ Obrigada pela sua compra, {nome}!', titulo: 'Obrigada pela sua compra! 🛍️', texto: 'Oi, {nome}! Recebemos seu pedido e já estamos preparando tudo com muito carinho. Assim que ele for enviado, avisamos você.\n\nQualquer dúvida, é só responder este e-mail.', botao: 'Continuar comprando', link: '', cupom: '', produtos: [] },
  boasvindas: { on: true, assunto: '✨ Bem-vinda à Lolita Store!', titulo: 'Que bom ter você aqui, {nome}! ✨', texto: 'Oi, {nome}! Que bom ter você com a gente. Aqui você fica sabendo das novidades da semana antes de todo mundo. Dá uma olhada no que acabou de chegar.', botao: 'Ver novidades', link: '', cupom: '', produtos: [] },
  avaliacao: { on: true, dias: 7, assunto: '⭐ Como ficou sua peça? Conta pra gente', titulo: 'Como ficou sua peça? ⭐', texto: 'Oi, {nome}! Esperamos que você esteja amando sua compra. Sua opinião ajuda outras clientes a escolher: leva 1 minutinho e você pode mandar foto também.', botao: 'Avaliar minha peça' },
  recompra: { on: false, dias: 30, assunto: '✨ Chegaram novidades que combinam com você', titulo: 'Chegaram novidades, {nome}! ✨', texto: 'Oi, {nome}! Desde a sua última compra chegaram peças novas que têm tudo a ver com você. Vem ver antes que esgotem!', botao: 'Ver novidades', link: '', cupom: '', produtos: [] },
  volta: { on: false, dias: 60, assunto: '🎁 Sentimos sua falta, {nome}', titulo: 'Sentimos sua falta, {nome}! 🎁', texto: 'Oi, {nome}! Faz um tempinho que você não passa por aqui, e chegou muita coisa nova. Separamos as novidades pra você.', botao: 'Ver o que chegou', link: '', cupom: '', produtos: [] }
};
/* textos antigos (tudo minúsculo): se ficaram salvos iguais ao padrão antigo, passam a usar o padrão novo */
var AUTO_VELHO = {
  carrinho1: { assunto: 'esqueceu algo? sua sacola está te esperando', texto: 'oi, {nome}! vimos que você deixou algumas peças na sacola. separamos tudo pra você, é só voltar e finalizar.', botao: 'finalizar minha compra' },
  carrinho2: { assunto: 'suas peças ainda estão aqui (mas por pouco tempo)', texto: 'oi, {nome}! as peças que você escolheu ainda estão na sua sacola, mas o estoque é pequeno. não deixa pra depois.', botao: 'voltar pra sacola' },
  boasvindas: { assunto: 'bem-vinda à lolita store', texto: 'oi, {nome}! que bom ter você com a gente. aqui você encontra as novidades da semana primeiro. dá uma olhada no que acabou de chegar.', botao: 'ver novidades' },
  avaliacao: { assunto: 'como ficou sua peça? conta pra gente', texto: 'oi, {nome}! esperamos que você esteja amando sua compra. sua opinião ajuda outras clientes a escolher: leva 1 minutinho e pode mandar foto também.' },
  volta: { assunto: 'sentimos sua falta, {nome}', texto: 'oi, {nome}! faz um tempinho que você não passa por aqui, e chegou muita coisa nova. separamos as novidades pra você.', botao: 'ver o que chegou' }
};
function automacoes_() {
  var c = lerSite_('automacoes') || {}, r = {};
  var velho = lerSite_('emails');
  Object.keys(AUTO_PADRAO).forEach(function (k) {
    r[k] = {}; Object.keys(AUTO_PADRAO[k]).forEach(function (x) { var d = AUTO_PADRAO[k][x]; r[k][x] = Array.isArray(d) ? d.slice() : d; });
    if (k === 'avaliacao' && velho && !c.avaliacao) { r[k].on = velho.auto !== false; r[k].dias = velho.dias || 7; r[k].assunto = velho.assunto || r[k].assunto; r[k].texto = velho.texto || r[k].texto; }
    if (c[k]) Object.keys(c[k]).forEach(function (x) { if (r[k][x] !== undefined) r[k][x] = c[k][x]; });
    var v = AUTO_VELHO[k] || {};
    Object.keys(v).forEach(function (x) { if (r[k][x] === v[x]) r[k][x] = AUTO_PADRAO[k][x]; });
  });
  return r;
}
function salvarAuto_(k, v) {
  if (!AUTO_PADRAO[k]) throw new Error('Automação desconhecida.');
  v = v || {};
  var c = lerSite_('automacoes') || {}, a = automacoes_()[k], n = {};
  n.on = v.on !== false;
  ['horas', 'dias'].forEach(function (x) { if (a[x] !== undefined) n[x] = Math.max(1, Math.min(x === 'horas' ? 168 : 365, parseInt(v[x], 10) || a[x])); });
  ['assunto', 'titulo', 'texto', 'botao'].forEach(function (x) { if (a[x] !== undefined) n[x] = limpa_(v[x] || a[x], x === 'texto' ? 1500 : 120); });
  if (a.cupom !== undefined) n.cupom = cupom_(v.cupom);
  if (a.link !== undefined) n.link = /^https:\/\/[^\s"<>]+$/.test(v.link || '') ? String(v.link).slice(0, 300) : '';
  if (a.produtos !== undefined) n.produtos = v.produtos !== undefined ? idsProdutos_(v.produtos) : idsProdutos_(a.produtos);
  c[k] = n; gravarSite_('automacoes', c);
  return { ok: true, automacoes: automacoes_() };
}
function configEmails_() { var a = automacoes_().avaliacao; return { auto: a.on, dias: a.dias, assunto: a.assunto, texto: a.texto, titulo: a.titulo, botao: a.botao }; }

function quotaOk_() { return cota_() > 15; }
function mandar_(para, assunto, html, tipo) {
  try { enviar_({ to: para, subject: assunto, htmlBody: html, name: 'Lolita Store', replyTo: responderPara_(), tipo: tipo }); return true; }
  catch (e) { if (/quota|limit|cota/i.test(String(e))) throw e; return false; }
}
function emailCarrinho_(a, c) {
  var prods = [];
  try { prods = JSON.parse(c.produtos || '[]'); } catch (e) {}
  var itens = prods.slice(0, 6).map(function (p) { return { nome: String(p.nome || ''), foto: p.foto || '', preco: Number(p.preco) || 0, qtd: Number(p.qtd) || 1, link: c.link, botao: '' }; });
  var total = Number(c.total) || 0;
  return marcaEmail_(titulo_(txt_(a.titulo, c.nome)) + paragrafo_(txt_(a.texto, c.nome)) + gradeProdutos_(itens, '') +
    (total ? '<p style="margin:0 0 24px;font-family:' + FONTE + ';font-size:16px;line-height:1.5;color:#2b2b2b;text-align:center">Total da sacola: <b style="color:#111111">' + moeda_(total) + '</b></p>' : '') +
    caixaCupom_(a.cupom) + botao_(txt_(a.botao, c.nome), c.link) + espaco_(8), c.email, previa_(a.texto, c.nome));
}
/* e-mail com título, texto, cupom, botão e (se tiver) as peças escolhidas */
function emailSimples_(a, nome, email, link, itens) {
  if (itens === undefined) itens = produtosEmail_(a.produtos);
  return marcaEmail_(titulo_(txt_(a.titulo, nome)) + paragrafo_(txt_(a.texto, nome)) + caixaCupom_(a.cupom) +
    botao_(txt_(a.botao || 'Ver novidades', nome), a.link || link || marca_().site) +
    (itens && itens.length ? espaco_(34) + gradeProdutos_(itens, 'Separamos pra você ✨') : espaco_(8)), email, previa_(a.texto, nome));
}

/* compras pagas: atualiza "última compra" e marca carrinhos que viraram venda */
/* lê a aba inteira uma vez, muda na memória e grava tudo de uma vez (rápido mesmo com milhares de clientes) */
function tabela_(nome) {
  var sh = aba_(nome), cab = ABAS[nome], n = sh.getLastRow() - 1;
  var vals = n > 0 ? sh.getRange(2, 1, n, cab.length).getValues() : [];
  var t = { sh: sh, cab: cab, vals: vals, novos: [], mudou: false, idx: {} };
  t.col = function (c) { return cab.indexOf(c); };
  t.linha = function (obj) { return cab.map(function (c) { return obj[c] === undefined ? '' : obj[c]; }); };
  t.por = function (c) { var k = t.col(c), m = {}; vals.forEach(function (l) { if (l[k] !== '') m[String(l[k]).toLowerCase()] = l; }); return m; };
  t.add = function (obj) { var l = t.linha(obj); t.novos.push(l); return l; };
  t.set = function (l, c, v) { var k = t.col(c); if (l[k] !== v) { l[k] = v; if (t.novos.indexOf(l) < 0) t.mudou = true; } };
  return t;
}
function salvarTabela_(t) {
  if (t.mudou && t.vals.length) t.sh.getRange(2, 1, t.vals.length, t.cab.length).setValues(t.vals);
  if (t.novos.length) t.sh.getRange(t.sh.getLastRow() + 1, 1, t.novos.length, t.cab.length).setValues(t.novos);
}
function buscarCompras_() {
  var p = PropertiesService.getScriptProperties();
  var desde = p.getProperty('NS_COMPRAS') || new Date(Date.now() - 365 * 864e5).toISOString();
  var tc = tabela_('clientes'), tk = tabela_('carrinhos'), te = envios_();
  var cli = tc.por('email'), iU = tc.col('ultima_compra'), kE = tk.col('email'), kS = tk.col('status'), kC = tk.col('criado'), k1 = tk.col('envio1'), k2 = tk.col('envio2'), k3 = tk.col('envio3');
  var maisNova = p.getProperty('NS_COMPRAS_NOVA') || desde, pag0 = +p.getProperty('NS_COMPRAS_PAG') || 1, parou = 0;
  for (var pag = pag0; pag <= pag0 + 39; pag++) {
    if (acabouTempo_()) { parou = pag; break; }
    var l = ns_('orders?payment_status=paid&created_at_min=' + encodeURIComponent(desde) + '&per_page=50&page=' + pag + '&fields=id,number,contact_email,contact_name,created_at,status,total');
    if (!l || !l.length) break;
    l.forEach(function (o) {
      if (o.status === 'cancelled') return;
      var em = String(o.contact_email || '').toLowerCase(); if (!em) return;
      if (o.created_at > maisNova) maisNova = o.created_at;
      venda_(te, em, o);
      var c = cli[em];
      if (c) { if (!c[iU] || o.created_at > String(c[iU])) tc.set(c, 'ultima_compra', o.created_at); }
      else cli[em] = tc.add({ email: em, nome: String(o.contact_name || '').split(' ')[0], ultima_compra: o.created_at, marketing: '', criado: o.created_at, boasvindas_em: 'cliente antiga', volta_em: '' });
      tk.vals.forEach(function (k) {
        var criado = k[kC] instanceof Date ? k[kC].toISOString() : String(k[kC]);
        if (String(k[kE]).toLowerCase() === em && !k[kS] && o.created_at >= criado) tk.set(k, 'status', k[k1] || k[k2] || k[k3] ? 'voltou e comprou' : 'comprou sozinha');
      });
    });
    if (l.length < 50) break;
  }
  salvarTabela_(tc); salvarTabela_(tk); salvarTabela_(te.t);
  if (parou) { p.setProperty('NS_COMPRAS_PAG', String(parou)); p.setProperty('NS_COMPRAS_NOVA', maisNova); return; }
  p.setProperty('NS_COMPRAS', maisNova); p.deleteProperty('NS_COMPRAS_PAG'); p.deleteProperty('NS_COMPRAS_NOVA');
}
/* carrinhos abandonados novos */
function buscarCarrinhos_() {
  var tk = tabela_('carrinhos'), vistos = tk.por('id');
  var limite = new Date(Date.now() - 3 * 864e5).toISOString();
  for (var pag = 1; pag <= 6; pag++) {
    var l = ns_('checkouts?per_page=50&page=' + pag);
    if (!l || !l.length) break;
    l.forEach(function (c) {
      var em = String(c.contact_email || '').toLowerCase();
      if (!em || vistos[String(c.id)] || !c.abandoned_checkout_url || c.completed_at || String(c.created_at) < limite) return;
      var prods = (c.products || []).map(function (x) { return { nome: x.name, preco: x.price, qtd: x.quantity, foto: x.image && x.image.src || '' }; });
      vistos[String(c.id)] = tk.add({ id: c.id, email: em, nome: String(c.contact_name || '').split(' ')[0], link: c.abandoned_checkout_url, produtos: JSON.stringify(prods), total: c.total, criado: c.created_at, envio1: '', envio2: '', status: '' });
    });
    if (l.length < 50) break;
  }
  salvarTabela_(tk);
}
/* clientes que aceitaram novidades (1x por dia) */
function buscarClientes_() {
  var p = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (p.getProperty('NS_CLI_DIA') === hoje) return;
  var primeira = !p.getProperty('NS_CLI_DESDE');
  var desde = p.getProperty('NS_CLI_DESDE') || '2000-01-01T00:00:00Z', agora = new Date().toISOString();
  var tc = tabela_('clientes'), cli = tc.por('email'), pag0 = +p.getProperty('NS_CLI_PAG') || 1, parou = 0;
  for (var pag = pag0; pag <= pag0 + 49; pag++) {
    if (acabouTempo_()) { parou = pag; break; }
    var l = ns_('customers?updated_at_min=' + encodeURIComponent(desde) + '&per_page=200&page=' + pag + '&fields=email,name,accepts_marketing,created_at');
    if (!l || !l.length) break;
    l.forEach(function (x) {
      var em = String(x.email || '').toLowerCase(); if (!em) return;
      var mk = x.accepts_marketing ? 'sim' : 'não', c = cli[em];
      if (c) tc.set(c, 'marketing', mk);
      else cli[em] = tc.add({ email: em, nome: String(x.name || '').split(' ')[0], ultima_compra: '', marketing: mk, criado: x.created_at, boasvindas_em: primeira ? 'cliente antiga' : '', volta_em: '' });
    });
    if (l.length < 200) break;
  }
  salvarTabela_(tc);
  if (parou) { p.setProperty('NS_CLI_PAG', String(parou)); return; }
  p.deleteProperty('NS_CLI_PAG');
  p.setProperty('NS_CLI_DESDE', agora); p.setProperty('NS_CLI_DIA', hoje);
}

function enviarAutomaticos_() {
  var A = automacoes_(), fora = descadastrados_(), agora = Date.now(), cache = {};
  var pecas = function (k) { if (!cache[k]) cache[k] = produtosEmail_(A[k].produtos); return cache[k]; };
  var tempo = function (v) { var t = v ? new Date(v).getTime() : 0; return isNaN(t) ? 0 : t; };
  /* já mandou depois desta compra? (texto como "erro" conta como feito, para não repetir) */
  var feito = function (marca, compra) { return !!marca && (!tempo(marca) || tempo(marca) >= compra); };
  /* carrinho abandonado: até 3 lembretes; manda a etapa ligada mais adiantada que já chegou a hora */
  var etapas = ['carrinho1', 'carrinho2', 'carrinho3'], cols = { carrinho1: 'envio1', carrinho2: 'envio2', carrinho3: 'envio3' };
  var shK = aba_('carrinhos'), cs = ABAS.carrinhos.indexOf('status') + 1;
  ler_('carrinhos').forEach(function (k) {
    if (k.status || fora[k.email] || !quotaOk_() || acabouTempo_()) return;
    var idade = (agora - new Date(k.criado).getTime()) / 36e5, ultimo = -1, etapa = '';
    etapas.forEach(function (e, i) { if (k[cols[e]]) ultimo = i; });
    for (var i = ultimo + 1; i < etapas.length; i++) if (A[etapas[i]].on && idade >= A[etapas[i]].horas) etapa = etapas[i];
    if (!etapa) return;
    if (idade > 24 * 10) { shK.getRange(k._linha, cs).setValue('expirou'); return; }
    var mandou = k.envio1 || k.envio2 || k.envio3;
    var ainda = ns_('checkouts/' + k.id);
    if (!ainda || ainda.completed_at || (Array.isArray(ainda) && !ainda.length)) { shK.getRange(k._linha, cs).setValue(mandou ? 'voltou e comprou' : 'comprou sozinha'); return; }
    var ok = mandar_(k.email, assunto_(A[etapa].assunto, k.nome), emailCarrinho_(A[etapa], k), etapa);
    shK.getRange(k._linha, ABAS.carrinhos.indexOf(cols[etapa]) + 1).setValue(ok ? new Date() : 'erro');
    if (!ok) shK.getRange(k._linha, cs).setValue('e-mail inválido');
  });
  /* obrigada, boas-vindas, chegaram novidades e sentimos sua falta (no máximo 1 e-mail por cliente a cada rodada) */
  var shC = aba_('clientes'), col = function (n) { return ABAS.clientes.indexOf(n) + 1; }, voltas = 0, recompras = 0;
  ler_('clientes').forEach(function (c) {
    if (fora[c.email] || !quotaOk_() || acabouTempo_()) return;
    var compra = tempo(c.ultima_compra), dias = compra ? (agora - compra) / 864e5 : 0;
    /* obrigada: vai para toda cliente que pagou um pedido (até 3 dias depois), uma vez por compra */
    if (A.obrigada.on && compra && agora - compra >= A.obrigada.horas * 36e5 && agora - compra < 72 * 36e5 && !feito(c.obrigada_em, compra)) {
      shC.getRange(c._linha, col('obrigada_em')).setValue(mandar_(c.email, assunto_(A.obrigada.assunto, c.nome), emailSimples_(A.obrigada, c.nome, c.email, '', pecas('obrigada')), 'obrigada') ? new Date().toISOString() : 'erro');
      return;
    }
    if (c.marketing !== 'sim') return;
    if (A.boasvindas.on && !c.boasvindas_em) {
      shC.getRange(c._linha, col('boasvindas_em')).setValue(mandar_(c.email, assunto_(A.boasvindas.assunto, c.nome), emailSimples_(A.boasvindas, c.nome, c.email, '', pecas('boasvindas')), 'boasvindas') ? new Date() : 'erro');
      return;
    }
    if (!compra) return;
    /* chegaram novidades: N dias depois da última compra (só nos 15 dias seguintes, para não mandar para quem comprou há muito tempo) */
    if (A.recompra.on && recompras < 25 && dias >= A.recompra.dias && dias < A.recompra.dias + 15 && !feito(c.recompra_em, compra)) {
      recompras++;
      shC.getRange(c._linha, col('recompra_em')).setValue(mandar_(c.email, assunto_(A.recompra.assunto, c.nome), emailSimples_(A.recompra, c.nome, c.email, '', pecas('recompra')), 'recompra') ? new Date().toISOString() : 'erro');
      return;
    }
    if (A.volta.on && voltas < 25 && dias >= A.volta.dias && (!c.volta_em || String(c.volta_em) < String(c.ultima_compra))) {
      voltas++;
      shC.getRange(c._linha, col('volta_em')).setValue(mandar_(c.email, assunto_(A.volta.assunto, c.nome), emailSimples_(A.volta, c.nome, c.email, '', pecas('volta')), 'volta') ? new Date().toISOString() : 'erro');
    }
  });
}

function testeAuto_(k) {
  var A = automacoes_(), a = A[k]; if (!a) throw new Error('Automação desconhecida.');
  var html, amostra;
  if (k === 'avaliacao') {
    var p = amostra_()[0];
    html = emailAvaliacao_(configEmails_(), [{ email: '', nome: 'teste', produto_nome: p ? p.nome : 'Peça de exemplo', produto_link: p ? p.link : LOJA + '/', token: 'teste', foto: p ? p.foto : '' }]);
  } else if (/^carrinho/.test(k)) {
    amostra = amostra_();
    var sacola = amostra.length ? amostra.slice(0, 2).map(function (p) { return { nome: p.nome, preco: p.preco, qtd: 1, foto: p.foto }; }) : [{ nome: 'Peça de exemplo', preco: 129.9, qtd: 1, foto: '' }];
    var total = sacola.reduce(function (s, p) { return s + (Number(p.preco) || 0); }, 0);
    html = emailCarrinho_(a, { email: '', nome: 'teste', link: LOJA + '/', total: total, produtos: JSON.stringify(sacola) });
  } else html = emailSimples_(a, 'teste', '', '', produtosEmail_(a.produtos));
  donos_().forEach(function (em) { enviar_({ to: em, subject: '[teste] ' + assunto_(a.assunto, 'teste'), htmlBody: html, name: 'Lolita Store', replyTo: responderPara_() }); });
  return { ok: true, msg: 'Teste enviado para ' + donos_().join(', ') };
}

function resultados_() {
  var d30 = new Date(Date.now() - 30 * 864e5).toISOString(), r = { carrinhos: 0, recuperados: 0, valor: 0, boasvindas: 0, voltas: 0, pedidosAval: 0, avaliaram: 0, obrigadas: 0, recompras: 0 };
  var recente = function (v) { return v && String(v) > d30 && !/^erro/.test(String(v)); };
  ler_('carrinhos').forEach(function (k) { if (String(k.criado) < d30) return; if (k.envio1 || k.envio2 || k.envio3) r.carrinhos++; if (k.status === 'voltou e comprou') { r.recuperados++; r.valor += Number(k.total) || 0; } });
  ler_('clientes').forEach(function (c) { if (c.boasvindas_em && String(c.boasvindas_em) > d30) r.boasvindas++; if (c.volta_em && String(c.volta_em) > d30) r.voltas++; if (recente(c.obrigada_em)) r.obrigadas++; if (recente(c.recompra_em)) r.recompras++; });
  ler_('pedidos').forEach(function (o) { if (o.enviado_em && String(o.enviado_em) > d30) { r.pedidosAval++; if (o.avaliou) r.avaliaram++; } });
  return r;
}

/* quando a cliente responde um e-mail, a resposta vai pro e-mail da loja (o primeiro da lista de donos) */
function responderPara_() {
  return donos_()[0] || Session.getEffectiveUser().getEmail();
}

/* diagnóstico: de onde o Google chama a Nuvemshop (endereço, rede e país) — usado para a lista de IPs permitidos do app */
function ondeEstou() {
  for (var i = 0; i < 5; i++) {
    var r = UrlFetchApp.fetch('https://ipinfo.io/json', { muteHttpExceptions: true });
    var d = JSON.parse(r.getContentText());
    console.log('ip ' + d.ip + ' · rede ' + d.org + ' · país ' + d.country);
  }
}

/* rodar no editor: liga os 4 automáticos que começam desligados */
function ligarAutomaticos() {
  var A = automacoes_();
  ['volta', 'recompra', 'obrigada', 'carrinho3'].forEach(function (k) { var v = A[k]; v.on = true; salvarAuto_(k, v); });
  var B = automacoes_();
  console.log(Object.keys(B).map(function (k) { return k + ': ' + (B[k].on ? 'ligado' : 'desligado'); }).join(' | '));
}


/* ------------------------------------------------------------ envio pelo domínio da loja (Brevo, plano grátis: 300 por dia)
   a chave fica só nas Propriedades do script (BREVO_KEY), colada pela dona. sem chave, sai pelo Gmail como antes. */
var RESEND_LIMITE = 300;
function remetente_() {
  var p = PropertiesService.getScriptProperties();
  return p.getProperty('BREVO_KEY') && p.getProperty('RESEND_DE') ? p.getProperty('RESEND_DE') : '';
}
function enviadosHoje_() {
  var p = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var v = String(p.getProperty('RESEND_DIA') || '').split('|');
  return v[0] === hoje ? +v[1] || 0 : 0;
}
function contarEnvio_() {
  var p = PropertiesService.getScriptProperties(), hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  p.setProperty('RESEND_DIA', hoje + '|' + (enviadosHoje_() + 1));
}
function cota_() { return remetente_() ? Math.max(0, RESEND_LIMITE - enviadosHoje_()) : MailApp.getRemainingDailyQuota(); }
function enviar_(o) {
  if (o.tipo && o.htmlBody) o.htmlBody = rastrear_(o);
  var de = remetente_();
  if (de) {
    var corpo = { sender: { name: o.name || 'Lolita Store', email: de }, to: [{ email: o.to }], subject: o.subject, htmlContent: o.htmlBody || ('<p>' + String(o.body || '').replace(/\n/g, '<br>') + '</p>'), headers: { 'X-Mailin-Track': '0' } };
    if (o.replyTo) corpo.replyTo = { email: o.replyTo };
    var r = UrlFetchApp.fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { 'api-key': PropertiesService.getScriptProperties().getProperty('BREVO_KEY'), accept: 'application/json' },
      payload: JSON.stringify(corpo)
    });
    var c = r.getResponseCode();
    if (c >= 200 && c < 300) { contarEnvio_(); return; }
    console.log('brevo ' + c + ': ' + r.getContentText().slice(0, 200));
    if (c === 429) throw new Error('limite do dia atingido');
  }
  MailApp.sendEmail(o);
}
/* rodar no editor depois de colar a chave: liga o remetente e manda um teste para as donas */
function ligarRemetente() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('BREVO_KEY')) throw new Error('cole a chave BREVO_KEY nas Propriedades do script primeiro');
  p.setProperty('RESEND_DE', 'contato@storelolita.com.br');
  donos_().forEach(function (em) { enviar_({ to: em, subject: 'Teste · e-mail saindo pelo site', htmlBody: '<p>Oi! Este e-mail saiu de <b>contato@storelolita.com.br</b>. Se chegou, está tudo certo.</p>', name: 'Lolita Store', replyTo: responderPara_() }); });
  console.log('remetente: ' + remetente_() + ' · enviados hoje: ' + enviadosHoje_());
}


/* ------------------------------------------------------------ relatório: quem recebeu, abriu, clicou e comprou */
var PAINEL_URL = 'https://painel.storelolita.com.br';
function rastrear_(o) {
  var id = Utilities.getUuid().replace(/-/g, '').slice(0, 14);
  var api = PropertiesService.getScriptProperties().getProperty('API') || ScriptApp.getService().getUrl();
  var html = String(o.htmlBody).replace(/href="(https?:\/\/[^"]+)"/g, function (m, u) {
    u = u.replace(/&amp;/g, '&');
    if (u.indexOf('sair=') > -1 || u.indexOf('script.google.com') > -1) return m;
    return 'href="' + PAINEL_URL + '/ir.html?e=' + id + '&u=' + encodeURIComponent(u) + '&s=' + assinatura_(id + '|' + u) + '"';
  });
  html += '<img src="' + api + '?ab=' + id + '" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px;opacity:0">';
  try { aba_('envios').appendRow([id, new Date().toISOString(), String(o.to).toLowerCase(), o.tipo, o.subject, '', 0, '', 0, '', '', '', '', '']); } catch (e) {}
  return html;
}
function marcarEnvio_(id, oque, link) {
  if (!/^[a-f0-9]{14}$/.test(String(id || ''))) return;
  var sh = aba_('envios'), r = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!r) return;
  var lin = r.getRow(), col = function (c) { return ABAS.envios.indexOf(c) + 1; }, agora = new Date().toISOString();
  if (oque === 'abriu') {
    if (!sh.getRange(lin, col('aberto_em')).getValue()) sh.getRange(lin, col('aberto_em')).setValue(agora);
    sh.getRange(lin, col('aberturas')).setValue((Number(sh.getRange(lin, col('aberturas')).getValue()) || 0) + 1);
  } else {
    if (!sh.getRange(lin, col('aberto_em')).getValue()) sh.getRange(lin, col('aberto_em')).setValue(agora);
    if (!sh.getRange(lin, col('clicou_em')).getValue()) { sh.getRange(lin, col('clicou_em')).setValue(agora); sh.getRange(lin, col('link')).setValue(String(link || '').slice(0, 300)); }
    sh.getRange(lin, col('cliques')).setValue((Number(sh.getRange(lin, col('cliques')).getValue()) || 0) + 1);
  }
}
function envios_() {
  var t = tabela_('envios'), por = {}, iE = t.col('email');
  t.vals.forEach(function (l) { var k = String(l[iE]).toLowerCase(); (por[k] = por[k] || []).push(l); });
  return { t: t, por: por };
}
function venda_(te, em, o) {
  var t = te.t, quando = new Date(o.created_at).getTime(), melhor = null, por = '';
  (te.por[em] || []).forEach(function (l) {
    if (l[t.col('comprou_em')] || String(l[t.col('tipo')]).indexOf('teste') === 0) return;
    var cl = l[t.col('clicou_em')] ? new Date(l[t.col('clicou_em')]).getTime() : 0, ab = l[t.col('aberto_em')] ? new Date(l[t.col('aberto_em')]).getTime() : 0;
    if (cl && cl <= quando && quando - cl <= 7 * 864e5) { if (!melhor || por !== 'clique' || cl > melhor.t) { melhor = { l: l, t: cl }; por = 'clique'; } }
    else if (!melhor && ab && ab <= quando && quando - ab <= 3 * 864e5) { melhor = { l: l, t: ab }; por = 'abertura'; }
  });
  if (!melhor) return;
  t.set(melhor.l, 'comprou_em', o.created_at); t.set(melhor.l, 'valor', Number(o.total) || 0); t.set(melhor.l, 'pedido', o.number || o.id); t.set(melhor.l, 'por', por);
}
var NOMES_TIPO = { carrinho1: 'Sacola abandonada · 1º lembrete', carrinho2: 'Sacola abandonada · 2º lembrete', carrinho3: 'Sacola abandonada · última chamada', obrigada: 'Obrigada pela compra', boasvindas: 'Boas-vindas', avaliacao: 'Pedir avaliação', recompra: 'Novidades para quem já comprou', volta: 'Sentimos sua falta' };
function relatorio_() {
  var desde = new Date(Date.now() - 90 * 864e5).toISOString(), g = {}, cli = {}, camp = {};
  ler_('campanhas').forEach(function (c) { camp['camp:' + c.id] = c; });
  ler_('envios').forEach(function (e) {
    if (String(e.data) < desde || !e.tipo) return;
    var k = String(e.tipo), x = g[k] = g[k] || { tipo: k, nome: camp[k] ? camp[k].assunto : (NOMES_TIPO[k] || k), campanha: !!camp[k], data: camp[k] ? camp[k].data : '', enviados: 0, abriram: 0, clicaram: 0, compraram: 0, valor: 0, ultimo: '' };
    x.enviados++; if (e.aberto_em) x.abriram++; if (e.clicou_em) x.clicaram++; if (e.comprou_em) { x.compraram++; x.valor += Number(e.valor) || 0; }
    if (String(e.data) > x.ultimo) x.ultimo = String(e.data);
    var c = cli[String(e.email)] = cli[String(e.email)] || { r: 0, a: 0, ult: '' }; c.r++; if (e.aberto_em) c.a++; if (String(e.data) > c.ult) c.ult = String(e.data);
  });
  var lista = Object.keys(g).map(function (k) { return g[k]; }).sort(function (a, b) { return b.valor - a.valor || b.enviados - a.enviados; });
  var tot = { enviados: 0, abriram: 0, clicaram: 0, compraram: 0, valor: 0 };
  lista.forEach(function (x) { Object.keys(tot).forEach(function (k) { tot[k] += x[k]; }); });
  var dormindo = Object.keys(cli).filter(function (em) { return cli[em].r >= 3 && !cli[em].a; }).length;
  var abrem = Object.keys(cli).filter(function (em) { return cli[em].a > 0; }).length;
  return { ok: true, total: tot, lista: lista, clientes: { recebem: Object.keys(cli).length, abrem: abrem, naoAbrem: dormindo } };
}
function relatorioLista_(tipo) {
  var desde = new Date(Date.now() - 90 * 864e5).toISOString(), nomes = {}, r = [];
  ler_('clientes').forEach(function (c) { nomes[String(c.email).toLowerCase()] = c.nome; });
  var envios = ler_('envios').filter(function (e) { return String(e.data) >= desde; });
  if (tipo === 'naoAbrem') {
    var m = {};
    envios.forEach(function (e) { var k = String(e.email); var x = m[k] = m[k] || { email: k, nome: nomes[k] || '', recebeu: 0, abriu: 0, ultimo: '' }; x.recebeu++; if (e.aberto_em) x.abriu++; if (String(e.data) > x.ultimo) x.ultimo = String(e.data); });
    r = Object.keys(m).map(function (k) { return m[k]; }).filter(function (x) { return x.recebeu >= 3 && !x.abriu; });
  } else {
    r = envios.filter(function (e) { return String(e.tipo) === String(tipo); }).map(function (e) {
      return { email: e.email, nome: nomes[String(e.email).toLowerCase()] || '', data: e.data, abriu: e.aberto_em || '', clicou: e.clicou_em || '', link: e.link || '', comprou: e.comprou_em || '', valor: Number(e.valor) || 0, pedido: e.pedido || '' };
    }).sort(function (a, b) { return (b.valor - a.valor) || ((b.clicou ? 1 : 0) - (a.clicou ? 1 : 0)) || ((b.abriu ? 1 : 0) - (a.abriu ? 1 : 0)) || String(b.data).localeCompare(String(a.data)); });
  }
  return { ok: true, tipo: tipo, lista: r.slice(0, 500) };
}


/* ------------------------------------------------------------ aviso para a dona: avaliação nova com botão "aprovar" */
function paraQuemAvisar_() {
  var l = String(PropertiesService.getScriptProperties().getProperty('EMAILS') || '').toLowerCase().split(/[,;\s]+/).concat(donos_());
  return l.filter(function (x, i) { return x && /@/.test(x) && l.indexOf(x) === i; });
}
function linkAprovar_(id) {
  var api = PropertiesService.getScriptProperties().getProperty('API') || ScriptApp.getService().getUrl();
  return api + '?aprovar=' + encodeURIComponent(id) + '&s=' + assinatura_('aprovar|' + id);
}
function avisarAvaliacao_(a) {
  var para = paraQuemAvisar_(); if (!para.length) return;
  var est = '★★★★★'.slice(0, a.nota) + '<span style="color:#e6e6e6">' + '★★★★★'.slice(a.nota) + '</span>';
  var painel = 'https://' + (dominio_() || 'painel.storelolita.com.br');
  var info = [];
  if (a.pedido) info.push('✓ Compra verificada · pedido #' + a.pedido);
  if (a.tamanho) info.push('Tamanho: ' + a.tamanho);
  if (a.fotos) info.push('Veio com ' + a.fotos + (a.fotos > 1 ? ' fotos' : ' foto') + ' (veja no painel)');
  var btn = function (txt, url, cheio) { return '<a href="' + url + '" style="display:inline-block;margin:4px;padding:13px 26px;border-radius:999px;font:700 14px Arial,sans-serif;text-decoration:none;' + (cheio ? 'background:#f49ec3;color:#111' : 'border:1px solid #ddd;color:#333') + '">' + txt + '</a>'; };
  var html = '<div style="background:#f5f5f6;padding:24px 12px;font-family:Arial,sans-serif"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">' +
    '<div style="height:5px;background:#f49ec3"></div><div style="padding:26px 26px 22px">' +
    '<p style="margin:0 0 4px;font-size:12px;letter-spacing:.12em;color:#c23f78;font-weight:700">AVALIAÇÃO NOVA PARA APROVAR</p>' +
    '<h1 style="margin:0 0 14px;font-size:20px;color:#111">' + esc_(a.nome) + ' avaliou ' + (a.peca ? esc_(a.peca) : 'a loja') + '</h1>' +
    '<p style="margin:0 0 8px;font-size:22px;color:#f49ec3;letter-spacing:2px">' + est + '</p>' +
    '<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#222;background:#fafafa;border-radius:10px;padding:14px 16px">“' + esc_(a.texto) + '”</p>' +
    (info.length ? '<p style="margin:0 0 18px;font-size:13px;color:#666;line-height:1.6">' + info.join('<br>') + '</p>' : '') +
    '<div style="text-align:center">' + btn('Aprovar e mostrar no site', linkAprovar_(a.id), true) + btn('Abrir o painel', painel, false) + '</div>' +
    (a.link ? '<p style="margin:16px 0 0;text-align:center;font-size:12px"><a href="' + a.link + '" style="color:#888">Ver a peça no site</a></p>' : '') +
    '</div></div><p style="text-align:center;font-size:11px;color:#999;margin:14px 0 0">Aviso do Painel Lolita · só você recebe</p></div>';
  try { MailApp.sendEmail({ to: para.join(','), subject: '⭐ Avaliação nova de ' + a.nome + ' · ' + a.nota + ' estrelas', htmlBody: html, body: a.nome + ' deu nota ' + a.nota + ': "' + a.texto + '"\n\nAprovar: ' + linkAprovar_(a.id), name: 'Painel Lolita' }); } catch (e) {}
}
function esc_(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
/* o link abre uma página com o botão: aprovar só acontece no clique (programas de e-mail que "abrem" links sozinhos não aprovam nada) */
function paginaAprovar_(id, sig) {
  if (!id || sig !== assinatura_('aprovar|' + id)) return pagina_('Link inválido', 'Abra o painel para aprovar.');
  var o = ler_('avaliacoes').filter(function (x) { return x.id === id; })[0];
  if (!o) return pagina_('Não achei esta avaliação', 'Ela pode ter sido excluída no painel.');
  if (o.status === 'aprovada') return pagina_('Já está no site', 'Esta avaliação já foi aprovada.');
  var t = HtmlService.createTemplate('<div style="font-family:Arial,sans-serif;text-align:center;padding:48px 20px;max-width:460px;margin:0 auto">' +
    '<h2 style="font-weight:700;margin:0 0 8px">Aprovar a avaliação de <?= nome ?>?</h2><p style="color:#f49ec3;font-size:22px;margin:0 0 8px"><?= est ?></p>' +
    '<p style="color:#333;line-height:1.5;background:#fafafa;border-radius:10px;padding:14px">“<?= texto ?>”</p>' +
    '<button id="b" style="margin-top:14px;padding:14px 30px;border:0;border-radius:999px;background:#f49ec3;font:700 15px Arial;cursor:pointer">Aprovar e mostrar no site</button>' +
    '<p id="m" style="color:#666;margin-top:16px"></p></div>' +
    '<script>document.getElementById("b").onclick=function(){var b=this;b.disabled=true;b.textContent="Aprovando…";google.script.run.withSuccessHandler(function(r){b.style.display="none";document.getElementById("m").textContent=r;}).withFailureHandler(function(){b.disabled=false;b.textContent="Tentar de novo";}).aprovarPeloEmail(<?= id ?>,<?= sig ?>);};</script>');
  t.nome = o.nome; t.texto = o.texto; t.est = '★★★★★'.slice(0, Number(o.nota) || 5); t.id = id; t.sig = sig;
  return t.evaluate().setTitle('Aprovar avaliação · Painel Lolita').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function aprovarPeloEmail(id, sig) {
  if (!id || sig !== assinatura_('aprovar|' + id)) throw new Error('link inválido');
  salvar_('avaliacoes', { id: id, status: 'aprovada' });
  return 'Pronto! A avaliação já está no site (aparece em alguns segundos).';
}
