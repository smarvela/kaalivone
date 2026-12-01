"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RestartButton } from "@/components/RestartButton";
import { getMessages } from "@/i18n";
import { loadStoredAnswers, storeAnswers } from "@/lib/answers";
import { beaconOnce } from "@/lib/beacon";
import { formatFiDate } from "@/lib/format";
import type { UserAnswer, UserChoice } from "@/lib/matching";
import type { VoteRecord } from "@/lib/types";

export function VoteFlow({ votes }: { votes: VoteRecord[] }) {
  const t = getMessages();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, UserAnswer>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setAnswers((prev) => ({ ...loadStoredAnswers(), ...prev }));
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) storeAnswers(answers);
  }, [answers, ready]);

  useEffect(() => {
    if (votes.length > 0) beaconOnce("started", "/aanesta");
  }, [votes.length]);

  const vote = votes[index];
  const total = votes.length;

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const key = event.key.toLowerCase();
      if (key === "j") setChoice("jaa");
      else if (key === "e") setChoice("ei");
      else if (key === "o") setChoice("skip");
      else if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // setChoice/go close over the current vote; rebinding each card is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, vote?.aanestysId, answers]);

  if (!vote) {
    return <p className="text-muted">Aineistoa ei ole vielä ladattu.</p>;
  }

  const current = answers[vote.aanestysId];
  const answered = votes.filter((item) => {
    const answer = answers[item.aanestysId];
    return answer && answer.choice !== "skip";
  }).length;

  function setChoice(choice: UserChoice) {
    setAnswers((prev) => {
      const previous = prev[vote.aanestysId];
      return {
        ...prev,
        [vote.aanestysId]: {
          choice,
          important: choice === "skip" ? false : (previous?.important ?? false),
          decisive: choice === "skip" ? false : (previous?.decisive ?? false),
        },
      };
    });
  }

  function toggle(flag: "important" | "decisive") {
    setAnswers((prev) => {
      const previous = prev[vote.aanestysId] ?? { choice: "skip" as const, important: false, decisive: false };
      if (previous.choice === "skip" && !prev[vote.aanestysId]) return prev;
      return { ...prev, [vote.aanestysId]: { ...previous, [flag]: !previous[flag] } };
    });
  }

  function go(delta: number) {
    setIndex((value) => Math.min(total - 1, Math.max(0, value + delta)));
  }

  const theme = t.themes[vote.theme] ?? vote.theme;
  const choice = current?.choice;

  return (
    <div className="mx-auto max-w-page">
      <div className="mb-4 flex items-center justify-between gap-3 text-sm text-muted">
        <p>
          {t.vote.progress} {index + 1} / {total}
        </p>
        <p>
          {t.results.answered}: {answered}
        </p>
      </div>
      <div
        className="mb-6 h-1.5 overflow-hidden rounded-full bg-paper-deep"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
        aria-label={t.vote.progress}
      >
        <div className="h-full bg-pine" style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>

      <article className="rounded-3xl border border-line bg-card p-5 shadow-card sm:p-8">
        <p className="text-sm font-medium uppercase tracking-[0.14em] text-clay">{theme}</p>
        <h1 className="mt-3 font-serif text-3xl leading-tight text-ink sm:text-4xl">{vote.questionFi}</h1>
        <p className="mt-4 text-sm text-muted">
          {vote.matterId} · {formatFiDate(vote.votedOn)} · {vote.stage}
        </p>
        <p className="mt-4 text-base leading-relaxed text-ink">{vote.itemTitle}</p>
        <div className="mt-4 space-y-2 rounded-2xl bg-paper px-4 py-3 text-sm leading-relaxed">
          <p>{vote.jaaMeansFi}</p>
          <p>{vote.eiMeansFi}</p>
        </div>
        <p className="mt-3 text-sm text-muted">
          {t.vote.resultLabel}: Jaa {vote.jaaCount} · Ei {vote.eiCount} · tyhjää {vote.abstainCount} · poissa{" "}
          {vote.absentCount}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a className="underline decoration-line underline-offset-4 hover:text-pine" href={vote.votePageUrl} target="_blank" rel="noreferrer">
            {t.vote.source}
          </a>
          <a className="underline decoration-line underline-offset-4 hover:text-pine" href={vote.minutesUrl} target="_blank" rel="noreferrer">
            {t.vote.minutes}
          </a>
          <a className="underline decoration-line underline-offset-4 hover:text-pine" href={vote.matterUrl} target="_blank" rel="noreferrer">
            {t.vote.matter}
          </a>
        </p>
        <details className="mt-4 text-sm leading-relaxed text-muted">
          <summary className="cursor-pointer font-medium text-ink">{t.vote.detail}</summary>
          <p className="mt-2">{vote.backgroundFi}</p>
        </details>

        <div className="mt-8 grid gap-3 sm:grid-cols-3" role="group" aria-label={vote.questionFi}>
          <ChoiceButton pressed={choice === "jaa"} onClick={() => setChoice("jaa")}>
            {t.vote.jaa}
          </ChoiceButton>
          <ChoiceButton pressed={choice === "ei"} onClick={() => setChoice("ei")}>
            {t.vote.ei}
          </ChoiceButton>
          <ChoiceButton pressed={choice === "skip"} onClick={() => setChoice("skip")} quiet>
            {t.vote.skip}
          </ChoiceButton>
        </div>
        {!choice && <p className="mt-3 text-sm text-muted">{t.vote.unanswered}</p>}

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Flag
            label={t.vote.important}
            hint={t.vote.importantHint}
            pressed={Boolean(current?.important)}
            disabled={!choice || choice === "skip"}
            onClick={() => toggle("important")}
          />
          <Flag
            label={t.vote.decisive}
            hint={t.vote.decisiveHint}
            pressed={Boolean(current?.decisive)}
            disabled={!choice || choice === "skip"}
            onClick={() => toggle("decisive")}
          />
        </div>
      </article>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="min-h-12 rounded-full px-4 text-ink underline-offset-4 hover:underline disabled:text-muted"
          onClick={() => go(-1)}
          disabled={index === 0}
        >
          {t.vote.back}
        </button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {index < total - 1 && (
            <button
              type="button"
              className="min-h-12 rounded-full px-4 text-ink underline-offset-4 hover:underline"
              onClick={() => router.push("/tulokset")}
            >
              {t.vote.results}
            </button>
          )}
          {index < total - 1 ? (
            <button type="button" className="min-h-12 rounded-full bg-ink px-5 font-medium text-paper" onClick={() => go(1)}>
              {t.vote.next}
            </button>
          ) : (
            <button type="button" className="min-h-12 rounded-full bg-pine px-5 font-medium text-on-pine" onClick={() => router.push("/tulokset")}>
              {t.vote.results}
            </button>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <RestartButton
          onDone={() => {
            setAnswers({});
            setIndex(0);
          }}
        />
        <p className="text-sm text-muted">{t.vote.keys}</p>
      </div>
    </div>
  );
}

function ChoiceButton({
  children,
  pressed,
  onClick,
  quiet = false,
}: {
  children: string;
  pressed: boolean;
  onClick: () => void;
  quiet?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`min-h-14 rounded-2xl border text-lg font-medium ${
        pressed
          ? "border-pine bg-pine text-on-pine"
          : quiet
            ? "border-line bg-paper text-ink hover:bg-paper-deep"
            : "border-line bg-card text-ink hover:border-pine"
      }`}
    >
      {children}
    </button>
  );
}

function Flag({
  label,
  hint,
  pressed,
  disabled,
  onClick,
}: {
  label: string;
  hint: string;
  pressed: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`min-h-14 rounded-2xl border px-4 text-left disabled:opacity-40 ${
        pressed ? "border-pine bg-pine-soft" : "border-line bg-card"
      }`}
    >
      <span className="block font-medium">{label}</span>
      <span className="block text-sm text-muted">{hint}</span>
    </button>
  );
}
