-- MR7 Casting 7 — vitrine pública e página de cada artista (29/11/2026)
-- Regra: só aparece na vitrine quem AUTORIZOU (perfil_publico, marcado pelo próprio talento)
-- E foi PUBLICADO pela direção (na_vitrine). WhatsApp, e-mail, data de nascimento e
-- documentos nunca saem do banco: a vitrine só recebe os campos listados na função abaixo.

alter table public.talentos
  add column if not exists bio text,
  add column if not exists perfil_publico boolean not null default false,
  add column if not exists perfil_publico_em timestamptz,
  add column if not exists na_vitrine boolean not null default false,
  add column if not exists na_vitrine_em timestamptz;

alter table public.talentos add constraint talentos_bio_tamanho check (bio is null or char_length(bio) <= 700);

-- regras da vitrine (roda depois de talentos_antes_de_gravar e talentos_sem_repeticao: ordem alfabética)
create or replace function public.talentos_vitrine_regras()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  admin boolean := public.is_casting_admin();
  menor boolean := new.data_nascimento is not null and date_part('year', age(current_date, new.data_nascimento)) < 18;
begin
  -- só a direção publica ou tira da vitrine
  if not admin then
    if tg_op = 'INSERT' then new.na_vitrine := false; new.na_vitrine_em := null;
    else new.na_vitrine := old.na_vitrine; new.na_vitrine_em := old.na_vitrine_em; end if;
  end if;
  -- menor de idade só com a autorização do responsável
  if menor and not coalesce(new.resp_autoriza, false) then new.perfil_publico := false; end if;
  -- data da autorização do talento
  if new.perfil_publico and (tg_op = 'INSERT' or not old.perfil_publico) then new.perfil_publico_em := now(); end if;
  if not new.perfil_publico then new.perfil_publico_em := null; end if;
  -- tirou a autorização: sai da vitrine na hora
  if not new.perfil_publico then new.na_vitrine := false; end if;
  if new.na_vitrine and (tg_op = 'INSERT' or not old.na_vitrine) then new.na_vitrine_em := now(); end if;
  if not new.na_vitrine then new.na_vitrine_em := null; end if;
  return new;
end $$;

create or replace trigger talentos_vitrine_regras before insert or update on public.talentos
  for each row execute function public.talentos_vitrine_regras();

-- o que o público vê (sem contato, sem data de nascimento, sem documentos)
create or replace function public.vitrine_talentos(p_codigo text default null)
returns table (
  codigo text, nome text, idade int, cidade text, estado text,
  funcoes text[], funcao_outra text, nivel_experiencia text, tempo_atuacao text,
  bio text, formacao text, trabalhos text, habilidades text[], idiomas text, sotaques text,
  drt boolean, instagram text, tiktok text, youtube text, link_video text,
  foto_rosto text, foto_corpo text, publicado_em timestamptz
) language sql stable security definer set search_path = public as $$
  select t.codigo,
         coalesce(nullif(trim(t.nome_artistico), ''), t.nome_completo),
         case when t.data_nascimento is null then null else date_part('year', age(current_date, t.data_nascimento))::int end,
         t.cidade, t.estado, t.funcoes, t.funcao_outra, t.nivel_experiencia, t.tempo_atuacao,
         t.bio, t.formacao, t.trabalhos, t.habilidades, t.idiomas, t.sotaques,
         t.drt_status = 'possui', t.instagram, t.tiktok, t.youtube, t.link_video,
         t.foto_rosto, t.foto_corpo, t.na_vitrine_em
    from public.talentos t
   where t.na_vitrine and t.perfil_publico and t.status <> 'rascunho'
     and (p_codigo is null or t.codigo = upper(trim(p_codigo)))
   order by t.na_vitrine_em desc nulls last
   limit 1000
$$;
revoke all on function public.vitrine_talentos(text) from public;
grant execute on function public.vitrine_talentos(text) to anon, authenticated;

-- fotos de quem está na vitrine podem ser abertas por qualquer visitante (link assinado, temporário)
create or replace function public.foto_na_vitrine(p_caminho text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.talentos t
                  where t.na_vitrine and t.perfil_publico and t.status <> 'rascunho'
                    and p_caminho in (t.foto_rosto, t.foto_corpo))
$$;
revoke all on function public.foto_na_vitrine(text) from public;
grant execute on function public.foto_na_vitrine(text) to anon, authenticated;

create policy "vitrine ve fotos publicadas" on storage.objects for select to anon, authenticated
  using (bucket_id = 'talentos-fotos' and public.foto_na_vitrine(name));

-- a função da regra só roda pelo gatilho, nunca chamada de fora
revoke execute on function public.talentos_vitrine_regras() from public, anon, authenticated;
