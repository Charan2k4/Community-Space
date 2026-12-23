"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/common/confirm-action";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  MAX_PHOTOS_PER_SPACE,
  PHOTO_MAX_BYTES,
  PHOTO_MIME_TYPES,
  SPACE_PHOTOS_BUCKET,
  fileExtensionFor,
  spacePhotoUrl,
} from "@/lib/supabase/storage";
import { addSpacePhoto, deleteSpacePhoto, reorderSpacePhotos } from "../actions";

interface Photo {
  id: string;
  storage_path: string;
}

export function PhotoManager({ spaceId, photos: initial }: { spaceId: string; photos: Photo[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState(initial);
  const [uploads, setUploads] = useState<{ name: string; preview: string }[]>([]);
  const [pending, startTransition] = useTransition();
  const remaining = MAX_PHOTOS_PER_SPACE - photos.length;

  function onFiles(list: FileList | null) {
    if (!list?.length) return;
    const files = Array.from(list);
    const valid: File[] = [];
    for (const f of files) {
      if (!(PHOTO_MIME_TYPES as readonly string[]).includes(f.type)) toast.error(`${f.name}: use JPG, PNG or WebP.`);
      else if (f.size > PHOTO_MAX_BYTES) toast.error(`${f.name}: images must be under 5 MB.`);
      else valid.push(f);
    }
    if (valid.length > remaining) {
      toast.error(`You can add ${remaining} more photo${remaining === 1 ? "" : "s"} (maximum ${MAX_PHOTOS_PER_SPACE}).`);
      valid.splice(remaining);
    }
    if (!valid.length) return;

    const previews = valid.map((f) => ({ name: f.name, preview: URL.createObjectURL(f) }));
    setUploads(previews);
    startTransition(async () => {
      const supabase = createClient();
      let added = 0;
      for (const file of valid) {
        // Storage policy: only managers of this space may write under "<spaceId>/".
        const path = `${spaceId}/${crypto.randomUUID()}.${fileExtensionFor(file.type)}`;
        const { error } = await supabase.storage
          .from(SPACE_PHOTOS_BUCKET)
          .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
        if (error) {
          toast.error(`${file.name}: upload failed.`);
          continue;
        }
        const r = await addSpacePhoto(spaceId, path);
        if (!r.ok) {
          toast.error(`${file.name}: ${r.error}`);
          continue;
        }
        added++;
        setPhotos((p) => [...p, { id: r.data.id, storage_path: path }]);
      }
      previews.forEach((p) => URL.revokeObjectURL(p.preview));
      setUploads([]);
      if (added) toast.success(`${added} photo${added === 1 ? "" : "s"} added.`);
      router.refresh();
    });
  }

  function move(index: number, to: number) {
    if (to < 0 || to >= photos.length) return;
    const next = [...photos];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    const previous = photos;
    setPhotos(next);
    startTransition(async () => {
      const r = await reorderSpacePhotos(spaceId, next.map((p) => p.id));
      if (!r.ok) {
        setPhotos(previous);
        toast.error(r.error);
      } else {
        toast.success(to === 0 ? "Cover photo updated." : r.message);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-5">
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-8 text-center",
          remaining <= 0 && "opacity-60",
        )}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (remaining > 0 && !pending) onFiles(e.dataTransfer.files);
        }}
      >
        <Upload className="size-8 text-muted-foreground" aria-hidden="true" />
        <div>
          <p className="font-medium">Drag photos here or choose files</p>
          <p className="text-sm text-muted-foreground">
            JPG, PNG or WebP up to 5 MB each · {photos.length}/{MAX_PHOTOS_PER_SPACE} used
          </p>
        </div>
        <Button type="button" onClick={() => inputRef.current?.click()} disabled={pending || remaining <= 0}>
          {pending && uploads.length ? <Loader2 className="animate-spin" /> : <Upload />} Choose photos
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={PHOTO_MIME_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {photos.length + uploads.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-label="Photos">
          {photos.map((p, i) => (
            <li key={p.id} className="group overflow-hidden rounded-lg border bg-card">
              <div className="relative aspect-[4/3] bg-muted">
                <Image src={spacePhotoUrl(p.storage_path)!} alt={`Photo ${i + 1}`} fill sizes="(min-width: 1024px) 20vw, 45vw" className="object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium">
                    <Star className="size-3 fill-warning text-warning" aria-hidden="true" /> Cover
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1 p-1.5">
                <div className="flex">
                  <Button size="icon-sm" variant="ghost" onClick={() => move(i, i - 1)} disabled={pending || i === 0} aria-label="Move earlier">
                    <ArrowLeft />
                  </Button>
                  <Button size="icon-sm" variant="ghost" onClick={() => move(i, i + 1)} disabled={pending || i === photos.length - 1} aria-label="Move later">
                    <ArrowRight />
                  </Button>
                  {i !== 0 && (
                    <Button size="icon-sm" variant="ghost" onClick={() => move(i, 0)} disabled={pending} aria-label="Make cover photo">
                      <Star />
                    </Button>
                  )}
                </div>
                <ConfirmAction
                  trigger={
                    <Button size="icon-sm" variant="ghost" className="text-destructive hover:text-destructive" aria-label="Delete photo" disabled={pending}>
                      <Trash2 />
                    </Button>
                  }
                  title="Delete this photo?"
                  description="The photo will be removed from your listing permanently."
                  confirmLabel="Delete"
                  destructive
                  action={() => deleteSpacePhoto(p.id)}
                  onSuccess={() => {
                    setPhotos((list) => list.filter((x) => x.id !== p.id));
                    router.refresh();
                  }}
                />
              </div>
            </li>
          ))}
          {uploads.map((u) => (
            <li key={u.preview} className="overflow-hidden rounded-xl border bg-card">
              <div className="relative aspect-[4/3] bg-muted">
                {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
                <img src={u.preview} alt="" className="size-full object-cover opacity-60" />
                <div className="absolute inset-0 grid place-items-center">
                  <Loader2 className="size-6 animate-spin" aria-label={`Uploading ${u.name}`} />
                </div>
              </div>
              <p className="truncate p-2 text-xs text-muted-foreground">{u.name}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
