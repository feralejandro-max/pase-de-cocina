create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create role authenticator login password 'x' noinherit; grant anon,authenticated,service_role to authenticator;
create schema auth; create schema storage; grant usage on schema auth,storage to anon,authenticated,service_role;
create table auth.users(id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims',true)::jsonb->>'sub','')::uuid $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name)); alter table storage.objects enable row level security; grant all on storage.objects to authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create table auth.mfa_factors(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users on delete cascade,status text);
alter table storage.buckets add allowed_mime_types text[];
