import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { DrawRow, Loading, PageHeader } from "@/components/lotto";
import { drawsQuery } from "@/lib/api";

export const Route = createFileRoute("/draws/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Draw History — CRO Lotto" },
      { name: "description", content: "Browse every past CRO Lotto draw, winning numbers and prize pools." },
      { property: "og:title", content: "Draw History — CRO Lotto" },
      { property: "og:description", content: "All past CRO Lotto draws with winning numbers and prize pools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Draws,
});

const PAGE = 12;

function Draws() {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useQuery(drawsQuery(PAGE, page * PAGE));
  return (
    <>
      <PageHeader title="Draw History" subtitle="Browse all past lottery draws" />
      <div className="mx-auto max-w-5xl space-y-3 px-4 pb-16">
        {isLoading ? <Loading /> : data?.map((d) => <DrawRow key={d.id} draw={d} />)}
        <div className="flex justify-center gap-3 pt-4">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40">Newer</button>
          <button disabled={(data?.length ?? 0) < PAGE} onClick={() => setPage((p) => p + 1)} className="rounded-lg border px-4 py-2 text-sm disabled:opacity-40">Older</button>
        </div>
      </div>
    </>
  );
}
