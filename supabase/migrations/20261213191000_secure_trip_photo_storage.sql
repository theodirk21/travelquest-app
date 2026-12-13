begin;

update storage.buckets
set public = false,
    file_size_limit = 8388608,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif'
    ]
where id = 'fotos-viagem';

drop policy if exists "Membros apagam as proprias fotos" on storage.objects;
create policy "Membros apagam as proprias fotos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'fotos-viagem'
    and owner_id = auth.uid()::text
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1
      from public.viagem_membros
      where viagem_membros.viagem_id::text = (storage.foldername(name))[1]
        and viagem_membros.user_id::text = auth.uid()::text
    )
  );

commit;
