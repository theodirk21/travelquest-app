create table if not exists public.locais_viagem (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null references public.viagens(id) on delete cascade,
  cidade_id uuid not null references public.cidades_roteiro(id) on delete cascade,
  criado_por uuid not null references public.perfis(id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 1 and 120),
  endereco text,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  created_at timestamptz not null default now()
);

create index if not exists locais_viagem_cidade_created_at_idx
  on public.locais_viagem (cidade_id, created_at desc);

alter table public.locais_viagem enable row level security;

drop policy if exists "Membros leem locais da viagem" on public.locais_viagem;
create policy "Membros leem locais da viagem"
  on public.locais_viagem for select to authenticated
  using (
    exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id = locais_viagem.viagem_id
        and viagem_membros.user_id = auth.uid()
    )
  );

drop policy if exists "Membros adicionam locais da viagem" on public.locais_viagem;
create policy "Membros adicionam locais da viagem"
  on public.locais_viagem for insert to authenticated
  with check (
    criado_por = auth.uid()
    and exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id = locais_viagem.viagem_id
        and viagem_membros.user_id = auth.uid()
    )
  );

drop policy if exists "Criadores removem os proprios locais" on public.locais_viagem;
create policy "Criadores removem os proprios locais"
  on public.locais_viagem for delete to authenticated
  using (criado_por = auth.uid());
