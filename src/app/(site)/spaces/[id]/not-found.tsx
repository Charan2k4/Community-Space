import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function SpaceNotFound() {
  return (
    <div className="container-page py-16">
      <EmptyState
        icon={SearchX}
        title="We couldn't find that space"
        description="It may have been unpublished or removed by its provider, or the link may be incorrect."
        action={
          <Button asChild>
            <Link href="/explore">Explore other spaces</Link>
          </Button>
        }
      />
    </div>
  );
}
