// MR7 Casting 7 — ficha de elenco do talento
import { sb, configurado, $, $$, mostrar, traduzErro, exigirLogin, sair, avisoSemConfig } from './casting.js';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const BUCKET = 'talentos-fotos';
const TEXTOS = ['participacao_tipo','tempo_atuacao','nome_completo','nome_artistico','whatsapp','estado','cidade','bairro','funcao_outra','nivel_experiencia','formacao','trabalhos','bio',
  'idiomas','sotaques','drt_numero','drt_uf','disponibilidade_obs','instagram','tiktok','youtube','link_video',
  'resp_nome','resp_parentesco','resp_whatsapp','resp_email'];
const NUMEROS = [];
const LISTAS = ['temporadas','funcoes','habilidades','disponibilidade'];
const MARCAS = ['aceite_termos','aceite_imagem','aceite_uso_imagem','aceite_comunicacoes','resp_autoriza','perfil_publico'];
const STATUS_TXT = { rascunho: 'Rascunho', enviado: 'Ficha enviada', em_analise: 'Em análise', pre_selecionado: 'Pré-selecionado', reserva: 'Cadastro reserva', nao_selecionado: 'Não selecionado', aprovado: 'Aprovado' };

const msg = $('#msg');
const form = $('#ficha');
let ficha = null;        // linha atual do banco
let uid = null;
let sujo = false;

function preencherUFs() {
  for (const id of ['estado', 'drt_uf']) {
    const s = $('#' + id);
    s.innerHTML = '<option value="">UF</option>' + UFS.map((u) => `<option value="${u}">${u}</option>`).join('');
  }
}

function idade(dataTxt) {
  if (!dataTxt) return null;
  const d = new Date(dataTxt + 'T12:00:00');
  if (Number.isNaN(d.getTime())) return null;
  const h = new Date();
  let a = h.getFullYear() - d.getFullYear();
  if (h.getMonth() < d.getMonth() || (h.getMonth() === d.getMonth() && h.getDate() < d.getDate())) a--;
  return a;
}
const jaParticipou = () => $$('[data-lista="temporadas"] input:checked').some((i) => i.value === 't1' || i.value === 't2');
const menor = () => { const a = idade($('#data_nascimento').value); return a !== null && a < 18; };

function atualizarVisiveis() {
  $('#campo-outra').hidden = !$('[data-lista="funcoes"] input[value="outra"]').checked;
  const drt = form.querySelector('input[name="drt_status"]:checked')?.value;
  $('#campos-drt').hidden = !(drt === 'possui' || drt === 'em_andamento');
  $('#secao-menor').hidden = !menor();
  $('#req-termo').hidden = !jaParticipou();
  // Conexão RJ só aparece para quem veio pelos links da série (ou já tem temporada marcada)
  $('#secao-conexao').hidden = !modoConexao;
  $('#bloco-termo-imagem').hidden = !(modoConexao || jaParticipou());
}
let modoConexao = false;

function lerForm() {
  const v = {};
  for (const k of TEXTOS) { const t = ($('#' + k)?.value || '').trim(); v[k] = t || null; }
  for (const k of NUMEROS) { const n = parseInt($('#' + k).value, 10); v[k] = Number.isFinite(n) ? n : null; }
  for (const k of LISTAS) v[k] = $$(`[data-lista="${k}"] input:checked`).map((i) => i.value);
  for (const k of MARCAS) v[k] = $('#' + k).checked;
  v.data_nascimento = $('#data_nascimento').value || null;
  v.drt_status = form.querySelector('input[name="drt_status"]:checked')?.value || null;
  if (!v.funcoes.includes('outra')) v.funcao_outra = null;
  if (!['possui', 'em_andamento'].includes(v.drt_status)) { v.drt_numero = null; v.drt_uf = null; }
  return v;
}

function preencherForm(f) {
  for (const k of TEXTOS) if ($('#' + k)) $('#' + k).value = f[k] ?? '';
  for (const k of NUMEROS) $('#' + k).value = f[k] ?? '';
  for (const k of LISTAS) $$(`[data-lista="${k}"] input`).forEach((i) => { i.checked = (f[k] || []).includes(i.value); });
  for (const k of MARCAS) $('#' + k).checked = Boolean(f[k]);
  $('#data_nascimento').value = f.data_nascimento ?? '';
  $$('input[name="drt_status"]').forEach((i) => { i.checked = i.value === f.drt_status; });
  if (!f.nome_completo) $('#nome_completo').value = ficha?._nomeConta || '';
  atualizarVisiveis();
}

