# Status – olstad-digital-web

Sist oppdatert: 2026-12-03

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
