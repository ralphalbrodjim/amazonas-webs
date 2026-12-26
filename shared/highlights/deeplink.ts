export type HighlightLink = {
  highlightId: string | null;
  doc: string | null;
};

export function readHighlightLink(search = typeof location === "undefined" ? "" : location.search, hash = typeof location === "undefined" ? "" : location.hash): HighlightLink {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const hashParams = new URLSearchParams(hash.startsWith("#") && hash.includes("=") ? hash.replace(/^#/, "") : "");
  const highlightId = params.get("highlight") || hashParams.get("highlight") || (hash.startsWith("#highlight=") ? decodeURIComponent(hash.slice("#highlight=".length)) : null);
  const doc = params.get("doc") || hashParams.get("doc");
  return { highlightId: highlightId || null, doc: doc || null };
}

export function amazonasBase(pathname = typeof location === "undefined" ? "/" : location.pathname): string {
  const marker = "/amazonas-webs/";
  const at = pathname.indexOf(marker);
  if (at >= 0) return pathname.slice(0, at) + marker;
  return "/";
}

export function appDocumentUrl(appFolder: string, query: Record<string, string>, hash = ""): string {
  const params = new URLSearchParams(query);
  const search = params.toString();
  return amazonasBase() + appFolder.replace(/^\/|\/$/g, "") + "/" + (search ? "?" + search : "") + hash;
}

export function flashHighlight(id: string) {
  const nodes = document.querySelectorAll("[data-highlight-id='" + CSS.escape(id) + "']");
  nodes.forEach((node) => {
    node.classList.add("hl-flash");
    window.setTimeout(() => node.classList.remove("hl-flash"), 1800);
  });
  const first = nodes[0] as HTMLElement | undefined;
  if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
}
