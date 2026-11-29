-- MR7 CASTING 7 — 29/11/2026. Aplicado no projeto MR7-CASTING-7 (migrations "tempo_de_atuacao" e
-- "sem_cadastro_repetido_e_excluir_importado").

-- "Há quanto tempo você atua?" (substitui "idade que interpreta" e "altura" na tela; as colunas antigas ficam vazias)
alter table public.talentos add column if not exists tempo_atuacao text;
alter table public.talentos add constraint talentos_tempo_atuacao_ck
  check (tempo_atuacao is null or tempo_atuacao in ('comecando','menos_1','1_3','3_5','5_10','mais_10'));

-- Sem cadastro repetido: mesmo WhatsApp (só dígitos, sem o 55) ou mesmo nome + nascimento de outra ficha
create or replace function public.so_digitos_fone(t text)
returns text language sql immutable set search_path = public as $$
  select case when d ~ '^55[0-9]{10,11}$' then substr(d, 3) else d end
  from (select regexp_replace(coalesce(t, ''), '[^0-9]', '', 'g') as d) x
$$;

create or replace function public.nome_normalizado(t text)
returns text language sql immutable set search_path = public as $$
  select lower(trim(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g')))
$$;

create or replace function public.talentos_sem_repeticao()
returns trigger language plpgsql security definer set search_path = public as $$
declare fone text := public.so_digitos_fone(new.whatsapp);
begin
  if public.is_casting_admin() then return new; end if;
  if length(fone) >= 10 and exists (select 1 from public.talentos t
       where t.id <> new.id and public.so_digitos_fone(t.whatsapp) = fone) then
    raise exception 'Já existe um cadastro com este WhatsApp. Entre com o e-mail que você usou da outra vez ou fale com a MR7 em contato@grupomr7.com.br.';
  end if;
  if new.data_nascimento is not null and length(public.nome_normalizado(new.nome_completo)) > 3 and exists (
       select 1 from public.talentos t where t.id <> new.id and t.data_nascimento = new.data_nascimento
         and public.nome_normalizado(t.nome_completo) = public.nome_normalizado(new.nome_completo)) then
    raise exception 'Já existe um cadastro com este nome e esta data de nascimento. Entre com o e-mail que você usou da outra vez ou fale com a MR7 em contato@grupomr7.com.br.';
  end if;
  return new;
end $$;
revoke all on function public.talentos_sem_repeticao() from public, anon, authenticated;

create trigger talentos_sem_repeticao
  before insert or update of whatsapp, nome_completo, data_nascimento on public.talentos
  for each row execute function public.talentos_sem_repeticao();

-- A direção pode excluir cadastros vindos do Forms
grant delete on public.cadastros_importados to authenticated;
create policy "direcao exclui importados" on public.cadastros_importados
  for delete to authenticated using ((select public.is_casting_admin()));
