"use client";

import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Check,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Maximize2,
  Minimize2,
  Unlink,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { DescriptionCharCounter } from "@/components/ui/DescriptionCharCounter";
import {
  MARKDOWN_FORMAT_OPTIONS,
  TASK_DESCRIPTION_MAX_LENGTH,
} from "@/constants/task";
import type { FormatSyntax } from "@/types/task-ui";
import { cn } from "@/utils";
import { markdownToEditorHtml, tiptapJsonToMarkdown } from "@/utils/markdown";

export type DescriptionSaveStatus = "idle" | "saving" | "saved";

export interface RichTextDescriptionEditorProps {
  id?: string;
  ariaLabelledBy?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Permite ao pai forçar serialização imediata antes de salvar/fechar dentro da janela de debounce. */
  flushRef?: MutableRefObject<(() => string) | null>;
  placeholder: string;
  maxLength?: number;
  disabled?: boolean;
  variant?: "popover" | "modal";
  headerLabel?: string;
  saveStatus?: DescriptionSaveStatus;
  minHeightClassName?: string;
  maxHeightClassName?: string;
  className?: string;
}

const NonInclusiveLink = Link.extend({
  inclusive() {
    return false;
  },
});

const STARTER_KIT_EXTENSION = StarterKit.configure({
  heading: false,
  blockquote: false,
  codeBlock: false,
  horizontalRule: false,
  orderedList: {},
  strike: {},
  underline: false,
  link: false,
});

const HIGHLIGHT_EXTENSION = Highlight.configure({
  multicolor: false,
});

function getExternalAnchorHref(event: MouseEvent): string | null {
  const target =
    event.target instanceof Element
      ? event.target
      : ((event.target as Node | null)?.parentElement ?? null);
  const anchor = target?.closest("a");
  const href = anchor?.getAttribute("href");
  if (href && /^https?:\/\/\S+$/i.test(href)) {
    return href;
  }
  return null;
}

function openExternalAnchor(event: MouseEvent): boolean {
  const href = getExternalAnchorHref(event);
  if (!href) return false;
  event.preventDefault();
  window.open(href, "_blank", "noopener,noreferrer");
  return true;
}

