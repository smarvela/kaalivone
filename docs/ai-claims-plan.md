# Tekoälyväitteet

Kortin pääväite on tähän asti vaatinut, että vastaaja tuntee lakiesityksen tai avaa linkin. Tavoite on yksi selkeä suomenkielinen väite, johon Jaa tai Ei riittää, sekä 2–3 virkkeen selitys lisätiedoissa. Väitteen Jaa on sama valinta kuin eduskuntaäänestyksen Jaa. Tämä on pisteytyksen edellytys.

Sivusto ei kutsu mallia sivupyynnön aikana. Avainta `XAI_API_KEY` ei vielä ole, joten `content/ai-claims.json` sisältää jokaiselle 34 äänestykselle tyhjän luonnoksen (`aiGenerated: true`, `reviewed: false`, tyhjä `claim` ja `summary`). Tyhjää tekstiä ei ole keksitty käsin mallin tulokseksi. Kunnes ihminen merkitsee rivin tarkistetuksi, kortti näyttää nykyisen ihmisen kirjoittaman kysymyksen.

## Tietovirta

1. Lähde on tarkistettu kortti `content/curated-votes.ts`: virallinen otsikko suomeksi ja ruotsiksi, Jaa- ja Ei-selitys, taustateksti, asiasanat ja eduskunta.fi-osoite. Ingest hylkää kortin, jos elävä SaliDBAanestys-otsikko ei täsmää.
2. `sourcePacket` kokoaa nämä kentät. `sourceHash` on paketin SHA-256. Hash on jo täytetty tyhjiin riveihin, jotta myöhempi ajo huomaa lähteen muutoksen.
3. `npm run summarize` lukee avaimen ympäristöstä tai paikallisesta `.env`-tiedostosta. Ilman avainta se päivittää vain hashit, ei lähetä pyyntöä ja poistuu virhekoodilla 1.
4. Avaimella skripti kutsuu `POST https://api.x.ai/v1/chat/completions`. Malli on `XAI_MODEL` tai oletus `grok-4.7`. Pyynnössä ei ole työkaluja, joten web- tai X-haku ei käynnisty. `reasoning_effort` on `low` ja lämpötila 0.
5. Ensimmäinen kutsu palauttaa `claim`, `summary` ja `jaaSide`. Toinen kutsu saa väitteen ja viralliset Jaa/Ei-kuvaukset ja palauttaa `aligned` sekä perustelun.
6. Paikallinen tarkistus vaatii, että `jaaSide` sisältää otsikon vinoviivan vasemman puolen eikä oikeaa puolta eikä koko otsikkoa. Sekä mallin `aligned: true` että tämä kaikuehto tarvitaan, jotta `polarity` on `aligned`. Muuten `mismatch`.
7. Skripti kirjoittaa `content/ai-claims.json`. `reviewed` jää aina `false`. Ihmisen aiemmin julkaisemaa riviä ei kirjoiteta yli, jos hash ei ole muuttunut.
8. `getDataset` liittää JSON-rivit äänestyksiin lukuhetkellä, sekä snapshotista että Postgresista. Äänestysdataa ei haeta mallilla. Tuotantonext ei lue `XAI_API_KEY`-muuttujaa.

## Kehote

Generointi, suomeksi ja sitovasti:

- Käytä vain lähdepakettia. Älä keksi vaikutuksia, lukuja tai taustaa.
- Älä käytä verkkohakua tai muistitietoa lakiesityksen sisällöstä.
- Jaa väitteeseen tarkoittaa eduskunnan Jaa-ääntä. Otsikossa vinoviivan vasen puoli on Jaa.
- `claim` on yksi neutraali virke. `summary` on 2–3 virkettä. `jaaSide` toistaa Jaa-vaihtoehdon sanat.

Napaisuuden tarkistus on erillinen kutsu. `aligned` on true vain, jos Jaa väitteeseen on virallinen Jaa eikä virallinen Ei. Monitulkintainen tai käänteinen väite on false.

## Julkaisu

Ihminen lukee rivin, virallisen otsikon ja eduskunta.fi-sivun. Jos Jaa-suunta on oikein, hän asettaa `reviewed: true`. Vasta sitten `visibleCopy` näyttää väitteen ja merkinnän «Tekoälyn tiivistämä» sekä linkin viralliseen äänestykseen. `polarity: mismatch` tai tyhjä claim jää ihmisen kysymyksen taakse. Jos lähdepaketin hash muuttuu, julkaisu palautuu `reviewed: false`.

## Kustannus

Hinnat on luettu xAI:n mallisivulta (grok-4.7, alle 200 000 tokenin kehote): syöte 2 USD / 1M tokenia, tuloste 6 USD / 1M tokenia. 34 äänestystä kertaa kaksi kutsua. Arvio noin 1 500 syötetokenia ja 600 tulostetokenia kutsua kohti on noin 0,50 USD. Jos päättelytokenit kasvavat, yläarvio on noin 2 USD. Uusinnat mukaan lukien koko ajo pysyy selvästi alle 5 USD:n. Tämä on arvio, ei lasku.

## Kun avain on olemassa

Paikallinen ajo on se, joka jää git-historiaan:

```bash
# .env, ei commitoitava
XAI_API_KEY=...
XAI_MODEL=grok-4.7   # valinnainen, oletus on grok-4.7

npm run summarize
```

Tarkista `content/ai-claims.json`. Julkaise rivi vain asettamalla `reviewed: true`, kun Jaa-suunta on tarkistettu lähdettä vasten. Commitoi tiedosto. Deploy lukee sen ilman uutta avainta.

Railway:

- Käynnissä oleva palvelu ei tarvitse `XAI_API_KEY`-muuttujaa. Sivusto toimii ilman sitä.
- Avainta ei kannata jättää palvelun muuttujiin, ellei tiivistelmiä ajeta one-off-shellissä. Silloinkin tulostiedosto jää kontin levyyn, eikä se päivity repositorioon itsestään.
- Jos one-offia silti käytetään: aseta palveluun `XAI_API_KEY` ja halutessa `XAI_MODEL`, aja `npm run summarize`, kopioi `content/ai-claims.json` ulos ja tee tarkistus sekä commit omalla koneella. Poista avain palvelusta ajon jälkeen, jos sitä ei tarvita uudelleen.

## Käyttöliittymä

Päänäkymä on väite ja suuret Jaa / Ei -painikkeet. Ohita on hillitty. Yksi valinta tallentaa vastauksen ja siirtyy seuraavaan korttiin. Viimeinen valinta avaa tulokset. Tärkeä, ratkaiseva, päivämäärä, linkit ja selitys ovat kohdassa Lisätietoja. Aiemmat localStorage-vastaukset ja jakolinkin hash toimivat ennallaan. Aloita alusta, näppäimet, teemat ja kävijäbeacon säilyvät.
