"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  PHOTO_MIME_TYPES,
  PROFILE_PHOTO_MAX_BYTES,
  PROFILE_PHOTOS_BUCKET,
  fileExtensionFor,
  profilePhotoUrl,
} from "@/lib/supabase/storage";
import { initials } from "@/lib/format";
import { setProfilePhoto } from "../actions";

export function ProfilePhotoUploader({ userId, name, photo }: { userId: string; name: string; photo: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [preview, setPreview] = useState<string | null>(null);

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > PROFILE_PHOTO_MAX_BYTES) {
      toast.error("Please choose an image under 2 MB.");
      return;
    }
    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);
    startTransition(async () => {
      const supabase = createClient();
      // Storage policy only allows writes inside the user's own folder.
      const path = `${userId}/${crypto.randomUUID()}.${fileExtensionFor(file.type)}`;
      const { error: uploadError } = await supabase.storage
        .from(PROFILE_PHOTOS_BUCKET)
        .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
      if (uploadError) {
        toast.error("Upload failed. Please try again.");
        setPreview(null);
        URL.revokeObjectURL(localUrl);
        return;
      }
      const r = await setProfilePhoto(path);
      if (!r.ok) {
        await supabase.storage.from(PROFILE_PHOTOS_BUCKET).remove([path]);
        toast.error(r.error);
        setPreview(null);
      } else {
        toast.success(r.message);
        router.refresh();
      }
      URL.revokeObjectURL(localUrl);
    });
  }

  function remove() {
    startTransition(async () => {
      const r = await setProfilePhoto(null);
      if (r.ok) {
        toast.success(r.message);
        setPreview(null);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  const src = preview ?? profilePhotoUrl(photo) ?? undefined;

  return (
    <div className="flex items-center gap-5">
      <div className="relative">
        <Avatar className="size-20">
          <AvatarImage src={src} alt="" className="object-cover" />
          <AvatarFallback className="text-lg">{initials(name)}</AvatarFallback>
        </Avatar>
        {pending && (
          <div className="absolute inset-0 grid place-items-center rounded-full bg-background/70">
            <Loader2 className="size-5 animate-spin" />
          </div>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={pending}>
            <Camera /> {photo ? "Change photo" : "Upload photo"}
          </Button>
          {photo && (
            <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={pending}>
              <Trash2 /> Remove
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">JPG, PNG or WebP, up to 2 MB.</p>
        <input
          ref={inputRef}
          type="file"
          accept={PHOTO_MIME_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            onFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );
}
