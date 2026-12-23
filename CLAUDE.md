# olstad-digital-web

Felles regler står i ~/.claude/CLAUDE.md. Her står bare det som er særegent for nettsiden.

## Prosjektkunnskap
- Statiske sider generert av `scripts/build-pages.mjs` fra `data/` og `i18n/`, og committet. Etter endring: `node scripts/build-pages.mjs`, så `npm run check` (språk, kontrast, bygg-sjekk, tester).
- Server: bare `api/admin.js` (Vercel-funksjon). Nøkler bare i Vercel-miljøet; navn i `.env.example`.
- /admin: oversikt med kort per app (`assets/admin-overview.js`, data fra `lib/overview.js` = Saldos stats-summary). /admin/<app>: egen side per app med godkjenningskø og abonnementsvarsel (`assets/admin-stats.js`, `lib/stats.js`).
- Admin-tekster: `i18n/home/<språk>.json` (admin.*, 18 språk). Oversikten på /admin er bare norsk: `i18n/admin/nb.json`.
- Farger bare fra `data/theme.json` (lys + mørk). `check-contrast` stopper ved under 4.5:1 for tekst og 3:1 for grafer.
- Lokal visning: `npm run preview` (port 4173). /admin svarer lokalt med eksempeltall (`test/fixtures/overview-sample.mjs`); `PREVIEW_ADMIN=real` bruker nøklene fra miljøet.
- Fallgruve: byggevakten stopper `{{x}}` i ferdige sider. Admin-tekster får `%x%` i siden.
- Logo (Nordic Digital Apps, 23.12): kilden er `assets/brand/logo-icon.svg` + `logo-mark-light/-dark.svg`. `scripts/brand.mjs` tegner favicon.ico, apple-touch-icon, icon-192/512, og-image og site.webmanifest via build-pages (ingen bildeverktøy; bare bakgrunn, linjer og sirkler i ikonet). Navnet i toppmenyen: `brandName` i `data/company.json`; `name` (Olstad Digital) er fortsatt firmanavnet i bunntekst, titler og personvern.
- Fallgruve: `node_modules` i en worktree er en symlenke, og `.gitignore` (node_modules/) dekker den ikke. Legg til filer med navn, aldri `git add -A`.
