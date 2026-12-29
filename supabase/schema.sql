-- =============================================================================
-- Peta Aset Kantor 3D — Skema Database Supabase (PostgreSQL)
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor -> New Query
-- =============================================================================

-- 1. Tabel Ruangan 3D
create table if not exists public.rooms (
  id text primary key,
  name text not null,
  floor_label text,
  template text not null default 'empty_room'
    check (template in ('main_office', 'meeting_room', 'empty_room', 'custom_glb')),
  width double precision not null default 8,
  length double precision not null default 11,
  glb_data_url text,
  glb_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Tabel Master Kategori Aset
create table if not exists public.categories (
  id text primary key,
  name text not null unique,
  code_prefix text not null default 'AST',
  default_shape text not null default 'none',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Tabel Inventaris Aset (terhubung ke rooms)
create table if not exists public.assets (
  id text primary key,
  room_id text not null references public.rooms(id) on delete cascade,
  code text not null,
  name text not null,
  category text not null default 'Umum',
  brand text not null default '-',
  serial text not null default '-',
  status text not null default 'Active'
    check (status in ('Active', 'Maintenance', 'Broken')),
  pos_x double precision not null default 0,
  pos_y double precision not null default 0.78,
  pos_z double precision not null default 0,
  notes text not null default '',
  placement text not null default 'surface'
    check (placement in ('surface', 'drawer', 'under_desk', 'inside_cabinet')),
  storage_detail text,
  parent_asset_id text,
  model_3d jsonb,
  unplaced boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrasi aman untuk database Supabase yang sudah dibuat sebelumnya
alter table public.assets
  add column if not exists unplaced boolean not null default false;

create index if not exists idx_assets_room_id on public.assets (room_id);
create index if not exists idx_assets_category on public.assets (category);
create index if not exists idx_assets_status on public.assets (status);
create index if not exists idx_assets_parent on public.assets (parent_asset_id);

-- 4. Trigger otomatis untuk kolom updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_rooms_updated_at on public.rooms;
create trigger trg_rooms_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

drop trigger if exists trg_assets_updated_at on public.assets;
create trigger trg_assets_updated_at
  before update on public.assets
  for each row execute function public.set_updated_at();

-- 5. Row Level Security (RLS)
-- Catatan: Policy di bawah mengizinkan akses anonim (read/write) agar cepat diuji tanpa login.
-- Saat sudah mengaktifkan Supabase Auth, ubah "using (true)" menjadi "auth.role() = 'authenticated'".
alter table public.rooms enable row level security;
alter table public.categories enable row level security;
alter table public.assets enable row level security;

drop policy if exists "rooms_all_access" on public.rooms;
create policy "rooms_all_access" on public.rooms
  for all using (true) with check (true);

drop policy if exists "categories_all_access" on public.categories;
create policy "categories_all_access" on public.categories
  for all using (true) with check (true);

drop policy if exists "assets_all_access" on public.assets;
create policy "assets_all_access" on public.assets
  for all using (true) with check (true);

-- 6. Storage Bucket opsional untuk file .glb kustom
insert into storage.buckets (id, name, public)
values ('models-3d', 'models-3d', true)
on conflict (id) do nothing;

drop policy if exists "models_3d_public_read" on storage.objects;
create policy "models_3d_public_read" on storage.objects
  for select using (bucket_id = 'models-3d');

drop policy if exists "models_3d_public_write" on storage.objects;
create policy "models_3d_public_write" on storage.objects
  for insert with check (bucket_id = 'models-3d');
