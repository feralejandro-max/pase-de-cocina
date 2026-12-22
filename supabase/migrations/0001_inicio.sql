-- Pase de cocina: datos, usuarios, permisos y archivos.
-- Nadie sin sesión lee nada. Un usuario nuevo nace inactivo y sin acceso hasta que un administrador lo activa.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to authenticated;

create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null default '' check (length(nombre) <= 120),
  correo text not null default '',
  rol text not null default 'cocina' check (rol in ('admin','jefe','cocina')),
  activo boolean not null default false,
  creado timestamptz not null default now()
);

create table public.docs (
  col text not null check (col in ('dias','eventos','productos','proveedores','recetas','equipo','turnos','tareas','hechas','pedidos','mermas','ajustes','comedor')),
  id text not null check (length(id) between 1 and 200),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 262144),
  updated_at timestamptz not null default clock_timestamp(),
  updated_by uuid,
  primary key (col, id)
);

-- Rol del usuario actual; nulo si no tiene sesión o está inactivo.
create function privado.rol() returns text language sql stable security definer set search_path = ''
as $$ select p.rol from public.perfiles p where p.id = (select auth.uid()) and p.activo $$;
revoke all on function privado.rol() from public;
grant execute on function privado.rol() to authenticated;

create function privado.sella() returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := clock_timestamp(); new.updated_by := auth.uid(); return new; end $$;
create trigger sella before insert or update on public.docs for each row execute function privado.sella();

create function privado.alta() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.perfiles (id, correo) values (new.id, coalesce(new.email, '')) on conflict (id) do nothing;
  return new;
end $$;
revoke all on function privado.alta() from public;
create trigger alta_perfil after insert on auth.users for each row execute function privado.alta();

-- Impide dejar la app sin administrador.
create function privado.queda_admin() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  if old.rol = 'admin' and old.activo and (tg_op = 'DELETE' or new.rol <> 'admin' or not new.activo) then
    perform pg_advisory_xact_lock(7219);
    if not exists (select 1 from public.perfiles where rol = 'admin' and activo and id <> old.id) then
      raise exception 'Tiene que quedar al menos un administrador activo';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function privado.queda_admin() from public;
create trigger queda_admin before update or delete on public.perfiles for each row execute function privado.queda_admin();

alter table public.perfiles enable row level security;
alter table public.docs enable row level security;
revoke all on public.perfiles, public.docs from anon, authenticated;
grant select on public.perfiles to authenticated;
grant update (nombre, rol, activo) on public.perfiles to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant all on public.perfiles, public.docs to service_role;

create policy "ver perfil propio o todos si admin" on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select privado.rol()) = 'admin');
create policy "admin cambia perfiles" on public.perfiles for update to authenticated
  using ((select privado.rol()) = 'admin') with check ((select privado.rol()) = 'admin');

-- admin y jefe: todo. cocina: lee servicio y fichas; no ve equipo, horarios, bajas, proveedores, pedidos ni mermas.
create policy "leer" on public.docs for select to authenticated using (
  (select privado.rol()) in ('admin','jefe')
  or ((select privado.rol()) = 'cocina' and col in ('dias','eventos','recetas','productos','comedor','tareas','hechas','ajustes')));
create policy "crear" on public.docs for insert to authenticated with check (
  (select privado.rol()) in ('admin','jefe') or ((select privado.rol()) = 'cocina' and col = 'hechas'));
create policy "cambiar" on public.docs for update to authenticated using (
  (select privado.rol()) in ('admin','jefe') or ((select privado.rol()) = 'cocina' and col = 'hechas'))
  with check ((select privado.rol()) in ('admin','jefe') or ((select privado.rol()) = 'cocina' and col = 'hechas'));
create policy "borrar" on public.docs for delete to authenticated using ((select privado.rol()) in ('admin','jefe'));

-- Archivos: cubo privado de 25 MB por archivo. cocina solo lee la carpeta fichas.
insert into storage.buckets (id, name, public, file_size_limit) values ('archivos', 'archivos', false, 26214400) on conflict (id) do nothing;
create policy "archivos leer" on storage.objects for select to authenticated using (bucket_id = 'archivos' and (
  (select privado.rol()) in ('admin','jefe') or ((select privado.rol()) = 'cocina' and split_part(name, '/', 1) = 'fichas')));
create policy "archivos subir" on storage.objects for insert to authenticated with check (bucket_id = 'archivos'
  and (select privado.rol()) in ('admin','jefe') and split_part(name, '/', 1) in ('eventos','pedidos','fichas','horarios','otros'));
create policy "archivos borrar" on storage.objects for delete to authenticated using (bucket_id = 'archivos' and (select privado.rol()) in ('admin','jefe'));

-- Sincronización entre dispositivos
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
  alter publication supabase_realtime add table public.docs;
end $$;
