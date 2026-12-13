alter table public.cidades_roteiro
  add column if not exists link_maps_titulo text;

alter table public.cidades_roteiro
  drop constraint if exists cidades_roteiro_link_maps_titulo_length_check;

alter table public.cidades_roteiro
  add constraint cidades_roteiro_link_maps_titulo_length_check
  check (link_maps_titulo is null or char_length(trim(link_maps_titulo)) between 1 and 80);

create or replace function public.atualizar_configuracao_cidade(
  p_cidade_id uuid,
  p_idioma_local text,
  p_estilo_desafio text,
  p_link_maps text,
  p_link_maps_titulo text
)
returns table (
  id uuid,
  idioma_local text,
  estilo_desafio text,
  codigo_voz text,
  link_maps text,
  link_maps_titulo text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_viagem_id uuid;
  v_codigo_voz text;
  v_titulo text;
begin
  if auth.uid() is null then
    raise exception 'Utilizador não autenticado.';
  end if;

  v_codigo_voz := case p_idioma_local
    when 'Francês' then 'fr-FR'
    when 'Francês (França)' then 'fr-FR'
    when 'Francês (Canadá)' then 'fr-CA'
    when 'Espanhol' then 'ES'
    when 'Inglês' then 'EN'
    when 'Italiano' then 'IT'
    when 'Português' then 'PT'
    when 'Alemão' then 'DE'
    when 'Japonês' then 'JA'
    else null
  end;

  if v_codigo_voz is null then
    raise exception 'Idioma não suportado.';
  end if;

  if p_estilo_desafio not in (
    'Todos',
    'Somente Fotos da Cidade',
    'Perguntas e Respostas',
    'Desafios de Interação'
  ) then
    raise exception 'Estilo de desafio inválido.';
  end if;

  if p_link_maps is not null and p_link_maps !~ '^https://' then
    raise exception 'O link do mapa precisa começar com https://.';
  end if;

  v_titulo := nullif(trim(p_link_maps_titulo), '');
  if v_titulo is not null and char_length(v_titulo) > 80 then
    raise exception 'O título do link deve ter no máximo 80 caracteres.';
  end if;

  select cidades_roteiro.viagem_id into v_viagem_id
  from public.cidades_roteiro
  where cidades_roteiro.id = p_cidade_id;

  if not found then
    raise exception 'Cidade não encontrada.';
  end if;

  if not exists (
    select 1
    from public.viagem_membros
    where viagem_membros.viagem_id = v_viagem_id
      and viagem_membros.user_id::text = auth.uid()::text
      and viagem_membros.papel = 'dono'
  ) then
    raise exception 'Somente o organizador pode alterar as configurações da viagem.';
  end if;

  return query
  update public.cidades_roteiro as cidade
  set idioma_local = case
        when p_idioma_local = 'Francês' then 'Francês (França)'
        else p_idioma_local
      end,
      estilo_desafio = p_estilo_desafio,
      codigo_voz = v_codigo_voz,
      link_maps = p_link_maps,
      link_maps_titulo = v_titulo
  where cidade.id = p_cidade_id
  returning
    cidade.id,
    cidade.idioma_local,
    cidade.estilo_desafio,
    cidade.codigo_voz,
    cidade.link_maps,
    cidade.link_maps_titulo;
end;
$$;

revoke all on function public.atualizar_configuracao_cidade(uuid, text, text, text, text) from public, anon;
grant execute on function public.atualizar_configuracao_cidade(uuid, text, text, text, text) to authenticated;

drop function if exists public.atualizar_configuracao_cidade(uuid, text, text, text);
