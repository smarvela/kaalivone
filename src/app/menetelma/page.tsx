import { getMessages } from "@/i18n";
import { IMPORTANT_WEIGHT, LOW_COVERAGE_RATIO, NORMAL_WEIGHT } from "@/lib/matching";

export default function MethodPage() {
  const t = getMessages();
  return (
    <article className="mx-auto max-w-page">
      <h1 className="font-serif text-5xl">{t.method.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{t.method.intro}</p>
      <div className="mt-8 space-y-8 text-base leading-relaxed">
        <section>
          <h2 className="font-serif text-2xl">Mitä verrataan</h2>
          <p className="mt-2">
            Käyttäjä vastaa, miten olisi itse äänestänyt valituissa täysistunnon äänestyksissä: Jaa, Ei tai Ohita.
            Vertailu tehdään vain istuviin kansanedustajiin. Edustajan ääni luetaan taulusta SaliDBAanestysEdustaja — ja 23.10.2026 jälkeisissä äänestyksissä, joita ei
            vielä ole kyseisessä taulussa, eduskuntadata.fi-palvelusta täysistunnon pöytäkirjaan (VaskiData)
            täsmäytettynä. Ääntä ei päätellä puheista eikä täydennetä mallilla.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Piste</h2>
          <p className="mt-2">
            Jos sekä käyttäjä että edustaja äänestivät Jaa tai Ei, sama valinta on yhtenevyys 1 ja eri valinta 0.
            Ohitettu äänestys jää kokonaan pois. Jokaisella mukaan tulevalla äänellä on paino: tavallisesti{" "}
            {NORMAL_WEIGHT}, tärkeäksi merkittynä {IMPORTANT_WEIGHT}. Piste on painotetun yhtenevyyden osuus niistä
            painoista, joissa edustaja oli paikalla ja antoi Jaa- tai Ei-äänen. Tärkeän ja ratkaisevan merkinnän ero
            on seuraavassa kohdassa.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Poissa ja tyhjä</h2>
          <p className="mt-2">
            Poissaolo, tyhjä ääni, puuttuva rivi ja tunnistamaton merkintä eivät ole yhtenevyyttä eivätkä kuulu
            jakajaan. Ne pienentävät kattavuutta. Kattavuus on niiden vastattujen äänestysten osuus, joissa edustaja
            oli paikalla. Jos osuus on alle {Math.round(LOW_COVERAGE_RATIO * 100)} %, tulos merkitään vähäiseksi.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Tärkeä ja ratkaiseva</h2>
          <p className="mt-2">
            Äänestyskortissa voi merkitä kysymyksen tärkeäksi, ratkaisevaksi, molemmiksi tai ei kummaksikaan.
            Merkinnän voi valita ennen Jaa- tai Ei-vastausta tai muuttaa jälkeenpäin. Ohitettu äänestys ei saa
            kumpaakaan merkintää.
          </p>
          <p className="mt-2">
            Tärkeä muuttaa painoa, ratkaiseva ei. Tärkeäksi merkitty Jaa- tai Ei-ääni lasketaan pisteeseen painolla{" "}
            {IMPORTANT_WEIGHT}, merkitsemätön painolla {NORMAL_WEIGHT}. Tärkeä äänestys vaikuttaa siis kaksinkertaisesti
            sekä yhtenevyyteen että jakajaan, mutta se ei siirrä ketään pois listalta.
          </p>
          <p className="mt-2">
            Ratkaiseva merkintä ei muuta painoa. Jos edustaja äänesti ratkaisevassa äänestyksessä toisin (Jaa vastaan
            Ei), hänet näytetään tuloksissa poissuljetuissa, ja eroava äänestys nimetään. Poissaolo tai tyhjä ääni
            ratkaisevassa kohdassa ei siirrä poissuljettuihin, koska edustaja ei äänestänyt toisin. Sama äänestys voi
            olla sekä tärkeä että ratkaiseva: se painaa kaksinkertaisesti, ja eri Jaa- tai Ei-ääni siirtää edustajan
            poissuljettuihin.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Järjestys</h2>
          <p className="mt-2">
            Lista järjestetään pisteen, sitten kattavuuden, sitten läsnä olleiden äänestysten määrän ja lopuksi nimen
            mukaan. Jos edustajalla ei ole yhtään paikalla ollutta vertailuääntä, pistettä ei näytetä.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Tiivistelmä</h2>
          <p className="mt-2">
            Kortin pääväite on ihmisen tarkistama kysymys, kunnes erillinen tekoälytiivistelmä on tarkistettu ja
            merkitty julkaistavaksi. Julkaistu tiivistelmä näkyy merkinnällä «Tekoälyn tiivistämä» ja linkillä
            viralliseen äänestykseen. Tiivistelmää ei haeta palvelimelta sivun latauksen aikana. Vastaajan Jaa vastaa
            edelleen eduskuntaäänestyksen Jaa-puolta.
          </p>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Yksityisyys</h2>
          <p className="mt-2">
            Poliittinen mielipide on tietosuoja-asetuksen mukainen erityinen henkilötietoryhmä. Vastauksia ei lähetetä
            palvelimelle eikä tallenneta. Ne voi säilyttää vain tämän selaimen localStorageen. Jakolinkki kirjoittaa
            vastaukset osoitteen hajautusosaan, jota selain ei lähetä pyynnön mukana.
          </p>
          <p className="mt-2">
            Sivusto laskee anonyymia kävijätilastoa omaan tietokantaan, ilman kolmannen osapuolen palvelua, evästettä tai
            selainten tunnistetta. Tapahtumasta tallennetaan sivun polku, viittaajan verkkotunnus (esimerkiksi x.com tai
            t.co), utm-lähde, utm-väline ja utm-kampanja, laiteluokka (mobiili tai työpöytä) sekä suppilovaihe: aloitus,
            tulos tai jako. Kävijäluku perustuu ip-osoitteesta ja vuorokauden suolasta laskettuun tiivisteeseen. Ip-osoitetta,
            suolaa ja selainta ei tallenneta eikä kirjoiteta lokeihin. Suola vaihtuu joka UTC-vuorokausi, eikä tiivistettä
            voi yhdistää henkilöön seuraavana päivänä. Kyselyosa ja hajautusosa pudotetaan: vastauksia, painotuksia,
            ratkaisevia valintoja ja tulosjärjestystä ei kerätä. Do Not Track ja Global Privacy Control ohittavat laskennan.
          </p>
        </section>
      </div>
    </article>
  );
}
