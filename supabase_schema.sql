-- ============================================================================
-- SUPABASE SCHEMA: QUẢN LÝ & TỰ ĐỘNG TÌM KIẾM MẢNH THUẬT - HỌC VIỆN NINJA
-- Chạy toàn bộ file này trong Supabase -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Danh mục toàn bộ mảnh thuật trong game (import từ manh_thuat.json)
create table if not exists public.fragment_catalog (
    id bigint primary key,
    name text not null,
    drop_chapters jsonb not null default '[]'::jsonb,
    story_chapters jsonb not null default '[]'::jsonb,
    quality int not null default 1,
    merge_equip_id bigint not null default 0,
    forge_amount int not null default 1,
    created_at timestamptz not null default now()
);

-- 2. Danh sách tài khoản game
create table if not exists public.game_accounts (
    id uuid primary key default gen_random_uuid(),
    label text not null,
    game_user text not null,
    game_pass text not null,
    server_id int not null check (server_id >= 1 and server_id <= 10),
    is_active boolean not null default true,
    last_sp int not null default 0,
    last_sp_max int not null default 0,
    last_team_lv int not null default 0,
    last_team_exp int not null default 0,
    last_team_max_exp int not null default 0,
    last_stone int not null default 0,
    last_gold bigint not null default 0,
    last_vip_lv int not null default 0,
    last_sp_bought int not null default 0,
    last_sp_max_buy int not null default 5,
    last_gold_bought int not null default 0,
    last_gold_max_buy int not null default 5,
    last_arena_stats jsonb not null default '{}'::jsonb,
    last_daily_events jsonb not null default '{}'::jsonb,
    last_arena_top20 jsonb not null default '{}'::jsonb,
    last_battle_state jsonb not null default '{}'::jsonb,
    last_heros jsonb not null default '{}'::jsonb,
    last_checked_at timestamptz,
    created_at timestamptz not null default now()
);

-- 3. Danh sách mục tiêu mảnh thuật theo từng tài khoản
create table if not exists public.hunt_targets (
    id uuid primary key default gen_random_uuid(),
    account_id uuid not null references public.game_accounts(id) on delete cascade,
    fragment_id bigint not null references public.fragment_catalog(id) on delete cascade,
    target_qty int not null check (target_qty > 0),
    current_qty int not null default 0 check (current_qty >= 0),
    min_drop int not null default 1 check (min_drop >= 1),
    sort_order int not null default 0,
    updated_at timestamptz not null default now(),
    unique (account_id, fragment_id)
);

-- 4. Danh sách mảnh mặc định theo từng tài khoản (săn dự phòng từ trên xuống dưới khi hết mục tiêu / hết lượt)
create table if not exists public.default_fragments (
    id uuid primary key default gen_random_uuid(),
    account_id uuid not null references public.game_accounts(id) on delete cascade,
    fragment_id bigint not null references public.fragment_catalog(id) on delete cascade,
    min_drop int not null default 1 check (min_drop >= 1),
    sort_order int not null default 0,
    created_at timestamptz not null default now(),
    unique (account_id, fragment_id)
);

-- 5. Lịch sử hoạt động của các phiên Auto Stamina
create table if not exists public.run_logs (
    id uuid primary key default gen_random_uuid(),
    account_id uuid references public.game_accounts(id) on delete set null,
    account_label text not null default '',
    server_id int,
    started_at timestamptz not null default now(),
    finished_at timestamptz,
    sp_before int,
    sp_after int,
    collected jsonb not null default '[]'::jsonb,
    status text not null default 'running',
    summary text not null default ''
);

-- 6. Cài đặt ứng dụng (lưu GitHub PAT để kích hoạt Actions từ Website, bảo vệ bằng RLS)
create table if not exists public.app_settings (
    key text primary key,
    value text not null default '',
    updated_at timestamptz not null default now()
);

-- 7. Top 20 BXH Đấu Trường Thường & Giới Hạn (clear và fill mới 1..20 mỗi lần đồng bộ)
create table if not exists public.arena_top20_entries (
    account_id uuid not null references public.game_accounts(id) on delete cascade,
    mode text not null check (mode in ('normal', 'limited')),
    rank int not null,
    fighter_id bigint not null default 0,
    player_name text not null default '',
    player_lv int not null default 0,
    fight_value bigint not null default 0,
    raw_def_heros jsonb not null default '[]'::jsonb,
    updated_at timestamptz not null default now(),
    primary key (account_id, mode, rank)
);

-- Cấp quyền thao tác bảng cho role authenticated và service_role (RLS vẫn bảo vệ dữ liệu)
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.arena_top20_entries to authenticated, service_role;
grant select, insert, update, delete on public.fragment_catalog to authenticated, service_role;
grant select, insert, update, delete on public.game_accounts to authenticated, service_role;
grant select, insert, update, delete on public.hunt_targets to authenticated, service_role;
grant select, insert, update, delete on public.default_fragments to authenticated, service_role;
grant select, insert, update, delete on public.run_logs to authenticated, service_role;
grant select, insert, update, delete on public.app_settings to authenticated, service_role;

-- Bật Row Level Security (chỉ tài khoản đã đăng nhập Supabase Auth mới được truy cập từ Web)
alter table public.fragment_catalog enable row level security;
alter table public.game_accounts enable row level security;
alter table public.hunt_targets enable row level security;
alter table public.default_fragments enable row level security;
alter table public.run_logs enable row level security;
alter table public.app_settings enable row level security;
alter table public.arena_top20_entries enable row level security;

drop policy if exists "authenticated_all_arena_top20_entries" on public.arena_top20_entries;
create policy "authenticated_all_arena_top20_entries"
    on public.arena_top20_entries for all to authenticated
    using (true) with check (true);

drop policy if exists "authenticated_all_fragment_catalog" on public.fragment_catalog;
create policy "authenticated_all_fragment_catalog"
    on public.fragment_catalog for all to authenticated
    using (true) with check (true);

drop policy if exists "authenticated_all_game_accounts" on public.game_accounts;
create policy "authenticated_all_game_accounts"
    on public.game_accounts for all to authenticated
    using (true) with check (true);

drop policy if exists "authenticated_all_hunt_targets" on public.hunt_targets;
create policy "authenticated_all_hunt_targets"
    on public.hunt_targets for all to authenticated
    using (true) with check (true);

drop policy if exists "authenticated_all_default_fragments" on public.default_fragments;
create policy "authenticated_all_default_fragments"
    on public.default_fragments for all to authenticated
    using (true) with check (true);

drop policy if exists "authenticated_all_run_logs" on public.run_logs;
create policy "authenticated_all_run_logs"
    on public.run_logs for all to authenticated
    using (true) with check (true);

drop policy if exists "authenticated_all_app_settings" on public.app_settings;
create policy "authenticated_all_app_settings"
    on public.app_settings for all to authenticated
    using (true) with check (true);
