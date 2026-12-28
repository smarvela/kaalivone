import { excludedVotes } from "../../../content/exclusions";
import { getMessages } from "@/i18n";
import { getDataset } from "@/lib/dataset";
import { formatFiDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const t = getMessages();
  const data = await getDataset();
  const votes = [...data.votes].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <article className="mx-auto max-w-page">
      <h1 className="font-serif text-5xl">{t.sources.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">{t.sources.intro}</p>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">Lisenssi</h2>
        <p className="mt-2 leading-relaxed">
          Eduskunta kertoo avoimen datan sivulla: «Eduskunnan avoin data on tarjolla CC Nimeä 4.0 -lisenssillä.
          Lisenssin ehtojen mukaan käyttäjät voivat hyödyntää ja muokata dataa vapaasti, mutta datan lähde on
          ilmoitettava.»
        </p>
        <p className="mt-2 text-sm">
          <a className="underline underline-offset-4" href={data.licenseSourceUrl}>
            Mitä on avoin data?
          </a>
          {" · "}
          <a className="underline underline-offset-4" href={data.licenseUrl}>
            {data.licenseName}
          </a>
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted">{data.attribution}</p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">{t.sources.tables}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>SaliDBAanestys — äänestyksen otsikko, tulos, istunto ja lähdeosoitteet</li>
          <li>SaliDBAanestysEdustaja — edustajan ääni ja henkilönumero</li>
          <li>SeatingOfParliament — istuvat kansanedustajat</li>
          <li>MemberOfParliament — ryhmän nimi, vaalipiiri ja kutsumanimi</li>
          <li>VaskiData — hallituksen esitysten tiivistelmät ja täysistuntojen pöytäkirjat (PTK)</li>
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Avoimen datan äänestystaulut päättyvät toistaiseksi 23.10.2026. Sitä uudemmissa syksyn 2026 äänestyksissä
          äänestystulokset ja otsikot tarkistetaan Eduskunnan täysistuntopöytäkirjoista (VaskiData) ja
          edustajakohtaiset äänet haetaan{" "}
          <a className="underline underline-offset-4" href="https://eduskuntadata.fi">
            eduskuntadata.fi
          </a>
          -palvelusta siten, että kaikki 199 riviä ja Jaa/Ei/Tyhjä/Poissa-summat täsmäävät pöytäkirjaan. Aineistohaku
          siirtyy automaattisesti SaliDBAanestys-tauluun heti, kun avoin data täydentyy.
        </p>
        <p className="mt-2 text-sm">
          <a className="underline underline-offset-4" href={data.sourcePortal}>
            avoindata.eduskunta.fi
          </a>
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">{t.sources.counts}</h2>
        <p className="mt-2">
          {data.mpCount} kansanedustajaa, {data.voteCount} äänestystä, {data.ballotCount} tallennettua ääntä.
          {data.generatedAt ? ` Aineisto koottu ${formatFiDate(data.generatedAt)}.` : ""}
        </p>
      </section>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">{t.sources.photos}</h2>
        <p className="mt-2 leading-relaxed">
          Muotokuvia ei näytetä. Avoimen datan lisenssi kattaa tauluaineiston, mutta kuvatiedostoille ei ole tässä
          aineistossa tarkistettua erillistä lupaa.
        </p>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-2xl">{t.sources.votes}</h2>
        <ol className="mt-4 space-y-4">
          {votes.map((vote) => (
            <li key={vote.aanestysId} className="rounded-2xl border border-line bg-card p-4">
              <p className="text-sm text-muted">
                {formatFiDate(vote.votedOn)} · {vote.matterId} · tarkistettu {formatFiDate(vote.reviewedOn)}
              </p>
              <p className="mt-1 font-medium">{vote.questionFi}</p>
              <p className="mt-1 text-sm text-muted">Äänestys {vote.aanestysId}. Otsikko: «{vote.titleFi}».</p>
              <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
                <a className="underline underline-offset-4" href={vote.votePageUrl}>
                  Äänestys
                </a>
                <a className="underline underline-offset-4" href={vote.matterUrl}>
                  Asia
                </a>
                <a className="underline underline-offset-4" href={vote.apiUrl}>
                  {vote.ballotsApiUrl.includes("eduskuntadata.fi") ? "Pöytäkirja (VaskiData)" : "Avoin data"}
                </a>
                {vote.ballotsApiUrl.includes("eduskuntadata.fi") && (
                  <a className="underline underline-offset-4" href={vote.ballotsApiUrl}>
                    eduskuntadata.fi
                  </a>
                )}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-10">
        <h2 className="font-serif text-2xl">{t.sources.excluded}</h2>
        <ul className="mt-4 space-y-4">
          {excludedVotes.map((item) => (
            <li key={item.title} className="rounded-2xl border border-dashed border-line p-4">
              <p className="font-medium">{item.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{item.reason}</p>
              {item.href && (
                <a className="mt-2 inline-block text-sm underline underline-offset-4" href={item.href}>
                  Lähde
                </a>
              )}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
