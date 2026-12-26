import { bootPageHighlights, inglesFallback } from "./highlights/boot";
import { readHighlightLink } from "./highlights/deeplink";
import { getHighlight } from "./highlights/api";
import { showMissingDocument } from "./highlights/engine";

bootPageHighlights(inglesFallback(), ".texto-lectura, .anexo, .unit-body, .pregunta, .enunciado, #curso-anexos, .biblia-marco");

const link = readHighlightLink();
if (link.highlightId) {
  void getHighlight(link.highlightId).then((loaded) => {
    if (!loaded.row) return;
    const hash = loaded.row.document_url.includes("#") ? loaded.row.document_url.slice(loaded.row.document_url.indexOf("#")) : "";
    if (hash && location.hash !== hash) location.hash = hash;
    window.setTimeout(() => {
      const mark = document.querySelector("[data-highlight-id='" + CSS.escape(loaded.row!.id) + "']");
      if (!mark) showMissingDocument("El documento original ya no está disponible. El favorito y el comentario se conservan.");
    }, 1200);
  });
}
