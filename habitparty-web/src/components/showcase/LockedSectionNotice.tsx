import { Lock } from "lucide-react";

interface LockedSectionNoticeProps {
  title: string;
  description: string;
}

export function LockedSectionNotice({
  title,
  description,
}: LockedSectionNoticeProps) {
  return (
    <section className="app-card rounded-2xl border-dashed border-neutral-600/80 dark:border-white/15 p-5 flex items-center gap-3">
      <Lock
        size={18}
        className="text-neutral-400 shrink-0"
        aria-hidden="true"
      />
      <div>
        <h2 className="text-body-s font-bold text-neutral-100">{title}</h2>
        <p className="text-xs text-neutral-400 mt-0.5">{description}</p>
      </div>
    </section>
  );
}
