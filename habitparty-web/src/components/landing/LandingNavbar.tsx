import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  LandingNavbarClientShell,
  type ResolvedLandingNavLink,
} from "@/components/landing/LandingNavbarClientShell";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LANDING_HEADER_NAV_LINKS } from "@/constants/landing";

export async function LandingNavbar() {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("landing.navbar"),
  ]);

  const resolvedLinks: ResolvedLandingNavLink[] = LANDING_HEADER_NAV_LINKS.map(
    (link) => ({
      id: link.id,
      href: link.href,
      label: t(`links.${link.id}`),
    }),
  );

  const logoSlot = (
    <Link
      href={`/${locale}`}
      aria-label={t("homeAria")}
      className="flex items-center gap-2 shrink-0 transition-opacity hover:opacity-90 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-lg"
    >
      <BrandLogo
        alt="HabitParty"
        width={148}
        height={34}
        className="w-auto h-7 sm:h-8"
        priority
      />
    </Link>
  );

  const desktopNavSlot = (
    <nav
      aria-label={t("navAria")}
      className="hidden lg:flex items-center gap-1 xl:gap-1.5 text-[13.5px] font-medium text-neutral-300"
    >
      {resolvedLinks.map((link) => (
        <a
          key={link.id}
          href={link.href}
          className="whitespace-nowrap rounded-full px-3 py-1.5 transition-colors hover:bg-surface-hover/70 hover:text-neutral-50 dark:hover:bg-white/[0.07] dark:hover:text-neutral-50 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {link.label}
        </a>
      ))}
    </nav>
  );

  const desktopAuthActionsSlot = (
    <div className="hidden lg:flex items-center gap-1.5 xl:gap-2 shrink-0">
      <Link
        href="/signIn"
        className="px-3.5 py-2 whitespace-nowrap text-[13.5px] font-medium text-neutral-200 hover:text-neutral-50 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded-full"
      >
        {t("signIn")}
      </Link>
      <Link
        href="/signUp"
        className="group inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-full bg-neutral-50 hover:bg-neutral-200 text-neutral-900 font-semibold text-[13.5px] transition-[background-color,transform] duration-150 active:scale-[0.98] outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <span>{t("startFree")}</span>
        <ArrowRight
          className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </div>
  );

  return (
    <LandingNavbarClientShell
      logoSlot={logoSlot}
      desktopNavSlot={desktopNavSlot}
      desktopAuthActionsSlot={desktopAuthActionsSlot}
      links={resolvedLinks}
      labels={{
        openMenu: t("openMenu"),
        closeMenu: t("closeMenu"),
        mobileNavAria: t("mobileNavAria"),
        signInAccount: t("signInAccount"),
        startFreeAdventure: t("startFreeAdventure"),
      }}
    />
  );
}
