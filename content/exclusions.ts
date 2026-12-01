/** Votes considered and left out, with the reason. Shown on the Lähteet page. */
export type ExcludedVote = {
  title: string;
  reason: string;
  href?: string;
};

export const excludedVotes: readonly ExcludedVote[] = [
  {
    title: "Nato-jäsenyyden hyväksyminen (edellinen vaalikausi)",
    reason:
      "Suomen Nato-ratkaisu tehtiin ennen vuoden 2023 eduskuntavaaleja. Tämän vaalikauden täysistuntoaineisto avoimessa datassa alkaa 19.6.2023. Vanhan kauden ääntä ei ole otettu mukaan, koska sitä ei ole tämän vaalikauden äänestysriveissä.",
  },
  {
    title: "Luottamuslause valtioneuvostolle hallitusohjelmasta 27.6.2023 (äänestys 51067, VNT 1/2023 vp)",
    href: "https://www.eduskunta.fi/asiat-ja-aanestykset/asian-aanestykset/VNT%201%2F2023%20vp?id=5%2F19%2F2023",
    reason:
      "Virallinen otsikko on «Luottamuslause valtioneuvostolle / Antti Lindtman». Siinä ei ole sanoja Jaa ja Ei. Kortti jätettiin pois, jotta Jaa/Ei-suuntaa ei päätellä pelkästä vinoviivakäytännöstä.",
  },
  {
    title: "Luottamuslause vuoden 2024 talousarviossa (äänestys 52849)",
    href: "https://www.eduskunta.fi/aanestystulos/428/76/2023",
    reason:
      "Otsikko «Luottamuslause valtioneuvostolle / Joona Räsäsen ehdotus» ei nimeä Jaa- ja Ei-puolta sanoin. Sama varovaisuus kuin hallitusohjelman luottamusäänestyksessä.",
  },
  {
    title: "Luottamus vuoden 2025 talousarviossa (äänestys 55218)",
    href: "https://www.eduskunta.fi/aanestystulos/233/140/2024",
    reason:
      "Otsikko «Nauttii luottamusta / Joona Räsäsen ehdotus» ei nimeä Jaa- ja Ei-puolta sanoin. Vuoden 2026 talousarvion luottamusäänestys on mukana, koska sen otsikko sanoo JAA ja EI.",
  },
  {
    title: "Välikysymysten luottamusäänestykset",
    reason:
      "Välikysymysäänestykset toistavat pääosin hallitus–oppositio-jaon. Mukaan otettiin yksittäisiä lakeja ja yksi talousarvion luottamusäänestys, jonka Jaa/Ei on otsikossa eksplisiittinen. Välikysymyksiä ei tarvita samaan jakoon uudelleen.",
  },
  {
    title: "HE 18/2025 vp, välineellistetyn maahantulon lain 7 § (äänestys 55414)",
    href: "https://www.eduskunta.fi/asiat-ja-aanestykset/asian-aanestykset/HE%2018%2F2025%20vp?id=11%2F60%2F2025",
    reason:
      "Otsikko «Lakiehdotuksen hyväksyminen JAA / hylkääminen EI» on selvä. Kortti jätettiin pois, koska samaa lakia koskee jo päääänestys HE 53/2024 vp. Kyse on jatkoäänestyksestä, ei erillisestä teemasta.",
  },
  {
    title: "Kansalaisaloite puolustushankintojen sääntelystä, KAA 4/2025 vp (äänestys 56282)",
    href: "https://www.eduskunta.fi/asiat-ja-aanestykset/asian-aanestykset/KAA%204%2F2025%20vp?id=3%2F42%2F2026",
    reason:
      "Otsikko sanoo suoraan, että Jaa on aloitteen hylkääminen ja Ei sen hyväksyminen. Aloitteen sisältöä ei kuitenkaan ole auki äänestysotsikossa enempää kuin nimi «Aloite puolustushankintojen sääntelystä». Kortti jätettiin pois, jotta kysymystä ei kirjoiteta aloitteen pykälistä niitä rivi riviltä tarkistamatta.",
  },
  {
    title: "HE 98/2025 vp, vuoden 2026 tuloveroasteikko, erilliset lakiehdotukset",
    reason:
      "Saman esityksen toisen käsittelyn äänestykset on otsikoitu numeroilla («3. lakiehdotus», «6. lakiehdotus», «7. lakiehdotus») ilman, että otsikko kertoo, mitä kukin lakiehdotus sisältää. Niitä ei otettu mukaan.",
  },
  {
    title: "Kansanedustajien valokuvat",
    reason:
      "Avoimen datan CC Nimeä 4.0 kattaa tauluaineiston. Edustajien muotokuville ei löytynyt samasta aineistosta erillistä, tarkistettua kuvalisenssiä, joten kuvia ei näytetä.",
  },
];
