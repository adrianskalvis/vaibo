# Lomas un tiesības Vaibo

Šī nodaļa apraksta, ko Vaibo drīkst katra loma. Tiesības pārbauda datubāze: RLS politikas, `rpc_*` funkcijas un trigeri. Lietotne tikai nerāda pogas tiem, kam tās neder. Tāpēc katrai rindai tabulā ir datubāzes tests (`supabase/test.sql`, numurs) vai uzbrukuma mēģinājums (`npm run db:attack`), kas pierāda, ka cita loma to nevar.

Klienta prasība (kartīte TL-E0EBB431): "Vairāki administratori". Grupā ir līdz 5 administratoriem, galvenajā grupā administratori ir tikai globālie administratori.

## Lomas

- **Viesis**: cilvēks bez konta.
- **Biedrs**: ienācis lietotājs grupā, kurā viņš ir iekšā. Katrs lietotājs ir galvenās grupas "Vaibo" biedrs.
- **Grupas administrators**: parastā grupā to sauc par kapteini, klasē par skolotāju. Grupā var būt no 1 līdz 5 administratoriem. Viņš vada tikai savu grupu.
- **Globālais administrators**: `profiles.is_global_admin`. Vada visu Vaibo un redz arī privāto grupu saturu.

## Tabula

Zīme "jā" nozīmē, ka loma to drīkst. Zīme "savu" nozīmē tikai paša ierakstu vai paša grupu.

| Darbība | Viesis | Biedrs | Grupas administrators | Globālais administrators | Pārbaude |
|---|---|---|---|---|---|
| Lasīt publiskas grupas forumu un pasākumus | jā | jā | jā | jā | DB 42, e2e `lomas.spec.ts` |
| Lasīt čatu | nē | savas grupas | savas grupas | visas grupas | DB 42, 99 |
| Rakstīt čatā un forumā, pieteikties pasākumam | nē | jā | jā | jā | DB 5, 184 |
| Ziņot par ierakstu, profilu, birku | nē | jā | jā | jā | DB 38, 88, 89, 198 |
| Labot un dzēst savu ziņu, tēmu, atbildi | nē | savu | savu | savu | DB 110, 176 |
| Iziet no grupas | nē | jā, ne no galvenās | ja paliek cits administrators | jā | DB 92 |
| Mainīt grupas nosaukumu, aprakstu, krāsu, redzamību | nē | nē | savu grupu | jebkuru grupu | DB 199, e2e `grupas-iestatijumi.spec.ts` |
| Izskatīt pieteikumus privātā grupā | nē | nē | savu grupu | jebkuru grupu | e2e `grupas-iestatijumi.spec.ts` |
| Iecelt administratoru (līdz 5) | nē | nē | savu grupu | jebkuru grupu | DB 2, 3, 92 |
| Noņemt lomu citam administratoram | nē | nē | tikai grupas dibinātājs, sev katrs | jebkuru grupu | DB 202, 203 |
| Izņemt biedru no grupas | nē | nē | savu grupu, ne administratoru | jebkuru grupu, ne administratoru | DB 194, 195 |
| Mainīt ielūguma kodu | nē | nē | savu grupu | jebkuru grupu | DB 200, 201 |
| Veidot pasākumu ar vietu skaitu | nē | nē | savu grupu | jebkuru grupu | politika `manage_events`, DB 4, 86 |
| Piespraust ziņu kanālā | nē | nē | savu grupu | jebkuru grupu | DB 174, 180 |
| Noņemt svešu ziņu čatā | nē | nē | savu grupu | jebkuru grupu | DB 176 |
| Grupas birka forumā: izveidot (līdz 3), pārdēvēt, dzēst | nē | nē | savu grupu | jebkuru grupu | DB 181, 182, 193, 196, 197 |
| Klasē: uzdevumi un vērtējumi | nē | iesniedz savu | savu klasi | jebkuru klasi | DB 152, 153, 164 |
| Moderēt galveno forumu (noņemt svešu tēmu, atbildi) | nē | nē | nē | jā | DB 111, 113 |
| Izskatīt ziņojumus (`/admin`) | nē | nē | nē | jā | DB 116, e2e `moderesana.spec.ts` |
| Apstiprināt projektu un dot XP | nē | nē | nē | jā | DB 33 |
| Balvas un izlozes | nē | pasūta balvu | nē | jā (datubāzē) | DB 12, 13, 14 |
| Maksājumi un rezerves kopijas (`/admin`) | nē | nē | nē | jā | DB 10, e2e `lomas.spec.ts` |
| Demo datu dzēšana | nē | nē | nē | jā | DB 35 |

## Kur administrators to dara

- **Grupas iestatījumi** `/g/<grupa>/iestatijumi`. Saite "iestatījumi" ir kanālu sarakstā, telefonā kanālu logā. To redz tikai grupas administrators un globālais administrators. Lapā ir sadaļas "Par grupu", "Biedri un kapteiņi" (klasē "Skolēni un skolotāji") ar pieteikumiem, "Ielūguma kods" un "Grupas birkas forumā".
- **Čats**: ziņas izvēlnē ar trim punktiem ir "Piespraust visiem" un "Noņemt ziņu".
- **Pasākumi** un **uzdevumi**: pogas kanālā.
- **Administrēšana** `/admin`: ziņojumi, projekti, kapteiņi jebkurā grupā, maksājumi, rezerves kopija, demo dati. Lapu redz tikai globālais administrators.

## Noteikumi, kurus pārbauda datubāze

- Grupā ne vairāk kā 5 administratori (`check_club_admins`, DB 2).
- Galvenajā grupā administrators var būt tikai globālais administrators (DB 3).
- Grupai vienmēr paliek vismaz viens administrators (`guard_member_change`, `rpc_set_club_admin`, DB 92).
- Citam administratoram lomu noņem tikai grupas dibinātājs (`clubs.created_by`) vai globālais administrators. Tā kapteinis nevar pārņemt grupu divos soļos: noņemt lomu un izņemt (migrācija v30b).
- Administratoru no grupas izņemt nevar. Vispirms viņam jānoņem loma (`rpc_remove_club_member`, migrācija v30, DB 194).
- Citu biedru izņem tikai caur `rpc_remove_club_member`. Tiešs `delete` no `club_members` der tikai savai rindai (politika `leave_club`, DB 195).
- No galvenās grupas izņemt un iziet nevar (DB 92, 194).
- Klase vienmēr ir privāta, galvenā grupa vienmēr publiska (`guard_club_kind`, `clubs_main_public`, DB 199).
- Kapteinis var mainīt tikai savas grupas nosaukumu, aprakstu, krāsu, redzamību un intereses. Adrese, veids, galvenās grupas zīme un ielūguma kods tieši nav maināmi (DB 199).
- Grupas birku nosaukumi vienā grupā ir unikāli bez lielo un mazo burtu atšķirības (`club_tags_club_name_key`, DB 196).
- Pēc ielūguma koda maiņas vecais kods vairs neder (DB 201). Izņemot biedru no privātas grupas, kods mainās pats (v30b, DB 204).
