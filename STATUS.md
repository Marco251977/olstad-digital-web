# Status – olstad-digital-web

Sist oppdatert: 2026-11-30

## Road to Nordkapp 1.1: Polar Playground på personvernsiden (gren feat/road-to-nordkapp-1.1-privacy, ikke merget, ikke pushet)
- 5 nye avsnitt + «Kort fortalt» på 18 språk, fra spillets personvern-grunnlag.md (1.1). Dato 30.11.
- Knappenavn (pg*) fra spillets i18n/playground/*.po: sync-road-to-nordkapp leser main, ellers grenen polar-playground.
- iPhone/iPad står bare i avsnittet om lokalt nettverk (testen sjekker det).
- Venter på Marco: `npm run preview` → /nb/road-to-nordkapp/privacy, så ja før merge/publisering.

## Road to Nordkapp: personvern og support (merget til main 25.11, ikke publisert)
- Faste adresser: /<språk>/road-to-nordkapp/privacy og /<språk>/road-to-nordkapp/support (uten språk: mellomvaren sender til
  brukerens språk). 18 språk, arabisk RTL. Med i oversikten /<språk>/privacy. Ikke på forsiden eller i admin (appen har ingen `home`).
- Tekster: i18n/apps/road-to-nordkapp/<språk>.json, fra spillets utkast (docs/lansering/personvern.md). Spillets menynavn hentes fra
  spillets .po-filer: `npm run sync:road-to-nordkapp` → data/road-to-nordkapp-labels.json (`check` stopper når de avviker).
- Ansvarlig «Nordic Digital Apps AS (Olstad Digital)» (data/apps.json `publisher`); org.nr., adresse og e-post
  (kontakt@nordicdigitalapp.no) fra data/company.json – samme som Saldo Pocket, forsiden og bunnteksten, én adresse på hele nettsiden.
- Runde 2 (Marco 25.11): poeng og beste tider i stedet for mynter, spillets egen ID (rtn_), hva RevenueCat bruker teknisk info til,
  «ingen analyse av hvordan du spiller», samme innhold på alle 18 språk.
- Venter på Marco: test i forhåndsvisningen (`npm run preview`) og ja før merge. Ingen push, merge eller publisering før det.
