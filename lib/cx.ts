// Apvieno klašu nosaukumus, izlaižot tukšos.
export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

// Stabils skaitlis no teksta: uzlīmju slīpumam un avatāra krāsai.
export function hashOf(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}
