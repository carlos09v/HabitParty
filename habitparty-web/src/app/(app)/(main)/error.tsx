"use client";

import { AlertTriangle, ArrowLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

export default function MainError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("auth.mainError");

  useEffect(() => {
    // Pode ser integrado com Sentry, Datadog ou console log
    console.error("Erro capturado pelo Error Boundary da aplicação:", error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center min-h-[75dvh] px-4 py-8 w-full">
      <div
        role="alert"
        className="app-card rounded-2xl p-6 sm:p-8 max-w-md w-full text-center flex flex-col items-center gap-5"
      >
        <div className="size-12 rounded-xl bg-danger-500/12 border border-danger-500/30 flex items-center justify-center text-danger-500 dark:text-rose-400 shrink-0">
          <AlertTriangle size={22} aria-hidden="true" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="display-heading text-subtitle-s sm:text-subtitle-m font-bold text-neutral-50">
            {t("title")}
          </h1>
          <p className="editorial-prose text-body-s text-neutral-300 leading-relaxed">
            {t("description")}
          </p>
        </div>

        <div className="flex flex-col w-full gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className={cn(
              APP_ACTION_PRIMARY,
              "w-full justify-center py-3 px-4 rounded-xl text-sm",
            )}
          >
            <RotateCcw size={15} aria-hidden="true" className="shrink-0" />
            <span>{t("retryButton")}</span>
          </button>

          <Link
            href="/dashboard"
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full justify-center py-3 px-4 rounded-xl text-sm",
            )}
          >
            <ArrowLeft size={15} aria-hidden="true" className="shrink-0" />
            <span>{t("backButton")}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
