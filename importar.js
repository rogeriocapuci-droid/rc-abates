/* RC Gado — aba Importar: lê o PDF no aparelho, mostra "o que li" e onde encaixa; só preenche depois do toque em Preencher. */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var BR = function (n, c) { return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }).format(n); };
  var dataBR = function (iso) { return iso ? iso.split('-').reverse().join('/') : ''; };
  var pdfjs = null, estado = { docs: [], erro: '' };

  function abate() { try { return $('#f-aba').contentWindow.RC_ABATE; } catch (e) { return null; } }
  function fech() { try { return $('#f-fec').contentWindow.RC_FECH; } catch (e) { return null; } }

  function carregarPdfjs() {
    if (pdfjs) return Promise.resolve(pdfjs);
    return new Promise(function (ok, err) {
      var s = document.createElement('script'); s.src = 'vendor/pdf.min.js';
      s.onload = function () { pdfjs = window.pdfjsLib; pdfjs.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; ok(pdfjs); };
      s.onerror = function () { err(new Error('Não consegui carregar o leitor de PDF.')); };
      document.head.appendChild(s);
    });
  }

  async function lerArquivo(file) {
    var lib = await carregarPdfjs(), buf = await file.arrayBuffer();
    var linhas = await window.RCLeitores.linhasDoPdf(lib, new Uint8Array(buf));
    var d = window.RCLeitores.ler(linhas);
    d.arquivo = file.name; d.uid = Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    return d;
  }

  function campoHtml(c, chave, marcado) {
    var cls = c.igual ? 'ok' : c.vazio ? '' : 'dif';
    return '<label class="cmp ' + cls + '"><input type="checkbox" data-k="' + esc(chave) + '"' + (marcado ? ' checked' : '') + (c.igual ? ' disabled' : '') + '>' +
      '<span>' + esc(c.rot) + '</span><b>' + (c.igual ? esc(c.novo) + ' · já está' : c.vazio ? esc(c.novo) : esc(c.atual) + ' → ' + esc(c.novo)) + '</b></label>';
  }

  /* ---- romaneio JBS ---- */
  function cardRomaneio(d) {
    var h = '<div class="card"><h2>Romaneio de abate JBS</h2><p class="small muted">Abate em <b>' + dataBR(d.data) + '</b> · ' + esc(d.terceiro || '') + (d.fazenda ? ' · ' + esc(d.fazenda) : '') + '</p>' +
      '<table class="tb"><tr><th>Categoria</th><th>Cab.</th><th>Peso (kg)</th><th>Sequência</th></tr>' +
      d.cats.map(function (c) { return '<tr><td>' + esc(c.nome.toLowerCase()) + '</td><td>' + c.q + '</td><td>' + BR(c.kg, 2) + '</td><td>' + c.seqIni + ' a ' + c.seqFim + '</td></tr>'; }).join('') +
      '<tr class="tot"><td>Total</td><td>' + d.cab + '</td><td>' + BR(d.kg, 2) + '</td><td></td></tr></table>';
    if (d.conferePdf) h += '<p class="small ok">Conferi com o total do próprio PDF: ' + d.conferePdf.q + ' cabeças e ' + BR(d.conferePdf.kg, 2) + ' kg.</p>';
    (d.avisos || []).forEach(function (a) { h += '<p class="small aviso">' + esc(a) + '</p>'; });
    (d.notas || []).forEach(function (a) { h += '<p class="small muted">' + esc(a) + '</p>'; });
    var A = abate(), P = A && A.proporRomaneio ? A.proporRomaneio(d) : null;
    if (!P) h += '<p class="small aviso">Não consegui falar com a aba Abate.</p>';
    else if (!P.recs.length) h += '<p class="small aviso">Não achei abate lançado em ' + dataBR(d.data) + ' para a JBS' + (P.totalDia ? ' (há ' + P.totalDia + ' de outro frigorífico nesse dia)' : '') + '. Lance o abate na aba Abate e importe de novo.</p>';
    else {
      var melhor = P.recs[0];
      if (!melhor.score) h += '<p class="small aviso">Achei abate nessa data, mas o nome não bate com "' + esc(d.terceiro || '') + '". Confirme se é o mesmo.</p>';
      P.recs.slice(0, 3).forEach(function (r, ri) {
        h += '<div class="enc" data-doc="' + d.uid + '" data-rec="' + esc(r.id) + '"><h3>' + (ri === 0 ? 'Encaixa em ' : 'Ou em ') + esc(r.pec || 'abate sem pecuarista') + '</h3>';
        if (!r.lotes.length) h += '<p class="small muted">Nenhum lote deste abate tem a categoria do romaneio.</p>';
        r.lotes.forEach(function (l) {
          h += '<div class="lote"><b>' + esc((l.faz ? l.faz + ' · ' : '') + l.cat) + '</b> <span class="small muted">' + l.qDoc + ' cab no romaneio' + (l.qApp ? ' · ' + l.qApp + ' no app' : '') + '</span>';
          l.avisos.forEach(function (a) { h += '<p class="small aviso">' + esc(a) + '</p>'; });
          l.campos.forEach(function (c) { h += campoHtml(c, l.i + '§' + c.k + '§' + c.novo, ri === 0 && c.vazio); });
          h += '</div>';
        });
        if (r.sobras.length) h += '<p class="small aviso">Sem lote no app para: ' + esc(r.sobras.join(', ')) + '.</p>';
        if (r.lotes.length) h += '<button class="btn" data-fill="rom" data-rec="' + esc(r.id) + '" data-doc="' + d.uid + '">Preencher marcados</button>';
        h += '</div>';
      });
    }
    return h + '</div>';
  }

  /* ---- acerto JBS ---- */
  function cardAcerto(d) {
    var zan = d.tipo === 'acerto-zanchetta';
    var h = '<div class="card"><h2>Acerto ' + (zan ? 'Zanchetta' : 'JBS') + '</h2><p class="small muted">' + esc(d.fornecedor || '') + (zan ? ' · ' + esc(d.endereco || '') + ' · contrato ' + esc(d.contrato || '') + ' · abate ' + dataBR(d.data) + ' · peso ' + esc(d.pesoTipo || '') : ' · documento ' + esc(d.documento || '') + ' de ' + dataBR(d.data)) + (d.vencimento ? ' · <b>' + (zan ? 'paga em ' : 'vence ') + dataBR(d.vencimento) + '</b>' : '') + '</p>' +
      '<table class="tb"><tr><th>Categoria</th><th>Cab.</th><th>Peso (kg)</th><th>R$/@</th><th>Total</th></tr>' +
      d.linhas.map(function (l) { return '<tr><td>' + esc(l.nome.toLowerCase()) + '</td><td>' + l.q + '</td><td>' + BR(l.kg, 2) + '</td><td>' + BR(l.preco, 2) + '</td><td>' + BR(l.total, 2) + '</td></tr>'; }).join('') +
      '<tr class="tot"><td>Total</td><td>' + d.cab + '</td><td>' + BR(d.kg, 2) + '</td><td></td><td>' + BR(d.totalMercadorias || 0, 2) + '</td></tr></table>' +
      (zan ? '<p class="small muted">Funrural/Senar ' + BR(d.funrural || 0, 2) + ' · descontos ' + BR(d.descontos || 0, 2) + ' · <b>líquido ' + BR(d.liquido || 0, 2) + '</b></p>' : '');
    (d.notas || []).forEach(function (a) { h += '<p class="small muted">' + esc(a) + '</p>'; });
    (d.avisos || []).forEach(function (a) { h += '<p class="small aviso">' + esc(a) + '</p>'; });
    var F = fech(), P = F && F.proporAcerto ? F.proporAcerto(d) : null;
    if (!P) h += '<p class="small aviso">Não consegui falar com a aba Fechamento.</p>';
    else if (!P.embarques.length) h += '<p class="small aviso">Não achei embarque desse frigorífico anterior a essa data no app.</p>';
    else {
      if (!P.embarques[0].score) h += '<p class="small aviso">Achei embarques da JBS, mas nenhum com nome parecido com "' + esc(d.fornecedor || '') + '". Escolha o certo abaixo.</p>';
      P.embarques.slice(0, 3).forEach(function (e, ei) {
        h += '<div class="enc" data-doc="' + d.uid + '" data-emb="' + esc(e.id) + '"><h3>' + (ei === 0 ? 'Encaixa em ' : 'Ou em ') + esc(e.pec || 'embarque') + ' · ' + dataBR(e.data) + '</h3><p class="small muted">' + esc(e.fazs) + '</p>';
        e.avisos.forEach(function (a) { h += '<p class="small aviso">' + esc(a) + '</p>'; });
        e.linhas.forEach(function (l) {
          h += '<div class="lote"><b>' + esc(l.faz + ' · ' + l.nome.toLowerCase()) + '</b>' + (l.aviso ? '<p class="small aviso">' + esc(l.aviso) + '</p>' : '');
          l.campos.forEach(function (c) { h += campoHtml(c, l.id + '§' + c.k + '§' + c.novo, ei === 0 && c.vazio); });
          h += '</div>';
        });
        if (e.ctr) h += '<div class="lote">' + campoHtml(e.ctr, 'ctr§' + e.ctr.faz + '§' + e.ctr.novo, ei === 0 && e.ctr.vazio) + '</div>';
        if (e.liq) h += '<div class="lote">' + campoHtml(e.liq, 'liq§' + e.liq.faz + '§' + e.liq.novo, ei === 0 && e.liq.vazio) + '</div>';
        if (e.linhas.length) h += '<button class="btn" data-fill="ace" data-emb="' + esc(e.id) + '" data-doc="' + d.uid + '">Preencher marcados</button>';
        h += '</div>';
      });
    }
    return h + '</div>';
  }

  /* ---- contrato Zanchetta (só leitura por enquanto) ---- */
  function cardContrato(d) {
    var h = '<div class="card"><h2>Contrato Zanchetta</h2><p class="small muted">' + esc(d.vendedor || '') + (d.fazenda ? ' · ' + esc(d.fazenda) : '') + (d.cidade ? ' · ' + esc(d.cidade) : '') + '</p>' +
      '<p>Abate em <b>' + dataBR(d.data) + '</b>' + (d.data ? ' · embarque em <b>' + dataBR(diaMenos(d.data)) + '</b>' : '') + '</p>' +
      '<table class="tb"><tr><th>Categoria</th><th>Cab.</th><th>R$/@</th></tr>' +
      d.itens.map(function (i) {
        var p = d.precos.filter(function (x) { return x.cat === i.cat; })[0] || d.precos[0];
        return '<tr><td>' + esc(i.nome.toLowerCase()) + '</td><td>' + i.q + '</td><td>' + (p ? BR(p.preco, 2) : '—') + '</td></tr>';
      }).join('') + '</table>' +
      (d.prazoDias ? '<p class="small muted">Compra ' + d.prazoDias + ' dias · Funrural/Senar ' + esc(d.funrural || 'não citado') + '.</p>' : '');
    (d.avisos || []).forEach(function (a) { h += '<p class="small aviso">' + esc(a) + '</p>'; });
    var R = window.RC, achou = [];
    try {
      var tk = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 3; }); };
      var alvo = tk(d.vendedor), emb = diaMenos(d.data);
      achou = R.progs().filter(function (p) { var n = tk(p.pec); return (p.data === emb || p.data === d.data) && alvo.some(function (w) { return n.indexOf(w) >= 0; }); });
    } catch (e) {}
    h += achou.length ? '<p class="small ok">Já existe programação deste pecuarista: ' + achou.map(function (p) { return dataBR(p.data) + ' · ' + p.cab + ' cab'; }).join('; ') + '. Confira se a quantidade (' + d.cab + ') e a data batem.</p>'
      : '<p class="small aviso">Não achei programação deste pecuarista no dia do embarque. Preencher a programação a partir do contrato é a próxima etapa; por enquanto serve de conferência.</p>';
    return h + '</div>';
  }
  function diaMenos(iso) { var p = iso.split('-').map(Number), t = new Date(p[0], p[1] - 1, p[2] - 1); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }

  function render() {
    var el = $('#p-imp'); if (!el) return;
    var h = '<h1>Importar</h1><p class="muted">Salve o PDF do e-mail em Arquivos e escolha aqui. O PDF é lido neste aparelho, não sai dele, e nada é preenchido sem o seu toque.</p>' +
      '<div class="card"><label class="btn block" for="imp-file" style="text-align:center">Escolher PDF</label><input type="file" id="imp-file" accept="application/pdf,.pdf" multiple hidden>' +
      '<p class="small muted" style="margin:8px 0 0">Leio: romaneio e acerto da JBS, contrato e acerto da Zanchetta.</p></div>';
    if (estado.erro) h += '<div class="card"><p class="aviso small" style="margin:0">' + esc(estado.erro) + '</p></div>';
    estado.docs.forEach(function (d) {
      if (!d.tipo) h += '<div class="card"><h2>' + esc(d.arquivo) + '</h2>' + d.avisos.map(function (a) { return '<p class="small aviso">' + esc(a) + '</p>'; }).join('') + '</div>';
      else h += d.tipo === 'romaneio-jbs' ? cardRomaneio(d) : (d.tipo === 'acerto-jbs' || d.tipo === 'acerto-zanchetta') ? cardAcerto(d) : cardContrato(d);
    });
    el.innerHTML = h;
  }

  async function escolher(files) {
    estado.erro = '';
    for (var i = 0; i < files.length; i++) {
      try { estado.docs.unshift(await lerArquivo(files[i])); }
      catch (e) { estado.erro = 'Não consegui ler "' + files[i].name + '": ' + (e && e.message || e); }
    }
    estado.docs = estado.docs.slice(0, 6); render();
  }

  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'imp-file') { var f = Array.prototype.slice.call(e.target.files || []); e.target.value = ''; if (f.length) escolher(f); } });
  document.addEventListener('click', async function (e) {
    var b = e.target.closest && e.target.closest('button[data-fill]'); if (!b) return;
    var box = b.closest('.enc'), marcados = [];
    box.querySelectorAll('input[data-k]:checked').forEach(function (i) { var p = i.dataset.k.split('§'); marcados.push({ a: p[0], k: p[1], v: p.slice(2).join('§') }); });
    if (!marcados.length) { b.textContent = 'Marque algum campo'; setTimeout(function () { b.textContent = 'Preencher marcados'; }, 1500); return; }
    var n = 0;
    try {
      if (b.dataset.fill === 'rom') n = await abate().aplicarRomaneio(b.dataset.rec, marcados.map(function (m) { return { i: +m.a, k: m.k, v: m.v }; }));
      else n = fech().aplicarAcerto(b.dataset.emb, marcados.map(function (m) { return m.a === 'liq' || m.a === 'ctr' ? { k: m.a, faz: m.k, v: m.v } : { id: m.a, k: m.k, v: m.v }; }));
    } catch (x) { n = 0; }
    b.disabled = true; b.textContent = n ? 'Preenchido (' + n + ' campos). Confira na aba ' + (b.dataset.fill === 'rom' ? 'Abate' : 'Fechamento') + '.' : 'Não consegui preencher';
    setTimeout(render, 1800);
  });
  window.RCImportar = { render: render };
})();
