// Notikums, kas atver meklēšanu (Cmd+K logs). Atsevišķā failā, lai pogas neielādē visu meklēšanas logu (punkts 34).
export const OPEN_SEARCH_EVENT = "vaibo:search";

export const isSearchShortcut = (e: KeyboardEvent): boolean => (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
