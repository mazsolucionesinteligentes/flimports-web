-- FL · el público NO puede ver costo, proveedor ni código de proveedor (margen de Franco). Solo columnas de vitrina.
-- crear_pedido es security definer: sigue leyendo el costo para guardarlo en el pedido. El panel (authenticated) no cambia.
revoke select on public.productos from anon;
grant select (id, nombre, slug, descripcion, categoria_id, marca, genero, precio, imagen_url, galeria, disponible,
              destacado, creado, actualizado) on public.productos to anon;

select column_name from information_schema.column_privileges
 where table_name = 'productos' and grantee = 'anon' and privilege_type = 'SELECT' order by 1;
