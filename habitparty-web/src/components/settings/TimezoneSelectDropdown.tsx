"use client";

import { Check, Compass, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type KeyboardEvent,
  useDeferredValue,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { useIsClient } from "@/hooks/useIsClient";
import { cn } from "@/utils/cn";
import {
  formatTimeZoneOffsetLabel,
  getSupportedTimeZones,
  isValidIanaTimeZone,
  PRIMARY_IANA_TIMEZONES,
} from "@/utils/date";

interface TimezoneOptionItem {
  value: string;
  offset: string;
  searchText: string;
}

const timezoneItemCache = new Map<string, TimezoneOptionItem>();
let cachedAllZoneItems: TimezoneOptionItem[] | null = null;
let cachedSortedZones: string[] | null = null;
let cachedDayKey: string | null = null;

function ensureFreshClientCache(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const now = new Date();
  const dayKey = `${now.getUTCFullYear()}-${now.getUTCMonth() + 1}-${now.getUTCDate()}`;
  if (cachedDayKey !== dayKey) {
    timezoneItemCache.clear();
    cachedAllZoneItems = null;
    cachedDayKey = dayKey;
  }
  return true;
}

function buildTimezoneOptionItem(tz: string): TimezoneOptionItem {
  const offset = formatTimeZoneOffsetLabel(tz);
  return {
    value: tz,
    offset,
    searchText: `${tz} ${tz.replaceAll("_", " ")} ${offset}`.toLowerCase(),
  };
}

function getTimezoneOptionItem(tz: string): TimezoneOptionItem {
  if (!ensureFreshClientCache()) {
    return buildTimezoneOptionItem(tz);
  }
  const cached = timezoneItemCache.get(tz);
  if (cached) return cached;
  const item = buildTimezoneOptionItem(tz);
  timezoneItemCache.set(tz, item);
  return item;
}

function getSortedSupportedZones(): string[] {
  if (!cachedSortedZones) {
    cachedSortedZones = Array.from(new Set(getSupportedTimeZones())).sort();
  }
  return cachedSortedZones;
}

function getAllTimezoneOptionItems(): TimezoneOptionItem[] {
  if (!ensureFreshClientCache()) {
    return getSortedSupportedZones().map(buildTimezoneOptionItem);
  }
  if (!cachedAllZoneItems) {
    cachedAllZoneItems = getSortedSupportedZones().map(getTimezoneOptionItem);
  }
  return cachedAllZoneItems;
}

const MAX_VISIBLE_SEARCH_RESULTS = 60;

interface TimezoneSelectDropdownProps {
  selectedTimezone: string;
  persistedTimezone: string;
  browserTimezone: string | null;
  disabled?: boolean;
  onSelectTimezone: (tz: string) => void;
}

export function TimezoneSelectDropdown({
  selectedTimezone,
  persistedTimezone,
  browserTimezone,
  disabled = false,
  onSelectTimezone,
}: TimezoneSelectDropdownProps) {
  const t = useTranslations("settings.timezoneCard");
  const isClient = useIsClient();
  const listboxId = useId();
  const listboxRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const isSearchActive = deferredSearchQuery.trim().length > 0;

  const extraZones = useMemo(() => {
    if (!isClient) return [];
    const baseSet = new Set(getSortedSupportedZones());
    const extras: string[] = [];
    if (
      isValidIanaTimeZone(persistedTimezone) &&
      !baseSet.has(persistedTimezone)
    ) {
      extras.push(persistedTimezone);
    }
    if (
      browserTimezone &&
      isValidIanaTimeZone(browserTimezone) &&
      !baseSet.has(browserTimezone) &&
      browserTimezone !== persistedTimezone
    ) {
      extras.push(browserTimezone);
    }
    return extras;
  }, [isClient, persistedTimezone, browserTimezone]);

  const totalZoneCount = isClient
    ? getSortedSupportedZones().length + extraZones.length
    : null;

  const filteredZones = useMemo<TimezoneOptionItem[]>(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    if (!query) {
      const pinnedUnique = Array.from(
        new Set(
          [selectedTimezone, browserTimezone].filter((tz): tz is string =>
            Boolean(tz && isValidIanaTimeZone(tz)),
          ),
        ),
      );
      const pinnedSet = new Set(pinnedUnique);
      const remainingPrimary = PRIMARY_IANA_TIMEZONES.filter(
        (tz) => !pinnedSet.has(tz),
      ).sort();
      return [...pinnedUnique, ...remainingPrimary].map(getTimezoneOptionItem);
    }

    const baseItems = getAllTimezoneOptionItems();
    const allItems =
      extraZones.length === 0
        ? baseItems
        : [...baseItems, ...extraZones.map(getTimezoneOptionItem)].sort(
            (a, b) => a.value.localeCompare(b.value),
          );

    return allItems.filter((item) => item.searchText.includes(query));
  }, [browserTimezone, deferredSearchQuery, extraZones, selectedTimezone]);

  const visibleZones = useMemo(
    () =>
      isSearchActive
        ? filteredZones.slice(0, MAX_VISIBLE_SEARCH_RESULTS)
        : filteredZones,
    [filteredZones, isSearchActive],
  );

  const hasTruncatedResults =
    isSearchActive && filteredZones.length > visibleZones.length;

  const resetListboxScroll = () => {
    if (listboxRef.current) {
      listboxRef.current.scrollTop = 0;
    }
  };

  const safeHighlightedIndex =
    highlightedIndex >= 0 && highlightedIndex < visibleZones.length
      ? highlightedIndex
      : -1;
  const activeDescendantId =
    safeHighlightedIndex >= 0
      ? `${listboxId}-opt-${safeHighlightedIndex}`
      : undefined;

  const scrollOptionIntoView = (index: number) => {
    const optionEl = listboxRef.current?.querySelector<HTMLElement>(
      `#${CSS.escape(`${listboxId}-opt-${index}`)}`,
    );
    optionEl?.scrollIntoView({ block: "nearest" });
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (visibleZones.length === 0) {
      if (e.key === "Escape" && searchQuery) {
        e.preventDefault();
        setSearchQuery("");
      }
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next =
        safeHighlightedIndex < visibleZones.length - 1
          ? safeHighlightedIndex + 1
          : 0;
      setHighlightedIndex(next);
      scrollOptionIntoView(next);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev =
        safeHighlightedIndex > 0
          ? safeHighlightedIndex - 1
          : visibleZones.length - 1;
      setHighlightedIndex(prev);
      scrollOptionIntoView(prev);
    } else if (e.key === "Home") {
      e.preventDefault();
      setHighlightedIndex(0);
      scrollOptionIntoView(0);
    } else if (e.key === "End") {
      e.preventDefault();
      const last = visibleZones.length - 1;
      setHighlightedIndex(last);
      scrollOptionIntoView(last);
    } else if (e.key === "Enter" && safeHighlightedIndex >= 0 && !disabled) {
      e.preventDefault();
      onSelectTimezone(visibleZones[safeHighlightedIndex].value);
    } else if (e.key === "Escape") {
      if (searchQuery) {
        e.preventDefault();
        setSearchQuery("");
        setHighlightedIndex(-1);
      }
    }
  };

  const handleUseBrowserTimezone = () => {
    if (!browserTimezone) return;
    onSelectTimezone(browserTimezone);
    setSearchQuery("");
    setHighlightedIndex(-1);
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
          />
          <input
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeDescendantId}
            value={searchQuery}
            disabled={disabled}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            onChange={(e) => {
              const nextVal = e.target.value;
              setSearchQuery(nextVal);
              setHighlightedIndex(nextVal.trim() ? 0 : -1);
              resetListboxScroll();
            }}
            onKeyDown={handleSearchKeyDown}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className={cn(
              "w-full rounded-lg pl-9 pr-11 py-2.5 text-base sm:text-body-s transition-colors",
              "bg-card border border-neutral-600/85 text-neutral-50 placeholder:text-neutral-400",
              "dark:bg-surface/55 dark:border-white/18",
              "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              "disabled:opacity-55 disabled:cursor-not-allowed",
            )}
          />
          {searchQuery && !disabled && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setHighlightedIndex(-1);
                resetListboxScroll();
              }}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 flex items-center justify-center text-neutral-400 hover:text-neutral-100 cursor-pointer p-1 rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              aria-label={t("clearSearchAria")}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        {browserTimezone && (
          <button
            type="button"
            onClick={handleUseBrowserTimezone}
            disabled={disabled}
            className={cn(APP_ACTION_SECONDARY, "shrink-0 py-2.5")}
          >
            <Compass
              size={14}
              className="text-neutral-300 shrink-0"
              aria-hidden="true"
            />
            <span>{t("detectBrowserButton")}</span>
          </button>
        )}
      </div>

      {!isSearchActive && (
        <p className="text-xs text-neutral-400">
          {totalZoneCount !== null
            ? t("primaryListHint", {
                shown: visibleZones.length,
                total: totalZoneCount,
              })
            : t("primaryListHintBase", {
                shown: visibleZones.length,
              })}
        </p>
      )}

      <p aria-live="polite" className="sr-only">
        {isSearchActive
          ? filteredZones.length === 0
            ? t("noResults", { query: searchQuery.trim() })
            : t("resultsCountAnnouncement", { count: filteredZones.length })
          : ""}
      </p>

      <div
        id={listboxId}
        ref={listboxRef}
        role="listbox"
        aria-label={t("selectLabel")}
        className="app-card max-h-56 overflow-y-auto custom-scrollbar rounded-xl p-1.5 space-y-1"
      >
        {visibleZones.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-neutral-400">
            {t("noResults", { query: searchQuery.trim() })}
          </div>
        ) : (
          <>
            {visibleZones.map((zone, index) => {
              const isSelected = zone.value === selectedTimezone;
              const isHighlighted = index === safeHighlightedIndex;
              return (
                <button
                  key={zone.value}
                  id={`${listboxId}-opt-${index}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  aria-selected={isSelected}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => onSelectTimezone(zone.value)}
                  disabled={disabled}
                  className={cn(
                    "w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-xs sm:text-sm transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 disabled:cursor-not-allowed",
                    isSelected
                      ? "bg-primary/12 dark:bg-primary/20 text-primary dark:text-neutral-50 font-semibold border border-primary/40 dark:border-primary-light/45"
                      : isHighlighted
                        ? "bg-surface-hover text-neutral-50 border border-neutral-600/70 dark:border-white/15"
                        : "text-neutral-200 hover:bg-neutral-50/[0.04] border border-transparent",
                  )}
                >
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className={cn(
                        "w-4 h-4 rounded-full flex items-center justify-center shrink-0",
                        isSelected
                          ? "bg-primary text-on-primary"
                          : "border border-neutral-500/60",
                      )}
                    >
                      {isSelected && (
                        <Check size={11} strokeWidth={3} aria-hidden="true" />
                      )}
                    </span>
                    <span className="truncate font-mono">
                      {zone.value.replaceAll("_", " ")}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-label-g px-2 py-0.5 rounded bg-surface dark:bg-white/10 text-neutral-300 tabular-nums">
                    {zone.offset}
                  </span>
                </button>
              );
            })}
            {hasTruncatedResults && (
              <p className="px-3 py-2 text-center text-label-g text-neutral-400">
                {t("moreResultsHint", {
                  shown: visibleZones.length,
                  total: filteredZones.length,
                })}
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
