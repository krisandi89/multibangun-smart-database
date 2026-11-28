-- ==============================================================================
-- MULTIBANGUN SMART DATABASE - SUPABASE POSTGRESQL SCHEMA (FASE 1)
-- ==============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query.
-- Setelah selesai, jalankan: `npm run migrate:supabase` untuk mengimpor data.json.

create table if not exists public.categories (
  id text primary key,
  name text not null,
  icon text not null default 'folder',
  color text not null default 'bg-slate-600',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.file_types (
  id text primary key,
  label text not null,
  icon text not null default '📄',
  badge text not null default 'badge-brosur',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id bigint primary key,
  title text not null,
  category_id text not null references public.categories(id) on update cascade on delete restrict,
  subcategory text,
  tags text[] not null default '{}',
  description text not null default '',
  highlight boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_files (
  id bigserial primary key,
  product_id bigint not null references public.products(id) on delete cascade,
  name text not null,
  path text not null default '',
  file_type_id text not null references public.file_types(id) on update cascade on delete restrict,
  size text not null default '',
  gdrive_id text not null default '',
  storage_url text,
  created_at timestamptz not null default now()
);

-- Indexes for fast filtering & searching
create index if not exists idx_products_category_id on public.products(category_id);
create index if not exists idx_product_files_product_id on public.product_files(product_id);
create index if not exists idx_product_files_type_id on public.product_files(file_type_id);

-- Auto-update updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- Enable Row Level Security (API backend uses service_role key, public anon access is denied)
alter table public.categories enable row level security;
alter table public.file_types enable row level security;
alter table public.products enable row level security;
alter table public.product_files enable row level security;

-- Create Storage Bucket for large PDFs (up to 50MB+)
insert into storage.buckets (id, name, public)
values ('geosintetik-docs', 'geosintetik-docs', true)
on conflict (id) do nothing;

-- ==============================================================================
-- FASE 3: ANALYTICS EVENTS & ADMIN AUDIT LOGS
-- ==============================================================================

create table if not exists public.analytics_events (
  id bigserial primary key,
  event_type text not null, -- 'file_preview' | 'file_download' | 'search_zero_results' | 'share_whatsapp'
  username text not null default 'anonymous',
  product_id bigint,
  product_title text,
  file_name text,
  file_type text,
  query_text text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  actor_username text not null,
  actor_name text not null,
  action text not null, -- 'CREATE_PRODUCT' | 'UPDATE_PRODUCT' | 'DELETE_PRODUCT' | 'ADD_FILE' | 'DELETE_FILE' | 'ADD_CATEGORY' | 'DELETE_CATEGORY' | 'ADD_FILE_TYPE' | 'DELETE_FILE_TYPE'
  target_type text not null,
  target_name text not null,
  details text,
  created_at timestamptz not null default now()
);

create index if not exists idx_analytics_events_type_created on public.analytics_events(event_type, created_at desc);
create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);

alter table public.analytics_events enable row level security;
alter table public.audit_logs enable row level security;
