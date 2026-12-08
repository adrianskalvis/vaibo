# Google ienākšana un Classroom imports: kas jāizdara Adrianam

Nosaukumi Google konsolē mēdz mainīties. Ja kāds solis izskatās citādi, meklē to pašu vārdu konsoles meklētājā.

1. Atver `https://console.cloud.google.com`, augšā izvēlies "New project", nosaukums `Vaibo`.
2. Izvēlnē "APIs & Services", "Library" atrodi "Google Classroom API" un nospied "Enable".
3. Atver `https://console.cloud.google.com/auth/overview` (Google Auth Platform) un nospied "Get started". App name `Vaibo`, atbalsta e-pasts tavs, Audience "External".
4. Sadaļā "Audience" pie "Test users" pievieno savu e-pastu un skolotāja e-pastu. Testa režīmā ienākt var tikai šie konti.
5. Sadaļā "Data Access" pievieno tvērumus: `openid`, `email`, `profile`, `https://www.googleapis.com/auth/classroom.courses.readonly`, `https://www.googleapis.com/auth/classroom.coursework.students.readonly`, `https://www.googleapis.com/auth/classroom.coursework.me.readonly`.
6. Sadaļā "Clients" nospied "Create client", tips "Web application". "Authorized JavaScript origins": `http://localhost:3000`. "Authorized redirect URIs": `https://elsqsvmolqmyyruogkau.supabase.co/auth/v1/callback`. Nokopē Client ID un Client secret.
7. Atver `https://supabase.com/dashboard/project/elsqsvmolqmyyruogkau/auth/providers`, rindā Google ieslēdz slēdzi, ielīmē abas vērtības, Save.
8. Lietotnē `/ienakt` poga Google vairs nerāda "drīz". Klases grupā skolotājam parādās "Piesaistīt Google Classroom".

## Ko zināt
- Skolas Google konts var neļaut svešai lietotnei lasīt Classroom, to izlemj skolas administrators. Vispirms izmēģini ar privātu Gmail kontu un paša izveidotu Classroom kursu.
- Testa režīmā Google piekļuve var beigties pēc dažām dienām, tad Classroom jāpiesaista vēlreiz.
- Publiskai lietošanai ar Classroom tvērumiem Google prasa lietotnes pārbaudi. Skolas darbam pietiek ar testa režīmu.
- Client secret ielīmē tikai Supabase lapā. Failos un čatā to neliec.

## Stāvoklis 08.12. 18:00
- Adriana Google konts ir Google Cloud ekspress režīmā, un 90 dienu izmēģinājums ir beidzies. Konsole katru lapu pāradresē uz "Upgrade account", tāpēc 1. solis nav izdarāms.
- Ceļš A: "Upgrade account" ar maksājuma datiem. To dara tikai Adrians pats.
- Ceļš B: cits Google konts bez ekspress režīma, kurā izveido projektu `Vaibo`.
- Līdz tam Classroom imports strādā tikai ar maketa atbildēm un poga rāda "drīz".

## Stāvoklis 08.12. 18:35
- Ekspress režīms apiets caur Firebase: projekts `Vaibo`, ID `vaibo-751aa` (Analytics un Gemini izslēgti).
- Izdarīts: Classroom API ieslēgts, Google Auth Platform izveidots (External, Testing), testa lietotājs adrians.kalvis2008@gmail.com, 6 tvērumi (openid, userinfo.email, userinfo.profile, classroom.courses.readonly, classroom.student-submissions.students.readonly, classroom.student-submissions.me.readonly), OAuth klients "Vaibo Supabase" ar origin `http://localhost:3000` un Supabase callback adresi.
- Konsole Classroom tvērumus rāda ar nosaukumu `classroom.student-submissions.*`. Kodā prasi tieši tos tvērumus, kas redzami lapā Data access.
- Atlicis Adrianam: Client ID un Client secret ielīmēt Supabase lapā pie Google un nospiest Save.

## Stāvoklis 08.12. 18:30
- Supabase lapā Google ir "Enabled" (Adrians ielīmēja Client ID un Client secret). GitHub un Discord arī ir "Enabled".
- Vēl nav pārbaudīts ar īstu ienākšanu. Adrians pārbauda pats: `/ienakt`, poga Google, konts adrians.kalvis2008@gmail.com.
- Testa režīmā Google rāda brīdinājumu par nepārbaudītu lietotni, tas ir gaidāms.
