"use client";

import { useUserStore } from "@/store/userStore";
import type { UserResponseDTO } from "@/types/user";

/**
 * Retorna se a store global pertence ao mesmo `id` do usuário SSR.
 * Quando `userId` não é informado, retorna `Boolean(s.user)`.
 */
export function useIsSameStoreUser(userId?: string | null): boolean {
  return useUserStore((s) =>
    userId ? Boolean(s.user?.id && s.user.id === userId) : Boolean(s.user),
  );
}

/**
 * Lê um campo granular da store global somente quando ela corresponde ao mesmo `userId` SSR,
 * evitando flash/vazamento de dados entre contas durante troca de sessão.
 */
export function useSyncedUserValue<T>(
  userId: string | null | undefined,
  selector: (user: UserResponseDTO) => T | undefined,
  fallback: T,
): T {
  const isSameUser = useIsSameStoreUser(userId);
  const storeValue = useUserStore((s) =>
    s.user ? selector(s.user) : undefined,
  );
  return isSameUser ? (storeValue ?? fallback) : fallback;
}

/**
 * Retorna o usuário da store global apenas quando corresponde ao mesmo `id` do usuário SSR,
 * evitando flash de dados de outra conta durante troca de sessão.
 */
export function useResolvedUser(initialUser: UserResponseDTO): UserResponseDTO;
export function useResolvedUser(
  initialUser?: UserResponseDTO | null,
): UserResponseDTO | null;
export function useResolvedUser(
  initialUser?: UserResponseDTO | null,
): UserResponseDTO | null {
  const storeUser = useUserStore((s) => s.user);
  if (!initialUser) {
    return storeUser;
  }
  return storeUser && storeUser.id === initialUser.id ? storeUser : initialUser;
}
