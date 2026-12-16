/* Mostra R$, kg e % dentro dos campos e arruma a pontuação ao sair do campo.
   O símbolo é só um desenho de fundo: o valor do campo continua sendo apenas o número. */
(function () {
  'use strict';
  function regra(i) {
    var f = (i.getAttribute('data-f') || '').split('.').pop(), k = i.getAttribute('data-k') || '';
    var cat = (i.getAttribute('data-cat') || '').split(':')[1] || '', b = i.getAttribute('data-bind') || '';
    var kg0 = { u: 'kg', min: 0 }, kg2 = { u: 'kg', min: 2 }, rs = { u: 'R$', min: 2 }, pc = { u: '%', min: 2 };
    if ((i.getAttribute('data-f') || '').indexOf('p.') === 0) return f === 'pf' ? kg0 : f === 'rend' ? pc : null; /* partes do lote: cabeças, kg e % (o data-p aqui é o número da parte, não preço) */
    if (i.hasAttribute('data-pgp') || cat === 'preco' || b === 'ajuste' || f === 'pcomp' || f === 'pvend' || f === 'liq' || f === 'precoce' || k === 'arroba' || k === 'valor' || i.hasAttribute('data-n') || i.hasAttribute('data-p') || i.hasAttribute('data-cc')) return rs;
    if (i.hasAttribute('data-pgr') || cat === 'rend' || b === 'funrural' || b === 'senar' || f === 'rend' || f === 'pct' || k === 'pct') return pc;
    if (f === 'pf' || f === 'pe') return kg0;
    if (f === 'pc' || f === 'kg' || k === 'kg') return kg2;
    return null;
  }
  function arrumar(i, r) {
    var s = String(i.value).replace(/[^\d.,]/g, '');
    if (!s) return;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (r.u !== '%' && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = Number(s);
    if (isFinite(n)) i.value = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: r.min, maximumFractionDigits: 4 }).format(n);
  }
  function simbolo(i, r) {
    if (r.u === '%' && i.closest('.pc')) return; /* esse campo já tem o % */
    var antes = r.u === 'R$', estreito = i.offsetWidth > 0 && i.offsetWidth < 130;
    var tam = estreito ? 11 : 15, larg = Math.ceil(tam * 1.4);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + larg + '" height="' + (tam + 4) + '"><text x="' + (antes ? 0 : larg) + '" y="' + tam + '" text-anchor="' + (antes ? 'start' : 'end') + '" font-family="-apple-system,sans-serif" font-size="' + tam + '" font-weight="700" fill="#7d8a80">' + r.u + '</text></svg>';
    i.style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
    i.style.backgroundRepeat = 'no-repeat';
    i.style.backgroundPosition = (antes ? 'left ' : 'right ') + (estreito ? 5 : 12) + 'px center';
    i.style[antes ? 'paddingLeft' : 'paddingRight'] = (larg + (estreito ? 8 : 18)) + 'px';
  }
  function preparar() {
    var todos = document.querySelectorAll('input:not([data-un])');
    for (var n = 0; n < todos.length; n++) {
      var i = todos[n], r = regra(i);
      if (!r || !i.offsetParent) continue; /* escondido: tenta de novo quando aparecer */
      i.setAttribute('data-un', r.u);
      simbolo(i, r);
      if (i !== document.activeElement) arrumar(i, r);
    }
  }
  document.addEventListener('focusout', function (ev) { var i = ev.target, r = i && i.tagName === 'INPUT' && regra(i); if (r) arrumar(i, r); });
  var marcado = false;
  function agendar() { if (marcado) return; marcado = true; setTimeout(function () { marcado = false; preparar(); }, 0); }
  new MutationObserver(agendar).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
  window.addEventListener('resize', agendar);
  preparar();
})();