// o que falta para enviar
function pendencias(v) {
  const p = [];
  if (modoConexao && !v.temporadas.length) p.push(['s0', 'temporada do Conexão RJ']);
  if (!v.nome_completo) p.push(['nome_completo', 'nome completo']);
  if (!v.data_nascimento) p.push(['data_nascimento', 'data de nascimento']);
  else { const a = idade(v.data_nascimento); if (a === null || a < 0 || a > 110) p.push(['data_nascimento', 'data de nascimento válida']); }
  if (!v.whatsapp || v.whatsapp.replace(/\D/g, '').length < 10) p.push(['whatsapp', 'WhatsApp com DDD']);
  if (!v.estado) p.push(['estado', 'estado']);
  if (!v.cidade) p.push(['cidade', 'cidade']);
  if (!v.funcoes.length) p.push(['s2', 'o que você faz']);
  if (!ficha?.foto_rosto) p.push(['q-rosto', 'foto de rosto']);
  if (!ficha?.foto_corpo) p.push(['q-corpo', 'foto de corpo inteiro']);
  if (menor()) {
    if (!v.resp_nome) p.push(['resp_nome', 'nome do responsável']);
    if (!v.resp_parentesco) p.push(['resp_parentesco', 'parentesco do responsável']);
    if (!v.resp_whatsapp) p.push(['resp_whatsapp', 'WhatsApp do responsável']);
    if (!v.resp_autoriza) p.push(['resp_autoriza', 'autorização do responsável']);
  }
  if (!v.aceite_termos) p.push(['aceite_termos', 'aceite dos termos']);
  if (!v.aceite_imagem) p.push(['aceite_imagem', 'autorização das fotos']);
  if (jaParticipou() && !v.aceite_uso_imagem) p.push(['aceite_uso_imagem', 'aceite do Termo de Uso de Imagem e Voz']);
  return p;
}

function atualizarProgresso() {
  const v = lerForm();
  const extras = [v.nome_artistico, v.nivel_experiencia, v.formacao, v.trabalhos, v.habilidades.length, v.disponibilidade.length, v.instagram || v.tiktok || v.youtube, v.tempo_atuacao];
  void extras; // campos opcionais não contam: completou o obrigatório, é 100%
  const obrig = 8 + (modoConexao ? 1 : 0) + (menor() ? 4 : 0) + 2 + (jaParticipou() ? 1 : 0);
  const faltam = pendencias(v).length;
  const pct = Math.max(0, Math.min(100, Math.round(((obrig - faltam) / obrig) * 100)));
  $('#barra i').style.width = pct + '%';
  $('#barra').setAttribute('aria-valuenow', String(pct));
  $('#prog-txt').textContent = `${pct}% preenchido`;
  const enviada = ficha && ficha.status !== 'rascunho';
  $('#prog-falta').textContent = faltam ? `Faltam ${faltam} ${faltam === 1 ? 'item obrigatório' : 'itens obrigatórios'}` : (enviada ? 'Ficha completa' : 'Pronta para enviar');
}

function mostrarStatus() {
  const st = ficha?.status || 'rascunho';
  $('#selo-status').textContent = STATUS_TXT[st] || st;
  $('#codigo').textContent = ficha?.codigo ? `Seu código de talento: ${ficha.codigo}` : '';
  const enviada = st !== 'rascunho';
  $('#btn-enviar').textContent = enviada ? 'Salvar alterações' : 'Enviar ficha';
  $('#btn-salvar').hidden = enviada;
}

async function carregarFoto(tipo) {
  const caminho = ficha?.[tipo === 'rosto' ? 'foto_rosto' : 'foto_corpo'];
  const q = $(tipo === 'rosto' ? '#q-rosto' : '#q-corpo');
  if (!caminho) { q.textContent = 'Sem foto'; return; }
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(caminho, 3600);
  if (error || !data?.signedUrl) { q.textContent = 'Foto enviada'; return; }
  q.innerHTML = '';
  const img = new Image();
  img.alt = tipo === 'rosto' ? 'Sua foto de rosto' : 'Sua foto de corpo inteiro';
  img.src = data.signedUrl;
  q.append(img);
}

