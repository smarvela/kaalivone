import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getMessages } from "@/i18n";

export function SiteHeader() {
  const t = getMessages();
  return (
    <header className="sticky top-0 z-20 border-b border-line/80 bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-wide flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="group flex items-center gap-2 text-ink">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-pine font-serif text-lg text-on-pine" aria-hidden>
            K
          </span>
          <span className="font-serif text-xl tracking-tight">{t.nav.brand}</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <nav aria-label="Sivut" className="flex items-center gap-1 text-sm sm:gap-2 sm:text-base">
            <Link href="/menetelma" className="rounded-full px-3 py-2 text-muted hover:bg-paper-deep hover:text-ink">
              {t.nav.method}
            </Link>
            <Link href="/lahteet" className="rounded-full px-3 py-2 text-muted hover:bg-paper-deep hover:text-ink">
              {t.nav.sources}
            </Link>
            <Link href="/aanesta" className="rounded-full bg-pine px-3 py-2 font-medium text-on-pine hover:bg-pine-deep">
              {t.nav.start}
            </Link>
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ attribution }: { attribution: string }) {
  const t = getMessages();
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto flex max-w-wide flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-xl">{attribution}</p>
        <p>{t.footer.privacy}</p>
      </div>
    </footer>
  );
}
