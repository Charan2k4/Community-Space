import Image from "next/image";
import Link from "next/link";
import { PHOTOS } from "@/assets/photos";
import { Logo } from "@/components/layout/logo";
import { SessionSync } from "@/components/layout/session-sync";
import { getSessionUser } from "@/lib/auth";
import { APP_TAGLINE } from "@/lib/constants";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

const POINTS = [
  "Free, discounted and low-cost spaces for community work.",
  "Women-friendly filters: washrooms, childcare, privacy and security.",
  "Providers approve every request. No double bookings.",
];

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const photo = PHOTOS.sewingClass;
  const user = await getSessionUser();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <SessionSync userId={user?.id ?? null} />
      <aside className="relative hidden overflow-hidden bg-forest text-forest-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Image src={photo.src} alt={photo.alt} fill placeholder="blur" sizes="45vw" className="object-cover" />
        {/* Darkened from the bottom so the text keeps its contrast over the photo. */}
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest via-forest/80 to-forest/30" />
        <Logo tone="inverse" className="relative" />
        <div className="relative space-y-8">
          <p className="max-w-md font-heading text-4xl leading-tight text-balance">{APP_TAGLINE}</p>
          <ul className="max-w-md space-y-3 border-l-2 border-forest-foreground/40 pl-5">
            {POINTS.map((text) => (
              <li key={text} className="text-sm leading-relaxed text-forest-foreground/90">
                {text}
              </li>
            ))}
          </ul>
          <p className="text-xs text-forest-foreground/70">
            Built for NGOs, women&apos;s groups, students and neighbourhood initiatives.{" "}
            <Link href="/credits" className="underline underline-offset-2 hover:text-forest-foreground">
              Photo credits
            </Link>
          </p>
        </div>
      </aside>

      <div className="flex flex-col">
        <header className="flex h-16 items-center justify-between px-5 sm:px-8">
          <Logo className="lg:invisible" />
          <Link href={ROUTES.explore} className="text-sm font-medium text-muted-foreground hover:text-foreground">
            {PAGE_NAMES.explore}
          </Link>
        </header>
        <main id="main" className="flex flex-1 items-start justify-center px-5 pt-4 pb-12 sm:items-center sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
