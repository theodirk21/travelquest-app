update public.desafios
set pontos = 30
where pontos is null or pontos < 1 or pontos > 30;

alter table public.desafios
  add constraint desafios_pontos_range_check
  check (pontos is not null and pontos between 1 and 30) not valid;

create or replace function public.contar_categorias_concluidas(
  p_viagem_id uuid,
  p_cidade_id uuid
)
returns table (categoria text, quantidade bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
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

  return query
  select d.categoria, count(*)::bigint
  from public.historico_desafios h
  join public.desafios d on d.id::text = h.desafio_id::text
  join public.cidades_roteiro c on c.id::text = d.cidade_id::text
  join public.viagem_membros m
    on m.viagem_id = p_viagem_id
    and m.user_id::text = h.perfil_id::text
  where c.id = p_cidade_id
    and d.categoria in ('FOTOGRAFICO', 'LINGUISTICO')
  group by d.categoria;
end;
$$;

revoke all on function public.contar_categorias_concluidas(uuid, uuid) from public, anon;
grant execute on function public.contar_categorias_concluidas(uuid, uuid) to authenticated;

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
    select 1 from public.viagem_membros
    where viagem_id = p_viagem_id
      and user_id::text = auth.uid()::text
  ) then
    raise exception 'Utilizador não pertence a esta viagem.';
  end if;

  if not exists (
    select 1 from public.cidades_roteiro
    where id = p_cidade_id and viagem_id = p_viagem_id
  ) then
    raise exception 'A cidade não pertence a esta viagem.';
  end if;

  if p_categoria is null
    or p_categoria not in ('LINGUISTICO', 'FOTOGRAFICO')
    or p_pontos is distinct from 30
    or nullif(trim(p_titulo), '') is null
    or length(p_titulo) > 120
    or nullif(trim(p_descricao_missao), '') is null
    or length(p_descricao_missao) > 2000
    or (p_categoria = 'LINGUISTICO' and (
      nullif(trim(p_frase_idioma_original), '') is null
      or nullif(trim(p_traducao_portuguese), '') is null
      or nullif(trim(p_dica_pronuncia), '') is null
    )) then
    raise exception 'Os dados da missão são inválidos.';
  end if;

  perform 1
  from public.perfis
  where id::text = auth.uid()::text
  for update;

  if not found then
    raise exception 'Perfil não encontrado.';
  end if;

  select coalesce(sum(d.pontos), 0)::integer
  into v_pontos_ganhos
  from public.historico_desafios h
  join public.desafios d on d.id::text = h.desafio_id::text
  join public.cidades_roteiro c on c.id::text = d.cidade_id::text
  where h.perfil_id::text = auth.uid()::text
    and c.viagem_id = p_viagem_id;

  select coalesce(sum(pontos), 0)::integer
  into v_pontos_gastos
  from public.trocas_missao
  where viagem_id = p_viagem_id
    and perfil_id::text = auth.uid()::text;

  v_pontos_restantes := v_pontos_ganhos - v_pontos_gastos;
  if v_pontos_restantes < 15 then
    raise exception 'São necessários 15 pontos para trocar esta missão.';
  end if;

  insert into public.desafios (
    cidade_id, categoria, pontos, titulo, descricao_missao,
    frase_idioma_original, traducao_portuguese, dica_pronuncia
  ) values (
    p_cidade_id, p_categoria, 30, trim(p_titulo), trim(p_descricao_missao),
    nullif(trim(p_frase_idioma_original), ''),
    nullif(trim(p_traducao_portuguese), ''),
    nullif(trim(p_dica_pronuncia), '')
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

create or replace function public.concluir_desafio(p_desafio_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pontos_desafio integer;
  v_viagem_id uuid;
  v_pontos_atuais integer;
begin
  if auth.uid() is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  select d.pontos, c.viagem_id
  into v_pontos_desafio, v_viagem_id
  from public.desafios d
  join public.cidades_roteiro c on c.id::text = d.cidade_id::text
  where d.id = p_desafio_id;

  if not found then
    raise exception 'Desafio não encontrado.';
  end if;

  if not exists (
    select 1 from public.viagem_membros
    where viagem_id = v_viagem_id
      and user_id::text = auth.uid()::text
  ) then
    raise exception 'Utilizador não pertence à viagem deste desafio.';
  end if;

  if v_pontos_desafio is null or v_pontos_desafio < 1 or v_pontos_desafio > 30 then
    raise exception 'A pontuação deste desafio é inválida.';
  end if;

  perform 1
  from public.perfis
  where id::text = auth.uid()::text
  for update;

  if not found then
    raise exception 'Perfil não encontrado.';
  end if;

  if exists (
    select 1 from public.historico_desafios
    where desafio_id::text = p_desafio_id::text
      and perfil_id::text = auth.uid()::text
  ) then
    raise exception 'Este desafio já foi concluído.';
  end if;

  select pontos_totais into v_pontos_atuais
  from public.perfis
  where id::text = auth.uid()::text;

  insert into public.historico_desafios (perfil_id, desafio_id)
  values (auth.uid(), p_desafio_id);

  update public.perfis
  set pontos_totais = v_pontos_atuais + v_pontos_desafio
  where id::text = auth.uid()::text;

  return v_pontos_atuais + v_pontos_desafio;
end;
$$;

revoke all on function public.concluir_desafio(uuid) from public, anon;
grant execute on function public.concluir_desafio(uuid) to authenticated;
