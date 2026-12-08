"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";

interface PendingNavigation {
  href: string;
  mode: "push" | "replace";
}

interface SettingsDirtyContextValue {
  hasUnsavedChanges: boolean;
  setFormDirty: (formId: string, isDirty: boolean) => void;
  clearAllDirty: () => void;
  /** Intercepta cliques de navegação interna quando há alterações pendentes. */
  guardLinkClick: (
    e: MouseEvent<HTMLAnchorElement>,
    href: string,
    mode?: "push" | "replace",
  ) => void;
}

const SettingsDirtyContext = createContext<SettingsDirtyContextValue>({
  hasUnsavedChanges: false,
  setFormDirty: () => {},
  clearAllDirty: () => {},
  guardLinkClick: () => {},
});

export function SettingsDirtyProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const tGuard = useTranslations("settings.unsavedGuard");
  const [dirtyForms, setDirtyForms] = useState<Record<string, boolean>>({});
  const [pendingNav, setPendingNav] = useState<PendingNavigation | null>(null);

  const setFormDirty = useCallback((formId: string, isDirty: boolean) => {
    setDirtyForms((prev) => {
      const current = Boolean(prev[formId]);
      if (current === isDirty) return prev;
      if (!isDirty) {
        const next = { ...prev };
        delete next[formId];
        return next;
      }
      return { ...prev, [formId]: true };
    });
  }, []);

  const clearAllDirty = useCallback(() => {
    setDirtyForms({});
    setPendingNav(null);
  }, []);

  const hasUnsavedChanges = useMemo(
    () => Object.values(dirtyForms).some(Boolean),
    [dirtyForms],
  );

  const guardLinkClick = useCallback(
    (
      e: MouseEvent<HTMLAnchorElement>,
      href: string,
      mode: "push" | "replace" = "push",
    ) => {
      if (!hasUnsavedChanges || e.defaultPrevented) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setPendingNav({ href, mode });
    },
    [hasUnsavedChanges],
  );

  const handleConfirmDiscard = () => {
    const target = pendingNav;
    setPendingNav(null);
    setDirtyForms({});
    if (!target) return;
    if (target.mode === "replace") {
      router.replace(target.href, { scroll: false });
    } else if (target.href.startsWith("/settings")) {
      router.push(target.href, { scroll: false });
    } else {
      router.push(target.href);
    }
  };

  // Intercepta qualquer clique em links internos (Sidebar, Topbar, BottomNav, etc.) com edições pendentes
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleDocumentClick = (e: globalThis.MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      if (
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      let targetUrl: URL;
      try {
        targetUrl = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (targetUrl.origin !== window.location.origin) return;

      const targetPath = `${targetUrl.pathname}${targetUrl.search}`;
      const currentPath = `${window.location.pathname}${window.location.search}`;
      if (targetPath === currentPath) return;

      e.preventDefault();
      e.stopPropagation();
      const mode: "push" | "replace" =
        anchor.dataset.settingsNavMode === "replace" ? "replace" : "push";
      setPendingNav({ href: `${targetPath}${targetUrl.hash}`, mode });
    };

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  const value = useMemo(
    () => ({
      hasUnsavedChanges,
      setFormDirty,
      clearAllDirty,
      guardLinkClick,
    }),
    [hasUnsavedChanges, setFormDirty, clearAllDirty, guardLinkClick],
  );

  return (
    <SettingsDirtyContext.Provider value={value}>
      {children}

      {pendingNav && (
        <LazyConfirmationModal
          isOpen
          onClose={() => setPendingNav(null)}
          onConfirm={handleConfirmDiscard}
          variant="warning"
          title={tGuard("title")}
          description={tGuard("description")}
          confirmText={tGuard("discardBtn")}
          cancelText={tGuard("stayBtn")}
        />
      )}
    </SettingsDirtyContext.Provider>
  );
}

export function useSettingsDirtyState() {
  return useContext(SettingsDirtyContext);
}

export function useRegisterSettingsDirty(formId: string, isDirty: boolean) {
  const { setFormDirty } = useSettingsDirtyState();

  useEffect(() => {
    setFormDirty(formId, isDirty);
  }, [formId, isDirty, setFormDirty]);

  useEffect(() => {
    return () => {
      setFormDirty(formId, false);
    };
  }, [formId, setFormDirty]);
}
