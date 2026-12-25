"use client";

import { Users } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId } from "react";
import { createPortal } from "react-dom";
import { FriendIdentityCell } from "@/components/showcase/friends/FriendIdentityCell";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useFloatingPopover } from "@/hooks/useFloatingPopover";
import { resolveUserAvatarFrame } from "@/store/userStore";
import type { FriendConnectionItem } from "@/types/social";

interface TierFriendsPopoverProps {
  friends: FriendConnectionItem[];
  isGamified?: boolean;
}

export function TierFriendsPopover({
  friends,
  isGamified = false,
}: TierFriendsPopoverProps) {
  const t = useTranslations("showcase.progression.pyramid");
  const format = useFormatter();
  const popoverId = useId();
  const popover = useFloatingPopover<
    HTMLDivElement,
    HTMLButtonElement,
    HTMLDivElement
  >({
    align: "right",
    estimatedWidth: 272,
    estimatedHeight: 220,
    offset: 8,
    margin: 12,
    zIndex: 9999,
    restoreFocusOnEscape: true,
  });

  useEffect(() => {
    if (popover.isOpen && popover.shouldRenderPortal && popover.floatingStyle) {
      popover.popoverRef.current?.focus({ preventScroll: true });
    }
  }, [
    popover.isOpen,
    popover.shouldRenderPortal,
    popover.floatingStyle,
    popover.popoverRef,
  ]);

  const previewFriends = friends.slice(0, 2);
  const extraCount = Math.max(0, friends.length - previewFriends.length);

  return (
    <div ref={popover.containerRef} className="relative shrink-0">
      <button
        ref={popover.triggerRef}
        type="button"
        onClick={popover.toggle}
        aria-expanded={popover.isOpen}
        aria-controls={popover.isOpen ? popoverId : undefined}
        aria-label={t("friendsHereAria", { count: friends.length })}
        className="inline-flex items-center gap-1 min-h-8 pointer-coarse:min-h-10 px-2 py-1 rounded-full border border-neutral-600/80 dark:border-white/[0.15] bg-surface/90 hover:border-primary/55 dark:hover:border-primary-light/55 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <span className="flex -space-x-2">
          {previewFriends.map((conn) => (
            <span
              key={conn.user.id}
              className="ring-2 ring-card dark:ring-surface rounded-full"
            >
              <UserAvatar
                src={conn.user.profilePhotoUrl}
                name={conn.user.fullName || conn.user.username}
                size="sm"
                hasRing={conn.user.isPremium}
                frameId={resolveUserAvatarFrame(
                  conn.user.avatarFrame,
                  conn.user.isPremium,
                )}
                presetId={conn.user.avatarPreset}
                animateFrame={false}
                className="w-6 h-6 text-tiny"
              />
            </span>
          ))}
        </span>
        {extraCount > 0 ? (
          <span className="text-label-g font-mono font-semibold text-neutral-300 pl-0.5 tabular-nums">
            +{extraCount}
          </span>
        ) : (
          <Users
            size={12}
            className="text-neutral-400 shrink-0"
            aria-hidden="true"
          />
        )}
      </button>

      {popover.isOpen &&
        popover.shouldRenderPortal &&
        popover.floatingStyle &&
        popover.portalContainer &&
        createPortal(
          <div
            ref={popover.popoverRef}
            id={popoverId}
            role="dialog"
            tabIndex={-1}
            aria-label={t("friendsHereTitle", { count: friends.length })}
            style={popover.floatingStyle}
            className="z-[9999] w-68 max-w-[calc(100vw-1.5rem)] rounded-xl border border-neutral-700/75 dark:border-white/14 bg-popover p-3 shadow-2xl outline-hidden motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-neutral-700/70 dark:border-white/10">
              <span className="text-xs font-bold text-neutral-50">
                {t("friendsHereTitle", { count: friends.length })}
              </span>
              <Users
                size={13}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
            </div>

            <ul className="flex flex-col gap-1.5 max-h-56 overflow-y-auto custom-scrollbar">
              {friends.map((conn) => (
                <li key={conn.user.id}>
                  <FriendIdentityCell
                    user={conn.user}
                    variant="compact"
                    metaText={t(isGamified ? "friendXpMeta" : "friendPtsMeta", {
                      xp: format.number(conn.user.totalXp ?? 0),
                    })}
                    onNavigate={popover.close}
                  />
                </li>
              ))}
            </ul>
          </div>,
          popover.portalContainer,
        )}
    </div>
  );
}
