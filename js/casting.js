// MR7 Casting 7 — base compartilhada (cliente Supabase, sessão, mensagens)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.105.1/+esm';
import { CASTING_CONFIG } from './casting-config.js';

export const configurado = Boolean(CASTING_CONFIG.supabaseUrl && CASTING_CONFIG.supabaseKey);

export const sb = configurado
  ? createClient(CASTING_CONFIG.supabaseUrl, CASTING_CONFIG.supabaseKey, {
      // "implicit": o link de confirmação funciona mesmo se a pessoa abrir o e-mail em outro aparelho
      auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'mr7-casting7' },
    })
  : null;

export const pagina = (p = '') => new URL(CASTING_CONFIG.base + p, location.origin).toString();

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function mostrar(el, texto, tipo = 'erro') {
  if (!el) return;
  el.className = `aviso ${tipo}`;
  el.textContent = texto;
  el.hidden = !texto;
  if (texto) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

export function traduzErro(e) {
  const m = String(e?.message || e || '');
  const regras = [
    [/invalid login credentials/i, 'E-mail ou senha incorretos.'],
    [/email not confirmed/i, 'Seu e-mail ainda não foi confirmado. Abra o link que enviamos (veja também a caixa de spam).'],
    [/user already registered|already been registered/i, 'Este e-mail já tem cadastro. Use "Entrar" ou "Esqueci a senha".'],
    [/password should be at least|weak password|password is too weak/i, 'A senha precisa ter pelo menos 8 caracteres, com letras e números.'],
    [/same password|different from the old/i, 'A nova senha precisa ser diferente da anterior.'],
    [/rate limit|too many requests|for security purposes|only request this after/i, 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'],
    [/unable to validate email|invalid email|email address .* is invalid/i, 'Esse e-mail não parece válido. Confira e tente de novo.'],
    [/failed to fetch|network|load failed/i, 'Sem conexão com o servidor. Confira sua internet e tente de novo.'],
    [/jwt expired|session.*missing|not authenticated/i, 'Sua sessão expirou. Entre de novo.'],
    [/payload too large|exceeded the maximum allowed size|entity too large/i, 'A foto é grande demais. Use uma imagem de até 5 MB.'],
    [/mime type|invalid.*type/i, 'Formato de arquivo não aceito. Envie JPG, PNG ou WEBP.'],
  ];
  for (const [re, txt] of regras) if (re.test(m)) return txt;
  // mensagens que o próprio banco escreve em português (regras da ficha)
  if (/[áéíóúãõç]/i.test(m) && m.length < 220) return m;
  return 'Não foi possível concluir agora. Tente de novo em instantes.';
}

export async function sessaoAtual() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session;
}

export async function exigirLogin() {
  const s = await sessaoAtual();
  if (!s) {
    location.replace(pagina('conta.html?modo=entrar&voltar=' + encodeURIComponent(location.pathname)));
    return null;
  }
  return s;
}

export async function sair() {
  if (sb) await sb.auth.signOut();
  location.replace(pagina('conta.html?modo=entrar'));
}

export function avisoSemConfig(el) {
  mostrar(el, 'O cadastro está sendo ligado ao banco de dados. Volte em alguns minutos.', 'info');
}

// links "voltar" só podem apontar para dentro do Casting
export function destinoSeguro(v) {
  return typeof v === 'string' && v.startsWith(CASTING_CONFIG.base) && !v.includes('//') ? v : CASTING_CONFIG.base + 'ficha.html';
}
