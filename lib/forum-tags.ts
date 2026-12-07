// Foruma birkas. Katrai tēmai 1 līdz 3.
export const FORUM_TAGS = ["jautājums", "palīdzība", "projekts", "resursi", "pasākumi", "pārējais"] as const;
export type ForumTag = (typeof FORUM_TAGS)[number];
