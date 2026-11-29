-- MR7 CASTING 7 — cadastros vindos do Google Forms (2ª temporada). Aplicado em 28/11/2026.
-- Importados: 36 pessoas (42 linhas, 6 envios repetidos da mesma pessoa; ficou o mais recente).
-- NÃO importados (ficam só na planilha do Forms): RG, CPF, endereço completo, link de edição, pontuação.
-- Os dados em si não ficam neste repositório.

create table if not exists public.cadastros_importados (
  id uuid primary key default gen_random_uuid(),
  origem text not null default 'forms_t2',
  temporada text not null default 't2',
  email text not null, email_alt text,
  nome_completo text, nome_artistico text, data_nascimento date, nascimento_informado text,
  whatsapp text, experiencia text, habilidades_texto text, disponibilidade_obs text, observacoes text,
  local_gravacao text, drt_informado text,
  termo_forms_aceito boolean not null default false, form_enviado_em timestamptz,
  convite_email_em timestamptz, convite_whatsapp_em timestamptz,
  vinculado_a uuid references auth.users(id) on delete set null, vinculado_em timestamptz,
  criado_em timestamptz not null default now(),
  constraint importados_temporada_ck check (temporada in ('t1','t2','t3'))
);
create unique index if not exists importados_email_uk on public.cadastros_importados (lower(email));
alter table public.cadastros_importados enable row level security;
revoke all on public.cadastros_importados from anon, authenticated;
grant select, update on public.cadastros_importados to authenticated;
create policy "direcao le importados" on public.cadastros_importados
  for select to authenticated using ((select public.is_casting_admin()));
create policy "direcao atualiza importados" on public.cadastros_importados
  for update to authenticated using ((select public.is_casting_admin())) with check ((select public.is_casting_admin()));

-- puxar_cadastro_importado(): security definer, chamada pela ficha quando a pessoa ainda não tem ficha.
-- Procura o importado pelo e-mail da conta (ou e-mail alternativo), cria a ficha em rascunho com
-- temporada t2, nome, nascimento, WhatsApp, experiência/habilidades (em "trabalhos") e disponibilidade,
-- e marca o importado como vinculado. Texto completo aplicado via migration "cadastros_importados_forms".

-- Edge Function: supabase/functions/convidar-forms (só a direção aciona; manda o convite do Supabase
-- Auth pelo SMTP do Resend, até 25 por clique). Limite de e-mails do Auth: 60 por hora.
