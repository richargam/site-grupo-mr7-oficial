// MR7 Casting 7 — painel da direção de elenco (só quem está em casting_admins vê os dados: regra do banco)
import { sb, configurado, $, mostrar, traduzErro, exigirLogin, sair, avisoSemConfig } from './casting.js';

const BUCKET = 'talentos-fotos';
const msg = $('#msg');
const ROT = {
  temporadas: { t1: '1ª temp.', t2: '2ª temp.', t3: '3ª temp. (seleção)' },
  participacao: { elenco: 'Elenco', figuracao: 'Figuração', equipe_tecnica: 'Equipe técnica', convidado: 'Convidado(a)', artista: 'Artista', outro: 'Outro' },
  funcoes: { ator: 'Ator', atriz: 'Atriz', figurante: 'Figuração', dublagem: 'Dublagem / locução', apresentacao: 'Apresentação', danca: 'Dança', canto: 'Canto / música', modelo: 'Modelo',
    direcao: 'Direção', assistente_direcao: 'Assistente de direção', direcao_elenco: 'Direção de elenco', producao: 'Produção', roteiro: 'Roteiro', fotografia: 'Fotografia / câmera',
    som: 'Som', edicao: 'Edição / cor', arte: 'Arte / cenografia', figurino: 'Figurino', maquiagem: 'Maquiagem', foto_still: 'Fotografia still', making_of: 'Making of / social media', outra: 'Outra' },
  habilidades: { improviso: 'Improvisação', comedia: 'Comédia', drama: 'Drama', danca: 'Dança', canto: 'Canto', instrumento: 'Toca instrumento', artes_marciais: 'Artes marciais / luta cênica', esportes: 'Esportes', dirige_carro: 'Dirige carro', dirige_moto: 'Pilota moto', memorizacao: 'Memorização', camera: 'Experiência em câmera' },
  disponibilidade: { semana: 'Dias de semana', fim_de_semana: 'Fins de semana', noite: 'À noite', viagens: 'Pode viajar' },
  drt: { possui: 'Tem DRT', em_andamento: 'Em andamento', nao_possui: 'Não tem', nao_se_aplica: 'Não sabe / não se aplica' },
  nivel: { iniciante: 'Iniciante', alguma: 'Alguns trabalhos', profissional: 'Profissional' },
  tempo: { comecando: 'Começando agora', menos_1: 'Menos de 1 ano', '1_3': '1 a 3 anos', '3_5': '3 a 5 anos', '5_10': '5 a 10 anos', mais_10: 'Mais de 10 anos' },
  status: { rascunho: 'Rascunho', enviado: 'Enviada', em_analise: 'Em análise', pre_selecionado: 'Pré-selecionado', reserva: 'Reserva', nao_selecionado: 'Não selecionado', aprovado: 'Aprovado' },
};
const rot = (grupo, lista) => (lista || []).map((v) => ROT[grupo][v] || v).join(', ');
let todos = [];
const fotos = new Map(); // caminho -> URL assinada

function idade(d) {
  if (!d) return '';
  const n = new Date(d + 'T12:00:00'), h = new Date();
  let a = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) a--;
  return a;
}
const el = (tag, props = {}, ...filhos) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...filhos.filter((f) => f !== null && f !== undefined)); return e; };

async function assinarFotos(lista) {
  const caminhos = lista.flatMap((t) => [t.foto_rosto, t.foto_corpo]).filter((c) => c && !fotos.has(c));
  for (let i = 0; i < caminhos.length; i += 100) {
    const { data } = await sb.storage.from(BUCKET).createSignedUrls(caminhos.slice(i, i + 100), 3600);
    (data || []).forEach((d) => { if (d.signedUrl) fotos.set(d.path, d.signedUrl); });
  }
}

function filtrar() {
  const q = $('#fx-busca').value.trim().toLowerCase();
  const fn = $('#fx-funcao').value, st = $('#fx-status').value, drt = $('#fx-drt').value, tp = $('#fx-temporada').value;
  return todos.filter((t) => {
    if (tp && !(t.temporadas || []).includes(tp)) return false;
    if (fn && !(t.funcoes || []).includes(fn)) return false;
    if (st && t.status !== st) return false;
    if (drt && t.drt_status !== drt) return false;
    if (!q) return true;
    const alvo = [t.codigo, t.nome_completo, t.nome_artistico, t.cidade, t.bairro, t.estado, t.email, rot('habilidades', t.habilidades), rot('funcoes', t.funcoes), t.trabalhos, t.idiomas, t.sotaques].join(' ').toLowerCase();
    return alvo.includes(q);
  });
}

