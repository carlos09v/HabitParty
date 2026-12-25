"use client";

import {
  AlertTriangle,
  CalendarRange,
  Check,
  Copy,
  Download,
  Lock,
  Moon,
  RotateCw,
  Share2,
  Sun,
  User as UserIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { getThemePolarity } from "@/constants/themes";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type {
  AchievementItemResponseDTO,
  ArtifactItemResponseDTO,
  ProfileHighlightResponseDTO,
  ShowcaseStatsResponseDTO,
  TaskStreakHighlightDTO,
} from "@/types/showcase";
import type { UserRetrospectiveData } from "@/types/social";
import { cn } from "@/utils/cn";
import {
  CARD_DIMENSIONS,
  exportCanvasToPngBlob,
  renderProfileOrRetrospectiveCanvas,
  triggerPngBlobDownload,
} from "@/utils/profile-card";
import {
  type ProfilePreviewCardUser,
  useProfileCardRenderInput,
} from "./useProfileCardRenderInput";

interface ProfilePreviewCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "profile" | "retrospective";
  isGamified: boolean;
  user: ProfilePreviewCardUser;
  stats?: ShowcaseStatsResponseDTO | null;
  highlights?: ProfileHighlightResponseDTO[];
  achievements?: AchievementItemResponseDTO[];
  artifacts?: ArtifactItemResponseDTO[];
  taskStreaks?: TaskStreakHighlightDTO[];
  retrospective?: UserRetrospectiveData | null;
  activeFrameId?: string | null;
}

