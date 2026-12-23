# Status – olstad-digital-web

Sist oppdatert: 2026-12-23

## Ny logo Nordic Digital Apps (Marco sa ja 23.12: merget og publisert)
- Favicon (svg + ico 16/32/48), apple-touch-icon 180, manifest med 192/512 (any + maskable), og:image 1200×630 på alle sider
  med adresse. Alt laget fra assets/brand/logo-icon.svg av scripts/brand.mjs (byggevakten stopper utdaterte filer).
- Toppmenyen på alle sider og 18 språk: merket (lys fil i lys modus, mørk fil i mørk) foran «Nordic Digital Apps» (brandName
  i data/company.json), 30 px, lenke til forsiden på samme språk. Arabisk: merket står først i lesretningen (til høyre).
- Forsideteksten (hero.body, også meta/og:description) sier «Vi lager enkle apper …» på 18 språk (AI-oversatt, korrektur ønskes).
- Uendret etter Marcos valg: firmanavnet «Olstad Digital» i bunntekst, sidetitler og personvernerklæringene.
- Gamle logo-horizontal.svg, logo-stacked.svg og assets/logo-horizontal-dark.svg brukes ikke lenger, men er beholdt.
- Test: test/brand.test.mjs.

## /admin: unike sidevisninger + abonnementsregelen på appens egen side (Marco sa ja 23.12: merget og publisert)
- /admin, App Store-analyse: «Sidevisninger (unike enheter)» (page_views_unique fra Saldos stats-summary, 23.12) først,
  «Sidevisninger (alle visninger)» under. null = «–». Ny forklaring under tabellen (summering per dag og land, Apples
  personvernterskel). Sjekket mot ekte tall: Road to Nordkapp siste 30 dager 101 unike / 152 alle.
- /admin/<app>: abonnementsflagget fra Saldos /apps (lib/overview.js subscriptionsOf, lagt på revenue.subscriptions i
  api/admin.js). false = ingen tabeller med abonnementer, prøveperioder og MRR, og ingen «Status <dato>». Ukjent = som før.
  «Nye kunder» forklart (stats.newCustomersNote, 18 språk). Korrektur ønskes for alle språk utenom nb/en (AI-oversatt).
- (23.12, runde 2) /admin/<app>: «Oppsigelser» skjules uten abonnement; kurslinja og «ca.»-kolonnene skjules når
  inntekten allerede er i NOK (ingen omregning); App Store «Visninger av butikksiden (unike enheter)» + «(alle visninger)»
  per uke/dag/måned og per land, med stats.pageViewsNote (18 språk, AI-oversatt, korrektur ønskes).

## /admin: tallene som i butikkene (Marco sa ja 23.12: merget og publisert)
- RevenueCat «Nye kunder i perioden»: tallet er riktig og fullt (RevenueCats chart customers_new har ingen sider; RevenueCat
  sier selv 100 for Road to Nordkapp 27.11–23.12: Android 63, iOS 37). En «kunde» er en app-ID sett første gang, også uten
  kjøp. Siden viser nå en kort forklaring under tallet og en lengre under kortene.
- Sidevisninger: App Store = Apples «Counts» (alle visninger), ikke unike enheter; Google = «Store listing visitors» lagt
  sammen per dag. Siden skriver nå målet under tabellen, og kolonnene viser t.o.m.-dato per butikk. Unike enheter krever
  endring i Saldos stats-fetch (prompt til Saldo-agenten 23.12).
- Prøveperioder, abonnementer og MRR (og snapshot-linja) skjules når /apps sier subscriptions: false.
- Kortene: «Siste dag butikken har levert tall for: App Store <dato>, Google Play <dato>» (per butikk).
- Utenfor runden: /admin/<app> (assets/admin-stats.js, 18 språk) viser fortsatt MRR-tabell og «Nye kunder» uten forklaring.

## /admin «Status per kilde»: «Ingen tall ennå» i stedet for OK (Marco sa ja 04.12: merget og publisert)
- Hentet uten feil og en dag med tall (sources.<kilde>.lastDay) → «OK». Hentet uten feil, men lastDay null → «Ingen tall ennå»
  i dempet farge (--muted, samme som «Ikke hentet ennå»). Feil → som før. Gjelder alle kilder og apper, også den utledede visningen.
