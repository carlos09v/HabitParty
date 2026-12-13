import Link from "next/link";
import type { ReactNode } from "react";

interface AuthPageShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footerText?: string;
  footerLinkText?: string;
  footerLinkHref?: string;
}

export function AuthPageShell({
  title,
  subtitle,
  children,
  footerText,
  footerLinkText,
  footerLinkHref,
}: AuthPageShellProps) {
  return (
    <div className="flex flex-col gap-4 sm:gap-5 w-full animate-in fade-in duration-300">
      <header className="flex flex-col gap-1.5">
        <h1 className="display-heading text-[1.85rem] sm:text-[2.1rem] font-bold leading-[1.08] tracking-[-0.03em] text-neutral-50">
          {title}
        </h1>
        {subtitle && (
          <p className="editorial-prose text-[14.5px] leading-relaxed text-neutral-300 max-w-[44ch]">
            {subtitle}
          </p>
        )}
      </header>

      {children}

      {footerText && footerLinkText && footerLinkHref && (
        <footer className="pt-2.5 border-t border-neutral-700/60 dark:border-white/[0.08] text-center text-sm text-neutral-300">
          {footerText}{" "}
          <Link
            href={footerLinkHref}
            className="inline-flex items-center py-1.5 sm:py-0.5 text-primary dark:text-gold font-semibold hover:underline underline-offset-4 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded px-1"
          >
            {footerLinkText}
          </Link>
        </footer>
      )}
    </div>
  );
}
