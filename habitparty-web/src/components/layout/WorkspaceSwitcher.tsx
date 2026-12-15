"use client";

import {
  ChevronDown,
  ChevronsUpDown,
  Crown,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createWorkspaceAction,
  deleteWorkspaceAction,
  updateWorkspaceAction,
} from "@/actions/workspaceActions";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import { useSwitchWorkspace } from "@/hooks/useSwitchWorkspace";
import { useProgressStore } from "@/store/progressStore";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { cn } from "@/utils";
import { setActiveWorkspaceCookie } from "@/utils/urlParams";
import { CreateWorkspaceModal } from "./CreateWorkspaceModal";
import { DeleteWorkspaceModal } from "./DeleteWorkspaceModal";

interface WorkspaceSwitcherProps {
  onDeleteWorkspace?: (id: string) => void;
  onCreateWorkspace?: (name: string) => void;
  onUpdateWorkspace?: (id: string, name: string) => void;
  className?: string;
}

const WORKSPACE_BADGE_TONES = [
  "bg-primary/12 dark:bg-primary/25 border-primary/30 dark:border-primary-light/35 text-primary dark:text-primary-light colorful:bg-primary colorful:text-on-primary colorful:border-transparent",
  "bg-sky-500/12 dark:bg-sky-400/20 border-sky-500/30 dark:border-sky-400/35 text-sky-700 dark:text-sky-300 colorful:bg-sky-600 colorful:text-white colorful:border-transparent",
  "bg-emerald-500/12 dark:bg-emerald-400/20 border-emerald-500/30 dark:border-emerald-400/35 text-emerald-700 dark:text-emerald-300 colorful:bg-emerald-600 colorful:text-white colorful:border-transparent",
  "bg-amber-500/14 dark:bg-amber-400/20 border-amber-500/35 dark:border-amber-400/35 text-amber-800 dark:text-amber-300 colorful:bg-amber-600 colorful:text-white colorful:border-transparent",
  "bg-rose-500/12 dark:bg-rose-400/20 border-rose-500/30 dark:border-rose-400/35 text-rose-700 dark:text-rose-300 colorful:bg-rose-600 colorful:text-white colorful:border-transparent",
] as const;

function getWorkspaceBadgeTone(index: number): string {
  const safeIndex = index >= 0 ? index : 0;
  return WORKSPACE_BADGE_TONES[safeIndex % WORKSPACE_BADGE_TONES.length];
}

