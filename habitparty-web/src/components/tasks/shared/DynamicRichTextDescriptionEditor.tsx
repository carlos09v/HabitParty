"use client";

import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";

export const DynamicRichTextDescriptionEditor = dynamic(
  () =>
    import("@/components/tasks/shared/RichTextDescriptionEditor").then(
      (mod) => ({ default: mod.RichTextDescriptionEditor }),
    ),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex flex-col min-h-[108px] rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/40 overflow-hidden"
        aria-busy="true"
      >
        <div className="flex items-center justify-between px-2.5 py-2 border-b border-neutral-700/60 dark:border-white/[0.08] bg-surface/60">
          <div className="flex items-center gap-1.5">
            <div className="h-4 w-4 rounded bg-neutral-700/50 animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-4 rounded bg-neutral-700/50 animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-4 rounded bg-neutral-700/50 animate-pulse motion-reduce:animate-none" />
            <div className="h-4 w-4 rounded bg-neutral-700/40 animate-pulse motion-reduce:animate-none" />
          </div>
          <Loader2
            size={12}
            aria-hidden="true"
            className="motion-safe:animate-spin text-neutral-400"
          />
        </div>
        <div className="flex flex-col gap-2 p-2.5">
          <div className="h-3 w-4/5 rounded bg-neutral-700/40 animate-pulse motion-reduce:animate-none" />
          <div className="h-3 w-3/5 rounded bg-neutral-700/30 animate-pulse motion-reduce:animate-none" />
        </div>
      </div>
    ),
  },
);
