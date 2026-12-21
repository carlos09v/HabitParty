"use client";

import {
  ArrowRight,
  Award,
  Check,
  Dices,
  FastForward,
  Flame,
  Layers,
  Loader2,
  PackageOpen,
  Trophy,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { AchievementIcon } from "@/components/showcase/AchievementIcon";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { getRarityTheme } from "@/constants/achievements";
import { getMysteryBadgeVariantClass } from "@/constants/reward";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import {
  MAX_BATCH_OPEN_BOXES,
  type MysteryBoxBatchOpenEntry,
  type RouletteItem,
  useMysteryBoxRoulette,
} from "@/hooks/useMysteryBoxRoulette";
import type { InventoryItem, MysteryBoxOpenResult } from "@/types/inventory";
import { cn, resolveArtifactCopy } from "@/utils";
import { getRewardIcon } from "@/utils/rewardMapper";

interface RouletteTrackCardProps {
  trackItem: RouletteItem;
  isSelectedWinningCard: boolean;
  durationLabel: string;
}

const RouletteTrackCard = memo(function RouletteTrackCard({
  trackItem,
  isSelectedWinningCard,
  durationLabel,
}: RouletteTrackCardProps) {
  const ItemIcon = getRewardIcon(trackItem.icon);

  return (
    <div
      className={cn(
        "w-[132px] h-[138px] rounded-xl border flex flex-col items-center justify-between p-2.5 transition-colors duration-200 shrink-0 relative overflow-hidden",
        isSelectedWinningCard
          ? "bg-amber-500/8 border-amber-500 ring-2 ring-amber-500/25 dark:bg-gold/10 dark:border-gold dark:ring-gold/35"
          : "app-card",
      )}
    >
      <span
        className={cn(
          "text-tiny font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded border leading-none self-end",
          getMysteryBadgeVariantClass(trackItem.badgeVariant),
        )}
      >
        {trackItem.badgeLabel}
      </span>

      <div
        className={cn(
          "size-11 rounded-lg flex items-center justify-center border my-auto transition-colors",
          isSelectedWinningCard
            ? "bg-amber-500/15 border-amber-500 text-gold-ink dark:bg-gold/20 dark:border-gold dark:text-gold"
            : "bg-surface dark:bg-white/4 border-neutral-700/75 dark:border-white/10 text-neutral-300 dark:text-neutral-200",
        )}
      >
        <ItemIcon size={22} aria-hidden="true" />
      </div>

      <div className="flex flex-col items-center text-center w-full">
        <span className="text-tiny font-bold text-neutral-100 truncate w-full">
          {trackItem.name}
        </span>
        <span
          className={cn(
            "text-tiny truncate w-full",
            isSelectedWinningCard ? "text-neutral-300" : "text-neutral-400",
          )}
        >
          {durationLabel}
        </span>
      </div>
    </div>
  );
});

interface MysteryBoxRouletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: InventoryItem | null;
  wonInventoryItem?: InventoryItem | null;
  remainingBoxesCount?: number;
  remainingBoxIds?: string[];
  onSuccess?: (
    result: MysteryBoxOpenResult,
    meta?: { consumedBoxItemId?: string },
  ) => void;
  onBatchSuccess?: (entries: MysteryBoxBatchOpenEntry[]) => void;
  onSendWonToFocus?: (wonItem: InventoryItem) => Promise<void> | void;
  onUseWonItem?: (wonItem: InventoryItem) => Promise<void> | void;
  onUseWonCouponNow?: (wonItem: InventoryItem) => Promise<void> | void;
  onOpenNextBox?: () => void;
}

