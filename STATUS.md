# Status – olstad-digital-web

Sist oppdatert: 2026-12-01

## Road to Nordkapp: kort på forsiden (grenen feat/road-to-nordkapp-home-card, venter på Marco)
- Tredje kort etter PlanTravel og Saldo Pocket (data/apps.json `home`, order 3). Samme komponent og stil som de andre.
- Bilde: spillskjermen fra det godkjente butikkbildet 1.1 (iPhone 6,9, en, «01 - Finnmark») uten overskrift, i en liggende
  telefonramme (scripts/home-image-landscape.py, krever Pillow) → apps/road-to-nordkapp/home.webp (22 kB). Ikon fra Google Play 512.
- Setningen er spillets egen Google Play-kortbeskrivelse (docs/butikk/<språk>.json), kopiert av `npm run sync:road-to-nordkapp`.
- Følger med fra den felles koden: butikkmerker på Road to Nordkapps support-side, og et kort på /admin («Ingen data ennå»).
- Venter på Marco: test i forhåndsvisningen og ja før merge og publisering.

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
