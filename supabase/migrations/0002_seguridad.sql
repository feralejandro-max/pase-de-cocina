-- 1. Verificación en dos pasos: quien la tiene activada no accede a nada solo con la contraseña.
create or replace function privado.rol() returns text language sql stable security definer set search_path = ''
as $$ select p.rol from public.perfiles p where p.id = (select auth.uid()) and p.activo
  and (coalesce((select auth.jwt()->>'aal'), 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified')) $$;
create function public.mi_rol() returns text language sql stable set search_path = '' as $$ select privado.rol() $$;
revoke all on function public.mi_rol() from public, anon;
grant execute on function public.mi_rol() to authenticated;

-- 2. Registro cerrado: con un administrador activo, solo entran correos que él haya invitado.
create table public.invitados (correo text primary key, creado timestamptz not null default now());
alter table public.invitados enable row level security;
revoke all on public.invitados from anon, authenticated;
grant all on public.invitados to service_role;
create function privado.solo_invitados() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  if exists (select 1 from public.perfiles where rol = 'admin' and activo)
    and not exists (select 1 from public.invitados where correo = lower(new.email) and creado > now() - interval '10 minutes') then
    raise exception 'Registro cerrado';
  end if;
  return new;
end $$;
revoke all on function privado.solo_invitados() from public;
create trigger solo_invitados before insert on auth.users for each row execute function privado.solo_invitados();

-- 3. Historial de cambios y borrados durante 90 días. Solo lo lee el administrador y nadie lo puede alterar desde la app.
create table public.historial (
  n bigint generated always as identity primary key,
  cuando timestamptz not null default now(),
  quien uuid,
  accion text not null,
  col text not null,
  id text not null,
  data jsonb not null
);
create index historial_cuando on public.historial (cuando);
alter table public.historial enable row level security;
revoke all on public.historial from anon, authenticated;
grant select on public.historial to authenticated;
grant all on public.historial to service_role;
create policy "historial solo admin" on public.historial for select to authenticated using ((select privado.rol()) = 'admin');
create function privado.anota() returns trigger language plpgsql security definer set search_path = ''
as $$ begin
  if old.col <> 'hechas' and (tg_op = 'DELETE' or old.data is distinct from new.data) then
    insert into public.historial (quien, accion, col, id, data) values (auth.uid(), case tg_op when 'DELETE' then 'borrado' else 'cambio' end, old.col, old.id, old.data);
    delete from public.historial where cuando < now() - interval '90 days';
  end if;
  return null;
end $$;
revoke all on function privado.anota() from public;
create trigger anota after update or delete on public.docs for each row execute function privado.anota();

-- 4. Identificadores sin caracteres que puedan colarse en la página.
alter table public.docs add constraint id_limpio check (id ~ '^[A-Za-z0-9_.~:@+-]+$');

-- 5. Solo documentos e imágenes; nada que un navegador pueda ejecutar.
update storage.buckets set public = false, allowed_mime_types = array['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif','text/plain','text/csv',
  'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation'] where id = 'archivos';
