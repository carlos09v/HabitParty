import {
  Backpack,
  Gift,
  History,
  LayoutDashboard,
  LifeBuoy,
  ListTodo,
  type LucideIcon,
  Settings,
  Timer,
} from "lucide-react";

export type NavLabelKey =
  | "dashboard"
  | "tasks"
  | "focus"
  | "rewards"
  | "inventory"
  | "history"
  | "settings"
  | "help";

export type NavSectionTitleKey = "activitySection" | "rewardSection";

export interface NavSectionConfig {
  titleKey?: NavSectionTitleKey;
  items: readonly {
    labelKey: NavLabelKey;
    href: string;
    icon: LucideIcon;
  }[];
}

export const NAV_SECTION_CONFIGS: readonly NavSectionConfig[] = [
  {
    items: [
      { labelKey: "dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    titleKey: "activitySection",
    items: [
      { labelKey: "tasks", href: "/tasks", icon: ListTodo },
      { labelKey: "focus", href: "/focus", icon: Timer },
    ],
  },
  {
    titleKey: "rewardSection",
    items: [
      { labelKey: "rewards", href: "/rewards", icon: Gift },
      { labelKey: "inventory", href: "/inventory", icon: Backpack },
    ],
  },
] as const;

export const NAV_FOOTER_CONFIGS: readonly {
  labelKey: NavLabelKey;
  href: string;
  icon: LucideIcon;
}[] = [
  { labelKey: "history", href: "/history", icon: History },
  { labelKey: "settings", href: "/settings", icon: Settings },
  { labelKey: "help", href: "/help", icon: LifeBuoy },
] as const;
