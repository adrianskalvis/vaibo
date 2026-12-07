-- v8: dienas uzdevums mainās Rīgas pusnaktī (BACKLOG K, atrasts 08.12. 00:03).
-- Kļūda: Supabase strādā UTC laikā. current_date mainās 02:00 pēc Rīgas laika (vasarā 03:00),
-- tāpēc no 00:00 līdz 02:00 lietotājs redzēja vakardienas uzdevumu.
-- Izmaiņas:
--   1. vaibo_date(laiks) un vaibo_today(): datums Europe/Riga laika joslā neatkarīgi no servera joslas.
--   2. complete_quest atsaka nākotnes uzdevumu. Agrāk nākotnes uzdevumu slēpa tikai RLS lasīšanai.
--   3. complete_quest ar vecāku uzdevumu (piemēram, vakardienas pēc šodienas) vairs nenomet sēriju uz 1
--      un nepārbīda last_quest_date atpakaļ. XP par to joprojām nāk.
-- RLS politika read_quests pāriet uz vaibo_today() failā v8_riga_day_rls.sql.

create or replace function vaibo_date(p_at timestamptz) returns date
language sql immutable set search_path = public as $$
  select (p_at at time zone 'Europe/Riga')::date
$$;

create or replace function vaibo_today() returns date
language sql stable set search_path = public as $$
  select vaibo_date(now())
$$;

create or replace function complete_quest(p_quest uuid, p_user uuid)
returns integer
language plpgsql as $$
declare
  v_q      daily_quests%rowtype;
  v_last   date;
  v_streak integer;
begin
  select * into v_q from daily_quests where id = p_quest;
  if not found then
    raise exception 'Uzdevums nav atrasts';
  end if;
  if v_q.quest_date > vaibo_today() then
    raise exception 'Šis uzdevums vēl nav sācies';
  end if;

  insert into quest_completions (quest_id, user_id) values (p_quest, p_user);

  select last_quest_date into v_last from profiles where id = p_user for update;
  update profiles
     set streak = case when v_last = v_q.quest_date - 1 then streak + 1
                       when v_last >= v_q.quest_date then streak
                       else 1 end,
         last_quest_date = greatest(v_last, v_q.quest_date)
   where id = p_user
  returning streak into v_streak;

  perform award_xp(p_user, 'quest', v_q.xp);

  if v_streak >= 3 then perform grant_sticker(p_user, 'kafija', 'serija'); end if;
  if v_streak >= 7 then perform grant_sticker(p_user, 'terminalis', 'serija'); end if;
  if v_streak >= 30 then perform grant_sticker(p_user, 'disketes', 'serija'); end if;
  return v_streak;
end $$;

revoke execute on function complete_quest(uuid, uuid) from public;
