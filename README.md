# Vaibo

Grupas jauniešiem, kas programmē: čats, forums, pasākumi ar vietu skaitu, projekti, uzlīmes un balvas. Izkārtojums kā Discord. VTDT mācību darbs, klienta kartīte TL-E0EBB431. Autors: Adrians Kalvis.

## Palaišana 3 komandās

```bash
npm install
npm run demo:seed     # demo dati mākoņa Supabase (vajag .env.local)
npm run dev           # http://localhost:3000, testa ienākšana: /dev-login
```

`.env.local` paraugs ir `.env.example`. Supabase atslēgas ir obligātas. Stripe, Discord un OAuth atslēgas nav obligātas: bez tām attiecīgās pogas ir izslēgtas.

## Citas komandas

| Komanda | Ko dara |
| --- | --- |
| `npm run build` | ražošanas būve |
| `npm run test:e2e` | Playwright tests visai plūsmai (palaiž `next dev`) |
| `npm run db:local` un `npm run db:test` | lokāls Postgres 16 un 38 SQL testi no `supabase/test.sql` |
| `npm run db:apply` | uzliek `supabase/migrations/` uz mākoņa datubāzes |
| `npm run demo:reset` | dzēš visus `is_demo` datus un demo kontus |

## Kur kas ir

- `app/`: lapas (App Router). `(app)/` ir lietotne ar grupu joslu, `page.tsx` ir sākumlapa.
- `lib/actions/`: servera darbības. Jutīgās tabulas maina tikai `rpc_*` funkcijas.
- `lib/data/`: lasīšana no Supabase ar RLS.
- `supabase/`: `schema.sql`, `rls.sql`, `migrations/`, `test.sql`.
- `docs/`: `PRODUKTS.md`, `DIZAINS.md`, `DB_V2.md`, `PROGRESS.md` (kas izdarīts un kas Adrianam jāizdara).
- `.github/workflows/backup.yml`: `pg_dump` reizi diennaktī, ieslēdz ar repozitorija mainīgo `BACKUP_ENABLED=true`.
