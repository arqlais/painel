/* Painel Lolita Store · avaliações, perguntas, vídeos e banner "gire o look" do site */
(function () {
  'use strict';

  var LOJA = 'https://storelolita.com.br';
  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var API = '';
  var DEMO = /[?&]demo\b/.test(location.search);
  var S = { sessao: '', aba: 'inicio', filtro: { avaliacoes: 'pendente', perguntas: 'pendente' }, busca: '', av: [], pg: [], vd: [], look: null, ocultar: [] };

  /* ------------------------------------------------------------ utilidades */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function data(d) {
    if (!d) return '';
    var x = new Date(d); if (isNaN(x)) return '';
    var dias = Math.floor((Date.now() - x) / 864e5);
    if (dias < 1) return 'hoje';
    if (dias < 2) return 'ontem';
    if (dias < 7) return 'há ' + dias + ' dias';
    return x.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: dias > 300 ? 'numeric' : undefined }).replace('.', '');
  }
  function nomePeca(link, nome) {
    if (nome) return nome;
    var s = String(link || '').split('?')[0].replace(/\/+$/, '').split('/').pop() || '';
    return s.replace(/-/g, ' ').replace(/\bref\b\s*/, 'ref. ');
  }
  function estrelas(n) { n = Number(n) || 0; var s = ''; for (var i = 1; i <= 5; i++) s += i <= n ? '<i>★</i>' : '★'; return '<span class="estrelas" aria-label="' + n + ' de 5 estrelas">' + s + '</span>'; }
  function toast(msg, erro) {
    toastEl.textContent = msg; toastEl.className = 'toast on' + (erro ? ' erro' : '');
    clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.className = 'toast' + (erro ? ' erro' : ''); }, erro ? 4200 : 2600);
  }
  var IC = {
    inicio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z"/></svg>',
    avaliacoes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="m12 3.8 2.5 5.1 5.6.8-4 3.9 1 5.6-5.1-2.7-5 2.7 1-5.6-4.1-3.9 5.6-.8z"/></svg>',
    perguntas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M10 9.2a2 2 0 1 1 2.7 1.9c-.5.2-.7.6-.7 1.1M12 13.8v.1"/></svg>',
    videos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="m10.5 9.5 4 2.5-4 2.5z"/></svg>',
    look: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="3" y="5" width="5.2" height="14" rx="1"/><rect x="9.4" y="5" width="5.2" height="14" rx="1"/><rect x="15.8" y="5" width="5.2" height="14" rx="1"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h14"/></svg>',
    site: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16"/></svg>',
    sairIc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/></svg>',
    emails: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="m4 6.5 8 6.5 8-6.5"/></svg>',
    secoes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="4" y="4" width="16" height="4.5" rx="1"/><rect x="4" y="10" width="16" height="4.5" rx="1"/><rect x="4" y="16" width="10" height="4" rx="1"/></svg>',
    girar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/></svg>',
    espelhar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3v18M9 7 4 17h5zM15 7l5 10h-5z"/></svg>',
    mais: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    editar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    lixo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
    cima: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>',
    baixo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m10 6 6 6-6 6"/></svg>'
  };
  var ABAS = [['inicio', 'início'], ['avaliacoes', 'avaliações'], ['perguntas', 'perguntas'], ['videos', 'vídeos'], ['look', 'gire o look'], ['secoes', 'seções do site'], ['emails', 'e-mails']];

  /* ------------------------------------------------------------ conversa com o motor (Google) */
  function api(acao, dados) {
    var corpo = Object.assign({ acao: acao, sessao: S.sessao }, dados || {});
    if (DEMO) return demo(acao, corpo);
    return fetch(API, { method: 'POST', body: JSON.stringify(corpo), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (r.erro === 'sessao') { sair(true); throw new Error(r.msg); }
        if (!r.ok) throw new Error(r.erro || 'não deu certo, tente de novo.');
        return r;
      });
  }

  /* modo demonstração: tudo funciona, mas nada é salvo nem vai pro site */
  var DB = null;
  var AUTOS_DEMO = {
    carrinho1: { on: true, horas: 1, assunto: 'esqueceu algo? sua sacola está te esperando', texto: 'oi, {nome}! vimos que você deixou algumas peças na sacola. separamos tudo pra você, é só voltar e finalizar.', botao: 'finalizar minha compra', cupom: '' },
    carrinho2: { on: true, horas: 24, assunto: 'suas peças ainda estão aqui (mas por pouco tempo)', texto: 'oi, {nome}! as peças que você escolheu ainda estão na sua sacola, mas o estoque é pequeno. não deixa pra depois.', botao: 'voltar pra sacola', cupom: '' },
    boasvindas: { on: true, assunto: 'bem-vinda à lolita store', texto: 'oi, {nome}! que bom ter você com a gente. aqui você encontra as novidades da semana primeiro. dá uma olhada no que acabou de chegar.', botao: 'ver novidades', link: '', cupom: '' },
    avaliacao: { on: true, dias: 7, assunto: 'como ficou sua peça? conta pra gente', texto: 'oi, {nome}! esperamos que você esteja amando sua compra. sua opinião ajuda outras clientes a escolher: leva 1 minutinho e pode mandar foto também.' },
    volta: { on: false, dias: 60, assunto: 'sentimos sua falta, {nome}', texto: 'oi, {nome}! faz um tempinho que você não passa por aqui, e chegou muita coisa nova. separamos as novidades pra você.', botao: 'ver o que chegou', link: '', cupom: '' }
  };
  var EMAILS_PADRAO = { auto: true, dias: 7, assunto: 'como ficou sua peça? conta pra gente', texto: 'oi, {nome}! esperamos que você esteja amando sua compra. sua opinião ajuda outras clientes a escolher: leva 1 minutinho e pode mandar foto também.' };
  function demo(acao, b) {
    return new Promise(function (ok, falha) {
      setTimeout(function () {
        try {
          if (acao === 'pedirCodigo') return ok({ ok: true });
          if (acao === 'entrar') return ok({ ok: true, sessao: 'demo' });
          if (acao === 'listar') return ok({ ok: true, avaliacoes: DB.av, perguntas: DB.pg, videos: DB.vd, look: DB.look, ocultar: DB.ocultar, loja: true, emailsAuto: true });
          if (acao === 'salvarAuto') { DB.autos[b.chave] = b.config; return ok({ ok: true, automacoes: DB.autos }); }
          if (acao === 'testeAuto') return ok({ ok: true, msg: 'demonstração: no painel de verdade o teste chega no seu e-mail' });
          if (acao === 'emailsInfo') return ok({ ok: true, ligada: true, cota: 100, descadastros: 0, assinantes: 0, automacoes: DB.autos, resultados: {}, config: DB.emails || EMAILS_PADRAO, campanhas: [], pedidos: [{ numero: 1520, nome: 'exemplo', produto: 'vestido aurora tricot', enviado: '2026-12-10', avaliou: '2026-12-12' }, { numero: 1527, nome: 'exemplo 2', produto: 'body canelado', enviado: '2026-12-15', avaliou: '' }, { numero: 1533, nome: 'exemplo 3', produto: 'cropped linho', enviado: '', avaliou: '' }] });
          if (acao === 'salvarEmails') { DB.emails = b.config; return ok({ ok: true, config: DB.emails }); }
          if (acao === 'testeAvaliacao') return ok({ ok: true, msg: 'demonstração: no painel de verdade o teste chega no seu e-mail' });
          if (acao === 'contarClientes') return ok({ ok: true, ligada: true, total: 3 });
          if (acao === 'campanha') return ok({ ok: true, msg: b.teste ? 'demonstração: o teste chegaria no seu e-mail' : 'demonstração: nada foi enviado' });
          if (acao === 'salvarSecoes') { DB.ocultar = b.ocultar.slice(); return ok({ ok: true, ocultar: DB.ocultar }); }
          if (acao === 'salvarLook') { DB.look = JSON.parse(JSON.stringify(b.look)); return ok({ ok: true, look: DB.look }); }
          if (acao === 'salvar') {
            var lista = b.tipo === 'avaliacoes' ? DB.av : b.tipo === 'perguntas' ? DB.pg : DB.vd;
            var it = b.item.id ? lista.filter(function (x) { return x.id === b.item.id; })[0] : null;
            if (!it) { it = { id: 'd' + Date.now(), data: new Date().toISOString() }; if (b.tipo === 'videos') it.ordem = lista.length + 1; lista.unshift(it); }
            Object.keys(b.item).forEach(function (k) { if (k !== 'id') it[k] = b.item[k]; });
            if (b.tipo === 'perguntas' && it.resposta && it.status === 'pendente') it.status = 'respondida';
            if (b.tipo === 'avaliacoes' && it.status === 'aprovada' && it.foto_pendente) { it.foto = it.foto_pendente_url || ''; it.foto_pendente = ''; }
            return ok({ ok: true, item: it });
          }
          if (acao === 'excluir') {
            ['av', 'pg', 'vd'].forEach(function (k) { DB[k] = DB[k].filter(function (x) { return x.id !== b.id; }); });
            return ok({ ok: true });
          }
          if (acao === 'ordenar') { DB.vd.forEach(function (v) { v.ordem = b.ids.indexOf(v.id) + 1; }); return ok({ ok: true }); }
          if (acao === 'arquivo') return ok({ ok: true, url: b.dados });
          if (acao === 'verFoto') { var a = DB.av.filter(function (x) { return x.id === b.id; })[0]; return ok({ ok: true, foto: a && a.foto_pendente_url, fotos: a && a.foto_pendente_url ? [a.foto_pendente_url] : [] }); }
          if (acao === 'produtos') {
            var q = String(b.q || '').toLowerCase();
            var todos = DB.av.map(function (x) { return x.produto_link; }).filter(Boolean);
            var unicos = todos.filter(function (x, i) { return todos.indexOf(x) === i; });
            return ok({ ok: true, lista: unicos.map(function (l) { return { link: l, nome: nomePeca(l) }; }).filter(function (p) { return p.nome.indexOf(q) > -1; }).slice(0, 8) });
          }
          if (acao === 'responderEmail') return ok({ ok: true });
          ok({ ok: true });
        } catch (e) { falha(e); }
      }, acao === 'arquivo' ? 900 : 260);
    });
  }
  function montarDemo(dados) {
    var av = (dados.avaliacoes || []).map(function (o) { return { id: o.id, status: 'aprovada', data: '2026-11-20', nome: o.nome, email: '', nota: o.nota, texto: o.texto, produto_nome: '', produto_link: o.produto, tamanho: o.tamanho, foto: o.foto, home: o.home === false ? 'não' : 'sim' }; });
    var hoje = new Date();
    av.unshift(
      { id: 'ex1', status: 'pendente', data: hoje.toISOString(), nome: 'exemplo · cliente', email: 'cliente@exemplo.com', nota: 5, texto: 'exemplo de avaliação nova esperando sua aprovação. no painel de verdade aqui aparecem as avaliações que as clientes mandam pelo site.', produto_nome: 'vestido aurora tricot modal vermelho', produto_link: LOJA + '/produtos/vestido-aurora-tricot-modal-vermelho-ref-1409/', tamanho: 'único', foto: '', home: 'sim', foto_pendente: 'x', foto_pendente_url: 'videos/ursinho-rosa.jpg' },
      { id: 'ex2', status: 'pendente', data: new Date(hoje - 864e5).toISOString(), nome: 'exemplo · outra cliente', email: 'outra@exemplo.com', nota: 4, texto: 'outro exemplo: aprove, recuse ou edite antes de publicar.', produto_nome: '', produto_link: LOJA + '/produtos/vestido-aurora-tricot-modal-vermelho-ref-1409/', tamanho: 'p', foto: '', home: 'sim' }
    );
    DB = { autos: JSON.parse(JSON.stringify(AUTOS_DEMO)), 
      av: av,
      pg: [
        { id: 'exp1', status: 'pendente', data: hoje.toISOString(), nome: 'exemplo · cliente', email: 'cliente@exemplo.com', produto_nome: 'vestido aurora tricot modal vermelho', produto_link: LOJA + '/produtos/vestido-aurora-tricot-modal-vermelho-ref-1409/', pergunta: 'exemplo de pergunta: serve em quem veste 40?', resposta: '', todas: 'não' },
        { id: 'exp2', status: 'respondida', data: '2026-12-01', nome: '', email: '', produto_nome: '', produto_link: '', pergunta: 'exemplo de pergunta frequente: qual o prazo de envio?', resposta: 'exemplo de resposta que aparece em todas as peças.', todas: 'sim' }
      ],
      vd: (dados.videos || []).map(function (v, i) { return Object.assign({ ativo: 'sim', ordem: i + 1 }, v); }),
      look: dados.look || null,
      ocultar: dados.ocultar || []
    };
  }

  /* ------------------------------------------------------------ início */
  function iniciar() {
    fetch('dados.json?v=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (dados) {
        API = dados.api || '';
        if (!API) DEMO = true;
        if (DEMO) { montarDemo(dados); document.body.classList.add('tem-demo'); var d = document.createElement('div'); d.className = 'demo'; d.textContent = 'demonstração · nada aqui é salvo'; document.body.appendChild(d); }
        S.sessao = DEMO ? (/[?&]login\b/.test(location.search) ? '' : 'demo') : (localStorage.getItem('lo-painel') || '');
        app.classList.remove('is-loading');
        if (S.sessao) carregar(); else telaLogin();
      });
  }

  function telaLogin(msg, email) {
    var passo2 = !!email;
    app.innerHTML =
      '<main class="login"><div class="login-box">' +
      '<img src="assets/logo.png" alt="lolita store">' +
      '<p class="sub">painel da loja</p>' +
      '<form id="f-login" novalidate>' +
      (passo2
        ? '<p class="login-txt">mandamos um código de 6 números para<br><b>' + esc(email) + '</b></p>' +
          '<label class="campo"><span>código</span><input name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required class="codigo"></label>'
        : '<label class="campo"><span>seu e-mail</span><input type="email" name="email" autocomplete="email" required value="' + esc(localStorage.getItem('lo-painel-email') || '') + '"></label>') +
      '<p class="erro">' + esc(msg || '') + '</p>' +
      '<button class="btn rosa grande" type="submit">' + (passo2 ? 'entrar' : 'receber código') + '</button>' +
      (passo2 ? '<button class="link" type="button" data-voltar>usar outro e-mail ou pedir de novo</button>' : '<p class="login-nota">sem senha: a gente manda um código pro seu e-mail.<br>olhe também a caixa de spam.</p>') +
      '</form></div></main>';
    var form = $('#f-login');
    var campo = $('input', form); if (campo) campo.focus();
    if (passo2) $('[data-voltar]', form).addEventListener('click', function () { telaLogin(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = $('[type=submit]', form);
      if (!passo2) {
        var em = form.email.value.trim().toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { $('.erro', form).textContent = 'confira o e-mail.'; return; }
        btn.disabled = true; btn.textContent = 'enviando…';
        api('pedirCodigo', { email: em }).then(function () { localStorage.setItem('lo-painel-email', em); telaLogin('', em); })
          .catch(function (err) { telaLogin(err.message); });
      } else {
        var cod = form.codigo.value.replace(/\D/g, '');
        if (cod.length !== 6) { $('.erro', form).textContent = 'o código tem 6 números.'; return; }
        btn.disabled = true; btn.textContent = 'entrando…';
        api('entrar', { email: email, codigo: cod }).then(function (r) {
          S.sessao = r.sessao;
          localStorage.setItem('lo-painel', r.sessao);
          carregar();
        }).catch(function (err) { telaLogin(err.message, email); });
      }
    });
  }

  function sair(expirou) {
    if (!expirou && !DEMO) api('sair').catch(function () {});
    localStorage.removeItem('lo-painel');
    S.sessao = '';
    telaLogin(expirou ? 'sua sessão expirou, entre de novo.' : '');
  }

  function carregar() {
    app.classList.add('is-loading'); app.innerHTML = '';
    api('listar').then(function (r) {
      S.av = r.avaliacoes || []; S.pg = r.perguntas || []; S.vd = r.videos || []; S.look = r.look || null; S.ocultar = r.ocultar || []; S.loja = !!r.loja; S.emailsAuto = r.emailsAuto !== false;
      /* sem nada esperando aprovação: abre mostrando o que já está no site (senão parece que não tem nenhuma) */
      if (!S.filtroEscolhido) {
        if (!S.av.some(function (x) { return x.status === 'pendente'; })) S.filtro.avaliacoes = 'aprovada';
        if (!S.pg.some(function (x) { return x.status === 'pendente'; })) S.filtro.perguntas = 'respondida';
      }
      app.classList.remove('is-loading');
      desenhar();
    }).catch(function (e) { app.classList.remove('is-loading'); if (S.sessao) telaLogin(e.message); });
  }

  /* ------------------------------------------------------------ estrutura */
  function contagem() {
    return {
      avaliacoes: S.av.filter(function (x) { return x.status === 'pendente'; }).length,
      perguntas: S.pg.filter(function (x) { return x.status === 'pendente'; }).length
    };
  }

  function desenhar() {
    var n = contagem();
    var nav = function (cls) {
      return ABAS.map(function (a) {
        var k = n[a[0]];
        return '<button type="button" data-aba="' + a[0] + '" class="' + (S.aba === a[0] ? 'ativo' : '') + '">' + IC[a[0]] + '<span>' + a[1] + '</span>' + (k ? '<span class="num">' + k + '</span>' : '') + '</button>';
      }).join('');
    };
    var PRINC = ['inicio', 'avaliacoes', 'perguntas', 'emails'];
    var navCel = function () {
      var maisOn = PRINC.indexOf(S.aba) < 0, nMais = 0;
      ABAS.forEach(function (a) { if (PRINC.indexOf(a[0]) < 0) nMais += n[a[0]] || 0; });
      return ABAS.filter(function (a) { return PRINC.indexOf(a[0]) > -1; }).map(function (a) {
        var k = n[a[0]];
        return '<button type="button" data-aba="' + a[0] + '" class="' + (S.aba === a[0] ? 'ativo' : '') + '">' + IC[a[0]] + '<span>' + a[1] + '</span>' + (k ? '<span class="num">' + k + '</span>' : '') + '</button>';
      }).join('') + '<button type="button" data-mais class="' + (maisOn ? 'ativo' : '') + '">' + IC.mais + '<span>' + (maisOn ? ABAS.filter(function (a) { return a[0] === S.aba; })[0][1] : 'mais') + '</span>' + (nMais ? '<span class="num">' + nMais + '</span>' : '') + '</button>';
    };
    app.innerHTML =
      '<div class="casca">' +
      '<aside class="menu"><div class="menu-logo"><img src="assets/logo.png" alt="lolita store"><small>painel da loja</small></div>' +
      '<nav>' + nav() + '</nav>' +
      '<div class="menu-pe"><a href="' + LOJA + '" target="_blank" rel="noopener">ver o site ↗</a><button class="link" type="button" data-sair>sair</button></div></aside>' +
      '<div><header class="barra-mobile"><img src="assets/logo.png" alt="lolita store"><span><a href="' + LOJA + '" target="_blank" rel="noopener">ver o site ↗</a> &nbsp; <button class="link" type="button" data-sair>sair</button></span></header>' +
      '<main class="conteudo" id="conteudo"></main></div>' +
      '<nav class="abas-mobile">' + navCel() + '</nav>' +
      '</div>';
    $$('[data-aba]').forEach(function (b) { b.addEventListener('click', function () { S.aba = b.dataset.aba; S.busca = ''; desenhar(); window.scrollTo(0, 0); }); });
    $$('[data-sair]').forEach(function (b) { b.addEventListener('click', function () { sair(); }); });
    var bm = $('[data-mais]');
    if (bm) bm.addEventListener('click', function () {
      var f = document.createElement('div'); f.className = 'folha-fundo';
      f.innerHTML = '<div class="folha" role="dialog" aria-label="mais opções"><span class="folha-puxador"></span>' +
        ABAS.filter(function (a) { return PRINC.indexOf(a[0]) < 0; }).map(function (a) {
          return '<button type="button" data-ir-aba="' + a[0] + '" class="' + (S.aba === a[0] ? 'ativo' : '') + '">' + IC[a[0]] + '<span>' + a[1] + '</span>' + (n[a[0]] ? '<span class="num">' + n[a[0]] + '</span>' : '') + '</button>';
        }).join('') + '<a href="' + LOJA + '" target="_blank" rel="noopener">' + IC.site + '<span>ver o site</span></a><button type="button" data-sair-f>' + IC.sairIc + '<span>sair do painel</span></button></div>';
      document.body.appendChild(f);
      f.addEventListener('click', function (e) {
        var x = e.target.closest('[data-ir-aba]');
        if (x) { S.aba = x.dataset.irAba; f.remove(); desenhar(); window.scrollTo(0, 0); return; }
        if (e.target.closest('[data-sair-f]')) { f.remove(); sair(); return; }
        if (e.target === f) f.remove();
      });
    });
    clearInterval(desenhar.t);
    ({ inicio: verInicio, avaliacoes: verAvaliacoes, perguntas: verPerguntas, videos: verVideos, look: verLook, secoes: verSecoes, emails: verEmails })[S.aba]($('#conteudo'));
  }

  function topo(titulo, sub, botao) {
    return '<div class="topo"><div><h1>' + titulo + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (botao || '') + '</div>';
  }

  /* ------------------------------------------------------------ tela: início */
  function verInicio(el) {
    var n = contagem();
    var noAr = S.vd.filter(function (v) { return v.ativo !== 'não'; }).length;
    var hora = new Date().getHours();
    var oi = hora < 12 ? 'bom dia' : hora < 18 ? 'boa tarde' : 'boa noite';
    var pend = S.av.filter(function (x) { return x.status === 'pendente'; }).map(function (x) { return { t: 'avaliacoes', o: x }; })
      .concat(S.pg.filter(function (x) { return x.status === 'pendente'; }).map(function (x) { return { t: 'perguntas', o: x }; }))
      .sort(function (a, b) { return new Date(b.o.data) - new Date(a.o.data); }).slice(0, 6);
    var guiaVisto = false; try { guiaVisto = localStorage.getItem('lo-painel-guia') === '1'; } catch (e) {}
    var GUIA = [['avaliacoes', 'avaliações', 'chegam do site. você aprova e elas aparecem na peça.'], ['perguntas', 'perguntas', 'clientes perguntam, você responde, a resposta vai pro site e pro e-mail dela.'],
      ['videos', 'vídeos', 'suba o vídeo do celular. o painel deixa leve sozinho.'], ['look', 'gire o look', 'escolha as fotos e o banner que troca de foto aparece no site.'],
      ['secoes', 'seções do site', 'esconda ou mostre partes da página inicial.'], ['emails', 'e-mails', 'pedido de avaliação automático e e-mails de novidades.']];
    var st = function (ok, sim, nao, ir) { return '<li class="' + (ok ? 'ok' : 'atencao') + '"' + (ir ? ' data-ir="' + ir + '"' : '') + '><i>' + (ok ? '✓' : '!') + '</i>' + (ok ? sim : nao) + '</li>'; };
    el.innerHTML = topo(oi, 'o que precisa da sua atenção hoje') +
      (guiaVisto ? '' : '<div class="guia"><div class="guia-topo"><b>primeira vez aqui? é bem simples:</b><button type="button" class="link" data-fechar-guia>entendi, fechar</button></div><ul>' +
        GUIA.map(function (x) { return '<li><button type="button" data-ir="' + x[0] + '"><span class="ic">' + IC[x[0]] + '</span><b>' + x[1] + '</b><small>' + x[2] + '</small></button></li>'; }).join('') +
        '</ul><p>tudo que você salva aqui aparece no site em segundos. não precisa mexer na nuvemshop.</p></div>') +
      '<ul class="status-loja">' + st(true, 'painel ligado ao site', '', '') + st(S.loja, 'ligado aos pedidos da nuvemshop', 'ainda não ligado aos pedidos da nuvemshop (fale com a laís)', '') +
        st(S.loja && S.emailsAuto, 'pedido de avaliação sai sozinho', 'pedido de avaliação automático desligado', 'emails') + '</ul>' +
      '<div class="numeros">' +
      '<button class="numero' + (n.avaliacoes ? ' alerta' : '') + '" data-ir="avaliacoes"><b>' + n.avaliacoes + '</b><span>avaliações para aprovar</span></button>' +
      '<button class="numero' + (n.perguntas ? ' alerta' : '') + '" data-ir="perguntas"><b>' + n.perguntas + '</b><span>perguntas sem resposta</span></button>' +
      '<button class="numero" data-ir="videos"><b>' + noAr + '</b><span>vídeos no site</span></button>' +
      '</div>' +
      '<p class="secao-titulo">chegou agora</p>' +
      (pend.length ? '<div class="lista">' + pend.map(function (p) {
        var o = p.o;
        return '<div class="cartao pendente"><div class="cartao-topo"><span class="selo pendente">' + (p.t === 'avaliacoes' ? 'avaliação' : 'pergunta') + '</span><b>' + esc(o.nome || 'cliente') + '</b>' + (p.t === 'avaliacoes' ? estrelas(o.nota) : '') + '<span class="data">' + data(o.data) + '</span></div>' +
          '<p class="texto">' + esc(p.t === 'avaliacoes' ? o.texto : o.pergunta) + '</p>' +
          '<div class="acoes"><button class="btn rosa" data-ir="' + p.t + '">' + (p.t === 'avaliacoes' ? 'ver e aprovar' : 'responder') + '</button></div></div>';
      }).join('') + '</div>' : '<div class="vazio"><b>tudo em dia</b>nenhuma avaliação ou pergunta esperando por você.</div>');
    $$('[data-ir]', el).forEach(function (b) { b.addEventListener('click', function () { S.aba = b.dataset.ir; desenhar(); window.scrollTo(0, 0); }); });
    var fg = $('[data-fechar-guia]', el);
    if (fg) fg.addEventListener('click', function () { try { localStorage.setItem('lo-painel-guia', '1'); } catch (e) {} verInicio(el); });
  }

  /* ------------------------------------------------------------ tela: avaliações */
  function filtros(tipo, opcoes) {
    return '<div class="filtros">' + opcoes.map(function (o) {
      return '<button type="button" data-filtro="' + o[0] + '" class="' + (S.filtro[tipo] === o[0] ? 'ativo' : '') + '">' + o[1] + ' (' + o[2] + ')</button>';
    }).join('') + '<label class="busca"><span class="sr">buscar</span><input type="search" placeholder="buscar" value="' + esc(S.busca) + '"></label></div>';
  }
  function ligarFiltros(el, tipo, redesenhar) {
    $$('[data-filtro]', el).forEach(function (b) { b.addEventListener('click', function () { S.filtroEscolhido = true; S.filtro[tipo] = b.dataset.filtro; redesenhar(el); }); });
    var busca = $('.busca input', el);
    busca.addEventListener('input', function () {
      S.busca = busca.value; var pos = busca.selectionStart;
      redesenhar(el);
      var nova = $('.busca input', el); nova.focus(); nova.setSelectionRange(pos, pos);
    });
  }
  function bate(o, campos) {
    if (!S.busca) return true;
    var q = S.busca.toLowerCase();
    return campos.some(function (c) { return String(o[c] || '').toLowerCase().indexOf(q) > -1; });
  }

  function verAvaliacoes(el) {
    var c = function (s) { return S.av.filter(function (x) { return x.status === s; }).length; };
    var lista = S.av.filter(function (x) { return x.status === S.filtro.avaliacoes && bate(x, ['nome', 'texto', 'produto_link', 'produto_nome']); });
    el.innerHTML = topo('avaliações', 'o que você aprova aparece no site: na página da peça e no carrossel da home.', '<button class="btn" type="button" data-nova>' + IC.mais.replace('<svg', '<svg width="14" height="14"') + 'adicionar avaliação</button>') +
      filtros('avaliacoes', [['pendente', 'para aprovar', c('pendente')], ['aprovada', 'no site', c('aprovada')], ['recusada', 'recusadas', c('recusada')]]) +
      (lista.length ? '<div class="lista">' + lista.map(cartaoAvaliacao).join('') + '</div>' :
        '<div class="vazio"><b>' + (S.filtro.avaliacoes === 'pendente' ? 'nenhuma avaliação esperando' : 'nada por aqui') + '</b>' + (S.filtro.avaliacoes === 'pendente' ? 'quando uma cliente avaliar uma peça no site, ela aparece aqui.' : '') + '</div>');
    ligarFiltros(el, 'avaliacoes', verAvaliacoes);
    $('[data-nova]', el).addEventListener('click', function () { editarAvaliacao({ status: 'aprovada', nota: 5, home: 'sim' }); });
    $$('.cartao[data-id]', el).forEach(function (card) {
      var o = S.av.filter(function (x) { return x.id === card.dataset.id; })[0];
      card.addEventListener('click', function (e) {
        var b = e.target.closest('[data-acao]'); if (!b) return;
        var a = b.dataset.acao;
        if (a === 'aprovar') salvar('avaliacoes', { id: o.id, status: 'aprovada' }, 'avaliação publicada no site');
        if (a === 'recusar') salvar('avaliacoes', { id: o.id, status: 'recusada' }, 'avaliação recusada');
        if (a === 'voltar') salvar('avaliacoes', { id: o.id, status: 'pendente' }, 'avaliação tirada do site');
        if (a === 'editar') editarAvaliacao(o);
        if (a === 'excluir') excluir('avaliacoes', o.id, 'excluir esta avaliação para sempre?');
        if (a === 'foto') verFoto(o, +b.dataset.k || 0);
      });
      var home = $('[data-home]', card);
      if (home) home.addEventListener('change', function () { salvar('avaliacoes', { id: o.id, home: home.checked ? 'sim' : 'não' }, home.checked ? 'vai aparecer na home' : 'saiu da home'); });
      if (o.foto_pendente && !o.foto) carregarFotoPendente(o, card);
    });
  }

  function cartaoAvaliacao(o) {
    var urls = String(o.foto || '').split(/\s+/).filter(Boolean), pend = o.foto ? [] : String(o.foto_pendente || '').split(',').filter(Boolean);
    var foto = urls.length || pend.length ? '<div class="fotos-mini">' + urls.map(function (u, k) { return '<img class="foto-mini" data-acao="foto" data-k="' + k + '" src="' + esc(u) + '" alt="foto da cliente" loading="lazy">'; }).join('') +
      pend.map(function (u, k) { return '<img class="foto-mini" data-acao="foto" data-k="' + k + '" data-pend alt="foto da cliente">'; }).join('') + '</div>' : '';
    return '<article class="cartao' + (o.status === 'pendente' ? ' pendente' : '') + '" data-id="' + esc(o.id) + '">' +
      '<div class="cartao-topo">' + estrelas(o.nota) + '<b>' + esc(o.nome || 'cliente') + '</b><span class="data">' + data(o.data) + '</span>' +
      (o.status === 'aprovada' ? '<span class="selo ok">no site</span>' : o.status === 'recusada' ? '<span class="selo nao">recusada</span>' : '<span class="selo pendente">para aprovar</span>') + '</div>' +
      '<div class="cartao-corpo">' + foto + '<div>' +
      '<p class="texto">' + esc(o.texto) + '</p>' +
      '<div class="meta">' + (o.produto_link ? '<a class="peca" href="' + esc(o.produto_link) + '" target="_blank" rel="noopener">peça: ' + esc(nomePeca(o.produto_link, o.produto_nome)) + ' ↗</a>' : '<span>sem peça (só na home)</span>') +
      (o.verificada === 'sim' ? '<span class="verif">✓ compra verificada' + (o.pedido ? ' · pedido #' + esc(o.pedido) : '') + '</span>' : '') + (o.tamanho ? '<span>tamanho: ' + esc(o.tamanho) + '</span>' : '') + (o.caimento ? '<span>caimento: ficou ' + esc(o.caimento) + '</span>' : '') + (o.email ? '<span>' + esc(o.email) + '</span>' : '') + '</div>' +
      '</div></div>' +
      '<div class="acoes">' +
      (o.status === 'pendente' ? '<button class="btn rosa" data-acao="aprovar">aprovar</button><button class="btn leve" data-acao="recusar">recusar</button>' : '') +
      (o.status === 'aprovada' ? '<button class="btn leve" data-acao="voltar">tirar do site</button>' : '') +
      (o.status === 'recusada' ? '<button class="btn leve" data-acao="aprovar">aprovar mesmo assim</button>' : '') +
      '<span class="dir">' + (o.status === 'aprovada' ? '<label class="chave"><input type="checkbox" data-home' + (o.home !== 'não' ? ' checked' : '') + '> na home</label>' : '') +
      '<button class="icone" data-acao="editar" title="editar" aria-label="editar">' + IC.editar + '</button>' +
      '<button class="icone" data-acao="excluir" title="excluir" aria-label="excluir">' + IC.lixo + '</button></span>' +
      '</div></article>';
  }

  var fotosCache = {};
  function carregarFotoPendente(o, card) {
    var imgs = $$('img[data-pend]', card); if (!imgs.length) return;
    var pinta = function (l) { imgs.forEach(function (im, k) { if (l[k]) im.src = l[k]; else im.style.display = 'none'; }); };
    if (fotosCache[o.id]) { pinta(fotosCache[o.id]); return; }
    api('verFoto', { id: o.id }).then(function (r) { var l = r.fotos || (r.foto ? [r.foto] : []); fotosCache[o.id] = l; pinta(l); }).catch(function () {});
  }
  function verFoto(o, k) {
    var l = o.foto ? String(o.foto).split(/\s+/).filter(Boolean) : (fotosCache[o.id] || []);
    var src = l[k || 0]; if (!src) return;
    var z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = '<img src="' + esc(src) + '" alt="foto da cliente">';
    z.addEventListener('click', function () { z.remove(); }); document.body.appendChild(z);
  }

  /* ------------------------------------------------------------ tela: perguntas */
  function verPerguntas(el) {
    var c = function (f) { return S.pg.filter(f).length; };
    var fPend = function (x) { return x.status === 'pendente'; };
    var fResp = function (x) { return x.status !== 'pendente' && x.status !== 'recusada' && x.todas !== 'sim'; };
    var fTodas = function (x) { return x.todas === 'sim' && x.status !== 'pendente'; };
    var fRec = function (x) { return x.status === 'recusada'; };
    var mapa = { pendente: fPend, respondida: fResp, todas: fTodas, recusada: fRec };
    var lista = S.pg.filter(mapa[S.filtro.perguntas] || fPend).filter(function (x) { return bate(x, ['nome', 'pergunta', 'resposta', 'produto_link']); });
    el.innerHTML = topo('perguntas', 'a resposta aparece na página da peça. as "frequentes" aparecem em todas as peças.', '<button class="btn" type="button" data-nova>' + IC.mais.replace('<svg', '<svg width="14" height="14"') + 'pergunta frequente</button>') +
      filtros('perguntas', [['pendente', 'sem resposta', c(fPend)], ['respondida', 'respondidas', c(fResp)], ['todas', 'frequentes', c(fTodas)], ['recusada', 'escondidas', c(fRec)]]) +
      (lista.length ? '<div class="lista">' + lista.map(cartaoPergunta).join('') + '</div>' :
        '<div class="vazio"><b>' + (S.filtro.perguntas === 'pendente' ? 'nenhuma pergunta esperando' : 'nada por aqui') + '</b>' + (S.filtro.perguntas === 'pendente' ? 'quando uma cliente perguntar algo no site, aparece aqui.' : '') + '</div>');
    ligarFiltros(el, 'perguntas', verPerguntas);
    $('[data-nova]', el).addEventListener('click', function () { editarPergunta({ status: 'respondida', todas: 'sim' }); });
    $$('.cartao[data-id]', el).forEach(function (card) {
      var o = S.pg.filter(function (x) { return x.id === card.dataset.id; })[0];
      card.addEventListener('click', function (e) {
        var b = e.target.closest('[data-acao]'); if (!b) return;
        var a = b.dataset.acao;
        if (a === 'responder') {
          var txt = $('textarea', card).value.trim();
          if (!txt) { toast('escreva a resposta primeiro', true); return; }
          var avisar = $('input[data-avisar]', card);
          salvar('perguntas', { id: o.id, resposta: txt, status: 'respondida' }, 'resposta publicada na peça').then(function () {
            if (avisar && avisar.checked && o.email) api('responderEmail', { id: o.id }).then(function () { toast('resposta publicada e enviada pro e-mail da cliente'); }).catch(function (er) { toast(er.message, true); });
          });
        }
        if (a === 'esconder') salvar('perguntas', { id: o.id, status: 'recusada' }, 'pergunta escondida');
        if (a === 'mostrar') salvar('perguntas', { id: o.id, status: o.resposta ? 'respondida' : 'pendente' }, 'pergunta de volta');
        if (a === 'editar') editarPergunta(o);
        if (a === 'excluir') excluir('perguntas', o.id, 'excluir esta pergunta para sempre?');
      });
    });
  }

  function cartaoPergunta(o) {
    var pend = o.status === 'pendente';
    return '<article class="cartao' + (pend ? ' pendente' : '') + '" data-id="' + esc(o.id) + '">' +
      '<div class="cartao-topo"><b>' + esc(o.nome || (o.todas === 'sim' ? 'pergunta frequente' : 'cliente')) + '</b><span class="data">' + data(o.data) + '</span>' +
      (o.todas === 'sim' ? '<span class="selo">em todas as peças</span>' : '') + (o.status === 'recusada' ? '<span class="selo nao">escondida</span>' : '') + '</div>' +
      '<p class="texto">' + esc(o.pergunta) + '</p>' +
      '<div class="meta">' + (o.todas !== 'sim' && o.produto_link ? '<a class="peca" href="' + esc(o.produto_link) + '" target="_blank" rel="noopener">peça: ' + esc(nomePeca(o.produto_link, o.produto_nome)) + ' ↗</a>' : '') + (o.email ? '<span>' + esc(o.email) + '</span>' : '') + '</div>' +
      (pend ?
        '<div class="responder"><label class="campo"><span>sua resposta</span><textarea placeholder="escreva a resposta que vai aparecer no site"></textarea></label>' +
        '<div class="acoes"><button class="btn rosa" data-acao="responder">publicar resposta</button>' + (o.email ? '<label class="check"><input type="checkbox" data-avisar checked> avisar a cliente por e-mail</label>' : '') +
        '<span class="dir"><button class="btn leve" data-acao="esconder">não publicar</button><button class="icone" data-acao="excluir" title="excluir" aria-label="excluir">' + IC.lixo + '</button></span></div></div>'
        :
        (o.resposta ? '<div class="resposta"><small>resposta da loja</small>' + esc(o.resposta) + '</div>' : '') +
        '<div class="acoes">' + (o.status === 'recusada' ? '<button class="btn leve" data-acao="mostrar">mostrar de novo</button>' : '<button class="btn leve" data-acao="esconder">esconder do site</button>') +
        '<span class="dir"><button class="icone" data-acao="editar" title="editar" aria-label="editar">' + IC.editar + '</button><button class="icone" data-acao="excluir" title="excluir" aria-label="excluir">' + IC.lixo + '</button></span></div>') +
      '</article>';
  }

  /* ------------------------------------------------------------ tela: vídeos */
  function verVideos(el) {
    var lista = S.vd.slice().sort(function (a, b) { return (Number(a.ordem) || 99) - (Number(b.ordem) || 99); });
    el.innerHTML = topo('vídeos', 'o carrossel de vídeos da home. mude a ordem com as setas.', '<button class="btn" type="button" data-novo>' + IC.mais.replace('<svg', '<svg width="14" height="14"') + 'novo vídeo</button>') +
      (lista.length ? '<div class="videos">' + lista.map(function (v, i) {
        var midia = v.video ? '<video src="' + esc(v.video) + '"' + (v.capa ? ' poster="' + esc(v.capa) + '"' : '') + ' muted loop playsinline preload="metadata"></video>' : (v.capa ? '<img src="' + esc(v.capa) + '" alt="" loading="lazy">' : '');
        return '<div class="video' + (v.ativo === 'não' ? ' desligado' : '') + '" data-id="' + esc(v.id) + '"><div class="video-midia">' + midia + '<span class="ordem">' + (i + 1) + '</span></div>' +
          '<div class="video-info"><b>' + esc(v.titulo || 'sem título') + '</b>' + (v.link ? '<a href="' + esc(v.link) + '" target="_blank" rel="noopener">' + esc(nomePeca(v.link)) + '</a>' : '') +
          '<label class="chave"><input type="checkbox" data-ativo' + (v.ativo !== 'não' ? ' checked' : '') + '> no site</label>' +
          '<div class="acoes"><button class="icone" data-acao="cima" title="mover para a esquerda" aria-label="subir">' + IC.cima + '</button><button class="icone" data-acao="baixo" title="mover para a direita" aria-label="descer">' + IC.baixo + '</button>' +
          '<button class="icone" data-acao="editar" title="editar" aria-label="editar">' + IC.editar + '</button><button class="icone" data-acao="excluir" title="excluir" aria-label="excluir">' + IC.lixo + '</button></div></div></div>';
      }).join('') + '</div>' : '<div class="vazio"><b>nenhum vídeo no painel ainda</b>enquanto não tiver vídeo aqui, o site continua mostrando os vídeos atuais.</div>');
    $('[data-novo]', el).addEventListener('click', function () { editarVideo({ ativo: 'sim', cta: 'ver a peça' }); });
    $$('.video video', el).forEach(function (v) { v.parentNode.addEventListener('mouseenter', function () { v.play().catch(function () {}); }); v.parentNode.addEventListener('mouseleave', function () { v.pause(); }); });
    $$('.video[data-id]', el).forEach(function (card) {
      var o = S.vd.filter(function (x) { return x.id === card.dataset.id; })[0];
      $('[data-ativo]', card).addEventListener('change', function (e) { salvar('videos', { id: o.id, ativo: e.target.checked ? 'sim' : 'não' }, e.target.checked ? 'vídeo no site' : 'vídeo escondido'); });
      card.addEventListener('click', function (e) {
        var b = e.target.closest('[data-acao]'); if (!b) return;
        var a = b.dataset.acao;
        if (a === 'editar') editarVideo(o);
        if (a === 'excluir') excluir('videos', o.id, 'excluir este vídeo do carrossel?');
        if (a === 'cima' || a === 'baixo') {
          var ids = lista.map(function (x) { return x.id; });
          var i = ids.indexOf(o.id), j = a === 'cima' ? i - 1 : i + 1;
          if (j < 0 || j >= ids.length) return;
          ids.splice(j, 0, ids.splice(i, 1)[0]);
          ids.forEach(function (id, k) { S.vd.filter(function (x) { return x.id === id; })[0].ordem = k + 1; });
          verVideos(el);
          api('ordenar', { ids: ids }).then(function () { toast('ordem salva'); }).catch(function (er) { toast(er.message, true); });
        }
      });
    });
  }

  /* ------------------------------------------------------------ salvar / excluir */
  function lista(tipo) { return tipo === 'avaliacoes' ? S.av : tipo === 'perguntas' ? S.pg : S.vd; }
  function salvar(tipo, item, msg) {
    return api('salvar', { tipo: tipo, item: item }).then(function (r) {
      var l = lista(tipo);
      var i = -1; l.forEach(function (x, k) { if (x.id === r.item.id) i = k; });
      if (i > -1) l[i] = Object.assign(l[i], r.item); else l.unshift(r.item);
      desenhar();
      toast(msg || 'salvo');
      return r;
    }).catch(function (e) { toast(e.message, true); throw e; });
  }
  function excluir(tipo, id, pergunta) {
    if (!confirm(pergunta)) return;
    api('excluir', { tipo: tipo, id: id }).then(function () {
      var l = lista(tipo); var i = -1; l.forEach(function (x, k) { if (x.id === id) i = k; }); if (i > -1) l.splice(i, 1);
      desenhar(); toast('excluído');
    }).catch(function (e) { toast(e.message, true); });
  }

  /* ------------------------------------------------------------ janelas de edição */
  function janela(html, aoMontar, aoFechar) {
    var f = document.createElement('div'); f.className = 'fundo-janela';
    f.innerHTML = '<form class="janela" novalidate>' + html + '</form>';
    document.body.appendChild(f);
    var fechar = function () { f.remove(); document.removeEventListener('keydown', esc_); if (aoFechar) aoFechar(); };
    var esc_ = function (e) { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', esc_);
    f.addEventListener('mousedown', function (e) { if (e.target === f) fechar(); });
    $$('[data-fechar]', f).forEach(function (b) { b.addEventListener('click', fechar); });
    aoMontar($('form', f), fechar);
    var primeiro = $('input:not([type=hidden]):not([type=range]):not([type=file]), textarea', f); if (primeiro && window.innerWidth > 860) primeiro.focus();
  }

  function campoProduto(link, nome, rotulo) {
    return '<div class="campo produtos-busca"><span>' + (rotulo || 'peça') + '</span><input type="search" data-prod-busca placeholder="digite o nome da peça para buscar" autocomplete="off">' +
      '<input type="hidden" name="produto_link" value="' + esc(link || '') + '"><input type="hidden" name="produto_nome" value="' + esc(nome || '') + '">' +
      '<div class="produtos-lista" hidden></div><div class="escolhido">' + (link ? 'escolhida: <a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(nomePeca(link, nome)) + '</a> <button type="button" class="link" data-tirar>tirar</button>' : '<small>nenhuma peça escolhida</small>') + '</div></div>';
  }
  function ligarProduto(form) {
    var busca = $('[data-prod-busca]', form); if (!busca) return;
    var box = $('.produtos-lista', form), t = 0;
    var escolhido = $('.escolhido', form);
    var pintar = function () {
      var l = form.produto_link.value, n = form.produto_nome.value;
      escolhido.innerHTML = l ? 'escolhida: <a href="' + esc(l) + '" target="_blank" rel="noopener">' + esc(nomePeca(l, n)) + '</a> <button type="button" class="link" data-tirar>tirar</button>' : '<small>nenhuma peça escolhida</small>';
    };
    escolhido.addEventListener('click', function (e) { if (e.target.closest('[data-tirar]')) { form.produto_link.value = ''; form.produto_nome.value = ''; pintar(); } });
    busca.addEventListener('input', function () {
      clearTimeout(t);
      var q = busca.value.trim();
      if (/^https?:\/\//.test(q)) { box.hidden = true; return; }
      if (q.length < 2) { box.hidden = true; return; }
      t = setTimeout(function () {
        box.hidden = false; box.innerHTML = '<p>buscando…</p>';
        api('produtos', { q: q }).then(function (r) {
          box.innerHTML = r.lista.length ? r.lista.map(function (p) { return '<button type="button" data-link="' + esc(p.link) + '" data-nome="' + esc(p.nome) + '">' + (p.foto ? '<img src="' + esc(p.foto) + '" alt="">' : '') + '<span>' + esc(p.nome) + '</span></button>'; }).join('') : '<p>nenhuma peça encontrada. você também pode colar o link da peça.</p>';
        }).catch(function () { box.innerHTML = '<p>não consegui buscar agora. cole o link da peça.</p>'; });
      }, 350);
    });
    busca.addEventListener('change', function () {
      var q = busca.value.trim();
      if (q.indexOf(LOJA + '/produtos/') === 0) { form.produto_link.value = q.split('?')[0]; form.produto_nome.value = ''; busca.value = ''; pintar(); }
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-link]'); if (!b) return;
      form.produto_link.value = b.dataset.link; form.produto_nome.value = b.dataset.nome; busca.value = ''; box.hidden = true; pintar();
    });
  }

  function editarAvaliacao(o) {
    var nova = !o.id;
    janela('<h2>' + (nova ? 'adicionar avaliação' : 'editar avaliação') + '</h2>' +
      (nova ? '<p class="aviso">use para avaliações reais que chegaram por whatsapp, instagram ou direct.</p>' : '') +
      '<div class="campo"><span>nota</span><div class="notas">' + [1, 2, 3, 4, 5].map(function (i) { return '<button type="button" data-nota="' + i + '" class="' + (i <= (o.nota || 5) ? 'on' : '') + '" aria-label="' + i + ' estrelas">★</button>'; }).join('') + '</div><input type="hidden" name="nota" value="' + (o.nota || 5) + '"></div>' +
      '<div class="linha2"><label class="campo"><span>nome da cliente</span><input name="nome" value="' + esc(o.nome || '') + '" required maxlength="60"></label>' +
      '<label class="campo"><span>tamanho que comprou</span><input name="tamanho" value="' + esc(o.tamanho || '') + '" maxlength="20" placeholder="opcional"></label></div>' +
      '<label class="campo"><span>avaliação</span><textarea name="texto" required maxlength="1200">' + esc(o.texto || '') + '</textarea></label>' +
      campoProduto(o.produto_link, o.produto_nome, 'peça avaliada (opcional)') +
      '<div class="campo"><span>' + (String(o.foto || '').split(/\s+/).filter(Boolean).length > 1 ? 'fotos da cliente (trocar substitui todas)' : 'foto da cliente (opcional)') + '</span><div class="envio">' + (o.foto ? '<img src="' + esc(String(o.foto).split(/\s+/)[0]) + '" alt="">' : '<span class="vazio-mini">+</span>') +
      '<div><input type="file" accept="image/*" data-arquivo><input type="hidden" name="foto" value="' + esc(o.foto || '') + '"><small>a foto é reduzida automaticamente</small></div></div></div>' +
      '<label class="chave"><input type="checkbox" name="home"' + (o.home !== 'não' ? ' checked' : '') + '> mostrar também no carrossel da home</label>' +
      '<div class="rodape"><button type="button" class="btn leve" data-fechar>cancelar</button><button type="submit" class="btn rosa">' + (nova ? 'publicar avaliação' : 'salvar') + '</button></div>',
      function (form, fechar) {
        ligarProduto(form);
        $$('[data-nota]', form).forEach(function (b) { b.addEventListener('click', function () { var n = +b.dataset.nota; form.nota.value = n; $$('[data-nota]', form).forEach(function (x) { x.classList.toggle('on', +x.dataset.nota <= n); }); }); });
        ligarEnvio(form, 'foto');
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!form.nome.value.trim() || !form.texto.value.trim()) { toast('preencha nome e avaliação', true); return; }
          var item = { id: o.id, nome: form.nome.value.trim(), nota: +form.nota.value, texto: form.texto.value.trim(), tamanho: form.tamanho.value.trim(), produto_link: form.produto_link.value, produto_nome: form.produto_nome.value, foto: form.foto.value, home: form.home.checked ? 'sim' : 'não' };
          if (nova) item.status = 'aprovada';
          var btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'salvando…';
          salvar('avaliacoes', item, nova ? 'avaliação publicada no site' : 'avaliação salva').then(fechar).catch(function () { btn.disabled = false; btn.textContent = 'salvar'; });
        });
      });
  }

  function editarPergunta(o) {
    var nova = !o.id;
    janela('<h2>' + (nova ? 'pergunta frequente' : 'editar pergunta') + '</h2>' +
      (nova ? '<p class="aviso">uma dúvida comum (envio, troca, tamanhos…) com a resposta da loja.</p>' : '') +
      '<label class="campo"><span>pergunta</span><textarea name="pergunta" required maxlength="800">' + esc(o.pergunta || '') + '</textarea></label>' +
      '<label class="campo"><span>resposta da loja</span><textarea name="resposta" required maxlength="1500">' + esc(o.resposta || '') + '</textarea></label>' +
      '<label class="chave"><input type="checkbox" name="todas"' + (o.todas === 'sim' ? ' checked' : '') + '> mostrar em todas as peças</label>' +
      '<div data-so-peca' + (o.todas === 'sim' ? ' hidden' : '') + '>' + campoProduto(o.produto_link, o.produto_nome) + '</div>' +
      '<div class="rodape"><button type="button" class="btn leve" data-fechar>cancelar</button><button type="submit" class="btn rosa">' + (nova ? 'publicar' : 'salvar') + '</button></div>',
      function (form, fechar) {
        ligarProduto(form);
        form.todas.addEventListener('change', function () { $('[data-so-peca]', form).hidden = form.todas.checked; });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!form.pergunta.value.trim() || !form.resposta.value.trim()) { toast('preencha a pergunta e a resposta', true); return; }
          if (!form.todas.checked && !form.produto_link.value) { toast('escolha a peça ou marque "todas as peças"', true); return; }
          var item = { id: o.id, pergunta: form.pergunta.value.trim(), resposta: form.resposta.value.trim(), todas: form.todas.checked ? 'sim' : 'não', produto_link: form.produto_link.value, produto_nome: form.produto_nome.value };
          if (nova || o.status === 'pendente') item.status = 'respondida';
          var btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'salvando…';
          salvar('perguntas', item, 'pergunta publicada').then(fechar).catch(function () { btn.disabled = false; btn.textContent = 'salvar'; });
        });
      });
  }

  function editarVideo(o) {
    var nova = !o.id;
    janela('<h2>' + (nova ? 'novo vídeo' : 'editar vídeo') + '</h2>' +
      '<p class="aviso">vídeo em pé (formato reels), de qualquer tamanho: o painel deixa leve sozinho. ele toca sem som no carrossel da home.</p>' +
      '<div class="campo"><span>vídeo</span><div class="envio">' + (o.video ? '<video src="' + esc(o.video) + '" muted playsinline></video>' : '<span class="vazio-mini">▶</span>') +
      '<div><input type="file" accept="video/*" data-arquivo-video><input type="hidden" name="video" value="' + esc(o.video || '') + '"><small>ou cole o link de um .mp4:</small><input class="campo-link" type="url" data-link-video placeholder="https://…" value="' + esc(o.video || '') + '" style="border:1px solid var(--linha);border-radius:8px;padding:8px 10px"></div></div></div>' +
      '<div class="campo"><span>capa (opcional)</span><div class="envio">' + (o.capa ? '<img src="' + esc(o.capa) + '" alt="">' : '<span class="vazio-mini">+</span>') +
      '<div><input type="file" accept="image/*" data-arquivo><input type="hidden" name="foto" value="' + esc(o.capa || '') + '"><small>se não escolher, o painel usa o começo do vídeo</small></div></div></div>' +
      '<div class="linha2"><label class="campo"><span>nome que aparece</span><input name="titulo" value="' + esc(o.titulo || '') + '" maxlength="60" placeholder="ex.: tricot ursinho rosa"></label>' +
      '<label class="campo"><span>texto do botão</span><input name="cta" value="' + esc(o.cta || 'ver a peça') + '" maxlength="30"></label></div>' +
      campoProduto(o.link, '', 'leva para a peça (ou cole o link de uma categoria)') +
      '<label class="chave"><input type="checkbox" name="ativo"' + (o.ativo !== 'não' ? ' checked' : '') + '> mostrar no site</label>' +
      '<div class="rodape"><button type="button" class="btn leve" data-fechar>cancelar</button><button type="submit" class="btn rosa">' + (nova ? 'adicionar' : 'salvar') + '</button></div>',
      function (form, fechar) {
        ligarProduto(form);
        var busca = $('[data-prod-busca]', form);
        busca.addEventListener('change', function () {
          var q = busca.value.trim();
          if (q.indexOf(LOJA + '/') === 0) { form.produto_link.value = q.split('?')[0]; busca.value = ''; busca.dispatchEvent(new Event('input')); $('.escolhido', form).innerHTML = 'escolhida: <a href="' + esc(form.produto_link.value) + '" target="_blank" rel="noopener">' + esc(nomePeca(form.produto_link.value)) + '</a>'; }
        });
        ligarEnvio(form, 'foto', 9 / 16);
        var linkV = $('[data-link-video]', form);
        linkV.addEventListener('change', function () { form.video.value = linkV.value.trim(); });
        var arqV = $('[data-arquivo-video]', form);
        arqV.addEventListener('change', function () {
          var f = arqV.files[0]; if (!f) return;
          var caixa = arqV.closest('.envio');
          var info = $('div', caixa);
          var aviso = document.createElement('p'); aviso.className = 'preparo'; info.appendChild(aviso);
          var btnS = $('[type=submit]', form); btnS.disabled = true;
          prepararVideo(f, function (pct, txt) { aviso.innerHTML = '<span>' + txt + '</span><span class="progresso"><i style="width:' + Math.round(pct * 100) + '%"></i></span>'; }).then(function (pv) {
            var v = $('video, .vazio-mini', caixa); var nv = document.createElement('video'); nv.src = URL.createObjectURL(pv.blob); nv.muted = true; nv.playsInline = true; nv.loop = true; nv.autoplay = true; v.replaceWith(nv);
            var caixaCapa = $('[data-arquivo]', form).closest('.envio');
            var capaPronta = form.foto.value || !pv.capa ? Promise.resolve() : subir('capa.jpg', pv.capa).then(function (u) {
              form.foto.value = u; var pi = $('img, .vazio-mini', caixaCapa); var im = document.createElement('img'); im.src = pv.capa; pi.replaceWith(im);
            }).catch(function () {});
            return capaPronta.then(function () { return subir(pv.nome, pv.dataUrl); });
          }).then(function (url) { form.video.value = url; linkV.value = url; aviso.remove(); toast('vídeo pronto'); })
            .catch(function (e) { aviso.remove(); toast(e.message || 'não deu pra preparar o vídeo', true); })
            .then(function () { btnS.disabled = false; arqV.value = ''; });
        });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          if (!form.video.value && !form.foto.value) { toast('envie um vídeo (ou pelo menos uma capa)', true); return; }
          if ($('.progresso', form)) { toast('espere o envio terminar', true); return; }
          var item = { id: o.id, titulo: form.titulo.value.trim(), cta: form.cta.value.trim() || 'ver a peça', link: form.produto_link.value, video: form.video.value, capa: form.foto.value, ativo: form.ativo.checked ? 'sim' : 'não' };
          var btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'salvando…';
          salvar('videos', item, nova ? 'vídeo adicionado' : 'vídeo salvo').then(fechar).catch(function () { btn.disabled = false; btn.textContent = 'salvar'; });
        });
      });
  }

  /* ------------------------------------------------------------ envio de fotos e vídeos */
  function ligarEnvio(form, campo, proporcao) {
    var inp = $('[data-arquivo]', form); if (!inp) return;
    inp.addEventListener('change', function () {
      var f = inp.files[0]; if (!f) return;
      var caixa = inp.closest('.envio');
      inp.value = '';
      editorFoto(f, { proporcao: proporcao }).then(function (dataUrl) {
        if (!dataUrl) throw new Error('');
        var prev = $('img, .vazio-mini', caixa); var im = document.createElement('img'); im.src = dataUrl; prev.replaceWith(im);
        return enviarArquivo({ name: f.name.replace(/\.\w+$/, '') + '.jpg', dataUrl: dataUrl }, caixa);
      }).then(function (url) { form[campo].value = url; }).catch(function (e) { if (e.message) toast(e.message, true); });
    });
  }
  function reduzirFoto(file) {
    return new Promise(function (ok, falha) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1400, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = function () { falha(new Error('esse arquivo não é uma foto')); };
      img.src = url;
    });
  }
  function lerArquivo(f) {
    return new Promise(function (ok, falha) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = falha; r.readAsDataURL(f); });
  }
  function enviarArquivo(f, caixa) {
    var barra = document.createElement('div'); barra.className = 'progresso'; barra.innerHTML = '<i></i>';
    var info = $('div', caixa); info.appendChild(barra);
    var pegar = f.dataUrl ? Promise.resolve(f.dataUrl) : lerArquivo(f);
    return pegar.then(function (dataUrl) { return api('arquivo', { nome: f.name, dados: dataUrl }); })
      .then(function (r) { barra.remove(); toast('arquivo enviado'); return r.url; })
      .catch(function (e) { barra.remove(); toast(e.message || 'não deu pra enviar', true); throw e; });
  }

  /* ------------------------------------------------------------ tela: seções do site */
  var SECOES = [
    ['announcement', 'faixa de aviso do topo', 'a frase fininha bem no alto do site'],
    ['slider_1', 'banner principal', 'as fotos grandes do começo da página'],
    ['featured-categories_1796990703575', 'categorias', 'os ícones de cropped, body, vestidos…'],
    ['lolita_marquee_1', 'faixa rosa que passa', '"novidades toda semana | desconto no pix…"'],
    ['products_2', 'primeira vitrine de peças', 'a fileira de produtos logo depois da faixa'],
    ['lolita_countdown', 'promoções', 'a fileira de peças em promoção com o preço animado'],
    ['lolita_reels', 'vídeos', 'o carrossel de vídeos (aba vídeos)'],
    ['lolita_banners', 'banners das coleções', 'os banners grandes de cada coleção'],
    ['icon-text_1796990082466', 'vantagens da loja', 'frete, pix, troca fácil…'],
    ['lolita_look_1', 'gire o look', 'o banner com fotos que trocam (aba gire o look)'],
    ['lolita_posts', 'as lolis amam', 'as fotos das clientes / do instagram'],
    ['new_4', 'novidades', 'a vitrine de peças novas'],
    ['lolita_reviews', 'avaliações da home', 'o carrossel "o que elas dizem"']
  ];
  function verSecoes(el) {
    el.innerHTML = topo('seções do site', 'ligue ou desligue cada parte da página inicial. muda no site em cerca de 1 minuto.') +
      '<div class="secoes">' + SECOES.map(function (s) {
        var on = S.ocultar.indexOf(s[0]) < 0;
        return '<label class="secao' + (on ? '' : ' desligada') + '"><span><b>' + esc(s[1]) + '</b><small>' + esc(s[2]) + '</small></span>' +
          '<span class="chave"><input type="checkbox" data-sec="' + esc(s[0]) + '"' + (on ? ' checked' : '') + '><em>' + (on ? 'aparece' : 'escondida') + '</em></span></label>';
      }).join('') + '</div>';
    $$('[data-sec]', el).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var id = inp.dataset.sec, antes = S.ocultar.slice(), ligou = inp.checked;
        S.ocultar = S.ocultar.filter(function (x) { return x !== id; });
        if (!ligou) S.ocultar.push(id);
        verSecoes(el);
        api('salvarSecoes', { ocultar: S.ocultar }).then(function (r) { S.ocultar = r.ocultar; toast(ligou ? 'seção aparecendo no site' : 'seção escondida do site'); })
          .catch(function (er) { S.ocultar = antes; verSecoes(el); toast(er.message, true); });
      });
    });
  }

  /* ------------------------------------------------------------ tela: e-mails */
  var AUTOS = [
    ['carrinho1', 'carrinho abandonado', 'a cliente colocou peças na sacola e não finalizou. ela recebe as peças com foto e um botão que volta direto pra sacola.', 'horas', [1, 2, 3, 6], 'depois que ela sai do site'],
    ['carrinho2', 'carrinho abandonado · 2º lembrete', 'se ela ainda não comprou, um segundo lembrete. bom lugar para um cupom.', 'horas', [12, 24, 48, 72], 'depois que ela sai do site'],
    ['boasvindas', 'boas-vindas', 'para quem acabou de se cadastrar na loja e aceitou receber novidades.', '', [], 'assim que ela se cadastra'],
    ['avaliacao', 'pedir avaliação', 'depois que o pedido chega, ela recebe um botão para avaliar cada peça, com foto. a avaliação ganha o selo compra verificada.', 'dias', [3, 5, 7, 10, 14], 'depois do envio do pedido'],
    ['volta', 'sentimos sua falta', 'para quem comprou uma vez e sumiu. traz a cliente de volta com as novidades.', 'dias', [30, 45, 60, 90, 120], 'sem comprar']
  ];
  var EM = { sub: 'auto' };
  function previaEmail(assunto, corpoHtml) {
    return '<div class="email-previa"><div class="email-assunto"><small>assunto</small>' + assunto + '</div><div class="email-folha"><img src="assets/logo.png" alt="lolita store">' + corpoHtml + '</div></div>';
  }
  var tNome = function (s) { return esc(s || '').replace(/\{nome\}/g, 'ana').replace(/\n/g, '<br>'); };
  function corpoAuto(k, a) {
    var cupom = a.cupom ? '<div class="email-cupom"><small>use o cupom</small><b>' + esc(a.cupom) + '</b></div>' : '';
    var btn = '<p class="centro"><span class="email-btn">' + tNome(a.botao || 'avaliar ★★★★★') + '</span></p>';
    if (k === 'avaliacao') return '<p>' + tNome(a.texto) + '</p><div class="email-item"><span class="email-foto"></span><div>vestido aurora tricot<br><span class="email-btn">avaliar ★★★★★</span></div></div>';
    if (k === 'carrinho1' || k === 'carrinho2') return '<p>' + tNome(a.texto) + '</p><div class="email-item"><span class="email-foto"></span><div>vestido aurora tricot</div><b>R$ 129,90</b></div>' + cupom + btn;
    return '<p>' + tNome(a.texto) + '</p>' + cupom + btn;
  }
  function quando(def, a) {
    if (!def[3]) return def[5];
    var n = a[def[3]];
    return n + ' ' + (def[3] === 'horas' ? (n === 1 ? 'hora' : 'horas') : 'dias') + ' ' + def[5];
  }
  function verEmails(el) {
    el.innerHTML = topo('e-mails', 'tudo sai sozinho. você só liga, desliga e muda o texto se quiser.') + '<p class="carregando">carregando…</p>';
    api('emailsInfo', {}).then(function (r) { S.em = r; montaEmails(el); }).catch(function (er) { el.innerHTML = topo('e-mails', '') + '<p class="aviso">' + esc(er.message) + '</p>'; });
  }
  function montaEmails(el) {
    var r = S.em, A = r.automacoes, R = r.resultados || {};
    var real = function (v) { return 'R$ ' + Number(v || 0).toFixed(2).replace('.', ','); };
    el.innerHTML = topo('e-mails', 'tudo sai sozinho. você só liga, desliga e muda o texto se quiser.') +
      (r.ligada ? '' : '<p class="aviso">a loja ainda não está ligada aos pedidos da nuvemshop. até ligar, nenhum e-mail sai sozinho.</p>') +
      '<p class="secao-titulo">últimos 30 dias</p><div class="numeros numeros-4">' +
      '<div class="numero"><b>' + (R.recuperados || 0) + '</b><span>voltaram e compraram depois do lembrete' + (R.valor ? ' · ' + real(R.valor) : '') + '</span></div>' +
      '<div class="numero"><b>' + (R.carrinhos || 0) + '</b><span>lembretes de carrinho</span></div>' +
      '<div class="numero"><b>' + (R.avaliaram || 0) + '<small>/' + (R.pedidosAval || 0) + '</small></b><span>avaliaram pelo e-mail</span></div>' +
      '<div class="numero"><b>' + (r.assinantes || 0) + '</b><span>clientes que aceitam novidades</span></div></div>' +
      '<div class="seg" role="tablist"><button type="button" data-sub="auto" class="' + (EM.sub === 'auto' ? 'ativo' : '') + '">automáticos</button><button type="button" data-sub="camp" class="' + (EM.sub === 'camp' ? 'ativo' : '') + '">campanha</button></div>' +
      '<div class="em-corpo"></div>';
    $$('[data-sub]', el).forEach(function (b) { b.addEventListener('click', function () { EM.sub = b.dataset.sub; montaEmails(el); }); });
    var corpo = $('.em-corpo', el);
    if (EM.sub === 'auto') montaAutos(corpo, A, el); else montaCampanha(corpo, r, el);
  }
  function montaAutos(corpo, A, el) {
    corpo.innerHTML = '<div class="autos">' + AUTOS.map(function (d) {
      var a = A[d[0]];
      return '<div class="auto' + (a.on ? '' : ' desligado') + '"><div class="auto-txt"><b>' + d[1] + '</b><small>' + d[2] + '</small><span class="auto-quando">' + (a.on ? 'sai ' + quando(d, a) : 'desligado') + (a.cupom ? ' · cupom ' + esc(a.cupom) : '') + '</span></div>' +
        '<label class="chave"><input type="checkbox" data-on="' + d[0] + '"' + (a.on ? ' checked' : '') + '><em>' + (a.on ? 'ligado' : 'desligado') + '</em></label>' +
        '<button type="button" class="btn leve auto-editar" data-editar="' + d[0] + '">editar e ver como fica</button></div>';
    }).join('') + '</div>' +
      '<p class="sub nota-rodape">todo e-mail tem o link "não quero mais receber". quem clica não recebe mais nada.</p>';
    $$('[data-on]', corpo).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var k = inp.dataset.on, v = JSON.parse(JSON.stringify(A[k])); v.on = inp.checked;
        api('salvarAuto', { chave: k, config: v }).then(function (x) { S.em.automacoes = x.automacoes; montaEmails(el); toast(inp.checked ? 'ligado: sai sozinho' : 'desligado'); })
          .catch(function (er) { toast(er.message, true); montaEmails(el); });
      });
    });
    $$('[data-editar]', corpo).forEach(function (b) { b.addEventListener('click', function () { editarAuto(b.dataset.editar, A, el); }); });
  }
  function editarAuto(k, A, el) {
    var d = AUTOS.filter(function (x) { return x[0] === k; })[0], a = A[k];
    var campo = function (nome, rot, v, extra) { return '<label class="campo"><span>' + rot + '</span><input name="' + nome + '" value="' + esc(v || '') + '"' + (extra || '') + '></label>'; };
    janela('<h2>' + d[1] + '</h2><p class="sub">' + d[2] + '</p>' +
      '<div class="ed-auto"><div class="ed-auto-campos">' +
      (d[3] ? '<label class="campo"><span>quando sai</span><select name="n">' + d[4].map(function (n) { return '<option value="' + n + '"' + (n === +a[d[3]] ? ' selected' : '') + '>' + n + ' ' + (d[3] === 'horas' ? (n === 1 ? 'hora' : 'horas') : 'dias') + ' ' + d[5] + '</option>'; }).join('') + '</select></label>' : '') +
      campo('assunto', 'assunto', a.assunto, ' maxlength="120"') +
      '<label class="campo"><span>texto <small>({nome} vira o nome da cliente)</small></span><textarea name="texto" rows="5" maxlength="1500">' + esc(a.texto) + '</textarea></label>' +
      (a.botao !== undefined ? campo('botao', 'texto do botão', a.botao, ' maxlength="40"') : '') +
      (a.cupom !== undefined ? campo('cupom', 'cupom (opcional)', a.cupom, ' maxlength="30" placeholder="ex.: VOLTA10" style="text-transform:uppercase"') + '<small class="dica">crie o cupom antes na nuvemshop (descontos → cupons). deixe vazio se não quiser dar desconto.</small>' : '') +
      (a.link !== undefined ? campo('link', 'link do botão (opcional)', a.link, ' placeholder="' + LOJA + '/"') : '') +
      '</div><div class="ed-auto-previa"></div></div>' +
      '<div class="rodape"><button type="button" class="btn leve" data-fechar>cancelar</button><button type="button" class="btn leve" data-teste>mandar teste pra mim</button><button type="submit" class="btn rosa">salvar</button></div>',
      function (f, fecha) {
        var ler = function () {
          var v = { on: a.on, assunto: f.assunto.value.trim(), texto: f.texto.value.trim() };
          if (d[3]) v[d[3]] = +f.n.value;
          if (f.botao) v.botao = f.botao.value.trim();
          if (f.cupom) v.cupom = f.cupom.value.trim().toUpperCase();
          if (f.link) v.link = f.link.value.trim();
          return v;
        };
        var pv = function () { var v = ler(); $('.ed-auto-previa', f).innerHTML = previaEmail(tNome(v.assunto), corpoAuto(k, v)); };
        f.addEventListener('input', pv); f.addEventListener('change', pv); pv();
        var salvar = function () { return api('salvarAuto', { chave: k, config: ler() }).then(function (x) { S.em.automacoes = x.automacoes; return x; }); };
        $('[data-teste]', f).addEventListener('click', function () {
          var b = this; b.disabled = true; b.textContent = 'enviando…';
          salvar().then(function () { return api('testeAuto', { chave: k }); }).then(function (x) { toast(x.msg); })
            .catch(function (er) { toast(er.message, true); }).then(function () { b.disabled = false; b.textContent = 'mandar teste pra mim'; });
        });
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          salvar().then(function () { fecha(); montaEmails(el); toast('salvo'); }).catch(function (er) { toast(er.message, true); });
        });
      });
  }
  function montaCampanha(corpo, r, el) {
    var camp = { imagem: '' };
    corpo.innerHTML = '<p class="sub">um e-mail de novidades, promoção ou coleção nova. vai só para as ' + (r.assinantes || 'clientes') + ' clientes que aceitaram receber novidades. sai sozinho, cerca de 90 por dia.</p>' +
      '<form id="f-camp" class="form-emails">' +
      '<label class="campo"><span>assunto</span><input name="assunto" maxlength="120" placeholder="ex.: chegou coleção nova"></label>' +
      '<div class="campo"><span>imagem (opcional)</span><div class="envio-camp"><button class="btn leve" type="button" data-img>escolher imagem</button><input type="file" accept="image/*" hidden><span class="nome-img"></span></div></div>' +
      '<label class="campo"><span>título</span><input name="titulo" maxlength="120" placeholder="ex.: novidades da semana"></label>' +
      '<label class="campo"><span>texto <small>({nome} vira o nome da cliente)</small></span><textarea name="texto" rows="5" maxlength="3000"></textarea></label>' +
      '<label class="campo"><span>cupom (opcional)</span><input name="cupom" maxlength="30" placeholder="crie antes na nuvemshop" style="text-transform:uppercase"></label>' +
      '<div class="duas"><label class="campo"><span>texto do botão</span><input name="botao" maxlength="40" value="ver no site"></label>' +
      '<label class="campo"><span>link do botão</span><input name="link" value="' + LOJA + '/"></label></div>' +
      '<p class="secao-titulo">como vai ficar</p><div class="prev-camp"></div>' +
      '<div class="acoes"><button class="btn leve" type="button" data-teste-camp>mandar teste pra mim</button><button class="btn rosa" type="submit">enviar para as clientes</button></div></form>' +
      (r.campanhas.length ? '<p class="secao-titulo">já enviadas</p><ul class="lista-pedidos">' + r.campanhas.map(function (k) {
        return '<li><b>' + data(k.data) + '</b><span>' + esc(k.assunto) + '</span><span class="selo' + (+k.enviados >= +k.total ? ' ok' : '') + '">' + k.enviados + ' de ' + k.total + '</span></li>';
      }).join('') + '</ul>' : '');
    var fc = $('#f-camp', corpo);
    function pCamp() {
      var cupom = fc.cupom.value.trim() ? '<div class="email-cupom"><small>use o cupom</small><b>' + esc(fc.cupom.value.trim().toUpperCase()) + '</b></div>' : '';
      $('.prev-camp', corpo).innerHTML = previaEmail(tNome(fc.assunto.value || '(sem assunto)'), (camp.imagem ? '<img class="email-img" src="' + esc(camp.imagem) + '" alt="">' : '') +
        (fc.titulo.value ? '<h4>' + tNome(fc.titulo.value) + '</h4>' : '') + '<p>' + (tNome(fc.texto.value) || '<i>escreva o texto…</i>') + '</p>' + cupom +
        (fc.link.value ? '<p class="centro"><span class="email-btn">' + esc(fc.botao.value || 'ver no site') + '</span></p>' : ''));
    }
    fc.addEventListener('input', pCamp); pCamp();
    var inpImg = $('.envio-camp input', corpo);
    $('[data-img]', corpo).addEventListener('click', function () { inpImg.click(); });
    inpImg.addEventListener('change', function () {
      var f = inpImg.files[0]; if (!f) return;
      editorFoto(f, {}).then(function (url) {
        if (!url) return;
        $('.nome-img', corpo).textContent = 'enviando…';
        return subir('campanha-' + Date.now() + '.jpg', url).then(function (u) { camp.imagem = u; $('.nome-img', corpo).textContent = 'imagem pronta ✓'; pCamp(); });
      }).catch(function (er) { toast(er.message, true); });
      inpImg.value = '';
    });
    var dadosCamp = function () {
      var t = fc.texto.value.trim(), cp = fc.cupom.value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      return { assunto: fc.assunto.value.trim(), titulo: fc.titulo.value.trim(), texto: t + (cp ? '\n\nuse o cupom ' + cp : ''), imagem: camp.imagem, botao: fc.botao.value.trim(), link: fc.link.value.trim() };
    };
    $('[data-teste-camp]', corpo).addEventListener('click', function () {
      var d = dadosCamp(); d.teste = true;
      api('campanha', d).then(function (x) { toast(x.msg); }).catch(function (er) { toast(er.message, true); });
    });
    fc.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = dadosCamp();
      if (!d.assunto || !fc.texto.value.trim()) { toast('preencha o assunto e o texto.', true); return; }
      api('contarClientes', {}).then(function (n) {
        if (!n.ligada) throw new Error('ligue a loja à nuvemshop primeiro.');
        if (!n.total) throw new Error('nenhuma cliente aceitou receber novidades ainda.');
        janela('<h2>enviar campanha?</h2><p>"' + esc(d.assunto) + '" vai para <b>' + n.total + ' clientes</b>. depois de começar não dá para desfazer.</p><div class="rodape"><button type="button" class="btn leve" data-fechar>cancelar</button><button type="button" class="btn rosa" data-sim>enviar agora</button></div>', function (j, fecha) {
          $('[data-sim]', j).addEventListener('click', function () {
            fecha();
            var bt = $('[type=submit]', fc); bt.disabled = true; bt.textContent = 'enviando… não feche';
            api('campanha', d).then(function (x) { toast(x.msg); verEmails(el); }).catch(function (er) { toast(er.message, true); bt.disabled = false; bt.textContent = 'enviar para as clientes'; });
          });
        });
      }).catch(function (er) { toast(er.message, true); });
    });
  }

  /* ------------------------------------------------------------ tela: gire o look */
  function lookPadrao() {
    return { ativo: true, kicker: 'gire o look', titulo: 'veja a peça de todos os ângulos', botao: 'ver coleção', link: '', velocidade: 1000, celulas: [{ fotos: [] }, { fotos: [] }, { fotos: [] }] };
  }
  var VELOCIDADES = [[500, 'bem rápido'], [700, 'rápido'], [1000, 'normal'], [1500, 'devagar']];
  function subir(nome, dataUrl) { return api('arquivo', { nome: nome, dados: dataUrl }).then(function (r) { return r.url; }); }

  function verLook(el) {
    var L = JSON.parse(JSON.stringify(S.look || lookPadrao()));
    while (L.celulas.length < 3) L.celulas.push({ fotos: [] });
    var enviando = 0;
    var src = function (f) { return typeof f === 'string' ? f : f.tmp; };

    function lerCampos(form) {
      if (!form) return;
      L.kicker = form.kicker.value.trim(); L.titulo = form.titulo.value.trim(); L.botao = form.botao.value.trim();
      L.link = form.produto_link.value; L.velocidade = +form.velocidade.value; L.ativo = form.ativo.checked;
    }
    function previa() {
      return '<div class="look-previa"><div class="look-grade">' + L.celulas.map(function (c, i) {
        return '<span class="look-cel' + (i === 2 ? ' so-pc' : '') + '">' + (c.fotos.length ? c.fotos.map(function (f, k) { return '<img src="' + esc(src(f)) + '" alt=""' + (k ? '' : ' class="on"') + '>'; }).join('') : '<em>look ' + (i + 1) + '</em>') + '</span>';
      }).join('') + '</div><div class="look-leg"><span>' + (L.kicker ? '<small>' + esc(L.kicker) + '</small>' : '') + '<b>' + esc(L.titulo || 'título do banner') + '</b></span><i>' + esc(L.botao || 'ver coleção') + ' →</i></div></div>';
    }
    function pintar() {
      lerCampos($('form.look-form', el));
      el.innerHTML = topo('gire o look', 'o banner da home com fotos que trocam sozinhas, como um gif. escolha as fotos de cada look e salve.') +
        '<div class="look-tela"><div><p class="rotulo">como fica no site</p>' + previa() + '<p class="dica">no computador aparecem os 3 looks; no celular, os 2 primeiros.</p></div>' +
        '<form class="look-form" novalidate>' +
        L.celulas.map(function (c, i) {
          return '<div class="look-bloco" data-c="' + i + '"><div class="look-cab"><b>look ' + (i + 1) + '</b><small>' + (c.fotos.length ? c.fotos.length + (c.fotos.length === 1 ? ' foto' : ' fotos') : 'sem fotos') + (c.fotos.length === 1 ? ' · coloque pelo menos 2 para animar' : '') + '</small></div>' +
            '<div class="look-fotos">' + c.fotos.map(function (f, k) {
              return '<div class="look-foto' + (typeof f === 'string' ? '' : ' enviando') + '" data-k="' + k + '"><img src="' + esc(src(f)) + '" alt=""><span class="look-n">' + (k + 1) + '</span>' +
                (typeof f === 'string' ? '<div class="look-acoes"><button type="button" data-acao="esq" aria-label="mover para a esquerda">‹</button><button type="button" data-acao="editar" aria-label="editar foto">' + IC.editar + '</button><button type="button" data-acao="dir" aria-label="mover para a direita">›</button><button type="button" data-acao="tirar" aria-label="tirar foto">×</button></div>' : '<span class="look-subindo">enviando…</span>') + '</div>';
            }).join('') +
            '<label class="look-add">' + IC.mais + '<span>fotos</span><input type="file" accept="image/*" multiple data-add></label></div></div>';
        }).join('') +
        '<div class="linha2"><label class="campo"><span>texto pequeno</span><input name="kicker" value="' + esc(L.kicker) + '" maxlength="40"></label>' +
        '<label class="campo"><span>texto do botão</span><input name="botao" value="' + esc(L.botao) + '" maxlength="30"></label></div>' +
        '<label class="campo"><span>título</span><input name="titulo" value="' + esc(L.titulo) + '" maxlength="80"></label>' +
        campoProduto(L.link, '', 'quando clicar, leva para (peça, ou cole o link de uma categoria)') +
        '<label class="campo"><span>velocidade da troca</span><select name="velocidade">' + VELOCIDADES.map(function (v) { return '<option value="' + v[0] + '"' + (+L.velocidade === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select></label>' +
        '<label class="chave"><input type="checkbox" name="ativo"' + (L.ativo !== false ? ' checked' : '') + '> mostrar no site</label>' +
        '<div class="rodape"><button type="button" class="btn leve" data-desfazer>desfazer</button><button type="submit" class="btn rosa">salvar e publicar</button></div>' +
        '</form></div>';
      ligar();
    }
    function animar() {
      clearInterval(desenhar.t);
      desenhar.t = setInterval(function () {
        $$('.look-cel', el).forEach(function (cel) {
          var ims = $$('img', cel); if (ims.length < 2) return;
          var i = ims.findIndex(function (x) { return x.classList.contains('on'); });
          ims[i].classList.remove('on'); ims[(i + 1) % ims.length].classList.add('on');
        });
      }, +L.velocidade || 1000);
    }
    function adicionar(c, files) {
      Array.prototype.forEach.call(files, function (f) {
        var item = { tmp: '' };
        enviando++;
        cortarAuto(f, 4 / 5).then(function (dataUrl) {
          item.tmp = dataUrl; L.celulas[c].fotos.push(item); pintar();
          return subir(f.name.replace(/\.\w+$/, '') + '.jpg', dataUrl);
        }).then(function (url) {
          var k = L.celulas[c].fotos.indexOf(item); if (k > -1) L.celulas[c].fotos[k] = url;
        }).catch(function (e) {
          var k = L.celulas[c].fotos.indexOf(item); if (k > -1) L.celulas[c].fotos.splice(k, 1);
          toast(e.message || 'não deu pra enviar a foto', true);
        }).then(function () { enviando--; pintar(); });
      });
    }
    function ligar() {
      var form = $('form.look-form', el);
      ligarProduto(form);
      var busca = $('[data-prod-busca]', form);
      busca.addEventListener('change', function () {
        var q = busca.value.trim();
        if (q.indexOf(LOJA + '/') === 0) { form.produto_link.value = q.split('?')[0]; busca.value = ''; pintar(); }
      });
      ['kicker', 'titulo', 'botao'].forEach(function (n) { form[n].addEventListener('input', function () { lerCampos(form); var p = $('.look-leg', el); var nv = document.createElement('div'); nv.innerHTML = previa(); p.replaceWith($('.look-leg', nv)); }); });
      form.velocidade.addEventListener('change', function () { lerCampos(form); animar(); });
      $$('[data-add]', form).forEach(function (inp) {
        inp.addEventListener('change', function () { var c = +inp.closest('[data-c]').dataset.c; var fs = Array.prototype.slice.call(inp.files); inp.value = ''; adicionar(c, fs); });
      });
      $$('.look-foto [data-acao]', form).forEach(function (b) {
        b.addEventListener('click', function () {
          var c = +b.closest('[data-c]').dataset.c, k = +b.closest('[data-k]').dataset.k, fotos = L.celulas[c].fotos, a = b.dataset.acao;
          if (a === 'tirar') { fotos.splice(k, 1); pintar(); }
          if (a === 'esq' && k > 0) { fotos.splice(k - 1, 0, fotos.splice(k, 1)[0]); pintar(); }
          if (a === 'dir' && k < fotos.length - 1) { fotos.splice(k + 1, 0, fotos.splice(k, 1)[0]); pintar(); }
          if (a === 'editar') {
            var antes = fotos[k];
            editorFoto(antes, { proporcao: 4 / 5 }).then(function (dataUrl) {
              if (!dataUrl) return;
              var item = { tmp: dataUrl }; fotos[k] = item; enviando++; pintar();
              subir('look-' + (c + 1) + '.jpg', dataUrl).then(function (url) { var j = fotos.indexOf(item); if (j > -1) fotos[j] = url; })
                .catch(function (e) { var j = fotos.indexOf(item); if (j > -1) fotos[j] = antes; toast(e.message, true); })
                .then(function () { enviando--; pintar(); });
            });
          }
        });
      });
      $('[data-desfazer]', form).addEventListener('click', function () { verLook(el); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        lerCampos(form);
        if (enviando) { toast('espere as fotos terminarem de enviar', true); return; }
        if (!L.celulas.some(function (c) { return c.fotos.length; })) { toast('coloque fotos em pelo menos um look', true); return; }
        var btn = $('[type=submit]', form); btn.disabled = true; btn.textContent = 'publicando…';
        api('salvarLook', { look: L }).then(function (r) { S.look = r.look; toast('banner publicado no site'); verLook(el); })
          .catch(function (er) { toast(er.message, true); btn.disabled = false; btn.textContent = 'salvar e publicar'; });
      });
      animar();
    }
    pintar();
  }

  /* ------------------------------------------------------------ editor de fotos */
  function abrirImagem(fonte) {
    return new Promise(function (ok, falha) {
      var img = new Image(), url = typeof fonte === 'string' ? fonte : URL.createObjectURL(fonte);
      if (typeof fonte === 'string' && /^https?:/.test(fonte) && fonte.indexOf(location.origin) !== 0) img.crossOrigin = 'anonymous';
      img.onload = function () {
        /* trabalha numa cópia de até 2400px: rápido mesmo com foto enorme do celular */
        var k = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        if (typeof fonte !== 'string') URL.revokeObjectURL(url);
        ok(c);
      };
      img.onerror = function () { falha(new Error('não consegui abrir essa foto. tente outra (jpg ou png).')); };
      img.src = url;
    });
  }
  function Ajuste(base, proporcao) {
    var st = { rot: 0, flip: false, zoom: 1, cx: 0.5, cy: 0.5, br: 0, ct: 0, sat: 0, ratio: proporcao || null };
    var F = base;
    function refazer() {
      var w = base.width, h = base.height, r = st.rot % 180 !== 0;
      var c = document.createElement('canvas'); c.width = r ? h : w; c.height = r ? w : h;
      var x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(st.rot * Math.PI / 180); if (st.flip) x.scale(-1, 1);
      x.drawImage(base, -w / 2, -h / 2); F = c;
    }
    function caixa() {
      var W = F.width, H = F.height, R = st.ratio || W / H, bw, bh;
      if (W / H > R) { bh = H; bw = H * R; } else { bw = W; bh = W / R; }
      bw /= st.zoom; bh /= st.zoom;
      var x = Math.max(0, Math.min(W - bw, st.cx * W - bw / 2)), y = Math.max(0, Math.min(H - bh, st.cy * H - bh / 2));
      st.cx = (x + bw / 2) / W; st.cy = (y + bh / 2) / H;
      return { x: x, y: y, w: bw, h: bh };
    }
    function desenharEm(cv, maxLado) {
      var b = caixa(), k = Math.min(1, maxLado / Math.max(b.w, b.h));
      cv.width = Math.max(1, Math.round(b.w * k)); cv.height = Math.max(1, Math.round(b.h * k));
      var x = cv.getContext('2d'); x.drawImage(F, b.x, b.y, b.w, b.h, 0, 0, cv.width, cv.height);
      if (st.br || st.ct || st.sat) {
        var d = x.getImageData(0, 0, cv.width, cv.height), p = d.data, br = st.br * 2.55, ct = 1 + st.ct / 100, sa = 1 + st.sat / 100;
        for (var i = 0; i < p.length; i += 4) {
          var r = (p[i] + br - 128) * ct + 128, g = (p[i + 1] + br - 128) * ct + 128, bl = (p[i + 2] + br - 128) * ct + 128;
          var cz = 0.299 * r + 0.587 * g + 0.114 * bl;
          p[i] = cz + (r - cz) * sa; p[i + 1] = cz + (g - cz) * sa; p[i + 2] = cz + (bl - cz) * sa;
        }
        x.putImageData(d, 0, 0);
      }
      return cv;
    }
    return { st: st, refazer: refazer, caixa: caixa, desenharEm: desenharEm, fonte: function () { return F; },
      final: function () { return desenharEm(document.createElement('canvas'), 1600).toDataURL('image/jpeg', 0.86); } };
  }
  /* corta sozinho no formato certo (centralizado), sem abrir o editor */
  function cortarAuto(fonte, proporcao) {
    return abrirImagem(fonte).then(function (base) { return Ajuste(base, proporcao).final(); });
  }
  var FORMATOS = [[0, 'original'], [1, 'quadrada'], [4 / 5, 'retrato 4:5'], [9 / 16, 'stories 9:16'], [16 / 9, 'deitada 16:9']];
  function editorFoto(fonte, op) {
    op = op || {};
    return abrirImagem(fonte).then(function (base) {
      return new Promise(function (resolver) {
        var A = Ajuste(base, op.proporcao), st = A.st;
        var faixa = function (nome, rot, min, max, val) { return '<label class="ed-faixa"><span>' + rot + '</span><input type="range" name="' + nome + '" min="' + min + '" max="' + max + '" value="' + val + '"></label>'; };
        janela('<h2>ajustar a foto</h2>' +
          '<div class="ed-area"><canvas class="ed-tela"></canvas></div><p class="ed-dica">arraste a foto para escolher o enquadramento</p>' +
          (op.proporcao ? '' : '<div class="ed-formatos">' + FORMATOS.map(function (f, i) { return '<button type="button" data-formato="' + f[0] + '" class="' + (i === 0 ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '</div>') +
          '<div class="ed-botoes"><button type="button" class="btn leve" data-girar>' + IC.girar.replace('<svg', '<svg width="15" height="15"') + 'girar</button><button type="button" class="btn leve" data-espelhar>' + IC.espelhar.replace('<svg', '<svg width="15" height="15"') + 'espelhar</button><button type="button" class="btn leve" data-zerar>voltar ao original</button></div>' +
          '<div class="ed-faixas">' + faixa('zoom', 'aproximar', 100, 300, 100) + faixa('br', 'luz', -50, 50, 0) + faixa('ct', 'contraste', -50, 50, 0) + faixa('sat', 'cor', -100, 60, 0) + '</div>' +
          '<div class="rodape"><button type="button" class="btn leve" data-fechar>cancelar</button><button type="submit" class="btn rosa">usar esta foto</button></div>',
          function (form, fechar) {
            var tela = $('.ed-tela', form), pend = 0;
            var redesenhar = function () { if (pend) return; pend = requestAnimationFrame(function () { pend = 0; A.desenharEm(tela, 900); }); };
            redesenhar();
            $$('input[type=range]', form).forEach(function (r) {
              r.addEventListener('input', function () { st[r.name] = r.name === 'zoom' ? r.value / 100 : +r.value; redesenhar(); });
            });
            $$('[data-formato]', form).forEach(function (b) {
              b.addEventListener('click', function () { st.ratio = +b.dataset.formato || null; $$('[data-formato]', form).forEach(function (x) { x.classList.toggle('on', x === b); }); redesenhar(); });
            });
            $('[data-girar]', form).addEventListener('click', function () { st.rot = (st.rot + 90) % 360; A.refazer(); redesenhar(); });
            $('[data-espelhar]', form).addEventListener('click', function () { st.flip = !st.flip; A.refazer(); redesenhar(); });
            $('[data-zerar]', form).addEventListener('click', function () {
              st.rot = 0; st.flip = false; st.zoom = 1; st.cx = st.cy = 0.5; st.br = st.ct = st.sat = 0; A.refazer();
              $$('input[type=range]', form).forEach(function (r) { r.value = r.name === 'zoom' ? 100 : 0; }); redesenhar();
            });
            var arr = null;
            tela.addEventListener('pointerdown', function (e) { arr = { x: e.clientX, y: e.clientY }; tela.setPointerCapture(e.pointerId); tela.classList.add('arrastando'); });
            tela.addEventListener('pointermove', function (e) {
              if (!arr) return;
              var b = A.caixa(), F = A.fonte(), k = b.w / tela.clientWidth;
              st.cx -= (e.clientX - arr.x) * k / F.width; st.cy -= (e.clientY - arr.y) * k / F.height;
              arr = { x: e.clientX, y: e.clientY }; redesenhar();
            });
            var soltar = function () { arr = null; tela.classList.remove('arrastando'); };
            tela.addEventListener('pointerup', soltar); tela.addEventListener('pointercancel', soltar);
            form.addEventListener('submit', function (e) { e.preventDefault(); resolver(A.final()); fechar(); });
          }, function () { resolver(null); });
      });
    });
  }

  /* ------------------------------------------------------------ vídeos: deixa leve sozinho */
  function esperar(el, ev) { return new Promise(function (ok) { el.addEventListener(ev, function f() { el.removeEventListener(ev, f); ok(); }); }); }
  function irPara(v, t) {
    if (Math.abs(v.currentTime - t) < 0.02 && v.readyState >= 2) return Promise.resolve();
    var p = esperar(v, 'seeked'); v.currentTime = t; return p;
  }
  function prepararVideo(file, progresso) {
    var LIMITE = 16 * 1024 * 1024;
    var v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
    progresso(0, 'abrindo o vídeo…');
    return new Promise(function (ok, falha) {
      v.onloadeddata = ok;
      v.onerror = function () { falha(new Error('esse vídeo não abriu neste navegador. tente pelo celular ou pelo chrome.')); };
    }).then(function () {
      var dur = isFinite(v.duration) && v.duration > 0 ? v.duration : 30;
      var W = v.videoWidth, H = v.videoHeight;
      var k = Math.min(1, 1280 / Math.max(W, H), 720 / Math.min(W, H));
      var w = Math.round(W * k / 2) * 2, h = Math.round(H * k / 2) * 2;
      return irPara(v, Math.min(0.4, dur / 4)).then(function () {
        var c = document.createElement('canvas'), kc = Math.min(1, 720 / Math.min(W, H));
        c.width = Math.round(W * kc); c.height = Math.round(H * kc);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        var capa = c.toDataURL('image/jpeg', 0.82);
        var direto = function () { return lerArquivo(file).then(function (d) { return { blob: file, dataUrl: d, capa: capa, nome: file.name }; }); };
        if (file.size <= LIMITE && /mp4/.test(file.type)) return direto();
        var tipos = ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
        var mime = window.MediaRecorder ? tipos.filter(function (m) { return MediaRecorder.isTypeSupported(m); })[0] : '';
        var cv = document.createElement('canvas');
        if (!mime || !cv.captureStream) {
          if (file.size <= 45 * 1024 * 1024) return direto();
          throw new Error('este navegador não consegue diminuir vídeos. abra o painel no chrome e tente de novo.');
        }
        cv.width = w; cv.height = h;
        var x = cv.getContext('2d');
        var bps = Math.max(700e3, Math.min(3.2e6, LIMITE * 8 * 0.88 / dur));
        var stream = cv.captureStream(30);
        var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps });
        var partes = [];
        rec.ondataavailable = function (e) { if (e.data && e.data.size) partes.push(e.data); };
        var parou = new Promise(function (ok) { rec.onstop = ok; });
        var quadro = function () {
          x.drawImage(v, 0, 0, w, h);
          progresso(Math.min(0.99, v.currentTime / dur), 'deixando o vídeo leve para o site… não feche esta tela');
          if (!v.ended) agendar();
        };
        var agendar = v.requestVideoFrameCallback ? function () { v.requestVideoFrameCallback(quadro); } : function () { requestAnimationFrame(quadro); };
        return irPara(v, 0).then(function () {
          x.drawImage(v, 0, 0, w, h);
          rec.start(1000);
          var acabou = esperar(v, 'ended');
          return v.play().then(function () { agendar(); return acabou; });
        }).then(function () {
          rec.stop(); return parou;
        }).then(function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          URL.revokeObjectURL(v.src);
          var blob = new Blob(partes, { type: mime.split(';')[0] });
          if (blob.size > 48 * 1024 * 1024) throw new Error('o vídeo ficou grande demais. corte um pedaço e tente de novo.');
          progresso(1, 'enviando…');
          return lerArquivo(blob).then(function (d) { return { blob: blob, dataUrl: d, capa: capa, nome: file.name.replace(/\.\w+$/, '') + (/mp4/.test(mime) ? '.mp4' : '.webm') }; });
        });
      });
    });
  }

  iniciar();
})();