export function MysteryBoxRouletteModal({
  isOpen,
  onClose,
  item,
  wonInventoryItem,
  remainingBoxesCount = 0,
  remainingBoxIds = [],
  onSuccess,
  onBatchSuccess,
  onSendWonToFocus,
  onUseWonItem,
  onUseWonCouponNow,
  onOpenNextBox,
}: MysteryBoxRouletteModalProps) {
  const router = useRouter();
  const t = useTranslations("inventory.rouletteModal");
  const tArtifacts = useTranslations("showcase.artifacts");
  const { isGamified } = useExperienceMode();
  const titleId = useId();
  const spinButtonRef = useRef<HTMLButtonElement>(null);
  const [isPerformingWonAction, setIsPerformingWonAction] = useState(false);
  const {
    phase,
    wonResult,
    batchResults,
    batchProgress,
    translateX,
    trackItems,
    poolItems,
    isOpeningServer,
    isInstantReveal,
    containerRef,
    handleSpin,
    handleSkipSpin,
    handleBatchOpen,
    tierConfig,
    winningIndex,
  } = useMysteryBoxRoulette({
    isOpen,
    item,
    remainingBoxIds,
    onSuccess,
    onBatchSuccess,
  });

  // Foca diretamente o botão principal de girar ao abrir a modal em idle (evita foco inicial no botão X)
  useEffect(() => {
    if (!isOpen || phase !== "idle") return;
    const rafId = requestAnimationFrame(() => {
      spinButtonRef.current?.focus();
    });
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, phase]);

  const groupedBatchPrizes = useMemo(() => {
    if (batchResults.length === 0) return [];
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        icon?: string;
        minutes?: number;
        count: number;
      }
    >();
    for (const res of batchResults) {
      const name = res.rewardName || t("batchFallbackName");
      const mins = res.remainingMinutes ?? 0;
      const key = `${name}|${mins}|${res.rewardIcon ?? ""}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          name,
          icon: res.rewardIcon,
          minutes: mins > 0 ? mins : undefined,
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [batchResults, t]);

  const batchArtifacts = useMemo(
    () =>
      batchResults
        .map((res) => res.droppedArtifact)
        .filter((art): art is NonNullable<typeof art> => Boolean(art)),
    [batchResults],
  );

  if (!isOpen || !item) return null;

  const TierIcon = tierConfig.icon;
  const isSpinning = phase === "spinning";
  const isBatchOpening = phase === "batch-opening";
  const isCloseBlocked =
    isSpinning || isBatchOpening || isOpeningServer || isPerformingWonAction;
  const isWonTimeBased = Boolean(
    wonInventoryItem?.reward.type === "TimeBased" ||
      (wonResult?.remainingMinutes && wonResult.remainingMinutes > 0),
  );
  const idleStackCount = item.itemIds?.length ?? item.quantity ?? 1;
  const batchIdleCount = Math.min(idleStackCount, MAX_BATCH_OPEN_BOXES);
  const batchRemainingCount = Math.min(
    remainingBoxIds.length,
    MAX_BATCH_OPEN_BOXES,
  );

  const runWonActionAndClose = async (
    action?: (wonItem: InventoryItem) => Promise<void> | void,
  ) => {
    if (!wonInventoryItem || !action || isPerformingWonAction) return;
    setIsPerformingWonAction(true);
    try {
      await Promise.resolve(action(wonInventoryItem));
      onClose();
    } finally {
      setIsPerformingWonAction(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={titleId}
      maxWidth="max-w-2xl"
      preventClose={isCloseBlocked}
      showCloseButton={!isCloseBlocked}
      className="relative flex flex-col items-center gap-5 overflow-hidden"
    >
      {/* Anúncio acessível para leitores de tela ao revelar o prêmio */}
      <output aria-live="polite" className="sr-only">
        {phase === "won" && wonResult?.rewardName
          ? `${isGamified ? t("prizeUnlockedTitle") : t("prizeUnlockedTitleProductivity")}: ${wonResult.rewardName}`
          : ""}
      </output>

      {/* Header do Sorteio */}
      <div className="flex flex-col items-center text-center gap-1 relative z-10">
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "size-8 rounded-lg flex items-center justify-center border",
              tierConfig.borderClass,
              tierConfig.bgClass,
            )}
          >
            <TierIcon
              size={18}
              className={tierConfig.textClass}
              aria-hidden="true"
            />
          </div>
          <h2
            id={titleId}
            className="text-body-m sm:text-subtitle-s font-bold text-neutral-50"
          >
            {item.reward.title}
          </h2>
        </div>
        <p className="text-label-g text-neutral-300">
          {phase === "won" || phase === "batch-won"
            ? isGamified
              ? t("subtitleWon")
              : t("subtitleWonProductivity")
            : isGamified
              ? t("subtitleIdle")
              : t("subtitleIdleProductivity")}
        </p>
      </div>

      {/* Roleta Horizontal decorativa (oculta no resumo em lote) */}
      {phase !== "batch-opening" && phase !== "batch-won" && (
        <div
          className="w-full flex flex-col items-center relative my-2"
          aria-hidden="true"
        >
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center">
            <span className="text-gold-ink dark:text-gold text-xs leading-none motion-safe:animate-pulse">
              ▼
            </span>
          </div>

          <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-amber-500 dark:bg-gold z-20 pointer-events-none" />

          <div
            ref={containerRef}
            className="relative w-full h-[164px] bg-surface dark:bg-background/90 border border-neutral-700/75 dark:border-white/12 rounded-2xl overflow-hidden flex items-center"
          >
            <div
              className={cn(
                "flex items-center gap-3 absolute left-0 pl-4 select-none",
                isSpinning && !isInstantReveal && "will-change-transform",
              )}
              style={{
                transform: `translateX(${translateX}px)`,
                transition:
                  isSpinning && !isInstantReveal
                    ? "transform 4.5s cubic-bezier(0.12, 0.8, 0.2, 1)"
                    : "none",
              }}
            >
              {trackItems.map((trackItem, index) => (
                <RouletteTrackCard
                  key={trackItem.id}
                  trackItem={trackItem}
                  isSelectedWinningCard={
                    phase === "won" && index === winningIndex
                  }
                  durationLabel={
                    trackItem.minutes
                      ? t("trackCouponMinutes", { minutes: trackItem.minutes })
                      : t("trackSingleUse")
                  }
                />
              ))}
            </div>
          </div>

          <div className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center">
            <span className="text-gold-ink dark:text-gold text-xs leading-none motion-safe:animate-pulse">
              ▲
            </span>
          </div>
        </div>
      )}

      {/* Progresso da abertura em lote */}
      {phase === "batch-opening" && batchProgress && (
        <div className="app-card w-full flex flex-col items-center gap-3 py-6 px-4 rounded-2xl border-amber-500/35 bg-amber-500/6 dark:border-gold/30 dark:bg-gold/6">
          <Loader2
            size={28}
            className="motion-safe:animate-spin text-gold-ink dark:text-gold"
            aria-hidden="true"
          />
          <p className="text-sm font-mono font-bold text-neutral-100 tabular-nums">
            {t("batchOpeningProgress", {
              current: batchProgress.current,
              total: batchProgress.total,
            })}
          </p>
        </div>
      )}

      {/* Resumo da abertura em lote */}
      {phase === "batch-won" && groupedBatchPrizes.length > 0 && (
        <div className="app-card w-full flex flex-col gap-3 p-4 rounded-xl bg-amber-500/8 border-amber-500/35 dark:bg-gold/8 dark:border-gold/35 animate-in zoom-in-95 duration-200 motion-reduce:animate-none">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-gold-ink dark:text-gold font-bold text-body-m">
              <Trophy size={18} className="shrink-0" aria-hidden="true" />
              <span>
                {t("batchSummaryTitle", { count: batchResults.length })}
              </span>
            </span>
          </div>

          <ul className="flex flex-col gap-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
            {groupedBatchPrizes.map((prize) => {
              const PrizeIcon = getRewardIcon(prize.icon);
              return (
                <li
                  key={prize.key}
                  className="app-card flex items-center justify-between gap-3 px-3 py-2 rounded-lg border"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="size-8 rounded-lg bg-amber-500/12 border border-amber-500/30 dark:bg-gold/12 dark:border-gold/30 text-gold-ink dark:text-gold flex items-center justify-center shrink-0">
                      <PrizeIcon size={15} aria-hidden="true" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-bold text-neutral-100 truncate">
                        {prize.name}
                      </span>
                      <span className="text-label-g text-neutral-400">
                        {prize.minutes
                          ? t("trackCouponMinutes", { minutes: prize.minutes })
                          : t("trackSingleUse")}
                      </span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 dark:bg-gold/15 dark:border-gold/35 text-xs font-mono font-bold text-gold-ink dark:text-gold tabular-nums shrink-0">
                    {prize.count}x
                  </span>
                </li>
              );
            })}
          </ul>

          {batchArtifacts.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-2 border-t border-amber-500/25 dark:border-gold/25">
              <span className="text-xs font-bold text-gold-ink dark:text-gold">
                {isGamified
                  ? t("batchArtifactsUnlockedGamified", {
                      count: batchArtifacts.length,
                    })
                  : t("batchArtifactsUnlockedProductivity", {
                      count: batchArtifacts.length,
                    })}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {batchArtifacts.map((art, idx) => {
                  const { name } = resolveArtifactCopy(
                    art,
                    isGamified,
                    tArtifacts,
                  );
                  return (
                    <span
                      key={`${art.code ?? art.id ?? idx}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-card dark:bg-neutral-900/90 border border-amber-500/35 dark:border-gold/35 text-xs font-semibold text-neutral-100"
                    >
                      <AchievementIcon
                        iconKey={art.iconName}
                        size={14}
                        fallback="trophy"
                      />
                      <span>{name}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Grade de 3 Prêmios Possíveis e suas Probabilidades */}
      {phase === "idle" && poolItems.length > 0 && (
        <div className="w-full flex flex-col gap-2">
          <span className="text-tiny text-neutral-400 font-medium">
            {isGamified
              ? t("possiblePrizesTitle")
              : t("possiblePrizesTitleProductivity")}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full">
            {poolItems.map((poolItem) => {
              const ItemIcon = getRewardIcon(poolItem.icon);
              return (
                <div
                  key={poolItem.id}
                  className="app-card flex items-center gap-2 p-2 rounded-xl border"
                >
                  <div className="size-8 rounded-lg bg-surface dark:bg-white/4 border border-neutral-700/75 dark:border-white/10 flex items-center justify-center text-neutral-200 shrink-0">
                    <ItemIcon size={16} aria-hidden="true" />
                  </div>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-tiny font-bold text-neutral-100 truncate">
                        {poolItem.name}
                      </span>
                      <span
                        className={cn(
                          "text-tiny font-mono font-semibold tabular-nums px-1 py-0.5 rounded border leading-none shrink-0",
                          getMysteryBadgeVariantClass(poolItem.badgeVariant),
                        )}
                      >
                        {poolItem.badgeLabel}
                      </span>
                    </div>
                    <span className="text-tiny text-neutral-400 truncate">
                      {poolItem.minutes
                        ? t("trackCouponMinutes", { minutes: poolItem.minutes })
                        : t("trackSingleUse")}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Revelação do Prêmio Conquistado */}
      {phase === "won" && wonResult && (
        <div className="app-card w-full flex flex-col items-center gap-3 p-4 rounded-xl bg-amber-500/8 border-amber-500/35 dark:bg-gold/8 dark:border-gold/35 animate-in zoom-in-95 duration-200 motion-reduce:animate-none">
          <div className="flex flex-wrap items-center justify-center gap-2 text-gold-ink dark:text-gold font-bold text-body-m text-center">
            <Trophy
              size={18}
              className="text-gold-ink dark:text-gold shrink-0"
              aria-hidden="true"
            />
            <span>
              {isGamified
                ? t("prizeUnlockedTitle")
                : t("prizeUnlockedTitleProductivity")}
            </span>
          </div>
          <div className="flex items-center gap-3 w-full justify-center min-w-0">
            <div className="size-12 shrink-0 rounded-xl bg-amber-500/15 border border-amber-500/40 text-gold-ink dark:bg-gold/15 dark:border-gold/40 flex items-center justify-center dark:text-gold">
              {(() => {
                const WinIcon = getRewardIcon(wonResult.rewardIcon);
                return <WinIcon size={24} aria-hidden="true" />;
              })()}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-body-m font-bold text-neutral-50 wrap-break-word">
                {wonResult.rewardName}
              </span>
              <span className="text-label-g text-neutral-300 wrap-break-word">
                {wonResult.remainingMinutes
                  ? t("wonFocusItemMinutes", {
                      minutes: wonResult.remainingMinutes,
                    })
                  : isGamified
                    ? t("wonSingleUseItem")
                    : t("wonSingleUseItemProductivity")}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Relíquia Bônus de Artefato obtida na Caixa Misteriosa */}
      {phase === "won" &&
        wonResult?.droppedArtifact &&
        (() => {
          const artifact = wonResult.droppedArtifact;
          const theme = getRarityTheme(artifact.rarity);
          const { name, lore } = resolveArtifactCopy(
            artifact,
            isGamified,
            tArtifacts,
          );
          const rarityKey =
            `artifactDrop.badgeByRarity.${artifact.rarity}` as Parameters<
              typeof t
            >[0];
          const rarityBadge = t.has(rarityKey)
            ? t(rarityKey)
            : t("artifactDrop.badgeByRarity.COMMON");

          return (
            <article
              aria-label={t("artifactDrop.headline")}
              className={cn(
                "app-card w-full flex flex-col gap-3 p-4 rounded-xl border transition-colors animate-in zoom-in-95 duration-200 motion-reduce:animate-none",
                theme.cardBorder,
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-label-g font-bold text-gold-ink dark:text-gold">
                  <Award size={15} className="shrink-0" aria-hidden="true" />
                  <span>
                    {isGamified
                      ? t("artifactDrop.headline")
                      : t("artifactDrop.headlineProductivity")}
                  </span>
                </span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-tiny font-bold border",
                    theme.badgeBg,
                    theme.badgeText,
                    theme.badgeBorder,
                  )}
                >
                  {rarityBadge}
                </span>
              </div>

              <p className="text-tiny text-neutral-300 wrap-break-word">
                {isGamified
                  ? t("artifactDrop.subtext")
                  : t("artifactDrop.subtextProductivity")}
              </p>

              <div className="flex items-start gap-3 w-full min-w-0">
                <div
                  className={cn(
                    "size-12 shrink-0 rounded-xl border flex items-center justify-center",
                    theme.iconBg,
                    theme.iconText,
                  )}
                >
                  <AchievementIcon
                    iconKey={artifact.iconName}
                    size={24}
                    fallback="trophy"
                  />
                </div>
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <span className="text-body-s font-bold text-neutral-50 wrap-break-word">
                    {name}
                  </span>
                  {lore && (
                    <span className="text-tiny text-neutral-300 wrap-break-word">
                      {lore}
                    </span>
                  )}
                  <span className="text-label-g font-medium text-neutral-400 mt-0.5 wrap-break-word">
                    {isGamified
                      ? t("artifactDrop.collectionTag")
                      : t("artifactDrop.collectionTagProductivity")}
                  </span>
                </div>
              </div>
            </article>
          );
        })()}

      {/* Botões de Ação */}
      <div className="flex flex-wrap items-center justify-center gap-2.5 w-full pt-2">
        {phase === "idle" && (
          <>
            <button
              ref={spinButtonRef}
              type="button"
              disabled={isOpeningServer}
              onClick={handleSpin}
              className={cn(
                APP_ACTION_PRIMARY,
                "w-full sm:w-auto justify-center px-6 py-3 rounded-xl text-body-m",
              )}
            >
              <Dices size={20} className="text-on-gold shrink-0" />
              <span>
                {isOpeningServer
                  ? t("drawingButton")
                  : isGamified
                    ? t("spinButton")
                    : t("spinButtonProductivity")}
              </span>
            </button>

            {batchIdleCount >= 2 && (
              <button
                type="button"
                disabled={isOpeningServer}
                onClick={handleBatchOpen}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-3 rounded-xl text-body-s",
                )}
              >
                <Layers size={17} className="shrink-0" aria-hidden="true" />
                <span>{t("batchOpenButton", { count: batchIdleCount })}</span>
              </button>
            )}
          </>
        )}

        {isSpinning && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="flex items-center justify-center gap-2 text-gold-ink dark:text-gold font-bold py-2 motion-safe:animate-pulse">
              <Dices size={18} aria-hidden="true" />
              <span>
                {isGamified
                  ? t("spinningStatus")
                  : t("spinningStatusProductivity")}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSkipSpin}
              className={cn(APP_ACTION_SECONDARY, "rounded-xl px-3.5 py-2")}
            >
              <FastForward size={14} aria-hidden="true" />
              <span>{t("skipAnimationButton")}</span>
            </button>
          </div>
        )}

        {phase === "batch-won" && (
          <>
            {batchArtifacts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/profile?collection=artifacts");
                }}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                <span>{t("artifactDrop.viewShowcaseButton")}</span>
                <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
              </button>
            )}

            {batchRemainingCount >= 2 && (
              <button
                type="button"
                disabled={isOpeningServer}
                onClick={handleBatchOpen}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                <Layers size={16} className="shrink-0" aria-hidden="true" />
                <span>
                  {t("batchOpenMoreButton", { count: batchRemainingCount })}
                </span>
              </button>
            )}

            {remainingBoxesCount === 1 && onOpenNextBox && (
              <button
                type="button"
                onClick={onOpenNextBox}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                <PackageOpen
                  size={16}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {t("openNextBoxButton", { count: remainingBoxesCount })}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className={cn(
                APP_ACTION_PRIMARY,
                "w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl text-body-s",
              )}
            >
              <Check
                size={18}
                className="text-on-gold shrink-0"
                aria-hidden="true"
              />
              <span>
                {isGamified
                  ? t("storeInBackpackButton")
                  : t("storeInBackpackButtonProductivity")}
              </span>
            </button>
          </>
        )}

        {phase === "won" && (
          <>
            {wonResult?.droppedArtifact && (
              <button
                type="button"
                disabled={isPerformingWonAction}
                onClick={() => {
                  onClose();
                  router.push("/profile?collection=artifacts");
                }}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                <span>{t("artifactDrop.viewShowcaseButton")}</span>
                <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
              </button>
            )}

            {wonInventoryItem && isWonTimeBased && onSendWonToFocus && (
              <button
                type="button"
                disabled={isPerformingWonAction}
                onClick={() => {
                  void runWonActionAndClose(onSendWonToFocus);
                }}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20",
                )}
              >
                {isPerformingWonAction ? (
                  <Loader2
                    size={16}
                    className="motion-safe:animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Flame size={16} className="shrink-0" aria-hidden="true" />
                )}
                <span>{t("sendWonToFocusButton")}</span>
              </button>
            )}

            {wonInventoryItem && isWonTimeBased && onUseWonCouponNow && (
              <button
                type="button"
                disabled={isPerformingWonAction}
                onClick={() => {
                  void runWonActionAndClose(onUseWonCouponNow);
                }}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                {isPerformingWonAction ? (
                  <Loader2
                    size={16}
                    className="motion-safe:animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Zap size={16} className="shrink-0" aria-hidden="true" />
                )}
                <span>{t("useWonNowButton")}</span>
              </button>
            )}

            {wonInventoryItem && !isWonTimeBased && onUseWonItem && (
              <button
                type="button"
                disabled={isPerformingWonAction}
                onClick={() => {
                  void runWonActionAndClose(onUseWonItem);
                }}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s border-primary/40 bg-primary/12 text-primary dark:text-primary-light hover:bg-primary/20",
                )}
              >
                <Zap size={16} className="shrink-0" aria-hidden="true" />
                <span>{t("useWonNowButton")}</span>
              </button>
            )}

            {remainingBoxesCount > 0 && onOpenNextBox && (
              <button
                type="button"
                disabled={isPerformingWonAction}
                onClick={onOpenNextBox}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                <PackageOpen
                  size={16}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {t("openNextBoxButton", { count: remainingBoxesCount })}
                </span>
              </button>
            )}

            {batchRemainingCount >= 2 && (
              <button
                type="button"
                disabled={isPerformingWonAction || isOpeningServer}
                onClick={handleBatchOpen}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl text-body-s",
                )}
              >
                <Layers size={16} className="shrink-0" aria-hidden="true" />
                <span>
                  {t("batchOpenMoreButton", { count: batchRemainingCount })}
                </span>
              </button>
            )}

            <button
              type="button"
              disabled={isPerformingWonAction}
              onClick={onClose}
              className={cn(
                APP_ACTION_PRIMARY,
                "w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl text-body-s",
              )}
            >
              <Check
                size={18}
                className="text-on-gold shrink-0"
                aria-hidden="true"
              />
              <span>
                {isGamified
                  ? t("storeInBackpackButton")
                  : t("storeInBackpackButtonProductivity")}
              </span>
            </button>
          </>
        )}
      </div>
    </BaseModal>
  );
}
