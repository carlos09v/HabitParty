"use client";

import { Check, Columns3, Loader2, Target, Timer, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import {
  createBoardColumn,
  updateBoardColumn,
} from "@/actions/boardColumnActions";
import { listFocusActivities } from "@/actions/focusActions";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { IconPickerPopover } from "@/components/ui/IconPickerPopover";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { getFocusIcon } from "@/constants/focusIcons";
import { MAX_FOCUS_ACTIVITIES_FREE } from "@/constants/focusRules";
import {
  COLUMN_ICONS,
  inferColumnIcon,
  MAX_COLUMN_NAME_LENGTH,
  QUICK_COLUMN_TEMPLATES,
} from "@/constants/routine";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type { FocusActivity } from "@/types/focus";
import type { BoardColumn } from "@/types/task";
import type { CreateBoardColumnModalProps } from "@/types/task-ui";
import { cn } from "@/utils";
import { soundEffects } from "@/utils/soundEffects";

export function CreateBoardColumnModal({
  isOpen,
  onClose,
  workspaceId: propWorkspaceId,
  columnToEdit,
  insertTarget,
  focusActivities: propFocusActivities,
  onSuccess,
}: CreateBoardColumnModalProps) {
  const t = useTranslations("tasks.columnModal");
  const tIcons = useTranslations("ui.iconPicker");
  const isEditing = Boolean(columnToEdit);
  const includeInFocusLabelId = useId();
  const includeInFocusHintId = useId();
  const [name, setName] = useState("");
  const [selectedIcon, setSelectedIcon] = useState("sun");
  const [hasManuallyChangedIcon, setHasManuallyChangedIcon] = useState(false);
  const [includeInFocus, setIncludeInFocus] = useState(true);
  const [linkedFocusActivityId, setLinkedFocusActivityId] = useState("");
  const [loadedActivities, setLoadedActivities] = useState<FocusActivity[]>(
    propFocusActivities ?? [],
  );
  const [isLoadingActivities, setIsLoadingActivities] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isSubmittingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isPremium = useUserStore((state) => state.is_Premium);
  const storeWorkspaceId = useWorkspaceStore(
    (state) => state.activeWorkspaceId,
  );
  const activeWorkspaceId = propWorkspaceId ?? storeWorkspaceId;

  useEffect(() => {
    if (propFocusActivities) {
      setLoadedActivities(propFocusActivities);
    }
  }, [propFocusActivities]);

  useEffect(() => {
    if (!isOpen) return;
    if (columnToEdit) {
      setName(columnToEdit.title || "");
      setSelectedIcon(columnToEdit.icon || "sun");
      setHasManuallyChangedIcon(false);
      setIncludeInFocus(columnToEdit.includeInFocus !== false);
      setLinkedFocusActivityId(columnToEdit.linkedFocusActivityId || "");
    } else {
      setName("");
      setSelectedIcon("sun");
      setHasManuallyChangedIcon(false);
      setIncludeInFocus(true);
      setLinkedFocusActivityId("");
    }
  }, [isOpen, columnToEdit]);

  useEffect(() => {
    if (!isOpen || propFocusActivities !== undefined) return;
    let cancelled = false;
    setIsLoadingActivities(true);
    void listFocusActivities()
      .then((res) => {
        if (!cancelled && res.success) {
          setLoadedActivities(res.data ?? []);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingActivities(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, propFocusActivities]);

  const focusActivities = propFocusActivities ?? loadedActivities;

  const activitySelectOptions = useMemo(() => {
    const mapped = focusActivities.map((act, index) => {
      const ActIcon = getFocusIcon(act.icon);
      const isLocked = !isPremium && index >= MAX_FOCUS_ACTIVITIES_FREE;
      return {
        value: act.id,
        label: isLocked
          ? `${act.name} ${t("linkedActivityLockedSuffix")}`
          : act.name,
        icon: <ActIcon size={14} aria-hidden="true" />,
        disabled: isLocked,
      };
    });
    return [{ value: "", label: t("linkedActivityNone") }, ...mapped];
  }, [focusActivities, isPremium, t]);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newName = e.target.value.slice(0, MAX_COLUMN_NAME_LENGTH);
    setName(newName);

    // Sugere automaticamente o ícone com base nas palavras digitadas (ex: estudos -> book, saude -> heart)
    if (!hasManuallyChangedIcon) {
      const suggestedIcon = inferColumnIcon(newName, {
        allowPremium: isPremium,
      });
      if (suggestedIcon) {
        setSelectedIcon(suggestedIcon);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;
    const trimmedName = name.trim();

    if (!trimmedName) {
      toast.error(t("toasts.nameRequired"));
      return;
    }

    if (!isEditing && !activeWorkspaceId) {
      toast.error(t("toasts.noActiveWorkspace"));
      return;
    }

    const effectiveLinkedActivityId =
      includeInFocus && linkedFocusActivityId.trim()
        ? linkedFocusActivityId.trim()
        : null;

    isSubmittingRef.current = true;
    startTransition(async () => {
      try {
        if (isEditing && columnToEdit) {
          const response = await updateBoardColumn(columnToEdit.id, {
            name: trimmedName,
            icon: selectedIcon,
            includeInFocus,
            linkedFocusActivityId: effectiveLinkedActivityId ?? undefined,
            clearLinkedFocusActivity: !effectiveLinkedActivityId,
          });

          if (!response.success) {
            toast.error(response.error || t("toasts.updateError"));
            return;
          }

          toast.success(t("toasts.updateSuccess"));
          const updatedCol: BoardColumn = {
            ...columnToEdit,
            title: response.data.name || trimmedName,
            icon: response.data.icon || selectedIcon,
            includeInFocus: response.data.includeInFocus ?? includeInFocus,
            linkedFocusActivityId:
              response.data.linkedFocusActivityId ?? effectiveLinkedActivityId,
          };
          onSuccess?.(updatedCol, true);
          onClose();
          return;
        }

        if (!activeWorkspaceId) return;

        const response = await createBoardColumn({
          workspaceId: activeWorkspaceId,
          name: trimmedName,
          icon: selectedIcon,
          includeInFocus,
          ...(effectiveLinkedActivityId
            ? { linkedFocusActivityId: effectiveLinkedActivityId }
            : {}),
          ...(insertTarget ? { orderIndex: insertTarget.orderIndex } : {}),
        });

        if (!response.success) {
          toast.error(response.error || t("toasts.createError"));
          return;
        }

        soundEffects.playCreateSound();
        toast.success(t("toasts.createSuccess", { name: trimmedName }), {
          description: t("toasts.createSuccessDesc"),
        });
        const newCol: BoardColumn = {
          id: response.data.id || `col-${Date.now()}`,
          title: response.data.name || trimmedName,
          order: response.data.orderIndex ?? insertTarget?.orderIndex ?? 0,
          icon: response.data.icon || selectedIcon,
          includeInFocus: response.data.includeInFocus ?? includeInFocus,
          linkedFocusActivityId:
            response.data.linkedFocusActivityId ?? effectiveLinkedActivityId,
          tasks: [],
        };
        onSuccess?.(newCol, false, insertTarget);
        onClose();
      } finally {
        isSubmittingRef.current = false;
      }
    });
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      onOpenAnimationEnd={() => inputRef.current?.focus()}
      headerIcon={<Columns3 size={18} />}
      headerIconVariant="plain"
      title={isEditing ? t("editTitle") : t("createTitle")}
      description={isEditing ? t("editDescription") : t("createDescription")}
      size="lg"
      preventClose={isPending}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* Coluna 1: Nome da Coluna, Ícone e Sugestões Rápidas */}
          <div className="flex flex-col gap-1.5 min-w-0">
            <div className="flex items-center justify-between">
              <label
                htmlFor="columnName"
                className="text-body-s text-neutral-300 font-medium"
              >
                {t("nameLabel")}{" "}
                <span className="text-gold-ink dark:text-gold">*</span>
              </label>
              <span
                className={cn(
                  "font-mono text-tiny tabular-nums transition-colors",
                  name.length >= MAX_COLUMN_NAME_LENGTH
                    ? "text-gold-ink dark:text-gold font-semibold"
                    : "text-neutral-400",
                )}
              >
                {name.length}/{MAX_COLUMN_NAME_LENGTH}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <IconPickerPopover
                options={COLUMN_ICONS}
                value={selectedIcon}
                onChange={(iconId) => {
                  setSelectedIcon(iconId);
                  setHasManuallyChangedIcon(true);
                }}
                disabled={isPending}
                title={t("iconPickerTitle")}
              />
              <input
                ref={inputRef}
                id="columnName"
                type="text"
                value={name}
                onChange={handleNameChange}
                placeholder={t("namePlaceholder")}
                className="w-full bg-card border border-neutral-600/85 hover:border-neutral-500 rounded-lg px-3 py-2 text-neutral-50 placeholder:text-neutral-400 focus:outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/25 dark:bg-surface/55 dark:border-white/18 dark:hover:border-white/30 dark:focus:border-gold dark:focus:ring-2 dark:focus:ring-gold/35 transition-colors text-base sm:text-body-s h-[42px]"
                required
                maxLength={MAX_COLUMN_NAME_LENGTH}
                disabled={isPending}
              />
            </div>
            <span className="text-label-g text-neutral-400">
              {t("helperText")}
            </span>

            {/* Sugestões rápidas de colunas na criação */}
            {!isEditing && (
              <div className="flex flex-col gap-1.5 pt-1.5">
                <span className="metric-label">
                  {t("quickSuggestionsLabel")}
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {QUICK_COLUMN_TEMPLATES.map((tpl) => {
                    const TplIcon = tpl.icon;
                    const tplKey = `icons.${tpl.id}` as Parameters<
                      typeof tIcons.has
                    >[0];
                    const localizedLabel = tIcons.has(tplKey)
                      ? tIcons(tplKey as Parameters<typeof tIcons>[0])
                      : tpl.label;
                    const isActive =
                      name.trim().toLowerCase() ===
                        localizedLabel.toLowerCase() && selectedIcon === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setName(
                            localizedLabel.slice(0, MAX_COLUMN_NAME_LENGTH),
                          );
                          setSelectedIcon(tpl.id);
                          setHasManuallyChangedIcon(true);
                          inputRef.current?.focus();
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                          isActive
                            ? "bg-primary border-transparent text-on-primary font-semibold"
                            : "bg-card dark:bg-surface/55 border-neutral-700/75 dark:border-white/12 text-neutral-200 hover:border-neutral-500 dark:hover:border-white/25 hover:text-neutral-50",
                        )}
                      >
                        <TplIcon
                          size={13}
                          className="shrink-0"
                          aria-hidden="true"
                        />
                        <span>{localizedLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Coluna 2: Integração com o Modo Foco */}
          <fieldset className="flex flex-col gap-3 rounded-xl border border-neutral-700/75 dark:border-white/9 bg-surface/55 dark:bg-white/3 p-3.5 m-0 min-w-0">
            <legend className="sr-only">{t("focusSectionTitle")}</legend>
            <div className="flex items-center gap-1.5 metric-label">
              <Timer
                size={13}
                className="text-info shrink-0"
                aria-hidden="true"
              />
              <span>{t("focusSectionTitle")}</span>
            </div>

            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  id={includeInFocusLabelId}
                  className="text-body-s font-medium text-neutral-100 leading-snug"
                >
                  {t("includeInFocusLabel")}
                </span>
                <span
                  id={includeInFocusHintId}
                  className="text-label-g text-neutral-400 leading-relaxed"
                >
                  {t("includeInFocusHint")}
                </span>
              </div>
              <Switch
                checked={includeInFocus}
                onCheckedChange={(checked) => {
                  setIncludeInFocus(checked);
                  if (!checked) {
                    setLinkedFocusActivityId("");
                  }
                }}
                disabled={isPending}
                size="sm"
                aria-labelledby={includeInFocusLabelId}
                aria-describedby={includeInFocusHintId}
                className="mt-0.5"
              />
            </div>

            {includeInFocus && (
              <div className="flex flex-col gap-1.5 pt-2.5 border-t border-neutral-700/60 dark:border-white/10">
                {isLoadingActivities ? (
                  <div className="flex items-center gap-2 text-xs text-neutral-400 py-1">
                    <Loader2
                      size={13}
                      className="motion-safe:animate-spin text-primary dark:text-primary-light"
                      aria-hidden="true"
                    />
                    <span>{t("linkedActivityLoading")}</span>
                  </div>
                ) : focusActivities.length === 0 ? (
                  <span className="text-label-g text-neutral-400">
                    {t("linkedActivityEmpty")}
                  </span>
                ) : (
                  <Select
                    id="column-linked-focus-activity"
                    compact
                    label={t("linkedActivityLabel")}
                    hint={t("linkedActivityHint")}
                    icon={<Target size={14} aria-hidden="true" />}
                    placeholder={t("linkedActivityNone")}
                    value={linkedFocusActivityId}
                    onChange={setLinkedFocusActivityId}
                    options={activitySelectOptions}
                    disabled={isPending}
                  />
                )}
              </div>
            )}
          </fieldset>
        </div>

        {/* Rodapé com botões de ação */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3.5 border-t border-neutral-700/75 dark:border-white/9 mt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto justify-center px-4 py-2",
            )}
          >
            <X size={14} aria-hidden="true" />
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={isPending || !name.trim()}
            className={cn(
              APP_ACTION_PRIMARY,
              "w-full sm:w-auto px-5 py-2.5 justify-center",
            )}
          >
            {isPending ? (
              <>
                <Loader2
                  size={15}
                  className="motion-safe:animate-spin text-on-gold"
                  aria-hidden="true"
                />
                <span>{isEditing ? t("saving") : t("creating")}</span>
              </>
            ) : (
              <>
                <Check size={15} aria-hidden="true" />
                <span>{isEditing ? t("saveChanges") : t("createButton")}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
