/* Sincronização entre aparelhos (Firebase, via REST). Cada registro é um documento;
   quando os dois aparelhos mudam o mesmo registro, vale a alteração mais recente. */
(function () {
  'use strict';
  var API = 'AIzaSyDaN94drXtBc5WfVGq8eosysZmWmkUZaYw', PROJ = 'rc-gado';
  var BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJ + '/databases/(default)/documents';
  var EK = 'rc_embarques_v1', AK = 'abate.v1', FK = 'rc_fech_v1', SK = 'rcgado.sync.conta', MK = 'rcgado.sync.meta';
  var app = null, rodando = null, tocou = false, inicio = Date.now(), novidades = false, erro = '', token = null, expira = 0;

  function ler(k, v) { try { var x = JSON.parse(localStorage.getItem(k)); return x == null ? v : x; } catch (e) { return v; } }
  function por(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function conta() { return ler(SK, null); }
  function meta() { var m = ler(MK, null); return m && m.r ? m : { r: {}, cursor: 0 }; }
  function hash(s) { var h = 5381, i = s.length; while (i) h = (h * 33) ^ s.charCodeAt(--i); return (h >>> 0).toString(36) + '.' + s.length; }

  /* ---------- registros locais: e_ romaneio, p_ programação, a_ abate, f_ fechamento ---------- */
  function locais() {
    var out = {}, E = ler(EK, {}), A = (ler(AK, {}) || {}).recs || {}, F = ler(FK, {}) || {};
    (E.lotes || []).forEach(function (l) { if (l && l.id && !l.exemplo) out['e_' + l.id] = JSON.stringify(l); });
    (E.progs || []).forEach(function (p) { if (p && p.id) out['p_' + p.id] = JSON.stringify(p); });
    Object.keys(A).forEach(function (id) { out['a_' + id] = JSON.stringify(A[id]); });
    Object.keys(F).forEach(function (id) { out['f_' + id] = JSON.stringify(F[id]); });
    return out;
  }

  /* marca o que mudou neste aparelho desde a última olhada */
  function varrer() {
    if (!conta()) return 0;
    var M = meta(), L = locais(), agora = Date.now(), sumiram = [], vivos = 0, pend = 0;
    Object.keys(L).forEach(function (k) {
      var h = hash(L[k]), m = M.r[k];
      if (!m) M.r[k] = { h: h, t: agora, p: 1, novo: 1 };
      else if (m.h !== h || m.d) { m.h = h; m.t = agora; m.p = 1; delete m.d; }
    });
    Object.keys(M.r).forEach(function (k) { var m = M.r[k]; if (m.d) return; vivos++; if (!(k in L)) sumiram.push(k); });
    /* sumiço em massa não é exclusão (app limpo ou dado corrompido): esquece e baixa de novo */
    var massa = sumiram.length > 3 && sumiram.length > vivos / 2;
    sumiram.forEach(function (k) { if (massa) delete M.r[k]; else M.r[k] = { t: agora, p: 1, d: 1, rt: M.r[k].rt }; });
    if (massa) M.cursor = 0;
    Object.keys(M.r).forEach(function (k) { if (M.r[k].p) pend++; });
    por(MK, M); return pend;
  }

  async function pedir(url, opt) {
    var r = await fetch(url, opt), j = await r.json().catch(function () { return {}; });
    if (!r.ok) { var e = new Error(((j.error || (j[0] && j[0].error) || {}).message) || ('erro ' + r.status)); e.status = r.status; throw e; }
    return j;
  }
  async function chave() {
    var c = conta(); if (!c) throw new Error('sem conta');
    if (token && Date.now() < expira) return token;
    var j = await pedir('https://securetoken.googleapis.com/v1/token?key=' + API, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(c.refresh) });
    c.refresh = j.refresh_token; por(SK, c); token = j.id_token; expira = Date.now() + (+j.expires_in - 120) * 1000; return token;
  }
  async function baixar(uid, desde) {
    var q = { from: [{ collectionId: 'registros' }] };
    if (desde) q.where = { fieldFilter: { field: { fieldPath: 's' }, op: 'GREATER_THAN', value: { integerValue: String(desde) } } };
    var j = await pedir(BASE + '/usuarios/' + uid + ':runQuery', { method: 'POST', headers: { Authorization: 'Bearer ' + await chave(), 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: q }) });
    var out = {};
    (j || []).forEach(function (x) { var d = x.document; if (!d) return; var f = d.fields || {}; out[decodeURIComponent(d.name.split('/').pop())] = { j: (f.j || {}).stringValue || '', t: +((f.t || {}).integerValue || 0), d: !!(f.d || {}).booleanValue }; });
    return out;
  }
  async function enviar(uid, k, json, m) {
    var body = { fields: { j: { stringValue: json || '' }, t: { integerValue: String(m.t) }, s: { integerValue: String(Date.now()) }, d: { booleanValue: !!m.d } } };
    await pedir(BASE + '/usuarios/' + uid + '/registros/' + encodeURIComponent(k), { method: 'PATCH', headers: { Authorization: 'Bearer ' + await chave(), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  }

  /* grava no aparelho o que veio do outro */
  function aplicar(mud) {
    var E = ler(EK, {}), A = ler(AK, {}) || {}, F = ler(FK, {}) || {}, tocados = {};
    E.lotes = E.lotes || []; E.progs = E.progs || []; A.recs = A.recs || {};
    Object.keys(mud).forEach(function (k) {
      var tipo = k.slice(0, 1), id = k.slice(2), r = mud[k], v = r.d ? null : JSON.parse(r.j);
      if (tipo === 'e' || tipo === 'p') {
        var lista = tipo === 'e' ? E.lotes : E.progs, i = -1;
        lista.forEach(function (x, n) { if (String(x.id) === id) i = n; });
        if (v) { if (i < 0) lista.push(v); else lista[i] = v; } else if (i >= 0) lista.splice(i, 1);
        tocados.emb = 1;
      } else if (tipo === 'a') { if (v) A.recs[id] = v; else delete A.recs[id]; tocados.aba = 1; }
      else if (tipo === 'f') { if (v) F[id] = v; else delete F[id]; tocados.fec = 1; }
    });
    if (tocados.emb) { if (E.lotes.some(function (l) { return !l.exemplo; })) E.lotes = E.lotes.filter(function (l) { return !l.exemplo; }); por(EK, E); }
    if (tocados.aba) por(AK, A);
    if (tocados.fec) por(FK, F);
    return tocados;
  }

  async function ciclo(op) {
    var c = conta(); if (!c) return;
    varrer();
    var M = meta(), completo = op.completo || !M.cursor, comeco = Date.now();
    var R = await baixar(c.uid, completo ? 0 : M.cursor - 3600000);
    varrer(); M = meta();
    var L = locais(), receber = {}, mandar = [];
    var chaves = {}; Object.keys(M.r).forEach(function (k) { chaves[k] = 1; }); Object.keys(R).forEach(function (k) { chaves[k] = 1; });
    Object.keys(chaves).forEach(function (k) {
      var r = R[k], m = M.r[k];
      if (!r) { if (m.p || (completo && !m.d)) mandar.push(k); return; }
      var rh = r.d ? null : hash(r.j);
      if (!m) { if (!r.d) receber[k] = r; else M.r[k] = { t: r.t, rt: r.t, d: 1 }; return; }
      if (r.d ? m.d : (!m.d && rh === m.h)) { m.p = 0; delete m.novo; m.t = m.rt = r.t; return; }
      if (!m.p) receber[k] = r;
      else if (m.novo) receber[k] = r;              /* primeira vez: vale o que já está na nuvem */
      else if (r.t === m.rt || m.t > r.t) mandar.push(k);
      else receber[k] = r;
    });
    por(MK, M);
    for (var i = 0; i < mandar.length; i++) {
      var k = mandar[i], m = M.r[k];
      if (!m.d && !(k in L)) continue;
      await enviar(c.uid, k, L[k], m);
      var N = meta(), n = N.r[k]; if (n && n.h === m.h && n.t === m.t) { n.p = 0; n.rt = m.t; delete n.novo; } por(MK, N);
    }
    var quer = Object.keys(receber).length;
    if (quer && (op.aplicar || (!tocou && Date.now() - inicio < 15000))) {
      await app.copia();
      varrer(); M = meta();
      var tocados = aplicar(receber);
      var novo = locais();
      Object.keys(receber).forEach(function (k) { var r = receber[k]; M.r[k] = r.d ? { t: r.t, rt: r.t, d: 1 } : { h: hash(novo[k]), t: r.t, rt: r.t, p: 0 }; });
      por(MK, M); quer = 0; app.recarregar(tocados);
    }
    novidades = quer > 0;
    M = meta(); if (!novidades) M.cursor = comeco; por(MK, M);
    var c2 = conta(); if (c2) { c2.ultima = Date.now(); por(SK, c2); }
  }
  function sincronizar(op) {
    if (rodando) return rodando.then(function () { return op && (op.aplicar || op.completo) ? sincronizar(op) : null; });
    if (!conta()) return Promise.resolve();
    rodando = ciclo(op || {}).then(function () { erro = ''; }, function (e) {
      erro = /TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH/.test(e.message) ? 'Entre de novo com e-mail e senha.' : /fetch|network|Load failed/i.test(e.message) ? 'Sem internet. Vai sincronizar quando voltar.' : 'Não sincronizou: ' + e.message;
    }).then(function () { rodando = null; app.aviso(); });
    return rodando;
  }

  async function entrar(email, senha) {
    var j;
    try { j = await pedir('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, password: senha, returnSecureToken: true }) }); }
    catch (e) { throw new Error(/INVALID|EMAIL_NOT_FOUND|MISSING/.test(e.message) ? 'E-mail ou senha incorretos.' : /TOO_MANY/.test(e.message) ? 'Muitas tentativas. Espere alguns minutos.' : 'Não consegui entrar. Verifique a internet.'); }
    var antes = ler(MK, null); if (antes && antes.uid !== j.localId) localStorage.removeItem(MK);
    token = j.idToken; expira = Date.now() + (+j.expiresIn - 120) * 1000;
    por(SK, { email: j.email, uid: j.localId, refresh: j.refreshToken });
    var M = meta(); M.uid = j.localId; M.cursor = 0; por(MK, M);
    await app.copia();
    await sincronizar({ aplicar: true, completo: true });
  }
  function sair() { localStorage.removeItem(SK); localStorage.removeItem(MK); token = null; novidades = false; erro = ''; app.aviso(); }

  window.RCSYNC = {
    iniciar: function (a) {
      app = a;
      setInterval(function () { if (document.hidden || !conta()) return; if (varrer()) sincronizar(); }, 8000);
      setInterval(function () { if (!document.hidden) sincronizar(); }, 180000);
      document.addEventListener('visibilitychange', function () { varrer(); sincronizar(); });
      window.addEventListener('online', function () { sincronizar(); });
      sincronizar({ completo: true });
    },
    tocar: function () { tocou = true; },
    entrar: entrar, sair: sair, sincronizar: sincronizar,
    estado: function () { var c = conta(); return { conta: c, pendentes: c ? varrer() : 0, novidades: novidades, erro: erro }; }
  };
})();
