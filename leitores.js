/* RC Gado — leitores de documentos (PDF) que chegam por e-mail.
   Tudo roda no aparelho: o PDF não sai do celular. Aqui só há funções puras (texto -> dados),
   para poder testar com os documentos reais sem guardar nenhum dado no repositório.
   Não lê CPF, CNPJ nem dados bancários de propósito. */
(function (root) {
  'use strict';

  /* "8.544,500" -> 8544.5 */
  function brn(s) {
    if (s == null) return null;
    s = String(s).trim().replace(/\s/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function r2(n) { return Math.round(n * 100) / 100; }
  function isoDe(d, m, a) { a = String(a); if (a.length === 2) a = '20' + a; return a + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2); }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  /* Junta os pedaços de texto do pdf.js em linhas (mesmo y), da esquerda para a direita.
     Espaço duplo marca um salto grande entre colunas. */
  function linhasDe(items) {
    var porY = [];
    items.forEach(function (it) {
      if (!it || !it.str || !it.transform) return;
      var y = it.transform[5], x = it.transform[4], w = it.width || 0, h = it.height || 8;
      var lin = null;
      for (var i = 0; i < porY.length; i++) { if (Math.abs(porY[i].y - y) <= Math.max(2, h * 0.35)) { lin = porY[i]; break; } }
      if (!lin) { lin = { y: y, it: [] }; porY.push(lin); }
      lin.it.push({ x: x, w: w, s: it.str });
    });
    porY.sort(function (a, b) { return b.y - a.y; });
    return porY.map(function (l) {
      l.it.sort(function (a, b) { return a.x - b.x; });
      var out = '', fim = null, ant = null;
      l.it.forEach(function (p) {
        if (fim == null) out = p.s;
        else if (p.x < fim - 1 && ant && p.s.indexOf(ant.s) === 0) {
          /* texto impresso duas vezes no mesmo lugar (acerto da JBS): fica só o mais completo */
          out = out.slice(0, out.length - ant.s.length) + p.s;
        } else if (p.x < fim - 1 && ant && ant.s.indexOf(p.s) === 0) {
          return;
        } else {
          var gap = p.x - fim;
          out += (gap > 14 ? '  ' : gap > 1.2 || /^\s|\s$/.test(out.slice(-1) + p.s[0]) ? ' ' : '') + p.s;
        }
        fim = p.x + p.w; ant = p;
      });
      return out.replace(/[ \t]+$/, '');
    }).filter(function (s) { return s.trim(); });
  }

  function detectar(texto) {
    var t = semAcento(texto).toUpperCase();
    if (/ROMANEIO DE ABATE/.test(t) && /SISBOV/.test(t)) return 'romaneio-jbs';
    if (/ACERTO DE COMPRA DE GADO/.test(t) && /(JBS|FRIBOI)/.test(t)) return 'acerto-jbs';
    if (/CONTRATO DE VENDA E COMPRA DE BOVINOS/.test(t)) return 'contrato-zanchetta';
    if (/RELATORIO DE PECUARISTA/.test(t) && /ACERTO DE ABATE/.test(t)) return 'acerto-zanchetta';
    return null;
  }

  function catDe(nome) {
    var n = semAcento(nome).toUpperCase();
    if (/NOVILHA/.test(n)) return 'novilha';
    if (/VACA/.test(n)) return 'vaca';
    if (/MARRUCO|TOURO/.test(n)) return 'touro';
    if (/BOI/.test(n)) return 'boi';
    if (/FEMEA/.test(n)) return 'femea';
    if (/MACHO/.test(n)) return 'macho';
    return null;
  }

  /* ---------------- Romaneio de abate da JBS ---------------- */
  var ANIMAL = /(\d{1,5})\s+(\d{3,4})\s+([FCI])\s+(\d+)\s+(\d[+=\-]?)\s+(\d+[.,]\d+)\s+(\d+[.,]\d+)\s+(\d+[.,]\d+)\s+(\d+[.,]\d+)/g;

  function lerRomaneioJBS(linhas) {
    var texto = linhas.join('\n'), avisos = [];
    var h = {};
    var m = /Pedido:\s*(\d+)\s*-\s*Carga:\s*(\d+)/.exec(texto); if (m) { h.pedido = m[1]; h.carga = m[2]; }
    m = /Data do Abate:\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(texto); if (m) h.data = isoDe(m[1], m[2], m[3]);
    m = /Terceiro:\s+(.+?)(?:\s{2,}|$)/m.exec(texto); if (m) h.terceiro = m[1].trim();
    m = /Terceiro entrega:\s+(.+?)(?:\s{2,}|$)/m.exec(texto); if (m) h.entrega = m[1].replace(/\s+[A-Z ]+\/[A-Z]{2}$/, '').trim();
    var faz = h.entrega || '';
    var partes = faz.split(/\s+-\s+/);
    h.fazenda = (partes[0] || '').replace(/^FAZENDA\s+/i, '').trim();

    var itens = [], atual = null, vistos = {}, dup = 0, notas = [];
    linhas.forEach(function (ln) {
      var mi = /Item:\s*\d+\s+(\d{4})\s+(.+?)\s*$/.exec(ln);
      if (mi) {
        atual = { codigo: mi[1], nome: mi[2].replace(/\s{2,}.*$/, '').trim(), animais: [] };
        atual.cat = catDe(atual.nome); itens.push(atual); return;
      }
      if (!atual) return;
      if (/^\s*(Legenda|Resumo)\b/.test(ln)) { atual = null; return; }
      var a; ANIMAL.lastIndex = 0;
      while ((a = ANIMAL.exec(ln))) {
        var seq = +a[1], p1 = brn(a[6]), p2 = brn(a[7]), tot = brn(a[8]), arr = brn(a[9]);
        if (vistos[seq]) { dup++; continue; }
        vistos[seq] = 1;
        atual.animais.push({ seq: seq, sexo: a[3], mat: +a[4], acab: a[5], p1: p1, p2: p2, kg: tot, arroba: arr });
      }
    });
    if (dup) avisos.push(dup + ' animal(is) repetido(s) no PDF foram ignorados.');

    var cats = [], tq = 0, tkg = 0;
    itens.forEach(function (it) {
      if (!it.animais.length) return;
      var sq = it.animais.map(function (x) { return x.seq; });
      var kg = r2(it.animais.reduce(function (s, x) { return s + x.kg; }, 0));
      var sexo = it.animais[0].sexo === 'F' ? 'f' : 'm';
      cats.push({
        codigo: it.codigo, nome: it.nome, cat: it.cat, sexo: sexo, q: it.animais.length, kg: kg,
        media: r2(kg / it.animais.length), seqIni: Math.min.apply(null, sq), seqFim: Math.max.apply(null, sq),
        arrobaMed: r2(kg / it.animais.length / 15)
      });
      tq += it.animais.length; tkg += kg;
    });
    /* confere com o "Total Abatido" que o próprio frigorífico imprime */
    m = /Total Abatido\s+([\d.,]+)\s+([\d.,]+)/.exec(texto);
    var conf = null;
    if (m) {
      conf = { q: Math.round(brn(m[1])), kg: brn(m[2]) };
      if (conf.q !== tq) avisos.push('O PDF diz ' + conf.q + ' cabeças e li ' + tq + '. Confira antes de preencher.');
      else if (Math.abs(conf.kg - tkg) > 0.5) avisos.push('O PDF diz ' + conf.kg + ' kg e a soma deu ' + r2(tkg) + ' kg. Confira antes de preencher.');
    } else avisos.push('Não achei o "Total Abatido" para conferir a soma.');
    /* sequência contínua? */
    cats.forEach(function (c) {
      var n = c.seqFim - c.seqIni + 1;
      if (n !== c.q) notas.push(c.nome + ': sequência de ' + c.seqIni + ' a ' + c.seqFim + ' tem ' + n + ' números, mas há ' + c.q + ' animais (' + (n - c.q) + ' do meio é de outra categoria).');
    });
    return { tipo: 'romaneio-jbs', frigorifico: 'JBS', cab: tq, kg: r2(tkg), cats: cats, conferePdf: conf, avisos: avisos, notas: notas,
      pedido: h.pedido, carga: h.carga, data: h.data, terceiro: h.terceiro, fazenda: h.fazenda, entrega: h.entrega };
  }

  /* ---------------- Acerto de compra da JBS ---------------- */
  function lerAcertoJBS(linhas) {
    var texto = linhas.join('\n'), avisos = [];
    var o = { tipo: 'acerto-jbs', frigorifico: 'JBS', linhas: [], avisos: avisos };
    var m = /Documento:\s*(\d+)/.exec(texto); if (m) o.documento = m[1];
    m = /Pedido:\s*(\d+)/.exec(texto); if (m) o.pedido = m[1];
    m = /Data:\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(texto); if (m) o.data = isoDe(m[1], m[2], m[3]);
    m = /Fornecedor:\s+(.+?)(?:\s{2,}|$)/m.exec(texto); if (m) o.fornecedor = m[1].trim();
    m = /Endere[cç]o:\s+(.+?)(?:\s{2,}|$)/mi.exec(texto); if (m) o.endereco = m[1].trim();
    m = /(?:^|\n)\s*1\s+(\d{2})\/(\d{2})\/(\d{2})\s+([\d.,]+)/.exec(texto);
    if (m) { o.vencimento = isoDe(m[1], m[2], m[3]); o.valorFatura = brn(m[4]); }
    var re = /^\s*(\d{4})\s+(.+?)\s+KG\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s*[CD]?\s*$/;
    linhas.forEach(function (ln) {
      var x = re.exec(ln); if (!x) return;
      var q = brn(x[3]), kg = brn(x[4]), preco = brn(x[5]), total = brn(x[6]);
      var calc = r2(kg / 15 * preco);
      var l = { codigo: x[1], nome: x[2].trim(), cat: catDe(x[2]), q: Math.round(q), kg: kg, preco: preco, total: total, calc: calc };
      if (Math.abs(calc - total) > 0.5) avisos.push(l.nome + ': ' + kg + ' kg ÷ 15 × ' + preco + ' dá ' + calc + ', mas o PDF mostra ' + total + '.');
      o.linhas.push(l);
    });
    m = /Total das Mercadorias:\s*([\d.,]+)/.exec(texto); if (m) o.totalMercadorias = brn(m[1]);
    m = /Total Qtde:\s*([\d.,]+)/.exec(texto); if (m) o.totalCab = Math.round(brn(m[1]));
    if (!o.linhas.length) avisos.push('Não achei as linhas de produtos (categoria, peso, preço).');
    var soma = r2(o.linhas.reduce(function (s, l) { return s + l.total; }, 0));
    if (o.totalMercadorias != null && Math.abs(soma - o.totalMercadorias) > 0.5) avisos.push('A soma das linhas (' + soma + ') difere do total do PDF (' + o.totalMercadorias + ').');
    var cab = o.linhas.reduce(function (s, l) { return s + l.q; }, 0);
    if (o.totalCab != null && cab !== o.totalCab) avisos.push('As linhas somam ' + cab + ' cabeças e o PDF diz ' + o.totalCab + '.');
    o.cab = cab; o.kg = r2(o.linhas.reduce(function (s, l) { return s + l.kg; }, 0));
    return o;
  }

  /* ---------------- Contrato de compra da Zanchetta ---------------- */
  function lerContratoZanchetta(linhas) {
    var t = linhas.join(' ').replace(/\s+/g, ' '), avisos = [];
    var o = { tipo: 'contrato-zanchetta', frigorifico: 'Zanchetta', itens: [], precos: [], avisos: avisos };
    var m = /VENDEDOR:\s*(.+?),\s*portador/i.exec(t); if (m) o.vendedor = m[1].trim();
    m = /respons[aá]vel pela\s+(.+?)\s*,\s*Cidade\s+(.+?)\s*,\s*no Estado/i.exec(t);
    if (m) { o.fazendaTxt = m[1].trim(); o.fazenda = m[1].replace(/^FAZENDA\s+/i, '').trim(); o.cidade = m[2].trim(); }
    m = /OBJETO[^-]{0,80}-\s*(.+?)\s*,?\s*que ser[aã]o abatid[ao]s?\s+no dia\s*(\d{2})\/(\d{2})\/(\d{4})/i.exec(t);
    if (m) {
      o.data = isoDe(m[2], m[3], m[4]);
      var re = /([A-ZÀ-Ú][A-ZÀ-Ú ]*?)\s*\((\d+)\)/g, x;
      while ((x = re.exec(m[1]))) o.itens.push({ nome: x[1].trim(), cat: catDe(x[1]), q: +x[2] });
    } else avisos.push('Não achei o objeto do contrato (categoria, quantidade e data do abate).');
    var pr = /importe de\s*R\$\s*([\d.,]+)\s*\(([^)]*)\)/gi, p;
    while ((p = pr.exec(t))) o.precos.push({ preco: brn(p[1]), nome: p[2].trim(), cat: catDe(p[2]) });
    m = /COMPRA\s+(\d+)\s+DIAS/i.exec(t); if (m) o.prazoDias = +m[1];
    o.funrural = /FUNRURAL/i.test(t) ? 'por negociação' : '';
    o.cab = o.itens.reduce(function (s, i) { return s + i.q; }, 0);
    if (!o.precos.length) avisos.push('Não achei o preço da arroba.');
    if (/CRIT[EÉ]RIOS DE CLASSIFICA/i.test(t)) avisos.push('A tabela de classificação (descontos por animal fora do padrão) é imagem e não foi lida.');
    return o;
  }


  /* ---------------- Acerto de abate da Zanchetta (relatório do pecuarista) ---------------- */
  function lerAcertoZanchetta(linhas) {
    var texto = linhas.join('\n'), avisos = [];
    var o = { tipo: 'acerto-zanchetta', frigorifico: 'Zanchetta', linhas: [], avisos: avisos };
    var m = /CONTRATO DE ABATE:\s*([\w-]+)/.exec(texto); if (m) { o.contratoCompleto = m[1]; o.contrato = (m[1].match(/(\d+)$/) || [])[1] || m[1]; }
    m = /ROMANEIO:\s*([\w-]+)/.exec(texto); if (m) o.romaneio = m[1];
    m = /DATA ABATE:\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(texto); if (m) o.data = isoDe(m[1], m[2], m[3]);
    m = /PESO:\s*(MORTO|VIVO)/.exec(texto); if (m) o.pesoTipo = m[1].toLowerCase();
    m = /PRODUTOR:\s*\d+\s*-\s*(.+?)(?:\s{2,}|$)/m.exec(texto); if (m) o.fornecedor = m[1].trim();
    m = /FAZENDA:\s*(.+?)(?:\s{2,}|$)/m.exec(texto); if (m) o.endereco = m[1].trim();
    m = /Cond\. Pagamento:\s*(.+?)(?:\s{2,}|$)/m.exec(texto); if (m) o.condicao = m[1].trim();
    m = /Pagamento em:\s*(\d{2})\/(\d{2})\/(\d{4})/.exec(texto); if (m) o.vencimento = isoDe(m[1], m[2], m[3]);
    var bloco = null, por = {}, re = /^\s*(\d+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s*$/;
    linhas.forEach(function (ln) {
      var mc = /CLASSIFICA[ÇC][ÃA]O:\s*(.+)$/.exec(ln);
      if (mc) { bloco = { nome: mc[1].replace(/,\s*$/, '').trim() }; bloco.cat = catDe(mc[1].replace(/DESCLASSIFICADO/g, '')); bloco.ruim = /LEVE|DESCLASSIFICADO/.test(semAcento(mc[1]).toUpperCase()); return; }
      if (/TOTAIS/.test(ln)) { bloco = null; return; }
      var x = re.exec(ln); if (!x || !bloco || !bloco.cat) return;
      var q = +x[1], kg = brn(x[4]), tot = brn(x[7]);
      var a = por[bloco.cat] || (por[bloco.cat] = { cat: bloco.cat, nome: bloco.cat, q: 0, kg: 0, total: 0, ruins: 0 });
      a.q += q; a.kg = r2(a.kg + kg); a.total = r2(a.total + tot); if (bloco.ruim) a.ruins += q;
    });
    var ks = Object.keys(por);
    Object.keys(por).forEach(function (k) { var a = por[k]; a.preco = a.kg ? r2(a.total / (a.kg / 15)) : 0; a.nome = ({ boi: 'Boi', vaca: 'Vaca', novilha: 'Novilha', touro: 'Touro' })[k] || k; o.linhas.push(a); });
    m = /TOTAIS\s+(\d+)\s+[\d.,]+\s+[\d.,]+\s+([\d.,]+)\s+[\d.,]+\s+[\d.,]+\s+([\d.,]+)/.exec(texto);
    var tq = m ? +m[1] : null, tkg = m ? brn(m[2]) : null, tv = m ? brn(m[3]) : null;
    m = /TOTAL MERCADORIAS:\s*([\d.,]+)/.exec(texto); if (m) o.totalMercadorias = brn(m[1]);
    m = /FUNRURAL[^\n]*?\(-\):\s*([\d.,]+)/.exec(texto); if (m) o.funrural = brn(m[1]);
    m = /DESCONTOS \(-\):\s*([\d.,]+)/.exec(texto); if (m) o.descontos = brn(m[1]);
    m = /ACR[ÉE]SCIMO \(\+\):\s*([\d.,]+)/.exec(texto); if (m) o.acrescimo = brn(m[1]);
    m = /ADIANTAMENTOS \(-\):\s*([\d.,]+)/.exec(texto); if (m) o.adiantamentos = brn(m[1]);
    m = /TOTAL L[ÍI]QUIDO:\s*([\d.,]+)/.exec(texto); if (m) o.liquido = brn(m[1]);
    if (o.linhas.length === 1 && o.totalMercadorias != null) { o.linhas[0].total = o.totalMercadorias; o.linhas[0].preco = o.linhas[0].kg ? r2(o.totalMercadorias / (o.linhas[0].kg / 15)) : 0; }
    o.cab = o.linhas.reduce(function (s, l) { return s + l.q; }, 0); o.kg = r2(o.linhas.reduce(function (s, l) { return s + l.kg; }, 0));
    var soma = r2(o.linhas.reduce(function (s, l) { return s + l.total; }, 0));
    if (!o.linhas.length) avisos.push('Não achei as classificações (boi, vaca, novilha) do acerto.');
    if (tq != null && tq !== o.cab) avisos.push('O PDF diz ' + tq + ' cabeças e li ' + o.cab + '.');
    if (tkg != null && Math.abs(tkg - o.kg) > 0.5) avisos.push('O PDF diz ' + tkg + ' kg e a soma deu ' + o.kg + '.');
    if (o.totalMercadorias != null && Math.abs(soma - o.totalMercadorias) > 0.5) avisos.push('A soma dos valores (' + soma + ') difere do total das mercadorias (' + o.totalMercadorias + ').');
    if (o.totalMercadorias != null && o.liquido != null) {
      var esperado = r2(o.totalMercadorias - (o.funrural || 0) - (o.descontos || 0) - (o.adiantamentos || 0) + (o.acrescimo || 0));
      if (Math.abs(esperado - o.liquido) > 0.5) avisos.push('Mercadorias menos descontos dá ' + esperado + ', mas o PDF mostra líquido de ' + o.liquido + '.');
    }
    var ruins = o.linhas.reduce(function (s, l) { return s + l.ruins; }, 0);
    if (ruins) o.notas = [ruins + ' animal(is) em classificação leve ou desclassificada: o desconto já vem no preço da linha.'];
    return o;
  }

  function ler(linhas) {
    var tipo = detectar(linhas.join('\n'));
    if (tipo === 'romaneio-jbs') return lerRomaneioJBS(linhas);
    if (tipo === 'acerto-jbs') return lerAcertoJBS(linhas);
    if (tipo === 'contrato-zanchetta') return lerContratoZanchetta(linhas);
    if (tipo === 'acerto-zanchetta') return lerAcertoZanchetta(linhas);
    return { tipo: null, avisos: ['Não reconheci este documento. Por enquanto leio: romaneio e acerto da JBS, contrato e acerto da Zanchetta.'] };
  }

  /* extrai as linhas de um PDF (ArrayBuffer) com o pdf.js carregado em lib */
  async function linhasDoPdf(lib, buf) {
    var pdf = await lib.getDocument({ data: buf }).promise, out = [];
    for (var i = 1; i <= pdf.numPages; i++) {
      var pg = await pdf.getPage(i), tc = await pg.getTextContent();
      out = out.concat(linhasDe(tc.items));
    }
    return out;
  }

  var api = { brn: brn, linhasDe: linhasDe, detectar: detectar, ler: ler, linhasDoPdf: linhasDoPdf,
    lerRomaneioJBS: lerRomaneioJBS, lerAcertoJBS: lerAcertoJBS, lerAcertoZanchetta: lerAcertoZanchetta, lerContratoZanchetta: lerContratoZanchetta };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RCLeitores = api;
})(typeof window !== 'undefined' ? window : this);
