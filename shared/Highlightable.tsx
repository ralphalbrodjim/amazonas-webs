import { useEffect, useRef, type ReactNode } from "react";
import { attachHighlighter } from "./highlights/engine";
import type { HighlightDoc } from "./highlights/types";

export function Highlightable(props: HighlightDoc & { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    return attachHighlighter({
      root,
      appId: props.appId,
      appName: props.appName,
      documentId: props.documentId,
      documentName: props.documentName,
      documentUrl: props.documentUrl,
      documentVersion: props.documentVersion,
      pageNumber: props.pageNumber,
    });
  }, [props.appId, props.appName, props.documentId, props.documentName, props.documentUrl, props.documentVersion, props.pageNumber]);
  return <div ref={ref} className={props.className} data-hl-doc={props.documentId}>{props.children}</div>;
}

export function MissingDocumentNotice(props: { show: boolean; text?: string }) {
  if (!props.show) return null;
  return <div className="hl-missing" role="status">{props.text ?? "El documento original ya no está disponible. El favorito y el comentario se conservan."}</div>;
}
