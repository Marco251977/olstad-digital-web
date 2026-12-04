# olstad-digital-web

Felles regler står i ~/.claude/CLAUDE.md. Her står bare det som er særegent for nettsiden.

## Fast regel: push bare når sjekken er grønn (Marco 04.12)
- `npm run check` og `git push` kjøres alltid i samme kommando med `&&`, så push aldri skjer hvis sjekken feiler:
  `node scripts/build-pages.mjs && npm run check && git push …`. Det samme gjelder merge til main: `git merge … && npm run check && git push origin main`.
- Aldri `;` eller separate kommandoer mellom sjekk og push.

## Prosjektkunnskap
- Statiske sider generert av `scripts/build-pages.mjs` fra `data/` og `i18n/`, og committet. Etter endring: `node scripts/build-pages.mjs`, så `npm run check` (språk, kontrast, bygg-sjekk, tester).
- Server: bare `api/admin.js` (Vercel-funksjon). Nøkler bare i Vercel-miljøet; navn i `.env.example`.
- /admin: oversikt med kort per app (`assets/admin-overview.js`, data fra `lib/overview.js` = Saldos stats-summary). /admin/<app>: egen side per app med godkjenningskø og abonnementsvarsel (`assets/admin-stats.js`, `lib/stats.js`).
- Admin-tekster: `i18n/home/<språk>.json` (admin.*, 18 språk). Oversikten på /admin er bare norsk: `i18n/admin/nb.json`.
- Farger bare fra `data/theme.json` (lys + mørk). `check-contrast` stopper ved under 4.5:1 for tekst og 3:1 for grafer.
- Lokal visning: `npm run preview` (port 4173). /admin svarer lokalt med eksempeltall (`test/fixtures/overview-sample.mjs`); `PREVIEW_ADMIN=real` bruker nøklene fra miljøet.
- Fallgruve: byggevakten stopper `{{x}}` i ferdige sider. Admin-tekster får `%x%` i siden.
- Fallgruve: `node_modules` i en worktree er en symlenke, og `.gitignore` (node_modules/) dekker den ikke. Legg til filer med navn, aldri `git add -A`.
