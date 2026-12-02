-- FL Imports · permisos. El público lee catálogo; todo lo demás solo el usuario del panel (logueado).

grant usage on schema public to anon, authenticated;
revoke all on all tables in schema public from anon;
grant select on public.config, public.categorias, public.productos, public.zonas_envio to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

do $$
declare t text;
begin
  foreach t in array array['config','categorias','proveedores','productos','zonas_envio','clientes','pedidos',
                           'pedido_items','pagos','gastos','ciclos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "panel" on public.%I', t);
    execute format('create policy "panel" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

drop policy if exists "publico" on public.config;
create policy "publico" on public.config for select to anon using (true);
drop policy if exists "publico" on public.categorias;
create policy "publico" on public.categorias for select to anon using (true);
drop policy if exists "publico" on public.productos;
create policy "publico" on public.productos for select to anon using (disponible);
drop policy if exists "publico" on public.zonas_envio;
create policy "publico" on public.zonas_envio for select to anon using (activa);

-- Fotos de productos: lectura pública, escritura solo logueado. 10 MB por foto.
insert into storage.buckets (id, name, public, file_size_limit)
values ('productos', 'productos', true, 10485760)
on conflict (id) do update set public = true, file_size_limit = 10485760;

drop policy if exists "productos lee" on storage.objects;
-- Solo el panel (logueado) puede listar; la tienda usa URLs públicas, que no pasan por RLS (02/12/2026).
create policy "productos lee" on storage.objects for select to authenticated using (bucket_id = 'productos');
drop policy if exists "productos sube" on storage.objects;
create policy "productos sube" on storage.objects for insert to authenticated with check (bucket_id = 'productos');
drop policy if exists "productos cambia" on storage.objects;
create policy "productos cambia" on storage.objects for update to authenticated using (bucket_id = 'productos');
drop policy if exists "productos borra" on storage.objects;
create policy "productos borra" on storage.objects for delete to authenticated using (bucket_id = 'productos');
