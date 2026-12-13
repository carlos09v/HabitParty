import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const customTwMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "headline-s",
        "subtitle-m",
        "subtitle-s",
        "body-m",
        "body-s",
        "label-g",
        "label-m",
        "label-s",
        "tiny",
      ],
      font: ["display"],
      shadow: [
        "glow-gold",
        "glow-gold-md",
        "glow-gold-sm",
        "glow-gold-xs",
        "glow-magenta",
        "card-deep",
        "card-active",
        "popover-dark",
      ],
    },
  },
});

/**
 * Combina classes condicionais (clsx) e resolve conflitos de especificidade do Tailwind (tailwind-merge).
 */
export function cn(...inputs: ClassValue[]) {
  return customTwMerge(clsx(inputs));
}
