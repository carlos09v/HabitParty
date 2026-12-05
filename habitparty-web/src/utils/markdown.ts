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
  lines: InlineMarkdownToken[][];
}

export type MarkdownBlock =
  | { type: "paragraph"; tokens: InlineMarkdownToken[] }
  | { type: "bullet-list"; items: MarkdownListItem[] }
  | { type: "ordered-list"; items: MarkdownListItem[] };

const INLINE_TOKEN_REGEX =
  /(`([^`]+)`)|(\[([^\]]+)\]\((https?:\/\/(?:[^\s()]+|\([^\s()]*\))+)\))|(https?:\/\/[^\s<]+)|(\*\*\*((?:(?!\*\*\*).)+)\*\*\*)|(\*\*((?:(?!\*\*).)+)\*\*)|(~~((?:(?!~~).)+)~~)|(==((?:(?!==).)+)==)|(\*([^*]+)\*)/g;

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
        type: "code",
        content: match[2],
      });
    } else if (match[3]) {
      tokens.push({
        type: "link",
        children: parseInlineMarkdownTokens(match[4], depth + 1),
        href: match[5],
      });
    } else if (match[6]) {
      const { cleanUrl, trailingPunct } = splitBareUrlTrailingPunctuation(
        match[6],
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
    } else if (match[7]) {
      tokens.push({
        type: "bold-italic",
        children: parseInlineMarkdownTokens(match[8], depth + 1),
      });
    } else if (match[9]) {
      tokens.push({
        type: "bold",
        children: parseInlineMarkdownTokens(match[10], depth + 1),
      });
    } else if (match[11]) {
      tokens.push({
        type: "strike",
        children: parseInlineMarkdownTokens(match[12], depth + 1),
      });
    } else if (match[13]) {
      tokens.push({
        type: "highlight",
        children: parseInlineMarkdownTokens(match[14], depth + 1),
      });
    } else if (match[15]) {
      tokens.push({
        type: "italic",
        children: parseInlineMarkdownTokens(match[16], depth + 1),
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

    const orderedMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
    if (orderedMatch) {
      const leadingIndent = orderedMatch[1].replaceAll("\t", "  ").length;
      const depth = Math.floor(leadingIndent / 2);
      const itemContent = orderedMatch[2] ?? "";
      const item: MarkdownListItem = {
        depth,
        listType: "ol",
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

function renderListItemsToHtml(
  items: MarkdownListItem[],
  rootTag: "ul" | "ol",
): string {
  if (items.length === 0) return "";
  const firstTag = items[0].listType ?? rootTag;
  const tagStack: ("ul" | "ol")[] = [firstTag];
  let html = `<${firstTag}>`;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const itemTag = item.listType ?? rootTag;
    const contentHtml = renderListItemLinesToHtml(item.lines);

    if (i === 0) {
      html += `<li><p>${contentHtml}</p>`;
      continue;
    }

    const currentDepth = tagStack.length - 1;
    // Limita salto de profundidade a no máximo +1 nível por item para manter HTML válido no ProseMirror
    const targetDepth = Math.min(item.depth, currentDepth + 1);

    if (targetDepth > currentDepth) {
      html += `<${itemTag}><li><p>${contentHtml}</p>`;
      tagStack.push(itemTag);
    } else {
      while (tagStack.length - 1 > targetDepth) {
        const closedTag = tagStack.pop() as "ul" | "ol";
        html += `</li></${closedTag}>`;
      }
      if (tagStack[tagStack.length - 1] !== itemTag) {
        const closedTag = tagStack.pop() as "ul" | "ol";
        html += `</li></${closedTag}><${itemTag}><li><p>${contentHtml}</p>`;
        tagStack.push(itemTag);
      } else {
        html += `</li><li><p>${contentHtml}</p>`;
      }
    }
  }

  while (tagStack.length > 0) {
    const closedTag = tagStack.pop() as "ul" | "ol";
    html += `</li></${closedTag}>`;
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
 * Extrai um resumo em texto puro (sem sintaxe Markdown) para tooltips rápidos nos cards de tarefas.
 * Reutiliza o parser estrutural para preservar código inline literal e evitar falsos itálicos em listas `* `.
 */
export function markdownToPlainTextSnippet(
  markdown?: string | null,
  maxLength = 140,
): string {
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
        const nextNum = (orderedCounterByDepth.get(item.depth) ?? 0) + 1;
        orderedCounterByDepth.set(item.depth, nextNum);
        parts.push(`${nextNum}. ${itemText}`);
      } else {
        parts.push(`• ${itemText}`);
      }
    }
  }

  const cleaned = parts.join(" ").replace(/\s+/g, " ").trim();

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

function serializeInlineNodes(nodes?: JSONContent[]): string {
  if (!nodes || nodes.length === 0) return "";

  return nodes
    .map((node) => {
      if (node.type === "hardBreak") {
        return "\n";
      }
      if (node.type !== "text") {
        return serializeInlineNodes(node.content);
      }

      const rawText = node.text ?? "";
      if (!rawText) return "";

      const marks = node.marks ?? [];
      if (marks.length === 0) return rawText;

      const hasCode = marks.some((m) => m.type === "code");
      const hasHighlight = marks.some((m) => m.type === "highlight");
      const hasStrike = marks.some((m) => m.type === "strike");
      const hasItalic = marks.some((m) => m.type === "italic");
      const hasBold = marks.some((m) => m.type === "bold");
      const linkMark = marks.find((m) => m.type === "link");
      const hasOtherFormatting =
        hasCode || hasHighlight || hasStrike || hasItalic || hasBold;

      let out = rawText;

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

      const href =
        typeof linkMark?.attrs?.href === "string" ? linkMark.attrs.href : "";
      if (href && isSafeHttpUrl(href)) {
        if (out.trim() === href && !hasOtherFormatting) {
          out = out.replace(out.trim(), href);
        } else {
          out = `[${out}](${href})`;
        }
      }

      return out;
    })
    .join("");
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
