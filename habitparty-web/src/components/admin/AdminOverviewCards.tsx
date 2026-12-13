import { CheckCircle2, Crown, HardDrive, Mail, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ADMIN_DATABASE_LIMIT_BYTES } from "@/constants/admin";
import type { AppLocale } from "@/i18n/config";
import type { AdminOverviewDTO } from "@/types/admin";
import type { DateFormat } from "@/types/ui";
import { cn } from "@/utils";
import { formatShortDate } from "@/utils/date";

interface AdminOverviewCardsProps {
  overview: AdminOverviewDTO;
  dateFormat?: DateFormat;
  userTimeZone?: string | null;
}

export async function AdminOverviewCards({
  overview,
  dateFormat,
  userTimeZone,
}: AdminOverviewCardsProps) {
  const [t, rawLocale] = await Promise.all([
    getTranslations("admin.overview"),
    getLocale(),
  ]);
  const locale = rawLocale as AppLocale;

  const isHighQuota = overview.resendQuotaPercentage >= 80;
  const isMediumQuota =
    overview.resendQuotaPercentage >= 50 && overview.resendQuotaPercentage < 80;
  const remainingEmailQuota = Math.max(
    0,
    overview.resendMonthlyQuota - overview.emailsSentThisMonth,
  );
  const completedTasksCount = Math.max(
    0,
    overview.totalTasksCount - overview.totalActiveTasksCount,
  );

  const formattedResetDate = overview.resendQuotaResetDate
    ? formatShortDate(overview.resendQuotaResetDate, {
        locale,
        dateFormat,
        timeZone: userTimeZone,
      })
    : null;

  const storageRatio =
    ADMIN_DATABASE_LIMIT_BYTES > 0
      ? overview.estimatedDatabaseSizeBytes / ADMIN_DATABASE_LIMIT_BYTES
      : 0;
  const isHighStorage = storageRatio >= 0.8;
  const isMediumStorage = storageRatio >= 0.5 && storageRatio < 0.8;

  return (
    <div className="@container">
      <div className="app-card rounded-2xl overflow-hidden grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-4">
        {/* 1. COTA RESEND */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="metric-label">{t("resendQuota.title")}</span>
              {formattedResetDate && (
                <span className="text-tiny text-gold-ink dark:text-amber-400/90 font-medium">
                  {t("resendQuota.renewsOn", { date: formattedResetDate })}
                </span>
              )}
            </div>
            <div className="w-8 h-8 rounded-lg bg-amber-500/12 dark:bg-gold/12 border border-amber-500/30 dark:border-gold/30 flex items-center justify-center text-gold-ink dark:text-amber-400 shrink-0">
              <Mail size={16} aria-hidden="true" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="metric-value text-2xl font-bold text-neutral-50 dark:text-neutral-100">
                {overview.emailsSentThisMonth.toLocaleString(locale)}
              </span>
              <span className="text-xs text-neutral-400 font-mono tabular-nums">
                / {overview.resendMonthlyQuota.toLocaleString(locale)}
              </span>
            </div>

            <ProgressBar
              percent={overview.resendQuotaPercentage}
              className="mt-3 h-1.5 bg-neutral-700/75 dark:bg-white/[0.08] relative"
              fillClassName={cn(
                "rounded-full transition-transform duration-500",
                isHighQuota
                  ? "bg-danger-500"
                  : isMediumQuota
                    ? "bg-warning-500"
                    : "bg-amber-500 dark:bg-gold",
              )}
              ariaLabel={t("resendQuota.consumed", {
                percentage: overview.resendQuotaPercentage,
              })}
            />

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mt-2 text-label-g text-neutral-400 font-normal">
              <span className="tabular-nums">
                {t("resendQuota.consumed", {
                  percentage: overview.resendQuotaPercentage,
                })}
              </span>
              <span className="tabular-nums">
                {t("resendQuota.remaining", {
                  count: remainingEmailQuota.toLocaleString(locale),
                })}
              </span>
            </div>
          </div>
        </div>

        {/* 2. TOTAL DE USUÁRIOS */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-3 border-t @xl:border-t-0 @xl:border-l border-neutral-700/70 dark:border-white/[0.08]">
          <div className="flex items-start justify-between gap-2">
            <span className="metric-label min-w-0">{t("users.title")}</span>
            <div className="w-8 h-8 rounded-lg bg-primary/15 dark:bg-primary/20 border border-primary/30 flex items-center justify-center text-primary dark:text-primary-light shrink-0">
              <Users size={16} aria-hidden="true" />
            </div>
          </div>

          <div>
            <div className="metric-value text-2xl font-bold text-neutral-50 dark:text-neutral-100">
              {overview.totalUsers.toLocaleString(locale)}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap mt-3">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-g font-semibold bg-surface text-neutral-200 border border-neutral-700 dark:bg-neutral-800/80 dark:text-neutral-300 dark:border-white/[0.08]">
                {t("users.free", { count: overview.freeUsers })}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-g font-semibold bg-amber-500/12 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/30">
                <Crown size={12} aria-hidden="true" />
                {t("users.vip", { count: overview.premiumUsers })}
              </span>
              {overview.founderUsers !== undefined &&
                overview.founderUsers > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-g font-semibold bg-amber-500/15 dark:bg-gold/20 text-gold-ink dark:text-gold border border-amber-500/40 dark:border-gold/40">
                    <Crown
                      size={12}
                      aria-hidden="true"
                      className="fill-amber-500 dark:fill-gold"
                    />
                    {t("users.founders", { count: overview.founderUsers })}
                  </span>
                )}
              {overview.adminUsers > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-g font-semibold bg-magenta/15 text-magenta dark:text-fuchsia-300 border border-magenta/35">
                  {t("users.admin", { count: overview.adminUsers })}
                </span>
              )}
              {overview.verifiedUsers !== undefined && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-g font-semibold bg-success-500/12 text-success-400 border border-success-500/35">
                  <CheckCircle2 size={11} aria-hidden="true" />
                  {t("users.verified", { count: overview.verifiedUsers })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 3. VOLUME DE TAREFAS */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-3 border-t @4xl:border-t-0 @4xl:border-l border-neutral-700/70 dark:border-white/[0.08]">
          <div className="flex items-start justify-between gap-2">
            <span className="metric-label min-w-0">{t("tasks.title")}</span>
            <div className="w-8 h-8 rounded-lg bg-info/15 border border-info/30 flex items-center justify-center text-info shrink-0">
              <CheckCircle2 size={16} aria-hidden="true" />
            </div>
          </div>

          <div>
            <div className="metric-value text-2xl font-bold text-neutral-50 dark:text-neutral-100">
              {overview.totalTasksCount.toLocaleString(locale)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mt-3 text-label-g text-neutral-400 font-normal">
              <span className="text-gold-ink dark:text-amber-400 font-semibold tabular-nums">
                {t("tasks.pending", {
                  count: overview.totalActiveTasksCount.toLocaleString(locale),
                })}
              </span>
              <span className="text-neutral-400 tabular-nums">
                {t("tasks.completed", {
                  count: completedTasksCount.toLocaleString(locale),
                })}
              </span>
            </div>
          </div>
        </div>

        {/* 4. ARMAZENAMENTO DO BANCO */}
        <div className="p-4 sm:p-5 flex flex-col justify-between gap-3 border-t @xl:border-l @4xl:border-t-0 border-neutral-700/70 dark:border-white/[0.08]">
          <div className="flex items-start justify-between gap-2">
            <span className="metric-label min-w-0">{t("storage.title")}</span>
            <div
              className={cn(
                "w-8 h-8 rounded-lg border flex items-center justify-center shrink-0",
                isHighStorage
                  ? "bg-danger-500/12 border-danger-500/30 text-danger-400"
                  : isMediumStorage
                    ? "bg-warning-500/12 border-warning-500/30 text-gold-ink dark:text-amber-400"
                    : "bg-success-500/12 border-success-500/30 text-success-400",
              )}
            >
              <HardDrive size={16} aria-hidden="true" />
            </div>
          </div>

          <div>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span
                className={cn(
                  "metric-value text-2xl font-bold",
                  isHighStorage
                    ? "text-danger-400"
                    : isMediumStorage
                      ? "text-gold-ink dark:text-amber-400"
                      : "text-success-400",
                )}
              >
                {overview.estimatedDatabaseSizeFormatted}
              </span>
              <span className="text-xs text-neutral-400 font-mono tabular-nums">
                {t("storage.limitSuffix")}
              </span>
            </div>

            <ProgressBar
              percent={storageRatio * 100}
              minVisualPercent={1}
              className="mt-3 h-1.5 bg-neutral-700/75 dark:bg-white/[0.08] relative"
              fillClassName={cn(
                "rounded-full transition-transform duration-500",
                isHighStorage
                  ? "bg-danger-500"
                  : isMediumStorage
                    ? "bg-warning-500"
                    : "bg-success-500",
              )}
              ariaLabel={t("storage.title")}
            />

            <p className="mt-2 text-label-g text-neutral-400 leading-tight font-normal">
              {t("storage.description")}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
