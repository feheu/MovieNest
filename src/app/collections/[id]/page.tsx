import { Suspense } from "react";
import CollectionDetailClient from "./CollectionDetailClient";

export default function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#09090b] text-white">
          <p className="animate-pulse text-zinc-400">
            Loading collection...
          </p>
        </main>
      }
    >
      <CollectionDetailClient params={params} />
    </Suspense>
  );
}