export function ProfilePreviewCardModal({
  isOpen,
  onClose,
  initialMode = "profile",
  isGamified,
  user,
  stats,
  highlights = [],
  achievements = [],
  artifacts = [],
  taskStreaks = [],
  retrospective = null,
  activeFrameId,
}: ProfilePreviewCardModalProps) {
  const t = useTranslations("showcase.previewCard");
  const authenticatedUser = useUserStore((s) => s.user);
  const isUnauthorizedTarget = Boolean(
    authenticatedUser &&
      ((user.id && authenticatedUser.id !== user.id) ||
        (!user.id &&
          user.username &&
          authenticatedUser.username &&
          authenticatedUser.username.toLowerCase() !==
            user.username.toLowerCase())),
  );

  const canShowRetrospective = Boolean(retrospective?.eligible);
  const [mode, setMode] = useState<"profile" | "retrospective">(
    initialMode === "retrospective" && canShowRetrospective
      ? "retrospective"
      : "profile",
  );
  const [cardTheme, setCardTheme] = useState<"dark" | "light">(() =>
    getThemePolarity(useUIStore.getState().theme),
  );
  const [includeFriendCode, setIncludeFriendCode] = useState(
    Boolean(user.friendCode),
  );
  const [isDownloading, setIsDownloading] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isCanvasReady, setIsCanvasReady] = useState(false);
  const [canvasError, setCanvasError] = useState(false);
  const [renderAttempt, setRenderAttempt] = useState(0);
  const { copied: linkCopied, copy: copyProfileLink } = useCopyFeedback();
  const [canNativeShare, setCanNativeShare] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setCanNativeShare(
      typeof navigator !== "undefined" && typeof navigator.share === "function",
    );
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setMode(
      initialMode === "retrospective" && canShowRetrospective
        ? "retrospective"
        : "profile",
    );
  }, [isOpen, initialMode, canShowRetrospective]);

  const renderInput = useProfileCardRenderInput({
    mode,
    theme: cardTheme,
    isGamified,
    user,
    stats,
    highlights,
    achievements,
    artifacts,
    taskStreaks,
    retrospective,
    activeFrameId,
    includeFriendCode,
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: renderAttempt força nova tentativa manual de renderização após erro
  useEffect(() => {
    if (!isOpen || !previewCanvasRef.current || isUnauthorizedTarget) return;
    const controller = new AbortController();
    setIsCanvasReady(false);
    setCanvasError(false);
    // Preview interativo usa resolução adaptativa (até 1.5x); o export PNG usa 2x dedicado.
    const previewPixelRatio =
      typeof window !== "undefined"
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : 1;
    void renderProfileOrRetrospectiveCanvas(
      previewCanvasRef.current,
      renderInput,
      previewPixelRatio,
      { signal: controller.signal },
    )
      .then(() => {
        if (!controller.signal.aborted) {
          setIsCanvasReady(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCanvasError(true);
        }
      });
    return () => controller.abort();
  }, [isOpen, isUnauthorizedTarget, renderInput, renderAttempt]);

  if (isUnauthorizedTarget) {
    return null;
  }

  const renderHighResPngBlob = async (): Promise<{
    blob: Blob;
    filename: string;
  }> => {
    const offscreen = document.createElement("canvas");
    await renderProfileOrRetrospectiveCanvas(offscreen, renderInput, 2);
    const blob = await exportCanvasToPngBlob(offscreen);
    const suffix =
      mode === "retrospective" && retrospective
        ? `retrospective-${retrospective.year}`
        : "profile-card";
    const filename = `habitparty-${user.username || "member"}-${suffix}.png`;
    return { blob, filename };
  };

  const handleDownloadPng = async () => {
    if (isUnauthorizedTarget) return;
    setIsDownloading(true);
    try {
      const { blob, filename } = await renderHighResPngBlob();
      triggerPngBlobDownload(blob, filename);
      toast.success(t("downloadSuccess"));
    } catch {
      toast.error(t("downloadError"));
    } finally {
      setIsDownloading(false);
    }
  };

  const cleanUsername = user.username?.trim() || "";

  const handleNativeShare = async () => {
    if (isUnauthorizedTarget || typeof navigator?.share !== "function") return;
    setIsSharing(true);
    try {
      const profileUrl = cleanUsername
        ? `${window.location.origin}/profile/${encodeURIComponent(cleanUsername)}`
        : undefined;
      const canCheckShare = typeof navigator.canShare === "function";

      if (canCheckShare && typeof File !== "undefined") {
        const probeFile = new File([], "preview.png", { type: "image/png" });
        const canShareFilesWithUrl =
          Boolean(profileUrl) &&
          navigator.canShare({
            title: t("modalTitle"),
            url: profileUrl,
            files: [probeFile],
          });
        const canShareFilesOnly =
          !canShareFilesWithUrl &&
          navigator.canShare({
            title: t("modalTitle"),
            files: [probeFile],
          });

        if (canShareFilesWithUrl || canShareFilesOnly) {
          const { blob, filename } = await renderHighResPngBlob();
          const file = new File([blob], filename, { type: "image/png" });
          await navigator.share(
            canShareFilesWithUrl && profileUrl
              ? { title: t("modalTitle"), url: profileUrl, files: [file] }
              : { title: t("modalTitle"), files: [file] },
          );
          return;
        }
      }

      await navigator.share(
        profileUrl
          ? { title: t("modalTitle"), url: profileUrl }
          : { title: t("modalTitle") },
      );
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      toast.error(t("shareError"));
    } finally {
      setIsSharing(false);
    }
  };

  const handleCopyProfileLink = () => {
    if (!cleanUsername) return;
    const profileUrl = `${window.location.origin}/profile/${encodeURIComponent(
      cleanUsername,
    )}`;
    void copyProfileLink(profileUrl, {
      success: t("linkCopied"),
      error: t("copyLinkError"),
    });
  };

  const dims = CARD_DIMENSIONS[mode];
  const resolvedVisibility =
    user.profileVisibility ?? authenticatedUser?.profileVisibility ?? "PUBLIC";
  const isRestrictedProfile = resolvedVisibility !== "PUBLIC";

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      preventClose={isDownloading || isSharing}
      title={t("modalTitle")}
      description={t("modalSubtitle")}
      headerIcon={<Share2 size={18} aria-hidden="true" />}
      headerIconVariant="plain"
      size="xl"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset
            className={cn(
              APP_SEGMENT_CONTAINER,
              "m-0 max-w-full overflow-x-auto horizontal-scroll-fade p-1 gap-1",
            )}
          >
            <legend className="sr-only">{t("modeGroupAria")}</legend>
            <button
              type="button"
              aria-pressed={mode === "profile"}
              onClick={() => setMode("profile")}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-7 pointer-coarse:min-h-10 px-3 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                mode === "profile" ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
              )}
            >
              <UserIcon size={14} aria-hidden="true" />
              <span>{t("modeProfile")}</span>
            </button>

            {canShowRetrospective && retrospective && (
              <button
                type="button"
                aria-pressed={mode === "retrospective"}
                onClick={() => setMode("retrospective")}
                className={cn(
                  "inline-flex items-center gap-1.5 min-h-7 pointer-coarse:min-h-10 px-3 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  mode === "retrospective"
                    ? APP_SEGMENT_ACTIVE
                    : APP_SEGMENT_INACTIVE,
                )}
              >
                <CalendarRange size={14} aria-hidden="true" />
                <span>
                  {t("modeRetrospective", { year: retrospective.year })}
                </span>
              </button>
            )}
          </fieldset>

          <fieldset
            className={cn(
              APP_SEGMENT_CONTAINER,
              "m-0 max-w-full overflow-x-auto horizontal-scroll-fade p-1 gap-1",
            )}
          >
            <legend className="sr-only">{t("themeGroupAria")}</legend>
            <button
              type="button"
              onClick={() => setCardTheme("dark")}
              aria-pressed={cardTheme === "dark"}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-7 pointer-coarse:min-h-10 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                cardTheme === "dark"
                  ? APP_SEGMENT_ACTIVE
                  : APP_SEGMENT_INACTIVE,
              )}
            >
              <Moon size={13} aria-hidden="true" />
              <span>{t("themeDark")}</span>
            </button>
            <button
              type="button"
              onClick={() => setCardTheme("light")}
              aria-pressed={cardTheme === "light"}
              className={cn(
                "inline-flex items-center gap-1.5 min-h-7 pointer-coarse:min-h-10 px-2.5 py-1.5 rounded-md text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                cardTheme === "light"
                  ? APP_SEGMENT_ACTIVE
                  : APP_SEGMENT_INACTIVE,
              )}
            >
              <Sun size={13} aria-hidden="true" />
              <span>{t("themeLight")}</span>
            </button>
          </fieldset>
        </div>

        {user.friendCode && (
          <label className="inline-flex items-center gap-2.5 min-h-6 pointer-coarse:min-h-10 text-xs font-medium text-neutral-200 cursor-pointer select-none w-fit">
            <input
              type="checkbox"
              checked={includeFriendCode}
              onChange={(e) => setIncludeFriendCode(e.target.checked)}
              className="checkbox-custom"
            />
            <span>{t("includeFriendCode", { code: user.friendCode })}</span>
          </label>
        )}

        <div className="relative w-full rounded-xl border border-neutral-700/75 dark:border-white/[0.12] bg-background/80 p-2 overflow-hidden">
          {!isCanvasReady && !canvasError && (
            <div
              aria-hidden="true"
              className="absolute inset-2 rounded-lg bg-surface/70 motion-safe:animate-pulse"
            />
          )}
          {canvasError && (
            <div
              role="alert"
              className="absolute inset-2 z-10 rounded-lg bg-surface/95 flex flex-col items-center justify-center gap-3 p-4 text-center"
            >
              <AlertTriangle
                size={24}
                className="text-danger-500 dark:text-rose-400"
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-neutral-300">
                {t("previewError")}
              </p>
              <button
                type="button"
                onClick={() => setRenderAttempt((n) => n + 1)}
                className={APP_ACTION_SECONDARY}
              >
                <RotateCw size={13} aria-hidden="true" />
                <span>{t("retryPreview")}</span>
              </button>
            </div>
          )}
          <canvas
            ref={previewCanvasRef}
            role="img"
            aria-label={t("canvasAria", {
              name: user.fullName || user.username || "HabitParty",
            })}
            style={{ aspectRatio: `${dims.width} / ${dims.height}` }}
            className={cn(
              "w-full h-auto block rounded-lg transition-opacity duration-200",
              isCanvasReady ? "opacity-100" : "opacity-0",
            )}
          />
        </div>

        {isRestrictedProfile && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
            <Lock size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {resolvedVisibility === "FRIENDS_ONLY"
                ? t("friendsOnlyLinkWarning")
                : t("privateLinkWarning")}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          {cleanUsername && (
            <button
              type="button"
              onClick={handleCopyProfileLink}
              className={cn(
                APP_ACTION_SECONDARY,
                "flex-1 sm:flex-initial justify-center py-2 px-4",
              )}
            >
              {linkCopied ? (
                <Check
                  size={15}
                  className="text-success-300 dark:text-emerald-400"
                  aria-hidden="true"
                />
              ) : (
                <Copy size={15} aria-hidden="true" />
              )}
              <span>{t("copyProfileLink")}</span>
            </button>
          )}

          {canNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={isSharing || isDownloading}
              className={cn(
                APP_ACTION_SECONDARY,
                "flex-1 sm:flex-initial justify-center py-2 px-4",
              )}
            >
              <Share2 size={15} aria-hidden="true" />
              <span>{isSharing ? t("sharing") : t("shareNative")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isDownloading || isSharing}
            className={cn(
              APP_ACTION_PRIMARY,
              "flex-1 sm:flex-initial justify-center py-2 px-4",
            )}
          >
            <Download size={15} aria-hidden="true" />
            <span>{isDownloading ? t("downloading") : t("downloadPng")}</span>
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
