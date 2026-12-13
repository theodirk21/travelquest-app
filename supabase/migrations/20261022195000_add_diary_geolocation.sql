alter table public.diario_registros
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

alter table public.diario_registros
  drop constraint if exists diario_registros_latitude_check,
  drop constraint if exists diario_registros_longitude_check;

alter table public.diario_registros
  add constraint diario_registros_latitude_check
    check (latitude is null or latitude between -90 and 90),
  add constraint diario_registros_longitude_check
    check (longitude is null or longitude between -180 and 180);
