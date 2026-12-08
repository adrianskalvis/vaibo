-- v17: grupu joslas izkārtojums (BACKLOG 8, 08.12.). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Tiesības un rpc: 20261208080100_v17_rail_layout_rls.sql.
-- Katram lietotājam viena rinda: grupu secība kreisajā joslā un mapes. Pārlūks raksta tikai caur rpc_save_rail_layout.
-- Demo dzēšanai is_demo nav vajadzīgs: rinda iet līdzi profilam (on delete cascade), delete_demo_data dzēš demo profilus.
--
-- Forma:
--   {"v":1,"items":[ {"t":"club","id":"<uuid>"}
--                  | {"t":"folder","id":"f_<4..20 a-z0-9>","name":"<1..32 zīmes>",
--                     "color":"zale|kirsis|saule|debess|plume","open":true|false,"clubs":["<uuid>", ...]} ]}
-- Ierobežojumi: items līdz 200, mapē 2..100 grupu, grupas id visā izkārtojumā vienreiz, mapes id vienreiz,
-- citu atslēgu nav, jsonb teksts līdz 16384 baitiem. uuid tikai mazajiem burtiem, lai dublikātu salīdzina pēc teksta.
-- Grupas esamību un dalību nepārbauda: izkārtojums ir tikai secība, UI izlaiž grupas, kurās lietotājs vairs nav.

-- ============================================================
-- 1. Formas pārbaude
-- ============================================================
create or replace function vaibo_jsonb_keys(p jsonb) returns text[]
language sql immutable parallel safe as $$
  select coalesce(array_agg(k order by k), '{}') from jsonb_object_keys(p) k
$$;

-- Atgriež pirmo kļūdu latviski vai null, ja forma derīga. save_rail_layout šo tekstu atgriež lietotājam.
create or replace function vaibo_rail_layout_error(p jsonb) returns text
language plpgsql immutable parallel safe set search_path = public as $$
declare
  c_max_bytes       constant integer := 16384;
  c_max_items       constant integer := 200;
  c_min_folder_size constant integer := 2;
  c_max_folder_size constant integer := 100;
  c_uuid            constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  c_folder_id       constant text := '^f_[a-z0-9]{4,20}$';
  c_colors          constant text[] := array['zale', 'kirsis', 'saule', 'debess', 'plume'];
  v_item    jsonb;
  v_club    jsonb;
  v_clubs   text[] := '{}';
  v_folders text[] := '{}';
