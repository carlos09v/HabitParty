import type { JSONContent } from "@tiptap/react";

export type InlineMarkdownToken =
  | { type: "text"; content: string }
  | { type: "bold"; children: InlineMarkdownToken[] }
  | { type: "italic"; children: InlineMarkdownToken[] }
  | { type: "bold-italic"; children: InlineMarkdownToken[] }
  | { type: "strike"; children: InlineMarkdownToken[] }
  | { type: "highlight"; children: InlineMarkdownToken[] }
  | { type: "code"; content: string }
  | { type: "link"; children: InlineMarkdownToken[]; href: string };

export interface MarkdownListItem {
  depth: number;
  listType: "ul" | "ol";
  startNumber?: number;
  lines: InlineMarkdownToken[][];
}

export type MarkdownBlock =
  | { type: "paragraph"; tokens: InlineMarkdownToken[] }
  | { type: "bullet-list"; items: MarkdownListItem[] }
  | { type: "ordered-list"; items: MarkdownListItem[] };

const INLINE_TOKEN_REGEX =
  /(\\(\\|[*~=`[\]]))|(`([^`]+)`)|(\[((?:\\.|[^\]\\])+)\]\((https?:\/\/(?:[^\s()]+|\([^\s()]*\))+)\))|(https?:\/\/[^\s<]+)|(\*\*\*((?:\\.|(?!\*\*\*)[^\\])+)\*\*\*)|(\*\*((?:\\.|(?!\*\*)[^\\])+)\*\*)|(~~((?:\\.|(?!~~)[^\\])+)~~)|(==((?:\\.|(?!==)[^\\])+)==)|(\*((?:\\.|[^*\\])+)\*)/g;

const MAX_INLINE_NESTING_DEPTH = 4;

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isSafeHttpUrl(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url.trim());
}

/**
 * Remove pontuação final de frase de URLs soltas preservando parênteses balanceados
 * (ex.: `https://en.wikipedia.org/wiki/Habit_(psychology)` mantém o `)` final,
 * enquanto `(veja https://example.com)` remove o `)` excedente).
 */
function splitBareUrlTrailingPunctuation(rawUrl: string): {
  cleanUrl: string;
  trailingPunct: string;
} {
  let cleanUrl = rawUrl;
  let trailingPunct = "";

  while (cleanUrl.length > 0) {
    const lastChar = cleanUrl[cleanUrl.length - 1];
    if (/[.,;:!?]/.test(lastChar)) {
      trailingPunct = lastChar + trailingPunct;
      cleanUrl = cleanUrl.slice(0, -1);
      continue;
    }
    if (lastChar === ")") {
      const openCount = (cleanUrl.match(/\(/g) ?? []).length;
      const closeCount = (cleanUrl.match(/\)/g) ?? []).length;
      if (closeCount > openCount) {
        trailingPunct = lastChar + trailingPunct;
        cleanUrl = cleanUrl.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { cleanUrl, trailingPunct };
}

/**
 * Converte uma linha de texto em tokens inline de Markdown (suportando marcas aninhadas
 * como `***negrito itálico***`, `~~tachado~~`, `**==destaque==**` e `[**link**](url)`).
 */
function parseInlineMarkdownTokens(
  line: string,
  depth = 0,
): InlineMarkdownToken[] {
  if (!line) return [{ type: "text", content: "" }];
  if (depth >= MAX_INLINE_NESTING_DEPTH) {
    return [{ type: "text", content: line }];
  }

  const tokens: InlineMarkdownToken[] = [];
  let lastIndex = 0;

  for (const match of line.matchAll(INLINE_TOKEN_REGEX)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      tokens.push({
        type: "text",
        content: line.slice(lastIndex, matchIndex),
      });
    }

    if (match[1]) {
      tokens.push({
        type: "text",
        content: match[2],
      });
    } else if (match[3]) {
      tokens.push({
        type: "code",
        content: match[4],
      });
    } else if (match[5]) {
      tokens.push({
        type: "link",
        children: parseInlineMarkdownTokens(match[6], depth + 1),
        href: match[7],
      });
    } else if (match[8]) {
      const { cleanUrl, trailingPunct } = splitBareUrlTrailingPunctuation(
        match[8],
      );

      tokens.push({
        type: "link",
        children: [{ type: "text", content: cleanUrl }],
        href: cleanUrl,
      });
      if (trailingPunct) {
        tokens.push({
          type: "text",
          content: trailingPunct,
        });
      }
    } else if (match[9]) {
      tokens.push({
        type: "bold-italic",
        children: parseInlineMarkdownTokens(match[10], depth + 1),
      });
    } else if (match[11]) {
      tokens.push({
        type: "bold",
        children: parseInlineMarkdownTokens(match[12], depth + 1),
      });
    } else if (match[13]) {
      tokens.push({
        type: "strike",
        children: parseInlineMarkdownTokens(match[14], depth + 1),
      });
    } else if (match[15]) {
      tokens.push({
        type: "highlight",
        children: parseInlineMarkdownTokens(match[16], depth + 1),
      });
    } else if (match[17]) {
      tokens.push({
        type: "italic",
        children: parseInlineMarkdownTokens(match[18], depth + 1),
      });
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < line.length) {
    tokens.push({
      type: "text",
      content: line.slice(lastIndex),
    });
  }

  return tokens.length > 0 ? tokens : [{ type: "text", content: line }];
}

/**
 * Converte um texto multilinha em blocos estruturados (parágrafos, listas com marcadores e listas numeradas).
 * Exige espaço após `-`, `*` e `1.` para evitar que textos como `-10%` ou `v1.2` sejam convertidos em lista.
 * Linhas indentadas após um item de lista são preservadas como continuação (`<br>`) dentro do mesmo item.
 */
function parseMarkdownBlocks(text: string): MarkdownBlock[] {
  if (!text || !text.trim()) return [];

  const lines = text.split("\n");
  const blocks: MarkdownBlock[] = [];

  for (const line of lines) {
    const bulletMatch = line.match(/^(\s*)(?:-\s+(.*)|•\s*(.*)|\*\s+(.*))$/);
    if (bulletMatch) {
      const leadingIndent = bulletMatch[1].replaceAll("\t", "  ").length;
      const depth = Math.floor(leadingIndent / 2);
      const itemContent =
        bulletMatch[2] ?? bulletMatch[3] ?? bulletMatch[4] ?? "";
      const item: MarkdownListItem = {
        depth,
        listType: "ul",
        lines: [parseInlineMarkdownTokens(itemContent)],
      };
      const prevBlock = blocks[blocks.length - 1];
      if (
        prevBlock &&
        (prevBlock.type === "bullet-list" ||
          (prevBlock.type === "ordered-list" && depth > 0))
      ) {
        prevBlock.items.push(item);
      } else {
        blocks.push({
          type: "bullet-list",
          items: [item],
        });
      }
      continue;
    }

    const orderedMatch = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (orderedMatch) {
      const leadingIndent = orderedMatch[1].replaceAll("\t", "  ").length;
      const depth = Math.floor(leadingIndent / 2);
      const parsedStart = Number.parseInt(orderedMatch[2], 10);
      const itemContent = orderedMatch[3] ?? "";
      const item: MarkdownListItem = {
        depth,
        listType: "ol",
        startNumber: Number.isFinite(parsedStart) ? parsedStart : 1,
        lines: [parseInlineMarkdownTokens(itemContent)],
      };
      const prevBlock = blocks[blocks.length - 1];
      if (
        prevBlock &&
        (prevBlock.type === "ordered-list" ||
          (prevBlock.type === "bullet-list" && depth > 0))
      ) {
        prevBlock.items.push(item);
      } else {
        blocks.push({
          type: "ordered-list",
          items: [item],
        });
      }
      continue;
    }

    const prevBlock = blocks[blocks.length - 1];
    if (
      prevBlock &&
      (prevBlock.type === "bullet-list" || prevBlock.type === "ordered-list") &&
      prevBlock.items.length > 0 &&
      line.trim().length > 0
    ) {
      const lastItem = prevBlock.items[prevBlock.items.length - 1];
      const indentMatch = line.match(/^(\s+)(.*)$/);
      if (indentMatch) {
        const leadingIndent = indentMatch[1].replaceAll("\t", "  ").length;
        if (leadingIndent >= (lastItem.depth + 1) * 2) {
          lastItem.lines.push(parseInlineMarkdownTokens(indentMatch[2]));
          continue;
        }
      }
    }

    blocks.push({
      type: "paragraph",
      tokens: parseInlineMarkdownTokens(line),
    });
  }

  return blocks;
}

function renderInlineTokensToHtml(tokens: InlineMarkdownToken[]): string {
  return tokens
    .map((token) => {
      switch (token.type) {
        case "bold-italic":
          return `<strong><em>${renderInlineTokensToHtml(token.children)}</em></strong>`;
        case "bold":
          return `<strong>${renderInlineTokensToHtml(token.children)}</strong>`;
        case "italic":
          return `<em>${renderInlineTokensToHtml(token.children)}</em>`;
        case "strike":
          return `<s>${renderInlineTokensToHtml(token.children)}</s>`;
        case "highlight":
          return `<mark>${renderInlineTokensToHtml(token.children)}</mark>`;
        case "code":
          return `<code>${escapeHtml(token.content)}</code>`;
        case "link": {
          const labelHtml = renderInlineTokensToHtml(token.children);
          if (!isSafeHttpUrl(token.href)) {
            return labelHtml;
          }
          const safeHref = escapeHtml(token.href);
          return `<a href="${safeHref}">${labelHtml}</a>`;
        }
        default:
          return escapeHtml(token.content);
      }
    })
    .join("");
}

function renderListItemLinesToHtml(lines: InlineMarkdownToken[][]): string {
  return lines
    .map((lineTokens) => renderInlineTokensToHtml(lineTokens))
    .join("<br>");
}

function openListTag(tag: "ul" | "ol", startNumber?: number): string {
  if (tag === "ol" && typeof startNumber === "number" && startNumber > 1) {
    return `<ol start="${startNumber}">`;
  }
  return `<${tag}>`;
}

function renderListItemsToHtml(
  items: MarkdownListItem[],
  rootTag: "ul" | "ol",
): string {
  if (items.length === 0) return "";
  const firstTag = items[0].listType ?? rootTag;
  const stack: Array<{ tag: "ul" | "ol"; rawDepth: number }> = [
    { tag: firstTag, rawDepth: items[0].depth },
  ];
  let html = openListTag(firstTag, items[0].startNumber);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const itemTag = item.listType ?? rootTag;
    const contentHtml = renderListItemLinesToHtml(item.lines);

    if (i === 0) {
      html += `<li><p>${contentHtml}</p>`;
      continue;
    }

    const top = stack[stack.length - 1];
    if (item.depth > top.rawDepth) {
      html += `${openListTag(itemTag, item.startNumber)}<li><p>${contentHtml}</p>`;
      stack.push({ tag: itemTag, rawDepth: item.depth });
      continue;
    }

    while (stack.length > 1 && stack[stack.length - 1].rawDepth > item.depth) {
      const closed = stack.pop() as { tag: "ul" | "ol"; rawDepth: number };
      html += `</li></${closed.tag}>`;
    }

    const currentTop = stack[stack.length - 1];
    if (currentTop.tag !== itemTag) {
      const closed = stack.pop() as { tag: "ul" | "ol"; rawDepth: number };
      html += `</li></${closed.tag}>${openListTag(itemTag, item.startNumber)}<li><p>${contentHtml}</p>`;
      stack.push({
        tag: itemTag,
        rawDepth: Math.min(currentTop.rawDepth, item.depth),
      });
    } else {
      html += `</li><li><p>${contentHtml}</p>`;
    }
  }

  while (stack.length > 0) {
    const closed = stack.pop() as { tag: "ul" | "ol"; rawDepth: number };
    html += `</li></${closed.tag}>`;
  }
  return html;
}

/**
 * Converte Markdown salvo na API em HTML semântico seguro para inicializar o editor WYSIWYG TipTap.
 */
export function markdownToEditorHtml(markdown: string): string {
  if (!markdown || !markdown.trim()) return "";

  const blocks = parseMarkdownBlocks(markdown);
  if (blocks.length === 0) return "";

  return blocks
    .map((block) => {
      if (block.type === "bullet-list") {
        return renderListItemsToHtml(block.items, "ul");
      }
      if (block.type === "ordered-list") {
        return renderListItemsToHtml(block.items, "ol");
      }
      const inlineHtml = renderInlineTokensToHtml(block.tokens);
      return `<p>${inlineHtml}</p>`;
    })
    .join("");
}

function inlineTokensToPlainText(tokens: InlineMarkdownToken[]): string {
  return tokens
    .map((token) => {
      switch (token.type) {
        case "text":
        case "code":
          return token.content;
        default:
          return inlineTokensToPlainText(token.children);
      }
    })
    .join("");
}

/**
 * Converte Markdown salvo na API em texto puro linearizado (sem sintaxe ou escapes)
 * para busca textual e geração de resumos em tooltips.
 */
export function markdownToPlainText(markdown?: string | null): string {
  if (!markdown || !markdown.trim()) return "";

  const blocks = parseMarkdownBlocks(markdown);
  const parts: string[] = [];

  for (const block of blocks) {
    if (block.type === "paragraph") {
      const text = inlineTokensToPlainText(block.tokens).trim();
      if (text) parts.push(text);
      continue;
    }

    const orderedCounterByDepth = new Map<number, number>();
    for (const item of block.items) {
      const itemText = item.lines
        .map((lineTokens) => inlineTokensToPlainText(lineTokens).trim())
        .filter(Boolean)
        .join(" ");
      if (!itemText) continue;

      if (item.listType === "ol") {
        const current = orderedCounterByDepth.get(item.depth);
        const nextNum =
          current !== undefined ? current + 1 : (item.startNumber ?? 1);
        orderedCounterByDepth.set(item.depth, nextNum);
        parts.push(`${nextNum}. ${itemText}`);
      } else {
        parts.push(`• ${itemText}`);
      }
    }
  }

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/**
 * Extrai um resumo em texto puro (sem sintaxe Markdown) para tooltips rápidos nos cards de tarefas.
 * Reutiliza o parser estrutural para preservar código inline literal e evitar falsos itálicos em listas `* `.
 */
export function markdownToPlainTextSnippet(
  markdown?: string | null,
  maxLength = 140,
): string {
  const cleaned = markdownToPlainText(markdown);
  if (!cleaned) return "";

  if (cleaned.length <= maxLength) {
    return cleaned;
  }
  return `${cleaned.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

function wrapWithWhitespacePreserved(
  text: string,
  wrapper: (inner: string) => string,
): string {
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match || !match[2]) return text;
  return `${match[1]}${wrapper(match[2])}${match[3]}`;
}

interface MarkdownEscapeContext {
  star: boolean;
  tilde: boolean;
  equal: boolean;
  tick: boolean;
  bracketLink: boolean;
}

function collectPlainEscapeContext(
  nodes: JSONContent[],
): MarkdownEscapeContext {
  let plainText = "";
  let hasBoldOrItalic = false;
  let hasStrike = false;
  let hasHighlight = false;
  let hasCode = false;

  const visit = (list: JSONContent[]) => {
    for (const node of list) {
      if (node.type === "text") {
        const marks = node.marks ?? [];
        const isCode = marks.some((m) => m.type === "code");
        if (isCode) {
          hasCode = true;
        } else {
          plainText += node.text ?? "";
          if (marks.some((m) => m.type === "bold" || m.type === "italic")) {
            hasBoldOrItalic = true;
          }
          if (marks.some((m) => m.type === "strike")) {
            hasStrike = true;
          }
          if (marks.some((m) => m.type === "highlight")) {
            hasHighlight = true;
          }
        }
      } else if (node.content) {
        visit(node.content);
      }
    }
  };

  visit(nodes);

  return {
    star: hasBoldOrItalic || plainText.split("*").length - 1 >= 2,
    tilde: hasStrike || (plainText.match(/~~/g) ?? []).length >= 2,
    equal: hasHighlight || (plainText.match(/==/g) ?? []).length >= 2,
    tick: hasCode || plainText.split("`").length - 1 >= 2,
    bracketLink: /\]\(https?:\/\//i.test(plainText),
  };
}

function escapePlainMarkdownText(
  rawText: string,
  context: MarkdownEscapeContext,
  options: { inLinkLabel?: boolean; escapeTrailingBackslash?: boolean } = {},
): string {
  if (!rawText) return "";

  let out = rawText
    .replace(/\\{2,}/g, (run) => run + run)
    .replace(/\\+(?=[*~=`[\]])/g, (run) => run + run);

  if (options.escapeTrailingBackslash) {
    out = out.replace(/\\+$/, (run) => run + run);
  }
  if (context.tick) {
    out = out.replaceAll("`", "\\`");
  }
  if (context.star) {
    out = out.replaceAll("*", "\\*");
  }
  if (context.tilde) {
    out = out.replace(/~~+/g, (run) => "\\~".repeat(run.length));
  }
  if (context.equal) {
    out = out.replace(/==+/g, (run) => "\\=".repeat(run.length));
  }
  if (options.inLinkLabel || context.bracketLink) {
    out = out.replaceAll("[", "\\[").replaceAll("]", "\\]");
  }
  return out;
}

function getSafeLinkHref(node: JSONContent): string | null {
  if (node.type !== "text") return null;
  const linkMark = (node.marks ?? []).find((m) => m.type === "link");
  const href =
    typeof linkMark?.attrs?.href === "string" ? linkMark.attrs.href : "";
  return href && isSafeHttpUrl(href) ? href : null;
}

function serializeFormattedTextNode(
  node: JSONContent,
  context: MarkdownEscapeContext,
  options: { inLinkLabel?: boolean; nextStartsWithMark?: boolean } = {},
): { text: string; hasOtherFormatting: boolean } {
  const rawText = node.text ?? "";
  if (!rawText) return { text: "", hasOtherFormatting: false };

  const marks = node.marks ?? [];
  const hasCode = marks.some((m) => m.type === "code");
  const hasHighlight = marks.some((m) => m.type === "highlight");
  const hasStrike = marks.some((m) => m.type === "strike");
  const hasItalic = marks.some((m) => m.type === "italic");
  const hasBold = marks.some((m) => m.type === "bold");
  const hasOtherFormatting =
    hasCode || hasHighlight || hasStrike || hasItalic || hasBold;

  let out = hasCode
    ? rawText
    : escapePlainMarkdownText(rawText, context, {
        inLinkLabel: options.inLinkLabel,
        escapeTrailingBackslash:
          hasOtherFormatting ||
          Boolean(options.inLinkLabel) ||
          Boolean(options.nextStartsWithMark),
      });

  if (hasCode) {
    out = wrapWithWhitespacePreserved(out, (inner) => `\`${inner}\``);
  }
  if (hasHighlight) {
    out = wrapWithWhitespacePreserved(out, (inner) => `==${inner}==`);
  }
  if (hasStrike) {
    out = wrapWithWhitespacePreserved(out, (inner) => `~~${inner}~~`);
  }
  if (hasItalic) {
    out = wrapWithWhitespacePreserved(out, (inner) => `*${inner}*`);
  }
  if (hasBold) {
    out = wrapWithWhitespacePreserved(out, (inner) => `**${inner}**`);
  }

  return { text: out, hasOtherFormatting };
}

function nodeStartsWithFormattingMark(node?: JSONContent): boolean {
  if (!node || node.type !== "text") return false;
  return (node.marks ?? []).some((m) => m.type !== "link");
}

function serializeInlineNodes(nodes?: JSONContent[]): string {
  if (!nodes || nodes.length === 0) return "";

  const escapeContext = collectPlainEscapeContext(nodes);
  const parts: string[] = [];

  for (let i = 0; i < nodes.length; ) {
    const node = nodes[i];
    if (node.type === "hardBreak") {
      parts.push("\n");
      i += 1;
      continue;
    }
    if (node.type !== "text") {
      parts.push(serializeInlineNodes(node.content));
      i += 1;
      continue;
    }

    const linkHref = getSafeLinkHref(node);
    if (linkHref) {
      let end = i + 1;
      while (end < nodes.length && getSafeLinkHref(nodes[end]) === linkHref) {
        end += 1;
      }

      const run = nodes.slice(i, end);
      let combinedRaw = "";
      let combinedSerialized = "";
      let anyOtherFormatting = false;

      for (let j = 0; j < run.length; j++) {
        const segment = run[j];
        combinedRaw += segment.text ?? "";
        const serialized = serializeFormattedTextNode(segment, escapeContext, {
          inLinkLabel: true,
          nextStartsWithMark:
            j + 1 < run.length
              ? nodeStartsWithFormattingMark(run[j + 1])
              : true,
        });
        combinedSerialized += serialized.text;
        if (serialized.hasOtherFormatting) {
          anyOtherFormatting = true;
        }
      }

      if (!combinedRaw) {
        i = end;
        continue;
      }

      if (combinedRaw.trim() === linkHref && !anyOtherFormatting) {
        parts.push(combinedRaw.replace(combinedRaw.trim(), linkHref));
      } else {
        parts.push(
          wrapWithWhitespacePreserved(
            combinedSerialized,
            (inner) => `[${inner}](${linkHref})`,
          ),
        );
      }

      i = end;
      continue;
    }

    const nextNode = nodes[i + 1];
    const nextHasLinkOrMark =
      Boolean(getSafeLinkHref(nextNode ?? { type: "" })) ||
      nodeStartsWithFormattingMark(nextNode);
    const { text } = serializeFormattedTextNode(node, escapeContext, {
      nextStartsWithMark: nextHasLinkOrMark,
    });
    parts.push(text);
    i += 1;
  }

  return parts.join("");
}

function hasVisibleText(node?: JSONContent | null): boolean {
  if (!node) return false;
  if (node.type === "text") {
    return Boolean(node.text && node.text.trim().length > 0);
  }
  return Boolean(node.content?.some((child) => hasVisibleText(child)));
}

function serializeList(
  node: JSONContent,
  depth = 0,
  ordered = false,
): string[] {
  const indent = "  ".repeat(depth);
  const lines: string[] = [];
  let itemNumber =
    ordered && typeof node.attrs?.start === "number" ? node.attrs.start : 1;

  for (const listItem of node.content ?? []) {
    if (listItem.type !== "listItem") continue;

    const marker = ordered ? `${itemNumber}.` : "-";
    const continuationIndent = `${indent}  `;
    const children = listItem.content ?? [];
    let wroteItemHeader = false;

    for (const child of children) {
      if (child.type === "bulletList") {
        if (!wroteItemHeader) {
          lines.push(`${indent}${marker} `);
          wroteItemHeader = true;
        }
        lines.push(...serializeList(child, depth + 1, false));
      } else if (child.type === "orderedList") {
        if (!wroteItemHeader) {
          lines.push(`${indent}${marker} `);
          wroteItemHeader = true;
        }
        lines.push(...serializeList(child, depth + 1, true));
      } else {
        const inlineText = serializeInlineNodes(child.content);
        const subLines = inlineText.split("\n");
        for (let i = 0; i < subLines.length; i++) {
          const part = subLines[i];
          if (!wroteItemHeader && i === 0) {
            lines.push(`${indent}${marker} ${part}`);
            wroteItemHeader = true;
          } else if (part) {
            lines.push(`${continuationIndent}${part}`);
          }
        }
      }
    }

    if (!wroteItemHeader) {
      lines.push(`${indent}${marker} `);
    }
    itemNumber += 1;
  }

  return lines;
}

/**
 * Converte o documento JSON do TipTap para o formato Markdown enxuto persistido no backend.
 */
export function tiptapJsonToMarkdown(
  doc: JSONContent | null | undefined,
): string {
  if (!doc || !hasVisibleText(doc)) {
    return "";
  }

  const lines: string[] = [];

  for (const block of doc.content ?? []) {
    if (block.type === "bulletList") {
      lines.push(...serializeList(block, 0, false));
    } else if (block.type === "orderedList") {
      lines.push(...serializeList(block, 0, true));
    } else if (block.type === "blockquote") {
      for (const child of block.content ?? []) {
        lines.push(serializeInlineNodes(child.content));
      }
    } else {
      lines.push(serializeInlineNodes(block.content));
    }
  }

  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  return lines.join("\n");
}
