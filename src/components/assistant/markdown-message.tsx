"use client";

import React from "react";

export type MarkdownBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "hr" }
  | { type: "code"; language: string; code: string }
  | { type: "blockquote"; blocks: MarkdownBlock[] }
  | { type: "list"; ordered: boolean; start: number; items: MarkdownListItem[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "paragraph"; lines: string[] };

export interface MarkdownListItem {
  lines: string[];
  children: MarkdownBlock[];
}

/**
 * Strictly validates URLs before rendering clickable anchors.
 * Rejects javascript:, data:, vbscript:, file:, protocol-relative //, and control characters.
 */
export function sanitizeLinkUrl(rawUrl: string): string | null {
  const cleaned = rawUrl.trim().replace(/^<|>$/g, "").trim();
  if (!cleaned || /[\u0000-\u001F\u007F]/.test(cleaned)) {
    return null;
  }

  const normalizedNoSpace = cleaned.replace(/\s+/g, "").toLowerCase();
  if (
    normalizedNoSpace.startsWith("javascript:") ||
    normalizedNoSpace.startsWith("vbscript:") ||
    normalizedNoSpace.startsWith("data:") ||
    normalizedNoSpace.startsWith("file:") ||
    normalizedNoSpace.startsWith("blob:")
  ) {
    return null;
  }

  if (/^\/(?:[^/\\]|$)/.test(cleaned)) {
    return cleaned;
  }

  if (/^tel:\+?[0-9][0-9\-\s()]{1,20}$/i.test(cleaned)) {
    return cleaned;
  }

  if (/^mailto:[^\s<>"{}|\\^`]+@[^\s<>"{}|\\^`]+\.[^\s<>"{}|\\^`]+$/i.test(cleaned)) {
    return cleaned;
  }

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      return null;
    }
  }

  return null;
}

