"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils/cn";
import { handleTabListKeyDown } from "@/utils/showcaseUtils";

export function ShowcaseTabPanelFallback() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col gap-4 motion-safe:animate-pulse"
    >
      <div className="app-card rounded-2xl p-5 flex flex-col gap-3">
        <div className="h-5 w-48 rounded bg-neutral-700/60 dark:bg-white/12" />
        <div className="h-3.5 w-80 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="h-16 rounded-xl bg-neutral-700/35 dark:bg-white/[0.05]" />
          <div className="h-16 rounded-xl bg-neutral-700/35 dark:bg-white/[0.05]" />
          <div className="h-16 rounded-xl bg-neutral-700/35 dark:bg-white/[0.05]" />
        </div>
      </div>
    </div>
  );
}

export interface ShowcaseTabItem<T extends string = string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badge?: string;
  onPreload?: () => void;
}

export function getShowcaseTabIds(baseId: string, tab: string) {
  return {
    tabId: `${baseId}-tab-${tab}`,
    panelId: `${baseId}-panel-${tab}`,
  };
}

interface ShowcaseTabsProps<T extends string = string> {
  baseId: string;
  ariaLabel: string;
  tabs: readonly ShowcaseTabItem<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  className?: string;
}

export function ShowcaseTabs<T extends string = string>({
  baseId,
  ariaLabel,
  tabs,
  activeTab,
  onSelectTab,
  className,
}: ShowcaseTabsProps<T>) {
  const tabRefs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});

  useEffect(() => {
    tabRefs.current[activeTab]?.scrollIntoView({
      inline: "nearest",
      block: "nearest",
    });
  }, [activeTab]);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        APP_SEGMENT_CONTAINER,
        "w-full sm:w-fit max-w-full overflow-x-auto horizontal-scroll-fade custom-scrollbar py-1 px-1 rounded-xl gap-1",
        className,
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isSelected = activeTab === tab.id;
        const { tabId, panelId } = getShowcaseTabIds(baseId, tab.id);

        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={tabId}
            type="button"
            role="tab"
            aria-selected={isSelected}
            aria-controls={isSelected ? panelId : undefined}
            tabIndex={isSelected ? 0 : -1}
            onKeyDown={(e) =>
              handleTabListKeyDown(e, { activateOnFocus: false })
            }
            onClick={() => onSelectTab(tab.id)}
            onMouseEnter={tab.onPreload}
            onFocus={tab.onPreload}
            className={cn(
              "inline-flex items-center gap-2 px-3.5 py-2 pointer-coarse:min-h-10 rounded-lg text-xs sm:text-body-s transition-colors whitespace-nowrap shrink-0 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring forced-colors:outline-2 forced-colors:outline-solid forced-colors:outline-[Highlight]",
              isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
            )}
          >
            <Icon size={15} aria-hidden="true" />
            <span>{tab.label}</span>
            {tab.badge && (
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-tiny font-semibold font-mono tabular-nums",
                  isSelected
                    ? "bg-white/20 text-on-primary"
                    : "bg-amber-500/15 text-gold-ink dark:text-amber-300 border border-amber-500/35",
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
