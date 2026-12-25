import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";
import { APP_ACTION_PRIMARY } from "@/components/ui/appActionStyles";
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
      className="app-card flex flex-col items-center justify-center max-w-lg mx-auto my-12 rounded-2xl border-danger-500/35 p-6 sm:p-8 text-center gap-4"
    >
      <div className="w-12 h-12 rounded-xl bg-danger-500/12 border border-danger-500/30 flex items-center justify-center text-danger-500 dark:text-rose-400">
        <AlertTriangle size={24} aria-hidden="true" />
      </div>
      <div>
        <h1 className="display-heading text-subtitle-s font-bold text-neutral-50">
          {title}
        </h1>
        <p className="editorial-prose max-w-[68ch] text-xs text-neutral-300 mt-1 leading-relaxed">
          {description}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <RetryRefreshButton label={retryLabel} className={APP_ACTION_PRIMARY} />
        {extraAction}
      </div>
    </div>
  );
}
