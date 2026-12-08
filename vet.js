/* ===== Painel do veterinário (Confina Pro) — módulo separado =====
   Se este arquivo não carregar, o Confina Pro continua funcionando normalmente.
   Dados: cada item é um documento em  f/{fazendaId}/cfg/vtX_xxxx
     vtp_ protocolo sanitário · vtl_ lembrete ao proprietário · vtv_ visita técnica · vto_ ocorrência clínica
   Regras: só o veterinário (e o super admin) cria/edita/exclui; o proprietário só marca lembrete como feito. */
(function () {
  'use strict';
  const T = window.TIP;
  if (!T) return;
  const { fld, selF, kv, head, esc, fmt, fmtData, hoje, addDias, num, uid, sum, toast, sheet, closeModal, VIEWS, ACT, FORMS } = T;

  /* ---------- dados ---------- */
  const D = () => { const S = T.S; if (!S.vt) S.vt = { docs: [] }; if (!S.vt.docs) S.vt.docs = []; return S.vt.docs; };
  const of = t => D().filter(x => x.t === t);
  const byId = id => D().find(x => x.id === id);
  const PFX = { p: 'vtp_', l: 'vtl_', v: 'vtv_', o: 'vto_', d: 'vtd_' };
  const novo = o => { o.id = PFX[o.t] + uid(); D().push(o); return o; };
  const $ = id => document.getElementById(id);
  const F = { tab: 'resumo', pr: '' };
  const lotes = () => T.S.lotes || [];
  const nomeLote = id => (lotes().find(l => l.id === id) || {}).nome || '';
  const optLotes = (soAtivos) => (soAtivos ? lotes().filter(T.lotePresente) : lotes()).map(l => [l.id, l.nome]);
  const AC = ['Vacina', 'Vermífugo', 'Antiparasitário', 'Antibiótico/Tratamento', 'Pesagem', 'Exame', 'Ajuste de dieta', 'Outro'];
  const VIAS = ['', 'Subcutânea', 'Intramuscular', 'Oral', 'Pour-on', 'Intravenosa'];
  const TA = 'width:100%;padding:12px;border:1px solid #cfc7b5;border-radius:10px;font:inherit;background:#fff;min-height:84px';
  const ta = (id, lb, v, ph) => '<label for="' + id + '">' + lb + '</label><textarea id="' + id + '" rows="3" style="' + TA + '" placeholder="' + esc(ph || '') + '">' + esc(v || '') + '</textarea>';
  const val = id => ($(id) ? $(id).value.trim() : '');
  const vet = () => T.isVet();

  const st = document.createElement('style');
  st.textContent = '.vtc{display:block;padding:14px;text-align:left;border:2px solid var(--line);border-radius:14px;background:var(--card);color:inherit;text-decoration:none}.vtc b{display:block;font-size:15px}.vtc small{color:var(--mut);font-size:12.5px}.vtc.on{border-color:#F59E0B;background:#fff7e6}.vtat{display:grid;grid-template-columns:1fr 1fr;gap:10px}.vtat a{display:block;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:inherit;text-decoration:none;font-weight:700;font-size:14px}.vtat a small{display:block;font-weight:400;color:var(--mut);font-size:12px}';
  document.head.appendChild(st);

  /* ---------- helpers ---------- */
  const topo = a => '<div class="acts" style="margin-bottom:12px">'
    + '<a href="#painel" class="vtc' + (a === 'dono' ? ' on' : '') + '"><b>Visão do proprietário</b><small>Veja o painel como o usuário da fazenda vê</small></a>'
    + '<a href="#vet" class="vtc' + (a === 'vet' ? ' on' : '') + '"><b>Gestão veterinária</b><small>Bloqueios, formulações, protocolos e lembretes</small></a></div>';
  const stLemb = l => l.feito ? ['Feito', 'ok'] : !l.data ? ['Pendente', 'warn'] : l.data < hoje() ? ['Atrasado', 'bad'] : l.data === hoje() ? ['Hoje', 'warn'] : ['Pendente', 'mut'];
  const pend = () => of('l').filter(l => !l.feito).sort((a, b) => (a.data || '9') < (b.data || '9') ? -1 : 1);
  function waLink(txt) {
    const ph = String((T.S.cfg && T.S.cfg.donoWhats) || '').replace(/\D/g, '');
    if (!ph) { toast('Informe o WhatsApp do proprietário na aba Resumo'); return ''; }
    return 'https://wa.me/' + (ph.length <= 11 ? '55' + ph : ph) + '?text=' + encodeURIComponent(txt);
  }
  const fz = () => (T.S.cfg && T.S.cfg.fazenda) || 'Fazenda';
  function txtLemb(l) { return '*' + fz() + '* — recomendação do veterinário\n\n*' + l.titulo + '*' + (l.texto ? '\n' + l.texto : '') + (l.loteId ? '\nLote: ' + nomeLote(l.loteId) : '') + (l.data ? '\nPrazo: ' + fmtData(l.data) : ''); }
  const delBtn = (id, t) => '<button type="button" class="btn line block" style="margin-top:10px;color:var(--red)" data-act="vtDel" data-id="' + id + '">Excluir</button>';

  /* ---------- visão do veterinário ---------- */
  const TABSV = [['resumo', 'Resumo'], ['prot', 'Protocolos'], ['lemb', 'Lembretes'], ['visi', 'Visitas'], ['ocor', 'Ocorrências'], ['dieta', 'Dieta'], ['cocho', 'Cocho']];
  VIEWS.vet = () => {
    if (!vet()) return '<div class="card empty">Acesso restrito ao veterinário.</div>';
    const chips = '<div class="chips">' + TABSV.map(([id, t]) => '<button class="chip ' + (F.tab === id ? 'on' : '') + '" data-act="vtTab" data-id="' + id + '">' + t + (id === 'lemb' && pend().length ? ' (' + pend().length + ')' : '') + '</button>').join('') + '</div>';
    const body = { resumo: vResumo, prot: vProt, lemb: vLemb, visi: vVisi, ocor: vOcor, dieta: () => planoHtml(true), cocho: vCocho }[F.tab]();
    return head('Gestão veterinária', esc(fz())) + chips + body;
  };

  function vResumo() {
    const S = T.S, at = lotes().filter(T.lotePresente), B = S.cfg.bloq || {}, nb = Object.keys(B).filter(k => B[k]).length;
    const vis = of('v').sort((a, b) => a.data < b.data ? 1 : -1), ult = vis[0], prox = of('v').map(v => v.proxima).filter(d => d && d >= hoje()).sort()[0];
    const atras = pend().filter(l => l.data && l.data < hoje());
    const semProt = at.filter(l => !of('l').some(x => x.loteId === l.id && x.protId));
    const alertas = [];
    if (atras.length) alertas.push('<div class="row" data-act="vtTab" data-id="lemb"><div class="g"><b>' + atras.length + ' lembrete(s) atrasado(s)</b><span>O proprietário ainda não marcou como feito</span></div><span class="b bad">Ver</span></div>');
    if (of('p').length && semProt.length) alertas.push('<div class="row" data-act="vtTab" data-id="prot"><div class="g"><b>' + semProt.length + ' lote(s) sem protocolo aplicado</b><span>' + esc(semProt.slice(0, 3).map(l => l.nome).join(', ')) + (semProt.length > 3 ? '…' : '') + '</span></div><span class="b warn">Aplicar</span></div>');
    if (!of('p').length) alertas.push('<div class="row" data-act="vtTab" data-id="prot"><div class="g"><b>Nenhum protocolo cadastrado</b><span>Crie o protocolo sanitário da fazenda</span></div><span class="b mut">Criar</span></div>');
    if (!S.formulas.length) alertas.push('<a class="row" href="#formulas" style="text-decoration:none;color:inherit"><div class="g"><b>Nenhuma formulação cadastrada</b><span>O proprietário só consegue fazer a batida com as formulações que você cadastrar</span></div><span class="b warn">Criar</span></a>');
    return '<div class="card"><div class="kv">' + kv('Lotes ativos', at.length) + kv('Animais', S.animais.length) + kv('Formulações', S.formulas.length) + '</div><div class="kv" style="margin-top:10px">' + kv('Bloqueios ativos', nb) + kv('Lembretes pendentes', pend().length) + kv('Protocolos', of('p').length) + '</div></div>'
      + (alertas.length ? '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">Atenção</h3>' + alertas.join('') + '</div>' : '')
      + '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">Atalhos da fazenda</h3><div class="vtat">'
      + '<a href="#formulas">Formulações<small>' + S.formulas.length + ' cadastrada(s)</small></a>'
      + '<a href="#bloqueios">Bloqueios<small>' + (nb ? nb + ' ativo(s)' : 'nada bloqueado') + '</small></a>'
      + '<a href="#sanidade">Sanidade<small>lançamentos e custo</small></a>'
      + '<a href="#lotes">Lotes<small>' + at.length + ' ativo(s)</small></a>'
      + '<a href="#insumos">Insumos<small>composição dos ingredientes</small></a>'
      + '<a href="#batida">Batida<small>conferir o trato</small></a></div></div>'
      + '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">Visitas técnicas</h3><div class="kv">' + kv('Última visita', ult ? fmtData(ult.data) : '—') + kv('Próxima visita', prox ? fmtData(prox) : '—') + '</div></div>'
      + '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">WhatsApp do proprietário</h3><p class="note" style="margin:0 0 8px">Usado para enviar lembretes e resumos de visita pelo WhatsApp.</p>'
      + fld('vt-wa', 'Número com DDD', S.cfg.donoWhats || '', { type: 'tel' }) + '<button class="btn block" style="margin-top:10px" data-act="vtWaSave">Salvar número</button></div>';
  }

  /* ---------- protocolos ---------- */
  function vProt() {
    const L = of('p').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const h = '<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn sm" data-act="vtPNovo">+ Protocolo</button></div>';
    if (!L.length) return h + '<div class="card empty">Cadastre o protocolo sanitário indicado para a fazenda (vacinas, vermífugos e manejos com o dia de cada um). Depois é só aplicar a um lote que os lembretes são criados sozinhos.</div>';
    return h + L.map(p => {
      const E = (p.etapas || []).slice().sort((a, b) => num(a.dia) - num(b.dia));
      return '<div class="card" style="margin-bottom:12px"><div class="row" data-act="vtPEd" data-id="' + p.id + '" style="border:0;padding-top:0"><div class="g"><b>' + esc(p.nome) + '</b><span>' + esc(p.cat || 'Geral') + ' · ' + E.length + ' etapa(s)</span></div><span class="b mut">Editar</span></div>'
        + (E.length ? E.map(e => '<div class="row" data-act="vtEEd" data-id="' + p.id + '" data-i="' + (p.etapas.indexOf(e)) + '"><div class="g"><b>D' + (num(e.dia) >= 0 ? '+' : '') + num(e.dia) + ' · ' + esc(e.acao || '') + (e.produto ? ' — ' + esc(e.produto) : '') + '</b><span>' + esc([e.dose, e.via, e.obs].filter(x => x).join(' · ')) + '</span></div></div>').join('') : '<p class="note">Sem etapas ainda.</p>')
        + '<div class="acts"><button class="btn sm sec" data-act="vtENova" data-id="' + p.id + '">+ Etapa</button><button class="btn sm" data-act="vtAplicar" data-id="' + p.id + '">Aplicar a um lote</button></div></div>';
    }).join('');
  }
  function mProt(id) {
    const p = id ? byId(id) : { nome: '', cat: '', obs: '' };
    if (!p) return;
    sheet('<h2>' + (id ? 'Protocolo' : 'Novo protocolo') + '</h2><form data-form="vtP" data-id="' + (id || '') + '">' + fld('vp-n', 'Nome do protocolo', p.nome, { txt: 1, ph: 'Ex.: Entrada de bezerros' })
      + selF('vp-c', 'Aplica-se a', ['Entrada no confinamento', 'Adaptação', 'Crescimento', 'Engorda', 'Terminação', 'Geral'].map(x => [x, x]), p.cat || 'Entrada no confinamento')
      + ta('vp-o', 'Observações (opcional)', p.obs) + '<button class="btn block" style="margin-top:12px">Salvar</button></form>' + (id ? delBtn(id) : ''));
  }
  FORMS.vtP = () => {
    const id = document.querySelector('[data-form=vtP]').dataset.id, nome = val('vp-n'); if (!nome) return toast('Informe o nome');
    const o = id ? byId(id) : novo({ t: 'p', etapas: [] }); Object.assign(o, { nome, cat: $('vp-c').value, obs: val('vp-o') }); if (!o.obs) delete o.obs;
    T.save(); closeModal(); F.tab = 'prot'; T.render(false); toast('Protocolo salvo');
  };
  function mEtapa(pid, i) {
    const p = byId(pid); if (!p) return;
    const e = i === '' ? { dia: 0, acao: 'Vacina' } : (p.etapas || [])[+i]; if (!e) return;
    sheet('<h2>' + (i === '' ? 'Nova etapa' : 'Etapa') + '</h2><p class="note" style="margin:0 0 10px">' + esc(p.nome) + '</p><form data-form="vtE" data-id="' + pid + '" data-i="' + i + '">'
      + fld('ve-d', 'Dia (0 = entrada do lote; 14 = 14 dias depois)', String(num(e.dia)), { type: 'number', ph: '0' })
      + selF('ve-a', 'O que fazer', AC.map(x => [x, x]), e.acao || 'Vacina')
      + fld('ve-p', 'Produto (opcional)', e.produto || '', { txt: 1, ph: 'Ex.: Ivermectina 1%' })
      + '<div class="cfgrow">' + fld('ve-o', 'Dose', e.dose || '', { txt: 1, ph: 'Ex.: 1 mL / 50 kg' }) + selF('ve-v', 'Via', VIAS.map(x => [x, x || '—']), e.via || '') + '</div>'
      + fld('ve-x', 'Observação (opcional)', e.obs || '', { txt: 1 }) + '<button class="btn block" style="margin-top:12px">Salvar etapa</button></form>'
      + (i !== '' ? '<button type="button" class="btn line block" style="margin-top:10px;color:var(--red)" data-act="vtEDel" data-id="' + pid + '" data-i="' + i + '">Excluir etapa</button>' : ''));
  }
  FORMS.vtE = () => {
    const f = document.querySelector('[data-form=vtE]'), p = byId(f.dataset.id), i = f.dataset.i; if (!p) return;
    const dia = Math.round(num($('ve-d').value.replace(',', '.'))); const o = { dia, acao: $('ve-a').value, produto: val('ve-p'), dose: val('ve-o'), via: $('ve-v').value, obs: val('ve-x') };
    Object.keys(o).forEach(k => { if (o[k] === '' && k !== 'dia') delete o[k]; });
    if (!p.etapas) p.etapas = []; if (i === '') p.etapas.push(o); else p.etapas[+i] = o;
    T.save(); closeModal(); F.tab = 'prot'; T.render(false); toast('Etapa salva');
  };
  function mAplicar(pid) {
    const p = byId(pid); if (!p) return;
    if (!(p.etapas || []).length) return toast('Cadastre as etapas primeiro');
    const L = optLotes(true); if (!L.length) return toast('Não há lote ativo');
    sheet('<h2>Aplicar protocolo</h2><p class="note" style="margin:0 0 10px">' + esc(p.nome) + ': cria um lembrete para cada etapa, com a data certa, e o proprietário recebe no painel dele.</p><form data-form="vtA" data-id="' + pid + '">'
      + selF('va-l', 'Lote', L, L[0][0]) + fld('va-d', 'Dia 0 (data de entrada)', (lotes().find(l => l.id === L[0][0]) || {}).inicio || hoje(), { type: 'date' })
      + '<button class="btn block" style="margin-top:12px">Criar lembretes</button></form>');
  }
  FORMS.vtA = () => {
    const p = byId(document.querySelector('[data-form=vtA]').dataset.id), lid = $('va-l').value, d0 = $('va-d').value; if (!p || !d0) return toast('Informe a data');
    let n = 0;
    (p.etapas || []).forEach((e, i) => {
      if (of('l').some(l => l.protId === p.id && l.loteId === lid && l.etapa === i)) return;
      novo({ t: 'l', titulo: e.acao + (e.produto ? ' — ' + e.produto : ''), texto: [e.dose ? 'Dose: ' + e.dose : '', e.via ? 'Via: ' + e.via : '', e.obs || '', 'Protocolo: ' + p.nome].filter(x => x).join(' · '), data: addDias(d0, num(e.dia)), prior: 'normal', loteId: lid, protId: p.id, etapa: i, feito: false, criadoEm: new Date().toISOString() }); n++;
    });
    T.save(); closeModal(); F.tab = 'lemb'; T.render(false); toast(n ? n + ' lembrete(s) criado(s)' : 'Esse protocolo já foi aplicado a esse lote');
  };

  /* ---------- lembretes ---------- */
  function vLemb() {
    const h = '<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn sm" data-act="vtLNovo">+ Lembrete</button></div>';
    const P = pend(), Fz = of('l').filter(l => l.feito).sort((a, b) => (a.feitoEm || '') < (b.feitoEm || '') ? 1 : -1).slice(0, 10);
    if (!P.length && !Fz.length) return h + '<div class="card empty">Nenhum lembrete. Crie um aviso para o proprietário (ex.: pesar o lote, trocar o sal, vacinar) ou aplique um protocolo a um lote.</div>';
    const row = l => { const [s, c] = stLemb(l); return '<div class="row" data-act="vtLEd" data-id="' + l.id + '"><div class="g"><b>' + esc(l.titulo) + (l.prior === 'alta' ? ' ❗' : '') + '</b><span>' + (l.data ? fmtData(l.data) : 'sem prazo') + (l.loteId ? ' · ' + esc(nomeLote(l.loteId)) : '') + '</span></div><span class="b ' + c + '">' + s + '</span></div>'; };
    return h + '<div class="card"><h3 style="margin:0 0 4px">Pendentes (' + P.length + ')</h3>' + (P.length ? P.map(row).join('') : '<p class="note">Tudo em dia.</p>') + '</div>'
      + (Fz.length ? '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">Feitos recentemente</h3>' + Fz.map(row).join('') + '</div>' : '');
  }
  function mLemb(id) {
    const l = id ? byId(id) : { titulo: '', texto: '', data: hoje(), prior: 'normal', loteId: '' };
    if (!l) return;
    sheet('<h2>' + (id ? 'Lembrete' : 'Novo lembrete') + '</h2><form data-form="vtL" data-id="' + (id || '') + '">' + fld('vl-t', 'Título', l.titulo, { txt: 1, ph: 'Ex.: Pesar o lote 3' }) + ta('vl-x', 'Mensagem para o proprietário', l.texto)
      + '<div class="cfgrow">' + fld('vl-d', 'Prazo', l.data || '', { type: 'date' }) + selF('vl-p', 'Prioridade', [['normal', 'Normal'], ['alta', 'Alta']], l.prior || 'normal') + '</div>'
      + selF('vl-l', 'Lote (opcional)', optLotes(false), l.loteId || '', 'Fazenda toda')
      + '<button class="btn block" style="margin-top:12px">Salvar</button></form>'
      + (id ? '<div class="acts"><button type="button" class="btn sm sec" data-act="vtWa" data-id="' + id + '">Enviar no WhatsApp</button><button type="button" class="btn sm sec" data-act="vtFeito" data-id="' + id + '">' + (l.feito ? 'Reabrir' : 'Marcar feito') + '</button></div>' + delBtn(id) : ''));
  }
  FORMS.vtL = () => {
    const id = document.querySelector('[data-form=vtL]').dataset.id, titulo = val('vl-t'); if (!titulo) return toast('Informe o título');
    const o = id ? byId(id) : novo({ t: 'l', feito: false, criadoEm: new Date().toISOString() });
    Object.assign(o, { titulo, texto: val('vl-x'), data: $('vl-d').value, prior: $('vl-p').value, loteId: $('vl-l').value });
    ['texto', 'data', 'loteId'].forEach(k => { if (!o[k]) delete o[k]; });
    T.save(); closeModal(); F.tab = 'lemb'; T.render(false); toast('Lembrete salvo');
  };

  /* ---------- visitas técnicas ---------- */
  function vVisi() {
    const h = '<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn sm" data-act="vtVNova">+ Visita</button></div>';
    const L = of('v').sort((a, b) => a.data < b.data ? 1 : -1);
    if (!L.length) return h + '<div class="card empty">Registre cada visita técnica: o que encontrou e o que recomenda. O proprietário vê o histórico no painel dele.</div>';
    return h + '<div class="card">' + L.map(v => '<div class="row" data-act="vtVEd" data-id="' + v.id + '"><div class="g"><b>' + fmtData(v.data) + (v.loteId ? ' · ' + esc(nomeLote(v.loteId)) : '') + '</b><span>' + esc((v.achados || v.recomend || '').slice(0, 80)) + '</span></div>' + (v.proxima ? '<span class="b mut">Próx. ' + fmtData(v.proxima) + '</span>' : '') + '</div>').join('') + '</div>';
  }
  function mVisi(id) {
    const v = id ? byId(id) : { data: hoje(), achados: '', recomend: '', loteId: '', proxima: '' };
    if (!v) return;
    sheet('<h2>' + (id ? 'Visita técnica' : 'Nova visita técnica') + '</h2><form data-form="vtV" data-id="' + (id || '') + '">' + '<div class="cfgrow">' + fld('vv-d', 'Data', v.data, { type: 'date' }) + fld('vv-n', 'Próxima visita', v.proxima || '', { type: 'date' }) + '</div>'
      + selF('vv-l', 'Lote (opcional)', optLotes(false), v.loteId || '', 'Fazenda toda') + ta('vv-a', 'O que encontrei', v.achados, 'Estado dos animais, cocho, água, instalações, consumo…') + ta('vv-r', 'Recomendações', v.recomend, 'O que o proprietário deve fazer')
      + (id ? '' : '<label class="chk"><input type="checkbox" id="vv-lb"> Enviar as recomendações como lembrete ao proprietário</label>')
      + '<button class="btn block" style="margin-top:12px">Salvar visita</button></form>'
      + (id ? '<div class="acts"><button type="button" class="btn sm sec" data-act="vtVWa" data-id="' + id + '">Enviar resumo no WhatsApp</button></div>' + delBtn(id) : ''));
  }
  FORMS.vtV = () => {
    const id = document.querySelector('[data-form=vtV]').dataset.id, data = $('vv-d').value; if (!data) return toast('Informe a data');
    const o = id ? byId(id) : novo({ t: 'v' });
    Object.assign(o, { data, proxima: $('vv-n').value, loteId: $('vv-l').value, achados: val('vv-a'), recomend: val('vv-r') });
    ['proxima', 'loteId', 'achados', 'recomend'].forEach(k => { if (!o[k]) delete o[k]; });
    if (!id && $('vv-lb') && $('vv-lb').checked && o.recomend) novo({ t: 'l', titulo: 'Recomendações da visita de ' + fmtData(data), texto: o.recomend, data: o.proxima || '', prior: 'normal', loteId: o.loteId || '', feito: false, criadoEm: new Date().toISOString() });
    T.save(); closeModal(); F.tab = 'visi'; T.render(false); toast('Visita salva');
  };

  /* ---------- ocorrências clínicas ---------- */
  function vOcor() {
    const h = '<div style="display:flex;justify-content:flex-end;margin-bottom:10px"><button class="btn sm" data-act="vtONova">+ Ocorrência</button></div>';
    const L = of('o').sort((a, b) => a.data < b.data ? 1 : -1);
    if (!L.length) return h + '<div class="card empty">Registre ocorrências clínicas: doença, diagnóstico, tratamento e resultado, por animal ou lote.</div>';
    const cor = { Tratando: 'warn', Recuperado: 'ok', Morte: 'bad', Descarte: 'bad' };
    return h + '<div class="card">' + L.map(o => '<div class="row" data-act="vtOEd" data-id="' + o.id + '"><div class="g"><b>' + fmtData(o.data) + ' · ' + esc(o.diag || 'Ocorrência') + '</b><span>' + esc([o.brinco ? 'Brinco ' + o.brinco : '', o.loteId ? nomeLote(o.loteId) : '', o.trat].filter(x => x).join(' · ')) + '</span></div><span class="b ' + (cor[o.res] || 'mut') + '">' + esc(o.res || 'Tratando') + '</span></div>').join('') + '</div>';
  }
  function mOcor(id) {
    const o = id ? byId(id) : { data: hoje(), res: 'Tratando' };
    if (!o) return;
    sheet('<h2>' + (id ? 'Ocorrência' : 'Nova ocorrência') + '</h2><form data-form="vtO" data-id="' + (id || '') + '">' + '<div class="cfgrow">' + fld('vo-d', 'Data', o.data, { type: 'date' }) + fld('vo-b', 'Brinco (opcional)', o.brinco || '', { txt: 1 }) + '</div>'
      + selF('vo-l', 'Lote (opcional)', optLotes(false), o.loteId || '', '—') + fld('vo-g', 'Diagnóstico / sinais', o.diag || '', { txt: 1, ph: 'Ex.: acidose, pneumonia, timpanismo' }) + ta('vo-t', 'Tratamento', o.trat, 'Produto, dose, dias')
      + selF('vo-r', 'Situação', ['Tratando', 'Recuperado', 'Descarte', 'Morte'].map(x => [x, x]), o.res || 'Tratando') + '<button class="btn block" style="margin-top:12px">Salvar</button></form>' + (id ? delBtn(id) : ''));
  }
  FORMS.vtO = () => {
    const id = document.querySelector('[data-form=vtO]').dataset.id, data = $('vo-d').value; if (!data) return toast('Informe a data');
    const o = id ? byId(id) : novo({ t: 'o' });
    Object.assign(o, { data, brinco: val('vo-b'), loteId: $('vo-l').value, diag: val('vo-g'), trat: val('vo-t'), res: $('vo-r').value });
    ['brinco', 'loteId', 'diag', 'trat'].forEach(k => { if (!o[k]) delete o[k]; });
    T.save(); closeModal(); F.tab = 'ocor'; T.render(false); toast('Ocorrência salva');
  };

  /* ---------- visão do proprietário: "Do veterinário" ---------- */
  VIEWS.vetinfo = () => {
    const P = pend(), pr = of('p').sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), vs = of('v').sort((a, b) => a.data < b.data ? 1 : -1).slice(0, 8);
    const row = l => { const [s, c] = stLemb(l); return '<div class="row" style="cursor:default"><div class="g"><b>' + esc(l.titulo) + (l.prior === 'alta' ? ' ❗' : '') + '</b><span>' + (l.texto ? esc(l.texto) + '<br>' : '') + (l.data ? 'Prazo ' + fmtData(l.data) : 'sem prazo') + (l.loteId ? ' · ' + esc(nomeLote(l.loteId)) : '') + '</span></div><div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><span class="b ' + c + '">' + s + '</span><button class="btn sm" data-act="vtFeito" data-id="' + l.id + '">Feito</button></div></div>'; };
    return head('Recomendações veterinárias', 'Lembretes, protocolo e visitas do veterinário')
      + '<div class="card"><h3 style="margin:0 0 4px">Lembretes (' + P.length + ')</h3>' + (P.length ? P.map(row).join('') : '<p class="note">Nenhum lembrete pendente.</p>') + '</div>'
      + (pr.length ? '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">Protocolo sanitário</h3>' + pr.map(p => '<p style="margin:10px 0 2px"><b>' + esc(p.nome) + '</b> <span class="note">· ' + esc(p.cat || 'Geral') + '</span></p>' + (p.etapas || []).slice().sort((a, b) => num(a.dia) - num(b.dia)).map(e => '<div class="note" style="margin:2px 0">D' + (num(e.dia) >= 0 ? '+' : '') + num(e.dia) + ' · ' + esc(e.acao || '') + (e.produto ? ' — ' + esc(e.produto) : '') + (e.dose ? ' (' + esc(e.dose) + (e.via ? ', ' + esc(e.via.toLowerCase()) : '') + ')' : '') + '</div>').join('')).join('') + '</div>' : '')
      + (vs.length ? '<div class="card" style="margin-top:12px"><h3 style="margin:0 0 4px">Últimas visitas</h3>' + vs.map(v => '<div style="padding:10px 0;border-bottom:1px solid var(--line)"><b>' + fmtData(v.data) + (v.loteId ? ' · ' + esc(nomeLote(v.loteId)) : '') + '</b>' + (v.achados ? '<div class="note" style="margin:4px 0 0">Encontrado: ' + esc(v.achados) + '</div>' : '') + (v.recomend ? '<div class="note" style="margin:4px 0 0">Recomendação: ' + esc(v.recomend) + '</div>' : '') + (v.proxima ? '<div class="note" style="margin:4px 0 0">Próxima visita: ' + fmtData(v.proxima) + '</div>' : '') + '</div>').join('') + '</div>' : '');
  };

  /* ---------- painel: cartões no topo ---------- */
  const painel0 = VIEWS.painel;
  VIEWS.painel = () => {
    if (vet()) return painel0();
    const P = pend();
    const card = P.length ? '<div class="card" style="margin-bottom:12px;border-color:#F59E0B"><div class="row" style="border:0;padding:0" onclick="location.hash=\'#vetinfo\'"><div class="g"><b>Recomendações do veterinário (' + P.length + ')</b><span>' + esc(P[0].titulo) + (P.length > 1 ? ' e mais ' + (P.length - 1) : '') + '</span></div><span class="b warn">Ver</span></div></div>' : '';
    return card + painel0();
  };

  /* ---------- leitura de cocho ----------
     Percentuais (nota 1 = aumentar, nota 3 = diminuir) são do veterinário: doc cfg/vtc_cocho.
     Leituras: docs cfg/lc_xxx (o proprietário também grava). */
  const LC = () => { const S = T.S; if (!S.lc) S.lc = { docs: [] }; if (!S.lc.docs) S.lc.docs = []; return S.lc.docs; };
  const ccCfg = () => { const c = D().find(x => x.t === 'c'); return c ? { aum: num(c.aum), dim: num(c.dim), def: false } : { aum: 10, dim: 10, def: true }; };
  const ccAdj = (nota, c) => nota === 1 ? c.aum : nota === 3 ? -c.dim : 0;
  const ccTxt = nota => nota === 1 ? 'Aumentar o trato' : nota === 3 ? 'Diminuir o trato' : 'Manter o trato';
  const ccNome = ['', 'Nota 1', 'Nota 2', 'Nota 3'];
  const ccCor = n => n === 1 ? '#c0392b' : n === 3 ? '#b8860b' : '#237a3f';
  function vCocho() {
    const c = ccCfg();
    return '<div class="card"><h3>Leitura de cocho</h3><p class="note" style="margin:0 0 10px">Defina quanto o trato muda a cada nota. O proprietário só vê esses valores e aplica na leitura de cocho dele.</p>'
      + '<div class="kv" style="grid-template-columns:1fr 1fr 1fr">' + kv('Nota 1', 'aumentar') + kv('Nota 2', 'manter') + kv('Nota 3', 'diminuir') + '</div>'
      + '<div class="cfgrow" style="margin-top:10px">' + fld('cc-a', 'Nota 1: aumentar (%)', String(c.aum).replace('.', ',')) + fld('cc-d', 'Nota 3: diminuir (%)', String(c.dim).replace('.', ',')) + '</div>'
      + (c.def ? '<p class="note">Ainda não definido: valendo 10% e 10% como padrão.</p>' : '')
      + '<button type="button" class="btn block" data-act="vtCcSave">Salvar percentuais</button></div>'
      + '<div class="card"><a class="row" href="#cocho"><div class="g"><b>Abrir a leitura de cocho</b><span>Registrar notas por lote e ver o ajuste do trato</span></div></a></div>';
  }
  F.cd = '';

  /* ---------- plano de dieta e tratos (só o veterinário edita) ----------
     doc cfg/vtd_xxxx: { t:'d', loteId, formulaId, consMS (% do peso vivo, na matéria seca), tratos:[{h:'06:00', pct:35}] } */
  const plano = id => of('d').find(x => x.loteId === id);
  const insNome = id => ((T.S.insumos || []).find(i => i.id === id) || {}).nome || '(removido)';
  function pCalc(l, p) {
    const f = T.formulaDe(p.formulaId); if (!f) return null;
    const q = T.loteQtd(l), pv = (T.loteCalc(l) || {}).pesoHoje || 0, ms = (T.formCalc(f) || {}).ms || 0;
    const msKg = pv * num(p.consMS) / 100 * q, mn = ms > 0 ? msKg / (ms / 100) : 0;
    const r = (T.S.lc && T.S.lc.docs || []).find(x => x.t === 'r' && x.loteId === l.id && x.d === hoje());
    const adj = r ? r.pct || 0 : 0, uso = mn * (1 + adj / 100);
    return { f, q, pv, ms, msKg, mn, r, adj, uso };
  }
  function planoHtml(edit) {
    const ls = lotes().filter(T.lotePresente);
    const cards = ls.map(l => {
      const p = plano(l.id), a = T.areaDe(l.areaId);
      const top = '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:16px">' + esc(l.nome) + '</b><span class="mut" style="font-size:12px">' + esc(a ? a.nome : '') + '</span></div>';
      if (!p) return '<div class="card">' + top + '<p class="note" style="margin:6px 0">Sem plano de trato definido pelo veterinário.</p>' + (edit && vet() ? '<button type="button" class="btn sm" data-act="vtDNovo" data-l="' + l.id + '">Montar plano</button>' : '') + '</div>';
      const c = pCalc(l, p);
      if (!c) return '<div class="card">' + top + '<p class="note">A formulação deste plano não existe mais.</p>' + (edit && vet() ? '<button type="button" class="btn sm" data-act="vtDEd" data-id="' + p.id + '">Editar plano</button>' : '') + '</div>';
      const tr = (p.tratos || []).map((t, i) => {
        const kg = c.uso * num(t.pct) / 100;
        const ing = (c.f.ing || []).map(g => '<tr><td>' + esc(insNome(g.id)) + '</td><td style="text-align:right">' + fmt(kg * num(g.pct) / 100, 1) + ' kg</td></tr>').join('');
        return '<div style="border-top:1px solid var(--line);padding:8px 0"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><b>' + (i + 1) + 'º trato' + (t.h ? ' · ' + esc(t.h) : '') + '</b> <span class="mut">' + fmt(t.pct, 1) + '%</span><br><b style="font-size:18px">' + fmt(kg, 0) + ' kg</b> <span class="mut">na matéria natural</span></div>'
          + '<button type="button" class="btn sm" data-act="vtBat" data-l="' + l.id + '" data-i="' + i + '">Fazer batida</button></div>'
          + '<details style="margin-top:4px"><summary class="mut" style="cursor:pointer;font-size:13px">Ingredientes deste trato</summary><table style="margin-top:4px">' + ing + '</table></details></div>';
      }).join('');
      const tot = sum(p.tratos || [], t => num(t.pct));
      return '<div class="card">' + top
        + '<div class="kv" style="grid-template-columns:repeat(3,1fr);margin-top:8px">' + kv('Cabeças', fmt(c.q)) + kv('Peso médio', fmt(c.pv, 0) + ' kg') + kv('Consumo (MS)', fmt(num(p.consMS), 2).replace(/,00$/, '') + '% PV') + '</div>'
        + '<p class="note" style="margin:8px 0 2px"><b>' + esc(c.f.nome) + '</b> · MS da dieta ' + fmt(c.ms, 1) + '% · ' + fmt(c.msKg, 0) + ' kg de MS/dia → <b>' + fmt(c.mn, 0) + ' kg/dia</b> na matéria natural</p>'
        + (c.r ? '<p class="note" style="margin:2px 0;color:' + ccCor(c.r.nota) + '"><b>Leitura de cocho de hoje: nota ' + c.r.nota + ' (' + (c.adj ? (c.adj > 0 ? '+' : '−') + fmt(Math.abs(c.adj), 1) + '%' : 'manter') + ')</b> · trato do dia: <b>' + fmt(c.uso, 0) + ' kg</b></p>' : '')
        + (Math.abs(tot - 100) > 0.01 ? '<p class="note" style="color:var(--red)">Os tratos somam ' + fmt(tot, 1) + '%: ajuste para 100%.</p>' : '')
        + tr + (edit && vet() ? '<button type="button" class="btn line sm" style="margin-top:8px" data-act="vtDEd" data-id="' + p.id + '">Editar plano</button>' : '') + '</div>';
    }).join('');
    return head('Plano de trato', vet() ? 'Dieta, consumo na matéria seca e divisão dos tratos de cada lote' : 'Definido pelo veterinário · somente consulta')
      + (cards || '<div class="card empty">Nenhum lote ativo.</div>');
  }
  VIEWS.plano = () => planoHtml(true);
  function mPlano(lid, id) {
    const l = lotes().find(x => x.id === lid), p = id ? byId(id) : null;
    const tr = (p && p.tratos && p.tratos.length ? p.tratos : [{ h: '07:00', pct: 35 }, { h: '12:00', pct: 30 }, { h: '17:00', pct: 35 }]).slice(0, 6);
    while (tr.length < 6) tr.push({ h: '', pct: '' });
    const fs = (T.S.formulas || []).filter(f => f.ativa !== false).map(f => [f.id, f.nome]);
    sheet('<h2>Plano de trato · ' + esc(l ? l.nome : '') + '</h2><form data-form="vtD" data-l="' + lid + '" data-id="' + (id || '') + '">'
      + selF('pd-f', 'Dieta (formulação)', fs, p ? p.formulaId : '', 'Selecione…')
      + fld('pd-c', 'Consumo na matéria seca (% do peso vivo)', p ? String(p.consMS).replace('.', ',') : '')
      + '<label style="margin-top:12px">Tratos do dia (horário e % do total)</label>'
      + tr.map((t, i) => '<div class="cfgrow" style="margin-top:6px"><input id="pd-h' + i + '" type="time" value="' + esc(t.h || '') + '"><input id="pd-p' + i + '" inputmode="decimal" placeholder="% do total" value="' + esc(t.pct === '' ? '' : String(t.pct).replace('.', ',')) + '"></div>').join('')
      + '<div id="pd-soma" style="margin-top:10px;padding:10px 12px;border-radius:10px;font-weight:700;text-align:center"></div>'
      + '<p class="note">Deixe em branco os tratos que não usar. A soma precisa fechar 100%.</p><button class="btn block" style="margin-top:8px">Salvar plano</button></form>' + (id ? delBtn(id) : ''));
    pdSoma();
  }
  /* soma dos tratos ao vivo: verde em 100%, amarelo se falta, vermelho se passou */
  function pdSoma() {
    const el = document.getElementById('pd-soma'); if (!el) return;
    let tot = 0; for (let i = 0; i < 6; i++) { const e = document.getElementById('pd-p' + i); if (e) { const v = num(String(e.value).replace(',', '.')); if (v > 0) tot += v; } }
    tot = Math.round(tot * 100) / 100;
    const ok = Math.abs(tot - 100) < 0.01, dif = Math.round((100 - tot) * 100) / 100;
    el.style.background = ok ? '#DCFCE7' : tot > 100 ? '#FEE2E2' : '#FEF3C7';
    el.style.color = ok ? '#166534' : tot > 100 ? '#991B1B' : '#92400E';
    el.textContent = ok ? 'Soma: 100% ✓ fechou' : 'Soma: ' + fmt(tot, 1) + '% · ' + (tot > 100 ? 'passou ' + fmt(-dif, 1) + '%' : 'faltam ' + fmt(dif, 1) + '%');
  }
  document.addEventListener('input', e => { if (e.target && /^pd-p\d$/.test(e.target.id)) pdSoma(); });
  FORMS.vtD = () => {
    if (!vet()) return toast('Só o veterinário altera isso');
    const fm = document.querySelector('[data-form=vtD]'), lid = fm.dataset.l, id = fm.dataset.id;
    const formulaId = val('pd-f'), consMS = num(val('pd-c').replace(',', '.'));
    if (!formulaId) return toast('Escolha a dieta');
    if (!(consMS > 0 && consMS <= 10)) return toast('Informe o consumo em % do peso vivo (ex.: 2,2)');
    const tratos = []; for (let i = 0; i < 6; i++) { const pc = num(val('pd-p' + i).replace(',', '.')); if (pc > 0) tratos.push({ h: val('pd-h' + i), pct: pc }); }
    if (!tratos.length) return toast('Informe ao menos um trato');
    const tot = sum(tratos, t => t.pct); if (Math.abs(tot - 100) > 0.01) return toast('Os tratos somam ' + fmt(tot, 1) + '%: precisam fechar 100%');
    let p = id ? byId(id) : null; if (!p) p = novo({ t: 'd', loteId: lid });
    Object.assign(p, { formulaId, consMS, tratos }); T.save(); closeModal(); T.render(false); toast('Plano salvo');
  };
  VIEWS.cocho = () => {
    const c = ccCfg(), d = F.cd || hoje(), ls = lotes().filter(T.lotePresente);
    const rd = (id) => LC().find(x => x.loteId === id && x.d === d);
    const regra = '<div class="card"><div class="kv" style="grid-template-columns:repeat(3,1fr)">'
      + '<div><small>Nota 1</small><b style="color:' + ccCor(1) + '">+' + fmt(c.aum, 1) + '%</b><small>aumentar</small></div>'
      + '<div><small>Nota 2</small><b style="color:' + ccCor(2) + '">0%</b><small>manter</small></div>'
      + '<div><small>Nota 3</small><b style="color:' + ccCor(3) + '">−' + fmt(c.dim, 1) + '%</b><small>diminuir</small></div></div>'
      + '<p class="note" style="margin:8px 0 0">Percentuais definidos pelo veterinário' + (c.def ? ' (padrão até ele definir)' : '') + '.</p></div>';
    const cards = ls.map(l => {
      const r = rd(l.id), base = (T.loteCalc(l) || {}).consHojeL || 0, a = T.areaDe(l.areaId);
      const bt = [1, 2, 3].map(n => '<button type="button" data-act="ccNota" data-l="' + l.id + '" data-n="' + n + '" style="flex:1;font-size:22px;font-weight:800;padding:14px 0;border-radius:12px;border:2px solid ' + (r && r.nota === n ? ccCor(n) : 'var(--line)') + ';background:' + (r && r.nota === n ? ccCor(n) : 'var(--card)') + ';color:' + (r && r.nota === n ? '#fff' : 'inherit') + '">' + n + '</button>').join('');
      const res = r ? '<div style="margin-top:8px;font-size:14px"><b style="color:' + ccCor(r.nota) + '">' + ccTxt(r.nota) + (r.pct ? ' ' + (r.pct > 0 ? '+' : '−') + fmt(Math.abs(r.pct), 1) + '%' : '') + '</b>' + (base > 0 ? ' · ' + fmt(r.base, 0) + ' → <b>' + fmt(r.novo, 0) + ' kg/dia</b>' : '') + '</div>' : '';
      return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:16px">' + esc(l.nome) + '</b><span class="mut" style="font-size:12px">' + esc(a ? a.nome : '') + (base > 0 ? ' · previsto ' + fmt(base, 0) + ' kg/dia' : '') + '</span></div><div style="display:flex;gap:8px;margin-top:8px">' + bt + '</div>' + res + '</div>';
    }).join('');
    const H = LC().filter(x => x.t === 'r').sort((x, y) => x.d < y.d ? 1 : x.d > y.d ? -1 : 0).slice(0, 25);
    const hist = H.length ? '<div class="card"><h3>Últimas leituras</h3><div class="scroll"><table><tr><th>Data</th><th>Lote</th><th>Nota</th><th>Ajuste</th><th></th></tr>' + H.map(x => '<tr><td>' + fmtData(x.d) + '</td><td>' + esc(nomeLote(x.loteId) || '—') + '</td><td><b style="color:' + ccCor(x.nota) + '">' + x.nota + '</b></td><td>' + (x.pct ? (x.pct > 0 ? '+' : '−') + fmt(Math.abs(x.pct), 1) + '%' : 'manter') + '</td><td><button type="button" class="rm" data-act="ccDel" data-id="' + x.id + '" aria-label="Excluir">×</button></td></tr>').join('') + '</table></div></div>' : '';
    return head('Leitura de cocho', 'Nota 1 a 3 por lote e ajuste do trato')
      + regra
      + '<div class="card">' + fld('cc-dt', 'Data da leitura', d, { type: 'date' }) + '</div>'
      + (cards || '<div class="card empty">Nenhum lote ativo para ler o cocho.</div>')
      + hist + (vet() ? '<p class="note"><a href="#vet" data-act="vtTab" data-id="cocho">Alterar percentuais</a></p>' : '');
  };

  /* ---------- ações ---------- */
  const so = () => { if (!vet()) { toast('Só o veterinário altera isso'); return false; } return true; };
  Object.assign(ACT, {
    vtTab: d => { F.tab = d.id; if (location.hash !== '#vet') location.hash = '#vet'; else T.render(false); },
    vtWaSave: () => { if (!so()) return; T.S.cfg.donoWhats = val('vt-wa'); if (!T.S.cfg.donoWhats) delete T.S.cfg.donoWhats; T.save(); toast('Número salvo'); },
    vtPNovo: () => so() && mProt(''), vtPEd: d => so() && mProt(d.id),
    vtENova: d => so() && mEtapa(d.id, ''), vtEEd: d => so() && mEtapa(d.id, d.i),
    vtEDel: d => { if (!so()) return; const p = byId(d.id); if (p && p.etapas) p.etapas.splice(+d.i, 1); T.save(); closeModal(); T.render(false); toast('Etapa excluída'); },
    vtAplicar: d => so() && mAplicar(d.id),
    vtLNovo: () => so() && mLemb(''), vtLEd: d => so() && mLemb(d.id),
    vtVNova: () => so() && mVisi(''), vtVEd: d => so() && mVisi(d.id),
    vtONova: () => so() && mOcor(''), vtOEd: d => so() && mOcor(d.id),
    vtFeito: d => { const l = byId(d.id); if (!l) return; l.feito = !l.feito; if (l.feito) { l.feitoEm = new Date().toISOString(); l.feitoPor = vet() ? 'veterinário' : 'proprietário'; } else { delete l.feitoEm; delete l.feitoPor; } T.save(); closeModal(); T.render(false); toast(l.feito ? 'Marcado como feito' : 'Reaberto'); },
    vtWa: d => { const l = byId(d.id); if (!l) return; const u = waLink(txtLemb(l)); if (u) window.open(u, '_blank'); },
    vtVWa: d => { const v = byId(d.id); if (!v) return; const u = waLink('*' + fz() + '* — visita técnica de ' + fmtData(v.data) + (v.loteId ? '\nLote: ' + nomeLote(v.loteId) : '') + (v.achados ? '\n\n*Encontrado:*\n' + v.achados : '') + (v.recomend ? '\n\n*Recomendações:*\n' + v.recomend : '') + (v.proxima ? '\n\nPróxima visita: ' + fmtData(v.proxima) : '')); if (u) window.open(u, '_blank'); },
    vtDNovo: d => so() && mPlano(d.l, ''), vtDEd: d => { if (!so()) return; const p = byId(d.id); if (p) mPlano(p.loteId, p.id); },
    vtBat: d => { const l = lotes().find(x => x.id === d.l), p = l && plano(l.id), c = p && pCalc(l, p); if (!c) return; const kg = c.uso * num((p.tratos[+d.i] || {}).pct) / 100; if (!(kg > 0)) return; T.btPlano(p.formulaId, kg, l.areaId); toast('Batida preparada: ' + fmt(kg, 0) + ' kg'); },
    vtCcSave: () => {
      if (!so()) return;
      const a = num(val('cc-a').replace(',', '.')), b = num(val('cc-d').replace(',', '.'));
      if (!(a >= 0 && a <= 100) || !(b >= 0 && b <= 100)) return toast('Informe percentuais entre 0 e 100');
      let c = D().find(x => x.t === 'c'); if (!c) { c = { id: 'vtc_cocho', t: 'c' }; D().push(c); }
      c.aum = a; c.dim = b; T.save(); T.render(false); toast('Percentuais salvos');
    },
    ccNota: d => {
      const n = +d.n, l = lotes().find(x => x.id === d.l); if (!l) return;
      const dt = F.cd || hoje(), c = ccCfg(), base = (T.loteCalc(l) || {}).consHojeL || 0;
      let r = LC().find(x => x.loteId === l.id && x.d === dt);
      if (r && r.nota === n) { T.S.lc.docs = LC().filter(x => x !== r); T.save(); T.render(false); return; }
      const pct = ccAdj(n, c);
      if (!r) { r = { id: 'lc_' + uid(), t: 'r', loteId: l.id, d: dt }; LC().push(r); }
      Object.assign(r, { nota: n, pct, base: Math.round(base), novo: Math.round(base * (1 + pct / 100)), por: vet() ? 'veterinário' : 'proprietário' });
      T.save(); T.render(false);
    },
    ccDel: (d, t) => {
      if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = '?'; return; }
      T.S.lc.docs = LC().filter(x => x.id !== d.id); T.save(); T.render(false);
    },
    vtDel: (d, t) => {
      if (!so()) return;
      if (!t.dataset.arm) { t.dataset.arm = 1; t.textContent = 'Toque de novo para confirmar'; return; }
      T.S.vt.docs = D().filter(x => x.id !== d.id); T.save(); closeModal(); T.render(false); toast('Excluído');
    }
  });
  document.addEventListener('change', e => {
    if (e.target && e.target.id === 'cc-dt') { F.cd = e.target.value; T.render(false); return; }
    if (e.target && e.target.id === 'va-l') { const l = lotes().find(x => x.id === e.target.value), di = $('va-d'); if (l && di && l.inicio) di.value = l.inicio; }
  });

  T.TITULOS.plano = 'Plano de trato'; T.TITULOS.cocho = 'Leitura de cocho'; T.TITULOS.vet = 'Gestão veterinária'; T.TITULOS.vetinfo = 'Recomendações veterinárias';
  T.render(false);
})();
