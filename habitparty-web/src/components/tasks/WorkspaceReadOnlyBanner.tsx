import { Crown, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_PRIMARY } from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

export interface WorkspaceReadOnlyBannerProps {
  onOpenUpgrade: () => void;
}

/**
 * Banner de aviso exibido no topo do Quadro de Tarefas quando o workspace ativo
 * está em modo somente-leitura (3º+ workspace sem assinatura VIP ativa).
 */
export function WorkspaceReadOnlyBanner({
  onOpenUpgrade,
}: WorkspaceReadOnlyBannerProps) {
  const t = useTranslations("tasks.container");

  return (
    <div className="shrink-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 sm:px-4 sm:py-3 rounded-xl bg-amber-500/[0.08] border border-amber-500/35 dark:bg-gold/[0.08] dark:border-gold/35">
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <Lock
          size={16}
          aria-hidden="true"
          className="text-gold-ink dark:text-gold shrink-0 mt-0.5 sm:mt-0"
        />
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-body-s font-bold text-neutral-50">
              {t("readOnlyTitle")}
            </span>
            <span className="font-mono text-label-g font-semibold px-1.5 py-0.5 rounded bg-amber-500/12 text-gold-ink border border-amber-500/35 dark:bg-gold/12 dark:text-gold dark:border-gold/35 leading-none">
              VIP
            </span>
          </div>
          <p className="editorial-prose text-xs text-neutral-300 mt-0.5">
            {t("readOnlyDescription")}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenUpgrade}
        className={cn(APP_ACTION_PRIMARY, "shrink-0")}
      >
        <Crown size={14} className="shrink-0" aria-hidden="true" />
        <span>{t("reactivatePremium")}</span>
      </button>
    </div>
  );
}
