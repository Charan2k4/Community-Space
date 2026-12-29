import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/logo";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export default function NotFound() {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <Logo />
      <div className="grid size-14 place-items-center rounded-full bg-accent text-accent-foreground">
        <Compass className="size-7" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h1 className="text-page">Page not found</h1>
        <p className="max-w-md text-muted-foreground">The page you&apos;re looking for doesn&apos;t exist or you don&apos;t have access to it.</p>
      </div>
      <div className="flex gap-2">
        <Button asChild>
          <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/">Home</Link>
        </Button>
      </div>
    </main>
  );
}
