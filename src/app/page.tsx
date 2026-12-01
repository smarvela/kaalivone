import { ResumeLink } from "@/components/ResumeLink";
import { getMessages } from "@/i18n";
import { ATTRIBUTION } from "@/lib/types";

export default function HomePage() {
  const t = getMessages();
  return (
    <div className="mx-auto max-w-page">
      <p className="text-sm font-medium uppercase tracking-[0.16em] text-clay">{t.landing.kicker}</p>
      <h1 className="mt-3 font-serif text-5xl leading-[1.05] sm:text-6xl">{t.landing.title}</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted">{t.landing.lede}</p>
      <div className="mt-8">
        <ResumeLink startLabel={t.landing.start} resumeLabel={t.landing.resume} resultsLabel={t.landing.results} />
      </div>
      <ol className="mt-12 grid gap-4">
        {t.landing.steps.map((step, index) => (
          <li key={step.title} className="rounded-3xl border border-line bg-card p-5 shadow-card">
            <p className="text-sm text-clay">0{index + 1}</p>
            <h2 className="mt-1 font-serif text-2xl">{step.title}</h2>
            <p className="mt-1 text-muted">{step.text}</p>
          </li>
        ))}
      </ol>
      <p className="mt-8 text-sm leading-relaxed text-muted">{t.landing.privacy}</p>
      <p className="mt-3 text-sm text-muted">{ATTRIBUTION}</p>
    </div>
  );
}
