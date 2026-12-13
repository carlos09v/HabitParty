"use client";

import { Loader2 } from "lucide-react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { useProgressStore } from "@/store/progressStore";
import { cn } from "@/utils";

interface SidebarLinkProps {
  href: string;
  label: string;
  children: ReactNode;
  badge?: number | string;
  badgeVariant?: "default" | "gold";
  onClick?: () => void;
}

interface SidebarLinkContentProps {
  href: string;
  label: string;
  children: ReactNode;
  isActive: boolean;
  showBadge: boolean;
  badge?: number | string;
  badgeVariant: "default" | "gold";
}

function SidebarLinkContent({
  href,
  label,
  children,
  isActive,
  showBadge,
  badge,
  badgeVariant,
}: SidebarLinkContentProps) {
  const { pending } = useLinkStatus();
  const isHighlighted = isActive || pending;

  useEffect(() => {
    if (!pending) return;

    const taskId = `nav:${href}`;
    const timerId = window.setTimeout(() => {
      useProgressStore.getState().start(taskId, label);
    }, 120);

    return () => {
      window.clearTimeout(timerId);
      useProgressStore.getState().done(taskId);
    };
  }, [pending, href, label]);

  return (
    <div
      className={cn(
        "flex items-center justify-between px-3 py-2 rounded-lg border transition-colors text-body-s",
        isHighlighted
          ? "bg-primary/12 dark:bg-primary/20 text-primary dark:text-neutral-50 border-primary/30 dark:border-primary-light/30 font-semibold colorful:bg-linear-to-r colorful:from-primary/18 colorful:to-primary/6 colorful:dark:from-primary/32 colorful:dark:to-primary/10 colorful:border-primary/40 colorful:dark:border-primary-light/40 colorful:shadow-2xs"
          : "border-transparent text-neutral-300 group-hover:bg-neutral-50/6 group-hover:text-neutral-50 colorful:group-hover:bg-primary/8 colorful:dark:group-hover:bg-primary/16 font-medium",
      )}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1 truncate">
        <span
          className={cn(
            "transition-colors shrink-0",
            isHighlighted
              ? "text-primary dark:text-primary-light"
              : "text-neutral-400 dark:text-neutral-300 group-hover:text-primary dark:group-hover:text-primary-light",
          )}
          aria-hidden="true"
        >
          {pending && !isActive ? (
            <Loader2
              size={18}
              className="motion-safe:animate-spin text-primary dark:text-primary-light"
            />
          ) : (
            children
          )}
        </span>
        <span className="truncate">{label}</span>
      </div>

      {showBadge && (
        <span
          className={cn(
            "px-1.5 py-0.5 rounded-full font-mono text-tiny font-semibold tabular-nums shrink-0 transition-colors",
            badgeVariant === "gold" || isHighlighted
              ? "bg-primary text-on-primary"
              : "bg-surface dark:bg-white/10 text-neutral-200 border border-neutral-700/80 dark:border-white/15 group-hover:border-primary/40 dark:group-hover:border-primary-light/40 group-hover:text-primary dark:group-hover:text-primary-light",
          )}
        >
          {badge}
        </span>
      )}
    </div>
  );
}

export function SidebarLink({
  href,
  label,
  children,
  badge,
  badgeVariant = "default",
  onClick,
}: SidebarLinkProps) {
  const pathname = usePathname();
  const hrefPathname = href.split("?")[0];
  const isActive = pathname === hrefPathname;
  const numBadge = typeof badge === "number" ? badge : Number(badge);
  const showBadge =
    badge !== undefined && !Number.isNaN(numBadge) && numBadge > 0;

  return (
    <li>
      <Link
        href={href}
        onClick={onClick}
        aria-current={isActive ? "page" : undefined}
        className="block rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring group select-none"
      >
        <SidebarLinkContent
          href={href}
          label={label}
          isActive={isActive}
          showBadge={showBadge}
          badge={badge}
          badgeVariant={badgeVariant}
        >
          {children}
        </SidebarLinkContent>
      </Link>
    </li>
  );
}
