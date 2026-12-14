import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privātuma politika",
  description: "Kādus datus Vaibo glabā, kur tie atrodas un kā tos dzēst.",
};

const sections: { title: string; items: string[] }[] = [
  {
    title: "Kādus datus Vaibo glabā",
    items: [
      "Ienākot ar Discord, GitHub vai Google kontu, Vaibo saņem tavu e-pastu, vārdu un profila bildi.",
      "Vaibo glabā to, ko pats ieraksti vai augšupielādē: profilu, ziņas, foruma tēmas, projektus, failus un pieteikumus pasākumiem.",
      "Paroles Vaibo nesaņem un neglabā, ienākšanu veic Discord, GitHub vai Google.",
    ],
  },
  {
    title: "Google Classroom",
    items: [
      "Classroom piesaista tikai skolotājs, pats nospiežot pogu klases grupā.",
      "Vaibo lasa kursu sarakstu un kursa uzdevumus ar termiņiem. Vaibo Classroom neko neraksta un nedzēš.",
      "Google piekļuves atslēga glabājas šifrēta serverī. Atsaistot Classroom, atslēga tiek dzēsta.",
      "No Google saņemtie dati netiek nodoti trešajām pusēm, netiek lietoti reklāmai un mākslīgā intelekta apmācībai.",
    ],
  },
  {
    title: "Kur dati atrodas",
    items: [
      "Datubāze un faili atrodas Supabase projektā Eiropas Savienībā (Frankfurte).",
      "Vietni apkalpo Vercel.",
      "Maksājumus apstrādā Stripe. Karšu dati Vaibo serverī nenonāk. Pašlaik Stripe darbojas testa vidē.",
      "GIF meklēšana sūta meklēto vārdu servisam GIPHY.",
    ],
  },
  {
    title: "Kas datus redz",
    items: [
      "Publiskās grupās ziņas un profilu redz visi apmeklētāji. Privātās grupās tikai grupas biedri.",
      "Klases grupā skolotājs redz skolēnu iesniegumus, vērtējumus un SQL laboratorijas darbu.",
      "Globālie administratori redz ziņojumus par pārkāpumiem un var dzēst saturu.",
    ],
  },
  {
    title: "Kā datus dzēst",
    items: [
      "Savas ziņas, projektus un failus vari dzēst pats.",
      "Lai dzēstu visu kontu ar datiem, raksti uz adrians.kalvis2008@gmail.com. Konts tiek dzēsts 7 dienu laikā.",
    ],
  },
];

export default function PrivatumsPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10">
      <Link href="/" className="font-display text-2xl font-extrabold">
        Vaibo
      </Link>
      <h1 className="mt-8 font-display text-4xl leading-tight font-extrabold">Privātuma politika</h1>
      <p className="mt-4 text-lg">
        Vaibo ir VTDT audzēkņa Adriana Kalvja mācību projekts. Šī lapa apraksta, kādus datus vietne glabā un kāpēc.
      </p>
      {sections.map((s) => (
        <section key={s.title} className="mt-8">
          <h2 className="font-display text-2xl font-bold">{s.title}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {s.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-10 text-sm opacity-70">Pēdējās izmaiņas: 2026. gada 14. decembrī.</p>
    </main>
  );
}
