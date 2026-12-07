// Datumi latviski, Rīgas laikā.
const TZ = "Europe/Riga";

const dateFmt = new Intl.DateTimeFormat("lv-LV", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat("lv-LV", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const longFmt = new Intl.DateTimeFormat("lv-LV", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });

export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatLongDate = (iso: string) => longFmt.format(new Date(iso));

export function timeAgo(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "tikko";
  if (diff < 3600) return `pirms ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `pirms ${Math.floor(diff / 3600)} h`;
  const days = Math.floor(diff / 86400);
  return days === 1 ? "vakar" : `pirms ${days} dienām`;
}

// Latviešu skaitļa forma: 1, 21, 31 vienskaitlis; pārējie daudzskaitlis.
export function plural(n: number, one: string, many: string) {
  return n % 10 === 1 && n % 100 !== 11 ? one : many;
}
