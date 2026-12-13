alter table public.perfis
  add column if not exists pontos_totais integer not null default 0;

create table if not exists public.diario_registros (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null references public.viagens(id) on delete cascade,
  cidade_id uuid references public.cidades_roteiro(id) on delete set null,
  desafio_id uuid references public.desafios(id) on delete set null,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  tipo text not null default 'missao' check (tipo in ('missao', 'foto', 'ocr')),
  conteudo text,
  foto_path text,
  created_at timestamptz not null default now()
);

create index if not exists diario_registros_viagem_created_at_idx
  on public.diario_registros (viagem_id, created_at desc);

alter table public.diario_registros enable row level security;

drop policy if exists "Membros leem o diario da viagem" on public.diario_registros;
create policy "Membros leem o diario da viagem"
  on public.diario_registros for select to authenticated
  using (
    exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id::text = diario_registros.viagem_id::text
        and viagem_membros.user_id::text = auth.uid()::text
    )
  );

drop policy if exists "Membros adicionam os proprios registos" on public.diario_registros;
create policy "Membros adicionam os proprios registos"
  on public.diario_registros for insert to authenticated
  with check (
    perfil_id::text = auth.uid()::text
    and exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id::text = diario_registros.viagem_id::text
        and viagem_membros.user_id::text = auth.uid()::text
    )
  );

create or replace function public.concluir_desafio(p_desafio_id uuid)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_pontos_desafio integer;
  v_pontos_atuais integer;
begin
  if auth.uid() is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  select pontos into v_pontos_desafio
  from desafios
  where id = p_desafio_id;

  if not found then
    raise exception 'Desafio não encontrado.';
  end if;

  if exists (
    select 1
    from historico_desafios
    where desafio_id::text = p_desafio_id::text
      and perfil_id::text = auth.uid()::text
  ) then
    raise exception 'Este desafio já foi concluído.';
  end if;

  select pontos_totais into v_pontos_atuais
  from perfis
  where id::text = auth.uid()::text
  for update;

  if not found then
    raise exception 'Perfil não encontrado.';
  end if;

  insert into historico_desafios (perfil_id, desafio_id)
  values (auth.uid(), p_desafio_id);

  update perfis
  set pontos_totais = v_pontos_atuais + v_pontos_desafio
  where id::text = auth.uid()::text;

  return v_pontos_atuais + v_pontos_desafio;
end;
$$;

insert into storage.buckets (id, name, public)
values ('fotos-viagem', 'fotos-viagem', false)
on conflict (id) do update set public = false;

drop policy if exists "Membros leem fotos da propria viagem" on storage.objects;
create policy "Membros leem fotos da propria viagem"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos-viagem'
    and exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id::text = (storage.foldername(name))[1]
        and viagem_membros.user_id::text = auth.uid()::text
    )
  );

drop policy if exists "Membros enviam fotos para a propria pasta" on storage.objects;
create policy "Membros enviam fotos para a propria pasta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos-viagem'
    and owner_id::text = auth.uid()::text
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id::text = (storage.foldername(name))[1]
        and viagem_membros.user_id::text = auth.uid()::text
    )
  );
