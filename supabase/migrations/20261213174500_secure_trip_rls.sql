begin;

create or replace function public.is_trip_member(p_viagem_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.viagem_membros vm
    where vm.viagem_id = p_viagem_id
      and vm.user_id = auth.uid()
  );
$$;

create or replace function public.is_trip_owner(p_viagem_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.viagem_membros vm
    where vm.viagem_id = p_viagem_id
      and vm.user_id = auth.uid()
      and vm.papel = 'dono'
  );
$$;

create or replace function public.shares_trip_with(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.viagem_membros mine
    join public.viagem_membros theirs on theirs.viagem_id = mine.viagem_id
    where mine.user_id = auth.uid()
      and theirs.user_id = p_profile_id
  );
$$;

revoke all on function public.is_trip_member(uuid) from public, anon;
revoke all on function public.is_trip_owner(uuid) from public, anon;
revoke all on function public.shares_trip_with(uuid) from public, anon;
grant execute on function public.is_trip_member(uuid) to authenticated;
grant execute on function public.is_trip_owner(uuid) to authenticated;
grant execute on function public.shares_trip_with(uuid) to authenticated;

create table if not exists public.profile_lookup_rate_limits (
  requester_id uuid not null,
  requested_at timestamptz not null default now()
);

create index if not exists profile_lookup_rate_limits_requester_time_idx
  on public.profile_lookup_rate_limits (requester_id, requested_at desc);

alter table public.profile_lookup_rate_limits enable row level security;
revoke all on public.profile_lookup_rate_limits from public, anon, authenticated;

create or replace function public.buscar_perfil_por_email(p_email text)
returns table (id uuid, email text, nome text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_requester uuid := auth.uid();
  v_email text := lower(trim(p_email));
  v_tentativas integer;
begin
  if v_requester is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  if v_email is null or length(v_email) > 254 or position('@' in v_email) < 2 then
    raise exception 'Informe um endereço de e-mail válido.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_requester::text, 0));

  delete from public.profile_lookup_rate_limits
  where requester_id = v_requester
    and requested_at < now() - interval '1 hour';

  select count(*) into v_tentativas
  from public.profile_lookup_rate_limits
  where requester_id = v_requester;

  if v_tentativas >= 20 then
    raise exception 'Limite de buscas por participantes atingido. Tente novamente mais tarde.';
  end if;

  insert into public.profile_lookup_rate_limits (requester_id)
  values (v_requester);

  return query
  select p.id, p.email, p.nome
  from public.perfis p
  where lower(p.email) = v_email
  limit 1;
end;
$$;

revoke all on function public.buscar_perfil_por_email(text) from public, anon;
grant execute on function public.buscar_perfil_por_email(text) to authenticated;

create table if not exists public.challenge_generation_rate_limits (
  requester_id uuid not null,
  requested_at timestamptz not null default now()
);

create index if not exists challenge_generation_rate_limits_requester_time_idx
  on public.challenge_generation_rate_limits (requester_id, requested_at desc);

alter table public.challenge_generation_rate_limits enable row level security;
revoke all on public.challenge_generation_rate_limits from public, anon, authenticated;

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

  if not public.is_trip_member(p_viagem_id) then
    raise exception 'Utilizador não pertence a esta viagem.';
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

drop policy if exists "Utilizadores podem ver perfis" on public.perfis;
drop policy if exists "Perfis visíveis para todos os autenticados" on public.perfis;
drop policy if exists "Utilizadores podem atualizar o seu próprio perfil" on public.perfis;
drop policy if exists "Utilizadores podem inserir o seu próprio perfil" on public.perfis;
drop policy if exists "Utilizadores leem perfil proprio ou de companheiros" on public.perfis;
drop policy if exists "Utilizadores inserem o proprio perfil" on public.perfis;
drop policy if exists "Utilizadores atualizam o proprio perfil" on public.perfis;

create policy "Utilizadores leem perfil proprio ou de companheiros"
  on public.perfis for select to authenticated
  using (id = auth.uid() or public.shares_trip_with(id));

create policy "Utilizadores inserem o proprio perfil"
  on public.perfis for insert to authenticated
  with check (id = auth.uid());

create policy "Utilizadores atualizam o proprio perfil"
  on public.perfis for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "Donos ou membros podem adicionar colaboradores" on public.viagem_membros;
drop policy if exists "Permitir inserção de membros" on public.viagem_membros;
drop policy if exists "Membros podem ver os membros da sua viagem" on public.viagem_membros;
drop policy if exists "Membros podem ver os seus registos" on public.viagem_membros;
drop policy if exists "Membros leem integrantes da viagem" on public.viagem_membros;
drop policy if exists "Donos adicionam membros da viagem" on public.viagem_membros;

create policy "Membros leem integrantes da viagem"
  on public.viagem_membros for select to authenticated
  using (public.is_trip_member(viagem_id));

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
    or public.is_trip_owner(viagem_id)
  );

