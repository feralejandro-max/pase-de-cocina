\set ON_ERROR_STOP 1
begin;
insert into auth.users values('00000000-0000-0000-0000-000000000001','admin@x.es'),('00000000-0000-0000-0000-000000000002','jefe@x.es'),('00000000-0000-0000-0000-000000000003','cocina@x.es'),('00000000-0000-0000-0000-000000000004','nuevo@x.es');
update perfiles set rol='admin',activo=true where correo='admin@x.es';update perfiles set rol='jefe',activo=true where correo='jefe@x.es';update perfiles set activo=true where correo='cocina@x.es';
insert into docs(col,id,data) select c,'a','{"fecha":"2026-12-22"}' from unnest(array['dias','turnos','equipo','pedidos','proveedores','recetas','mermas','hechas'])c;
insert into storage.objects(bucket_id,name) values('archivos','fichas/a.pdf'),('archivos','horarios/b.pdf');
create function t(q text,u int,espera text) returns void language plpgsql as $$ declare r text; begin
 perform set_config('request.jwt.claims',case when u>0 then json_build_object('sub','00000000-0000-0000-0000-00000000000'||u)::text else '{}' end,true);
 execute 'set local role '||case when u>0 then 'authenticated' else 'anon' end;
 begin execute q into r; exception when others then r:='ERR'; end; reset role;
 if r is distinct from espera then raise exception 'FALLO u% % => % (esperaba %)',u,q,r,espera; end if; raise notice 'bien u% % => %',u,left(q,70),r; end $$;
select t('select count(*) from docs',0,'ERR'),t('select count(*) from perfiles',0,'ERR');
select t('select count(*) from docs',1,'8'),t('select count(*) from docs',2,'8'),t('select string_agg(col,'','' order by col) from docs',3,'dias,hechas,recetas'),t('select count(*) from docs',4,'0');
select t('select count(*) from perfiles',1,'4'),t('select count(*) from perfiles',2,'1'),t('select count(*) from perfiles',4,'1');
select t('with x as (update perfiles set activo=true,rol=''admin'' returning 1) select count(*) from x',4,'0'),t('with x as (update perfiles set rol=''admin'' returning 1) select count(*) from x',2,'0');
select t('insert into docs(col,id,data) values(''turnos'',''z'',''{}'') returning id',3,'ERR'),t('insert into docs(col,id,data) values(''hechas'',''z'',''{}'') returning id',3,'z'),t('insert into docs(col,id,data) values(''turnos'',''z'',''{}'') returning id',2,'z'),t('insert into docs(col,id,data) values(''hechas'',''y'',''{}'') returning id',4,'ERR');
select t('with x as (update docs set data=''{}'' where col=''recetas'' returning 1) select count(*) from x',3,'0'),t('with x as (update docs set col=''turnos'' where col=''hechas'' returning 1) select count(*) from x',3,'ERR'),t('with x as (delete from docs returning 1) select count(*) from x',3,'0');
select t('select string_agg(name,'','') from storage.objects',3,'fichas/a.pdf'),t('select count(*) from storage.objects',2,'2'),t('select count(*) from storage.objects',4,'0'),t('insert into storage.objects(bucket_id,name) values(''archivos'',''fichas/n'') returning name',3,'ERR'),t('insert into storage.objects(bucket_id,name) values(''archivos'',''raro/n'') returning name',1,'ERR'),t('insert into storage.objects(bucket_id,name) values(''archivos'',''eventos/n'') returning name',2,'eventos/n');
select t('update perfiles set activo=false where correo=''admin@x.es'' returning 1',1,'ERR'),t('insert into perfiles(id) values(gen_random_uuid()) returning 1',1,'ERR'),t('select privado.queda_admin()',2,'ERR');
rollback;
