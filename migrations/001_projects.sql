create schema if not exists preview;

create table if not exists public.projects (
  id text primary key,
  name text not null,
  client_name text not null default '',
  job_address text not null default '',
  job_date text not null default '',
  notes text not null default '',
  document jsonb not null,
  revision integer not null default 1,
  created_by_sub text not null,
  created_by_name text not null,
  updated_by_sub text not null,
  updated_by_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_updated_idx on public.projects (updated_at desc);

create table if not exists preview.projects (
  id text primary key,
  name text not null,
  client_name text not null default '',
  job_address text not null default '',
  job_date text not null default '',
  notes text not null default '',
  document jsonb not null,
  revision integer not null default 1,
  created_by_sub text not null,
  created_by_name text not null,
  updated_by_sub text not null,
  updated_by_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists preview_projects_updated_idx on preview.projects (updated_at desc);