// reduz a foto no próprio celular antes de enviar (máx. 1600 px, JPG)
async function comprimir(arquivo) {
  let bmp;
  try { bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }); }
  catch { throw new Error('Não consegui abrir essa imagem. Envie uma foto em JPG ou PNG.'); }
  const lado = 1600;
  const escala = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * escala); c.height = Math.round(bmp.height * escala);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
  if (!blob) throw new Error('Não consegui preparar a foto. Tente outra imagem.');
  if (blob.size > 5 * 1024 * 1024) throw new Error('A foto é grande demais. Use uma imagem de até 5 MB.');
  return blob;
}

async function enviarFoto(input) {
  const arquivo = input.files?.[0];
  input.value = '';
  if (!arquivo) return;
  const tipo = input.dataset.tipo;
  const coluna = tipo === 'rosto' ? 'foto_rosto' : 'foto_corpo';
  const q = $(tipo === 'rosto' ? '#q-rosto' : '#q-corpo');
  if (arquivo.size > 25 * 1024 * 1024) return mostrar(msg, 'Essa foto passa de 25 MB. Escolha uma imagem menor.');
  const antes = q.innerHTML;
  q.textContent = 'Enviando…';
  try {
    const blob = await comprimir(arquivo);
    const caminho = `${uid}/${tipo}-${Date.now()}.jpg`;
    const up = await sb.storage.from(BUCKET).upload(caminho, blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '3600' });
    if (up.error) throw up.error;
    const anterior = ficha[coluna];
    const { data, error } = await sb.from('talentos').update({ [coluna]: caminho }).eq('id', uid).select().single();
    if (error) { await sb.storage.from(BUCKET).remove([caminho]); throw error; }
    ficha = { ...ficha, ...data };
    if (anterior && anterior !== caminho) sb.storage.from(BUCKET).remove([anterior]).catch(() => {});
    await carregarFoto(tipo);
    atualizarProgresso();
    mostrar(msg, 'Foto salva.', 'ok');
  } catch (e) {
    q.innerHTML = antes;
    mostrar(msg, traduzErro(e));
  }
}

