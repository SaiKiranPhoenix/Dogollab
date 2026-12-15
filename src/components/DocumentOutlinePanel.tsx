"use client";

import { ListTree, X } from "lucide-react";
import type { DocumentHeading } from "@/lib/outline";

interface DocumentOutlinePanelProps {
  open: boolean;
  headings: DocumentHeading[];
  onClose: () => void;
  onJumpToHeading: (heading: DocumentHeading) => void;
}

export function DocumentOutlinePanel({
  open,
  headings,
  onClose,
  onJumpToHeading,
}: DocumentOutlinePanelProps) {
  if (!open) {
    return null;
  }

  return (
    <aside
      aria-label="Document outline"
      data-lenis-prevent
      className="no-print w-full rounded-2xl border border-[#E3E6F0] bg-white p-4 shadow-xs lg:sticky lg:top-20 lg:w-64 lg:shrink-0"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#E3E6F0] pb-3">
        <div className="flex items-center gap-2">
          <ListTree className="h-4 w-4 text-[#625efd]" aria-hidden="true" />
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#0E152B]">
            Outline
          </h2>
          <span className="rounded-full bg-[#F7F8FC] px-2 py-0.5 text-[11px] font-medium text-[#5B6275]">
            {headings.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close document outline"
          className="rounded-md p-1 text-[#5B6275] transition-colors hover:bg-neutral-100 hover:text-[#0E152B]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {headings.length === 0 ? (
        <p className="mt-3 text-xs leading-relaxed text-[#5B6275]">
          Add an <span className="font-mono font-medium text-[#0E152B]">H1</span>{" "}
          or <span className="font-mono font-medium text-[#0E152B]">H2</span>{" "}
          heading to generate a live table of contents.
        </p>
      ) : (
        <nav className="mt-3 max-h-[60vh] space-y-1 overflow-y-auto pr-1">
          {headings.map((heading) => (
            <button
              key={heading.id}
              type="button"
              onClick={() => onJumpToHeading(heading)}
              className={`block w-full truncate rounded-lg py-1.5 text-left text-xs transition-colors duration-150 hover:bg-[#625efd]/8 hover:text-[#625efd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#625efd] ${
                heading.level === 1
                  ? "px-2.5 font-semibold text-[#0E152B]"
                  : "pl-5 pr-2.5 font-normal text-[#5B6275]"
              }`}
              title={heading.text}
            >
              {heading.text}
            </button>
          ))}
        </nav>
      )}
    </aside>
  );
}
