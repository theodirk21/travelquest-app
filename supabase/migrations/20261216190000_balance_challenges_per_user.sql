create or replace function public.contar_categorias_geradas(
  p_viagem_id uuid,
  p_cidade_id uuid
)
returns table (categoria text, quantidade bigint)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'Usuário não autenticado.';
  end if;

  if not exists (
    select 1
    from public.viagem_membros
    where viagem_id = p_viagem_id
      and user_id = auth.uid()
  ) then
    raise exception 'Usuário não pertence a esta viagem.';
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
  from public.desafios d
  where d.cidade_id = p_cidade_id
    and d.criado_por = auth.uid()
    and d.categoria in ('FOTOGRAFICO', 'LINGUISTICO')
  group by d.categoria;
end;
$$;

revoke all on function public.contar_categorias_geradas(uuid, uuid) from public, anon;
grant execute on function public.contar_categorias_geradas(uuid, uuid) to authenticated;
