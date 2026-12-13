import { ArrowRight, Compass, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DashboardEmptyWorkspaceActions } from "@/components/dashboard/DashboardEmptyWorkspaceActions";
import { getCurrentUser } from "@/services/userService";

export async function DashboardEmptyWorkspace() {
  const [t, user] = await Promise.all([
    getTranslations("dashboard.emptyWorkspace"),
    getCurrentUser(),
  ]);
  const isGamified = user?.experienceMode === "GAMIFIED";

  return (
    <div className="flex h-full w-full overflow-y-auto overflow-x-hidden items-center justify-center p-4 sm:p-6 select-none relative">
      {/* CARD PRINCIPAL */}
      <div className="app-card my-auto relative z-10 w-full max-w-lg p-6 sm:p-10 rounded-2xl text-center flex flex-col items-center gap-6">
        <div className="w-14 h-14 rounded-full bg-surface dark:bg-white/[0.06] text-neutral-200 flex items-center justify-center">
          {isGamified ? (
            <Compass size={26} aria-hidden="true" />
          ) : (
            <LayoutDashboard size={26} aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="display-heading text-xl sm:text-subtitle-m font-bold text-neutral-50 tracking-[-0.025em]">
            {isGamified ? t("titleGamified") : t("titleProductivity")}
          </h1>
          <p className="editorial-prose text-body-s sm:text-body-m text-neutral-300 leading-relaxed max-w-md">
            {isGamified
              ? t("descriptionPrefixGamified")
              : t("descriptionPrefixProductivity")}{" "}
            <strong className="text-neutral-100 font-semibold">
              {t("workspaceHighlight")}
            </strong>{" "}
            {t("descriptionSuffix")}
          </p>
        </div>

        <div className="flex flex-col items-center gap-3.5 w-full pt-1">
          <DashboardEmptyWorkspaceActions />

          <Link
            href="/firstStep"
            className="text-xs sm:text-body-s text-neutral-400 hover:text-neutral-100 transition-colors inline-flex items-center gap-1.5 pt-1 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded group"
          >
            <span>{t("wizardQuestion")}</span>
            <span className="text-neutral-200 group-hover:text-neutral-50 font-semibold underline underline-offset-4 flex items-center gap-1">
              {t("wizardLink")}
              <ArrowRight
                size={13}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        </div>
      </div>
    </div>
  );
}
