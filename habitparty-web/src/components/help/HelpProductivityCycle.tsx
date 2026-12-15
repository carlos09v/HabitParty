import { getTranslations } from "next-intl/server";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { HELP_PRODUCTIVITY_STEPS } from "@/constants/helpConfig";
import type { AppLocale } from "@/i18n/config";
import { cn } from "@/utils";

interface HelpProductivityCycleProps {
  locale: AppLocale;
}

export async function HelpProductivityCycle({
  locale,
}: HelpProductivityCycleProps) {
  const t = await getTranslations({ locale, namespace: "help.cycle" });

  return (
    <section
      aria-labelledby="help-cycle-heading"
      className="flex flex-col gap-3"
    >
      <AppSectionHeader title={t("title")} titleId="help-cycle-heading" />

      <div className="app-card rounded-2xl overflow-hidden">
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 m-0 p-0 list-none">
          {HELP_PRODUCTIVITY_STEPS.map((stepItem, index) => (
            <li
              key={stepItem.step}
              className={cn(
                "p-4 sm:p-5 flex flex-col gap-1.5 border-neutral-700/70 dark:border-white/8",
                index > 0 && "border-t",
                index === 1 && "sm:border-t-0 sm:border-l",
                index === 2 && "sm:border-t lg:border-t-0 lg:border-l",
                index === 3 && "sm:border-t sm:border-l lg:border-t-0",
              )}
            >
              <span className="font-mono text-xs font-semibold tabular-nums text-primary dark:text-primary-light">
                {String(stepItem.step).padStart(2, "0")}
              </span>
              <h3 className="text-body-s font-bold text-neutral-50 leading-snug">
                {t(`steps.${stepItem.step}.title` as "steps.1.title")}
              </h3>
              <p className="editorial-prose text-xs text-neutral-300 leading-relaxed">
                {t(
                  `steps.${stepItem.step}.description` as "steps.1.description",
                )}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
