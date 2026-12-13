-- Emergency fail-closed lockdown for browser-accessible public tables.
-- Run in Supabase Dashboard > SQL Editor only if you accept that app features
-- without matching RLS policies will stop working until policies are added.
-- Existing policies are preserved; RLS denies access where no policy allows it.

begin;

-- Remove unauthenticated access, including privileges inherited through PUBLIC.
revoke all privileges on all tables in schema public from public, anon;

-- Turn on RLS for every ordinary or partitioned table in the public schema.
do $$
declare
  tabela record;
begin
  for tabela in
    select n.nspname as schema_nome, c.relname as tabela_nome
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
  loop
    execute format(
      'alter table %I.%I enable row level security',
      tabela.schema_nome,
      tabela.tabela_nome
    );
  end loop;
end;
$$;

commit;

-- Verify RLS is enabled and anonymous table privileges are gone.
select
  c.relname as tabela,
  c.relrowsecurity as rls_ativado,
  has_table_privilege('anon', c.oid, 'SELECT') as anon_pode_ler,
  has_table_privilege('anon', c.oid, 'INSERT') as anon_pode_inserir,
  has_table_privilege('anon', c.oid, 'UPDATE') as anon_pode_alterar,
  has_table_privilege('authenticated', c.oid, 'SELECT') as authenticated_pode_ler,
  has_table_privilege('authenticated', c.oid, 'INSERT') as authenticated_pode_inserir,
  has_table_privilege('authenticated', c.oid, 'UPDATE') as authenticated_pode_alterar
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind in ('r', 'p')
order by c.relname;