function desenhar() {
  const lista = filtrar();
  $('#contagem').textContent = `${lista.length} de ${todos.length}`;
  const g = $('#galeria');
  g.replaceChildren(...lista.map((t) => {
    const q = el('div', { className: 'quadro' });
    const u = fotos.get(t.foto_rosto);
    if (u) q.style.backgroundImage = `url("${u}")`;
    const b = el('button', { type: 'button', className: 'talento' }, q,
      el('div', {}, el('b', { textContent: t.nome_artistico || t.nome_completo || '(sem nome)' }),
        el('small', { textContent: [idade(t.data_nascimento) !== '' ? idade(t.data_nascimento) + ' anos' : '', t.cidade].filter(Boolean).join(' · ') }),
        el('small', { textContent: rot('funcoes', t.funcoes) }),
        el('small', { textContent: rot('temporadas', t.temporadas) }),
        el('span', { className: 'status ' + t.status, textContent: ROT.status[t.status] || t.status }),
        t.na_vitrine ? el('span', { className: 'status aprovado', textContent: 'Na vitrine', style: 'margin-left:6px' }) : null));
    b.addEventListener('click', () => abrir(t.id));
    return b;
  }));
  if (!lista.length) g.append(el('p', { className: 'muted', textContent: todos.length ? 'Nenhum cadastro com esses filtros.' : 'Ainda não há cadastros.' }));
}

function kpis() {
  $('#k-total').textContent = todos.length;
  $('#k-env').textContent = todos.filter((t) => t.status !== 'rascunho').length;
  $('#k-rasc').textContent = todos.filter((t) => t.status === 'rascunho').length;
  $('#k-drt').textContent = todos.filter((t) => t.drt_status === 'possui').length;
}

function linhaLink(v) {
  if (!v) return '';
  const s = String(v).trim();
  const url = /^https?:\/\//i.test(s) ? s : null;
  return url ? el('a', { href: url, target: '_blank', rel: 'noopener noreferrer', textContent: s }) : s;
}