export function WorkspaceSwitcher({
  onDeleteWorkspace,
  onCreateWorkspace,
  onUpdateWorkspace,
  className,
}: WorkspaceSwitcherProps) {
  const t = useTranslations("workspace");
  const [isOpen, setIsOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const [workspaceToEdit, setWorkspaceToEdit] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [workspaceToDelete, setWorkspaceToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [isPending, startTransition] = useTransition();

  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const is_Premium = useUserStore((s) => s.is_Premium);
  const { switchWorkspace } = useSwitchWorkspace();

  const maxWorkspaces = is_Premium ? 4 : 2;
  const canAddMore = workspaces.length < maxWorkspaces;

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  const activeWorkspaceIndex = workspaces.findIndex(
    (w) => w.id === activeWorkspace?.id,
  );
  const isCurrentWorkspaceBlocked =
    !is_Premium && activeWorkspaceIndex >= maxWorkspaces;

  const activeWorkspaces = is_Premium
    ? workspaces
    : workspaces.slice(0, maxWorkspaces);

  const blockedWorkspaces = is_Premium ? [] : workspaces.slice(maxWorkspaces);

  const [isBlockedExpanded, setIsBlockedExpanded] = useState(
    isCurrentWorkspaceBlocked,
  );

  useEffect(() => {
    if (isCurrentWorkspaceBlocked) {
      setIsBlockedExpanded(true);
    }
  }, [isCurrentWorkspaceBlocked]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isWorkspaceRoute =
    pathname?.startsWith("/dashboard") || pathname?.startsWith("/tasks");

  const handleSelect = (id: string) => {
    setIsOpen(false);
    switchWorkspace(id);
  };

  const handleCreate = (name: string) => {
    setIsModalOpen(false);
    if (isWorkspaceRoute) {
      useWorkspaceStore.setState({ isSwitchingWorkspace: true });
      useProgressStore.getState().start("workspace-switch");
    }
    startTransition(async () => {
      const response = await createWorkspaceAction({ name });
      if (response.success) {
        if (onCreateWorkspace) {
          onCreateWorkspace(name);
        }
        const newWorkspaceId = response.data.id || null;
        if (newWorkspaceId) {
          setActiveWorkspaceCookie(newWorkspaceId);
        }
        // Atualiza a store localmente com o novo workspace já selecionado como ativo
        useWorkspaceStore.setState({
          workspaces: [...workspaces, response.data],
          activeWorkspaceId: newWorkspaceId ?? activeWorkspaceId,
        });
        useUserStore.getState().triggerAchievementCheck();
        if (newWorkspaceId && isWorkspaceRoute) {
          const params = new URLSearchParams(
            searchParams ? searchParams.toString() : "",
          );
          params.delete("columnId");
          params.delete("createColumn");
          params.delete("page");
          params.set("workspaceId", newWorkspaceId);
          router.push(`?${params.toString()}`);
        } else {
          useWorkspaceStore.setState({ isSwitchingWorkspace: false });
          useProgressStore.getState().done("workspace-switch");
        }
      } else {
        useWorkspaceStore.setState({ isSwitchingWorkspace: false });
        useProgressStore.getState().done("workspace-switch");
        console.error(response.error);
        toast.error(response.error || t("createError"));
      }
    });
  };

  const handleOpenEditModal = (
    e: React.MouseEvent,
    ws: { id?: string; name?: string },
  ) => {
    e.stopPropagation();
    setWorkspaceToEdit({
      id: ws.id as string,
      name: ws.name || "",
    });
  };

  const handleUpdate = (name: string) => {
    if (!workspaceToEdit) return;
    const id = workspaceToEdit.id;

    startTransition(async () => {
      const response = await updateWorkspaceAction(id, { name });
      if (response.success) {
        if (onUpdateWorkspace) {
          onUpdateWorkspace(id, name);
        }
        // Atualiza a store localmente para refletir instantaneamente a edição
        const updatedName = response.data.name || name;
        const updatedWorkspaces = workspaces.map((w) =>
          w.id === id ? { ...w, name: updatedName } : w,
        );
        useWorkspaceStore.setState({
          workspaces: updatedWorkspaces,
        });
        setWorkspaceToEdit(null);
      } else {
        console.error(response.error);
        toast.error(response.error || t("updateError"));
      }
    });
  };

  const handleOpenDeleteModal = (
    e: React.MouseEvent,
    ws: { id?: string; name?: string },
  ) => {
    e.stopPropagation();
    setWorkspaceToDelete({
      id: ws.id as string,
      name: ws.name || t("unnamed"),
    });
  };

  const handleConfirmDelete = () => {
    if (!workspaceToDelete) return;
    const id = workspaceToDelete.id;
    const isDeletingActive = activeWorkspaceId === id;

    if (isDeletingActive && isWorkspaceRoute) {
      useWorkspaceStore.setState({ isSwitchingWorkspace: true });
      useProgressStore.getState().start("workspace-switch");
    }

    startTransition(async () => {
      const response = await deleteWorkspaceAction(id);
      if (response.success) {
        if (onDeleteWorkspace) {
          onDeleteWorkspace(id);
        }
        // Remove da store localmente
        const newWorkspaces = workspaces.filter((w) => w.id !== id);
        const nextActiveId = isDeletingActive
          ? newWorkspaces[0]?.id || null
          : activeWorkspaceId;
        if (isDeletingActive) {
          setActiveWorkspaceCookie(nextActiveId);
        }
        useWorkspaceStore.setState({
          workspaces: newWorkspaces,
          activeWorkspaceId: nextActiveId,
        });
        setWorkspaceToDelete(null);
        if (isDeletingActive && isWorkspaceRoute && nextActiveId) {
          const params = new URLSearchParams(
            searchParams ? searchParams.toString() : "",
          );
          params.delete("columnId");
          params.delete("createColumn");
          params.delete("page");
          params.set("workspaceId", nextActiveId);
          router.push(`?${params.toString()}`);
        } else {
          useWorkspaceStore.setState({ isSwitchingWorkspace: false });
          useProgressStore.getState().done("workspace-switch");
        }
      } else {
        useWorkspaceStore.setState({ isSwitchingWorkspace: false });
        useProgressStore.getState().done("workspace-switch");
        console.error(response.error);
        toast.error(response.error || t("deleteError"));
      }
    });
  };

  return (
    <>
      <div className={cn("relative", className)} ref={dropdownRef}>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface/65 hover:bg-surface dark:bg-white/4 dark:hover:bg-white/8 border border-neutral-700/80 dark:border-white/12 hover:border-primary/45 dark:hover:border-white/25 colorful:bg-primary/8 colorful:hover:bg-primary/14 colorful:dark:bg-primary/14 colorful:dark:hover:bg-primary/22 colorful:border-primary/30 colorful:dark:border-primary-light/25 transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={cn(
                "w-7 h-7 rounded-lg border flex items-center justify-center font-mono font-semibold text-xs shrink-0 transition-colors",
                getWorkspaceBadgeTone(activeWorkspaceIndex),
              )}
            >
              {(activeWorkspace?.name || "W").charAt(0).toUpperCase()}
            </div>
            <div className="flex flex-col items-start min-w-0">
              <span className="text-tiny font-semibold text-neutral-400 leading-tight">
                {t("label")}
              </span>
              <span className="text-body-s text-neutral-50 font-bold truncate max-w-[130px]">
                {activeWorkspace?.name || t("none")}
              </span>
            </div>
          </div>
          <ChevronsUpDown
            size={15}
            className={cn(
              "text-neutral-400 transition-transform shrink-0",
              isOpen && "rotate-180 text-neutral-100",
            )}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <div className="absolute top-full right-0 sm:left-0 mt-2 min-w-[220px] w-full bg-popover border border-neutral-700/80 dark:border-white/14 rounded-xl shadow-xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
            {/* Cabeçalho com indicador de contagem */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-700/70 dark:border-white/10 bg-surface/60 dark:bg-surface/45 text-tiny text-neutral-400 font-semibold select-none">
              <span>{t("yourWorkspaces")}</span>
              <span className="text-neutral-200 font-semibold font-mono tabular-nums">
                {t("counter", {
                  current: workspaces.length,
                  max: maxWorkspaces,
                })}
              </span>
            </div>

            <ul className="max-h-60 overflow-y-auto custom-scrollbar flex flex-col gap-0.5 p-1.5">
              {activeWorkspaces.map((ws, idx) => {
                const isActive = ws.id === activeWorkspaceId;
                const canDelete = workspaces.length > 1 && !isActive;

                return (
                  <li
                    key={ws.id}
                    className={cn(
                      "flex items-center justify-between px-2.5 py-1.5 rounded-lg border transition-colors",
                      isActive
                        ? "bg-primary/12 dark:bg-primary/20 border-primary/30 dark:border-primary-light/30"
                        : "border-transparent hover:bg-neutral-50/6",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelect(ws.id as string)}
                      className="flex-1 flex items-center gap-2 text-left truncate mr-2 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
                    >
                      <div
                        className={cn(
                          "w-5 h-5 rounded-md border flex items-center justify-center font-mono text-tiny font-semibold shrink-0",
                          getWorkspaceBadgeTone(idx),
                        )}
                      >
                        {(ws.name || "W").charAt(0).toUpperCase()}
                      </div>
                      <span
                        className={cn(
                          "text-body-s truncate",
                          isActive
                            ? "text-primary dark:text-neutral-50 font-semibold"
                            : "text-neutral-100",
                        )}
                      >
                        {ws.name}
                      </span>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleOpenEditModal(e, ws)}
                        disabled={isPending}
                        className="text-neutral-400 hover:text-primary dark:hover:text-primary-light p-1 rounded-md transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 cursor-pointer"
                        aria-label={t("editAria", {
                          name: ws.name || t("unnamed"),
                        })}
                      >
                        <Pencil size={14} aria-hidden="true" />
                      </button>

                      {canDelete && (
                        <button
                          type="button"
                          onClick={(e) => handleOpenDeleteModal(e, ws)}
                          disabled={isPending}
                          className="text-neutral-400 hover:text-danger-400 p-1 rounded-md transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 cursor-pointer"
                          aria-label={t("deleteAria", {
                            name: ws.name || t("unnamed"),
                          })}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}

              {blockedWorkspaces.length > 0 && (
                <li className="pt-1.5 mt-1 border-t border-neutral-700/70 dark:border-white/10">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsBlockedExpanded(!isBlockedExpanded);
                    }}
                    title={t("lockedPreservedTitle", {
                      count: blockedWorkspaces.length,
                    })}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold text-gold-ink dark:text-gold bg-amber-500/10 hover:bg-amber-500/15 dark:bg-gold/10 dark:hover:bg-gold/15 border border-amber-500/35 dark:border-gold/30 hover:border-amber-500/60 dark:hover:border-gold/50 transition-colors cursor-pointer group text-left outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                    aria-expanded={isBlockedExpanded}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Lock
                        size={13}
                        className="text-gold-ink dark:text-gold shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {t("lockedCount", {
                          count: blockedWorkspaces.length,
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-1">
                      <span className="inline-flex items-center gap-1 text-tiny font-semibold text-gold-ink dark:text-gold px-1.5 py-0.5 rounded bg-amber-500/12 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/30">
                        <Crown size={10} aria-hidden="true" />
                        <span>VIP</span>
                      </span>
                      <ChevronDown
                        size={13}
                        className={cn(
                          "text-gold-ink dark:text-gold transition-transform duration-200",
                          isBlockedExpanded && "rotate-180",
                        )}
                        aria-hidden="true"
                      />
                    </div>
                  </button>

                  {isBlockedExpanded && (
                    <ul className="flex flex-col gap-0.5 mt-1 pl-1">
                      {blockedWorkspaces.map((ws) => {
                        const isActive = ws.id === activeWorkspaceId;
                        const canDelete = workspaces.length > 1 && !isActive;

                        return (
                          <li
                            key={ws.id}
                            className={cn(
                              "flex items-center justify-between px-2 py-1.5 rounded-lg border transition-colors",
                              isActive
                                ? "bg-primary/12 dark:bg-primary/20 border-primary/30 dark:border-primary-light/30"
                                : "border-transparent hover:bg-neutral-50/6",
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelect(ws.id as string)}
                              className="flex-1 flex items-center gap-2 text-left truncate mr-2 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
                              title={t("accessReadOnlyTitle", {
                                name: ws.name || t("unnamed"),
                              })}
                            >
                              <div
                                className={cn(
                                  "w-5 h-5 rounded-md flex items-center justify-center font-mono text-tiny font-semibold shrink-0",
                                  isActive
                                    ? "bg-primary text-on-primary"
                                    : "bg-surface dark:bg-white/10 text-neutral-300",
                                )}
                              >
                                {(ws.name || "W").charAt(0).toUpperCase()}
                              </div>
                              <span
                                className={cn(
                                  "text-body-s truncate",
                                  isActive
                                    ? "text-primary dark:text-neutral-50 font-semibold"
                                    : "text-neutral-100",
                                )}
                              >
                                {ws.name}
                              </span>
                              <span
                                className="text-tiny px-1.5 py-0.5 rounded bg-amber-500/12 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/30 shrink-0 font-semibold flex items-center gap-1 ml-auto"
                                title={t("readOnlyBadgeTitle")}
                              >
                                <Lock size={9} aria-hidden="true" />
                                {t("readOnlyBadge")}
                              </span>
                            </button>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => handleOpenEditModal(e, ws)}
                                disabled={isPending}
                                className="text-neutral-400 hover:text-primary dark:hover:text-primary-light p-1 rounded-md transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 cursor-pointer"
                                aria-label={t("editAria", {
                                  name: ws.name || t("unnamed"),
                                })}
                              >
                                <Pencil size={14} aria-hidden="true" />
                              </button>

                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenDeleteModal(e, ws)}
                                  disabled={isPending}
                                  className="text-neutral-400 hover:text-danger-400 p-1 rounded-md transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 cursor-pointer"
                                  aria-label={t("deleteAria", {
                                    name: ws.name || t("unnamed"),
                                  })}
                                >
                                  <Trash2 size={15} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              )}
              {workspaces.length === 0 && (
                <li className="px-3 py-3 text-center text-body-s text-neutral-400">
                  {t("empty")}
                </li>
              )}
            </ul>

            <div className="border-t border-neutral-700/70 dark:border-white/10 p-2 bg-surface/50 dark:bg-surface/35">
              <button
                type="button"
                onClick={() => {
                  if (canAddMore) {
                    setIsOpen(false);
                    setIsModalOpen(true);
                  } else if (!is_Premium) {
                    setIsOpen(false);
                    openUpgradeModal();
                  }
                }}
                disabled={(!canAddMore && is_Premium) || isPending}
                className={cn(
                  "w-full justify-center py-2",
                  canAddMore
                    ? APP_ACTION_SECONDARY
                    : !is_Premium
                      ? APP_ACTION_VIP
                      : "inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-700/60 dark:border-white/10 px-3 py-2 text-xs font-medium text-neutral-400 opacity-55 cursor-not-allowed",
                )}
              >
                {isPending ? (
                  <Loader2
                    size={15}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : !canAddMore && !is_Premium ? (
                  <Crown size={14} aria-hidden="true" />
                ) : (
                  <Plus size={15} aria-hidden="true" />
                )}
                {canAddMore
                  ? t("addWorkspace")
                  : !is_Premium
                    ? t("limitUpgrade")
                    : t("limitReached", {
                        current: maxWorkspaces,
                        max: maxWorkspaces,
                      })}
              </button>
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <CreateWorkspaceModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleCreate}
        />
      )}

      {workspaceToEdit && (
        <CreateWorkspaceModal
          isOpen={true}
          isEdit={true}
          initialName={workspaceToEdit.name}
          isLoading={isPending}
          onClose={() => {
            if (!isPending) setWorkspaceToEdit(null);
          }}
          onSubmit={handleUpdate}
        />
      )}

      {workspaceToDelete && (
        <DeleteWorkspaceModal
          isOpen={true}
          workspaceName={workspaceToDelete.name}
          isLoading={isPending}
          onClose={() => {
            if (!isPending) setWorkspaceToDelete(null);
          }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </>
  );
}
