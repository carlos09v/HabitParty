"use client";

import {
  Calendar,
  Check,
  Copy,
  Crown,
  Database,
  ExternalLink,
  EyeOff,
  Mail,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { StorageUsageBar } from "@/components/admin/StorageUsageBar";
import {
  APP_ACTION_SECONDARY,
  APP_ICON_BUTTON,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { FounderBadge } from "@/components/ui/FounderBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  UserPlanBadge,
  UserRoleBadge,
  UserVerifiedBadge,
} from "@/components/ui/UserStatusBadges";
import {
  ADMIN_STORAGE_BREAKDOWN_CONFIG,
  type AdminStorageBreakdownKey,
  FREE_USER_MAX_ACTIVE_REMINDERS,
  PREMIUM_USER_MAX_ACTIVE_REMINDERS,
} from "@/constants/admin";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { AdminUserDetailDTO, EmailDispatchLogDTO } from "@/types/admin";
import { cn, formatDateTime } from "@/utils";
import { formatStorageBytes } from "@/utils/adminUtils";

const KNOWN_MODAL_STATUS_KEYS = new Set([
  "ACTIVE",
  "PAST_DUE",
  "CANCELED",
  "CANCELLED",
  "TRIALING",
  "INCOMPLETE",
  "INACTIVE",
] as const);

function getModalSubscriptionStatusTone(code: string): string {
  if (code === "ACTIVE") {
    return "bg-success-500/12 text-success-400 border-success-500/35";
  }
  if (code === "TRIALING") {
    return "bg-info/12 text-info border-info/35";
  }
  if (code === "PAST_DUE" || code === "INCOMPLETE") {
    return "bg-warning-500/12 text-gold-ink dark:text-amber-300 border-warning-500/35";
  }
  if (code === "CANCELED" || code === "CANCELLED") {
    return "bg-danger-500/12 text-danger-400 border-danger-500/35";
  }
  return "bg-surface text-neutral-300 border-neutral-700 dark:bg-neutral-800/80 dark:border-white/[0.08]";
}

type AdminModalTranslator = ReturnType<
  typeof useTranslations<"admin.userModal">
>;

function getLocalizedSubject(
  log: EmailDispatchLogDTO,
  t: AdminModalTranslator,
): string {
  const lowerSubject = log.subject.toLowerCase();

  if (
    log.emailType === "EMAIL_VERIFICATION" ||
    lowerSubject.includes("confirme seu e-mail") ||
    lowerSubject.includes("confirm your email")
  ) {
    return t("emails.subjects.EMAIL_VERIFICATION");
  }

  if (
    log.emailType === "PASSWORD_RESET" ||
    lowerSubject.includes("recuperação de senha") ||
    lowerSubject.includes("password reset")
  ) {
    return t("emails.subjects.PASSWORD_RESET");
  }

  if (
    log.emailType === "TASK_REMINDER" ||
    lowerSubject.startsWith("lembrete de tarefa:") ||
    lowerSubject.startsWith("task reminder:")
  ) {
    const taskName = log.subject
      .replace(/^(lembrete de tarefa:\s*|task reminder:\s*)/i, "")
      .trim();
    return t("emails.subjects.TASK_REMINDER", { task: taskName });
  }

  if (log.emailType === "SYSTEM") {
    return t("emails.subjects.SYSTEM");
  }

  return log.subject;
}

function getLocalizedErrorMessage(
  rawError: string | null | undefined,
  t: AdminModalTranslator,
): string | null {
  if (!rawError) return null;

  const err = rawError.trim();
  const lower = err.toLowerCase();

  if (
    lower.includes("falha ao enviar e-mail de verificação via resend") ||
    lower.includes("failed to send verification email")
  ) {
    return t("emails.errors.verificationFailed");
  }

  if (
    lower.includes(
      "falha ao enviar e-mail de redefinição de senha via resend",
    ) ||
    lower.includes("failed to send password reset email")
  ) {
    return t("emails.errors.passwordResetFailed");
  }

  if (
    lower.includes("falha ao enviar e-mail via resend") ||
    lower.includes("falha no provedor resend") ||
    lower.includes("failed to send email")
  ) {
    return t("emails.errors.resendProviderFailed");
  }

  const quotaMatch =
    err.match(/cota mensal de (\d+) lembretes excedida para o plano (.*)/i) ??
    err.match(/monthly quota of (\d+) reminders exceeded for plan (.*)/i);
  if (quotaMatch) {
    return t("emails.errors.quotaExceeded", {
      max: quotaMatch[1],
      plan: quotaMatch[2],
    });
  }

  return rawError;
}

interface AdminUserDetailModalProps {
  detail: AdminUserDetailDTO | null;
  isOpen: boolean;
  onClose: () => void;
}

export function AdminUserDetailModal({
  detail,
  isOpen,
  onClose,
}: AdminUserDetailModalProps) {
  const t = useTranslations("admin.userModal");
  const tStatuses = useTranslations("admin.usersTable.subscriptionStatuses");
  const locale = useLocale() as AppLocale;
  const headingId = useId();
  const { dateFormat } = useDateFormat();
  const { timeFormat } = useTimeFormat();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const emailCopy = useCopyFeedback();
  const idCopy = useCopyFeedback();
  const [emailFilterState, setEmailFilterState] = useState<{
    userId: string;
    status: "ALL" | "FAILED";
  } | null>(null);

  if (!isOpen || !detail) return null;

  const { summary, storage, recentEmailLogs } = detail;

  const failedEmailLogs = recentEmailLogs.filter(
    (log) => log.status !== "SENT",
  );
  const activeEmailFilter =
    emailFilterState?.userId === summary.id && failedEmailLogs.length > 0
      ? emailFilterState.status
      : "ALL";
  const visibleEmailLogs =
    activeEmailFilter === "FAILED" ? failedEmailLogs : recentEmailLogs;
  const maxActiveReminders = summary.isPremium
    ? PREMIUM_USER_MAX_ACTIVE_REMINDERS
    : FREE_USER_MAX_ACTIVE_REMINDERS;

  const normalizedStatus = summary.subscriptionStatus?.trim().toUpperCase();
  const subscriptionStatusLabel = normalizedStatus
    ? KNOWN_MODAL_STATUS_KEYS.has(
        normalizedStatus as
          | "ACTIVE"
          | "PAST_DUE"
          | "CANCELED"
          | "CANCELLED"
          | "TRIALING"
          | "INCOMPLETE"
          | "INACTIVE",
      )
      ? tStatuses(normalizedStatus as "ACTIVE")
      : normalizedStatus
    : null;

  const hiddenHistoryCount = Math.max(0, storage.hiddenHistoryCount ?? 0);
  const visibleHistoryCount = Math.max(
    0,
    storage.historyCount - hiddenHistoryCount,
  );

  const storageMetricsByKey: Record<
    AdminStorageBreakdownKey,
    {
      bytes: number;
      count: number;
      subLabel?: string;
      subTooltip?: string;
    }
  > = {
    tasks: { bytes: storage.tasksBytes, count: storage.tasksCount },
    checklists: {
      bytes: storage.checklistsBytes,
      count: storage.checklistsCount,
    },
    workspaces: {
      bytes: storage.workspacesBytes,
      count: storage.workspacesCount,
    },
    history: {
      bytes: storage.historyBytes,
      count: storage.historyCount,
      ...(hiddenHistoryCount > 0
        ? {
            subLabel: t("storage.historyVisibility", {
              visible: visibleHistoryCount,
              hidden: hiddenHistoryCount,
            }),
            subTooltip: t("storage.historyHiddenTooltip"),
          }
        : {}),
    },
    inventory: { bytes: storage.inventoryBytes, count: storage.inventoryCount },
    focus: { bytes: storage.focusBytes, count: storage.focusCount },
    userRow: { bytes: storage.userRowBytes, count: 1 },
  };

  const storageItems = ADMIN_STORAGE_BREAKDOWN_CONFIG.map((cfg) => ({
    ...cfg,
    ...storageMetricsByKey[cfg.key],
  }));

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      showCloseButton={false}
      ariaLabelledBy={headingId}
      borderColor="border-neutral-700/80 dark:border-white/8"
      className="bg-card dark:bg-surface rounded-2xl max-h-[90dvh]"
      bodyClassName="p-0 sm:p-0 flex flex-col overflow-hidden"
    >
      {/* HEADER */}
      <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-neutral-700/70 dark:border-white/[0.08] bg-surface/50 dark:bg-surface/90 shrink-0">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <UserAvatar
            src={summary.profilePhotoUrl}
            name={summary.fullName}
            size="md"
            hasRing={summary.isPremium}
            frameId="none"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3
                id={headingId}
                className="text-base sm:text-lg font-bold text-neutral-50 dark:text-neutral-100 truncate max-w-full"
              >
                {summary.fullName}
              </h3>
              <UserVerifiedBadge
                isVerified={summary.emailVerified}
                verifiedLabel={t("badges.verified")}
                unverifiedLabel={t("badges.unverified")}
              />
              {summary.isFounder ? (
                <div className="inline-flex items-center gap-1.5 flex-wrap">
                  <FounderBadge size="sm" />
                  <span className="text-tiny font-semibold text-neutral-300">
                    {summary.isPremium
                      ? t("badges.founderPremiumActive")
                      : t("badges.founderFreeAccess")}
                  </span>
                </div>
              ) : (
                <UserPlanBadge
                  isPremium={summary.isPremium}
                  premiumLabel={t("badges.premiumVip")}
                  freeLabel={t("badges.free")}
                />
              )}
              <UserRoleBadge
                role={summary.role}
                adminLabel={t("badges.admin")}
              />
            </div>
            <p className="text-xs text-neutral-400 truncate mt-0.5">
              @{summary.username} • {summary.email}
            </p>

            {/* Atalhos de suporte (copiar e-mail, copiar UUID e perfil público) */}
            <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
              <button
                type="button"
                onClick={() =>
                  emailCopy.copy(summary.email, {
                    success: t("shortcuts.emailCopied"),
                    error: t("shortcuts.copyError"),
                  })
                }
                className={cn(
                  APP_ACTION_SECONDARY,
                  "px-2.5 py-1 rounded-lg text-label-g",
                )}
              >
                {emailCopy.copied ? (
                  <Check
                    size={12}
                    aria-hidden="true"
                    className="text-success-400 shrink-0"
                  />
                ) : (
                  <Copy size={12} aria-hidden="true" className="shrink-0" />
                )}
                {t("shortcuts.copyEmail")}
              </button>

              <button
                type="button"
                onClick={() =>
                  idCopy.copy(summary.id, {
                    success: t("shortcuts.idCopied"),
                    error: t("shortcuts.copyError"),
                  })
                }
                className={cn(
                  APP_ACTION_SECONDARY,
                  "px-2.5 py-1 rounded-lg text-label-g",
                )}
              >
                {idCopy.copied ? (
                  <Check
                    size={12}
                    aria-hidden="true"
                    className="text-success-400 shrink-0"
                  />
                ) : (
                  <Copy size={12} aria-hidden="true" className="shrink-0" />
                )}
                {t("shortcuts.copyId")}
              </button>

              <Link
                href={`/profile/${encodeURIComponent(summary.username)}`}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "px-2.5 py-1 rounded-lg text-label-g",
                )}
              >
                <ExternalLink
                  size={12}
                  aria-hidden="true"
                  className="shrink-0"
                />
                {t("shortcuts.viewProfile")}
              </Link>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className={cn(APP_ICON_BUTTON, "shrink-0")}
          aria-label={t("closeAriaLabel")}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      {/* CORPO ROLÁVEL */}
      <div className="p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-5 sm:space-y-6 flex-1">
        {/* DATAS DA CONTA, VERIFICAÇÃO E EXPIRAÇÃO DA ASSINATURA */}
        <div className="app-card rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-neutral-700/70 dark:divide-white/[0.08]">
          <div className="p-3.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg border bg-primary/10 border-primary/25 text-primary dark:text-primary-light flex items-center justify-center shrink-0">
              <Calendar size={15} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="metric-label">{t("accountInfo.createdAtLabel")}</p>
              <p className="text-xs font-bold text-neutral-100 font-mono tabular-nums truncate mt-0.5">
                {summary.createdAt
                  ? formatDateTime(summary.createdAt, {
                      includeYearFull: true,
                      locale,
                      dateFormat,
                      timeFormat,
                      timeZone: userTimeZone,
                    })
                  : "—"}
              </p>
            </div>
          </div>

          <div className="p-3.5 flex items-center gap-3">
            <div
              className={cn(
                "w-8 h-8 rounded-lg border flex items-center justify-center shrink-0",
                summary.emailVerifiedAt
                  ? "bg-success-500/12 border-success-500/30 text-success-400"
                  : "bg-surface border-neutral-700 text-neutral-400 dark:bg-neutral-800/80 dark:border-white/[0.08]",
              )}
            >
              <ShieldCheck size={15} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="metric-label">
                {t("accountInfo.emailVerifiedAtLabel")}
              </p>
              <p
                className={cn(
                  "text-xs font-bold truncate mt-0.5",
                  summary.emailVerifiedAt
                    ? "text-neutral-100 font-mono tabular-nums"
                    : "text-neutral-400",
                )}
              >
                {summary.emailVerifiedAt
                  ? formatDateTime(summary.emailVerifiedAt, {
                      includeYearFull: true,
                      locale,
                      dateFormat,
                      timeFormat,
                      timeZone: userTimeZone,
                    })
                  : t("accountInfo.notVerifiedYet")}
              </p>
            </div>
          </div>

          <div className="p-3.5 flex items-center gap-3">
            <div
              className={cn(
                "w-8 h-8 rounded-lg border flex items-center justify-center shrink-0",
                summary.isPremium
                  ? "bg-amber-500/12 dark:bg-gold/15 border-amber-500/30 dark:border-gold/30 text-gold-ink dark:text-gold"
                  : "bg-surface border-neutral-700 text-neutral-400 dark:bg-neutral-800/80 dark:border-white/[0.08]",
              )}
            >
              <Crown size={15} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="metric-label truncate">
                  {t("accountInfo.premiumExpiresLabel")}
                </p>
                {normalizedStatus && subscriptionStatusLabel && (
                  <span
                    className={cn(
                      "px-1.5 py-0.5 rounded-full text-label-m font-semibold border whitespace-nowrap shrink-0",
                      getModalSubscriptionStatusTone(normalizedStatus),
                    )}
                  >
                    {subscriptionStatusLabel}
                  </span>
                )}
              </div>
              <p
                className={cn(
                  "text-xs font-bold truncate mt-0.5",
                  summary.subscriptionEndsAt
                    ? "text-gold-ink dark:text-gold font-mono tabular-nums"
                    : summary.isPremium
                      ? "text-success-400"
                      : "text-neutral-400",
                )}
              >
                {summary.subscriptionEndsAt
                  ? formatDateTime(summary.subscriptionEndsAt, {
                      includeYearFull: true,
                      locale,
                      dateFormat,
                      timeFormat,
                      timeZone: userTimeZone,
                    })
                  : summary.isPremium
                    ? t("accountInfo.lifetimeAccess")
                    : t("accountInfo.noActiveSubscription")}
              </p>
            </div>
          </div>
        </div>

        {/* DETALHAMENTO DE ARMAZENAMENTO */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h4 className="flex items-center gap-2 text-body-s font-bold text-neutral-100">
              <Database
                size={16}
                aria-hidden="true"
                className="text-success-400"
              />
              <span>{t("storage.title")}</span>
            </h4>
            <div className="flex items-center gap-2">
              <StorageUsageBar
                variant="badge"
                bytesUsed={storage.totalBytes}
                usedFormatted={storage.totalFormatted}
                isPremium={summary.isPremium}
                badgeText={(params) => t("storage.totalBadge", params)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {storageItems.map((item) => {
              const Icon = item.icon;
              const formatted = formatStorageBytes(item.bytes);

              return (
                <div
                  key={item.key}
                  className="p-3.5 rounded-xl bg-surface/60 dark:bg-white/[0.03] border border-neutral-700/70 dark:border-white/[0.08] flex items-center justify-between gap-2.5 min-w-0"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={cn(
                        "p-2 rounded-lg border shrink-0",
                        item.color,
                      )}
                    >
                      <Icon size={16} aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-neutral-200 truncate">
                        {t(`storage.items.${item.key}`)}
                      </p>
                      <p className="text-label-g text-neutral-400 font-mono tabular-nums font-normal">
                        {t("storage.recordsCount", {
                          count: item.count.toLocaleString(locale),
                        })}
                      </p>
                      {item.subLabel && (
                        <p
                          title={item.subTooltip}
                          className="mt-0.5 flex items-center gap-1 text-tiny text-gold-ink dark:text-gold font-mono tabular-nums leading-tight"
                        >
                          <EyeOff
                            className="size-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{item.subLabel}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="metric-value text-xs font-bold text-neutral-200 dark:text-neutral-300 shrink-0 whitespace-nowrap">
                    {formatted}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* HISTÓRICO DE DISPAROS DE E-MAIL */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <h4 className="flex items-center gap-2 text-body-s font-bold text-neutral-100 min-w-0">
              <Mail
                size={16}
                aria-hidden="true"
                className="text-gold-ink dark:text-amber-400 shrink-0"
              />
              <span>{t("emails.title")}</span>
            </h4>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="text-xs text-neutral-400 font-mono tabular-nums">
                {t("emails.monthlyCount", {
                  count: summary.emailsSentThisMonth,
                })}
                {" • "}
                {t("emails.activeRemindersCount", {
                  active: summary.activeEmailReminders,
                  max: maxActiveReminders,
                })}
              </span>
              {failedEmailLogs.length > 0 && (
                <div className={APP_SEGMENT_CONTAINER}>
                  <button
                    type="button"
                    aria-pressed={activeEmailFilter === "ALL"}
                    onClick={() =>
                      setEmailFilterState({ userId: summary.id, status: "ALL" })
                    }
                    className={
                      activeEmailFilter === "ALL"
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE
                    }
                  >
                    {t("emails.filterAll", { count: recentEmailLogs.length })}
                  </button>
                  <button
                    type="button"
                    aria-pressed={activeEmailFilter === "FAILED"}
                    onClick={() =>
                      setEmailFilterState({
                        userId: summary.id,
                        status: "FAILED",
                      })
                    }
                    className={
                      activeEmailFilter === "FAILED"
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE
                    }
                  >
                    {t("emails.filterFailed", {
                      count: failedEmailLogs.length,
                    })}
                  </button>
                </div>
              )}
            </div>
          </div>

          {recentEmailLogs.length === 0 ? (
            <div className="p-6 rounded-xl bg-surface/50 dark:bg-white/[0.02] border border-neutral-700/70 dark:border-white/[0.08] text-center text-xs text-neutral-400">
              {t("emails.empty")}
            </div>
          ) : visibleEmailLogs.length === 0 ? (
            <div className="p-6 rounded-xl bg-surface/50 dark:bg-white/[0.02] border border-neutral-700/70 dark:border-white/[0.08] text-center text-xs text-neutral-400">
              {t("emails.noFailedLogs")}
            </div>
          ) : (
            <div className="border border-neutral-700/70 dark:border-white/[0.08] rounded-xl overflow-hidden divide-y divide-neutral-700/70 dark:divide-white/[0.06] bg-surface/50 dark:bg-white/[0.02]">
              {visibleEmailLogs.map((log) => {
                const isSent = log.status === "SENT";
                const dateFormatted = formatDateTime(log.sentAt, {
                  includeYearFull: true,
                  locale,
                  dateFormat,
                  timeFormat,
                  timeZone: userTimeZone,
                });
                const localizedSubject = getLocalizedSubject(log, t);
                const localizedError = getLocalizedErrorMessage(
                  log.errorMessage,
                  t,
                );

                return (
                  <div
                    key={log.id}
                    className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 text-xs"
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                      <div
                        aria-hidden="true"
                        className={cn(
                          "w-2 h-2 rounded-full shrink-0 mt-1.5 sm:mt-0",
                          isSent
                            ? "bg-success-500 dark:bg-success-400"
                            : "bg-danger-500 dark:bg-danger-400",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-neutral-200 truncate">
                          {localizedSubject}
                        </p>
                        <p className="text-label-g text-neutral-400 font-normal break-all">
                          {t("emails.recipientPrefix", {
                            email: log.recipientEmail,
                          })}
                        </p>
                        {localizedError && (
                          <p className="text-tiny text-danger-400 mt-0.5 break-words">
                            {t("emails.errorPrefix", {
                              message: localizedError,
                            })}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 sm:gap-0 pl-4 sm:pl-0 sm:text-right shrink-0">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-tiny font-semibold whitespace-nowrap border",
                          isSent
                            ? "bg-success-500/12 text-success-400 border-success-500/35"
                            : "bg-danger-500/12 text-danger-400 border-danger-500/35",
                        )}
                      >
                        {isSent
                          ? t("emails.statusSent")
                          : t("emails.statusFailed")}
                      </span>
                      <p className="text-tiny text-neutral-400 sm:mt-1 font-mono tabular-nums whitespace-nowrap">
                        {dateFormatted}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* FOOTER */}
      <div className="p-4 border-t border-neutral-700/70 dark:border-white/[0.08] bg-surface/50 dark:bg-surface/90 flex justify-end shrink-0">
        <button
          type="button"
          onClick={onClose}
          className={APP_ACTION_SECONDARY}
        >
          {t("closeButton")}
        </button>
      </div>
    </BaseModal>
  );
}