function abrir(id) {
  const t = todos.find((x) => x.id === id);
  if (!t) return;
  const det = $('#det');
  const sel = el('select', { id: 'd-status', ariaLabel: 'Status da ficha' });
  Object.entries(ROT.status).forEach(([v, r]) => sel.append(el('option', { value: v, textContent: r, selected: v === t.status })));
  const fechar = el('button', { type: 'button', className: 'btn btn-linha', textContent: 'Fechar' });
  fechar.addEventListener('click', () => $('#detalhe').close());
  sel.addEventListener('change', async () => {
    sel.disabled = true;
    const { data, error } = await sb.from('talentos').update({ status: sel.value }).eq('id', t.id).select().single();
    sel.disabled = false;
    if (error) { sel.value = t.status; return alertaDet(traduzErro(error)); }
    Object.assign(t, data); kpis(); desenhar(); alertaDet('Status atualizado.', 'ok');
  });
  // vitrine: só com a autorização do talento; a direção publica ou tira
  const vit = el('div', { className: 'check', style: 'cursor:default;align-items:center;flex-wrap:wrap' });
  const desenharVitrine = () => {
    if (!t.perfil_publico) { vit.replaceChildren(el('span', { textContent: 'Vitrine: o talento ainda não autorizou o perfil público (ele marca isso na ficha).' })); return; }
    const cx = el('input', { type: 'checkbox', id: 'd-vitrine', checked: t.na_vitrine });
    const lnk = el('a', { href: '/filmes/casting/artista.html?c=' + encodeURIComponent(t.codigo), target: '_blank', rel: 'noopener', textContent: 'Abrir perfil público' });
    cx.addEventListener('change', async () => {
      cx.disabled = true;
      const { data, error } = await sb.from('talentos').update({ na_vitrine: cx.checked }).eq('id', t.id).select().single();
      cx.disabled = false;
      if (error) { cx.checked = t.na_vitrine; return alertaDet(traduzErro(error)); }
      Object.assign(t, data); desenhar(); desenharVitrine();
      alertaDet(t.na_vitrine ? 'Publicado na vitrine.' : 'Retirado da vitrine.', 'ok');
    });
    vit.replaceChildren(cx, el('label', { htmlFor: 'd-vitrine', textContent: 'Mostrar na vitrine pública', style: 'cursor:pointer' }), t.na_vitrine ? lnk : null);
    if (t.status === 'rascunho') vit.append(el('small', { className: 'muted', textContent: ' (só aparece depois que a ficha for enviada)' }));
  };
  desenharVitrine();
  const fotosDiv = el('div', { className: 'det-fotos' },
    ...[['foto_rosto', 'Rosto'], ['foto_corpo', 'Corpo inteiro']].map(([c, alt]) => {
      const u = fotos.get(t[c]);
      return u ? el('a', { href: u, target: '_blank', rel: 'noopener' }, el('img', { src: u, alt: `${alt} de ${t.nome_completo || 'talento'}` })) : el('div', { className: 'quadro muted', textContent: 'Sem foto' });
    }));
  const campos = [
    ['Código', t.codigo], ['Temporadas', rot('temporadas', t.temporadas)], ['Participação', ROT.participacao[t.participacao_tipo] || ''],
    ['Termo de imagem e voz', t.aceite_uso_imagem ? `Aceito em ${new Date(t.aceite_uso_imagem_em).toLocaleString('pt-BR')} (${t.termo_versao || ''})` : 'não aceito'],
    ['Nome completo', t.nome_completo], ['Nome artístico', t.nome_artistico],
    ['Idade', idade(t.data_nascimento) !== '' ? `${idade(t.data_nascimento)} anos (${new Date(t.data_nascimento + 'T12:00:00').toLocaleDateString('pt-BR')})` : ''],
    ['WhatsApp', t.whatsapp], ['E-mail', t.email], ['Local', [t.bairro, t.cidade, t.estado].filter(Boolean).join(', ')],
    ['Apresentação', t.bio], ['Funções', rot('funcoes', t.funcoes) + (t.funcao_outra ? ` (${t.funcao_outra})` : '')], ['Experiência', ROT.nivel[t.nivel_experiencia] || ''],
    ['Tempo de atuação', ROT.tempo[t.tempo_atuacao] || ''], ['Formação', t.formacao], ['Trabalhos', t.trabalhos],
    ['Habilidades', rot('habilidades', t.habilidades)], ['Idiomas', t.idiomas], ['Sotaques', t.sotaques],
    ['DRT (declarado)', [ROT.drt[t.drt_status], t.drt_numero, t.drt_uf].filter(Boolean).join(' · ')],
    ['Disponibilidade', rot('disponibilidade', t.disponibilidade)], ['Obs. disponibilidade', t.disponibilidade_obs],
    ['Instagram', t.instagram], ['TikTok', t.tiktok], ['YouTube', linhaLink(t.youtube)], ['Vídeo', linhaLink(t.link_video)],
    ['Responsável', t.resp_nome ? `${t.resp_nome} (${t.resp_parentesco || ''}) · ${t.resp_whatsapp || ''} ${t.resp_email || ''} · autorizou: ${t.resp_autoriza ? 'sim' : 'não'}` : ''],
    ['Autorizações', `Termos: ${t.aceite_termos ? 'sim' : 'não'} · Fotos p/ seleção: ${t.aceite_imagem ? 'sim' : 'não'} · Perfil público: ${t.perfil_publico ? 'sim' : 'não'} · Avisos: ${t.aceite_comunicacoes ? 'sim' : 'não'}`],
    ['Cadastro', new Date(t.criado_em).toLocaleString('pt-BR')], ['Enviada em', t.enviado_em ? new Date(t.enviado_em).toLocaleString('pt-BR') : 'não enviada'],
  ];
  const dl = el('dl');
  campos.filter(([, v]) => v !== '' && v !== null && v !== undefined).forEach(([k, v]) => dl.append(el('dt', { textContent: k }), el('dd', {}, v)));
  det.replaceChildren(
    el('div', { className: 'det-topo' }, el('div', {}, el('p', { className: 'idtalento', textContent: t.codigo }), el('h2', { id: 'd-nome', textContent: t.nome_artistico || t.nome_completo || '(sem nome)' })), fechar),
    el('div', { id: 'd-msg', className: 'aviso', hidden: true }),
    el('div', { className: 'campo', style: 'max-width:280px' }, el('label', { htmlFor: 'd-status', textContent: 'Status' }), sel),
    vit, fotosDiv, dl);
  $('#detalhe').showModal();
}
function alertaDet(t, tipo = 'erro') { mostrar($('#d-msg'), t, tipo); }

