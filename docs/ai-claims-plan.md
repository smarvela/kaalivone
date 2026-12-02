# Tekoälyväitteet

Kortin pääväite on tähän asti vaatinut, että vastaaja tuntee lakiesityksen tai avaa linkin. Tavoite on yksi selkeä suomenkielinen väite, johon Jaa tai Ei riittää, sekä 2–3 virkkeen selitys lisätiedoissa. Väitteen Jaa on sama valinta kuin eduskuntaäänestyksen Jaa. Tämä on pisteytyksen edellytys.

Sivusto ei kutsu mallia sivupyynnön aikana. `content/ai-claims.json` sisältää jokaiselle 34 äänestykselle julkaistun Grok-väitteen (`aiGenerated: true`, `reviewed: true`, `polarity: aligned`). Väite ei toista virallista nimikettä, vaan kertoo yhdellä lyhyellä virkkeellä, mitä muuttuu (esimerkiksi «Maapohjan kiinteistöveroprosentin alaraja nousee 0,93:sta 1,30:aan.»). Kortti näyttää julkaistun väitteen ja merkinnän «Tekoälyn tiivistämä». Uusi generointi jättää `reviewed` arvoon `false`, kunnes ihminen julkaisee rivin uudelleen.

## Tietovirta

1. Lähde on tarkistettu kortti `content/curated-votes.ts`: virallinen otsikko suomeksi ja ruotsiksi, Jaa- ja Ei-selitys, taustateksti, asiasanat ja eduskunta.fi-osoite. Ingest hylkää kortin, jos elävä SaliDBAanestys-otsikko ei täsmää.
2. `npm run fetch-sources` hakee jokaiselle äänestykselle virallisen lähdetekstin eduskunnan avoimesta datasta (`VaskiData`) ja tallentaa sen tiedostoon `content/bill-sources.json` (lähde-URL, asiakirjan Vaski-id, teksti ja tekstin SHA-256). Hallituksen esityksistä otetaan kohta «Esityksen pääasiallinen sisältö». Kansalaisaloite KAA 6/2023 käyttää lakivaliokunnan mietinnön LaVM 4/2025 aloitekuvausta, koska aloitteen oma teksti on vain PDF-liite. Luottamuslauseäänestys 56199 käyttää täysistunnon pöytäkirjan PTK 133/2025 Joona Räsäsen epäluottamuslauseehdotusta. Haku ei vaadi avainta, ja epäonnistunut haku säilyttää aiemman välimuistin.
3. `sourcePacket` kokoaa kortin kentät ja lähdetekstin (`sourceTextFi`). `sourceHash` on paketin SHA-256, joten lähdetekstin muutos nollaa tarkistuksen. `npm run summarize` lukee avaimen ympäristöstä tai paikallisesta `.env`-tiedostosta. Ilman avainta se päivittää vain hashit, ei lähetä pyyntöä ja poistuu virhekoodilla 1. Rivi, jolla ei ole lähdetekstiä, jätetään koskematta eikä mallia kutsuta pelkällä otsikolla.
4. Avaimella skripti kutsuu `POST https://api.x.ai/v1/chat/completions`. Malli on `XAI_MODEL` tai oletus `grok-4.7`. Pyynnössä ei ole työkaluja, joten web- tai X-haku ei käynnisty. `reasoning_effort` on `low` ja lämpötila 0.
5. Ensimmäinen kutsu palauttaa `claim`, `summary` ja `jaaSide`. Toinen kutsu saa väitteen, lähdetekstin, kysymyksen ja viralliset Jaa/Ei-kuvaukset ja palauttaa `aligned` (napaisuus), `supported` (perustuuko väite kokonaan lähdetekstiin) sekä perustelun.
6. Paikallinen tarkistus vaatii, että `jaaSide` sisältää otsikon vinoviivan vasemman puolen eikä oikeaa puolta eikä koko otsikkoa. Mallin `aligned: true`, kaikuehto ja `supported` ei-epätosi tarvitaan, jotta `polarity` on `aligned`. Muuten `mismatch`, ja `polarityNote` kertoo syyn. `mismatch` ei tarkoita aina väärää väitettä: usein väite vain jättää rajauksen pois, ja ihminen päättää.
7. Skripti kirjoittaa `content/ai-claims.json`. `reviewed` jää aina `false`. Ihmisen aiemmin julkaisemaa riviä ei kirjoiteta yli, jos hash ei ole muuttunut.
8. `getDataset` liittää JSON-rivit äänestyksiin lukuhetkellä, sekä snapshotista että Postgresista. Äänestysdataa ei haeta mallilla. Tuotantonext ei lue `XAI_API_KEY`-muuttujaa.

