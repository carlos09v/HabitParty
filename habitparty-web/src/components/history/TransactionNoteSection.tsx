"use client";

import { Check, FileText, Loader2, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";
import { splitTextWithSafeLinks } from "@/utils/url";

interface TransactionNoteSectionProps {
  transactionId?: string | null;
  rawDescription?: string | null;
  description?: string;
  isSessionNotesBlock: boolean;
  canEditNote: boolean;
  onUpdateNote?: (
    transactionId: string,
    note: string | null,
  ) => Promise<boolean>;
}

export function TransactionNoteSection({
  transactionId,
  rawDescription,
  description,
  isSessionNotesBlock,
  canEditNote,
  onUpdateNote,
}: TransactionNoteSectionProps) {
  const t = useTranslations("history.detailPopover");
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(rawDescription ?? "");
  const [isSavingNote, setIsSavingNote] = useState(false);

  useEffect(() => {
    setIsEditingNote(false);
    setNoteDraft(rawDescription ?? "");
    setIsSavingNote(false);
  }, [rawDescription]);

  if (!description && !canEditNote) {
    return null;
  }

  return (
    <div className="app-card flex items-start gap-2.5 p-3 rounded-xl">
      <FileText
        size={14}
        className="text-neutral-400 shrink-0 mt-0.5"
        aria-hidden="true"
      />
      <div className="flex flex-col gap-1.5 min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-label-g font-semibold text-neutral-300">
            {isSessionNotesBlock
              ? t("sessionNotesLabel")
              : t("descriptionLabel")}
          </span>
          {canEditNote && !isEditingNote && (
            <button
              type="button"
              onClick={() => {
                setNoteDraft(rawDescription ?? "");
                setIsEditingNote(true);
              }}
              className={cn(APP_ACTION_GHOST, "px-2 py-0.5 text-label-g")}
            >
              <Pencil size={10} aria-hidden="true" />
              <span>
                {description ? t("editNoteButton") : t("addNoteButton")}
              </span>
            </button>
          )}
        </div>

        {isEditingNote ? (
          <div className="flex flex-col gap-2">
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder={t("notePlaceholder")}
              className="w-full rounded-lg border border-neutral-700/80 dark:border-white/15 bg-card dark:bg-surface/80 px-2.5 py-1.5 text-xs text-neutral-50 placeholder:text-neutral-400 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring resize-y"
              disabled={isSavingNote}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-label-g text-neutral-400 tabular-nums">
                {noteDraft.length}/500
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={() => {
                    setIsEditingNote(false);
                    setNoteDraft(rawDescription ?? "");
                  }}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "px-2.5 py-1 text-label-g",
                  )}
                >
                  {t("cancelNoteButton")}
                </button>
                <button
                  type="button"
                  disabled={isSavingNote}
                  onClick={() => {
                    if (!onUpdateNote || !transactionId) return;
                    void (async () => {
                      setIsSavingNote(true);
                      const ok = await onUpdateNote(
                        transactionId,
                        noteDraft.trim() || null,
                      );
                      setIsSavingNote(false);
                      if (ok) {
                        setIsEditingNote(false);
                      }
                    })();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary text-on-primary text-label-g font-semibold hover:bg-primary-dark transition-colors cursor-pointer disabled:opacity-50 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {isSavingNote ? (
                    <Loader2
                      size={11}
                      className="motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Check size={11} aria-hidden="true" />
                  )}
                  <span>{t("saveNoteButton")}</span>
                </button>
              </div>
            </div>
          </div>
        ) : description ? (
          <p className="editorial-prose text-xs text-neutral-200 leading-relaxed whitespace-pre-wrap wrap-break-word">
            {splitTextWithSafeLinks(description).map((segment) =>
              segment.type === "link" && segment.href ? (
                <a
                  key={segment.id}
                  href={segment.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary dark:text-primary-light underline underline-offset-2 hover:opacity-85 break-all rounded outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {segment.value}
                </a>
              ) : (
                <span key={segment.id}>{segment.value}</span>
              ),
            )}
          </p>
        ) : (
          <p className="text-xs text-neutral-400 italic">
            {t("emptyNoteHint")}
          </p>
        )}
      </div>
    </div>
  );
}
