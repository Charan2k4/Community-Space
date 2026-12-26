"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function SpaceSubNav({ spaceId }: { spaceId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/spaces/${spaceId}`;
  const items = [
    { href: base, label: "Overview" },
    { href: `${base}/edit`, label: "Details" },
    { href: `${base}/photos`, label: "Photos" },
    { href: `${base}/availability`, label: "Availability" },
    { href: `${base}/verification`, label: "Verification" },
  ];
  return (
    <nav aria-label="Manage space" className="-mx-4 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1">
        {items.map((i) => {
          const active = pathname === i.href;
          return (
            <li key={i.href}>
              <Link
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex h-10 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors",
                  active ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {i.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
