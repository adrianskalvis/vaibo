-- v25 (punkts 26): ziņas izvēlnes tiesības. Palaid pēc 20261213030000_v25_message_menu_core.sql.

-- ============================================================
-- 1. Palīgfunkcijas
-- ============================================================
create or replace function can_read_message(p_message uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from messages m
                 where m.id = p_message and m.deleted_at is null and can_read_club(channel_club_id(m.channel_id)))
$$;

create or replace function can_read_comment(p_comment uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from comments c
                 where c.id = p_comment and c.deleted_at is null and can_read_post(c.post_id))
$$;

revoke execute on function can_read_message(uuid), can_read_comment(uuid) from public, anon;
grant execute on function can_read_message(uuid), can_read_comment(uuid) to authenticated;

-- ============================================================
-- 2. Piespraustās ziņas: lasa kanāla lasītāji, piesprauž un atsprauž grupas administrators
-- ============================================================
revoke all on channel_pins from anon, authenticated;
grant select, delete on channel_pins to authenticated;
grant insert (message_id, channel_id) on channel_pins to authenticated;

drop policy if exists read_pins on channel_pins;
create policy read_pins on channel_pins for select to authenticated
  using (can_read_club(channel_club_id(channel_id)));

drop policy if exists add_pin on channel_pins;
create policy add_pin on channel_pins for insert to authenticated
  with check (is_club_admin(channel_club_id(channel_id)));

drop policy if exists remove_pin on channel_pins;
create policy remove_pin on channel_pins for delete to authenticated
  using (is_club_admin(channel_club_id(channel_id)));

-- ============================================================
-- 3. "Saglabāt sev": tikai savs saraksts, saglabāt var tikai to, ko drīkst lasīt
-- ============================================================
revoke all on saved_items from anon, authenticated;
grant select, delete on saved_items to authenticated;
grant insert (user_id, message_id, post_id, comment_id) on saved_items to authenticated;

drop policy if exists read_saved on saved_items;
create policy read_saved on saved_items for select to authenticated
  using (user_id = auth.uid());

drop policy if exists add_saved on saved_items;
create policy add_saved on saved_items for insert to authenticated
  with check (user_id = auth.uid()
              and (message_id is null or can_read_message(message_id))
              and (post_id is null or can_read_post(post_id))
              and (comment_id is null or can_read_comment(comment_id)));

drop policy if exists remove_saved on saved_items;
create policy remove_saved on saved_items for delete to authenticated
  using (user_id = auth.uid());

-- ============================================================
-- 4. Foruma tēmas un atbildes labošana: tikai autors, tikai teksts
-- ============================================================
-- Tiešs update uz posts paliek kā līdz šim (v12b grants). Atbildēm tieša update nav, tāpēc RPC.
-- Garumu pārbauda posts_body_text un comments_body_text.
create or replace function rpc_edit_forum_item(p_kind text, p_id uuid, p_body text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid  uuid := require_uid();
  v_body text := trim(p_body);
  v_rows integer;
begin
  if v_body is null or char_length(v_body) = 0 then
    raise exception 'Tukšu tekstu saglabāt nevar';
  end if;
  if p_kind = 'post' then
    update posts set body = v_body, edited_at = now()
    where id = p_id and author_id = v_uid and deleted_at is null;
  elsif p_kind = 'comment' then
    update comments set body = v_body, edited_at = now()
    where id = p_id and author_id = v_uid and deleted_at is null;
  else
    raise exception 'Nepareizs ieraksta veids';
  end if;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Labot var tikai savu ierakstu';
  end if;
end $$;

revoke execute on function rpc_edit_forum_item(text, uuid, text) from public, anon;
grant execute on function rpc_edit_forum_item(text, uuid, text) to authenticated;
