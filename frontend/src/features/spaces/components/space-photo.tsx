import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { spacePhotoUrl } from "@/lib/supabase/storage";

export function SpacePhoto({
  path,
  alt,
  className,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  priority = false,
}: {
  path: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const url = spacePhotoUrl(path);
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,var(--accent),transparent_60%),radial-gradient(circle_at_80%_80%,var(--marigold-soft),transparent_55%)]">
          <div className="flex flex-col items-center gap-1 text-muted-foreground">
            <ImageIcon className="size-7" aria-hidden="true" />
            <span className="text-xs">No photo yet</span>
          </div>
        </div>
      )}
    </div>
  );
}
