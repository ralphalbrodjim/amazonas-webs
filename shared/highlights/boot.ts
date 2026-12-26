import { attachHighlighter } from "./engine";
import { readHighlightLink } from "./deeplink";
import { getHighlight } from "./api";
import { appDocumentUrl } from "./deeplink";
import { isPdfUrl, renderPdfDocument } from "./pdf";
import type { HighlightDoc } from "./types";

type Target = HighlightDoc & { selector: string };

function closestDoc(el: Element, fallback: HighlightDoc): HighlightDoc {
  const host = el.closest("[data-hl-doc]") as HTMLElement | null;
  if (!host) return fallback;
  return {
    appId: host.dataset.hlApp || fallback.appId,
    appName: host.dataset.hlAppName || fallback.appName,
    documentId: host.dataset.hlDoc || fallback.documentId,
    documentName: host.dataset.hlName || fallback.documentName,
    documentUrl: host.dataset.hlUrl || fallback.documentUrl,
  };
}

function derivedDoc(root: HTMLElement, fallback: HighlightDoc, index: number): HighlightDoc {
  const marked = closestDoc(root, fallback);
  if (root.dataset.hlDoc) return marked;
  const heading = root.closest("article, section, .card, details, .pregunta, .anexo, .ex")?.querySelector("h1, h2, h3, b, .unit-name");
  const title = (heading?.textContent || fallback.documentName).trim().slice(0, 120);
  const hash = location.hash || "";
  const id = fallback.appId + ":" + (hash || location.pathname) + ":" + (root.className || "texto") + ":" + index;
  return {
    ...fallback,
    documentId: id,
    documentName: title || fallback.documentName,
    documentUrl: fallback.documentUrl.split("?")[0] + location.search + hash,
  };
}

export function bootPageHighlights(fallback: HighlightDoc, selector: string) {
  const seen = new WeakSet<HTMLElement>();
  const scan = () => {
    document.querySelectorAll(selector).forEach((node, index) => {
      const root = node as HTMLElement;
      if (seen.has(root) || !root.textContent?.trim()) return;
      seen.add(root);
      const doc = derivedDoc(root, fallback, index);
      attachHighlighter({ ...doc, root });
    });
    document.querySelectorAll("a[href]").forEach((link) => {
      const href = (link as HTMLAnchorElement).href;
      if (!isPdfUrl(href) || link.getAttribute("data-hl-pdf") === "1") return;
      link.setAttribute("data-hl-pdf", "1");
      link.addEventListener("click", (event) => {
        if ((event as MouseEvent).metaKey || (event as MouseEvent).ctrlKey) return;
        event.preventDefault();
        let host = document.getElementById("hl-pdf-host");
        if (!host) {
          host = document.createElement("div");
          host.id = "hl-pdf-host";
          host.style.cssText = "position:fixed;inset:0;z-index:99990;background:#0b1220;overflow:auto;padding:16px;";
          const close = document.createElement("button");
          close.textContent = "← Cerrar PDF";
          close.style.cssText = "margin-bottom:12px;padding:10px 14px;border:0;border-radius:10px;font-weight:800;";
          close.onclick = () => host?.remove();
          host.appendChild(close);
          const body = document.createElement("div");
          body.id = "hl-pdf-body";
          host.appendChild(body);
          document.body.appendChild(host);
        }
        const body = document.getElementById("hl-pdf-body");
        if (!body) return;
        void renderPdfDocument(body, href, {
          ...fallback,
          documentId: "pdf:" + href,
          documentName: (link.textContent || "PDF").trim() || "PDF",
          documentUrl: href,
        });
      });
    });
  };
  scan();
  const observer = new MutationObserver(() => scan());
  observer.observe(document.documentElement, { childList: true, subtree: true });
  void openLinkedHighlight(fallback);
  return () => observer.disconnect();
}

async function openLinkedHighlight(fallback: HighlightDoc) {
  const link = readHighlightLink();
  if (!link.highlightId) return;
  const loaded = await getHighlight(link.highlightId);
  if (!loaded.row) return;
  if (loaded.row.document_id && loaded.row.document_id !== fallback.documentId) {
    const url = loaded.row.document_url;
    if (url && !location.href.includes(loaded.row.document_id) && link.doc !== loaded.row.document_id) {
      // Each app handles its own document opening; this only flashes when already visible.
    }
  }
}

export function inglesFallback(): HighlightDoc {
  return {
    appId: "ingles",
    appName: "The Cambridge House",
    documentId: "ingles:pagina",
    documentName: document.title || "The Cambridge House",
    documentUrl: appDocumentUrl("ingles", {}),
  };
}

export function gymFallback(): HighlightDoc {
  return {
    appId: "gym",
    appName: "Rocky",
    documentId: "gym:rutina",
    documentName: "Rutina de hoy",
    documentUrl: appDocumentUrl("gym", {}),
  };
}

export type { Target };
