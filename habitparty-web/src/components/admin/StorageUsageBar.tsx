import { HardDrive } from "lucide-react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/utils";
import {
  calculateStoragePercentage,
  getUserStorageLimitFormatted,
} from "@/utils/adminUtils";

interface StorageUsageBarProps {
  bytesUsed: number;
  usedFormatted: string;
  isPremium: boolean;
  percentage?: number;
  quotaLabel?: string;
  highQuotaTitle?: string;
  badgeText?: (params: {
    used: string;
    limit: string;
    percentage: number;
  }) => string;
  variant?: "bar" | "badge";
}

export function StorageUsageBar({
  bytesUsed,
  usedFormatted,
  isPremium,
  percentage: providedPercentage,
  quotaLabel,
  highQuotaTitle,
  badgeText,
  variant = "bar",
}: StorageUsageBarProps) {
  const limitFormatted = getUserStorageLimitFormatted(isPremium);
  const percentage =
    providedPercentage ?? calculateStoragePercentage(bytesUsed, isPremium);
  const isHighQuota = percentage >= 80;

  if (variant === "badge") {
    return (
      <div
        className={cn(
          "px-3 py-1 rounded-full font-mono font-semibold tabular-nums text-xs border",
          isHighQuota
            ? "bg-danger-500/12 border-danger-500/35 text-danger-400"
            : "bg-success-500/12 border-success-500/30 text-success-400",
        )}
      >
        {badgeText
          ? badgeText({
              used: usedFormatted,
              limit: limitFormatted,
              percentage,
            })
          : `${usedFormatted} / ${limitFormatted} (${percentage}%)`}
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-1 min-w-0 w-full sm:min-w-[130px]"
      title={isHighQuota ? highQuotaTitle : undefined}
    >
      <div className="flex items-center gap-1.5 flex-wrap">
        <span
          className={cn(
            "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-mono font-semibold tabular-nums text-label-g",
            isHighQuota
              ? "bg-danger-500/12 text-danger-400 border-danger-500/35"
              : "bg-success-500/10 text-success-400 border-success-500/25",
          )}
        >
          <HardDrive size={11} aria-hidden="true" />
          {usedFormatted}
        </span>
        <span className="text-tiny font-mono tabular-nums text-neutral-400">
          / {limitFormatted}
        </span>
      </div>

      <ProgressBar
        percent={percentage}
        minVisualPercent={2}
        className="h-1.5 bg-neutral-700/75 dark:bg-white/[0.08]"
        fillClassName={cn(
          "rounded-full transition-transform duration-300",
          percentage >= 80
            ? "bg-danger-500"
            : percentage >= 50
              ? "bg-warning-500"
              : "bg-success-500",
        )}
      />

      {quotaLabel && (
        <span
          className={cn(
            "text-label-g font-normal",
            isHighQuota ? "text-danger-400 font-medium" : "text-neutral-400",
          )}
        >
          {quotaLabel}
        </span>
      )}
    </div>
  );
}