## Kehote

Generointi, suomeksi ja sitovasti:

- Käytä vain lähdepakettia ja sen virallista lähdetekstiä. Älä keksi vaikutuksia, lukuja tai taustaa.
- `claim` on yksi lyhyt (tavoite alle 120, enintään 160 merkkiä) konkreettinen virke, joka kertoo mitä muuttuu. Ei pelkkää nimikettä eikä muotoa «esitys hyväksytään».
- Älä käytä verkkohakua tai muistitietoa lakiesityksen sisällöstä.
- Jaa väitteeseen tarkoittaa eduskunnan Jaa-ääntä. Otsikossa vinoviivan vasen puoli on Jaa.
- `claim` on yksi neutraali virke. `summary` on 2–3 virkettä. `jaaSide` toistaa Jaa-vaihtoehdon sanat.

Napaisuuden tarkistus on erillinen kutsu. `aligned` on true vain, jos Jaa väitteeseen on virallinen Jaa eikä virallinen Ei. Monitulkintainen tai käänteinen väite on false.

## Julkaisu

Ihminen lukee rivin, virallisen otsikon ja eduskunta.fi-sivun. Jos Jaa-suunta on oikein, hän asettaa `reviewed: true`. Vasta sitten `visibleCopy` näyttää väitteen ja merkinnän «Tekoälyn tiivistämä» sekä linkin viralliseen äänestykseen. Nykyisessä tiedostossa kaikki 34 riviä on julkaistu. `polarity: mismatch` tai tyhjä claim jää ihmisen kysymyksen taakse. Jos lähdepaketin hash muuttuu, julkaisu palautuu `reviewed: false`.

## Kustannus

Hinnat on luettu xAI:n mallisivulta (grok-4.7, alle 200 000 tokenin kehote): syöte 2 USD / 1M tokenia, tuloste 6 USD / 1M tokenia. 34 äänestystä kertaa kaksi kutsua. Lähdetekstin kanssa yksi koko ajo kului noin 186 000 syöte- ja 9 000 tulostetokenia (päättelytokenit noin 61 000 mukana tulosteessa tai niiden lisäksi), eli noin 0,43 USD listahinnoilla. `summarize` tulostaa tokenit ja arvioidun hinnan ajon lopussa ja pysähtyy, jos arvio ylittää `XAI_BUDGET_USD`-rajan (oletus 4,5 USD). Tämä on arvio, ei lasku.

## Kun avain on olemassa

Paikallinen ajo on se, joka jää git-historiaan:

```bash
# .env, ei commitoitava
XAI_API_KEY=...
XAI_MODEL=grok-4.7   # valinnainen, oletus on grok-4.7
XAI_BUDGET_USD=4.5   # valinnainen kustannuskatto

npm run fetch-sources   # vain kun lähdetekstit halutaan päivittää
npm run summarize
```

Tarkista `content/ai-claims.json`. Julkaise rivi vain asettamalla `reviewed: true`, kun Jaa-suunta on tarkistettu lähdettä vasten. Commitoi tiedosto. Deploy lukee sen ilman uutta avainta.

Railway:

- Käynnissä oleva palvelu ei tarvitse `XAI_API_KEY`-muuttujaa. Sivusto toimii ilman sitä.
- Avainta ei kannata jättää palvelun muuttujiin, ellei tiivistelmiä ajeta one-off-shellissä. Silloinkin tulostiedosto jää kontin levyyn, eikä se päivity repositorioon itsestään.
- Jos one-offia silti käytetään: aseta palveluun `XAI_API_KEY` ja halutessa `XAI_MODEL`, aja `npm run summarize`, kopioi `content/ai-claims.json` ulos ja tee tarkistus sekä commit omalla koneella. Poista avain palvelusta ajon jälkeen, jos sitä ei tarvita uudelleen.

## Käyttöliittymä

Päänäkymä on väite ja suuret Jaa / Ei -painikkeet. Ohita on hillitty. Yksi valinta tallentaa vastauksen ja siirtyy seuraavaan korttiin. Viimeinen valinta avaa tulokset. Tärkeä, ratkaiseva, päivämäärä, linkit ja selitys ovat kohdassa Lisätietoja. Aiemmat localStorage-vastaukset ja jakolinkin hash toimivat ennallaan. Aloita alusta, näppäimet, teemat ja kävijäbeacon säilyvät.