const HEADING_RE = /^\s*(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/;
const HR_RE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const FENCE_RE = /^\s*(`{3,}|~{3,})(.*)$/;
const BLOCKQUOTE_RE = /^\s*>\s?(.*)$/;
const UNORDERED_LIST_RE = /^([ \t]*)(?:[-*+\u2022])\s+(.*)$/;
const ORDERED_LIST_RE = /^([ \t]*)(\d{1,3})\.\s+(.*)$/;
const TABLE_SEP_RE = /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/;

function getIndentWidth(indentStr: string): number {
  let width = 0;
  for (const ch of indentStr) {
    width += ch === "\t" ? 2 : 1;
  }
  return width;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

function isBlockStarter(lines: string[], index: number): boolean {
  const line = lines[index];
  if (!line || !line.trim()) return false;
  if (FENCE_RE.test(line)) return true;
  if (HEADING_RE.test(line)) return true;
  if (HR_RE.test(line)) return true;
  if (BLOCKQUOTE_RE.test(line)) return true;
  if (UNORDERED_LIST_RE.test(line) || ORDERED_LIST_RE.test(line)) return true;
  if (line.includes("|") && index + 1 < lines.length && TABLE_SEP_RE.test(lines[index + 1])) {
    return true;
  }
  return false;
}

function matchListLine(line: string) {
  const u = line.match(UNORDERED_LIST_RE);
  if (u) {
    return {
      ordered: false,
      indent: getIndentWidth(u[1]),
      start: 1,
      content: u[2],
    };
  }
  const o = line.match(ORDERED_LIST_RE);
  if (o) {
    return {
      ordered: true,
      indent: getIndentWidth(o[1]),
      start: Math.max(1, parseInt(o[2], 10) || 1),
      content: o[3],
    };
  }
  return null;
}

function parseListBlock(
  lines: string[],
  startIndex: number
): { block: Extract<MarkdownBlock, { type: "list" }>; nextIndex: number } {
  const first = matchListLine(lines[startIndex])!;
  const baseIndent = first.indent;
  const ordered = first.ordered;
  const start = first.start;
  const items: MarkdownListItem[] = [];
  let i = startIndex;

  while (i < lines.length) {
    const matched = matchListLine(lines[i]);
    if (!matched || matched.indent < baseIndent) break;
    if (matched.indent === baseIndent && matched.ordered !== ordered) break;

    // Top-level item at this list's indentation
    if (matched.indent === baseIndent) {
      const currentItem: MarkdownListItem = {
        lines: [matched.content],
        children: [],
      };
      i++;

      while (i < lines.length) {
        const line = lines[i];

        if (!line.trim()) {
          // Look ahead past consecutive blank lines to keep loose lists intact
          let peek = i;
          while (peek < lines.length && !lines[peek].trim()) peek++;
          if (peek >= lines.length) {
            i = peek;
            break;
          }
          const nextMatch = matchListLine(lines[peek]);
          if (nextMatch && nextMatch.indent === baseIndent && nextMatch.ordered === ordered) {
            i = peek;
            break;
          }
          if (nextMatch && nextMatch.indent > baseIndent) {
            i = peek;
            continue;
          }
          i = peek;
          break;
        }

        const nestedMatch = matchListLine(line);
        if (nestedMatch) {
          if (nestedMatch.indent > baseIndent) {
            const nested = parseListBlock(lines, i);
            currentItem.children.push(nested.block);
            i = nested.nextIndex;
            continue;
          }
          // Sibling item or outer item
          break;
        }

        // Stop continuation if an explicit outer block starts (unindented heading/fence/hr/etc.)
        if (isBlockStarter(lines, i) && getIndentWidth(line.match(/^([ \t]*)/)?.[1] || "") <= baseIndent) {
          break;
        }

        currentItem.lines.push(line.trim());
        i++;
      }

      items.push(currentItem);
      continue;
    }

    break;
  }

  return {
    block: { type: "list", ordered, start, items },
    nextIndex: i,
  };
}

export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const normalized = (markdown || "").replace(/\r\n?/g, "\n");
  const lines = normalized.split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    // 1. Fenced code blocks
    const fenceMatch = line.match(FENCE_RE);
    if (fenceMatch) {
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const language = (fenceMatch[2] || "").trim().split(/\s+/)[0] || "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length) {
        const closeLine = lines[i];
        const closeMatch = closeLine.match(/^\s*(`{3,}|~{3,})\s*$/);
        if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
          i++;
          break;
        }
        codeLines.push(closeLine);
        i++;
      }
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // 2. Headings (# to ######)
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 3. Horizontal rule
    if (HR_RE.test(line)) {
      blocks.push({ type: "hr" });
      i++;
      continue;
    }

    // 4. Blockquote
    if (BLOCKQUOTE_RE.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const qm = lines[i].match(BLOCKQUOTE_RE);
        if (!qm) break;
        quoteLines.push(qm[1]);
        i++;
      }
      blocks.push({
        type: "blockquote",
        blocks: parseMarkdownBlocks(quoteLines.join("\n")),
      });
      continue;
    }

    // 5. GFM Pipe Table
    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1])) {
      const headers = splitTableRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // 6. Ordered & Unordered Lists (supports nested items)
    if (UNORDERED_LIST_RE.test(line) || ORDERED_LIST_RE.test(line)) {
      const listRes = parseListBlock(lines, i);
      blocks.push(listRes.block);
      i = listRes.nextIndex;
      continue;
    }

    // 7. Paragraph
    const paraLines: string[] = [];
    while (i < lines.length && lines[i].trim()) {
      if (paraLines.length > 0 && isBlockStarter(lines, i)) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", lines: paraLines });
    }
  }

  return blocks;
}

