"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef } from "react";

const pendingErrorRetryRoutes = new Set<string>();

/**
 * Limpa rotas pendentes de retry após logout/exclusão/troca de conta.
 */
export function clearPendingErrorRetryRoutes(): void {
  pendingErrorRetryRoutes.clear();
}

interface TransientErrorCacheGuardProps {
  routeKey: string;
  hasError: boolean;
}

/**
 * Evita que respostas transitórias de erro (`{ error: true }` / `null`) fiquem presas
 * no Client Router Cache do Next.js durante `stale` (180s).
 *
 * Ao sair de uma rota que renderizou erro, marca `routeKey`; ao retornar para ela
 * e encontrar o mesmo erro vindo do cache, dispara um único `router.refresh()`.
 * Não faz retry automático em loop enquanto o usuário permanece na rota.
 */
export function TransientErrorCacheGuard({
  routeKey,
  hasError,
}: TransientErrorCacheGuardProps) {
  const router = useRouter();
  const latestHasErrorRef = useRef(hasError);
  const hasSettledRef = useRef(false);

  useEffect(() => {
    latestHasErrorRef.current = hasError;
    if (!hasError) {
      pendingErrorRetryRoutes.delete(routeKey);
    }
  }, [hasError, routeKey]);

  useEffect(() => {
    hasSettledRef.current = false;
    const settleTimer = window.setTimeout(() => {
      hasSettledRef.current = true;
    }, 100);

    if (latestHasErrorRef.current && pendingErrorRetryRoutes.has(routeKey)) {
      pendingErrorRetryRoutes.delete(routeKey);
      startTransition(() => {
        router.refresh();
      });
    }

    return () => {
      window.clearTimeout(settleTimer);
      if (latestHasErrorRef.current && hasSettledRef.current) {
        pendingErrorRetryRoutes.add(routeKey);
      }
    };
  }, [routeKey, router]);

  return null;
}
