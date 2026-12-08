import "server-only";
// Profila bildes maiņa serverī (BACKLOG punkts 6). profiles.avatar_url raksta tikai service role:
// lietotājam šīs kolonnas update tiesību nav (v13), un spainī avatars viņam nav rakstīšanas politikas (v15).
import { createAdminClient } from "@/lib/supabase/admin";
import { AVATAR_BUCKET, ownAvatarPath } from "@/lib/avatar/rules";

const supabaseUrl = () => process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

export async function currentAvatar(userId: string): Promise<string | null> {
  const { data, error } = await createAdminClient().from("profiles").select("avatar_url").eq("id", userId).maybeSingle();
  if (error) throw new Error(`avatar read: ${error.message}`);
  return data?.avatar_url ?? null;
}

// Vecā augšupielādētā bilde tiek izdzēsta. Discord, GitHub vai uzlīmes avatārs spainī nav, to neaiztiek.
export async function removeOldUpload(userId: string, oldUrl: string | null): Promise<void> {
  const oldPath = ownAvatarPath(supabaseUrl(), oldUrl, userId);
  if (!oldPath) return;
  const { error } = await createAdminClient().storage.from(AVATAR_BUCKET).remove([oldPath]);
  if (error) console.error("avatar remove old", error.message);
}

// Ieraksta jauno avatāru (vai null) un izdzēš veco augšupielādi.
export async function writeAvatar(userId: string, nextUrl: string | null): Promise<void> {
  const oldUrl = await currentAvatar(userId);
  const { error } = await createAdminClient().from("profiles").update({ avatar_url: nextUrl }).eq("id", userId);
  if (error) throw new Error(`avatar write: ${error.message}`);
  if (oldUrl !== nextUrl) await removeOldUpload(userId, oldUrl);
}
