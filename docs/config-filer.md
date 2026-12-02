# Innstillingsfiler for appene (/config)

Statiske JSON-filer som appene henter fra nettsiden. Ingen side rundt, ingen sporing, cookies eller analyse,
ikke i søkemotorer (`X-Robots-Tag: noindex`) og ikke i noe sitemap.

| Fil i repoet | Adresse | Brukes av |
|---|---|---|
| `config/road-to-nordkapp.json` | https://www.nordicdigitalapp.com/config/road-to-nordkapp.json | Road to Nordkapp (butikkversjonen) |
| `config/road-to-nordkapp-test.json` | https://www.nordicdigitalapp.com/config/road-to-nordkapp-test.json | Road to Nordkapp (testbygg) |

**Bruk www-adressen i appen.** `nordicdigitalapp.com` uten www svarer med en omdirigering (308) til www
(domeneoppsettet i Vercel), så appen sparer ett ekstra kall og er ikke avhengig av at den følger omdirigeringer.

## Innholdet

Feltene og hva de betyr, dokumenteres av spillet i spill-repoet (road-to-nordkapp), ikke her. Nettsiden finner ikke
opp felt selv. `schema` er formatversjonen; testen her sjekker bare at filen er gyldig JSON med et `schema`-tall.

## Endre og publisere

1. Lag en gren: `git checkout -b config/road-to-nordkapp-<hva>`.
2. Endre **test-filen først** (`config/road-to-nordkapp-test.json`), med felt slik spill-repoet beskriver dem.
3. Sjekk: `npm run check` (gyldig JSON, headere, ingen omdirigering).
4. Lokalt: `npm run preview`, så `curl -i http://localhost:4173/config/road-to-nordkapp-test.json`
   (forhåndsvisningen sender de samme headerne som `vercel.json`).
5. Push grenen (gir en forhåndsversjon på Vercel), merge til main etter Marcos ja. Merge går rett i produksjon.
6. Test i et testbygg av spillet. Når det virker, gjør samme endring i `config/road-to-nordkapp.json`, og gjenta 3–5.

Headerne står i `vercel.json` (`/config/(.*)`): `Content-Type: application/json`, `Cache-Control: public, max-age=300`
og `X-Robots-Tag: noindex`. Vercel tømmer sin egen cache ved hver publisering, så en endring når appene senest
5 minutter etter publisering (nettleser- og appcache). Testen `test/config.test.mjs` stopper bygget om noe av dette
endres.

Nye filer for andre apper: legg `config/<app>.json` (+ `-test.json`) og en rad i tabellen over. Headerne gjelder
automatisk.
