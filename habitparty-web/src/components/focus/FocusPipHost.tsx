"use client";

import dynamic from "next/dynamic";
import { useEffect } from "react";
import { getFocusPipSnapshot, useFocusPipState } from "@/utils/focusPipState";

const FocusPipRuntime = dynamic(
  () =>
    import("./FocusPipRuntime").then((mod) => ({
      default: mod.FocusPipRuntime,
    })),
  { ssr: false },
);

let pendingHostCloseTimeoutId: ReturnType<typeof setTimeout> | null = null;

/**
 * Casca mínima global do Picture-in-Picture montada no layout `(main)`.
 * Só carrega o runtime Canvas/Document PiP e `FocusPipWidget` quando o usuário abre a janela PiP.
 */
export function FocusPipHost() {
  const { isOpen } = useFocusPipState();

  // Fecha o PiP se o shell `(main)` desmontar de fato (ex.: logout), sendo imune ao double-invoke do Strict Mode.
  useEffect(() => {
    if (pendingHostCloseTimeoutId !== null) {
      clearTimeout(pendingHostCloseTimeoutId);
      pendingHostCloseTimeoutId = null;
    }
    return () => {
      if (!getFocusPipSnapshot().isOpen) return;
      pendingHostCloseTimeoutId = setTimeout(() => {
        pendingHostCloseTimeoutId = null;
        if (getFocusPipSnapshot().isOpen) {
          void import("@/utils/focusPip").then((mod) => mod.closeFocusPip());
        }
      }, 0);
    };
  }, []);

  if (!isOpen) {
    return null;
  }

  return <FocusPipRuntime />;
}
