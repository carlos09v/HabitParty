"use client";

import { Check, Compass, HelpCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import { CONFIGURABLE_WELCOME_CARDS } from "@/constants/welcomeCards";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import { useWelcomeCards } from "@/store/welcomeCardsStore";
import type { WelcomeCardProps, WelcomeCardStat } from "@/types/ui";
import { cn } from "@/utils";

function getStatCellClasses(isInteractive: boolean, isActive: boolean): string {
  return cn(
    "flex flex-col justify-center min-w-0 text-left px-2.5 py-2 sm:px-3.5 transition-colors duration-150",
    isInteractive &&
      "cursor-pointer hover:bg-neutral-50/4 colorful:hover:bg-primary/8 colorful:dark:hover:bg-primary/16 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring",
    isActive &&
      "bg-primary/8 dark:bg-primary/20 colorful:bg-primary/14 colorful:dark:bg-primary/28",
  );
}

function getStatValueClasses(variant: WelcomeCardStat["variant"]): string {
  if (variant === "gold") return "text-gold-ink dark:text-gold";
  if (variant === "success") return "text-success-300 dark:text-emerald-400";
  if (variant === "info") return "text-info dark:text-sky-300";
  if (variant === "primary") return "text-primary dark:text-neutral-50";
  if (variant === "warning") return "text-warning-400 dark:text-amber-400";
  return "text-neutral-50";
}

interface WelcomeCardQuickActionsProps {
  hasQuickGuide: boolean;
  isDismissible: boolean;
  isGuideOpen: boolean;
  guidePopoverId: string;
  onToggleGuide: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onRequestDismiss: () => void;
  quickGuideTitle: string;
  quickGuideAria: string;
  hideForeverTitle: string;
  hideForeverAria: string;
  className?: string;
}

function WelcomeCardQuickActions({
  hasQuickGuide,
  isDismissible,
  isGuideOpen,
  guidePopoverId,
  onToggleGuide,
  onRequestDismiss,
  quickGuideTitle,
  quickGuideAria,
  hideForeverTitle,
  hideForeverAria,
  className,
}: WelcomeCardQuickActionsProps) {
  if (!hasQuickGuide && !isDismissible) return null;

  return (
    <div className={cn("items-center gap-1 shrink-0", className)}>
      {hasQuickGuide && (
        <button
          type="button"
          onClick={onToggleGuide}
          aria-expanded={isGuideOpen}
          aria-controls={isGuideOpen ? guidePopoverId : undefined}
          title={quickGuideTitle}
          aria-label={quickGuideAria}
          className={cn(
            "w-8 h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            isGuideOpen
              ? "bg-primary/12 dark:bg-primary/25 border-primary/45 dark:border-primary-light/45 text-primary dark:text-primary-light"
              : "border-neutral-700/75 dark:border-white/10 text-neutral-400 hover:text-neutral-100 hover:border-neutral-500 dark:hover:border-white/20 hover:bg-neutral-50/5",
          )}
        >
          <HelpCircle size={15} aria-hidden="true" />
        </button>
      )}
      {isDismissible && (
        <button
          type="button"
          onClick={onRequestDismiss}
          className="size-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg border border-transparent text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 hover:bg-danger-500/10 transition-colors cursor-pointer flex items-center justify-center focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          title={hideForeverTitle}
          aria-label={hideForeverAria}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function WelcomeCard({
  title,
  subtitle,
  bullets,
  icon,
  stats,
  headingLevel = "h1",
  className,
  storageKey,
  dismissible,
  onDismiss,
  bottomSlot,
}: WelcomeCardProps) {
  const t = useTranslations("ui.welcomeCard");
  const { isGamified } = useExperienceMode();
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const { isCardHidden, hideCard } = useWelcomeCards();
  const guidePopoverId = useId();

  const guidePopover = useFloatingPopover<
    HTMLElement,
    HTMLButtonElement,
    HTMLElement
  >({
    align: "right",
    estimatedWidth: 360,
    estimatedHeight: 340,
    offset: 8,
    margin: 12,
  });

  const getCardText = (
    field: string,
    fallback?: string,
  ): string | undefined => {
    if (!storageKey) return fallback;
    const modeKey = isGamified ? `${field}Gamified` : `${field}Productivity`;
    const modePath = `cards.${storageKey}.${modeKey}` as Parameters<
      typeof t.has
    >[0];
    if (t.has(modePath)) {
      return t(modePath as Parameters<typeof t>[0]);
    }
    const basePath = `cards.${storageKey}.${field}` as Parameters<
      typeof t.has
    >[0];
    if (t.has(basePath)) {
      return t(basePath as Parameters<typeof t>[0]);
    }
    return fallback;
  };

  const fallbackTitle = title ?? "";
  const fallbackSubtitle = subtitle;
  const fallbackBullets = bullets ?? [];

  const resolvedTitle = getCardText("title", fallbackTitle) || fallbackTitle;
  const resolvedSubtitle =
    getCardText("subtitle", fallbackSubtitle) || fallbackSubtitle;
  const hasLocalizedBullets =
    storageKey &&
    (t.has(`cards.${storageKey}.bullet0` as Parameters<typeof t.has>[0]) ||
      t.has(
        `cards.${storageKey}.bullet0Gamified` as Parameters<typeof t.has>[0],
      ) ||
      t.has(
        `cards.${storageKey}.bullet0Productivity` as Parameters<
          typeof t.has
        >[0],
      ));
  const resolvedBullets = (() => {
    if (!hasLocalizedBullets) {
      return fallbackBullets.filter(Boolean);
    }
    const collected: string[] = [];
    for (let i = 0; i < 10; i++) {
      const value = getCardText(`bullet${i}`, fallbackBullets[i]);
      if (!value) break;
      collected.push(value);
    }
    return collected;
  })();

  const HeaderIcon =
    icon ??
    CONFIGURABLE_WELCOME_CARDS.find((card) => card.key === storageKey)?.icon ??
    Compass;

  // Mantem respeito a ocultacao configurada em WelcomeCardsSettings,
  // preservando um <h1> semantico invisivel para leitores de tela quando headingLevel === "h1"
  // e mantendo banners funcionais (`bottomSlot`) visiveis quando houver conteudo.
  if (storageKey && isCardHidden(storageKey)) {
    return (
      <>
        {headingLevel === "h1" && <h1 className="sr-only">{resolvedTitle}</h1>}
        {bottomSlot && (
          <div className="app-card w-full shrink-0 rounded-2xl px-4 py-3 empty:hidden">
            {bottomSlot}
          </div>
        )}
      </>
    );
  }

  const isDismissible =
    dismissible !== undefined
      ? dismissible
      : Boolean(storageKey && storageKey !== "dashboard");

  const hasQuickGuide = resolvedBullets.length > 0;

  const handleConfirmDismiss = () => {
    if (storageKey) {
      hideCard(storageKey);
    }
    guidePopover.close();
    setIsConfirmModalOpen(false);
    onDismiss?.();
    toast.info(t("toastHiddenFull"));
  };

  const HeadingTag = headingLevel;

  return (
    <>
      <section
        ref={guidePopover.containerRef}
        className={cn(
          "app-card w-full shrink-0 relative rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4",
          className,
        )}
        aria-label={t("sectionAria", { title: resolvedTitle })}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4">
          {/* Esquerda: Identidade e proposito da pagina */}
          <div className="flex items-start sm:items-center justify-between gap-3 min-w-0 flex-1">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                className="rounded-full bg-surface dark:bg-white/6 colorful:bg-primary/12 colorful:dark:bg-primary/22 colorful:border colorful:border-primary/25 colorful:dark:border-primary-light/30 flex items-center justify-center text-neutral-300 colorful:text-primary colorful:dark:text-primary-light shrink-0 size-9"
                aria-hidden="true"
              >
                <HeaderIcon size={17} />
              </div>

              <div className="min-w-0 flex-1">
                <HeadingTag className="display-heading font-bold text-neutral-50 tracking-[-0.02em] truncate text-lg sm:text-subtitle-s">
                  {resolvedTitle}
                </HeadingTag>
                {resolvedSubtitle && (
                  <p className="editorial-prose text-xs sm:text-body-s text-neutral-300 leading-snug line-clamp-2 xl:line-clamp-1 mt-0.5">
                    {resolvedSubtitle}
                  </p>
                )}
              </div>
            </div>

            {/* Acoes rapidas no topo direito em mobile/tablet */}
            <WelcomeCardQuickActions
              hasQuickGuide={hasQuickGuide}
              isDismissible={isDismissible}
              isGuideOpen={guidePopover.isOpen}
              guidePopoverId={guidePopoverId}
              onToggleGuide={(e) => {
                guidePopover.triggerRef.current = e.currentTarget;
                guidePopover.toggle();
              }}
              onRequestDismiss={() => setIsConfirmModalOpen(true)}
              quickGuideTitle={t("quickGuideTitle")}
              quickGuideAria={t("quickGuideAria")}
              hideForeverTitle={t("hideForeverTitle")}
              hideForeverAria={t("hideForeverAria")}
              className="flex xl:hidden"
            />
          </div>

          {/* Direita: Faixa hairline de KPIs + controles desktop */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            {stats && stats.length > 0 && (
              <div className="grid grid-cols-3 xl:flex xl:items-stretch w-full xl:w-auto min-w-0 rounded-xl border border-neutral-700/70 dark:border-white/9 colorful:border-primary/20 colorful:dark:border-primary-light/18 divide-x divide-neutral-700/70 dark:divide-white/9 colorful:divide-primary/18 colorful:dark:divide-primary-light/16 overflow-hidden">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  const isInteractive = typeof stat.onClick === "function";
                  const isActive = Boolean(stat.active);
                  const pillClasses = getStatCellClasses(
                    isInteractive,
                    isActive,
                  );

                  const pillContent = (
                    <>
                      <span className="metric-label inline-flex items-center gap-1.5 truncate">
                        {Icon && (
                          <Icon
                            size={12}
                            className="text-neutral-400 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{stat.label}</span>
                      </span>
                      <span
                        className={cn(
                          "metric-value mt-1 truncate text-sm",
                          getStatValueClasses(stat.variant),
                        )}
                      >
                        {stat.value}
                      </span>
                      {stat.hint && (
                        <span className="hidden sm:block mt-0.5 text-label-g text-neutral-400 truncate max-w-[175px]">
                          {stat.hint}
                        </span>
                      )}
                    </>
                  );

                  if (isInteractive) {
                    return (
                      <button
                        key={stat.label}
                        type="button"
                        onClick={stat.onClick}
                        aria-pressed={isActive}
                        aria-label={
                          stat.ariaLabel ??
                          `${stat.label}: ${stat.value}${stat.hint ? ` (${stat.hint})` : ""}`
                        }
                        title={
                          stat.hint
                            ? `${stat.label}: ${stat.value} — ${stat.hint}`
                            : `${stat.label}: ${stat.value}`
                        }
                        className={pillClasses}
                      >
                        {pillContent}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={stat.label}
                      className={pillClasses}
                      title={
                        stat.hint
                          ? `${stat.label}: ${stat.value} — ${stat.hint}`
                          : `${stat.label}: ${stat.value}`
                      }
                    >
                      {pillContent}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Botoes Guia Rapido (?) e Ocultar (X) em desktop */}
            <WelcomeCardQuickActions
              hasQuickGuide={hasQuickGuide}
              isDismissible={isDismissible}
              isGuideOpen={guidePopover.isOpen}
              guidePopoverId={guidePopoverId}
              onToggleGuide={(e) => {
                guidePopover.triggerRef.current = e.currentTarget;
                guidePopover.toggle();
              }}
              onRequestDismiss={() => setIsConfirmModalOpen(true)}
              quickGuideTitle={t("quickGuideTitle")}
              quickGuideAria={t("quickGuideAria")}
              hideForeverTitle={t("hideForeverTitle")}
              hideForeverAria={t("hideForeverAria")}
              className="hidden xl:flex pl-2 border-l border-neutral-700 dark:border-white/10"
            />
          </div>
        </div>

        {bottomSlot && (
          <div className="mt-3 pt-3 border-t border-neutral-700/70 dark:border-white/9 colorful:border-primary/20 colorful:dark:border-primary-light/16 empty:hidden">
            {bottomSlot}
          </div>
        )}
      </section>

      {/* Popover Sob Demanda: Guia Rapido da Tela */}
      {hasQuickGuide &&
        guidePopover.isOpen &&
        guidePopover.shouldRenderPortal &&
        guidePopover.floatingStyle &&
        guidePopover.portalContainer &&
        createPortal(
          <section
            ref={guidePopover.popoverRef}
            id={guidePopoverId}
            aria-label={t("quickGuideTitle")}
            style={guidePopover.floatingStyle}
            className="w-[min(calc(100vw-24px),24rem)] max-h-[calc(100dvh-24px)] overflow-y-auto custom-scrollbar rounded-2xl border border-neutral-700/75 dark:border-white/12 bg-popover p-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-start justify-between gap-3 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <HeaderIcon
                  size={15}
                  className="text-neutral-300 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-neutral-50 truncate">
                    {t("quickGuideTitle")}
                  </p>
                  <p className="text-label-g text-neutral-400 truncate">
                    {resolvedTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={guidePopover.close}
                aria-label={t("quickGuideCloseAria")}
                className="w-7 h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/8 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>

            {resolvedBullets.length > 0 && (
              <ul className="flex flex-col gap-2 text-xs text-neutral-200 list-none p-0 m-0 pt-2 border-t border-neutral-700/70 dark:border-white/8">
                {resolvedBullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2 leading-relaxed"
                  >
                    <Check
                      size={13}
                      className="text-neutral-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="editorial-prose">{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>,
          guidePopover.portalContainer,
        )}

      {/* Modal de Confirmacao para Ocultar Card (montado sob demanda) */}
      {isDismissible && isConfirmModalOpen && (
        <LazyConfirmationModal
          isOpen={isConfirmModalOpen}
          onClose={() => setIsConfirmModalOpen(false)}
          onConfirm={handleConfirmDismiss}
          title={t("confirmModalTitle")}
          description={
            <div className="flex flex-col gap-2">
              <p>
                {t.rich("confirmModalBody1", {
                  bold: (chunks) => (
                    <span className="font-semibold text-neutral-100">
                      {chunks}
                    </span>
                  ),
                })}
              </p>
              <p className="text-neutral-400 text-xs">
                {t.rich("confirmModalBody2", {
                  gold: (chunks) => (
                    <span className="text-gold-ink dark:text-gold font-medium">
                      {chunks}
                    </span>
                  ),
                })}
              </p>
            </div>
          }
          confirmText={t("confirmModalConfirm")}
          cancelText={t("confirmModalCancel")}
          variant="warning"
        />
      )}
    </>
  );
}
