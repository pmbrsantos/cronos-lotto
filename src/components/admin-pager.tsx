import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function AdminPager({ label, page, pageSize, shown, total, busy, onPage }: {
  label: string; page: number; pageSize: number; shown: number; total: number; busy?: boolean; onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const offset = (page - 1) * pageSize;
  return (
    <nav aria-label={`${label} pagination`} className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {shown ? `${offset + 1}–${offset + shown} of ${total} ${label}` : `${total} ${label}`}
      </p>
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" title="Previous page" aria-label="Previous page" disabled={page <= 1 || busy} onClick={() => onPage(page - 1)}><ChevronLeft /></Button>
        <span className="text-sm">Page {page} of {pages}</span>
        <Button variant="outline" size="icon" title="Next page" aria-label="Next page" disabled={page >= pages || busy} onClick={() => onPage(page + 1)}><ChevronRight /></Button>
      </div>
    </nav>
  );
}
