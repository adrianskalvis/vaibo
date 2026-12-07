"use client";

import { useState, useTransition } from "react";
import { Moon, Sun } from "@phosphor-icons/react";
import { setTheme } from "@/lib/actions/profile";

// Tumšais ir noklusējums. Pārslēdz klasi uz <html> uzreiz un saglabā sīkdatnē.
export function ThemeToggle({ current }: { current: "dark" | "light" }) {
  const [theme, setLocal] = useState(current);
  const [, start] = useTransition();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      onClick={() => {
        document.documentElement.classList.remove(theme);
        document.documentElement.classList.add(next);
        setLocal(next);
        start(() => void setTheme(next));
      }}
      className="inline-flex min-h-11 items-center gap-2 rounded-[12px] bg-raised px-4 text-sm font-semibold hover:bg-line"
    >
      {theme === "dark" ? <Sun weight="fill" size={18} aria-hidden /> : <Moon weight="fill" size={18} aria-hidden />}
      {theme === "dark" ? "Gaišais režīms" : "Tumšais režīms"}
    </button>
  );
}
