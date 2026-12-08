"use client";

import dynamic from "next/dynamic";

/**
 * Wrapper lazy único de `ConfirmationModal` (`ssr: false`), evitando duplicação
 * de chamadas `next/dynamic` em Settings, History, WelcomeCard e FriendCodeCard.
 */
export const LazyConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);
