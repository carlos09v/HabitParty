"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  XCircle,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Toaster } from "sonner";
import { getThemePolarity } from "@/constants/themes";
import { useUIStore } from "@/store/uiStore";
import { registerToastLayer } from "@/utils/portal";

export function AppToaster() {
  const theme = useUIStore((state) => state.theme);
  const polarity = getThemePolarity(theme);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = layerRef.current;
    registerToastLayer(el);
    return () => {
      registerToastLayer(null);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      popover="manual"
      className="fixed top-0 left-0 right-auto bottom-auto w-0 h-0 m-0 p-0 border-0 bg-transparent overflow-visible pointer-events-none [&_[data-sonner-toast]]:pointer-events-auto"
    >
      <Toaster
        theme={polarity}
        position="top-right"
        icons={{
          success: (
            <div className="w-6 h-6 rounded-lg bg-success-500/12 border border-success-500/35 flex items-center justify-center text-success-400 shrink-0">
              <CheckCircle2 size={15} aria-hidden="true" />
            </div>
          ),
          error: (
            <div className="w-6 h-6 rounded-lg bg-danger-500/12 border border-danger-500/35 flex items-center justify-center text-danger-400 shrink-0">
              <XCircle size={15} aria-hidden="true" />
            </div>
          ),
          warning: (
            <div className="w-6 h-6 rounded-lg bg-amber-500/12 dark:bg-warning-500/15 border border-amber-500/35 dark:border-warning-500/40 flex items-center justify-center text-gold-ink dark:text-warning-400 shrink-0">
              <AlertTriangle size={15} aria-hidden="true" />
            </div>
          ),
          info: (
            <div className="w-6 h-6 rounded-lg bg-info/12 border border-info/35 flex items-center justify-center text-info shrink-0">
              <Info size={15} aria-hidden="true" />
            </div>
          ),
          loading: (
            <div className="w-6 h-6 rounded-lg bg-amber-500/12 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/35 flex items-center justify-center text-gold-ink dark:text-gold shrink-0">
              <Loader2
                size={15}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            </div>
          ),
        }}
        toastOptions={{
          classNames: {
            toast:
              "!bg-card dark:!bg-popover !border-neutral-700/80 dark:!border-white/14 !text-neutral-50 shadow-xl rounded-2xl border text-sm font-medium !py-3.5 !px-4 !gap-3",
            title: "!text-neutral-50 font-bold text-sm leading-tight",
            description: "!text-neutral-300 text-xs mt-0.5 leading-snug",
            actionButton:
              "bg-gold-warm hover:bg-gold-warm-hover text-on-gold font-bold transition-colors rounded-lg",
            cancelButton:
              "bg-surface hover:bg-surface-hover dark:bg-white/10 dark:hover:bg-white/15 text-neutral-300 transition-colors rounded-lg",
            error:
              "!bg-card dark:!bg-popover !border-danger-500/45 dark:!border-danger-500/50 !text-neutral-50 shadow-xl",
            success:
              "!bg-card dark:!bg-popover !border-success-500/45 dark:!border-success-500/50 !text-neutral-50 shadow-xl",
            warning:
              "!bg-card dark:!bg-popover !border-warning-500/45 dark:!border-warning-500/50 !text-neutral-50 shadow-xl",
            info: "!bg-card dark:!bg-popover !border-info/45 dark:!border-info/50 !text-neutral-50 shadow-xl",
          },
        }}
      />
    </div>
  );
}
