alter table public.projects add column if not exists client_phone text not null default '';
alter table public.projects add column if not exists client_email text not null default '';
alter table preview.projects add column if not exists client_phone text not null default '';
alter table preview.projects add column if not exists client_email text not null default '';
