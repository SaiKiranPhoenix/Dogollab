"use client";

import { ArrowRight, CheckSquare, FileSpreadsheet, Layers, Sparkles, Target } from "lucide-react";
import { DOCUMENT_TEMPLATES, type DocumentTemplate } from "@/lib/templates";

interface StarterTemplatesStripProps {
  creatingTemplateId: string | null;
  onSelectTemplate: (template: DocumentTemplate) => void;
  onStartBlank: () => void;
  creatingBlank: boolean;
}

const TEMPLATE_ICONS: Record<string, typeof Sparkles> = {
  "meeting-notes": CheckSquare,
  "product-spec": Layers,
  "weekly-update": FileSpreadsheet,
  "decision-brief": Target,
};

export function StarterTemplatesStrip({
  creatingTemplateId,
  onSelectTemplate,
  onStartBlank,
  creatingBlank,
}: StarterTemplatesStripProps) {
  const busy = creatingBlank || creatingTemplateId !== null;

  return (
    <section aria-labelledby="starter-templates-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[#625efd]" aria-hidden="true" />
          <h2
            id="starter-templates-heading"
            className="text-sm font-semibold text-[#0E152B]"
          >
            Start from a template
          </h2>
          <span className="rounded-full bg-[#625efd]/8 px-2 py-0.5 text-[11px] font-medium text-[#625efd]">
            1-click setup
          </span>
        </div>
        <button
          type="button"
          onClick={onStartBlank}
          disabled={busy}
          className="text-xs font-medium text-[#5B6275] transition-colors hover:text-[#625efd] disabled:opacity-50"
        >
          {creatingBlank ? "Opening blank page..." : "Or start with a blank doc ->"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {DOCUMENT_TEMPLATES.map((template) => {
          const Icon = TEMPLATE_ICONS[template.id] ?? FileSpreadsheet;
          const isCreating = creatingTemplateId === template.id;

          return (
            <button
              key={template.id}
              type="button"
              onClick={() => onSelectTemplate(template)}
              disabled={busy}
              className="group relative flex flex-col justify-between rounded-xl border border-[#E3E6F0] bg-white p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#625efd]/45 hover:shadow-md hover:shadow-[#625efd]/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#625efd] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-black/5"
                    style={{
                      backgroundColor: `${template.accentColor}14`,
                      color: template.accentColor,
                    }}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-[#E3E6F0] bg-[#F7F8FC] px-2 py-0.5 text-[10px] font-medium text-[#5B6275]">
                    {template.badgeText}
                  </span>
                </div>

                <h3 className="mt-3 text-sm font-semibold text-[#0E152B] transition-colors group-hover:text-[#625efd]">
                  {template.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5B6275]">
                  {template.description}
                </p>
              </div>

              <div className="mt-3.5 flex items-center justify-between border-t border-[#E3E6F0]/70 pt-2.5 text-[11px] font-medium text-[#5B6275] group-hover:text-[#625efd]">
                <span>{template.category}</span>
                <span className="inline-flex items-center gap-1">
                  {isCreating ? "Creating..." : "Use template"}
                  <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
