begin;

drop policy if exists "Autores removem foto dos proprios registos" on public.diario_registros;
create policy "Autores removem foto dos proprios registos"
  on public.diario_registros for update to authenticated
  using (
    perfil_id = auth.uid()
    and public.is_trip_member(viagem_id)
  )
  with check (
    perfil_id = auth.uid()
    and public.is_trip_member(viagem_id)
  );

-- Grant only this column so owners can detach a photo without editing diary data.
grant update (foto_path) on public.diario_registros to authenticated;

commit;
