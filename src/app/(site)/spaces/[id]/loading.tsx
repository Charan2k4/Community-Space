import { Skeleton } from "@/components/ui/skeleton";

export default function SpaceLoading() {
  return (
    <div className="container-page py-6 md:py-10" aria-busy="true" aria-label="Loading space">
      <Skeleton className="mb-4 h-4 w-32" />
      <Skeleton className="mb-2 h-6 w-40" />
      <Skeleton className="mb-6 h-10 w-2/3" />
      <Skeleton className="aspect-[16/9] w-full rounded-2xl md:aspect-[21/9]" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-16 w-full" />
        </div>
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    </div>
  );
}