// depois de enviada, a ficha some e fica só a tela de parabéns
function telaSucesso(sim, titulo) {
  $('#sucesso').hidden = !sim;
  form.hidden = sim;
  for (const s of ['.ficha-topo', '.progresso']) $(s).hidden = sim;
  if (sim) {
    mostrar(msg, '');
    if (titulo) $('#sucesso-titulo').textContent = titulo;
    $('#sucesso-codigo').textContent = ficha?.codigo ? `Seu código de talento: ${ficha.codigo}` : '';
    $('#sucesso-perfil').hidden = !(ficha?.na_vitrine && ficha?.perfil_publico);
    if (ficha?.codigo) $('#lnk-perfil').href = '/filmes/casting/artista.html?c=' + encodeURIComponent(ficha.codigo);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// mostra o aviso perto dos botões e leva a pessoa direto ao campo com problema
function avisoCampo(id, texto) {
  mostrar(msg, texto);
  const perto = $('#estado-salvo');
  perto.textContent = texto;
  perto.style.color = '#fecaca';
  const alvo = document.getElementById(id);
  if (alvo) {
    alvo.scrollIntoView({ block: 'center', behavior: 'smooth' });
    if (alvo.matches('input,select,textarea')) { alvo.setAttribute('aria-invalid', 'true'); alvo.focus({ preventScroll: true }); }
  }
}

async function gravar(enviar) {
  $('#estado-salvo').style.color = '';
  const v = lerForm();
  if (enviar) {
    const p = pendencias(v);
    if (p.length) return avisoCampo(p[0][0], 'Para enviar, falta: ' + p.map((x) => x[1]).join(', ') + '.');
  }
  const botoes = [$('#btn-salvar'), $('#btn-enviar')];
  botoes.forEach((b) => { b.disabled = true; });
  if (!menor()) Object.assign(v, { resp_nome: null, resp_parentesco: null, resp_whatsapp: null, resp_email: null, resp_autoriza: false });
  if (enviar && ficha.status === 'rascunho') v.status = 'enviado';
  const { data, error } = await sb.from('talentos').update(v).eq('id', uid).select().single();
  botoes.forEach((b) => { b.disabled = false; });
  if (error) {
    const t = traduzErro(error);
    return avisoCampo(/WhatsApp/.test(t) ? 'whatsapp' : (/nome e esta data/.test(t) ? 'nome_completo' : null), t);
  }
  const primeiraVez = enviar && ficha.status === 'rascunho';
  ficha = { ...ficha, ...data };
  sujo = false;
  mostrarStatus();
  atualizarProgresso();
  $('#estado-salvo').textContent = 'Salvo às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (enviar) {
    telaSucesso(true, primeiraVez ? 'Parabéns! Ficha enviada com sucesso.' : 'Pronto! Suas alterações foram salvas.');
  } else {
    mostrar(msg, 'Rascunho salvo. Você pode continuar depois.', 'ok');
  }
}

async function iniciar() {
  if (!configurado) { $('#codigo').textContent = ''; return avisoSemConfig(msg); }
  const s = await exigirLogin();
  if (!s) return;
  uid = s.user.id;
  $('#quem').textContent = s.user.email;
  $('#email').value = s.user.email;
  preencherUFs();

  let { data, error } = await sb.from('talentos').select('*').eq('id', uid).maybeSingle();
  let veioDoForms = false;
  if (!error && !data) {
    // quem já se cadastrou no Google Forms (2ª temporada) recebe a ficha preenchida
    const r = await sb.rpc('puxar_cadastro_importado');
    if (!r.error && r.data && r.data !== 'ja_existe') {
      veioDoForms = true;
      ({ data, error } = await sb.from('talentos').select('*').eq('id', uid).maybeSingle());
    }
  }
  if (!error && !data) ({ data, error } = await sb.from('talentos').insert({ id: uid }).select().single());
  if (error) { $('#codigo').textContent = ''; return mostrar(msg, traduzErro(error)); }
  ficha = { ...data, _nomeConta: s.user.user_metadata?.nome || '' };

  // veio por um link do Conexão RJ (ex.: /filmes/casting/segunda-temporada): mostra a parte da série
  const tLink = new URLSearchParams(location.search).get('temporada') || localStorage.getItem('casting7-temporada');
  modoConexao = ['t1', 't2', 't3'].includes(tLink) || (ficha.temporadas || []).length > 0;
  preencherForm(ficha);
  if (['t1', 't2', 't3'].includes(tLink) && !(ficha.temporadas || []).length) {
    const caixa = document.querySelector(`[data-lista="temporadas"] input[value="${tLink}"]`);
    if (caixa) { caixa.checked = true; sujo = true; atualizarVisiveis(); }
  }
  mostrarStatus();
  form.hidden = false;
  atualizarProgresso();
  carregarFoto('rosto'); carregarFoto('corpo');
  $('#btn-editar').addEventListener('click', () => telaSucesso(false));
  if (ficha.status !== 'rascunho') telaSucesso(true, 'Sua ficha já foi enviada.');
  else if (veioDoForms) mostrar(msg, 'Encontramos seu cadastro da 2ª temporada e já preenchemos sua ficha. Confira os dados, envie suas duas fotos, aceite o Termo de Uso de Imagem e Voz e toque em "Enviar ficha".', 'info');

  form.addEventListener('input', (e) => { sujo = true; e.target.removeAttribute?.('aria-invalid'); atualizarVisiveis(); atualizarProgresso(); });
  form.addEventListener('change', () => { sujo = true; atualizarVisiveis(); atualizarProgresso(); });
  $$('input[type=file]', form).forEach((i) => i.addEventListener('change', () => enviarFoto(i)));
  $('#btn-salvar').addEventListener('click', () => gravar(false));
  form.addEventListener('submit', (e) => { e.preventDefault(); gravar(true); });
  window.addEventListener('beforeunload', (e) => { if (sujo) { e.preventDefault(); e.returnValue = ''; } });
}

$('#btn-sair').addEventListener('click', sair);
iniciar().catch((e) => mostrar(msg, traduzErro(e)));
