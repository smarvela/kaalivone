"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadStoredAnswers } from "@/lib/answers";

export function ResumeLink({
  startLabel,
  resumeLabel,
  resultsLabel,
}: {
  startLabel: string;
  resumeLabel: string;
  resultsLabel: string;
}) {
  const [hasAnswers, setHasAnswers] = useState(false);
  useEffect(() => {
    setHasAnswers(Object.keys(loadStoredAnswers()).length > 0);
  }, []);
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link
        href="/aanesta"
        className="inline-flex min-h-12 items-center justify-center rounded-full bg-pine px-6 text-base font-medium text-on-pine hover:bg-pine-deep"
      >
        {hasAnswers ? resumeLabel : startLabel}
      </Link>
      <Link
        href="/tulokset"
        className="inline-flex min-h-12 items-center justify-center rounded-full border border-line bg-card px-6 text-base hover:bg-paper-deep"
      >
        {resultsLabel}
      </Link>
    </div>
  );
}
