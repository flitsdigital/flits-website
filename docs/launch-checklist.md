# Livegang flitsdigital.nl

Stand van 2026-12-05. Wat er nog moet gebeuren voordat de nieuwe site Webflow vervangt.

## Al gedaan

- Formulier: `N8N_FORM_SECRET` staat in Vercel. De n8n-webhook weigert alles zonder die secret (401). Zie [contact-form-n8n.md](contact-form-n8n.md).
- JSON-LD op elke geïndexeerde pagina (`src/lib/schema.ts`).
- Meta descriptions voor de juridische pagina's.
- Spel- en schrijffouten verbeterd.
- `/api/feedback` werkt alleen als de feedbackknop aanstaat.
- Opgeruimd: 49 gemergede branches, oude worktrees, PR #2, testissue #54, ongebruikte logo's en oude plannen.

## Teksten: jullie beslissing

### Blokkeert de livegang

- [ ] **Over ons:** dezelfde placeholderalinea ("Je concurreert niet met die ene zaak verderop…") staat er drie keer. Het gaat om de `lorem`-tekst in `src/pages/over-ons.astro`, op drie plekken: TextBlock, StatsPanel en TeamSection.
- [ ] **Social media-pagina** (`src/content/services/social-media.yaml`):
  - De intro en twee leads gaan over websites.
  - De placeholderalinea staat er nog een keer.
  - De stap "We beginnen met een ontwerp voor jouw website" past niet bij social media.
- [ ] **Website-pagina** (`website-laten-maken.yaml`):
  - Dezelfde lead staat er drie keer.
  - Drie featurekaarten zijn dubbel.
  - De knop "Meer lezen over webshops" gaat naar /contact.
- [ ] **Draftcases die wel als kaart op /projecten staan:**
  - De Koffiekoets heeft dezelfde kaarttitel als PremiumCars, en verzonnen cijfers.
  - Starcars 2026 heeft een placeholderdatum en mist nog de feiten (PR #48).
  - Kiezen: afmaken, of de kaart verbergen tot de case af is.

### Graag voor de livegang

- [ ] **Claims onderbouwen of afzwakken:**
  - Frank van der Laan: "350.000 views". Er is geen resultatensectie die dat laat zien.
  - Plus Odoorn: "hoofdkantoor gemiddeld 2 likes".
  - Starcars: "grootste Mercedes-meeting van Nederland".
  - De 30 Google-reviews worden ook als "30+ tevreden opdrachtgevers" gebruikt.
- [ ] **Eén schrijfwijze per klant:**
  - Kaasloods28 of Kaasloods 28. De klant schrijft zelf "Kaasloods 28".
  - JH Automotive of JHL Automotive.
  - Oldenziel Koelen en Verwarmen of Oldenziel Airco Service.
- [ ] **Kaasloods28:** de zin "Over drie maanden vullen we deze case aan" is verlopen.
- [ ] **Paginatitels:** die van 7 van de 9 cases zijn langer dan 60 tekens. Google kort ze dan af.
- [ ] **Privacybeleid:**
  - Vercel Web Analytics noemen.
  - De verwerkers van het formulier noemen: n8n, Resend en Impact.
- [ ] **Algemene voorwaarden:**
  - Een datum "Laatst bijgewerkt" toevoegen.
  - Klopt het dat Flits eigenaar blijft van alle content, ook van de websites en logo's van klanten?
- [ ] **Reviews:** citaten van klanten met tikfouten ("opzoek", "onder gebracht", "samen werking"). Wel of niet verbeteren?

## Bij de overstap (Hostnet, Vercel en n8n)

1. [ ] In Vercel (`flits-website`): `www.flitsdigital.nl` toevoegen als hoofddomein, en `flitsdigital.nl` als 301 daarheen (zoals nu bij Webflow).
2. [ ] DNS bij Hostnet:
   - `A @ 76.76.21.21`
   - `CNAME www cname.vercel-dns.com`
   - Laat de MX-, SPF- en DKIM-records van M365 en Resend staan.
3. [ ] De Vercel-env vars voor Production aanpassen:
   - `PUBLIC_FEEDBACK` verwijderen.
   - `GITHUB_FEEDBACK_TOKEN` verwijderen.
   - `SITE_URL=https://www.flitsdigital.nl` zetten.
   - `PSI_API_KEY` zetten (een gratis Google-sleutel).
   - Daarna opnieuw deployen.
4. [ ] Vercel Web Analytics aanzetten in het dashboard.
5. [ ] Eén echte formulierinzending testen. Komen de mail naar info@, de bevestiging naar de lead en de lead in Impact alle drie aan?
6. [ ] In n8n de error workflow `5hrXRsNks0QxDFUe` koppelen aan "Flits Digital — Contactformulier". Dat kan alleen in de UI; zet de workflow eerst open voor MCP.
7. [ ] Search Console:
   - Het domein verifiëren.
   - `https://www.flitsdigital.nl/sitemap-index.xml` indienen.
   - Een paar oude URL's laten controleren (`/cases`, `/case/groenmaat`).
8. [ ] Het websiteadres in het Google-bedrijfsprofiel nakijken.
9. [ ] Pas na een week zonder problemen het Webflow-hostingabonnement opzeggen.

## Ook nog

- De Cloudflare Workers Builds-koppeling (`flits-website`) faalt bij elke PR. Het was een test (`test/cloudflare`). Ontkoppel die repo in Cloudflare.
- Nog niet gemerged: de branches `case/frank-van-der-laan`, `feature/review-fixes` (bij gesloten PR #2) en `test/*`. Die heb ik laten staan.
- Bij de beschrijvingen van de cases staat nu "Klant: introtitel.". Eigen teksten van 120–155 tekens per case zouden beter zijn.