drop policy if exists "Viagem membros leem a propria viagem" on public.viagens;
drop policy if exists "Criadores criam viagens" on public.viagens;
drop policy if exists "Donos atualizam viagens" on public.viagens;

create policy "Viagem membros leem a propria viagem"
  on public.viagens for select to authenticated
  using (created_by = auth.uid() or public.is_trip_member(id));

create policy "Criadores criam viagens"
  on public.viagens for insert to authenticated
  with check (created_by = auth.uid());

create policy "Donos atualizam viagens"
  on public.viagens for update to authenticated
  using (public.is_trip_owner(id))
  with check (public.is_trip_owner(id));

drop policy if exists "Membros leem cidades da viagem" on public.cidades_roteiro;
drop policy if exists "Donos adicionam cidades da viagem" on public.cidades_roteiro;
drop policy if exists "Donos atualizam cidades da viagem" on public.cidades_roteiro;

create policy "Membros leem cidades da viagem"
  on public.cidades_roteiro for select to authenticated
  using (public.is_trip_member(viagem_id));

create policy "Donos adicionam cidades da viagem"
  on public.cidades_roteiro for insert to authenticated
  with check (public.is_trip_owner(viagem_id));

create policy "Donos atualizam cidades da viagem"
  on public.cidades_roteiro for update to authenticated
  using (public.is_trip_owner(viagem_id))
  with check (public.is_trip_owner(viagem_id));

drop policy if exists "Membros leem desafios da viagem" on public.desafios;
drop policy if exists "Membros inserem desafios da viagem" on public.desafios;

create policy "Membros leem desafios da viagem"
  on public.desafios for select to authenticated
  using (
    exists (
      select 1
      from public.cidades_roteiro c
      where c.id = cidade_id
        and public.is_trip_member(c.viagem_id)
    )
  );

-- Challenge creation is server-only (Edge Function service role); clients
-- cannot insert arbitrary reward-bearing challenges.

drop policy if exists "Membros leem o diario da viagem" on public.diario_registros;
drop policy if exists "Membros adicionam os proprios registos" on public.diario_registros;
drop policy if exists "Autores removem registos proprios" on public.diario_registros;

create policy "Membros leem o diario da viagem"
  on public.diario_registros for select to authenticated
  using (public.is_trip_member(viagem_id));

create policy "Membros adicionam os proprios registos"
  on public.diario_registros for insert to authenticated
  with check (
    perfil_id = auth.uid()
    and public.is_trip_member(viagem_id)
    and (
      cidade_id is null
      or exists (
        select 1 from public.cidades_roteiro c
        where c.id = diario_registros.cidade_id
          and c.viagem_id = diario_registros.viagem_id
      )
    )
    and (
      desafio_id is null
      or exists (
        select 1
        from public.desafios d
        join public.cidades_roteiro c on c.id = d.cidade_id
        where d.id = diario_registros.desafio_id
          and c.viagem_id = diario_registros.viagem_id
      )
    )
  );

create policy "Autores removem registos proprios"
  on public.diario_registros for delete to authenticated
  using (perfil_id = auth.uid() and public.is_trip_member(viagem_id));

drop policy if exists "Membros leem locais da viagem" on public.locais_viagem;
drop policy if exists "Membros adicionam locais da viagem" on public.locais_viagem;
drop policy if exists "Criadores removem os proprios locais" on public.locais_viagem;

create policy "Membros leem locais da viagem"
  on public.locais_viagem for select to authenticated
  using (public.is_trip_member(viagem_id));

create policy "Membros adicionam locais da viagem"
  on public.locais_viagem for insert to authenticated
  with check (
    criado_por = auth.uid()
    and public.is_trip_member(viagem_id)
    and exists (
      select 1 from public.cidades_roteiro c
      where c.id = locais_viagem.cidade_id
        and c.viagem_id = locais_viagem.viagem_id
    )
  );

create policy "Criadores removem os proprios locais"
  on public.locais_viagem for delete to authenticated
  using (criado_por = auth.uid() and public.is_trip_member(viagem_id));

drop policy if exists "Membros leem locais mapa" on public.locais_mapa;
create policy "Membros leem locais mapa"
  on public.locais_mapa for select to authenticated
  using (
    exists (
      select 1
      from public.cidades_roteiro c
      where c.id = cidade_id
        and public.is_trip_member(c.viagem_id)
    )
  );

-- Completion history is written only through concluir_desafio; no direct
-- client insert/update/delete policies are granted.

commit;
