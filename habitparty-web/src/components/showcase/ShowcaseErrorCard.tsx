import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { RetryRefreshButton } from "@/components/ui/RetryRefreshButton";

interface ShowcaseErrorCardProps {
  title: string;
  description: string;
  retryLabel: string;
  extraAction?: ReactNode;
}

/**
 * Card padronizado de erro recuperável para as rotas `/profile` e `/profile/[username]`.
 */
export function ShowcaseErrorCard({
  title,
  description,
  retryLabel,
  extraAction,
}: ShowcaseErrorCardProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center max-w-lg mx-auto my-12 rounded-2xl border border-red-500/35 bg-card dark:bg-surface/60 p-8 text-center gap-4"
    >
      <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-700 dark:text-red-400">
        <AlertTriangle size={26} aria-hidden="true" />
      </div>
      <div>
        <h1 className="text-xl font-extrabold text-neutral-100">{title}</h1>
        <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
          {description}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <RetryRefreshButton
          label={retryLabel}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold bg-gold text-on-gold hover:bg-amber-300 shadow-glow-gold-xs transition-colors cursor-pointer disabled:opacity-60"
        />
        {extraAction}
      </div>
    </div>
  );
}
