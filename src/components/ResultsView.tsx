"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getMessages } from "@/i18n";
import { clearStoredAnswers, loadStoredAnswers, readHashAnswers, shareHash, storeAnswers } from "@/lib/answers";
import { beaconOnce } from "@/lib/beacon";
import { formatCoverage, formatFiDate, initials } from "@/lib/format";
import { groupOf, percent, scoreMp, sortRanked, type MpScore, type UserAnswer } from "@/lib/matching";
import type { Dataset, MpRecord, VoteRecord } from "@/lib/types";

type Mode = "local" | "hash";

export function ResultsView({ data }: { data: Dataset }) {
  const t = getMessages();
  const [answers, setAnswers] = useState<Record<number, UserAnswer>>({});
  const [mode, setMode] = useState<Mode>("local");
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    function applyLocation() {
      const fromHash = readHashAnswers(window.location.hash);
      if (fromHash) {
        setAnswers(fromHash);
        setMode("hash");
      } else {
        setAnswers(loadStoredAnswers());
        setMode("local");
      }
      setReady(true);
    }
    applyLocation();
    window.addEventListener("hashchange", applyLocation);
    return () => window.removeEventListener("hashchange", applyLocation);
  }, []);

  const mps = useMemo(() => new Map(data.mps.map((mp) => [mp.henkiloNro, mp])), [data.mps]);
  const votesById = useMemo(() => new Map(data.votes.map((vote) => [vote.aanestysId, vote])), [data.votes]);
  const grouped = useMemo(() => {
    const nameOf = (id: number) => {
      const mp = mps.get(id);
      return mp ? `${mp.lastName} ${mp.firstName}` : String(id);
    };
    const scores = data.mps.map((mp) => scoreMp(mp.henkiloNro, data.votes, answers));
    const ranked = sortRanked(
      scores.filter((score) => groupOf(score) === "ranked"),
      nameOf,
    );
    const excluded = sortRanked(
      scores.filter((score) => groupOf(score) === "excluded"),
      nameOf,
    );
    const uncompared = sortRanked(
      scores.filter((score) => groupOf(score) === "uncompared"),
      nameOf,
    );
    return { ranked, excluded, uncompared };
  }, [answers, data.mps, data.votes, mps]);

  const answered = data.votes.filter((vote) => {
    const answer = answers[vote.aanestysId];
    return answer && answer.choice !== "skip";
  }).length;

  function matches(mp: MpRecord | undefined): boolean {
    if (!query.trim() || !mp) return true;
    const haystack = `${mp.firstName} ${mp.lastName} ${mp.partyName}`.toLocaleLowerCase("fi");
    return haystack.includes(query.trim().toLocaleLowerCase("fi"));
  }

  async function share() {
    const url = `${window.location.origin}/tulokset#${shareHash(answers)}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    beaconOnce("shared", "/tulokset");
  }

  useEffect(() => {
    if (!ready || answered === 0) return;
    beaconOnce("completed", "/tulokset");
  }, [answered, ready]);

  if (!ready) return <p className="text-muted">Ladataan…</p>;

  if (answered === 0) {
    return (
      <div className="mx-auto max-w-page rounded-3xl border border-line bg-card p-8 shadow-card">
        <h1 className="font-serif text-4xl">{t.results.emptyTitle}</h1>
        <p className="mt-3 text-lg text-muted">{t.results.empty}</p>
        <Link href="/aanesta" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-pine px-5 font-medium text-white">
          {t.results.toQuestions}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-wide">
      <h1 className="font-serif text-4xl sm:text-5xl">{t.results.title}</h1>
      <p className="mt-3 max-w-3xl text-lg leading-relaxed text-muted">{t.results.lede}</p>
      <p className="mt-2 text-sm text-muted">
        {t.results.answered}: {answered} / {data.votes.length}
      </p>

      {mode === "hash" && (
        <div className="mt-6 rounded-2xl border border-line bg-pine-soft p-4 text-sm" role="status">
          <p>{t.results.hashBanner}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className="min-h-11 rounded-full bg-pine px-4 text-white"
              onClick={() => {
                storeAnswers(answers);
                setMode("local");
                window.history.replaceState(null, "", "/tulokset");
              }}
            >
              {t.results.saveHash}
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line bg-card px-4"
              onClick={() => {
                setAnswers(loadStoredAnswers());
                setMode("local");
                window.history.replaceState(null, "", "/tulokset");
              }}
            >
              {t.results.backToMine}
            </button>
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">{t.results.search}</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-12 w-full rounded-2xl border border-line bg-card px-4 sm:w-80"
            type="search"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="min-h-12 rounded-full bg-ink px-4 text-white" onClick={() => void share()}>
            {copied ? t.results.copied : t.results.share}
          </button>
          <button
            type="button"
            className="min-h-12 rounded-full border border-line bg-card px-4"
            onClick={() => {
              clearStoredAnswers();
              setAnswers({});
              setMode("local");
              window.history.replaceState(null, "", "/tulokset");
            }}
          >
            {t.results.clear}
          </button>
        </div>
      </div>
      <p className="mt-3 max-w-3xl text-sm text-muted">{t.results.shareNote}</p>

      <Section title={t.results.ranked}>
        <List
          scores={grouped.ranked.filter((score) => matches(mps.get(score.henkiloNro)))}
          mps={mps}
          votesById={votesById}
          answers={answers}
          openId={openId}
          setOpenId={setOpenId}
        />
      </Section>

      <Section title={t.results.excluded} note={t.results.excludedNote}>
        <List
          scores={grouped.excluded.filter((score) => matches(mps.get(score.henkiloNro)))}
          mps={mps}
          votesById={votesById}
          answers={answers}
          openId={openId}
          setOpenId={setOpenId}
        />
      </Section>

      <Section title={t.results.uncompared} note={t.results.uncomparedNote}>
        <List
          scores={grouped.uncompared.filter((score) => matches(mps.get(score.henkiloNro)))}
          mps={mps}
          votesById={votesById}
          answers={answers}
          openId={openId}
          setOpenId={setOpenId}
        />
      </Section>
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-3xl">{title}</h2>
      {note && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">{note}</p>}
      <div className="mt-4 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function List({
  scores,
  mps,
  votesById,
  answers,
  openId,
  setOpenId,
}: {
  scores: MpScore[];
  mps: Map<number, MpRecord>;
  votesById: Map<number, VoteRecord>;
  answers: Record<number, UserAnswer>;
  openId: number | null;
  setOpenId: (id: number | null) => void;
}) {
  const t = getMessages();
  if (scores.length === 0) return <p className="text-sm text-muted">—</p>;
  return (
    <>
      {scores.map((score, index) => {
        const mp = mps.get(score.henkiloNro);
        if (!mp) return null;
        const open = openId === mp.henkiloNro;
        const pct = score.score === null ? null : percent(score.score);
        return (
          <article key={mp.henkiloNro} className="rounded-3xl border border-line bg-card p-4 shadow-card sm:p-5">
            <button
              type="button"
              className="flex w-full items-start gap-4 text-left"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : mp.henkiloNro)}
            >
              <span className="w-8 pt-2 text-sm tabular-nums text-muted" aria-hidden>
                {index + 1}
              </span>
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-pine-soft font-medium text-pine" aria-hidden>
                {initials(mp.callingName || mp.firstName, mp.lastName)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-serif text-2xl leading-tight">
                  {mp.callingName || mp.firstName} {mp.lastName}
                </span>
                <span className="mt-1 block text-sm text-muted">
                  {mp.partyName}
                  {mp.constituency ? ` · ${mp.constituency}` : ""}
                  {mp.isMinister ? ` · ${t.results.minister}` : ""}
                </span>
                <span className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span>
                    {t.results.coverage} {formatCoverage(score.present, score.answered)}
                  </span>
                  {score.lowCoverage && (
                    <span className="rounded-full bg-paper-deep px-2 py-0.5 text-clay">{t.results.low}</span>
                  )}
                </span>
              </span>
              <span className="text-right">
                <span className="block font-serif text-3xl tabular-nums">{pct === null ? "–" : `${pct} %`}</span>
                <span className="text-xs text-muted">{t.results.match}</span>
              </span>
            </button>
            {pct !== null && (
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper-deep" aria-hidden>
                <div className="h-full bg-ink" style={{ width: `${pct}%` }} />
              </div>
            )}
            {open && (
              <ul className="mt-4 divide-y divide-line border-t border-line">
                {score.exclusions.length > 0 && (
                  <li className="py-3 text-sm">
                    {t.results.decisiveDiff}:{" "}
                    {score.exclusions
                      .map((id) => votesById.get(id)?.matterId)
                      .filter(Boolean)
                      .join(", ")}
                  </li>
                )}
                {Array.from(votesById.values())
                  .filter((vote) => {
                    const answer = answers[vote.aanestysId];
                    return answer && answer.choice !== "skip";
                  })
                  .map((vote) => {
                    const answer = answers[vote.aanestysId];
                    const ballot = vote.ballots[String(mp.henkiloNro)];
                    const theirs = ballot ? labelChoice(ballot.choice, t) : t.results.noBallot;
                    const differ = score.exclusions.includes(vote.aanestysId);
                    return (
                      <li key={vote.aanestysId} className="grid gap-2 py-3 text-sm sm:grid-cols-[1fr_auto]">
                        <div>
                          <p className="font-medium">{vote.questionFi}</p>
                          <p className="text-muted">
                            {formatFiDate(vote.votedOn)} · {vote.matterId}
                            {ballot ? ` · ${t.results.partyAtVote} ${ballot.partyCode}` : ""}
                          </p>
                          <p className="mt-1 flex flex-wrap gap-2">
                            {answer.important && <span className="rounded-full bg-paper-deep px-2 py-0.5">{t.results.important}</span>}
                            {differ && <span className="rounded-full bg-paper-deep px-2 py-0.5">{t.results.decisiveDiff}</span>}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p>
                            {t.results.you}: {labelUser(answer.choice, t)}
                          </p>
                          <p>
                            {t.results.mp}: {theirs}
                          </p>
                          <a className="underline underline-offset-4" href={vote.votePageUrl} target="_blank" rel="noreferrer">
                            {vote.matterId}
                          </a>
                        </div>
                      </li>
                    );
                  })}
              </ul>
            )}
          </article>
        );
      })}
    </>
  );
}

function labelUser(choice: UserAnswer["choice"], t: ReturnType<typeof getMessages>): string {
  if (choice === "jaa") return t.vote.jaa;
  if (choice === "ei") return t.vote.ei;
  return t.vote.skip;
}

function labelChoice(choice: string, t: ReturnType<typeof getMessages>): string {
  if (choice === "jaa") return t.vote.jaa;
  if (choice === "ei") return t.vote.ei;
  if (choice === "poissa") return t.results.absent;
  if (choice === "tyhja") return t.results.abstain;
  if (choice === "muu") return t.results.other;
  return t.results.noBallot;
}
