-- v22b: klases pēc audita, tiesības. TIKAI Supabase. Palaid pēc 20261208191000_v22b_classes_hardening_core.sql.
-- Atkārtota palaišana ir droša. rpc_* ietinēji (v22 rls) sauc pārdefinētās funkcijas pēc nosaukuma, tāpēc paliek tie paši.
-- assignment_submissions.id pārlūks lasa ar esošo tabulas select tiesību (v22 rls), politika read_submissions nemainās.
-- reports: kolonnu tiesības (v13) un politika file_report nemainās. 'submission' pārbauda trigeris reports_target_guard.

revoke execute on function
  vaibo_is_teacher(uuid, uuid), assignment_club_id(uuid),
  vaibo_check_class_attachment(uuid, uuid, uuid), vaibo_attachment_cleared(uuid, uuid),
  guard_club_kind(), guard_channel_kind(), guard_assignment(), guard_assignment_submission(), guard_report_target(),
  vaibo_assignment_status(uuid, uuid), vaibo_assignment_for_teacher(uuid, uuid, text),
  assignment_create(uuid, uuid, text, text, timestamptz, text, uuid),
  assignment_update(uuid, uuid, text, text, timestamptz, text, uuid),
  assignment_delete(uuid, uuid), assignment_grade(uuid, uuid, uuid, text, text),
  assignment_submit(uuid, uuid, text, text, uuid), assignment_unsubmit(uuid, uuid),
  notifications_mark_read(uuid, bigint[]), vaibo_send_assignment_reminders(timestamptz),
  vaibo_classroom_upsert(uuid, text, jsonb), moderate_report(uuid, uuid, text),
  attachment_in_use(uuid), attachment_visible(uuid, uuid)
  from public, anon, authenticated;

grant execute on function vaibo_classroom_upsert(uuid, text, jsonb), vaibo_send_assignment_reminders(timestamptz)
  to service_role;
