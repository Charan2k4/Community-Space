"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2, Paperclip, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { EVIDENCE_MAX_BYTES, EVIDENCE_MIME_TYPES, VERIFICATION_EVIDENCE_BUCKET, fileExtensionFor } from "@/lib/supabase/storage";
import { addEvidence, removeEvidence } from "../actions";

export interface EvidenceFile {
  id: string;
  file_name: string;
}

/** Files supporting one checklist answer. They go straight to a private bucket and are never public. */
export function EvidenceField({ spaceId, requestId, itemKey, itemTitle, files }: { spaceId: string; requestId: string; itemKey: string; itemTitle: string; files: EvidenceFile[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  function upload(file: File | undefined) {
    if (!file) return;
    const mimeType = EVIDENCE_MIME_TYPES.find((t) => t === file.type);
    if (!mimeType) return void toast.error("Use a JPG, PNG, WebP or PDF file.");
    if (file.size > EVIDENCE_MAX_BYTES) return void toast.error("Files must be under 5 MB.");
    startTransition(async () => {
      const storagePath = `${spaceId}/${requestId}/${crypto.randomUUID()}.${fileExtensionFor(mimeType)}`;
      const { error } = await createClient().storage.from(VERIFICATION_EVIDENCE_BUCKET).upload(storagePath, file, { contentType: mimeType, upsert: false });
      if (error) return void toast.error(`${file.name}: upload failed.`);
      const r = await addEvidence({ requestId, itemKey, storagePath, fileName: file.name.slice(0, 200), mimeType, sizeBytes: file.size });
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const r = await removeEvidence(id);
      if (r.ok) toast.success(r.message);
      else toast.error(r.error);
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      <EvidenceLinks files={files} onRemove={pending ? undefined : remove} />
      <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => input.current?.click()}>
        {pending ? <Loader2 className="animate-spin" /> : <Paperclip />} Add evidence
      </Button>
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={EVIDENCE_MIME_TYPES.join(",")}
        aria-label={`Evidence for ${itemTitle}`}
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function EvidenceLinks({ files, onRemove }: { files: EvidenceFile[]; onRemove?: (id: string) => void }) {
  if (files.length === 0) return null;
  return (
    <ul className="space-y-1 text-sm">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-2">
          <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <a href={`/evidence/${f.id}`} target="_blank" rel="noopener" className="truncate text-primary hover:underline">
            {f.file_name}
          </a>
          {onRemove && (
            <Button type="button" size="icon-sm" variant="ghost" onClick={() => onRemove(f.id)} aria-label={`Remove ${f.file_name}`}>
              <Trash2 />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
