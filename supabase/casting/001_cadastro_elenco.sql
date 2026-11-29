-- MR7 CASTING 7 — Fase 1: cadastro de elenco
-- Projeto Supabase próprio do Casting 7 (MR7-CASTING-7, separado do CRM747). Aplicado em 28/11/2026.
-- Cada talento só lê e edita a própria ficha; a direção (casting_admins) lê todas.

-- 1) Direção do casting -------------------------------------------------------
create table if not exists public.casting_admins (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);
alter table public.casting_admins enable row level security;
revoke all on public.casting_admins from anon, authenticated;

create or replace function public.is_casting_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.casting_admins where user_id = auth.uid()) $$;
revoke all on function public.is_casting_admin() from public, anon;
grant execute on function public.is_casting_admin() to authenticated;

-- 2) Ficha do talento (Talent ID 7) -------------------------------------------
create sequence if not exists public.talento_numero_seq;

create table if not exists public.talentos (
  id                  uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  numero              bigint not null default nextval('public.talento_numero_seq') unique,
  codigo              text generated always as ('MR7-TALENTO-' || lpad(numero::text, 6, '0')) stored,
  email               text,
  -- identificação
  nome_completo       text,
  nome_artistico      text,
  data_nascimento     date,
  whatsapp            text,
  estado              text,
  cidade              text,
  bairro              text,
  -- perfil artístico
  segmentos           text[] not null default array['cinema'],
  funcoes             text[] not null default '{}',
  funcao_outra        text,
  idade_tela_min      smallint,
  idade_tela_max      smallint,
  altura_cm           smallint,
  nivel_experiencia   text,
  formacao            text,
  trabalhos           text,
  habilidades         text[] not null default '{}',
  idiomas             text,
  sotaques            text,
  -- registro profissional (declarado)
  drt_status          text,
  drt_numero          text,
  drt_uf              text,
  -- disponibilidade
  disponibilidade     text[] not null default '{}',
  disponibilidade_obs text,
  -- redes e materiais
  instagram           text,
  tiktok              text,
  youtube             text,
  link_video          text,
  foto_rosto          text,
  foto_corpo          text,
  -- menor de idade
  resp_nome           text,
  resp_parentesco     text,
  resp_whatsapp       text,
  resp_email          text,
  resp_autoriza       boolean not null default false,
  -- consentimentos
  aceite_termos       boolean not null default false,
  aceite_imagem       boolean not null default false,
  aceite_comunicacoes boolean not null default false,
  aceite_em           timestamptz,
  -- controle
  status              text not null default 'rascunho',
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now(),
  enviado_em          timestamptz,

  constraint talentos_status_ck check (status in ('rascunho','enviado','em_analise','pre_selecionado','reserva','nao_selecionado','aprovado')),
  constraint talentos_drt_ck    check (drt_status is null or drt_status in ('possui','nao_possui','em_andamento','nao_se_aplica')),
  constraint talentos_nivel_ck  check (nivel_experiencia is null or nivel_experiencia in ('iniciante','alguma','profissional')),
  constraint talentos_altura_ck check (altura_cm is null or altura_cm between 50 and 250),
  constraint talentos_idade_ck  check ((idade_tela_min is null or idade_tela_min between 0 and 110)
                                   and (idade_tela_max is null or idade_tela_max between 0 and 110)),
  constraint talentos_tam_ck    check (
        length(coalesce(nome_completo,'')) <= 200 and length(coalesce(nome_artistico,'')) <= 200
    and length(coalesce(whatsapp,'')) <= 40 and length(coalesce(cidade,'')) <= 120 and length(coalesce(bairro,'')) <= 120
    and length(coalesce(formacao,'')) <= 4000 and length(coalesce(trabalhos,'')) <= 6000
    and length(coalesce(idiomas,'')) <= 300 and length(coalesce(sotaques,'')) <= 300
    and length(coalesce(disponibilidade_obs,'')) <= 2000 and length(coalesce(funcao_outra,'')) <= 120
    and length(coalesce(instagram,'')) <= 300 and length(coalesce(tiktok,'')) <= 300
    and length(coalesce(youtube,'')) <= 300 and length(coalesce(link_video,'')) <= 500
    and length(coalesce(resp_nome,'')) <= 200 and length(coalesce(resp_email,'')) <= 200
    and coalesce(array_length(funcoes,1),0) <= 20 and coalesce(array_length(habilidades,1),0) <= 40
  )
);

