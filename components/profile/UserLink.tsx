"use client";

import type { ReactNode } from "react";
import { useProfileCard, useProfileClub } from "@/components/profile/ProfileCardProvider";
import { isPlainClick } from "@/lib/profile-card/types";

interface UserLinkProps {
  username: string;
  children: ReactNode;
  className?: string;
  // Bildei bez redzama teksta: ekrāna lasītājs nolasa segvārdu.
  label?: string;
}

// Vārds vai bilde, kas atver profila kartīti (BACKLOG punkts 25).
// Tā paliek parasta saite: Cmd vai vidējā poga atver /u/[segvārds] jaunā cilnē, bez JS strādā kā saite.
export function UserLink({ username, children, className, label }: UserLinkProps) {
  const card = useProfileCard();
  const clubId = useProfileClub();
  return (
    <a
      href={`/u/${encodeURIComponent(username)}`}
      className={className}
      aria-label={label}
      aria-haspopup="dialog"
      data-user-link={username}
      onClick={(e) => {
        if (!card || !isPlainClick(e)) return;
        e.preventDefault();
        card.open(username, e.currentTarget, clubId);
      }}
    >
      {children}
    </a>
  );
}
