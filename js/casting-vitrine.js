// MR7 Casting 7 — vitrine pública e perfil do artista
// Só lê a função vitrine_talentos (sem contato, sem data de nascimento) e as fotos de quem está publicado.
import { sb, configurado, $ } from './casting.js';

const BUCKET = 'talentos-fotos';
const WHATS_MR7 = '5521967007447';
const ELENCO = ['ator', 'atriz', 'figurante', 'dublagem', 'apresentacao', 'modelo', 'danca', 'canto'];
const ROT = {
  funcoes: { ator: 'Ator', atriz: 'Atriz', figurante: 'Figuração', dublagem: 'Dublagem / locução', apresentacao: 'Apresentação', danca: 'Dança', canto: 'Canto / música', modelo: 'Modelo',
    direcao: 'Direção', assistente_direcao: 'Assistente de direção', direcao_elenco: 'Direção de elenco', producao: 'Produção', roteiro: 'Roteiro', fotografia: 'Fotografia / câmera',
    som: 'Som', edicao: 'Edição / cor', arte: 'Arte / cenografia', figurino: 'Figurino', maquiagem: 'Maquiagem / caracterização', foto_still: 'Fotografia still', making_of: 'Making of / social media', outra: 'Outra' },
  habilidades: { improviso: 'Improvisação', comedia: 'Comédia', drama: 'Drama', danca: 'Dança', canto: 'Canto', instrumento: 'Toca instrumento', artes_marciais: 'Artes marciais / luta cênica', esportes: 'Esportes', dirige_carro: 'Dirige carro', dirige_moto: 'Pilota moto', memorizacao: 'Boa memorização', camera: 'Experiência em câmera' },
  tempo: { comecando: 'Começando agora', menos_1: 'Menos de 1 ano de carreira', '1_3': '1 a 3 anos de carreira', '3_5': '3 a 5 anos de carreira', '5_10': '5 a 10 anos de carreira', mais_10: 'Mais de 10 anos de carreira' },
};

const el = (tag, props = {}, ...filhos) => { const e = document.createElement(tag); Object.assign(e, props); e.append(...filhos.filter((f) => f !== null && f !== undefined && f !== '')); return e; };
const funcoesTxt = (t) => (t.funcoes || []).map((f) => (f === 'outra' && t.funcao_outra ? t.funcao_outra : ROT.funcoes[f] || f));
const local = (t) => [t.cidade, t.estado].filter(Boolean).join(', ');
const linhaMeta = (t) => [t.idade ? `${t.idade} anos` : '', local(t)].filter(Boolean).join(' · ');
const perfilUrl = (codigo) => `/filmes/casting/artista.html?c=${encodeURIComponent(codigo)}`;
const fotos = new Map();

async function assinar(lista) {
  const caminhos = lista.flatMap((t) => [t.foto_rosto, t.foto_corpo]).filter((c) => c && !fotos.has(c));
  if (!caminhos.length) return;
  const { data } = await sb.storage.from(BUCKET).createSignedUrls(caminhos, 3600);
  (data || []).forEach((d) => { if (d.signedUrl) fotos.set(d.path, d.signedUrl); });
}

function linkWhats(texto) { return `https://wa.me/${WHATS_MR7}?text=${encodeURIComponent(texto)}`; }