create index if not exists talentos_status_idx on public.talentos (status);
create index if not exists talentos_cidade_idx on public.talentos (cidade);

-- 3) Regras automáticas (servidor) --------------------------------------------
create or replace function public.talentos_antes_de_gravar()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  admin boolean := public.is_casting_admin();
  idade int;
begin
  if tg_op = 'UPDATE' then
    -- campos que ninguém muda pela tela
    new.id := old.id; new.numero := old.numero; new.criado_em := old.criado_em;
    if new.enviado_em is distinct from old.enviado_em and not admin then new.enviado_em := old.enviado_em; end if;
  end if;

  new.email := (select u.email from auth.users u where u.id = new.id);
  new.atualizado_em := now();

  if not admin then
    if tg_op = 'UPDATE' and old.status not in ('rascunho','enviado') then
      new.status := old.status;               -- em análise: o talento não muda o status
    elsif new.status not in ('rascunho','enviado') then
      raise exception 'Status inválido.';
    end if;
  end if;

  if new.aceite_termos and new.aceite_imagem and new.aceite_em is null then new.aceite_em := now(); end if;

  -- envio da ficha: confere o essencial no servidor
  if new.status = 'enviado' and (tg_op = 'INSERT' or old.status = 'rascunho') then
    if coalesce(trim(new.nome_completo),'') = '' or new.data_nascimento is null or coalesce(trim(new.whatsapp),'') = ''
       or coalesce(new.estado,'') = '' or coalesce(trim(new.cidade),'') = '' or coalesce(array_length(new.funcoes,1),0) = 0
       or new.drt_status is null then
      raise exception 'Preencha os campos obrigatórios antes de enviar.';
    end if;
    if new.foto_rosto is null or new.foto_corpo is null then
      raise exception 'Envie a foto de rosto e a de corpo inteiro antes de enviar.';
    end if;
    if not (new.aceite_termos and new.aceite_imagem) then
      raise exception 'É preciso aceitar os termos e autorizar o uso das fotos para a seleção.';
    end if;
    idade := date_part('year', age(current_date, new.data_nascimento));
    if idade < 18 and (coalesce(trim(new.resp_nome),'') = '' or coalesce(trim(new.resp_whatsapp),'') = '' or not new.resp_autoriza) then
      raise exception 'Menor de idade: preencha os dados e a autorização do responsável legal.';
    end if;
    new.enviado_em := now();
  end if;
  return new;
end $$;
revoke all on function public.talentos_antes_de_gravar() from public, anon, authenticated;

create trigger talentos_antes_de_gravar
  before insert or update on public.talentos
  for each row execute function public.talentos_antes_de_gravar();

-- 4) Quem vê o quê (RLS) ------------------------------------------------------
alter table public.talentos enable row level security;
revoke all on public.talentos from anon;
revoke delete, truncate on public.talentos from authenticated;
grant select, insert, update on public.talentos to authenticated;
grant usage on sequence public.talento_numero_seq to authenticated;

create policy "talento le a propria ficha" on public.talentos
  for select to authenticated using (id = (select auth.uid()) or (select public.is_casting_admin()));

create policy "talento cria a propria ficha" on public.talentos
  for insert to authenticated with check (id = (select auth.uid()));

create policy "talento edita a propria ficha" on public.talentos
  for update to authenticated using (id = (select auth.uid()) or (select public.is_casting_admin()))
  with check (id = (select auth.uid()) or (select public.is_casting_admin()));

-- 5) Fotos (privadas) ---------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('talentos-fotos', 'talentos-fotos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "talento envia as proprias fotos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'talentos-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "talento ve as proprias fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'talentos-fotos' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_casting_admin())));

create policy "talento troca as proprias fotos" on storage.objects
  for update to authenticated
  using (bucket_id = 'talentos-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "talento apaga as proprias fotos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'talentos-fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
