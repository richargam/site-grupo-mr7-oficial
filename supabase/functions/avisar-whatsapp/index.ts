// MR7 Casting 7 — avisa por WhatsApp (Evolution API da MR7) quem veio do Google Forms.
// Só a direção aciona. Manda poucos por chamada, com intervalo, para não arriscar o número;
// o painel chama de novo até acabar. Segredos (painel do Supabase > Edge Functions > Secrets):
//   EVOLUTION_URL, EVOLUTION_API_KEY, EVOLUTION_INSTANCE
import { createClient } from "npm:@supabase/supabase-js@2.105.1";

const ORIGENS = [/^https:\/\/(www\.)?grupomr7\.com\.br$/, /^https:\/\/site-grupo-mr7-oficial-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/127\.0\.0\.1:8099$/];
const POR_CHAMADA = 4;
const LINK = "https://grupomr7.com.br/filmes/casting/";

function cors(origem: string | null) {
  const ok = origem && ORIGENS.some((r) => r.test(origem));
  return {
    "Access-Control-Allow-Origin": ok ? origem! : "https://grupomr7.com.br",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const resp = (corpo: unknown, status: number, h: Record<string, string>) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...h, "Content-Type": "application/json" } });
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const limpa = (v?: string) => (v ?? "").replace(/^﻿/, "").trim();

function texto(p: { nome_artistico?: string; nome_completo?: string; email: string }) {
  const nome = (p.nome_artistico || p.nome_completo || "").trim().split(/\s+/)[0] || "";
  return `Olá, ${nome}! Aqui é a MR7 Filmes, da série Conexão RJ.\n\n` +
    `O cadastro do elenco agora fica no nosso site, e os seus dados da 2ª temporada já estão lá. Leva uns 5 minutos para atualizar:\n\n` +
    `1. Entre em ${LINK}\n` +
    `2. Use o seu e-mail ${p.email}. Se recebeu nosso e-mail de convite, toque em "Criar minha senha". Se não recebeu, toque em "Entrar" e depois em "Esqueci a senha".\n` +
    `3. Confira sua ficha, envie duas fotos (rosto e corpo inteiro) e aceite o novo Termo de Uso de Imagem e Voz.\n\n` +
    `O cadastro é gratuito. Obrigado por fazer parte do Conexão RJ!`;
}
function numero(w?: string) {
  let d = String(w ?? "").replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return d.length >= 12 && d.length <= 13 ? d : null;
}

Deno.serve(async (req) => {
  const origem = req.headers.get("Origin");
  const h = cors(origem);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return resp({ erro: "Método não permitido." }, 405, h);
  if (!origem || !ORIGENS.some((r) => r.test(origem))) return resp({ erro: "Origem não permitida." }, 403, h);

  const url = Deno.env.get("SUPABASE_URL")!;
  const comoUsuario = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: admin } = await comoUsuario.rpc("is_casting_admin");
  if (admin !== true) return resp({ erro: "Acesso restrito à direção de elenco." }, 403, h);

  const evUrl = limpa(Deno.env.get("EVOLUTION_URL")).replace(/\/+$/, "");
  const evChave = limpa(Deno.env.get("EVOLUTION_API_KEY"));
  const evInst = limpa(Deno.env.get("EVOLUTION_INSTANCE")) || "mr7crm";
  if (!evUrl || !evChave) return resp({ erro: "sem_configuracao" }, 200, h);

  // o WhatsApp da MR7 está conectado?
  try {
    const st = await fetch(`${evUrl}/instance/connectionState/${evInst}`, { headers: { apikey: evChave }, signal: AbortSignal.timeout(30000) });
    const j = await st.json().catch(() => ({}));
    const estado = j?.instance?.state ?? j?.state;
    if (estado && estado !== "open") return resp({ erro: "desconectado", estado }, 200, h);
  } catch { return resp({ erro: "servico_fora" }, 200, h); }

  const sv = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: lista, error } = await sv.from("cadastros_importados")
    .select("id,email,nome_completo,nome_artistico,whatsapp")
    .is("convite_whatsapp_em", null).is("vinculado_a", null).order("nome_completo").limit(POR_CHAMADA);
  if (error) return resp({ erro: "leitura" }, 500, h);

  const resultado: { id: string; ok: boolean; motivo?: string }[] = [];
  for (const [i, p] of (lista ?? []).entries()) {
    const n = numero(p.whatsapp);
    if (!n) { resultado.push({ id: p.id, ok: false, motivo: "numero_invalido" }); await sv.from("cadastros_importados").update({ convite_whatsapp_em: new Date().toISOString() }).eq("id", p.id); continue; }
    if (i > 0) await espera(6000 + Math.floor(Math.random() * 6000)); // intervalo entre mensagens
    try {
      const r = await fetch(`${evUrl}/message/sendText/${evInst}`, {
        method: "POST", headers: { "Content-Type": "application/json", apikey: evChave },
        body: JSON.stringify({ number: n, text: texto(p) }), signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) { resultado.push({ id: p.id, ok: false, motivo: `http_${r.status}` }); continue; }
      await sv.from("cadastros_importados").update({ convite_whatsapp_em: new Date().toISOString() }).eq("id", p.id);
      resultado.push({ id: p.id, ok: true });
    } catch { resultado.push({ id: p.id, ok: false, motivo: "rede" }); }
  }
  const { count } = await sv.from("cadastros_importados").select("id", { count: "exact", head: true })
    .is("convite_whatsapp_em", null).is("vinculado_a", null);
  return resp({ enviados: resultado.filter((r) => r.ok).length, falhas: resultado.filter((r) => !r.ok).length, restantes: count ?? 0, resultado }, 200, h);
});
