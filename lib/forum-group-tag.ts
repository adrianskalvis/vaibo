import type { ClubColor } from "@/lib/types";

interface TopicWithGroup {
  club_name: string;
  club_color: ClubColor;
  club_tags?: Array<{ name: string; color: ClubColor }> | null;
}

// Visas tēmas ir galvenajā forumā (punkts 29). Sarakstos grupu rāda tēmas pirmā grupas birka, ja tāda ir.
export function withGroupTag<T extends TopicWithGroup>(topic: T): T {
  const tag = topic.club_tags?.[0];
  return tag ? { ...topic, club_name: tag.name, club_color: tag.color } : topic;
}
