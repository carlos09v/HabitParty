"use client";

import type { AvatarFrameId } from "@/constants/avatarFrames";
import {
  resolveUserAvatarFrame,
  useActiveAvatarFrame,
  useUserStore,
} from "@/store/userStore";

interface AvatarFrameSubject {
  id?: string | null;
  avatarFrame?: string | null;
  isPremium?: boolean | null;
}

/**
 * Resolve a moldura de avatar ativa evitando duplicação entre Vitrine, Hero e Configurações.
 * Para o usuário autenticado sincroniza com `userStore`; para outros usuários valida o entitlement VIP.
 */
export function useResolvedAvatarFrame(
  user?: AvatarFrameSubject | null,
  options?: { isOtherUser?: boolean },
): AvatarFrameId {
  const storeUser = useUserStore((s) => s.user);
  const storeFrameId = useActiveAvatarFrame();

  if (options?.isOtherUser) {
    return resolveUserAvatarFrame(user?.avatarFrame, Boolean(user?.isPremium));
  }

  const isSameStoreUser = Boolean(
    storeUser && (!user?.id || storeUser.id === user.id),
  );
  if (isSameStoreUser) {
    return storeFrameId;
  }

  return resolveUserAvatarFrame(user?.avatarFrame, Boolean(user?.isPremium));
}