function normalizeHttpUrl(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function extractSingleHttpUrl(rawText: string): {
  displayText: string;
  href: string;
} | null {
  const trimmed = rawText.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (!/^(https?:\/\/|www\.)/i.test(trimmed)) return null;
  const href = normalizeHttpUrl(trimmed);
  if (!href) return null;
  return { displayText: trimmed, href };
}

function docContainsLink(editor: NonNullable<ReturnType<typeof useEditor>>) {
  let hasLink = false;
  editor.state.doc.descendants((node) => {
    if (hasLink) return false;
    if (node.marks.some((mark) => mark.type.name === "link")) {
      hasLink = true;
      return false;
    }
    return true;
  });
  return hasLink;
}

/**
 * Editor WYSIWYG baseado em TipTap com serialização bidirecional para Markdown.
 * Suporta negrito, itálico, tachado, destaque, código inline, links clicáveis + inserção inline,
 * listas com marcadores/numeradas (com Tab/Shift+Tab) e renderização imediata em cliente.
 */
export function RichTextDescriptionEditor({
  id,
  ariaLabelledBy,
  value,
  onChange,
  onBlur,
  flushRef,
  placeholder,
  maxLength = TASK_DESCRIPTION_MAX_LENGTH,
  disabled = false,
  variant = "popover",
  headerLabel,
  saveStatus = "idle",
  minHeightClassName,
  maxHeightClassName,
  className,
}: RichTextDescriptionEditorProps) {
  const tFooter = useTranslations("tasks.detailsPopover.footer");
  const tDesc = useTranslations("tasks.detailsPopover.descriptionSave");
  const rootContainerRef = useRef<HTMLDivElement>(null);
  const lastEmittedMarkdownRef = useRef(value);
  const isSyncingExternalRef = useRef(false);
  const isRevertingRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);
  const maxLengthRef = useRef(maxLength);
  const disabledRef = useRef(disabled);
  const lastLimitToastAtRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const onBlurRef = useRef(onBlur);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const isLinkBarOpenRef = useRef(false);
  const [initialContent] = useState(() => markdownToEditorHtml(value));
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLinkBarOpen, setIsLinkBarOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  useEffect(() => {
    maxLengthRef.current = maxLength;
    disabledRef.current = disabled;
    onChangeRef.current = onChange;
    onBlurRef.current = onBlur;
  }, [maxLength, disabled, onChange, onBlur]);

  useEffect(() => {
    isLinkBarOpenRef.current = isLinkBarOpen;
    if (isLinkBarOpen) {
      queueMicrotask(() => {
        linkInputRef.current?.focus();
        linkInputRef.current?.select();
      });
    }
  }, [isLinkBarOpen]);

  const linkHint = tDesc("linkHint");

  const extensions = useMemo(
    () => [
      STARTER_KIT_EXTENSION,
      NonInclusiveLink.configure({
        autolink: true,
        linkOnPaste: true,
        openOnClick: false,
        defaultProtocol: "https",
        protocols: ["http", "https"],
        HTMLAttributes: {
          target: "_blank",
          rel: "noopener noreferrer",
          title: linkHint,
          class:
            "text-info hover:text-info/80 underline underline-offset-2 font-medium transition-colors cursor-pointer break-all",
        },
      }),
      HIGHLIGHT_EXTENSION,
      Placeholder.configure({
        placeholder,
      }),
    ],
    [placeholder, linkHint],
  );

  const clearPendingDebounce = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const notifyMaxLengthReached = useCallback(
    (truncated = false) => {
      const now = Date.now();
      if (now - lastLimitToastAtRef.current < 2500) return;
      lastLimitToastAtRef.current = now;
      toast.warning(
        truncated
          ? tDesc("maxLengthTruncatedToast", { max: maxLengthRef.current })
          : tFooter("maxLengthToast", { max: maxLengthRef.current }),
      );
    },
    [tDesc, tFooter],
  );

  const clampOrRevertEditor = useCallback(
    (
      activeEditor: NonNullable<ReturnType<typeof useEditor>>,
      candidateMarkdown: string,
    ): string => {
      const limit = maxLengthRef.current;
      isRevertingRef.current = true;

      try {
        // Se ainda havia espaço disponível (ex.: colar um texto grande), trunca evitando cortar um link Markdown ao meio
        if (lastEmittedMarkdownRef.current.length < limit) {
          let cutPoint = limit;
          const openBracket = candidateMarkdown.lastIndexOf("[", cutPoint);
          if (openBracket !== -1) {
            const closeParen = candidateMarkdown.indexOf(")", openBracket);
            if (closeParen === -1 || closeParen >= cutPoint) {
              cutPoint = openBracket;
            }
          }
          const truncated = candidateMarkdown.slice(0, cutPoint).trimEnd();
          if (truncated.length > lastEmittedMarkdownRef.current.length) {
            activeEditor.commands.setContent(markdownToEditorHtml(truncated), {
              emitUpdate: false,
            });
            const settled = tiptapJsonToMarkdown(activeEditor.getJSON());
            if (settled.length <= limit) {
              notifyMaxLengthReached(true);
              return settled;
            }
          }
          const fallback = lastEmittedMarkdownRef.current.slice(0, limit);
          activeEditor.commands.setContent(markdownToEditorHtml(fallback), {
            emitUpdate: false,
          });
          notifyMaxLengthReached(false);
          return fallback;
        }

        // Já estava no limite: tenta undo primeiro para preservar posição do cursor sem chamar setContent antes
        activeEditor.commands.undo();
        let candidate = tiptapJsonToMarkdown(activeEditor.getJSON());
        if (candidate.length > limit) {
          const fallback = lastEmittedMarkdownRef.current.slice(0, limit);
          activeEditor.commands.setContent(markdownToEditorHtml(fallback), {
            emitUpdate: false,
          });
          candidate = fallback;
        }
        notifyMaxLengthReached(false);
        return candidate;
      } finally {
        isRevertingRef.current = false;
      }
    },
    [notifyMaxLengthReached],
  );

  const flushSerialization = useCallback(
    (targetEditor?: ReturnType<typeof useEditor> | null): string => {
      clearPendingDebounce();
      const activeEditor = targetEditor ?? editorRef.current;
      if (!activeEditor || isSyncingExternalRef.current) {
        return lastEmittedMarkdownRef.current;
      }

      let nextMarkdown = tiptapJsonToMarkdown(activeEditor.getJSON());
      if (nextMarkdown.length > maxLengthRef.current) {
        nextMarkdown = clampOrRevertEditor(activeEditor, nextMarkdown);
      }

      if (nextMarkdown !== lastEmittedMarkdownRef.current) {
        lastEmittedMarkdownRef.current = nextMarkdown;
        onChangeRef.current(nextMarkdown);
      }
      return lastEmittedMarkdownRef.current;
    },
    [clearPendingDebounce, clampOrRevertEditor],
  );

  const resolvedMinHeight =
    minHeightClassName ??
    (variant === "popover" ? "min-h-[68px]" : "min-h-[84px]");
  const resolvedMaxHeight =
    maxHeightClassName ??
    (variant === "popover"
      ? isExpanded
        ? "max-h-80"
        : "max-h-44"
      : "max-h-48");

  const editor = useEditor({
    immediatelyRender: true,
    editable: !disabled,
    extensions,
    content: initialContent,
    editorProps: {
      handleKeyDown: (_view, event) => {
        const currentEditor = editorRef.current;
        if (!currentEditor) return false;

        // Tab / Shift+Tab indenta ou recua itens apenas quando o cursor está em uma lista
        if (event.key === "Tab" && currentEditor.isActive("listItem")) {
          event.preventDefault();
          if (event.shiftKey) {
            currentEditor.commands.liftListItem("listItem");
          } else {
            currentEditor.commands.sinkListItem("listItem");
          }
          return true;
        }

        // 1º Escape sai do modo de edição (e dispara save no blur) sem fechar o popover inteiro
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          if (isLinkBarOpenRef.current) {
            isLinkBarOpenRef.current = false;
            setIsLinkBarOpen(false);
            setLinkError(null);
            return true;
          }
          currentEditor.commands.blur();
          return true;
        }

        return false;
      },
      handlePaste: (view, event, slice) => {
        if (disabledRef.current) return false;
        const { state } = view;
        const { from, to, empty } = state.selection;
        if (empty) return false;

        let pastedText = event.clipboardData?.getData("text/plain") ?? "";
        if (!pastedText) {
          slice.content.forEach((node) => {
            pastedText += node.textContent;
          });
        }

        const pastedUrl = extractSingleHttpUrl(pastedText);
        if (!pastedUrl) return false;

        const linkMarkType = state.schema.marks.link;
        if (!linkMarkType) return false;

        const selectionHasLink = state.doc.rangeHasMark(from, to, linkMarkType);
        const selectedText = state.doc.textBetween(from, to, " ");
        const selectionIsUrl = Boolean(extractSingleHttpUrl(selectedText));

        // Sobrescreve texto + href quando o usuário cola uma URL sobre um link/URL existente;
        // mantém o linkOnPaste padrão quando a seleção é texto comum (ex.: "Figma").
        if (!selectionHasLink && !selectionIsUrl) {
          return false;
        }

        const linkMark = linkMarkType.create({ href: pastedUrl.href });
        const tr = state.tr
          .replaceWith(
            from,
            to,
            state.schema.text(pastedUrl.displayText, [linkMark]),
          )
          .scrollIntoView();
        view.dispatch(tr);
        return true;
      },
      handleClick: (_view, _pos, event) => {
        if (event.button !== 0) return false;
        // Em modo somente leitura, permite toque/clique direto nos links; no modo edição, exige Ctrl/Cmd+Click
        if (disabledRef.current || event.ctrlKey || event.metaKey) {
          return openExternalAnchor(event);
        }
        return false;
      },
      handleDOMEvents: {
        mousedown: (_view, event) => {
          // Suprime autoscroll/cola do botão do meio ao pressionar sobre links http(s)
          if (event.button === 1 && getExternalAnchorHref(event)) {
            event.preventDefault();
            return true;
          }
          return false;
        },
        auxclick: (_view, event) => {
          if (event.button !== 1) return false;
          return openExternalAnchor(event);
        },
      },
      attributes: {
        ...(id ? { id } : {}),
        ...(ariaLabelledBy
          ? { "aria-labelledby": ariaLabelledBy }
          : { "aria-label": headerLabel || placeholder }),
        class: cn(
          "w-full px-2.5 py-2 text-neutral-100 leading-relaxed focus:outline-hidden",
          variant === "popover" ? "text-xs" : "text-body-s",
          resolvedMinHeight,
        ),
      },
    },
    onUpdate: ({ editor: currentEditor, transaction }) => {
      if (
        !transaction.docChanged ||
        isSyncingExternalRef.current ||
        isRevertingRef.current
      ) {
        return;
      }

      clearPendingDebounce();

      const textLength = currentEditor.state.doc.textContent.length;
      if (textLength > maxLengthRef.current) {
        queueMicrotask(() => {
          flushSerialization(currentEditor);
        });
        return;
      }

      // Perto do limite ou com links (cuja URL expande no Markdown), usa debounce curto (60ms) para validar sem re-render a cada tecla
      const isNearLimit =
        textLength >= Math.max(0, maxLengthRef.current - 120) ||
        (textLength >= Math.max(0, maxLengthRef.current - 300) &&
          docContainsLink(currentEditor));

      debounceTimerRef.current = setTimeout(
        () => {
          debounceTimerRef.current = null;
          flushSerialization(currentEditor);
        },
        isNearLimit ? 60 : 150,
      );
    },
    onBlur: ({ editor: currentEditor }) => {
      // Se o foco moveu para o input da barra inline de link, não dispara blur externo ainda
      if (isLinkBarOpenRef.current) {
        return;
      }
      flushSerialization(currentEditor);
      onBlurRef.current?.();
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (!flushRef) return;
    flushRef.current = () => flushSerialization(editor);
    return () => {
      flushRef.current = null;
    };
  }, [editor, flushRef, flushSerialization]);

  useEffect(() => {
    const container = rootContainerRef.current;
    if (!container) return;
    const handleFocusOut = (e: FocusEvent) => {
      if (!isLinkBarOpenRef.current) return;
      const nextTarget = e.relatedTarget as Node | null;
      if (nextTarget && container.contains(nextTarget)) {
        return;
      }
      isLinkBarOpenRef.current = false;
      setIsLinkBarOpen(false);
      setLinkError(null);
      flushSerialization(editorRef.current);
      onBlurRef.current?.();
    };
    container.addEventListener("focusout", handleFocusOut);
    return () => {
      container.removeEventListener("focusout", handleFocusOut);
    };
  }, [flushSerialization]);

  useEffect(() => () => clearPendingDebounce(), [clearPendingDebounce]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;
    if (value === lastEmittedMarkdownRef.current) return;

    clearPendingDebounce();
    if (isLinkBarOpenRef.current) {
      isLinkBarOpenRef.current = false;
      setIsLinkBarOpen(false);
      setLinkDraft("");
      setLinkError(null);
    }
    isSyncingExternalRef.current = true;
    lastEmittedMarkdownRef.current = value;
    editor.commands.setContent(markdownToEditorHtml(value), {
      emitUpdate: false,
    });
    isSyncingExternalRef.current = false;
  }, [editor, value, clearPendingDebounce]);

  const editorState = useEditorState({
    editor,
    selector: (snapshot) => {
      const currentEditor = snapshot.editor;
      if (!currentEditor) {
        return {
          bold: false,
          italic: false,
          strike: false,
          highlight: false,
          bullet: false,
          orderedList: false,
          code: false,
          activeLinkHref: null as string | null,
        };
      }
      const rawHref = currentEditor.isActive("link")
        ? (currentEditor.getAttributes("link")?.href as string | undefined)
        : undefined;
      const activeLinkHref =
        rawHref && /^https?:\/\/\S+$/i.test(rawHref) ? rawHref : null;
      return {
        bold: currentEditor.isActive("bold"),
        italic: currentEditor.isActive("italic"),
        strike: currentEditor.isActive("strike"),
        highlight: currentEditor.isActive("highlight"),
        bullet: currentEditor.isActive("bulletList"),
        orderedList: currentEditor.isActive("orderedList"),
        code: currentEditor.isActive("code"),
        activeLinkHref,
      };
    },
  });

  const handleFormatCommand = (syntax: FormatSyntax) => {
    if (!editor || disabled) return;

    switch (syntax) {
      case "bold":
        editor.chain().focus().toggleBold().run();
        break;
      case "italic":
        editor.chain().focus().toggleItalic().run();
        break;
      case "strike":
        editor.chain().focus().toggleStrike().run();
        break;
      case "highlight":
        editor.chain().focus().toggleHighlight().run();
        break;
      case "bullet":
        editor.chain().focus().toggleBulletList().run();
        break;
      case "orderedList":
        editor.chain().focus().toggleOrderedList().run();
        break;
      case "code":
        editor.chain().focus().toggleCode().run();
        break;
    }
  };

  const handleToggleLinkBar = () => {
    if (!editor || disabled) return;
    if (isLinkBarOpen) {
      isLinkBarOpenRef.current = false;
      setIsLinkBarOpen(false);
      setLinkError(null);
      editor.commands.focus();
      return;
    }
    isLinkBarOpenRef.current = true;
    setLinkDraft(editorState?.activeLinkHref ?? "");
    setLinkError(null);
    setIsLinkBarOpen(true);
  };

  const handleApplyLink = () => {
    if (!editor || disabled) return;
    const normalized = normalizeHttpUrl(linkDraft);
    if (!normalized) {
      setLinkError(tDesc("invalidLink"));
      return;
    }

    const { from, to } = editor.state.selection;
    if (from === to && !editor.isActive("link")) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: normalized,
          marks: [{ type: "link", attrs: { href: normalized } }],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: normalized })
        .run();
    }
    isLinkBarOpenRef.current = false;
    setIsLinkBarOpen(false);
    setLinkDraft("");
    setLinkError(null);
  };

  const handleUnsetLink = () => {
    if (!editor || disabled) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    isLinkBarOpenRef.current = false;
    setIsLinkBarOpen(false);
    setLinkDraft("");
    setLinkError(null);
  };

  const containerClassName =
    variant === "popover"
      ? "shrink-0 flex flex-col rounded-xl border border-neutral-700/75 bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 dark:border-white/12 dark:bg-surface/45 dark:focus-within:border-gold dark:focus-within:ring-2 dark:focus-within:ring-gold/30 transition-colors overflow-hidden"
      : "shrink-0 flex flex-col rounded-lg border border-neutral-700/75 hover:border-neutral-600 bg-card focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25 dark:bg-surface/55 dark:border-white/14 dark:hover:border-white/24 dark:focus-within:border-gold dark:focus-within:ring-2 dark:focus-within:ring-gold/35 transition-colors overflow-hidden";

  return (
    <div
      ref={rootContainerRef}
      className={cn(
        containerClassName,
        disabled && "opacity-60 cursor-not-allowed",
        className,
      )}
    >
      {/* Barra Superior Integrada: Rótulo + Status de Save + Toolbar WYSIWYG */}
      <div
        className={cn(
          "flex items-center justify-between gap-1 px-2.5 py-1.5 border-b border-neutral-700/60 bg-surface/60 dark:border-white/6 dark:bg-white/[0.02] flex-wrap",
          !headerLabel && "justify-start",
        )}
      >
        {headerLabel && (
          <div className="flex items-center gap-1.5 metric-label min-w-0">
            <FileText size={11} className="text-neutral-400 shrink-0" />
            <span className="truncate">{headerLabel}</span>
            <output
              aria-live="polite"
              className="font-medium inline-flex items-center gap-1 text-tiny"
            >
              {saveStatus === "saving" && (
                <span className="inline-flex items-center gap-1 text-neutral-400">
                  <Loader2
                    size={10}
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                  <span>{tDesc("saving")}</span>
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="inline-flex items-center gap-0.5 text-success-300 dark:text-emerald-400">
                  <Check size={10} aria-hidden="true" />
                  <span>{tDesc("saved")}</span>
                </span>
              )}
            </output>
          </div>
        )}

        <div
          role="toolbar"
          aria-label={tFooter("formatMenuAria")}
          className="flex items-center gap-0.5 flex-wrap"
        >
          {MARKDOWN_FORMAT_OPTIONS.map((item) => {
            const Icon = item.icon;
            const label = tFooter(`formats.${item.syntax}`);
            const isActive = Boolean(editorState?.[item.syntax]);

            return (
              <button
                key={item.syntax}
                type="button"
                disabled={disabled}
                onMouseDown={(e) => {
                  // Preserva foco e seleção no editor TipTap ao acionar formatação
                  e.preventDefault();
                }}
                onClick={() => handleFormatCommand(item.syntax)}
                title={`${label} (${item.hint})`}
                aria-label={label}
                aria-pressed={isActive}
                className={cn(
                  "min-h-7 min-w-7 pointer-coarse:min-h-9 pointer-coarse:min-w-9 inline-flex items-center justify-center p-1 rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isActive
                    ? "bg-primary/12 text-primary dark:bg-gold/15 dark:text-gold"
                    : "text-neutral-400 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/[0.08]",
                )}
              >
                <Icon size={13} aria-hidden="true" />
              </button>
            );
          })}

          {/* Botão de Link Inline */}
          <button
            type="button"
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleLinkBar}
            title={tDesc("linkButton")}
            aria-label={tDesc("linkButton")}
            aria-pressed={Boolean(isLinkBarOpen || editorState?.activeLinkHref)}
            className={cn(
              "min-h-7 min-w-7 pointer-coarse:min-h-9 pointer-coarse:min-w-9 inline-flex items-center justify-center p-1 rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isLinkBarOpen || editorState?.activeLinkHref
                ? "bg-info/15 text-info"
                : "text-neutral-400 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/[0.08]",
            )}
          >
            <Link2 size={13} aria-hidden="true" />
          </button>

          {editorState?.activeLinkHref && !disabled && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleUnsetLink}
              title={tDesc("unlinkButton")}
              aria-label={tDesc("unlinkButton")}
              className="min-h-7 min-w-7 pointer-coarse:min-h-9 pointer-coarse:min-w-9 inline-flex items-center justify-center p-1 rounded-md text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 hover:bg-danger-500/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <Unlink size={12} aria-hidden="true" />
            </button>
          )}

          {editorState?.activeLinkHref && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (editorState.activeLinkHref) {
                  window.open(
                    editorState.activeLinkHref,
                    "_blank",
                    "noopener,noreferrer",
                  );
                }
              }}
              title={`${editorState.activeLinkHref} — ${linkHint}`}
              className="ml-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/12 border border-sky-500/35 text-sky-700 hover:bg-sky-500/20 dark:bg-info/15 dark:border-info/35 dark:text-info dark:hover:bg-info/25 text-tiny font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <ExternalLink size={10} aria-hidden="true" />
              <span>{tFooter("openLinkButton")}</span>
            </button>
          )}

          {variant === "popover" && !maxHeightClassName && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setIsExpanded((prev) => !prev)}
              title={isExpanded ? tDesc("collapse") : tDesc("expand")}
              aria-label={isExpanded ? tDesc("collapse") : tDesc("expand")}
              className="min-h-7 min-w-7 pointer-coarse:min-h-9 pointer-coarse:min-w-9 inline-flex items-center justify-center p-1 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-surface-hover dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              {isExpanded ? (
                <Minimize2 size={12} aria-hidden="true" />
              ) : (
                <Maximize2 size={12} aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Barra Inline para Inserir / Editar Link */}
      {isLinkBarOpen && !disabled && (
        <div className="flex flex-col gap-1 px-2.5 py-1.5 border-b border-neutral-700/60 bg-surface/80 dark:border-white/10 dark:bg-surface/70">
          <div className="flex items-center gap-1.5">
            <input
              ref={linkInputRef}
              type="url"
              value={linkDraft}
              onChange={(e) => {
                setLinkDraft(e.target.value);
                if (linkError) setLinkError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  handleApplyLink();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  isLinkBarOpenRef.current = false;
                  setIsLinkBarOpen(false);
                  setLinkError(null);
                  editor?.commands.focus();
                }
              }}
              placeholder={tDesc("linkPlaceholder")}
              aria-label={tDesc("linkButton")}
              className="flex-1 min-w-0 select-text bg-card dark:bg-surface/90 border border-neutral-600/80 dark:border-white/16 focus:border-primary focus:ring-1 focus:ring-primary/25 dark:focus:border-gold dark:focus:ring-gold/30 rounded-md px-2 py-1 text-xs text-neutral-50 placeholder:text-neutral-400 outline-hidden"
            />
            <button
              type="button"
              onClick={handleApplyLink}
              className="min-h-7 px-2.5 py-1 rounded-md bg-gold-warm text-on-gold hover:bg-gold-hover text-tiny font-semibold transition-colors cursor-pointer shrink-0"
            >
              {tDesc("linkApply")}
            </button>
            <button
              type="button"
              onClick={() => {
                isLinkBarOpenRef.current = false;
                setIsLinkBarOpen(false);
                setLinkError(null);
                editor?.commands.focus();
              }}
              aria-label={tDesc("linkCancel")}
              className="min-h-7 min-w-7 rounded-md text-neutral-400 hover:text-neutral-50 hover:bg-surface-hover dark:hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
          {linkError && (
            <span className="text-label-g text-danger-500 dark:text-rose-400 font-medium">
              {linkError}
            </span>
          )}
        </div>
      )}

      {/* Superfície WYSIWYG direta (sem aba Preview) */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Wrapper delegates container whitespace clicks to TipTap EditorContent */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Wrapper delegates container whitespace clicks to TipTap EditorContent */}
      <div
        onClick={() => {
          if (editor && !editor.isFocused && !disabled) {
            editor.commands.focus();
          }
        }}
        className={cn(
          "habitparty-tiptap select-text cursor-text overflow-y-auto overscroll-contain custom-scrollbar",
          resolvedMaxHeight,
        )}
      >
        <EditorContent editor={editor} />
      </div>

      {variant === "popover" && (
        <DescriptionCharCounter
          length={value.length}
          className="self-end px-2.5 pb-1.5 -mt-0.5"
        />
      )}
    </div>
  );
}
