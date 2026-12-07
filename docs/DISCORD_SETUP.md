# Kas Adrianam jāizdara pašam (ap 10 minūtēm)

Šīs vērtības var dabūt tikai konta īpašnieks. Ieliec tās `.env.local`. Būve strādā arī bez tām, tikai attiecīgā daļa paliek izslēgta.

## Supabase (30 sekundes, pirms palaišanas)
`npx supabase login` un apstiprini pārlūkā. Pēc tam Claude Code pats izveido projektu un paņem atslēgas.

## Discord (5 minūtes)
1. discord.com/developers/applications, New Application, nosaukums Vaibo.
2. OAuth2: nokopē Client ID un Client Secret. Redirect: `https://<projekta-ref>.supabase.co/auth/v1/callback` (ref ir PROGRESS.md).
3. Bot: Reset Token, nokopē. Ieslēdz Server Members Intent.
4. Izveido serveri "Vaibo". OAuth2 URL Generator: scope `bot`, tiesības Manage Roles un Create Instant Invite. Atver saiti un pievieno botu serverim. Bota lomu pavelc virs grupu lomām.
5. Servera iestatījumos ieslēdz Developer Mode, labais klikšķis uz servera, Copy Server ID.
6. Kanālā #vaibo-jaunumi: Integrations, Webhooks, New Webhook, Copy URL.
`.env.local`: DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, DISCORD_BOT_TOKEN, DISCORD_GUILD_ID, DISCORD_WEBHOOK_URL.

## GitHub un Google ienākšana (pa 3 minūtēm)
- GitHub: Settings, Developer settings, OAuth Apps, New. Callback tas pats Supabase URL. GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET.
- Google: console.cloud.google.com, APIs and Services, Credentials, OAuth client ID (Web). Tas pats callback. GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.

## Stripe
Ja `stripe login` ir derīgs, Claude Code pats izveido testa produktu. Ja nav: `stripe login`.
