-- FL Imports · funciones. Correr después de 01_esquema.sql (se puede volver a correr).

-- Ciclo de una fecha (hora Argentina): 1–10 → N=1, 11–20 → N=2, 21–fin → N=3. Ej: '2026-12-1'
create or replace function public.ciclo_de(t timestamptz default now()) returns text
language sql stable set search_path = public as $$
  select to_char(d, 'YYYY-MM') || '-' ||
         case when extract(day from d) <= 10 then '1' when extract(day from d) <= 20 then '2' else '3' end
  from (select (t at time zone 'America/Argentina/Buenos_Aires')::date as d) x
$$;

-- Primer y último día de un ciclo
create or replace function public.ciclo_inicio(codigo text) returns date
language sql immutable as $$
  select to_date(left(codigo, 7) || '-' || case split_part(codigo, '-', 3) when '1' then '01' when '2' then '11' else '21' end,
                 'YYYY-MM-DD')
$$;
create or replace function public.ciclo_cierre(codigo text) returns date
language sql immutable as $$
  select case split_part(codigo, '-', 3)
           when '1' then to_date(left(codigo, 7) || '-10', 'YYYY-MM-DD')
           when '2' then to_date(left(codigo, 7) || '-20', 'YYYY-MM-DD')
           else (date_trunc('month', to_date(left(codigo, 7) || '-01', 'YYYY-MM-DD')) + interval '1 month - 1 day')::date
         end
$$;

-- Teléfono: solo dígitos, sin 54 / 9 / 0 adelante y sin el 15 después de la característica
create or replace function public.normalizar_tel(t text) returns text
language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(t, ''), '\D', '', 'g'); k int;
begin
  if d like '54%' and length(d) >= 12 then d := substr(d, 3); end if;
  if d like '9%' and length(d) = 11 then d := substr(d, 2); end if;
  d := ltrim(d, '0');
  if length(d) = 12 then
    for k in 2..4 loop
      if substr(d, k + 1, 2) = '15' then d := left(d, k) || substr(d, k + 3); exit; end if;
    end loop;
  end if;
  return d;
end $$;

-- Cada pago recalcula lo cobrado y avanza el estado (pendiente → seña pagada → pagado)
create or replace function public.pagos_recalcular() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid bigint := coalesce(new.pedido_id, old.pedido_id); c numeric; t numeric; s text;
begin
  select coalesce(sum(monto), 0) into c from pagos where pedido_id = pid;
  select total, estado into t, s from pedidos where id = pid;
  update pedidos set cobrado = c, actualizado = now(),
         estado = case when s in ('pendiente_pago', 'sena_pagada', 'pagado') then
                         case when c >= t and t > 0 then 'pagado' when c > 0 then 'sena_pagada' else 'pendiente_pago' end
                       else s end
   where id = pid;
  return null;
end $$;
drop trigger if exists pagos_recalcular on public.pagos;
create trigger pagos_recalcular after insert or update or delete on public.pagos
for each row execute function public.pagos_recalcular();