- Tekstnøkkel sources.empty i i18n/admin/nb.json. Test: «status per source …» i test/admin-overview.test.mjs.
- Sjekket lokalt mot ekte tall 04.12: Saldo Pocket, App Store (analyse) = «Ingen tall ennå».

## /admin: statistikksiden med kort for hver app (Marco sa ja 04.12: merget og publisert)
- /admin (samme adresse, samme innlogging) viser en rad med ett kort per app (nedlastinger siste 7 dager med pil mot de
  7 før, aktive enheter Android, inntekt denne måneden i NOK) og detaljene for valgt app under. Valgt app og periode står i
  adressen (?app=plantravel&range=all). Raden ruller sidelengs; nye apper kommer fra applisten i dataene.
- Data: Saldos stats-summary `/apps` og `/<id>?range=30d|all` via lib/overview.js (bare på serveren, SALDO_STATS_KEY).
  Id-ene kobles til appene i data/apps.json med `home.stats.summaryId`. users: `newInPeriod` (Saldos format), `new` leses også.
  Sjekket mot ekte svar 04.12.
- PlanTravel: «Bruk i appen (fra PlanTravel-serveren)» under PlanTravel-kortet, samme visning som /admin/plantravel.
  De gamle butikktallene der beholdes inntil videre (Marco 04.12).
- Bare norsk: i18n/admin/nb.json (nøkler), innloggingen rundt er som før. Fargene til grafene: --series-1/2 i data/theme.json,
  sjekket mot 3:1 i bygget (check-contrast, `graphics`). Test: test/admin-overview.test.mjs.
- Uendret: /admin/<app> (godkjenningskøen, abonnementsvarsel, statistikk), innloggingen, de offentlige sidene.
- Lokalt: `npm run preview` → http://localhost:4173/admin med eksempeltall; `PREVIEW_ADMIN=real` + nøklene i miljøet = ekte tall.
- Spørsmål til Saldo-agenten (data, ikke nettsiden): App Store-salg for Saldo Pocket bare til 11.11; App Store-analyse «OK»
  uten dager; «siden lansering» for Saldo starter 1.11 mens applisten sier 2025-12-03; PlanTravel står uten RevenueCat.

## Road to Nordkapp: statistikk på /admin/road-to-nordkapp (Marco sa ja 03.12: merget og publisert)
- Ny kilde `road_to_nordkapp` i lib/stats.js: `${SALDO_STATS_URL}/road_to_nordkapp?includeTest=0|1`, samme nøkkel og kursomregning
  som «saldo». Blokker: period, stores, revenue, users. data/apps.json: home.stats.source = road_to_nordkapp.
- `users`: bare koden "not_applicable" slipper gjennom → kortet «Brukere» viser «Ikke relevant» (4 nye nøkler, 18 språk); null = «Ingen data ennå».
- Uten valuta (RevenueCat ikke satt opp) vises ikke «Mangler valutakurs»; grunnen «RevenueCat: Ikke satt opp» står. Saldo har alltid valuta.
- Sjekket lokalt mot ekte svar 03.12 (lys, mørk, arabisk); Saldo-siden uendret.
- Korrektur ønskes for hindi, arabisk og finsk (users, signedInUsers, notApplicable, usersNoSignIn i i18n/home).

## Road to Nordkapp: personvern for innstillingsfilen (merget og publisert 03.12, samme dag som 1.2 sendes inn)
- «Kort fortalt»: spillet sender to ting til internett (kjøpet + forespørsel etter innstillingsfilen). Nytt avsnitt
  «Innstillinger fra nettsiden vår (fra versjon 1.2)» etter «Kjøp i spillet», 18 språk. Dato 03.12.
- Spill-agenten bekreftet forespørselen: bare Host, User-Agent (RoadToNordkapp) og Accept: application/json, uten
  parametere, ID, kallenavn, språk, versjon eller spilldata.
