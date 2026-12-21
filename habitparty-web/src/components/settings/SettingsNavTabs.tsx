"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  type MouseEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { useSettingsDirtyState } from "@/components/settings/SettingsDirtyContext";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { SETTINGS_TABS } from "@/constants/settings";
import type { SettingsTabId } from "@/types/settings";
import { cn } from "@/utils/cn";

interface SettingsNavTabsProps {
  activeTab: SettingsTabId;
}

export function SettingsNavTabs({ activeTab }: SettingsNavTabsProps) {
  const t = useTranslations("settings.tabs");
  const tGuard = useTranslations("settings.unsavedGuard");
  const router = useRouter();
  const { hasUnsavedChanges, clearAllDirty, guardLinkClick } =
    useSettingsDirtyState();
  const [isPending, startTransition] = useTransition();
  const [pendingTab, setPendingTab] = useState<SettingsTabId | null>(null);
  const prevActiveTabRef = useRef(activeTab);
  const activeLinkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (prevActiveTabRef.current !== activeTab) {
      prevActiveTabRef.current = activeTab;
      clearAllDirty();
    }
    setPendingTab(null);
    activeLinkRef.current?.scrollIntoView({
      inline: "nearest",
      block: "nearest",
    });
  }, [activeTab, clearAllDirty]);

  const visualActiveTab = isPending && pendingTab ? pendingTab : activeTab;

  const handleTabClick = (
    e: MouseEvent<HTMLAnchorElement>,
    tabId: SettingsTabId,
    href: string,
  ) => {
    if (tabId === activeTab) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    if (hasUnsavedChanges) {
      guardLinkClick(e, href, "push");
      return;
    }
    e.preventDefault();
    setPendingTab(tabId);
    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  return (
    <nav
      aria-label={t("navAria")}
      className={cn(
        APP_SEGMENT_CONTAINER,
        "flex items-center overflow-x-auto custom-scrollbar horizontal-scroll-fade w-full py-1 px-1",
      )}
    >
      {SETTINGS_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = tab.id === visualActiveTab;
        const isTabLoading = isPending && tab.id === pendingTab;
        const href =
          tab.id === "profile" ? "/settings" : `/settings?tab=${tab.id}`;

        return (
          <Link
            key={tab.id}
            ref={tab.id === activeTab ? activeLinkRef : undefined}
            href={href}
            scroll={false}
            data-settings-nav-mode="push"
            aria-current={tab.id === activeTab ? "page" : undefined}
            aria-busy={isTabLoading || undefined}
            onClick={(e) => handleTabClick(e, tab.id, href)}
            className={cn(
              "inline-flex items-center gap-2 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 select-none px-3.5 py-1.5 pointer-coarse:min-h-10 text-xs sm:text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isActive ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
            )}
          >
            {isTabLoading ? (
              <Loader2
                size={15}
                aria-hidden="true"
                className="shrink-0 motion-safe:animate-spin text-current"
              />
            ) : (
              <Icon
                size={15}
                aria-hidden="true"
                className={cn(
                  "shrink-0",
                  isActive ? "text-on-primary" : "text-neutral-400",
                )}
              />
            )}
            <span>{t(tab.id)}</span>
            {tab.id === activeTab && hasUnsavedChanges && !isTabLoading && (
              <>
                <span
                  aria-hidden="true"
                  title={tGuard("unsavedDotAria")}
                  className="w-2 h-2 rounded-full bg-gold-warm ring-2 ring-on-primary/80 shrink-0"
                />
                <span className="sr-only">{tGuard("unsavedDotAria")}</span>
              </>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
