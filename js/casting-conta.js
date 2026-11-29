// MR7 Casting 7 — entrar, criar conta, confirmar e-mail, recuperar senha
import { sb, configurado, $, $$, mostrar, traduzErro, pagina, destinoSeguro, sessaoAtual, avisoSemConfig } from './casting.js';

const msg = $('#msg');
const telas = ['#f-entrar', '#f-cadastro', '#enviado', '#f-esqueci', '#f-nova', '#logado'];
const params = new URLSearchParams(location.search);
// link de temporada (ex.: /filmes/casting/segunda-temporada): leva a temporada até a ficha
const NOMES_T = { t1: '1ª temporada', t2: '2ª temporada', t3: '3ª temporada · seleção 2027' };
const temporada = NOMES_T[params.get('temporada')] ? params.get('temporada') : (localStorage.getItem('casting7-temporada') || '');
if (NOMES_T[params.get('temporada')]) localStorage.setItem('casting7-temporada', temporada);
const comTemporada = (p) => (NOMES_T[temporada] ? p + (p.includes('?') ? '&' : '?') + 'temporada=' + temporada : p);
const voltar = comTemporada(destinoSeguro(params.get('voltar')));
if (NOMES_T[params.get('temporada')]) {
  $('#titulo').textContent = 'Conexão RJ · ' + NOMES_T[temporada];
  const sub = document.querySelector('.painel .muted.pequeno');
  if (sub) sub.textContent = temporada === 't3'
    ? 'Inscrição gratuita na seleção de elenco. Crie sua conta, confirme o e-mail e preencha sua ficha.'
    : 'Ficha de cadastro e Termo de Uso de Imagem e Voz. Crie sua conta (ou entre, se já tem), confirme o e-mail e preencha.';
}
let emailPendente = '';
let emRecuperacao = params.get('modo') === 'nova-senha' || /type=(recovery|invite)/.test(location.hash);
const veioDeConvite = /type=invite/.test(location.hash) || params.get('convite') === '1';

// o evento de recuperação pode chegar logo no início
if (sb) sb.auth.onAuthStateChange((evento) => { if (evento === 'PASSWORD_RECOVERY') { emRecuperacao = true; modo('nova-senha'); } });

function modo(m) {
  telas.forEach((t) => { $(t).hidden = true; });
  mostrar(msg, '');
  const abas = $('#abas');
  abas.hidden = !['entrar', 'cadastro'].includes(m);
  $('#aba-entrar').setAttribute('aria-selected', String(m === 'entrar'));
  $('#aba-cadastro').setAttribute('aria-selected', String(m === 'cadastro'));
  const alvo = { entrar: '#f-entrar', cadastro: '#f-cadastro', enviado: '#enviado', esqueci: '#f-esqueci', 'nova-senha': '#f-nova', logado: '#logado' }[m] || '#f-entrar';
  $(alvo).hidden = false;
  const primeiro = $(`${alvo} input`);
  if (primeiro && m !== 'logado') primeiro.focus({ preventScroll: true });
}

function ocupado(form, sim) { $$('button', form).forEach((b) => { b.disabled = sim; }); }
const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const senhaBoa = (s) => s.length >= 8 && /[a-zA-Z]/.test(s) && /\d/.test(s);

$('#aba-entrar').addEventListener('click', () => modo('entrar'));
$('#aba-cadastro').addEventListener('click', () => modo('cadastro'));
$$('[data-modo]').forEach((b) => b.addEventListener('click', () => modo(b.dataset.modo)));

// ENTRAR
$('#f-entrar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!configurado) return avisoSemConfig(msg);
  const f = ev.currentTarget;
  const email = $('#e-email').value.trim().toLowerCase();
  const senha = $('#e-senha').value;
  $('#reenviar-entrar').hidden = true;
  if (!emailValido(email) || !senha) return mostrar(msg, 'Digite seu e-mail e sua senha.');
  ocupado(f, true);
  const { error } = await sb.auth.signInWithPassword({ email, password: senha });
  ocupado(f, false);
  if (error) {
    mostrar(msg, traduzErro(error));
    if (/not confirmed/i.test(error.message)) { emailPendente = email; $('#reenviar-entrar').hidden = false; }
    return;
  }
  location.replace(voltar);
});