function csv() {
  const lista = filtrar();
  const cols = [['codigo', 'Código'], ['temporadas', 'Temporadas'], ['participacao_tipo', 'Participação'], ['aceite_uso_imagem', 'Termo imagem e voz'], ['aceite_uso_imagem_em', 'Termo aceito em'], ['nome_completo', 'Nome'], ['nome_artistico', 'Nome artístico'], ['data_nascimento', 'Nascimento'], ['whatsapp', 'WhatsApp'], ['email', 'E-mail'],
    ['estado', 'UF'], ['cidade', 'Cidade'], ['bairro', 'Bairro'], ['funcoes', 'Funções'], ['nivel_experiencia', 'Experiência'], ['tempo_atuacao', 'Tempo de atuação'], ['drt_status', 'DRT'], ['drt_numero', 'Nº DRT'],
    ['habilidades', 'Habilidades'], ['disponibilidade', 'Disponibilidade'], ['instagram', 'Instagram'], ['link_video', 'Vídeo'], ['status', 'Status'], ['enviado_em', 'Enviada em']];
  const esc = (v) => { const s = Array.isArray(v) ? v.join(' | ') : (v ?? ''); const t = String(s).replace(/"/g, '""'); return /^[=+\-@]/.test(t) ? `"'${t}"` : `"${t}"`; };
  const linhas = [cols.map((c) => esc(c[1])).join(';'), ...lista.map((t) => cols.map(([k]) => esc(t[k])).join(';'))];
  const blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `casting7-elenco-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- Cadastros do Google Forms (2ª temporada) ----------
let importados = [];
const LINK_CASTING = 'https://grupomr7.com.br/filmes/casting/';

function textoWhats(p) {
  const nome = (p.nome_artistico || p.nome_completo || '').trim().split(/\s+/)[0] || '';
  return `Olá, ${nome}! Aqui é a MR7 Filmes, da série Conexão RJ.\n\n` +
    `O cadastro do elenco agora fica no nosso site, e os seus dados da 2ª temporada já estão lá. Leva uns 5 minutos para atualizar:\n\n` +
    `1. Entre em ${LINK_CASTING}\n` +
    `2. Use o seu e-mail ${p.email}. Se recebeu nosso e-mail de convite, toque em "Criar minha senha". Se não recebeu, toque em "Entrar" e depois em "Esqueci a senha".\n` +
    `3. Confira sua ficha, envie duas fotos (rosto e corpo inteiro) e aceite o novo Termo de Uso de Imagem e Voz.\n\n` +
    `O cadastro é gratuito. Obrigado por fazer parte do Conexão RJ!`;
}
function linkWhats(p) {
  let d = String(p.whatsapp || '').replace(/\D/g, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  return d.length >= 12 ? `https://wa.me/${d}?text=${encodeURIComponent(textoWhats(p))}` : null;
}

function desenharImportados() {
  $('#f-total').textContent = importados.length;
  $('#f-email').textContent = importados.filter((p) => p.convite_email_em).length;
  $('#f-wa').textContent = importados.filter((p) => p.convite_whatsapp_em).length;
  $('#f-ok').textContent = importados.filter((p) => p.vinculado_a).length;
  const pend = importados.filter((p) => !p.convite_email_em && !p.vinculado_a).length;
  $('#btn-convites').textContent = pend ? `Enviar convite por e-mail (${pend} pendentes)` : 'Todos já receberam o convite por e-mail';
  $('#btn-convites').disabled = !pend;
  const pendW = importados.filter((p) => !p.convite_whatsapp_em && !p.vinculado_a).length;
  if (!enviandoWhats) {
    $('#btn-whats-todos').textContent = pendW ? `Enviar WhatsApp para todos (${pendW} pendentes)` : 'Todos já receberam o WhatsApp';
    $('#btn-whats-todos').disabled = !pendW;
  }
  const quando = (d) => (d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
  const cab = el('tr', {}, ...['Pessoa', 'Contato', 'E-mail', 'WhatsApp', 'Situação', ''].map((t) => el('th', { textContent: t })));
  const linhas = importados.map((p) => {
    const wa = linkWhats(p);
    const botao = wa ? el('a', { className: 'btn btn-linha', href: wa, target: '_blank', rel: 'noopener', textContent: p.convite_whatsapp_em ? 'Mandar de novo' : 'Abrir WhatsApp' }) : el('span', { className: 'muted', textContent: 'sem número válido' });
    if (wa) botao.addEventListener('click', async () => {
      const { data } = await sb.from('cadastros_importados').update({ convite_whatsapp_em: new Date().toISOString() }).eq('id', p.id).select().single();
      if (data) { Object.assign(p, data); desenharImportados(); }
    });
    const situacao = p.vinculado_a ? 'Já atualizou' : (p.convite_email_em || p.convite_whatsapp_em ? 'Avisado, aguardando' : 'Ainda não avisado');
    // excluir com confirmação na própria linha (sem janela do navegador)
    const excluir = el('span', {});
    const bExcluir = el('button', { type: 'button', className: 'btn-texto', textContent: 'Excluir' });
    bExcluir.style.color = '#fca5a5';
    bExcluir.addEventListener('click', () => {
      const sim = el('button', { type: 'button', className: 'btn-texto', textContent: 'Sim, excluir' });
      sim.style.color = '#fca5a5';
      const nao = el('button', { type: 'button', className: 'btn-texto', textContent: 'Cancelar' });
      nao.addEventListener('click', () => excluir.replaceChildren(bExcluir));
      sim.addEventListener('click', async () => {
        sim.disabled = true;
        const { error } = await sb.from('cadastros_importados').delete().eq('id', p.id);
        if (error) { mostrar($('#f-msg'), traduzErro(error)); return; }
        importados = importados.filter((x) => x.id !== p.id);
        desenharImportados();
        mostrar($('#f-msg'), `${p.nome_artistico || p.nome_completo} (${p.email}) foi excluído da lista do Forms.`, 'ok');
      });
      excluir.replaceChildren(el('small', { textContent: 'Excluir este cadastro?' }), sim, document.createTextNode(' · '), nao);
    });
    excluir.append(bExcluir);
    return el('tr', {},
      el('td', {}, el('b', { textContent: p.nome_artistico || p.nome_completo || '' }), el('small', { textContent: p.nome_completo || '' })),
      el('td', {}, el('span', { textContent: p.whatsapp || '—' }), el('small', { textContent: p.email })),
      el('td', {}, el('span', { textContent: quando(p.convite_email_em) })),
      el('td', {}, botao, el('small', { textContent: p.convite_whatsapp_em ? 'aberto em ' + quando(p.convite_whatsapp_em) : '' })),
      el('td', {}, el('span', { className: 'status ' + (p.vinculado_a ? 'aprovado' : 'enviado'), textContent: situacao })),
      el('td', {}, excluir));
  });
  $('#f-tabela').replaceChildren(el('thead', {}, cab), el('tbody', {}, ...linhas));
  // marca em amarelo quem aparece repetido (mesmo WhatsApp)
  const fones = {};
  importados.forEach((p) => { const f = String(p.whatsapp || '').replace(/\D/g, ''); if (f) fones[f] = (fones[f] || 0) + 1; });
  const rep = Object.values(fones).filter((n) => n > 1).length;
  if (rep) mostrar($('#f-msg'), `Atenção: ${rep} pessoa(s) aparecem repetidas com o mesmo WhatsApp (marcadas com "repetido"). Exclua a linha do e-mail que não vale.`, 'info');
  [...$('#f-tabela').querySelectorAll('tbody tr')].forEach((tr, i) => {
    const f = String(importados[i]?.whatsapp || '').replace(/\D/g, '');
    if (f && fones[f] > 1) tr.querySelector('td small')?.append(el('b', { textContent: ' · repetido', style: 'color:#fbbf24' }));
  });
}

async function carregarImportados() {
  const { data, error } = await sb.from('cadastros_importados').select('*').order('nome_completo');
  if (error) return mostrar($('#f-msg'), traduzErro(error));
  importados = data || [];
  desenharImportados();
}

async function enviarConvites() {
  $('#f-conf').hidden = true;
  const b = $('#btn-convites'); b.disabled = true; b.textContent = 'Enviando…';
  const { data, error } = await sb.functions.invoke('convidar-forms', { body: {} });
  await carregarImportados();
  if (error) { mostrar($('#f-msg'), 'Não consegui enviar agora. Tente de novo em alguns minutos.'); }
  else {
    const lim = (data.resultado || []).some((r) => r.motivo === 'limite_por_hora');
    const ja = (data.resultado || []).filter((r) => r.motivo === 'ja_tem_conta').length;
    mostrar($('#f-msg'), `${data.enviados} convite(s) enviado(s).` + (ja ? ` ${ja} pessoa(s) já tinham conta.` : '') + (lim ? ' O limite de e-mails por hora foi atingido: envie o restante mais tarde.' : ''), lim ? 'info' : 'ok');
  }
}

// WhatsApp para todos: o servidor manda poucos por vez, com intervalo; aqui repetimos até acabar
let enviandoWhats = false;
async function whatsParaTodos() {
  $('#w-conf').hidden = true;
  if (enviandoWhats) return;
  enviandoWhats = true;
  const b = $('#btn-whats-todos'); b.disabled = true;
  const fm = $('#f-msg');
  let total = 0, falhas = 0;
  const motivos = { sem_configuracao: 'O WhatsApp da MR7 ainda não foi ligado ao Casting. Falta colocar os dados do Evolution no Supabase.', desconectado: 'O WhatsApp da MR7 está desconectado. Conecte o número no Evolution e tente de novo.', servico_fora: 'O serviço de WhatsApp não respondeu. Tente de novo em alguns minutos.' };
  try {
    for (let rodada = 0; rodada < 20; rodada++) {
      mostrar(fm, `Enviando WhatsApp… ${total} enviado(s) até agora. Pode deixar esta página aberta.`, 'info');
      const { data, error } = await sb.functions.invoke('avisar-whatsapp', { body: {} });
      if (error) { mostrar(fm, 'Não consegui falar com o servidor. Tente de novo em alguns minutos.'); break; }
      if (data?.erro) { mostrar(fm, motivos[data.erro] || 'Não foi possível enviar agora.'); break; }
      total += data.enviados; falhas += data.falhas;
      await carregarImportados();
      if (!data.restantes || data.enviados === 0) {
        mostrar(fm, `Pronto: ${total} mensagem(ns) enviada(s) pelo WhatsApp.` + (falhas ? ` ${falhas} não foram (número inválido ou falha); use o botão "Abrir WhatsApp" dessas pessoas.` : ''), falhas ? 'info' : 'ok');
        break;
      }
    }
  } finally { enviandoWhats = false; b.disabled = false; }
}

async function iniciar() {
  if (!configurado) return avisoSemConfig(msg);
  const s = await exigirLogin();
  if (!s) return;
  $('#quem').textContent = s.user.email;
  const { data: admin, error: e1 } = await sb.rpc('is_casting_admin');
  if (e1) return mostrar(msg, traduzErro(e1));
  if (!admin) return mostrar(msg, 'Acesso restrito à direção de elenco da MR7.', 'info');
  const { data, error } = await sb.from('talentos').select('*').order('numero', { ascending: false }).limit(2000);
  if (error) return mostrar(msg, traduzErro(error));
  todos = data || [];
  await assinarFotos(todos);
  kpis(); desenhar();
  $('#painel').hidden = false;
  $('#btn-csv').hidden = false;
  ['#fx-busca', '#fx-temporada', '#fx-funcao', '#fx-status', '#fx-drt'].forEach((id) => $(id).addEventListener('input', desenhar));
  $('#btn-csv').addEventListener('click', csv);
  await carregarImportados();
  $('#btn-convites').addEventListener('click', () => { $('#f-conf').hidden = false; });
  $('#btn-convites-nao').addEventListener('click', () => { $('#f-conf').hidden = true; });
  $('#btn-convites-sim').addEventListener('click', enviarConvites);
  $('#btn-whats-todos').addEventListener('click', () => { $('#w-conf').hidden = false; });
  $('#btn-whats-nao').addEventListener('click', () => { $('#w-conf').hidden = true; });
  $('#btn-whats-sim').addEventListener('click', whatsParaTodos);
}

$('#btn-sair').addEventListener('click', sair);
iniciar().catch((e) => mostrar(msg, traduzErro(e)));
