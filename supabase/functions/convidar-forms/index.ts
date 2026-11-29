// MR7 Casting 7 — envia convite por e-mail para quem se cadastrou no Google Forms (2ª temporada).
// Só a direção (casting_admins) aciona. Cria a conta (sem senha) e o Supabase manda o e-mail
// "Convite" pelo SMTP do Resend; a pessoa cria a senha em conta.html e acha a ficha preenchida.
import { createClient } from "npm:@supabase/supabase-js@2.105.1";

const ORIGENS = [/^https:\/\/(www\.)?grupomr7\.com\.br$/, /^https:\/\/site-grupo-mr7-oficial-[a-z0-9-]+\.vercel\.app$/, /^http:\/\/127\.0\.0\.1:8099$/];
const LOTE = 25; // máximo por clique (limite de e-mails por hora do Supabase)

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

Deno.serve(async (req) => {
  const origem = req.headers.get("Origin");
  const h = cors(origem);
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  if (req.method !== "POST") return resp({ erro: "Método não permitido." }, 405, h);
  if (!origem || !ORIGENS.some((r) => r.test(origem))) return resp({ erro: "Origem não permitida." }, 403, h);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const servico = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth = req.headers.get("Authorization") ?? "";

  // quem chamou é da direção?
  const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: admin, error: eAdm } = await comoUsuario.rpc("is_casting_admin");
  if (eAdm || admin !== true) return resp({ erro: "Acesso restrito à direção de elenco." }, 403, h);

  let ids: string[] | null = null;
  try { const b = await req.json(); if (Array.isArray(b?.ids)) ids = b.ids.filter((x: unknown) => typeof x === "string").slice(0, LOTE); } catch { /* sem corpo */ }

  const sv = createClient(url, servico, { auth: { persistSession: false, autoRefreshToken: false } });
  let q = sv.from("cadastros_importados").select("id,email,nome_completo,nome_artistico")
    .is("convite_email_em", null).is("vinculado_a", null).order("form_enviado_em").limit(LOTE);
  if (ids) q = q.in("id", ids);
  const { data: lista, error } = await q;
  if (error) return resp({ erro: "Não consegui ler a lista." }, 500, h);

  const redirectTo = `${origem}/filmes/casting/conta.html?modo=nova-senha&convite=1`;
  const resultado: { id: string; ok: boolean; motivo?: string }[] = [];
  for (const p of lista ?? []) {
    const nome = (p.nome_artistico || p.nome_completo || "").trim();
    const { error: e } = await sv.auth.admin.inviteUserByEmail(p.email, { redirectTo, data: { nome } });
    if (e) {
      const ja = /already|registered|exists/i.test(e.message);
      resultado.push({ id: p.id, ok: false, motivo: ja ? "ja_tem_conta" : (/rate|limit/i.test(e.message) ? "limite_por_hora" : "falha") });
      if (/rate|limit/i.test(e.message)) break;
      continue;
    }
    await sv.from("cadastros_importados").update({ convite_email_em: new Date().toISOString() }).eq("id", p.id);
    resultado.push({ id: p.id, ok: true });
  }
  return resp({ enviados: resultado.filter((r) => r.ok).length, resultado }, 200, h);
});
