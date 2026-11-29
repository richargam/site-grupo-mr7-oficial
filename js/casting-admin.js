// MR7 Casting 7 — painel da direção de elenco (só quem está em casting_admins vê os dados: regra do banco)
import { sb, configurado, $, mostrar, traduzErro, exigirLogin, sair, avisoSemConfig } from './casting.js';

const BUCKET = 'talentos-fotos';
const msg = $('#msg');
const ROT = {
  temporadas: { t1: '1ª temp.', t2: '2ª temp.', t3: '3ª temp. (seleção)' },
  participacao: { elenco: 'Elenco', figuracao: 'Figuração', equipe_tecnica: 'Equipe técnica', convidado: 'Convidado(a)', artista: 'Artista', outro: 'Outro' },
  funcoes: { ator: 'Ator', atriz: 'Atriz', figurante: 'Figuração', dublagem: 'Dublagem / voz', apresentacao: 'Apresentação', danca: 'Dança', canto: 'Canto', modelo: 'Modelo', outra: 'Outra' },
  habilidades: { improviso: 'Improvisação', comedia: 'Comédia', drama: 'Drama', danca: 'Dança', canto: 'Canto', instrumento: 'Toca instrumento', artes_marciais: 'Artes marciais / luta cênica', esportes: 'Esportes', dirige_carro: 'Dirige carro', dirige_moto: 'Pilota moto', memorizacao: 'Memorização', camera: 'Experiência em câmera' },
  disponibilidade: { semana: 'Dias de semana', fim_de_semana: 'Fins de semana', noite: 'À noite', viagens: 'Pode viajar' },
  drt: { possui: 'Tem DRT', em_andamento: 'Em andamento', nao_possui: 'Não tem', nao_se_aplica: 'Não sabe / não se aplica' },
  nivel: { iniciante: 'Iniciante', alguma: 'Alguns trabalhos', profissional: 'Profissional' },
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
        el('span', { className: 'status ' + t.status, textContent: ROT.status[t.status] || t.status })));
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
    ['Funções', rot('funcoes', t.funcoes) + (t.funcao_outra ? ` (${t.funcao_outra})` : '')], ['Experiência', ROT.nivel[t.nivel_experiencia] || ''],
    ['Idade que interpreta', t.idade_tela_min || t.idade_tela_max ? `${t.idade_tela_min ?? '?'} a ${t.idade_tela_max ?? '?'} anos` : ''],
    ['Altura', t.altura_cm ? `${t.altura_cm} cm` : ''], ['Formação', t.formacao], ['Trabalhos', t.trabalhos],
    ['Habilidades', rot('habilidades', t.habilidades)], ['Idiomas', t.idiomas], ['Sotaques', t.sotaques],
    ['DRT (declarado)', [ROT.drt[t.drt_status], t.drt_numero, t.drt_uf].filter(Boolean).join(' · ')],
    ['Disponibilidade', rot('disponibilidade', t.disponibilidade)], ['Obs. disponibilidade', t.disponibilidade_obs],
    ['Instagram', t.instagram], ['TikTok', t.tiktok], ['YouTube', linhaLink(t.youtube)], ['Vídeo', linhaLink(t.link_video)],
    ['Responsável', t.resp_nome ? `${t.resp_nome} (${t.resp_parentesco || ''}) · ${t.resp_whatsapp || ''} ${t.resp_email || ''} · autorizou: ${t.resp_autoriza ? 'sim' : 'não'}` : ''],
    ['Autorizações', `Termos: ${t.aceite_termos ? 'sim' : 'não'} · Fotos p/ seleção: ${t.aceite_imagem ? 'sim' : 'não'} · Avisos: ${t.aceite_comunicacoes ? 'sim' : 'não'}`],
    ['Cadastro', new Date(t.criado_em).toLocaleString('pt-BR')], ['Enviada em', t.enviado_em ? new Date(t.enviado_em).toLocaleString('pt-BR') : 'não enviada'],
  ];
  const dl = el('dl');
  campos.filter(([, v]) => v !== '' && v !== null && v !== undefined).forEach(([k, v]) => dl.append(el('dt', { textContent: k }), el('dd', {}, v)));
  det.replaceChildren(
    el('div', { className: 'det-topo' }, el('div', {}, el('p', { className: 'idtalento', textContent: t.codigo }), el('h2', { id: 'd-nome', textContent: t.nome_artistico || t.nome_completo || '(sem nome)' })), fechar),
    el('div', { id: 'd-msg', className: 'aviso', hidden: true }),
    el('div', { className: 'campo', style: 'max-width:280px' }, el('label', { htmlFor: 'd-status', textContent: 'Status' }), sel),
    fotosDiv, dl);
  $('#detalhe').showModal();
}
function alertaDet(t, tipo = 'erro') { mostrar($('#d-msg'), t, tipo); }

function csv() {
  const lista = filtrar();
  const cols = [['codigo', 'Código'], ['temporadas', 'Temporadas'], ['participacao_tipo', 'Participação'], ['aceite_uso_imagem', 'Termo imagem e voz'], ['aceite_uso_imagem_em', 'Termo aceito em'], ['nome_completo', 'Nome'], ['nome_artistico', 'Nome artístico'], ['data_nascimento', 'Nascimento'], ['whatsapp', 'WhatsApp'], ['email', 'E-mail'],
    ['estado', 'UF'], ['cidade', 'Cidade'], ['bairro', 'Bairro'], ['funcoes', 'Funções'], ['nivel_experiencia', 'Experiência'], ['drt_status', 'DRT'], ['drt_numero', 'Nº DRT'],
    ['habilidades', 'Habilidades'], ['disponibilidade', 'Disponibilidade'], ['instagram', 'Instagram'], ['link_video', 'Vídeo'], ['status', 'Status'], ['enviado_em', 'Enviada em']];
  const esc = (v) => { const s = Array.isArray(v) ? v.join(' | ') : (v ?? ''); const t = String(s).replace(/"/g, '""'); return /^[=+\-@]/.test(t) ? `"'${t}"` : `"${t}"`; };
  const linhas = [cols.map((c) => esc(c[1])).join(';'), ...lista.map((t) => cols.map(([k]) => esc(t[k])).join(';'))];
  const blob = new Blob(['﻿' + linhas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `casting7-elenco-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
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
}

$('#btn-sair').addEventListener('click', sair);
iniciar().catch((e) => mostrar(msg, traduzErro(e)));
