begin;

-- Persist the emergency lockdown in a versioned migration so policies cannot
-- become inert when the database is recreated or a new environment is set up.
alter table public.cidades_roteiro enable row level security;
alter table public.desafios enable row level security;
alter table public.diario_registros enable row level security;
alter table public.historico_desafios enable row level security;
alter table public.locais_mapa enable row level security;
alter table public.locais_viagem enable row level security;
alter table public.perfis enable row level security;
alter table public.trocas_missao enable row level security;
alter table public.viagem_membros enable row level security;
alter table public.viagens enable row level security;

revoke all privileges on table
  public.cidades_roteiro,
  public.desafios,
  public.diario_registros,
  public.historico_desafios,
  public.locais_mapa,
  public.locais_viagem,
  public.perfis,
  public.trocas_missao,
  public.viagem_membros,
  public.viagens
from public, anon, authenticated;

grant select, insert, update on table public.perfis to authenticated;
grant select, insert, update on table public.viagens to authenticated;
grant select, insert on table public.viagem_membros to authenticated;
grant select, insert, update on table public.cidades_roteiro to authenticated;
grant select on table public.desafios to authenticated;
grant select, insert, delete on table public.diario_registros to authenticated;
grant select, insert, delete on table public.locais_viagem to authenticated;
grant select on table public.locais_mapa to authenticated;

commit;
