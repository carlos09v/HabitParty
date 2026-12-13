import { RouteLoadingAnnouncement } from "@/components/layout/RouteLoadingAnnouncement";

/**
 * Skeleton estrutural das rotas de autenticação (`/signIn`, `/signUp`, `/forgot-password`,
 * `/reset-password`, `/verify-email`) espelhando a coluna esquerda do `AuthPageShell`.
 */
export function AuthSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col gap-5 w-full motion-safe:animate-pulse"
    >
      <RouteLoadingAnnouncement route="auth" />

      {/* Cabeçalho AuthPageShell */}
      <div className="flex flex-col gap-2">
        <div className="h-9 w-40 rounded-lg bg-neutral-700/60 dark:bg-white/12" />
        <div className="h-4 w-72 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.07]" />
      </div>

      {/* Botão OAuth + Divisor */}
      <div className="h-12 w-full rounded-xl bg-neutral-700/45 dark:bg-white/[0.08]" />
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-neutral-700/60 dark:bg-white/[0.08]" />
        <div className="h-3 w-20 rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
        <div className="h-px flex-1 bg-neutral-700/60 dark:bg-white/[0.08]" />
      </div>

      {/* Campos de formulário */}
      <div className="flex flex-col gap-4">
        {[0, 1].map((fieldIdx) => (
          <div key={fieldIdx} className="flex flex-col gap-1.5">
            <div className="h-3.5 w-24 rounded bg-neutral-700/50 dark:bg-white/10" />
            <div className="h-12 w-full rounded-xl bg-neutral-700/40 dark:bg-white/[0.07] border border-neutral-700/60 dark:border-white/[0.08]" />
          </div>
        ))}
        <div className="h-12 w-full rounded-xl bg-neutral-700/55 dark:bg-white/12 mt-1" />
      </div>

      {/* Rodapé do AuthPageShell */}
      <div className="pt-2.5 border-t border-neutral-700/60 dark:border-white/[0.08] flex justify-center">
        <div className="h-4 w-48 max-w-full rounded bg-neutral-700/40 dark:bg-white/[0.06]" />
      </div>
    </div>
  );
}
