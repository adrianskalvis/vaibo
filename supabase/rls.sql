-- Vaibo: Supabase drošība (palaid pēc schema.sql)
-- Row Level Security + funkcijas, ko frontend drīkst izsaukt ar supabase.rpc().

-- 1. Profils tiek izveidots automātiski pēc Discord pieteikšanās
alter table profiles
  add constraint profiles_auth_fk foreign key (id) references auth.users(id) on delete cascade;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, discord_id, username, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data->>'provider_id',
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'vaibo-' || left(new.id::text, 8)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 2. Palīgfunkcijas
create or replace function is_global_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_global_admin from profiles where id = auth.uid()), false)
$$;

create or replace function is_club_admin(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_global_admin() or exists (
    select 1 from club_members where club_id = p_club and user_id = auth.uid() and role = 'admin')
$$;

-- 3. Ieslēdz RLS visām tabulām
alter table profiles          enable row level security;
alter table clubs             enable row level security;
alter table club_members      enable row level security;
alter table events            enable row level security;
alter table registrations     enable row level security;
alter table subscriptions     enable row level security;
alter table payments          enable row level security;
alter table xp_events         enable row level security;
alter table daily_quests      enable row level security;
alter table quest_completions enable row level security;
alter table ships             enable row level security;
alter table posts             enable row level security;
alter table comments          enable row level security;
alter table votes             enable row level security;
alter table raffles           enable row level security;
alter table raffle_entries    enable row level security;
alter table reports           enable row level security;
alter table audit_log         enable row level security;

-- 4. Lasīšana: publiskais saturs redzams pieslēgtiem lietotājiem
create policy read_profiles     on profiles      for select to authenticated using (true);
create policy read_clubs        on clubs         for select to authenticated using (true);
create policy read_members      on club_members  for select to authenticated using (true);
create policy read_events       on events        for select to authenticated using (true);
create policy read_regs         on registrations for select to authenticated using (true);
create policy read_quests       on daily_quests  for select to authenticated using (quest_date <= current_date);
create policy read_ships        on ships         for select to authenticated using (status = 'approved' or user_id = auth.uid() or is_global_admin());
create policy read_posts        on posts         for select to authenticated using (true);
create policy read_comments     on comments      for select to authenticated using (true);
create policy read_votes        on votes         for select to authenticated using (true);
create policy read_raffles      on raffles       for select to authenticated using (true);
create policy read_entries      on raffle_entries for select to authenticated using (user_id = auth.uid() or is_global_admin());

-- Maksājumi, abonementi, XP vēsture: tikai savi (admins redz visus)
create policy own_subs     on subscriptions for select to authenticated using (user_id = auth.uid() or is_global_admin());
create policy own_payments on payments      for select to authenticated using (user_id = auth.uid() or is_global_admin());
create policy own_xp       on xp_events     for select to authenticated using (user_id = auth.uid() or is_global_admin());
create policy own_done     on quest_completions for select to authenticated using (user_id = auth.uid());

-- 5. Rakstīšana
create policy edit_own_profile on profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and is_global_admin = (select p.is_global_admin from profiles p where p.id = auth.uid())
              and xp = (select p.xp from profiles p where p.id = auth.uid()));

create policy create_club on clubs for insert to authenticated with check (created_by = auth.uid() and not is_main);
create policy edit_club   on clubs for update to authenticated using (is_club_admin(id)) with check (is_club_admin(id));

create policy join_club  on club_members for insert to authenticated with check (user_id = auth.uid() and role = 'member');
-- v30: tieši dzēš tikai savu rindu. Citu biedru izņem rpc_remove_club_member.
create policy leave_club on club_members for delete to authenticated using (user_id = auth.uid());
create policy set_role   on club_members for update to authenticated using (is_club_admin(club_id));

create policy manage_events on events for all to authenticated using (is_club_admin(club_id)) with check (is_club_admin(club_id));

create policy write_post   on posts    for insert to authenticated with check (author_id = auth.uid());
create policy edit_post    on posts    for update to authenticated using (author_id = auth.uid() or is_club_admin(club_id));
create policy delete_post  on posts    for delete to authenticated using (author_id = auth.uid() or is_club_admin(club_id));
create policy write_comment on comments for insert to authenticated with check (author_id = auth.uid());
create policy delete_comment on comments for delete to authenticated using (author_id = auth.uid() or is_global_admin());
create policy vote          on votes    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy submit_ship  on ships   for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy review_ship  on ships   for update to authenticated using (is_global_admin());

create policy file_report  on reports for insert to authenticated with check (reporter_id = auth.uid());
create policy see_reports  on reports for select to authenticated using (is_global_admin() or reporter_id = auth.uid());
create policy handle_report on reports for update to authenticated using (is_global_admin());

create policy admin_audit  on audit_log for select to authenticated using (is_global_admin());
create policy admin_quests on daily_quests for all to authenticated using (is_global_admin()) with check (is_global_admin());
create policy admin_raffles on raffles for all to authenticated using (is_global_admin()) with check (is_global_admin());
-- registrations, payments, subscriptions, xp_events, raffle_entries: rakstīšana tikai caur funkcijām zemāk vai servera atslēgu.

-- 6. Funkcijas frontendam: lietotājs vienmēr ir auth.uid(), citu ID nevar iedot
create or replace function rpc_register(p_event uuid) returns text
language sql security definer set search_path = public as $$
  select register_for_event(p_event, auth.uid())
$$;

create or replace function rpc_cancel(p_event uuid) returns void
language sql security definer set search_path = public as $$
  select cancel_registration(p_event, auth.uid())
$$;

create or replace function rpc_complete_quest(p_quest uuid, p_answer text) returns integer
language plpgsql security definer set search_path = public, extensions as $$
begin
  if (select answer_hash from daily_quests where id = p_quest) is distinct from encode(digest(lower(trim(p_answer)), 'sha256'), 'hex') then
    raise exception 'Nepareiza atbilde';
  end if;
  return complete_quest(p_quest, auth.uid());
end $$;

-- Iekšējās funkcijas nav pieejamas no pārlūka (tikai serverim ar service_role)
revoke execute on function register_for_event(uuid, uuid), cancel_registration(uuid, uuid),
  record_payment(uuid, text, integer, text, text, timestamptz), award_xp(uuid, text, integer),
  complete_quest(uuid, uuid), grant_tickets(uuid, uuid, integer), draw_raffle(uuid)
  from public, anon, authenticated;

grant execute on function rpc_register(uuid), rpc_cancel(uuid), rpc_complete_quest(uuid, text) to authenticated;

-- 7. Balvu plaukts
alter table prizes       enable row level security;
alter table prize_orders enable row level security;
create policy read_prizes  on prizes for select to authenticated using (active or is_global_admin());
create policy admin_prizes on prizes for all to authenticated using (is_global_admin()) with check (is_global_admin());
create policy own_orders   on prize_orders for select to authenticated using (user_id = auth.uid() or is_global_admin());
create policy admin_orders on prize_orders for update to authenticated using (is_global_admin());

create or replace function rpc_redeem(p_prize uuid) returns uuid
language sql security definer set search_path = public as $$
  select redeem_prize(p_prize, auth.uid())
$$;

revoke execute on function redeem_prize(uuid, uuid) from public, anon, authenticated;
revoke execute on function rpc_register(uuid), rpc_cancel(uuid), rpc_complete_quest(uuid, text), rpc_redeem(uuid) from public, anon;
grant execute on function rpc_redeem(uuid) to authenticated;
