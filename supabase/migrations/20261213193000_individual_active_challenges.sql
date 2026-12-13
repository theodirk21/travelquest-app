begin;

alter table public.desafios
  add column if not exists criado_por uuid references public.perfis(id) on delete cascade;

create index if not exists desafios_criado_por_cidade_created_at_idx
  on public.desafios (criado_por, cidade_id, created_at desc)
  where criado_por is not null;

create or replace function public.definir_autor_desafio()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null then
    if new.criado_por is not null and new.criado_por <> auth.uid() then
      raise exception 'Não é permitido criar missão para outro utilizador.';
    end if;
    new.criado_por := auth.uid();
  end if;

  return new;
end;
$$;

drop trigger if exists definir_autor_desafio on public.desafios;
create trigger definir_autor_desafio
  before insert on public.desafios
  for each row execute function public.definir_autor_desafio();

drop policy if exists "Membros leem desafios da viagem" on public.desafios;
create policy "Utilizadores leem as proprias missoes"
  on public.desafios for select to authenticated
  using (
    criado_por = auth.uid()
    and exists (
      select 1
      from public.cidades_roteiro c
      where c.id = cidade_id
        and public.is_trip_member(c.viagem_id)
    )
  );

create or replace function public.missao_ativa(p_cidade_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_viagem_id uuid;
  v_desafio public.desafios;
begin
  if auth.uid() is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  select c.viagem_id
    into v_viagem_id
  from public.cidades_roteiro c
  where c.id = p_cidade_id;

  if v_viagem_id is null or not public.is_trip_member(v_viagem_id) then
    raise exception 'Cidade não encontrada ou utilizador não pertence à viagem.';
  end if;

  select d.*
    into v_desafio
  from public.desafios d
  where d.cidade_id = p_cidade_id
    and d.criado_por = auth.uid()
    and not exists (
      select 1
      from public.historico_desafios h
      where h.desafio_id::text = d.id::text
        and h.perfil_id::text = auth.uid()::text
    )
  order by d.created_at desc
  limit 1;

  if not found then
    return null;
  end if;

  return to_jsonb(v_desafio);
end;
$$;

revoke all on function public.definir_autor_desafio() from public, anon, authenticated;
revoke all on function public.missao_ativa(uuid) from public, anon;
grant execute on function public.missao_ativa(uuid) to authenticated;

commit;
