"use client";

import { useRouter } from "next/navigation";
import { getMessages } from "@/i18n";
import { clearStoredAnswers } from "@/lib/answers";

export function RestartButton({ onDone }: { onDone?: () => void }) {
  const t = getMessages();
  const router = useRouter();
  return (
    <button
      type="button"
      className="min-h-12 rounded-full border border-line bg-card px-4 text-ink hover:bg-paper-deep"
      onClick={() => {
        if (!window.confirm(t.vote.restartConfirm)) return;
        clearStoredAnswers();
        onDone?.();
        if (window.location.pathname === "/aanesta") {
          window.history.replaceState(null, "", "/aanesta");
          return;
        }
        router.push("/aanesta");
      }}
    >
      {t.vote.restart}
    </button>
  );
}
