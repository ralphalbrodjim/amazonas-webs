import type { TextAnchor } from "./types";

const CONTEXT = 32;

export function normalizeQuote(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function buildAnchor(rootText: string, start: number, end: number, extra?: Partial<TextAnchor>): TextAnchor {
  const quote = rootText.slice(start, end);
  return {
    quote,
    prefix: rootText.slice(Math.max(0, start - CONTEXT), start),
    suffix: rootText.slice(end, Math.min(rootText.length, end + CONTEXT)),
    start,
    end,
    ...extra,
  };
}

export function locateAnchor(rootText: string, anchor: TextAnchor | null | undefined, fallbackQuote: string): { start: number; end: number } | null {
  const quote = (anchor?.quote || fallbackQuote || "").replace(/\u00a0/g, " ");
  if (!quote) return null;
  const haystack = rootText.replace(/\u00a0/g, " ");

  if (typeof anchor?.start === "number" && typeof anchor?.end === "number") {
    const slice = haystack.slice(anchor.start, anchor.end);
    if (slice === quote || normalizeQuote(slice) === normalizeQuote(quote)) {
      return { start: anchor.start, end: anchor.end };
    }
  }

  const prefix = anchor?.prefix ?? "";
  const suffix = anchor?.suffix ?? "";
  if (prefix || suffix) {
    const needle = prefix + quote + suffix;
    const at = haystack.indexOf(needle);
    if (at >= 0) return { start: at + prefix.length, end: at + prefix.length + quote.length };
  }

  const exact = haystack.indexOf(quote);
  if (exact >= 0) return { start: exact, end: exact + quote.length };

  const compactHay = haystack.replace(/\s+/g, " ");
  const compactQuote = quote.replace(/\s+/g, " ");
  const compactAt = compactHay.indexOf(compactQuote);
  if (compactAt < 0) return null;

  let seen = 0;
  let start = 0;
  for (let i = 0; i < haystack.length; i += 1) {
    const ch = haystack[i];
    const next = /\s/.test(ch) ? " " : ch;
    if (/\s/.test(ch) && haystack[i - 1] && /\s/.test(haystack[i - 1])) continue;
    if (seen === compactAt) { start = i; break; }
    if (next) seen += 1;
  }
  return { start, end: Math.min(haystack.length, start + quote.length) };
}

export function textOffset(root: Node, target: Node, offset: number): number {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let total = 0;
  let node = walker.nextNode();
  while (node) {
    if (node === target) return total + offset;
    total += node.textContent?.length ?? 0;
    node = walker.nextNode();
  }
  if (target === root) return Math.min(total, offset);
  return total;
}

export function rangeFromOffsets(root: Node, start: number, end: number): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let total = 0;
  let startNode: Text | null = null;
  let startOff = 0;
  let endNode: Text | null = null;
  let endOff = 0;
  let node = walker.nextNode() as Text | null;
  while (node) {
    const len = node.textContent?.length ?? 0;
    if (!startNode && total + len >= start) {
      startNode = node;
      startOff = Math.max(0, start - total);
    }
    if (total + len >= end) {
      endNode = node;
      endOff = Math.max(0, end - total);
      break;
    }
    total += len;
    node = walker.nextNode() as Text | null;
  }
  if (!startNode) return null;
  if (!endNode) {
    endNode = startNode;
    endOff = startNode.textContent?.length ?? 0;
  }
  const range = document.createRange();
  range.setStart(startNode, Math.min(startOff, startNode.textContent?.length ?? 0));
  range.setEnd(endNode, Math.min(endOff, endNode.textContent?.length ?? 0));
  return range;
}

export function selectionOffsets(root: HTMLElement, selection: Selection): { start: number; end: number; text: string } | null {
  if (selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const text = selection.toString();
  if (!text.trim()) return null;
  const start = textOffset(root, range.startContainer, range.startOffset);
  const end = textOffset(root, range.endContainer, range.endOffset);
  if (end <= start) return null;
  return { start, end, text: root.textContent?.slice(start, end) || text };
}
