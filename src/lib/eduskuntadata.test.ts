import { describe, expect, it } from "vitest";
import { parseEduskuntadataHtml, parsePtkVote, validateSecondaryBallots } from "./eduskuntadata";

const SAMPLE_HTML = `
<section><h2>Edustajakohtaiset äänet</h2>
<table><tbody>
<tr><td><a class="kGHMoW_nameLink" href="/edustajat/911825">Aatos Martin Paasi</a></td><td data-label="Puolue">Kansallisen kokoomuksen eduskuntaryhmä</td><td data-label="Vaalipiiri">Uudenmaan vaalipiiri</td><td data-label="Ääni"><span class="kGHMoW_vote kGHMoW_jaa">Jaa</span></td></tr>
<tr><td><a class="kGHMoW_nameLink" href="/edustajat/1408">Aki Lindén</a></td><td data-label="Puolue">Sosialidemokraattinen eduskuntaryhmä</td><td data-label="Vaalipiiri">Varsinais-Suomen vaalipiiri</td><td data-label="Ääni"><span class="kGHMoW_vote kGHMoW_ei">Ei</span></td></tr>
<tr><td><a class="kGHMoW_nameLink" href="/edustajat/1097">Aino-Kaisa Pekonen</a></td><td data-label="Puolue">Vasemmistoliiton eduskuntaryhmä</td><td data-label="Vaalipiiri">Hämeen vaalipiiri</td><td data-label="Ääni"><span class="kGHMoW_vote kGHMoW_poissa">Poissa</span></td></tr>
<tr><td><a class="kGHMoW_nameLink" href="/edustajat/1513">Aleksi Jäntti</a></td><td data-label="Puolue">Kansallisen kokoomuksen eduskuntaryhmä</td><td data-label="Vaalipiiri">Pirkanmaan vaalipiiri</td><td data-label="Ääni"><span class="kGHMoW_vote kGHMoW_tyhja">Tyhjää</span></td></tr>
</tbody></table></section>
`;

const SAMPLE_PTK_XML = `
<ptk:Poytakirja>
  <met1:LaadintaPvmTeksti>06.11.2026</met1:LaadintaPvmTeksti>
  <vsk:Asiakohta met1:eduskuntaTunnus="HE 151/2026 vp">
    <vsk:KohtaNimeke><met1:NimekeTeksti>Hallituksen esitys eduskunnalle laeiksi tuloverolain muuttamisesta</met1:NimekeTeksti></vsk:KohtaNimeke>
    <sis1:ValiotsikkoTeksti>Toinen käsittely</sis1:ValiotsikkoTeksti>
    <vsk:AanestysKappaleKooste>
      <sis:KappaleKooste>Lakiehdotusten hyväksyminen ”jaa”, hylkääminen ”ei”.</sis:KappaleKooste>
      <vsk:AanestysTulos aanestysNroTeksti="3" vsk1:kokousNroTeksti="108">
        <vsk1:AanestysTulosTeksti>Äänestyksessä on annettu 1 jaa- ja 1 ei-ääni, 1 tyhjä; poissa 1 (jaa 1, ei 1, tyhjiä 1, poissa 1).</vsk1:AanestysTulosTeksti>
      </vsk:AanestysTulos>
    </vsk:AanestysKappaleKooste>
  </vsk:Asiakohta>
</ptk:Poytakirja>
`;

describe("eduskuntadata secondary source parser", () => {
  it("parses MP person IDs, party names and normalised choices", () => {
    const ballots = parseEduskuntadataHtml(SAMPLE_HTML);
    expect(ballots).toHaveLength(4);
    expect(ballots[0]).toMatchObject({
      henkiloNro: 911825,
      name: "Aatos Martin Paasi",
      partyName: "Kansallisen kokoomuksen eduskuntaryhmä",
      choice: "jaa",
    });
    expect(ballots.map((b) => b.choice)).toEqual(["jaa", "ei", "poissa", "tyhja"]);
  });

  it("parses a vote summary from PTK VaskiData XML", () => {
    const ptk = parsePtkVote(SAMPLE_PTK_XML, 2026, 108, 3);
    expect(ptk).toEqual({
      sessionYear: 2026,
      sessionNumber: 108,
      voteNumber: 3,
      votedOn: "2026-11-06",
      matterId: "HE 151/2026 vp",
      itemTitle: "Hallituksen esitys eduskunnalle laeiksi tuloverolain muuttamisesta",
      stage: "Toinen käsittely",
      caption: "Lakiehdotusten hyväksyminen ”jaa”, hylkääminen ”ei”.",
      jaa: 1,
      ei: 1,
      tyhja: 1,
      poissa: 1,
    });
    expect(parsePtkVote(SAMPLE_PTK_XML, 2026, 108, 99)).toBeNull();
  });

  it("validates ballots against PTK totals and rejects mismatches or duplicates", () => {
    const ballots = parseEduskuntadataHtml(SAMPLE_HTML);
    const ptk = parsePtkVote(SAMPLE_PTK_XML, 2026, 108, 3)!;
    expect(validateSecondaryBallots(ballots, ptk)).toEqual({
      counts: { jaa: 1, ei: 1, tyhja: 1, poissa: 1, muu: 0 },
      total: 4,
    });
    expect(() => validateSecondaryBallots(ballots.slice(0, 3), ptk)).toThrow(/do not match PTK/);
    expect(() => validateSecondaryBallots([...ballots, ballots[0]], ptk)).toThrow(/Duplicate MP/);
  });
});
