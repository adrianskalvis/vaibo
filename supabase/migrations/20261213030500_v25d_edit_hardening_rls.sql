-- v25d (drosibas-audits, augsts): tēmas tekstu labo tikai autors caur rpc_edit_forum_item.
-- Līdz šim politika edit_post ar grants update (title, body, tags) ļāva grupas administratoram ar tiešu
-- PATCH pārrakstīt svešu tēmu, un autora labojums netika atzīmēts ar edited_at. Lietotne tiešu update nelieto.
revoke update on posts from anon, authenticated;

-- Labot var tikai grupas biedrs (izslēgts autors vairs nelabo), ne biežāk kā reizi 5 sekundēs vienam ierakstam.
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
    where id = p_id and author_id = v_uid and deleted_at is null
      and (is_member(club_id) or is_global_admin())
      and (edited_at is null or edited_at < now() - interval '5 seconds');
  elsif p_kind = 'comment' then
    update comments c set body = v_body, edited_at = now()
    where c.id = p_id and c.author_id = v_uid and c.deleted_at is null
      and exists (select 1 from posts p where p.id = c.post_id and (is_member(p.club_id) or is_global_admin()))
      and (c.edited_at is null or c.edited_at < now() - interval '5 seconds');
  else
    raise exception 'Nepareizs ieraksta veids';
  end if;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Labot var tikai savu ierakstu savā grupā, ne biežāk kā reizi 5 sekundēs';
  end if;
end $$;

revoke execute on function rpc_edit_forum_item(text, uuid, text) from public, anon;
grant execute on function rpc_edit_forum_item(text, uuid, text) to authenticated;