-- Crear un pedido desde la web. Los precios SIEMPRE salen de la base, nunca del navegador.
-- d = {nombre, telefono, email, entrega:'retiro'|'envio', zona_id, direccion, localidad, modo_pago:'total'|'sena',
--      notas, items:[{producto_id, cantidad}]}
create or replace function public.crear_pedido(d jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_tel text := normalizar_tel(d->>'telefono');
  v_nombre text := left(trim(coalesce(d->>'nombre', '')), 120);
  v_entrega text := coalesce(nullif(d->>'entrega', ''), 'retiro');
  v_modo text := coalesce(nullif(d->>'modo_pago', ''), 'total');
  v_dir text := left(trim(coalesce(d->>'direccion', '')), 300);
  v_ciclo text := ciclo_de(now());
  v_zona bigint; v_env numeric := 0; v_sub numeric := 0; v_tot numeric; v_pct int; v_apagar numeric;
  v_cli bigint; v_ped bigint; v_num text; it jsonb; p record; q int;
begin
  if v_nombre = '' then raise exception 'Falta tu nombre'; end if;
  if length(v_tel) < 8 or length(v_tel) > 13 then raise exception 'Revisá el teléfono'; end if;
  if v_entrega not in ('retiro', 'envio') then raise exception 'Elegí retiro o envío'; end if;
  if v_modo not in ('total', 'sena') then raise exception 'Elegí cómo pagar'; end if;
  if jsonb_typeof(d->'items') is distinct from 'array' or jsonb_array_length(d->'items') = 0 then
    raise exception 'El carrito está vacío'; end if;
  if jsonb_array_length(d->'items') > 30 then raise exception 'Demasiados productos en un pedido'; end if;
  if v_entrega = 'envio' then
    v_zona := nullif(d->>'zona_id', '')::bigint;
    select precio into v_env from zonas_envio where id = v_zona and activa;
    if not found then raise exception 'Elegí una zona de envío'; end if;
    if v_dir = '' then raise exception 'Falta la dirección de envío'; end if;
  end if;

  insert into clientes (nombre, telefono, email, direccion, localidad)
  values (v_nombre, v_tel, left(coalesce(d->>'email', ''), 120), v_dir, left(coalesce(d->>'localidad', ''), 120))
  on conflict (telefono) do update set nombre = excluded.nombre,
    email = coalesce(nullif(excluded.email, ''), clientes.email),
    direccion = coalesce(nullif(excluded.direccion, ''), clientes.direccion),
    localidad = coalesce(nullif(excluded.localidad, ''), clientes.localidad)
  returning id into v_cli;

  v_num := 'FL-' || lpad(nextval('pedido_num')::text, 5, '0');
  insert into pedidos (numero, ciclo, cliente_id, entrega, zona_id, direccion, envio, modo_pago, notas)
  values (v_num, v_ciclo, v_cli, v_entrega, v_zona, v_dir, v_env, v_modo, left(coalesce(d->>'notas', ''), 500))
  returning id into v_ped;

  for it in select * from jsonb_array_elements(d->'items') loop
    q := coalesce(nullif(it->>'cantidad', '')::int, 0);
    if q < 1 or q > 20 then raise exception 'Cantidad inválida'; end if;
    select id, nombre, precio, costo, proveedor_id into p
      from productos where id = nullif(it->>'producto_id', '')::bigint and disponible;
    if not found then raise exception 'Un producto del carrito ya no está disponible. Sacalo y probá de nuevo.'; end if;
    insert into pedido_items (pedido_id, producto_id, nombre, precio, costo, proveedor_id, cantidad)
    values (v_ped, p.id, p.nombre, p.precio, p.costo, p.proveedor_id, q);
    v_sub := v_sub + p.precio * q;
  end loop;

  v_tot := v_sub + v_env;
  select sena_pct into v_pct from config where id = 1;
  v_apagar := case when v_modo = 'sena' then ceil(v_tot * v_pct / 100.0 / 100) * 100 else v_tot end;
  update pedidos set subtotal = v_sub, total = v_tot, a_pagar_ahora = v_apagar where id = v_ped;
  insert into ciclos (codigo) values (v_ciclo) on conflict do nothing;

  return jsonb_build_object('numero', v_num, 'subtotal', v_sub, 'envio', v_env, 'total', v_tot,
                            'a_pagar_ahora', v_apagar, 'modo_pago', v_modo, 'ciclo', v_ciclo,
                            'cierre', ciclo_cierre(v_ciclo));
end $$;

-- Seguimiento: solo si número y teléfono coinciden
create or replace function public.ver_pedido(p_numero text, p_telefono text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'numero', pe.numero, 'estado', pe.estado, 'creado', pe.creado, 'ciclo', pe.ciclo,
    'cierre', ciclo_cierre(pe.ciclo), 'llegada_real', ci.llegada_real, 'entrega', pe.entrega,
    'envio', pe.envio, 'total', pe.total, 'cobrado', pe.cobrado, 'modo_pago', pe.modo_pago,
    'a_pagar_ahora', pe.a_pagar_ahora, 'nombre', split_part(cl.nombre, ' ', 1),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('nombre', i.nombre, 'cantidad', i.cantidad,
                                                           'precio', i.precio) order by i.id), '[]')
                from pedido_items i where i.pedido_id = pe.id))
  from pedidos pe join clientes cl on cl.id = pe.cliente_id
  left join ciclos ci on ci.codigo = pe.ciclo
  where pe.numero = upper(trim(p_numero)) and cl.telefono = normalizar_tel(p_telefono)
$$;

-- Permisos de ejecución: el público solo puede crear y consultar su pedido (y los helpers de ciclos)
revoke all on function public.crear_pedido(jsonb) from public;
revoke all on function public.ver_pedido(text, text) from public;
revoke all on function public.pagos_recalcular() from public;
grant execute on function public.crear_pedido(jsonb), public.ver_pedido(text, text),
                          public.ciclo_de(timestamptz), public.ciclo_inicio(text), public.ciclo_cierre(text),
                          public.normalizar_tel(text) to anon, authenticated;
