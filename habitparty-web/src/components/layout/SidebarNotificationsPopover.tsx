"use client";

import {
  AlertCircle,
  Bell,
  Check,
  CheckCheck,
  Flame,
  History,
  Loader2,
  Package,
  Receipt,
  Trophy,
  UserCheck,
  UserPlus,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import type { SidebarNotification } from "@/actions/notificationActions";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { useAnchoredPopoverPosition } from "@/hooks/useAnchoredPopoverPosition";
import { useClickOutside } from "@/hooks/useClickOutside";
import { useIsClient } from "@/hooks/useIsClient";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  isSidebarNotificationRead,
  useSidebarNotifications,
} from "@/hooks/useSidebarNotifications";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { cn } from "@/utils";

const POPOVER_OPTIONS = {
  preferredSide: "right" as const,
  popoverWidth: 348,
  popoverHeight: 440,
  margin: 12,
};

export interface SidebarNotificationsPopoverProps {
  className?: string;
  isMobile?: boolean;
  onNavigate?: () => void;
}

function NotificationTypeIcon({ type }: { type: SidebarNotification["type"] }) {
  switch (type) {
    case "overdue":
      return (
        <AlertCircle
          size={15}
          className="text-danger-500 dark:text-rose-400 shrink-0"
          aria-hidden="true"
        />
      );
    case "reminder":
      return (
        <Bell
          size={15}
          className="text-amber-700 dark:text-amber-400 shrink-0"
          aria-hidden="true"
        />
      );
    case "streak":
      return (
        <Flame
          size={15}
          className="text-amber-700 dark:text-amber-400 shrink-0"
          aria-hidden="true"
        />
      );
    case "daily_yesterday":
      return (
        <History
          size={15}
          className="text-amber-700 dark:text-amber-400 shrink-0"
          aria-hidden="true"
        />
      );
    case "effort_upgrade":
      return (
        <Zap
          size={15}
          className="text-primary dark:text-primary-light shrink-0"
          aria-hidden="true"
        />
      );
    case "debt":
      return (
        <Receipt
          size={15}
          className="text-danger-500 dark:text-rose-400 shrink-0"
          aria-hidden="true"
        />
      );
    case "focus_item":
      return (
        <Package
          size={15}
          className="text-gold-ink dark:text-gold shrink-0"
          aria-hidden="true"
        />
      );
    case "social_request":
      return (
        <UserPlus
          size={15}
          className="text-gold-ink dark:text-gold shrink-0"
          aria-hidden="true"
        />
      );
    case "social_accepted":
      return (
        <UserCheck
          size={15}
          className="text-emerald-700 dark:text-emerald-400 shrink-0"
          aria-hidden="true"
        />
      );
    case "social_milestone":
      return (
        <Trophy
          size={15}
          className="text-gold-ink dark:text-gold shrink-0"
          aria-hidden="true"
        />
      );
    default:
      return (
        <Bell size={15} className="text-info shrink-0" aria-hidden="true" />
      );
  }
}

