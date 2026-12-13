-- Consultas somente de leitura para verificar RLS e políticas.
-- Execute no Supabase Dashboard > SQL Editor.

-- 1. Estado de RLS nas tabelas do schema public.
select
  c.relname as tabela,
  c.relrowsecurity as rls_ativado,
  c.relforcerowsecurity as rls_forcado
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

-- 2. Políticas configuradas nas tabelas públicas.
select
  schemaname,
  tablename,
  policyname,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

-- 3. Funções SECURITY DEFINER expostas para anon/authenticated.
select
  p.proname as funcao,
  p.prosecdef as security_definer,
  p.proconfig as configuracao,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_pode_executar,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_pode_executar
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef
order by p.proname;

-- 4. Privilégios diretos nas tabelas públicas.
-- RLS desativado não prova, sozinho, que a tabela está acessível via API:
-- confira também estes privilégios para anon e authenticated.
select
  c.relname as tabela,
  has_table_privilege('anon', c.oid, 'SELECT') as anon_pode_ler,
  has_table_privilege('anon', c.oid, 'INSERT') as anon_pode_inserir,
  has_table_privilege('anon', c.oid, 'UPDATE') as anon_pode_alterar,
  has_table_privilege('authenticated', c.oid, 'SELECT') as autenticado_pode_ler,
  has_table_privilege('authenticated', c.oid, 'INSERT') as autenticado_pode_inserir,
  has_table_privilege('authenticated', c.oid, 'UPDATE') as autenticado_pode_alterar
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;

-- 5. Estrutura das tabelas públicas (metadados, sem dados de usuários).
select
  table_name as tabela,
  column_name as coluna,
  data_type as tipo,
  is_nullable as aceita_nulo,
  column_default as valor_padrao
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

-- 6. Chaves estrangeiras entre tabelas públicas.
select
  tc.table_name as tabela,
  kcu.column_name as coluna,
  ccu.table_name as tabela_referenciada,
  ccu.column_name as coluna_referenciada
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu
  on tc.constraint_name = kcu.constraint_name
  and tc.constraint_schema = kcu.constraint_schema
join information_schema.constraint_column_usage ccu
  on ccu.constraint_name = tc.constraint_name
  and ccu.constraint_schema = tc.constraint_schema
where tc.constraint_type = 'FOREIGN KEY'
  and tc.constraint_schema = 'public'
order by tc.table_name, kcu.column_name;

-- 7. O bucket privado de fotos deve existir com public = false.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'fotos-viagem';

-- 8. Políticas de acesso aos objetos do Storage.
select
  policyname,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
order by policyname;
