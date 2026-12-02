# Kaalivone

Tekojen vaalikone eduskuntavaaleihin **18.4.2027**. Käyttäjä vastaa, miten olisi itse äänestänyt eduskunnan täysistuntoäänestyksissä. Sovellus järjestää **istuvat kansanedustajat** sen mukaan, miten he todella äänestivät.

Kantoja ei päätellä eikä arvata. Äänet tulevat Eduskunnan avoimesta datasta (`avoindata.eduskunta.fi`, taulut `SaliDBAanestys`, `SaliDBAanestysEdustaja`, `MemberOfParliament` ja `SeatingOfParliament`). Kortin kysymys ja Jaa/Ei-selitys on tarkistettu sisältö repositoriossa (`content/curated-votes.ts`). Ingest keskeytyy, jos elävän rajapinnan otsikko ei täsmää tarkistettuun otsikkoon.

Aineisto on **CC Nimeä 4.0**. Lähde on ilmoitettava. Sovellus näyttää maininnan: «Lähde: Eduskunta, avoin data (CC Nimeä 4.0).»

## Mitä käyttäjä tekee

1. Etusivu
2. Yksi äänestyskortti kerrallaan: Jaa, Ei tai Ohita, sekä valinnainen tärkeä (paino 2×) tai ratkaiseva merkintä
3. Tulos: järjestys, kattavuus, poissuljetut ja äänestyskohtainen vertailu
4. Menetelmä ja Lähteet

Vastaukset pysyvät selaimessa (`localStorage`). Niitä ei lähetetä palvelimelle. Jakolinkki kirjoittaa vastaukset vain osoitteen hajautusosaan (`#`), jota selain ei lähetä palvelimelle, eikä jaettu linkki korvaa selaimeen tallennettuja vastauksia ilman erillistä vahvistusta. Äänestysnäkymässä ja tulossivulla painike **Aloita alusta** tyhjentää tallennetut vastaukset, tärkeät ja ratkaisevat merkinnät sekä osoitteen hajautusosan ja palaa ensimmäiseen korttiin. Väriteema on oletuksena tumma. Otsikon painike vaihtaa vaaleaan, ja valinta säilyy avaimessa `kaalivone.theme`.

Äänestyskortin pääväite on ihmisen tarkistama kysymys. Tekoälytiivistelmät syntyvät erillisellä komennolla `npm run summarize` (xAI, malli `XAI_MODEL`, oletus `grok-4.7`) ja tallentuvat tiedostoon `content/ai-claims.json`. Sivupyyntö ei kutsu rajapintaa. Tyhjä tai tarkistamaton tiivistelmä ei korvaa ihmisen kysymystä. Julkaisu vaatii, että ihminen tarkistaa Jaa-suunnan ja asettaa riville `reviewed: true`. Suunnitelma ja komennot ovat tiedostossa `docs/ai-claims-plan.md`.

Kävijätilasto on oma ja evästeetön. Selain lähettää `navigator.sendBeacon`-kutsulla polun, viittaajan verkkotunnuksen, utm-kentät ja suppilovaiheen. Palvelin lisää laiteluokan eikä tallenna selainta, ip-osoitetta, vastauksia eikä hajautusosaa. Kävijätiiviste suolataan UTC-vuorokaudeksi. Ilman `DATABASE_URL`-muuttujaa laskuri ei tee mitään. Sivu `/tilastot` vastaa 404, ellei `STATS_TOKEN` täsmää kyselyparametriin `token` tai Basic-autentikoinnin salasanaan. Basic-autentikointi pitää salaisuuden poissa osoitteesta. Kyselyparametri näkyy selaimen osoitteessa, joten sitä ei kannata jakaa.

Ruotsinkielinen käyttöliittymä voidaan lisätä myöhemmin: merkkijonot ovat tiedostossa `src/i18n/fi.ts` ja tyyppi on `Messages`.

## Vaatimukset

- Node.js 22
- PostgreSQL ja `DATABASE_URL`

## Paikallinen käynnistys

```bash
cp .env.example .env
# muokkaa DATABASE_URL
npm ci
npx prisma migrate deploy
npm run ingest
npm run dev
```

Sovellus: [http://localhost:3000](http://localhost:3000). Terveystarkistus: `/api/health`.

`npm run ingest` hakee istuvat edustajat ja tarkistetut äänestykset, kirjoittaa ne tietokantaan idempotentisti ja päivittää tiedoston `data/snapshot.json`. Tietokanta on lähde, kun `DATABASE_URL` on asetettu ja ingest on ajettu. Muuten käyttöliittymä lukee snapshotin.

## Tarkistukset

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Vertailun yksikkötestit ovat tiedostossa `src/lib/matching.test.ts`.

## Railway

Repositoriossa on `Dockerfile` ja `railway.toml`.

1. Luo Railway-projekti ja PostgreSQL.
2. Aseta palvelun muuttuja `DATABASE_URL` (Railway täyttää sen, jos tietokanta on linkitetty) ja `STATS_TOKEN` (satunnainen salaisuus tilastosivulle). `XAI_API_KEY` ei ole tarpeen käynnissä olevalle sivustolle.
3. Deploy käyttää Dockerfilea. Image kopioi `prisma/` ennen `npm ci` -ajoa, koska `postinstall` kutsuu `prisma generate`.
4. Käynnistys ajaa `prisma migrate deploy` ja sen jälkeen `next start`. Terveystarkistus on `GET /api/health`.
5. Aja ingest kerran deployin jälkeen Railwayn shellissä tai one-off-komennolla: `npm run ingest`.

Tuotantoimage sisältää `scripts/`, `content/`, `src/` ja build-vaiheen `node_modules`-hakemiston (mukana `tsx` ja Prisma). Komento lukee `DATABASE_URL`:n, hakee istuvat edustajat ja tarkistetut äänestykset ja on idempotentti. Ingestiä ei ajeta käynnistyksessä: se kutsuu elävää rajapintaa ja kestää pidempään kuin terveystarkistus. Ilman ingest-ajoa palvelu näyttää repositorioon tallennetun snapshotin.

## Aineiston rajaus

Mukana on nykyisen vaalikauden 2023–2027 täysistuntoäänestyksiä, joiden Jaa/Ei on tarkistettu virallisesta otsikosta. Pois jätetyt kohteet ja syyt ovat sivulla Lähteet sekä tiedostossa `content/exclusions.ts`. Edustajien muotokuvia ei näytetä, koska kuvatiedostoille ei ole tarkistettu erillistä lisenssiä.
