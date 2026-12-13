begin;

alter table public.viagens
  add column if not exists data_inicio date,
  add column if not exists data_fim date,
  add column if not exists finalizada_em timestamptz;

alter table public.viagens
  drop constraint if exists viagens_datas_validas_check;

alter table public.viagens
  add constraint viagens_datas_validas_check
  check (
    (data_inicio is null and data_fim is null)
    or (data_inicio is not null and data_fim is not null and data_inicio <= data_fim)
  );

create or replace function public.viagem_encerrada(p_viagem_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((
    select v.finalizada_em is not null
      or (
        v.data_fim is not null
        and v.data_fim < (now() at time zone 'America/Sao_Paulo')::date
      )
    from public.viagens v
    where v.id = p_viagem_id
      and public.is_trip_member(p_viagem_id)
  ), true);
$$;

revoke all on function public.viagem_encerrada(uuid) from public, anon;
grant execute on function public.viagem_encerrada(uuid) to authenticated;

create or replace function public.proteger_viagem_encerrada()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_data_local date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  if old.finalizada_em is not null then
    if new.data_inicio is distinct from old.data_inicio
      or new.data_fim is distinct from old.data_fim
      or new.finalizada_em is distinct from old.finalizada_em then
      raise exception 'Uma expedição encerrada não pode ser reaberta nem ter as datas alteradas.';
    end if;
  elsif old.data_fim is not null and old.data_fim < v_data_local then
    if new.data_inicio is distinct from old.data_inicio
      or new.data_fim is distinct from old.data_fim
      or new.finalizada_em is null then
      raise exception 'Uma expedição encerrada não pode ser reaberta nem ter as datas alteradas.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_viagem_encerrada on public.viagens;
create trigger proteger_viagem_encerrada
  before update on public.viagens
  for each row execute function public.proteger_viagem_encerrada();
revoke all on function public.proteger_viagem_encerrada() from public, anon, authenticated;

create or replace function public.finalizar_viagem(p_viagem_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_finalizada_em timestamptz;
begin
  if auth.uid() is null or not public.is_trip_owner(p_viagem_id) then
    raise exception 'Somente o organizador pode finalizar esta expedição.';
  end if;

  update public.viagens
  set finalizada_em = coalesce(finalizada_em, now())
  where id = p_viagem_id
  returning finalizada_em into v_finalizada_em;

  if not found then
    raise exception 'Expedição não encontrada.';
  end if;

  return v_finalizada_em;
end;
$$;

revoke all on function public.finalizar_viagem(uuid) from public, anon;
grant execute on function public.finalizar_viagem(uuid) to authenticated;

drop policy if exists "Donos adicionam membros da viagem" on public.viagem_membros;
create policy "Donos adicionam membros da viagem"
  on public.viagem_membros for insert to authenticated
  with check (
    (
      user_id = auth.uid()
      and papel = 'dono'
      and exists (
        select 1
        from public.viagens v
        where v.id = viagem_id
          and v.created_by = auth.uid()
      )
    )
    or (
      public.is_trip_owner(viagem_id)
      and not public.viagem_encerrada(viagem_id)
    )
  );

create or replace function public.reservar_geracao_desafio(
  p_viagem_id uuid,
  p_cidade_id uuid
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_requester uuid := auth.uid();
  v_tentativas integer;
begin
  if v_requester is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  perform 1
  from public.viagens
  where id = p_viagem_id
  for update;

  if not found or not public.is_trip_member(p_viagem_id) then
    raise exception 'Utilizador não pertence a esta viagem.';
  end if;

  if public.viagem_encerrada(p_viagem_id) then
    raise exception 'Esta expedição já foi encerrada. O ranking está finalizado.';
  end if;

  if not exists (
    select 1 from public.cidades_roteiro
    where id = p_cidade_id and viagem_id = p_viagem_id
  ) then
    raise exception 'A cidade não pertence a esta viagem.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_requester::text, 1));

  delete from public.challenge_generation_rate_limits
  where requester_id = v_requester
    and requested_at < now() - interval '1 hour';

  select count(*) into v_tentativas
  from public.challenge_generation_rate_limits
  where requester_id = v_requester;

  if v_tentativas >= 10 then
    raise exception 'Limite de gerações de missão atingido. Tente novamente mais tarde.';
  end if;

  insert into public.challenge_generation_rate_limits (requester_id)
  values (v_requester);
end;
$$;

revoke all on function public.reservar_geracao_desafio(uuid, uuid) from public, anon;
grant execute on function public.reservar_geracao_desafio(uuid, uuid) to authenticated;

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
set search_path = public, pg_temp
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

  perform 1
  from public.viagens
  where id = p_viagem_id
  for update;

  if not found or not public.is_trip_member(p_viagem_id) then
    raise exception 'Utilizador não pertence a esta viagem.';
  end if;

  if public.viagem_encerrada(p_viagem_id) then
    raise exception 'Esta expedição já foi encerrada. O ranking está finalizado.';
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
  where id = auth.uid()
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

create or replace function public.concluir_desafio(p_desafio_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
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

  perform 1
  from public.viagens
  where id = v_viagem_id
  for update;

  if not found or not public.is_trip_member(v_viagem_id) then
    raise exception 'Utilizador não pertence à viagem deste desafio.';
  end if;

  if public.viagem_encerrada(v_viagem_id) then
    raise exception 'Esta expedição já foi encerrada. O ranking está finalizado.';
  end if;

  if v_pontos_desafio is null or v_pontos_desafio < 1 or v_pontos_desafio > 30 then
    raise exception 'A pontuação deste desafio é inválida.';
  end if;

  perform 1
  from public.perfis
  where id = auth.uid()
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
  where id = auth.uid();

  insert into public.historico_desafios (perfil_id, desafio_id)
  values (auth.uid(), p_desafio_id);

  update public.perfis
  set pontos_totais = v_pontos_atuais + v_pontos_desafio
  where id = auth.uid();

  return v_pontos_atuais + v_pontos_desafio;
end;
$$;

revoke all on function public.trocar_missao(uuid, uuid, text, integer, text, text, text, text, text) from public, anon;
grant execute on function public.trocar_missao(uuid, uuid, text, integer, text, text, text, text, text) to authenticated;
revoke all on function public.concluir_desafio(uuid) from public, anon;
grant execute on function public.concluir_desafio(uuid) to authenticated;

commit;
