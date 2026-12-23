import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { spacePhotoUrl } from "@/lib/supabase/storage";

export function SpacePhoto({
  path,
  alt,
  className,
  sizes = "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw",
  eager = false,
}: {
  path: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  /** Above-the-fold images: load immediately instead of lazily. */
  eager?: boolean;
}) {
  const url = spacePhotoUrl(path);
  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {url ? (
        <Image src={url} alt={alt} fill sizes={sizes} loading={eager ? "eager" : undefined} className="object-cover" />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-secondary">
          <div className="flex flex-col items-center gap-1 text-muted-foreground">
            <ImageIcon className="size-7" aria-hidden="true" />
            <span className="text-xs">No photo yet</span>
          </div>
        </div>
      )}
    </div>
  );
}
