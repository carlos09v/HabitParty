import type { LucideIcon } from "lucide-react";
import type {
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  Ref,
} from "react";

export type ThemeId =
  | "dark"
  | "light"
  | "dark-knight"
  | "solar-parchment"
  | "cyberpunk-neon"
  | "forest-ranger"
  | "royal-gold";

export type ThemePolarity = "dark" | "light";

export type ThemeMode = ThemeId;
export type UiStyle = "CLEAN" | "COLORFUL";
export type UiStyleAttr = "clean" | "colorful";
export type ExperienceMode = "GAMIFIED" | "PRODUCTIVITY";
export type AppLocale = "en" | "pt-BR";
export type DateFormat = "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";
export type TimeFormat = "24h" | "12h";
export type ViewMode = "card" | "list";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  ref?: Ref<HTMLInputElement>;
  compact?: boolean;
  surface?: "default" | "auth";
  label?: ReactNode;
  labelAction?: ReactNode;
  icon?: ReactNode;
  endAdornment?: ReactNode;
  error?: string;
  hint?: string;
}

export interface DatePickerEventSchedulePatch {
  dueTime?: string;
  startTime?: string;
  endTime?: string;
  isAllDay?: boolean;
}

export interface DatePickerProps {
  id?: string;
  label?: ReactNode;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  variant?: "input" | "badge";
  placeholder?: string;
  disabled?: boolean;
  minDate?: string;
  maxDate?: string;
  allowClear?: boolean;
  clearLabel?: string;
  badgeLabel?: string;
  isOverdue?: boolean;
  compact?: boolean;
  className?: string;
  error?: string;
  hint?: string;
  align?: "left" | "right";
  yearRange?: { min?: number; max?: number };
  enableTime?: boolean;
  timeValue?: string;
  onTimeChange?: (time: string) => void;
  startTimeValue?: string;
  onStartTimeChange?: (startTime: string) => void;
  endTimeValue?: string;
  onEndTimeChange?: (endTime: string) => void;
  allDayValue?: boolean;
  onAllDayChange?: (allDay: boolean) => void;
  onEventScheduleChange?: (patch: DatePickerEventSchedulePatch) => void;
}

export interface TimePickerProps {
  id?: string;
  label?: ReactNode;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  variant?: "input" | "badge";
  badgeLabel?: string;
  clearLabel?: string;
  isOverdue?: boolean;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  compact?: boolean;
  className?: string;
  error?: string;
  hint?: string;
  align?: "left" | "right";
  zIndex?: number;
}

export interface ListCardProps {
  title: string;
  count?: string;
  subtitle?: string;
  icon?: ReactNode;
  isAdd?: boolean;
  disabled?: boolean;
  as?: "button" | "div";
  reserveMenuSpace?: boolean;
  onClick?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  className?: string;
}

export type SelectItem = string | SelectOption;

export interface SelectFilterTab {
  value: string;
  label: string;
}

export interface SelectProps {
  compact?: boolean;
  size?: "xs" | "sm" | "md";
  active?: boolean;
  variant?: "default" | "inline" | "filter";
  surface?: "default" | "auth";
  align?: "left" | "right" | "center";
  label?: ReactNode;
  icon?: ReactNode;
  options: readonly SelectItem[] | SelectItem[];
  placeholder?: string;
  emptyMessage?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  noResultsMessage?: string;
  filterTabs?: readonly SelectFilterTab[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  dropdownClassName?: string;
  triggerClassName?: string;
  usePortal?: boolean;
  "aria-label"?: string;
}

export interface WelcomeCardStat {
  id?: string;
  label: string;
  value: string | number;
  icon?: LucideIcon;
  variant?: "default" | "gold" | "success" | "primary" | "warning" | "info";
  hint?: string;
  onClick?: () => void;
  active?: boolean;
  ariaLabel?: string;
}

export interface WelcomeCardProps {
  title?: string;
  subtitle?: string;
  bullets?: string[];
  imageSrc?: string;
  icon?: LucideIcon;
  stats?: WelcomeCardStat[];
  headingLevel?: "h1" | "h2";
  className?: string;
  imageWidth?: number;
  imageHeight?: number;
  storageKey?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  bottomSlot?: ReactNode;
}

export type LoadingVariant = "spinner" | "dots" | "skeleton" | "overlay";
export type LoadingColor = "primary" | "gold";
export type LoadingSize = "sm" | "md" | "lg" | "xl";

export interface LoadingProps extends HTMLAttributes<HTMLDivElement> {
  variant?: LoadingVariant;
  color?: LoadingColor;
  size?: LoadingSize;
  label?: string;
  width?: string | number;
  height?: string | number;
  rounded?: "none" | "sm" | "md" | "lg" | "xl" | "full";
  className?: string;
}

export interface SelectOption {
  label: string;
  value: string;
  icon?: ReactNode;
  badge?: string;
  meta?: string;
  keywords?: string;
  group?: string;
  disabled?: boolean;
}

export interface DropdownFilter {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
}

export interface ItemCatalogFilterState {
  search: string;
  type: string;
  category: string;
  packageLevel?: string;
  status?: string;
  sortBy?: string;
}

export interface FilterBarProps {
  search?: {
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
    maxLength?: number;
  };
  viewMode?: {
    value: ViewMode;
    onChange: (mode: ViewMode) => void;
  };
  dropdownFilters?: DropdownFilter[];
  onDropdownChange?: (filterLabel: string, value: string) => void;
  onClearDropdowns?: () => void;
  mobileExtraFilters?: React.ReactNode;
  extraActiveFiltersCount?: number;
  leftActions?: React.ReactNode;
  middleActions?: React.ReactNode;
  rightActions?: React.ReactNode;
}

export interface IconOption {
  id: string;
  label: string;
  icon: LucideIcon;
  isPremium?: boolean;
}

export interface IconPickerProps {
  options: readonly IconOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  columns?: number;
  className?: string;
}

export interface ContextMenuItem {
  label: string;
  title?: string;
  icon?: ReactNode;
  badge?: ReactNode;
  onClick?: () => void;
  variant?: "default" | "destructive" | "warning";
  disabled?: boolean;
  active?: boolean;
  children?: ContextMenuItem[];
}

export interface ContextMenuProps {
  isOpen: boolean;
  position: { x: number; y: number };
  onClose: () => void;
  items: ContextMenuItem[];
  className?: string;
}
