import { ArrowRight, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import type { HelpFaqItem } from "@/types/help";
import { cn } from "@/utils";

interface HelpFaqCardProps {
  faq: HelpFaqItem;
  isExpanded: boolean;
  showCategoryBadge: boolean;
  categoryLabel: string;
  tagsLabel: string;
  formatTagAriaLabel: (tag: string) => string;
  onToggle: (id: string) => void;
  onSelectTag: (tag: string) => void;
}

export function HelpFaqCard({
  faq,
  isExpanded,
  showCategoryBadge,
  categoryLabel,
  tagsLabel,
  formatTagAriaLabel,
  onToggle,
  onSelectTag,
}: HelpFaqCardProps) {
  const baseId = useId();
  const buttonId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;

  return (
    <article
      className={cn(
        "app-card rounded-xl overflow-hidden transition-colors duration-150",
        isExpanded && "border-primary/45 dark:border-primary-light/40",
      )}
    >
      <h3 className="m-0">
        <button
          id={buttonId}
          type="button"
          onClick={() => onToggle(faq.id)}
          className="w-full text-left p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer hover:bg-surface/60 dark:hover:bg-white/[0.04] transition-colors select-none outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? panelId : undefined}
        >
          <span className="flex items-start gap-3 min-w-0 flex-1">
            <span
              className={cn(
                "text-neutral-400 transition-transform duration-150 shrink-0 mt-0.5 motion-reduce:transition-none",
                isExpanded && "rotate-180 text-primary dark:text-primary-light",
              )}
              aria-hidden="true"
            >
              <ChevronDown size={18} />
            </span>
            <span className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="text-body-m font-bold text-neutral-50 leading-snug">
                {faq.question}
              </span>
              {showCategoryBadge && categoryLabel && (
                <>
                  <span className="sr-only">, </span>
                  <span className="text-label-g font-semibold px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/25 dark:bg-primary/20 dark:text-primary-light dark:border-primary-light/30">
                    {categoryLabel}
                  </span>
                </>
              )}
              {faq.highlightBadge && (
                <>
                  <span className="sr-only">, </span>
                  <span className="text-label-g font-semibold px-2 py-0.5 rounded-md bg-amber-500/12 dark:bg-gold/12 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/30">
                    {faq.highlightBadge}
                  </span>
                </>
              )}
            </span>
          </span>
        </button>
      </h3>

      {isExpanded && (
        <div
          id={panelId}
          className="px-4 pb-5 sm:px-5 sm:pb-5 pt-3.5 text-neutral-300 text-body-s flex flex-col gap-3.5 border-t border-neutral-700/70 dark:border-white/8 animate-in fade-in duration-150 motion-reduce:animate-none"
        >
          <p className="editorial-prose max-w-[72ch] leading-relaxed">
            {faq.answer}
          </p>

          {faq.bullets && faq.bullets.length > 0 && (
            <ul className="editorial-prose flex flex-col gap-2 list-disc list-outside bg-surface/65 dark:bg-white/3 py-4 pr-4 pl-8 rounded-lg border border-neutral-700/65 dark:border-white/8 text-neutral-200">
              {faq.bullets.map((bullet) => (
                <li key={bullet} className="leading-relaxed">
                  {bullet}
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center justify-between gap-3 flex-wrap pt-2.5 border-t border-neutral-700/60 dark:border-white/7">
            {faq.tags && faq.tags.length > 0 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-label-g font-semibold text-neutral-400 mr-0.5">
                  {tagsLabel}
                </span>
                {faq.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-label={formatTagAriaLabel(tag)}
                    onClick={() => onSelectTag(tag)}
                    className="inline-flex items-center min-h-6 pointer-coarse:min-h-9 text-label-g px-2.5 py-1 rounded-md bg-surface/80 dark:bg-white/5 hover:bg-primary/12 dark:hover:bg-primary/20 hover:text-primary dark:hover:text-primary-light text-neutral-300 border border-neutral-700/75 dark:border-white/10 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            ) : (
              <div />
            )}

            {faq.actionLink && (
              <Link
                href={faq.actionLink.href}
                className={cn(APP_ACTION_SECONDARY, "group")}
              >
                <span>{faq.actionLink.label}</span>
                <ArrowRight
                  size={13}
                  aria-hidden="true"
                  className="group-hover:translate-x-0.5 transition-transform motion-reduce:transform-none"
                />
              </Link>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