export function SidebarNotificationsPopover({
  className,
  isMobile = false,
  onNavigate,
}: SidebarNotificationsPopoverProps = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("notifications");
  const isClient = useIsClient();
  const isMobileScreen = useMediaQuery("(max-width: 639px)", false);

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"UNREAD" | "ALL">("UNREAD");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);

  const {
    notifications,
    dismissedIds,
    friendRequestState,
    isPending,
    refreshIfStale,
    markSingleRead,
    markAllRead,
    markSeenOnNavigate,
    respondFriendRequest,
  } = useSidebarNotifications();

  const isFocusWorkRunning = useFocusTimerStore(
    (s) => s.isActive && !s.isPaused && s.phase === "WORK",
  );

  const togglePopover = () => {
    if (!isOpen && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const asideRect = triggerRef.current
        .closest("aside")
        ?.getBoundingClientRect();
      const rightEdge = asideRect
        ? Math.max(rect.right, asideRect.right)
        : rect.right;
      setAnchorRect({
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rightEdge,
        width: rightEdge - rect.left,
        height: rect.height,
        x: rect.left,
        y: rect.top,
      } as DOMRect);
      refreshIfStale();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  };

  const closePopover = useCallback(() => {
    setIsOpen(false);
  }, []);

  useClickOutside(popoverRef, closePopover, {
    enabled: isOpen,
    onEscape: closePopover,
    extraRefs: [triggerRef],
  });

  const position = useAnchoredPopoverPosition(
    isOpen && !isMobileScreen,
    anchorRect,
    popoverRef,
    POPOVER_OPTIONS,
    isClient,
  );

  const unreadNotifications = notifications.filter(
    (n) => !isSidebarNotificationRead(n, dismissedIds),
  );
  const displayedNotifications =
    activeTab === "UNREAD" ? unreadNotifications : notifications;

  const unreadCount = unreadNotifications.length;
  const hasDanger = unreadNotifications.some((n) => n.severity === "danger");
  const hasWarning = unreadNotifications.some((n) => n.severity === "warning");
  const showUnreadHighlight = unreadCount > 0 && !isFocusWorkRunning;

  const handleNotificationNavigate = (n: SidebarNotification) => {
    markSeenOnNavigate(n);

    if (
      n.actionKind === "streak_recovery" &&
      pathname === "/dashboard" &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new CustomEvent("habitparty:open-streak-recovery"));
    }

    closePopover();
    onNavigate?.();
  };

  const handleRespondFriendRequest = async (
    n: SidebarNotification,
    accept: boolean,
  ) => {
    const result = await respondFriendRequest(n, accept);
    if (!result.success) {
      toast.error(result.error || t("socialRequestActionError"));
      return;
    }

    toast.success(
      accept
        ? t("socialRequestAcceptedToast")
        : t("socialRequestDeclinedToast"),
    );
    if (pathname?.startsWith("/profile")) {
      router.refresh();
    }
  };

  return (
    <div className={cn("relative w-full", className)}>
      {/* Botão de Disparo (Notificações) */}
      <button
        ref={triggerRef}
        type="button"
        onClick={togglePopover}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={t("triggerAria", { count: unreadCount })}
        className={cn(
          "flex w-full items-center justify-between px-3 rounded-lg transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring border text-left cursor-pointer group select-none",
          isMobile ? "h-11 py-2.5 text-body-s" : "h-8 py-1.5 text-xs",
          isOpen
            ? "bg-primary/12 dark:bg-primary/26 text-primary dark:text-neutral-50 border-primary/30 dark:border-primary-light/40 font-semibold"
            : cn(
                "border-neutral-700/75 dark:border-white/10 bg-surface/40 dark:bg-white/3 hover:bg-neutral-50/6 hover:border-neutral-600 dark:hover:bg-white/6 dark:hover:border-white/20 hover:text-neutral-50",
                showUnreadHighlight
                  ? "text-neutral-100 font-semibold"
                  : "text-neutral-300 font-medium",
              ),
        )}
      >
        <div
          className={cn(
            "flex items-center min-w-0",
            isMobile ? "gap-3" : "gap-2.5",
          )}
        >
          <span
            className={cn(
              "transition-colors shrink-0",
              isOpen
                ? "text-primary dark:text-primary-light"
                : showUnreadHighlight
                  ? "text-neutral-200 group-hover:text-primary dark:group-hover:text-primary-light"
                  : "text-neutral-400 group-hover:text-primary dark:group-hover:text-primary-light",
            )}
            aria-hidden="true"
          >
            <Bell size={isMobile ? 18 : 16} />
          </span>
          <span className="transition-colors truncate">{t("label")}</span>
        </div>

        {/* Badge de Contagem (único indicador semântico; discreto durante Focus WORK) */}
        {unreadCount > 0 && (
          <span
            className={cn(
              "min-w-4.5 h-4.5 px-1.5 rounded-full font-mono tabular-nums text-tiny font-semibold flex items-center justify-center shrink-0",
              isFocusWorkRunning
                ? "bg-surface border border-neutral-600/80 dark:bg-white/10 dark:border-white/15 text-neutral-300"
                : hasDanger
                  ? "bg-danger-500 text-white"
                  : hasWarning
                    ? "bg-amber-500/15 border border-amber-500/40 text-amber-900 dark:text-amber-300"
                    : "bg-primary text-on-primary",
            )}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Popover em Portal (Bottom Sheet no mobile < 640px, Popover ancorado no desktop >= 640px) */}
      {isOpen &&
        isClient &&
        createPortal(
          <>
            <div
              className="fixed inset-0 bg-neutral-950/75 z-[119] sm:hidden animate-in fade-in motion-reduce:animate-none duration-150"
              aria-hidden="true"
            />
            <div
              ref={popoverRef}
              role="dialog"
              aria-modal={isMobileScreen ? true : undefined}
              aria-label={t("dialogAria")}
              style={
                isMobileScreen
                  ? undefined
                  : {
                      top: `${position.top}px`,
                      left: `${position.left}px`,
                    }
              }
              className={cn(
                "fixed z-[120] flex flex-col border border-neutral-700/80 dark:border-white/14 bg-card dark:bg-popover shadow-popover-dark dark:shadow-2xl overflow-hidden animate-in fade-in motion-reduce:animate-none",
                "max-sm:inset-x-0 max-sm:bottom-0 max-sm:w-full max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:border-x-0 max-sm:border-b-0 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-sm:max-h-[78dvh] max-sm:slide-in-from-bottom max-sm:duration-200",
                "sm:w-[348px] sm:max-w-[calc(100vw-24px)] sm:max-h-[440px] sm:rounded-2xl sm:zoom-in-95 sm:duration-150",
              )}
            >
              {/* Alça visual para bottom sheet no mobile */}
              <div
                aria-hidden="true"
                className="sm:hidden w-10 h-1 rounded-full bg-neutral-500/45 dark:bg-white/25 mx-auto mt-2 shrink-0"
              />

              {/* Header do Popover */}
              <header className="px-3.5 py-3 border-b border-neutral-700/75 dark:border-white/10 flex flex-col gap-2 shrink-0 bg-surface/60 dark:bg-surface/45">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-neutral-100 text-body-s truncate">
                      {t("headerTitle")}
                    </span>
                    {unreadCount > 0 && (
                      <span
                        className={cn(
                          "px-1.5 py-px rounded-full font-mono tabular-nums text-tiny font-semibold border shrink-0",
                          isFocusWorkRunning
                            ? "border-neutral-600/75 bg-surface text-neutral-300 dark:border-white/15 dark:bg-white/6"
                            : hasDanger
                              ? "border-danger-500/40 bg-danger-500/12 text-danger-500 dark:text-rose-400"
                              : hasWarning
                                ? "border-amber-500/40 bg-amber-500/12 text-amber-900 dark:text-amber-300"
                                : "border-primary/35 bg-primary/12 text-primary dark:text-primary-light",
                        )}
                      >
                        {unreadCount}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => markAllRead(unreadNotifications)}
                        title={t("markAllRead")}
                        aria-label={t("markAllRead")}
                        className="min-w-7 min-h-7 p-1 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring flex items-center justify-center"
                      >
                        <CheckCheck size={14} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closePopover}
                      aria-label={t("closeAria")}
                      className="min-w-7 min-h-7 p-1 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring flex items-center justify-center"
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isFocusWorkRunning && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-neutral-700/60 dark:border-white/10 bg-surface/65 text-tiny text-neutral-300">
                    <VolumeX
                      size={12}
                      className="shrink-0 text-neutral-400"
                      aria-hidden="true"
                    />
                    <span className="truncate">{t("focusDndHint")}</span>
                  </div>
                )}
              </header>

              {/* Tabs: Não lidas (padrão) vs Todas */}
              <div className="px-3 pt-2.5 pb-1 shrink-0">
                <div
                  role="tablist"
                  aria-label={t("dialogAria")}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                      e.preventDefault();
                      const nextTab = activeTab === "UNREAD" ? "ALL" : "UNREAD";
                      setActiveTab(nextTab);
                      const tabs =
                        e.currentTarget.querySelectorAll<HTMLButtonElement>(
                          '[role="tab"]',
                        );
                      const targetIndex = nextTab === "UNREAD" ? 0 : 1;
                      tabs[targetIndex]?.focus();
                    }
                  }}
                  className={cn(
                    APP_SEGMENT_CONTAINER,
                    "flex items-center w-full",
                  )}
                >
                  <button
                    type="button"
                    role="tab"
                    tabIndex={activeTab === "UNREAD" ? 0 : -1}
                    aria-selected={activeTab === "UNREAD"}
                    onClick={() => setActiveTab("UNREAD")}
                    className={cn(
                      "flex-1 py-1 px-2 text-xs text-center",
                      activeTab === "UNREAD"
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    {t("tabUnread", { count: unreadNotifications.length })}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    tabIndex={activeTab === "ALL" ? 0 : -1}
                    aria-selected={activeTab === "ALL"}
                    onClick={() => setActiveTab("ALL")}
                    className={cn(
                      "flex-1 py-1 px-2 text-xs text-center",
                      activeTab === "ALL"
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    {t("tabAll", { count: notifications.length })}
                  </button>
                </div>
              </div>

              {/* Lista de Notificações */}
              <div className="p-2.5 overflow-y-auto overscroll-contain custom-scrollbar flex-1 flex flex-col gap-2">
                {isPending && displayedNotifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-neutral-400">
                    {t("updating")}
                  </div>
                ) : displayedNotifications.length === 0 ? (
                  <div className="p-6 text-center flex flex-col items-center justify-center gap-2">
                    <div className="size-9 rounded-full bg-success-500/10 border border-success-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
                      <CheckCheck size={18} aria-hidden="true" />
                    </div>
                    <p className="text-body-s font-semibold text-neutral-200">
                      {t("emptyTitle")}
                    </p>
                    <p className="text-tiny text-neutral-400">
                      {activeTab === "ALL"
                        ? t("emptyAllSubtitle")
                        : t("emptySubtitle")}
                    </p>
                  </div>
                ) : (
                  displayedNotifications.map((n) => {
                    const isRead = isSidebarNotificationRead(n, dismissedIds);
                    const reqStatus = friendRequestState[n.id];
                    const isFriendReqPending = reqStatus === "pending";
                    const showFriendActions =
                      n.actionKind === "friend_request" &&
                      Boolean(n.referenceId) &&
                      !isRead &&
                      !reqStatus;

                    return (
                      <div
                        key={n.id}
                        className={cn(
                          "rounded-xl border transition-colors p-2.5 flex flex-col gap-2",
                          isRead
                            ? "border-neutral-700/55 dark:border-white/8 bg-surface/30 hover:bg-surface/45 hover:border-neutral-600/80 dark:hover:border-white/14"
                            : "border-neutral-600/80 dark:border-white/14 bg-surface/65 hover:border-primary/45 dark:hover:border-primary-light/40",
                        )}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="mt-0.5 shrink-0">
                            <NotificationTypeIcon type={n.type} />
                          </div>

                          <Link
                            href={n.href}
                            onClick={() => handleNotificationNavigate(n)}
                            className="flex-1 min-w-0 flex flex-col gap-0.5 text-left rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring group/item"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span
                                className={cn(
                                  "text-xs leading-snug line-clamp-2 transition-colors",
                                  isRead
                                    ? "font-medium text-neutral-300"
                                    : "font-semibold text-neutral-100 group-hover/item:text-primary dark:group-hover/item:text-primary-light",
                                )}
                              >
                                {n.title}
                              </span>
                            </div>
                            <p className="text-label-g text-neutral-400 line-clamp-2 leading-relaxed">
                              {n.description}
                            </p>
                            <div className="flex items-center gap-1.5 pt-0.5 text-tiny text-neutral-400">
                              {n.categoryLabel && (
                                <span className="font-medium text-neutral-300">
                                  {n.categoryLabel}
                                </span>
                              )}
                              {n.categoryLabel && (
                                <span aria-hidden="true">·</span>
                              )}
                              <span className="font-mono tabular-nums">
                                {n.timestamp}
                              </span>
                              {isRead && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-neutral-400">
                                    {t("readBadge")}
                                  </span>
                                </>
                              )}
                            </div>
                          </Link>

                          {!isRead && !isFriendReqPending && (
                            <button
                              type="button"
                              onClick={() => markSingleRead(n)}
                              title={t("markReadAria")}
                              aria-label={t("markReadAria")}
                              className="shrink-0 min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                            >
                              <Check size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        {showFriendActions && (
                          <div className="flex items-center gap-1.5 pl-6">
                            <button
                              type="button"
                              onClick={() =>
                                handleRespondFriendRequest(n, true)
                              }
                              className="px-2.5 py-1 rounded-md bg-primary hover:bg-primary-dark text-on-primary text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                            >
                              {t("socialAccept")}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleRespondFriendRequest(n, false)
                              }
                              className="px-2.5 py-1 rounded-md border border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface text-neutral-200 hover:text-neutral-50 text-tiny font-semibold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                            >
                              {t("socialDecline")}
                            </button>
                          </div>
                        )}

                        {isFriendReqPending && (
                          <div className="flex items-center gap-1.5 pl-6 text-tiny text-neutral-400">
                            <Loader2
                              size={12}
                              className="motion-safe:animate-spin"
                              aria-hidden="true"
                            />
                            <span>{t("updating")}</span>
                          </div>
                        )}

                        {(reqStatus === "accepted" ||
                          reqStatus === "declined") && (
                          <div className="pl-6 text-tiny font-medium text-neutral-300">
                            {reqStatus === "accepted"
                              ? t("socialRequestAcceptedState")
                              : t("socialRequestDeclinedState")}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}