begin
  if p is null or jsonb_typeof(p) <> 'object' then
    return 'Izkārtojumam jābūt objektam';
  end if;
  if octet_length(p::text) > c_max_bytes then
    return 'Izkārtojums ir lielāks par 16384 baitiem';
  end if;
  if vaibo_jsonb_keys(p) <> array['items', 'v'] then
    return 'Izkārtojumā drīkst būt tikai v un items';
  end if;
  if p->'v' <> '1'::jsonb then
    return 'Nezināma izkārtojuma versija';
  end if;
  if jsonb_typeof(p->'items') <> 'array' then
    return 'items jābūt sarakstam';
  end if;
  if jsonb_array_length(p->'items') > c_max_items then
    return 'Joslā ne vairāk kā 200 ierakstu';
  end if;

  for v_item in select e from jsonb_array_elements(p->'items') e loop
    if jsonb_typeof(v_item) <> 'object' then
      return 'Katram ierakstam jābūt objektam';
    end if;

    if v_item->'t' = '"club"'::jsonb then
      if vaibo_jsonb_keys(v_item) <> array['id', 't'] then
        return 'Grupas ierakstā drīkst būt tikai t un id';
      end if;
      if jsonb_typeof(v_item->'id') <> 'string' or v_item->>'id' !~ c_uuid then
        return 'Grupas id nav derīgs uuid';
      end if;
      if v_item->>'id' = any(v_clubs) then
        return 'Grupa izkārtojumā atkārtojas';
      end if;
      v_clubs := v_clubs || (v_item->>'id');
      continue;
    end if;

    if v_item->'t' is distinct from '"folder"'::jsonb then
      return 'Ieraksta veids t ir club vai folder';
    end if;
    if vaibo_jsonb_keys(v_item) <> array['clubs', 'color', 'id', 'name', 'open', 't'] then
      return 'Mapē drīkst būt tikai t, id, name, color, open un clubs';
    end if;
    if jsonb_typeof(v_item->'id') <> 'string' or v_item->>'id' !~ c_folder_id then
      return 'Mapes id ir f_ un 4 līdz 20 zīmes a-z, 0-9';
    end if;
    if v_item->>'id' = any(v_folders) then
      return 'Mapes id atkārtojas';
    end if;
    v_folders := v_folders || (v_item->>'id');
    if jsonb_typeof(v_item->'name') <> 'string' or not vaibo_text_ok(v_item->>'name', 1, 32) then
      return 'Mapes nosaukums ir 1 līdz 32 zīmes';
    end if;
    if jsonb_typeof(v_item->'color') <> 'string' or not (v_item->>'color' = any(c_colors)) then
      return 'Mapes krāsa ir zale, kirsis, saule, debess vai plume';
    end if;
    if jsonb_typeof(v_item->'open') <> 'boolean' then
      return 'Mapes open ir true vai false';
    end if;
    if jsonb_typeof(v_item->'clubs') <> 'array'
       or jsonb_array_length(v_item->'clubs') not between c_min_folder_size and c_max_folder_size then
      return 'Mapē ir 2 līdz 100 grupu';
    end if;
    for v_club in select e from jsonb_array_elements(v_item->'clubs') e loop
      if jsonb_typeof(v_club) <> 'string' or v_club #>> '{}' !~ c_uuid then
        return 'Grupas id mapē nav derīgs uuid';
      end if;
      if v_club #>> '{}' = any(v_clubs) then
        return 'Grupa izkārtojumā atkārtojas';
      end if;
      v_clubs := v_clubs || (v_club #>> '{}');
    end loop;
  end loop;

  return null;
end $$;

create or replace function vaibo_rail_layout_ok(p jsonb) returns boolean
language sql immutable parallel safe set search_path = public as $$
  select vaibo_rail_layout_error(p) is null
$$;

-- ============================================================
-- 2. Tabula
-- ============================================================
create table if not exists rail_layouts (
  user_id    uuid primary key references profiles(id) on delete cascade,
  layout     jsonb not null,
  updated_at timestamptz not null default now()
);

alter table rail_layouts drop constraint if exists rail_layouts_layout_ok;
alter table rail_layouts add constraint rail_layouts_layout_ok check (vaibo_rail_layout_ok(layout));

-- Politikas (tikai savas rindas lasīšana) ir rls failā. Bez politikas neviens ne-īpašnieks rindas neredz.
alter table rail_layouts enable row level security;

-- ============================================================
-- 3. Saglabāšana
-- ============================================================
-- Kļūdas: 22023 ar vaibo_rail_layout_error tekstu, P0002 "Profils nav atrasts".
-- Upsert ir viens priekšraksts: divas vienlaicīgas saglabāšanas nevar abas ievietot, paliek pēdējā.
create or replace function save_rail_layout(p_user uuid, p_layout jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_error text := vaibo_rail_layout_error(p_layout);
begin
  if v_error is not null then
    raise exception '%', v_error using errcode = '22023';
  end if;
  if not exists (select 1 from profiles where id = p_user) then
    raise exception 'Profils nav atrasts' using errcode = 'P0002';
  end if;
  insert into rail_layouts (user_id, layout, updated_at)
  values (p_user, p_layout, now())
  on conflict (user_id) do update set layout = excluded.layout, updated_at = excluded.updated_at;
end $$;

revoke execute on function save_rail_layout(uuid, jsonb) from public;
