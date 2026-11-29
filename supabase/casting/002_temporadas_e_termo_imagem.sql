-- MR7 CASTING 7 — temporadas do Conexão RJ e Termo de Autorização de Uso de Imagem e Voz
-- Aplicado em 28/11/2026 no projeto MR7-CASTING-7.
-- Quem marca 1ª ou 2ª temporada precisa aceitar o termo; a data e a versão do termo ficam registradas.

alter table public.talentos
  add column if not exists temporadas text[] not null default '{}',
  add column if not exists participacao_tipo text,
  add column if not exists aceite_uso_imagem boolean not null default false,
  add column if not exists aceite_uso_imagem_em timestamptz,
  add column if not exists termo_versao text;

alter table public.talentos add constraint talentos_temporadas_ck check (temporadas <@ array['t1','t2','t3']::text[]);
alter table public.talentos add constraint talentos_participacao_ck check (participacao_tipo is null or participacao_tipo in ('elenco','figuracao','equipe_tecnica','convidado','artista','outro'));
create index if not exists talentos_temporadas_idx on public.talentos using gin (temporadas);

-- A função talentos_antes_de_gravar() foi substituída pela versão com as regras de temporada e termo
-- (mesmo texto aplicado via migration "temporadas_e_termo_imagem"):
--  * exige ao menos uma temporada no envio;
--  * exige aceite_uso_imagem quando temporadas contém t1 ou t2;
--  * grava aceite_uso_imagem_em e termo_versao = 'conexao-rj-imagem-voz-v1-2026-11-28' no primeiro aceite;
--  * o talento não apaga a data de um aceite já registrado.
