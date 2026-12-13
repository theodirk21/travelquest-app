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
    coalesce(sum(
      case
        when cidades_roteiro.id is not null then desafios.pontos
        else 0
      end
    ), 0)::integer as pontos_totais,
    viagem_membros.papel
  from viagem_membros
  join perfis on perfis.id::text = viagem_membros.user_id::text
  left join historico_desafios
    on historico_desafios.perfil_id::text = perfis.id::text
  left join desafios
    on desafios.id::text = historico_desafios.desafio_id::text
  left join cidades_roteiro
    on cidades_roteiro.id::text = desafios.cidade_id::text
    and cidades_roteiro.viagem_id::text = p_viagem_id::text
  where viagem_membros.viagem_id::text = p_viagem_id::text
    and exists (
      select 1
      from viagem_membros as membro_atual
      where membro_atual.viagem_id::text = p_viagem_id::text
        and membro_atual.user_id::text = auth.uid()::text
    )
  group by perfis.id, perfis.nome, perfis.email, viagem_membros.papel
  order by pontos_totais desc, perfis.nome asc nulls last, perfis.email asc;
$$;

revoke all on function public.ranking_viagem(uuid) from public;
grant execute on function public.ranking_viagem(uuid) to authenticated;
