import { attachHighlighter } from "./engine";
import type { HighlightDoc } from "./types";

type PdfJs = {
  getDocument: (src: string) => { promise: Promise<PdfDoc> };
  GlobalWorkerOptions: { workerSrc: string };
};
type PdfDoc = { numPages: number; getPage: (n: number) => Promise<PdfPage> };
type PdfPage = {
  getViewport: (opts: { scale: number }) => { width: number; height: number };
  render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }) => { promise: Promise<void> };
  getTextContent: () => Promise<{ items: { str: string; transform: number[]; width: number; height: number }[] }>;
};

const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs";
const WORKER = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";

export function isDriveUrl(url: string): boolean {
  return /drive\.google\.com|docs\.google\.com/i.test(url);
}

export function isPdfUrl(url: string): boolean {
  return /\.pdf($|\?)/i.test(url);
}

async function loadPdfJs(): Promise<PdfJs> {
  const mod = await import(/* @vite-ignore */ PDFJS) as PdfJs;
  mod.GlobalWorkerOptions.workerSrc = WORKER;
  return mod;
}

export async function renderPdfDocument(host: HTMLElement, url: string, doc: HighlightDoc): Promise<() => void> {
  host.innerHTML = "<p>Cargando PDF…</p>";
  if (isDriveUrl(url)) {
    host.innerHTML = '<p>Este PDF está en Google Drive. Ábrelo en Drive; el visor embebido no puede leer el texto de un enlace externo.</p><p><a href="' + url.replace(/"/g, "") + '" target="_blank" rel="noopener noreferrer">Abrir en Drive</a></p>';
    return () => { host.innerHTML = ""; };
  }
  try {
    const pdfjs = await loadPdfJs();
    const pdf = await pdfjs.getDocument(url).promise;
    host.innerHTML = "";
    host.classList.add("hl-pdf");
    const detachers: Array<() => void> = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const viewport = page.getViewport({ scale: 1.25 });
      const wrap = document.createElement("div");
      wrap.className = "hl-pdf-page";
      wrap.dataset.page = String(n);
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      wrap.appendChild(canvas);
      const textLayer = document.createElement("div");
      textLayer.className = "hl-pdf-text hl-root";
      wrap.appendChild(textLayer);
      host.appendChild(wrap);
      await page.render({ canvasContext: ctx, viewport }).promise;
      const content = await page.getTextContent();
      for (const item of content.items) {
        const span = document.createElement("span");
        span.textContent = item.str;
        const tx = item.transform[4] * 1.25;
        const ty = viewport.height - item.transform[5] * 1.25;
        span.style.left = tx + "px";
        span.style.top = ty - (item.height || 12) * 1.25 + "px";
        span.style.fontSize = Math.max(8, (item.height || 12) * 1.25) + "px";
        textLayer.appendChild(span);
      }
      detachers.push(attachHighlighter({ ...doc, root: textLayer, pageNumber: n, documentUrl: doc.documentUrl }));
    }
    return () => { detachers.forEach((fn) => fn()); host.innerHTML = ""; };
  } catch {
    host.innerHTML = '<p>No se pudo abrir el PDF dentro de la app.</p><p><a href="' + url.replace(/"/g, "") + '" target="_blank" rel="noopener noreferrer">Abrir el archivo</a></p>';
    return () => { host.innerHTML = ""; };
  }
}
