import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { loadAnalyticsSummary } from "@/lib/analytics-store";
import type { WindowStats } from "@/lib/analytics-summary";
import { statsAuthorized } from "@/lib/stats-access";

export const dynamic = "force-dynamic";

export default async function StatsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const expected = process.env.STATS_TOKEN;
  if (!expected) notFound();
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : undefined;
  const headerList = await headers();
  if (!statsAuthorized(expected, token, headerList.get("authorization"))) notFound();

  const summary = await loadAnalyticsSummary();
  return (
    <div className="mx-auto max-w-wide">
      <p className="text-sm font-medium uppercase tracking-[0.16em] text-clay">Yksityinen</p>
      <h1 className="mt-3 font-serif text-5xl">Tilastot</h1>
      <p className="mt-4 max-w-3xl text-lg leading-relaxed text-muted">
        Anonyymit kävijäluvut omasta tietokannasta. Vastauksia, painotuksia, ratkaisevia valintoja, tulosjärjestystä ja
        osoitteen hajautusosaa ei kerätä. Kävijä on suolattu tiiviste yhden UTC-vuorokauden ajan. Seitsemän ja kolmenkymmenen
        vuorokauden kävijäluku on näiden vuorokausien summa, joten sama selain kahtena päivänä lasketaan kahdesti.
      </p>

      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        <WindowCard title="24 tuntia" note="Kävijät: tämä UTC-vuorokausi" stats={summary.h24} />
        <WindowCard title="7 vuorokautta" note="Kävijät: vuorokausien summa" stats={summary.d7} />
        <WindowCard title="30 vuorokautta" note="Kävijät: vuorokausien summa" stats={summary.d30} />
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-3xl">Päivät</h2>
        <div className="mt-4 overflow-x-auto rounded-3xl border border-line bg-card shadow-card">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">UTC-päivä</th>
                <th className="px-4 py-3 font-medium">Kävijät</th>
                <th className="px-4 py-3 font-medium">Sivulataukset</th>
              </tr>
            </thead>
            <tbody>
              {summary.days.map((day) => (
                <tr key={day.day} className="border-t border-line">
                  <td className="px-4 py-2 tabular-nums">{formatDay(day.day)}</td>
                  <td className="px-4 py-2 tabular-nums">{day.visitors}</td>
                  <td className="px-4 py-2 tabular-nums">{day.pageviews}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-10 grid gap-4 lg:grid-cols-3">
        <RankList title="Sivut, 7 vrk" rows={summary.d7.topPages} />
        <RankList title="Viittaajat, 7 vrk" rows={summary.d7.topReferrers} />
        <RankList title="Kampanjat, 7 vrk" rows={summary.d7.topCampaigns} />
      </div>
    </div>
  );
}

function WindowCard({ title, note, stats }: { title: string; note: string; stats: WindowStats }) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5 shadow-card">
      <h2 className="font-serif text-2xl">{title}</h2>
      <p className="mt-1 text-sm text-muted">{note}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <Stat label="Sivulataukset" value={stats.pageviews} />
        <Stat label="Kävijät" value={stats.visitors} />
        <Stat label="Aloitti" value={stats.started} />
        <Stat label="Tulos" value={stats.completed} />
        <Stat label="Jakoi" value={stats.shared} />
        <Stat label="Mobiili / työpöytä" value={`${stats.mobile} / ${stats.desktop}`} />
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="font-serif text-2xl tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function RankList({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5 shadow-card">
      <h2 className="font-serif text-2xl">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Ei tapahtumia.</p>
      ) : (
        <ol className="mt-3 space-y-2 text-sm">
          {rows.map((row) => (
            <li key={row.label} className="flex items-baseline justify-between gap-3">
              <span className="truncate">{row.label}</span>
              <span className="tabular-nums text-muted">{row.count}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function formatDay(day: string): string {
  const [year, month, date] = day.split("-");
  if (!year || !month || !date) return day;
  return `${Number(date)}.${Number(month)}.${year}`;
}