// links externos só em https, montados a partir do que o talento digitou
function urlSegura(v) {
  const s = String(v || '').trim();
  try { const u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null; } catch { return null; }
}
function rede(v, base) {
  const s = String(v || '').trim();
  if (!s) return null;
  const u = urlSegura(s);
  if (u) return u;
  const h = s.replace(/^@/, '').replace(/[^\w.]/g, '');
  return h ? base + h : null;
}
function idYoutube(v) {
  const m = String(v || '').match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

// ---------- vitrine ----------
let todos = [];

function cartao(t) {
  const q = el('div', { className: 'quadro' });
  const u = fotos.get(t.foto_rosto);
  if (u) q.append(el('img', { src: u, alt: `Foto de ${t.nome}`, loading: 'lazy' }));
  return el('a', { className: 'talento', href: perfilUrl(t.codigo) }, q,
    el('div', {}, el('b', { textContent: t.nome }),
      el('small', { textContent: funcoesTxt(t).slice(0, 3).join(' · ') }),
      el('small', { textContent: linhaMeta(t) })));
}

function filtrar() {
  const q = $('#v-busca').value.trim().toLowerCase();
  const area = $('#v-area').value, fn = $('#v-funcao').value, uf = $('#v-uf').value;
  return todos.filter((t) => {
    const fs = t.funcoes || [];
    if (area === 'elenco' && !fs.some((f) => ELENCO.includes(f))) return false;
    if (area === 'equipe' && !fs.some((f) => !ELENCO.includes(f))) return false;
    if (fn && !fs.includes(fn)) return false;
    if (uf && t.estado !== uf) return false;
    if (!q) return true;
    return [t.nome, t.cidade, t.estado, funcoesTxt(t).join(' '), (t.habilidades || []).map((h) => ROT.habilidades[h] || h).join(' '), t.idiomas, t.sotaques, t.trabalhos]
      .join(' ').toLowerCase().includes(q);
  });
}

function desenharVitrine() {
  const lista = filtrar();
  const g = $('#v-grade');
  g.replaceChildren(...lista.map(cartao));
  $('#v-contagem').textContent = todos.length ? `${lista.length} ${lista.length === 1 ? 'talento' : 'talentos'}` : '';
  $('#v-vazio').hidden = lista.length > 0;
  $('#v-vazio-txt').textContent = todos.length ? 'Nenhum talento com esses filtros. Tente outra busca ou fale com a gente: temos mais nomes no banco.' : 'A vitrine está sendo montada. Os primeiros talentos aparecem aqui em breve.';
}

async function iniciarVitrine() {
  const ufs = new Set();
  $('#v-funcao').append(...Object.entries(ROT.funcoes).filter(([v]) => v !== 'outra').map(([v, r]) => el('option', { value: v, textContent: r })));
  $('#lnk-produtora').href = linkWhats('Olá! Vi a vitrine do Casting 7 da MR7 Filmes e quero uma seleção de talentos para uma produção.');
  if (!configurado) { $('#v-vazio').hidden = false; return; }
  const { data, error } = await sb.rpc('vitrine_talentos');
  if (error) { $('#v-vazio').hidden = false; $('#v-vazio-txt').textContent = 'Não foi possível carregar a vitrine agora. Tente de novo em instantes.'; return; }
  todos = data || [];
  todos.forEach((t) => t.estado && ufs.add(t.estado));
  $('#v-uf').append(...[...ufs].sort().map((u) => el('option', { value: u, textContent: u })));
  await assinar(todos);
  desenharVitrine();
  ['#v-busca', '#v-area', '#v-funcao', '#v-uf'].forEach((id) => $(id).addEventListener('input', desenharVitrine));
}

// ---------- perfil do artista ----------
function bloco(titulo, ...conteudo) {
  const c = conteudo.filter((x) => x !== null && x !== undefined && x !== '');
  return c.length ? el('section', { className: 'perfil-bloco' }, el('h2', { textContent: titulo }), ...c) : null;
}
const chips = (lista) => (lista.length ? el('div', { className: 'chips' }, ...lista.map((x) => el('span', { textContent: x }))) : null);
const linhas = (txt) => {
  const ls = String(txt || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return ls.length ? el('ul', { className: 'lista-trab' }, ...ls.map((l) => el('li', { textContent: l }))) : null;
};

async function iniciarPerfil() {
  const codigo = new URLSearchParams(location.search).get('c') || '';
  const caixa = $('#perfil');
  const naoAchou = () => { caixa.replaceChildren(el('div', { className: 'painel', style: 'text-align:center' },
    el('h1', { textContent: 'Perfil não encontrado' }),
    el('p', { className: 'muted', textContent: 'Este perfil não existe ou não está mais na vitrine.' }),
    el('a', { className: 'btn btn-cine', href: '/filmes/casting/vitrine.html', textContent: 'Ver a vitrine' }))); };
  if (!configurado || !/^MR7-TALENTO-\d+$/i.test(codigo)) return naoAchou();
  const { data, error } = await sb.rpc('vitrine_talentos', { p_codigo: codigo });
  const t = data?.[0];
  if (error || !t) return naoAchou();
  await assinar([t]);
  document.title = `${t.nome} | Casting 7 · MR7 Filmes`;

  const fs = funcoesTxt(t);
  const meta = [t.idade ? `${t.idade} anos` : '', local(t), ROT.tempo[t.tempo_atuacao] || '', t.drt ? 'Com DRT' : ''].filter(Boolean);
  const fotoR = fotos.get(t.foto_rosto), fotoC = fotos.get(t.foto_corpo);
  const galeria = el('div', { className: 'perfil-fotos' },
    fotoR ? el('a', { href: fotoR, target: '_blank', rel: 'noopener' }, el('img', { src: fotoR, alt: `${t.nome}, foto de rosto` })) : null,
    fotoC ? el('a', { href: fotoC, target: '_blank', rel: 'noopener' }, el('img', { src: fotoC, alt: `${t.nome}, foto de corpo inteiro` })) : null);

  const contratar = el('a', { className: 'btn btn-cine', target: '_blank', rel: 'noopener', textContent: 'Quero este talento',
    href: linkWhats(`Olá! Vi o perfil de ${t.nome} (${t.codigo}) na vitrine do Casting 7 da MR7 Filmes e quero saber da disponibilidade para uma produção.`) });
  const compartilhar = el('button', { type: 'button', className: 'btn btn-linha', textContent: 'Compartilhar perfil' });
  const aviso = el('span', { className: 'pequeno muted', role: 'status' });
  compartilhar.addEventListener('click', async () => {
    const url = location.origin + perfilUrl(t.codigo);
    try {
      if (navigator.share) { await navigator.share({ title: `${t.nome} · Casting 7 MR7 Filmes`, url }); return; }
      await navigator.clipboard.writeText(url); aviso.textContent = 'Link copiado.';
    } catch { /* a pessoa fechou o compartilhamento */ }
  });

  const yt = idYoutube(t.link_video) || idYoutube(t.youtube);
  const videoLink = !yt ? urlSegura(t.link_video) : null;
  const video = yt
    ? el('div', { className: 'video' }, el('iframe', { src: `https://www.youtube-nocookie.com/embed/${yt}`, title: `Vídeo de ${t.nome}`, loading: 'lazy', allow: 'encrypted-media; picture-in-picture; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin' }))
    : (videoLink ? el('a', { className: 'btn btn-linha', href: videoLink, target: '_blank', rel: 'noopener noreferrer', textContent: 'Assistir vídeo de apresentação' }) : null);

  const redes = [
    ['Instagram', rede(t.instagram, 'https://instagram.com/')],
    ['TikTok', rede(t.tiktok, 'https://www.tiktok.com/@')],
    ['YouTube', urlSegura(t.youtube)],
  ].filter(([, u]) => u).map(([n, u]) => el('a', { className: 'btn btn-linha', href: u, target: '_blank', rel: 'noopener noreferrer', textContent: n }));

  const idiomas = [t.idiomas ? `Idiomas: ${t.idiomas}` : '', t.sotaques ? `Sotaques: ${t.sotaques}` : ''].filter(Boolean);

  caixa.replaceChildren(el('article', { className: 'perfil' },
    galeria,
    el('div', { className: 'perfil-info' },
      el('p', { className: 'idtalento', textContent: t.codigo }),
      el('h1', { textContent: t.nome }),
      el('p', { className: 'perfil-funcoes', textContent: fs.join(' · ') }),
      chips(meta),
      t.bio ? el('p', { className: 'perfil-bio', textContent: t.bio }) : null,
      el('div', { className: 'btns', style: 'margin:22px 0 6px' }, contratar, compartilhar),
      aviso,
      bloco('Vídeo', video),
      bloco('Trabalhos', linhas(t.trabalhos)),
      bloco('Formação', linhas(t.formacao)),
      bloco('Habilidades', chips((t.habilidades || []).map((h) => ROT.habilidades[h] || h))),
      bloco('Idiomas e sotaques', idiomas.length ? el('p', { textContent: idiomas.join(' · ') }) : null),
      bloco('Redes', redes.length ? el('div', { className: 'btns' }, ...redes) : null),
      el('p', { className: 'nota', style: 'margin:28px 0 0', textContent: 'Contratação e agenda pela MR7 Filmes. Os contatos pessoais do talento não são divulgados.' }))));
}

if (document.body.dataset.pagina === 'perfil') iniciarPerfil();
else iniciarVitrine();
