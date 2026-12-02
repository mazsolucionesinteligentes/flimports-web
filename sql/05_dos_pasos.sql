-- FL · datos de clientes, pedidos, pagos y configuración: solo sesiones que pasaron el código de 6 números (aal2).
-- productos / categorías / proveedores y las fotos quedan con sesión normal porque los usa el cargador de escritorio
-- de Franco (con usuario y contraseña, sin celular). Correr DESPUÉS de publicar el panel con la pantalla de 2 pasos.
do $$
declare t text;
begin
  foreach t in array array['config','zonas_envio','clientes','pedidos','pedido_items','pagos','gastos','ciclos'] loop
    execute format('drop policy if exists "panel" on public.%I', t);
    execute format($p$create policy "panel" on public.%I for all to authenticated
                     using ((select auth.jwt() ->> 'aal') = 'aal2') with check ((select auth.jwt() ->> 'aal') = 'aal2')$p$, t);
  end loop;
end $$;

select tablename, policyname, qual from pg_policies where schemaname = 'public' and policyname = 'panel' order by 1;
