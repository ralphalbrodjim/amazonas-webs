import { bootPageHighlights, gymFallback } from "./highlights/boot";
import { readHighlightLink } from "./highlights/deeplink";
import { getHighlight } from "./highlights/api";
import { showMissingDocument } from "./highlights/engine";

bootPageHighlights(gymFallback(), ".cue, #mcue, .ex h3, .mbox p");

const params = new URLSearchParams(location.search);
if (params.get("tab") === "rut") {
  const button = document.getElementById("t-rut");
  button?.click();
}

const link = readHighlightLink();
if (link.highlightId) {
  void getHighlight(link.highlightId).then((loaded) => {
    if (!loaded.row) return;
    window.setTimeout(() => {
      const mark = document.querySelector("[data-highlight-id='" + CSS.escape(loaded.row!.id) + "']");
      if (!mark) showMissingDocument("El documento original ya no está disponible. El favorito y el comentario se conservan.");
    }, 800);
  });
}