const INLINE_TOKEN_RE =
  /(`[^`\n]+`)|(\[[^\]\n]+\]\((?:[^\s()]+|\([^\s()]*\))+\))|(https?:\/\/[^\s<>"']+)|(\*\*\*[^*\n]+\*\*\*)|(\*\*[^*\n]+\*\*)|(~~[^~\n]+~~)|(\*(?!\s)[^*\n]*?(?<!\s)\*)|((?:^|[^a-zA-Z0-9_])_[^_\n]+?_(?![a-zA-Z0-9_]))/;

function trimBareUrlTrailingPunct(url: string): { cleanUrl: string; trailing: string } {
  let clean = url;
  let trailing = "";
  while (clean.length > 0 && /[.,;:!?)]$/.test(clean)) {
    const last = clean[clean.length - 1];
    if (last === ")") {
      const opens = (clean.match(/\(/g) || []).length;
      const closes = (clean.match(/\)/g) || []).length;
      if (closes <= opens) break;
    }
    trailing = last + trailing;
    clean = clean.slice(0, -1);
  }
  return { cleanUrl: clean, trailing };
}

export function renderInlineMarkdown(text: string, keyPrefix = "md", depth = 0): React.ReactNode {
  if (!text) return null;
  if (depth > 4) return text;

  const nodes: React.ReactNode[] = [];
  let remaining = text;
  let tokenIdx = 0;

  while (remaining.length > 0) {
    const match = INLINE_TOKEN_RE.exec(remaining);
    if (!match || match.index === undefined) {
      nodes.push(remaining);
      break;
    }

    if (match.index > 0) {
      nodes.push(remaining.slice(0, match.index));
    }

    const full = match[0];
    const k = `${keyPrefix}-${tokenIdx++}`;

    if (match[1]) {
      // Inline code: raw monospace text inside safe <code>
      nodes.push(
        <code
          key={k}
          className="px-1.5 py-0.5 rounded-md bg-[#160d2e] border border-purple-500/35 font-mono text-[0.86em] text-purple-200 [overflow-wrap:anywhere]"
        >
          {full.slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      // [label](url) link
      const splitIdx = full.indexOf("](");
      const label = full.slice(1, splitIdx);
      const rawHref = full.slice(splitIdx + 2, -1);
      const safeHref = sanitizeLinkUrl(rawHref);
      if (safeHref) {
        const isExternal = /^https?:\/\//i.test(safeHref);
        nodes.push(
          <a
            key={k}
            href={safeHref}
            {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="text-purple-300 underline decoration-purple-400/60 underline-offset-2 hover:text-white hover:decoration-purple-300 [overflow-wrap:anywhere] transition-colors"
          >
            {renderInlineMarkdown(label, `${k}-lbl`, depth + 1)}
          </a>
        );
      } else {
        nodes.push(
          <span key={k} className="text-purple-200/85">
            {renderInlineMarkdown(label, `${k}-unsafe`, depth + 1)}
          </span>
        );
      }
    } else if (match[3]) {
      // Bare URL auto-link
      const { cleanUrl, trailing } = trimBareUrlTrailingPunct(full);
      const safeHref = sanitizeLinkUrl(cleanUrl);
      if (safeHref) {
        nodes.push(
          <a
            key={k}
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-purple-300 underline decoration-purple-400/60 underline-offset-2 hover:text-white hover:decoration-purple-300 [overflow-wrap:anywhere] transition-colors"
          >
            {cleanUrl}
          </a>
        );
      } else {
        nodes.push(cleanUrl);
      }
      if (trailing) {
        nodes.push(trailing);
      }
    } else if (match[4]) {
      // ***bold italic***
      nodes.push(
        <strong key={k} className="font-semibold text-white">
          <em className="italic text-purple-100">
            {renderInlineMarkdown(full.slice(3, -3), `${k}-bi`, depth + 1)}
          </em>
        </strong>
      );
    } else if (match[5]) {
      // **bold**
      nodes.push(
        <strong key={k} className="font-semibold text-white">
          {renderInlineMarkdown(full.slice(2, -2), `${k}-b`, depth + 1)}
        </strong>
      );
    } else if (match[6]) {
      // ~~strikethrough~~
      nodes.push(
        <del key={k} className="line-through text-purple-300/65">
          {renderInlineMarkdown(full.slice(2, -2), `${k}-s`, depth + 1)}
        </del>
      );
    } else if (match[7]) {
      // *italic*
      nodes.push(
        <em key={k} className="italic text-purple-100">
          {renderInlineMarkdown(full.slice(1, -1), `${k}-i`, depth + 1)}
        </em>
      );
    } else if (match[8]) {
      // _italic_ with possible leading boundary char
      const startsWithUnderscore = full.startsWith("_");
      const leadingChar = startsWithUnderscore ? "" : full[0];
      const inner = startsWithUnderscore ? full.slice(1, -1) : full.slice(2, -1);
      if (leadingChar) nodes.push(leadingChar);
      nodes.push(
        <em key={k} className="italic text-purple-100">
          {renderInlineMarkdown(inner, `${k}-u`, depth + 1)}
        </em>
      );
    } else {
      nodes.push(full);
    }

    remaining = remaining.slice(match.index + full.length);
  }

  return nodes;
}

function renderLinesWithBreaks(lines: string[], keyPrefix: string): React.ReactNode {
  return lines.map((ln, idx) => (
    <React.Fragment key={`${keyPrefix}-l-${idx}`}>
      {idx > 0 && <br />}
      {renderInlineMarkdown(ln, `${keyPrefix}-i-${idx}`)}
    </React.Fragment>
  ));
}

function renderBlock(block: MarkdownBlock, keyPrefix: string, nestLevel = 0): React.ReactNode {
  switch (block.type) {
    case "heading": {
      if (block.level === 1) {
        return (
          <h1
            key={keyPrefix}
            className="text-base sm:text-lg font-bold text-white tracking-tight mt-4 mb-2 first:mt-0"
          >
            {renderInlineMarkdown(block.text, keyPrefix)}
          </h1>
        );
      }
      if (block.level === 2) {
        return (
          <h2
            key={keyPrefix}
            className="text-[15px] sm:text-base font-bold text-white tracking-tight mt-3.5 mb-2 first:mt-0 pb-1 border-b border-purple-500/20"
          >
            {renderInlineMarkdown(block.text, keyPrefix)}
          </h2>
        );
      }
      if (block.level === 3) {
        return (
          <h3
            key={keyPrefix}
            className="text-sm sm:text-[15px] font-semibold text-purple-100 mt-3 mb-1.5 first:mt-0"
          >
            {renderInlineMarkdown(block.text, keyPrefix)}
          </h3>
        );
      }
      return (
        <h4
          key={keyPrefix}
          className="text-xs sm:text-sm font-semibold uppercase tracking-wide text-purple-200 mt-2.5 mb-1 first:mt-0"
        >
          {renderInlineMarkdown(block.text, keyPrefix)}
        </h4>
      );
    }

    case "hr":
      return <hr key={keyPrefix} className="my-3 border-purple-500/25" />;

    case "code":
      return (
        <div
          key={keyPrefix}
          className="my-2.5 w-full max-w-full rounded-xl border border-purple-500/30 bg-[#070312]/90 overflow-hidden"
        >
          {block.language && (
            <div className="px-3 py-1 border-b border-purple-500/20 bg-[#0f0822] text-[10px] font-mono uppercase tracking-wider text-purple-300/80">
              {block.language}
            </div>
          )}
          <pre className="p-3 overflow-x-auto max-w-full text-xs sm:text-[13px] font-mono text-purple-100 leading-relaxed">
            <code>{block.code}</code>
          </pre>
        </div>
      );

    case "blockquote":
      return (
        <blockquote
          key={keyPrefix}
          className="my-2.5 pl-3 sm:pl-3.5 border-l-2 border-purple-400/65 bg-purple-950/25 py-1.5 pr-3 rounded-r-xl text-purple-100/90 space-y-1.5"
        >
          {block.blocks.map((child, idx) => renderBlock(child, `${keyPrefix}-q-${idx}`, nestLevel + 1))}
        </blockquote>
      );

    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      const marginCls = nestLevel > 0 ? "mt-1.5 mb-0.5 space-y-1" : "my-2 space-y-1.5";
      const listStyleCls = block.ordered
        ? nestLevel > 0
          ? "list-[lower-alpha] pl-5 marker:text-purple-300/85"
          : "list-decimal pl-5 marker:text-purple-300 marker:font-semibold"
        : nestLevel > 0
        ? "list-[circle] pl-5 marker:text-purple-300/80"
        : "list-disc pl-5 marker:text-purple-400";

      return (
        <ListTag
          key={keyPrefix}
          start={block.ordered && block.start !== 1 ? block.start : undefined}
          className={`${listStyleCls} ${marginCls} min-w-0`}
        >
          {block.items.map((item, idx) => (
            <li key={`${keyPrefix}-li-${idx}`} className="leading-relaxed text-purple-50/95 pl-0.5 break-words">
              <div>{renderLinesWithBreaks(item.lines, `${keyPrefix}-li-${idx}`)}</div>
              {item.children.map((child, cIdx) =>
                renderBlock(child, `${keyPrefix}-li-${idx}-c-${cIdx}`, nestLevel + 1)
              )}
            </li>
          ))}
        </ListTag>
      );
    }

    case "table":
      return (
        <div
          key={keyPrefix}
          className="my-2.5 w-full max-w-full overflow-x-auto rounded-xl border border-purple-500/25 bg-[#090514]/80"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
            <thead className="bg-purple-950/45 border-b border-purple-500/25">
              <tr>
                {block.headers.map((h, idx) => (
                  <th key={`${keyPrefix}-th-${idx}`} className="px-3 py-2 font-semibold text-white">
                    {renderInlineMarkdown(h, `${keyPrefix}-th-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-purple-500/15">
              {block.rows.map((row, rIdx) => (
                <tr key={`${keyPrefix}-tr-${rIdx}`}>
                  {row.map((cell, cIdx) => (
                    <td key={`${keyPrefix}-td-${rIdx}-${cIdx}`} className="px-3 py-2 text-purple-100/90 align-top">
                      {renderInlineMarkdown(cell, `${keyPrefix}-td-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case "paragraph":
    default:
      return (
        <p key={keyPrefix} className="my-2 first:mt-0 last:mb-0 leading-relaxed text-purple-50/95 break-words">
          {renderLinesWithBreaks(block.lines, keyPrefix)}
        </p>
      );
  }
}

export function MarkdownMessage({ content }: { content: string }) {
  const blocks = React.useMemo(() => parseMarkdownBlocks(content), [content]);

  return (
    <div className="min-w-0 w-full space-y-1.5 text-[13px] sm:text-sm leading-relaxed text-purple-50/95 [overflow-wrap:anywhere]">
      {blocks.map((block, idx) => renderBlock(block, `blk-${idx}`, 0))}
    </div>
  );
}
