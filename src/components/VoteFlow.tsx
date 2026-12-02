"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RestartButton } from "@/components/RestartButton";
import { getMessages } from "@/i18n";
import { loadStoredAnswers, storeAnswers } from "@/lib/answers";
import { beaconOnce } from "@/lib/beacon";
import { visibleCopy } from "@/lib/claims";
import { formatFiDate } from "@/lib/format";
import type { UserAnswer, UserChoice } from "@/lib/matching";
import type { VoteRecord } from "@/lib/types";

type Draft = { important: boolean; decisive: boolean };

export function VoteFlow({ votes }: { votes: VoteRecord[] }) {
  const t = getMessages();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, UserAnswer>>({});
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [ready, setReady] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasMountedRef = useRef(false);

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
      if (key === "j") choose("jaa");
      else if (key === "e") choose("ei");
      else if (key === "o") choose("skip");
      else if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // choose/go close over the current card; rebinding each card is intended.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, vote?.aanestysId, answers, drafts]);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    revealProgress(progressRef.current, headingRef.current);
  }, [index]);

  if (!vote) {
    return <p className="text-muted">Aineistoa ei ole vielä ladattu.</p>;
  }

  const current = answers[vote.aanestysId];
  const draft = drafts[vote.aanestysId];
  const answered = votes.filter((item) => {
    const answer = answers[item.aanestysId];
    return answer && answer.choice !== "skip";
  }).length;
  const copy = visibleCopy({ questionFi: vote.questionFi, backgroundFi: vote.backgroundFi, ai: vote.ai ?? null });
  const important = current && current.choice !== "skip" ? current.important : (draft?.important ?? false);
  const decisive = current && current.choice !== "skip" ? current.decisive : (draft?.decisive ?? false);

  function choose(choice: UserChoice) {
    const id = vote.aanestysId;
    setAnswers((prev) => {
      const previous = prev[id];
      const pending = drafts[id];
      const keep = previous && previous.choice !== "skip" ? previous : null;
      return {
        ...prev,
        [id]: {
          choice,
          important: choice === "skip" ? false : (keep?.important ?? pending?.important ?? false),
          decisive: choice === "skip" ? false : (keep?.decisive ?? pending?.decisive ?? false),
        },
      };
    });
    setDrafts((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (index >= total - 1) router.push("/tulokset");
    else setIndex(index + 1);
  }

  function toggle(flag: "important" | "decisive") {
    const id = vote.aanestysId;
    const existing = answers[id];
    if (existing && existing.choice !== "skip") {
      setAnswers((prev) => {
        const previous = prev[id];
        if (!previous || previous.choice === "skip") return prev;
        return { ...prev, [id]: { ...previous, [flag]: !previous[flag] } };
      });
      return;
    }
    setDrafts((prev) => {
      const previous = prev[id] ?? { important: false, decisive: false };
      return { ...prev, [id]: { ...previous, [flag]: !previous[flag] } };
    });
  }

  function go(delta: number) {
    setIndex((value) => Math.min(total - 1, Math.max(0, value + delta)));
  }

  const theme = t.themes[vote.theme] ?? vote.theme;
  const choice = current?.choice;

  return (
    <div className="mx-auto max-w-page">
      <div ref={progressRef} className="mb-2 flex items-center justify-between gap-3 text-sm text-muted sm:mb-4">
        <p>
          {t.vote.progress} {index + 1} / {total}
        </p>
        <p>
          {t.results.answered}: {answered}
        </p>
      </div>
      <div
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-paper-deep sm:mb-6"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={index + 1}
        aria-label={t.vote.progress}
      >
        <div className="h-full bg-pine" style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>

      <article key={vote.aanestysId} className="rounded-3xl border border-line bg-card p-4 shadow-card sm:p-8">
        <h1
          ref={headingRef}
          lang="fi"
          tabIndex={-1}
          className="hyphens-auto break-words font-serif text-2xl leading-tight text-ink [overflow-wrap:anywhere] sm:text-3xl"
        >
          {copy.claim}
        </h1>
        {copy.fromAi && (
          <p className="mt-2 text-sm text-muted sm:mt-4">
            {t.vote.aiLabel}.{" "}
            <a className="underline decoration-line underline-offset-4 hover:text-pine" href={vote.votePageUrl} target="_blank" rel="noreferrer">
              {t.vote.aiSource}
            </a>
          </p>
        )}

        <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-2 gap-2 sm:mt-8" role="group" aria-label={`${t.vote.important} ja ${t.vote.decisive}`}>
          <Flag label={t.vote.important} pressed={important} onClick={() => toggle("important")} />
          <Flag label={t.vote.decisive} pressed={decisive} onClick={() => toggle("decisive")} />
        </div>
        <div className="mt-2 grid gap-2 sm:mt-3 sm:grid-cols-2 sm:gap-3" role="group" aria-label={copy.claim}>
          <ChoiceButton pressed={choice === "jaa"} onClick={() => choose("jaa")}>
            {t.vote.jaa}
          </ChoiceButton>
          <ChoiceButton pressed={choice === "ei"} onClick={() => choose("ei")}>
            {t.vote.ei}
          </ChoiceButton>
        </div>
        <button
          type="button"
          aria-pressed={choice === "skip"}
          onClick={() => choose("skip")}
          className="mt-3 min-h-11 w-full rounded-full text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {t.vote.skip}
        </button>

        <details className="mt-4 rounded-2xl border border-line bg-paper px-4 py-2 sm:mt-6 sm:py-3">
          <summary className="cursor-pointer py-2 font-medium text-ink">{t.vote.more}</summary>
          <div className="mt-3 space-y-4 text-sm leading-relaxed">
            {copy.summaryFromAi && (
              <div className="space-y-2">
                <p className="text-muted">
                  {t.vote.aiLabel}.{" "}
                  <a className="underline decoration-line underline-offset-4 hover:text-pine" href={vote.votePageUrl} target="_blank" rel="noreferrer">
                    {t.vote.aiSource}
                  </a>
                </p>
                <p className="text-base leading-relaxed text-ink">{copy.summary}</p>
              </div>
            )}
            <p className="text-muted">
              {theme} · {vote.matterId} · {formatFiDate(vote.votedOn)} · {vote.stage}
            </p>
            <p className="text-ink">{vote.itemTitle}</p>
            <div className="space-y-2 rounded-2xl border border-line bg-card px-4 py-3">
              <p>{vote.jaaMeansFi}</p>
              <p>{vote.eiMeansFi}</p>
            </div>
            <p className="text-muted">
              {t.vote.resultLabel}: Jaa {vote.jaaCount} · Ei {vote.eiCount} · tyhjää {vote.abstainCount} · poissa{" "}
              {vote.absentCount}
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-2">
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
            <p className="text-muted">{vote.backgroundFi}</p>
          </div>
        </details>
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
        <button
          type="button"
          className="min-h-12 rounded-full px-4 text-ink underline-offset-4 hover:underline disabled:text-muted"
          onClick={() => go(1)}
          disabled={index === total - 1}
        >
          {t.vote.next}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <RestartButton
          onDone={() => {
            setAnswers({});
            setDrafts({});
            setIndex(0);
          }}
        />
        <button type="button" className="min-h-12 rounded-full bg-ink px-5 font-medium text-paper" onClick={() => router.push("/tulokset")}>
          {t.vote.results}
        </button>
      </div>
      <p className="mt-4 text-sm text-muted">{t.vote.keys}</p>
    </div>
  );
}

function ChoiceButton({
  children,
  pressed,
  onClick,
}: {
  children: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`min-h-16 rounded-2xl border text-2xl font-medium sm:min-h-20 ${
        pressed ? "border-pine bg-pine text-on-pine" : "border-line bg-card text-ink hover:border-pine"
      }`}
    >
      {children}
    </button>
  );
}

function Flag({
  label,
  pressed,
  onClick,
}: {
  label: string;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3.5 text-sm ${
        pressed
          ? "border border-solid border-pine bg-pine-soft font-medium text-pine"
          : "border border-dashed border-line bg-transparent text-muted hover:border-pine hover:text-ink"
      }`}
    >
      {pressed ? (
        <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      {label}
    </button>
  );
}

function revealProgress(progress: HTMLElement | null, heading: HTMLElement | null) {
  if (!progress) return;
  const header = document.querySelector("header");
  const headerHeight = header instanceof HTMLElement ? header.getBoundingClientRect().height : 0;
  const top = window.scrollY + progress.getBoundingClientRect().top - headerHeight;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? "auto" : "smooth" });
  heading?.focus({ preventScroll: true });
}
