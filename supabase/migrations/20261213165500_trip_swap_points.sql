create table if not exists public.trocas_missao (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null references public.viagens(id) on delete cascade,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  pontos integer not null default 15 check (pontos = 15),
  created_at timestamptz not null default now()
);

create index if not exists trocas_missao_viagem_perfil_idx
  on public.trocas_missao (viagem_id, perfil_id);

alter table public.trocas_missao enable row level security;
revoke all on public.trocas_missao from anon, authenticated;

create or replace function public.trocar_missao(
  p_viagem_id uuid,
  p_cidade_id uuid,
  p_categoria text,
  p_pontos integer,
  p_titulo text,
  p_descricao_missao text,
  p_frase_idioma_original text default null,
  p_traducao_portuguese text default null,
  p_dica_pronuncia text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pontos_ganhos integer;
  v_pontos_gastos integer;
  v_pontos_restantes integer;
  v_desafio public.desafios;
begin
  if auth.uid() is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  if not exists (
    select 1
    from public.viagem_membros
    where viagem_id = p_viagem_id
      and user_id::text = auth.uid()::text
  ) then
    raise exception 'Utilizador não pertence a esta viagem.';
  end if;

  if not exists (
    select 1
    from public.cidades_roteiro
    where id = p_cidade_id
      and viagem_id = p_viagem_id
  ) then
    raise exception 'A cidade não pertence a esta viagem.';
  end if;

  perform 1
  from public.perfis
  where id::text = auth.uid()::text
  for update;

  if not found then
    raise exception 'Perfil não encontrado.';
  end if;

  select coalesce(sum(desafios.pontos), 0)::integer
  into v_pontos_ganhos
  from public.historico_desafios
  join public.desafios
    on desafios.id::text = historico_desafios.desafio_id::text
  join public.cidades_roteiro
    on cidades_roteiro.id::text = desafios.cidade_id::text
  where historico_desafios.perfil_id::text = auth.uid()::text
    and cidades_roteiro.viagem_id = p_viagem_id;

  select coalesce(sum(pontos), 0)::integer
  into v_pontos_gastos
  from public.trocas_missao
  where viagem_id = p_viagem_id
    and perfil_id::text = auth.uid()::text;

  v_pontos_restantes := v_pontos_ganhos - v_pontos_gastos;
  if v_pontos_restantes < 15 then
    raise exception 'São necessários 15 pontos para trocar esta missão.';
  end if;

  if nullif(trim(p_categoria), '') is null
    or p_pontos is null or p_pontos <= 0
    or nullif(trim(p_titulo), '') is null
    or nullif(trim(p_descricao_missao), '') is null then
    raise exception 'Os dados da missão são inválidos.';
  end if;

  insert into public.desafios (
    cidade_id,
    categoria,
    pontos,
    titulo,
    descricao_missao,
    frase_idioma_original,
    traducao_portuguese,
    dica_pronuncia
  ) values (
    p_cidade_id,
    p_categoria,
    p_pontos,
    p_titulo,
    p_descricao_missao,
    p_frase_idioma_original,
    p_traducao_portuguese,
    p_dica_pronuncia
  )
  returning * into v_desafio;

  insert into public.trocas_missao (viagem_id, perfil_id, pontos)
  values (p_viagem_id, auth.uid(), 15);

  return jsonb_build_object(
    'desafio', to_jsonb(v_desafio),
    'pontos_restantes', v_pontos_restantes - 15
  );
end;
$$;

revoke all on function public.trocar_missao(uuid, uuid, text, integer, text, text, text, text, text) from public, anon;
grant execute on function public.trocar_missao(uuid, uuid, text, integer, text, text, text, text, text) to authenticated;

create or replace function public.ranking_viagem(p_viagem_id uuid)
returns table (
  perfil_id uuid,
  nome text,
  email text,
  pontos_totais integer,
  papel text
)
language sql
stable
security definer
set search_path = public
as $$
  select
    perfis.id as perfil_id,
    coalesce(perfis.nome, split_part(perfis.email, '@', 1)) as nome,
    perfis.email,
    greatest(coalesce(pontuacao.pontos, 0) - coalesce(trocas.pontos, 0), 0)::integer as pontos_totais,
    viagem_membros.papel
  from public.viagem_membros
  join public.perfis on perfis.id::text = viagem_membros.user_id::text
  left join lateral (
    select coalesce(sum(desafios.pontos), 0)::integer as pontos
    from public.historico_desafios
    join public.desafios
      on desafios.id::text = historico_desafios.desafio_id::text
    join public.cidades_roteiro
      on cidades_roteiro.id::text = desafios.cidade_id::text
    where historico_desafios.perfil_id::text = perfis.id::text
      and cidades_roteiro.viagem_id = p_viagem_id
  ) as pontuacao on true
  left join lateral (
    select coalesce(sum(trocas_missao.pontos), 0)::integer as pontos
    from public.trocas_missao
    where trocas_missao.viagem_id = p_viagem_id
      and trocas_missao.perfil_id::text = perfis.id::text
  ) as trocas on true
  where viagem_membros.viagem_id = p_viagem_id
    and exists (
      select 1
      from public.viagem_membros as membro_atual
      where membro_atual.viagem_id = p_viagem_id
        and membro_atual.user_id::text = auth.uid()::text
    )
  order by pontos_totais desc, perfis.nome asc nulls last, perfis.email asc;
$$;

revoke all on function public.ranking_viagem(uuid) from public;
grant execute on function public.ranking_viagem(uuid) to authenticated;
