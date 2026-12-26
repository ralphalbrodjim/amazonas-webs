export const HIGHLIGHT_COLORS = ["yellow", "green", "blue", "pink"] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

export type TextAnchor = {
  quote: string;
  prefix?: string;
  suffix?: string;
  start?: number;
  end?: number;
  selector?: string;
  page?: number;
};

export type HighlightDoc = {
  appId: string;
  appName: string;
  documentId: string;
  documentName: string;
  documentUrl: string;
  documentVersion?: string | null;
  pageNumber?: number | null;
};

export type GlobalHighlight = {
  id: string;
  user_id: string;
  app_id: string;
  app_name: string;
  document_id: string;
  document_name: string;
  document_version: string | null;
  document_url: string;
  highlighted_text: string;
  highlight_color: HighlightColor;
  personal_comment: string | null;
  page_number: number | null;
  text_anchor: TextAnchor | null;
  created_at: string;
  updated_at: string;
};

export type HighlightSession = {
  accessToken: string;
  refreshToken: string | null;
  userId: string;
  email: string | null;
  expiresAt: number | null;
};

export const APP_BADGES: Record<string, { label: string; mark: string; bg: string; fg: string }> = {
  warren: { label: "Warren", mark: "W", bg: "#3B82F6", fg: "#FFFFFF" },
  ingles: { label: "The Cambridge House", mark: "CH", bg: "#F5C542", fg: "#1A1A1A" },
  chef: { label: "Chef de Antracita", mark: "C", bg: "#22C55E", fg: "#FFFFFF" },
  semana: { label: "Mi Semana", mark: "S", bg: "#1F3B34", fg: "#FFFFFF" },
  ateneo: { label: "Ateneo", mark: "A", bg: "#DC2626", fg: "#FFFFFF" },
  gym: { label: "Rocky", mark: "R", bg: "#16A34A", fg: "#FFFFFF" },
  japon: { label: "Japón 2026", mark: "J", bg: "#DC2626", fg: "#FFFFFF" },
};

export function isHighlightColor(value: unknown): value is HighlightColor {
  return value === "yellow" || value === "green" || value === "blue" || value === "pink";
}

export function badgeFor(appId: string, appName: string) {
  return APP_BADGES[appId] ?? { label: appName, mark: (appName.trim()[0] || "?").toUpperCase(), bg: "#64748B", fg: "#FFFFFF" };
}