// CRIAR CONTA
$('#f-cadastro').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!configurado) return avisoSemConfig(msg);
  const f = ev.currentTarget;
  const nome = $('#c-nome').value.trim();
  const email = $('#c-email').value.trim().toLowerCase();
  const senha = $('#c-senha').value;
  if (nome.length < 3) return mostrar(msg, 'Digite seu nome completo.');
  if (!emailValido(email)) return mostrar(msg, 'Digite um e-mail válido.');
  if (!senhaBoa(senha)) return mostrar(msg, 'A senha precisa ter pelo menos 8 caracteres, com letras e números.');
  if (senha !== $('#c-senha2').value) return mostrar(msg, 'As duas senhas não são iguais.');
  ocupado(f, true);
  const { data, error } = await sb.auth.signUp({
    email, password: senha,
    options: { emailRedirectTo: pagina(comTemporada('ficha.html')), data: { nome } },
  });
  ocupado(f, false);
  if (error) return mostrar(msg, traduzErro(error));
  // o Supabase devolve um usuário "vazio" quando o e-mail já existe (para não revelar cadastros)
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return mostrar(msg, 'Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci a senha".');
  }
  if (data.session) return location.replace(pagina(comTemporada('ficha.html'))); // confirmação desligada no projeto
  emailPendente = email;
  $('#enviado-email').textContent = email;
  modo('enviado');
});

async function reenviar(botao) {
  if (!emailPendente) return;
  botao.disabled = true;
  const { error } = await sb.auth.resend({ type: 'signup', email: emailPendente, options: { emailRedirectTo: pagina(comTemporada('ficha.html')) } });
  botao.disabled = false;
  mostrar(msg, error ? traduzErro(error) : 'Pronto, reenviamos o link. Confira seu e-mail.', error ? 'erro' : 'ok');
}
$('#btn-reenviar').addEventListener('click', (e) => reenviar(e.currentTarget));
$('#btn-reenviar-entrar').addEventListener('click', (e) => reenviar(e.currentTarget));

// ESQUECI A SENHA
$('#f-esqueci').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if (!configurado) return avisoSemConfig(msg);
  const f = ev.currentTarget;
  const email = $('#r-email').value.trim().toLowerCase();
  if (!emailValido(email)) return mostrar(msg, 'Digite um e-mail válido.');
  ocupado(f, true);
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: pagina('conta.html?modo=nova-senha') });
  ocupado(f, false);
  if (error) return mostrar(msg, traduzErro(error));
  mostrar(msg, 'Se esse e-mail tiver cadastro, você vai receber um link para criar a nova senha.', 'ok');
});

// NOVA SENHA (chega pelo link do e-mail)
$('#f-nova').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const senha = $('#n-senha').value;
  if (!senhaBoa(senha)) return mostrar(msg, 'A senha precisa ter pelo menos 8 caracteres, com letras e números.');
  if (senha !== $('#n-senha2').value) return mostrar(msg, 'As duas senhas não são iguais.');
  ocupado(f, true);
  const { error } = await sb.auth.updateUser({ password: senha });
  ocupado(f, false);
  if (error) return mostrar(msg, traduzErro(error));
  mostrar(msg, 'Senha alterada. Levando você para a sua ficha…', 'ok');
  setTimeout(() => location.replace(pagina('ficha.html')), 1200);
});

$('#btn-sair').addEventListener('click', async () => { await sb.auth.signOut(); modo('entrar'); });

// início
(async () => {
  if (!configurado) { modo(params.get('modo') === 'cadastro' ? 'cadastro' : 'entrar'); return avisoSemConfig(msg); }
  // erro vindo de link vencido do e-mail
  const hash = new URLSearchParams(location.hash.slice(1));
  const erroLink = hash.get('error_description') || params.get('error_description');
  const s = await sessaoAtual();
  if (emRecuperacao && s) {
    modo('nova-senha');
    if (veioDeConvite) {
      $('#titulo').textContent = 'Bem-vindo ao Casting 7';
      mostrar(msg, `Olá! Crie uma senha para a conta ${s.user.email}. Depois você confere a ficha que já preenchemos com o seu cadastro da 2ª temporada.`, 'info');
    }
    return;
  }
  if (s) { $('#logado-email').textContent = s.user.email; modo('logado'); return; }
  const m = params.get('modo');
  modo(['cadastro', 'esqueci'].includes(m) ? m : 'entrar');
  if (erroLink) mostrar(msg, /expired|invalid/i.test(erroLink) ? 'Esse link venceu ou já foi usado. Entre com sua senha ou peça um novo link.' : traduzErro(erroLink));
})();