- Overføring til USA: EUs standardavtaler (Vercels DPA). DPF er ikke nevnt (ikke bekreftet i den offisielle lista).
- Korrektur ønskes fortsatt for hindi, arabisk og finsk.

## Road to Nordkapp: innstillingsfil /config (merget og publisert 02.12)
- config/road-to-nordkapp.json og config/road-to-nordkapp-test.json, begge {"schema":1}. Feltene dokumenteres i spill-repoet.
- vercel.json `/config/(.*)`: application/json, Cache-Control public, max-age=300, X-Robots-Tag noindex. Ingen mellomvare,
  ingen omdirigering, ingen sitemap finnes. test/config.test.mjs vokter dette. Fremgangsmåte: docs/config-filer.md.
- Appen må bruke www-adressen: nordicdigitalapp.com uten www gir 308 til www (domeneoppsett i Vercel).
- `npm run preview` sender nå headerne fra vercel.json, så /config kan sjekkes med curl -I lokalt.
- Sjekket på nett 02.12: www-adressene svarer 200 direkte med riktige headere; uten www gir 308 til www.

## Road to Nordkapp: kort på forsiden (merget og publisert 01.12)
- Tredje kort etter PlanTravel og Saldo Pocket (data/apps.json `home`, order 3). Samme komponent og stil som de andre.
- Bilde: spillskjermen fra det godkjente butikkbildet 1.1 (iPhone 6,9, en, «01 - Finnmark») uten overskrift, i en liggende
  telefonramme (scripts/home-image-landscape.py, krever Pillow) → apps/road-to-nordkapp/home.webp (22 kB). Ikon fra Google Play 512.
- Setningen er spillets egen Google Play-kortbeskrivelse (docs/butikk/<språk>.json), kopiert av `npm run sync:road-to-nordkapp`.
- Følger med fra den felles koden: butikkmerker på Road to Nordkapps support-side, og et kort på /admin («Ingen data ennå»).
- Marco sa ja 01.12 (beholder butikkmerkene på support og admin-kortet): merget og publisert.

## Road to Nordkapp 1.1: Polar Playground på personvernsiden (merget og publisert 30.11)
- 5 nye avsnitt + «Kort fortalt» på 18 språk, fra spillets personvern-grunnlag.md (1.1). Dato 30.11.
- Knappenavn (pg*) fra spillets i18n/playground/*.po: sync-road-to-nordkapp leser main, ellers grenen polar-playground.
- iPhone/iPad står bare i avsnittet om lokalt nettverk (testen sjekker det).
- «Send til en venn» sender et helt løp med opptak (rettet 30.11). Marco sa ja 30.11: merget og publisert.

## Road to Nordkapp: personvern og support (publisert 25.11)
- Faste adresser: /<språk>/road-to-nordkapp/privacy og /<språk>/road-to-nordkapp/support (uten språk: mellomvaren sender til
  brukerens språk). 18 språk, arabisk RTL. Med i oversikten /<språk>/privacy. Ikke på forsiden eller i admin (appen har ingen `home`).
- Tekster: i18n/apps/road-to-nordkapp/<språk>.json, fra spillets utkast (docs/lansering/personvern.md). Spillets menynavn hentes fra
  spillets .po-filer: `npm run sync:road-to-nordkapp` → data/road-to-nordkapp-labels.json (`check` stopper når de avviker).
- Ansvarlig «Nordic Digital Apps AS (Olstad Digital)» (data/apps.json `publisher`); org.nr., adresse og e-post
  (kontakt@nordicdigitalapp.no) fra data/company.json – samme som Saldo Pocket, forsiden og bunnteksten, én adresse på hele nettsiden.
- Runde 2 (Marco 25.11): poeng og beste tider i stedet for mynter, spillets egen ID (rtn_), hva RevenueCat bruker teknisk info til,
  «ingen analyse av hvordan du spiller», samme innhold på alle 18 språk.
- Venter på Marco: test i forhåndsvisningen (`npm run preview`) og ja før merge. Ingen push, merge eller publisering før det.
