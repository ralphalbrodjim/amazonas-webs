export type EstadoTema = "pendiente" | "en_preparacion" | "informe_listo";
export type AutorTema = "alberto" | "ateneo" | "warren";

export type SeccionInforme = { titulo: string; texto: string };
export type FotoInforme = { url: string; pie: string; fuente: string };
export type EnlaceInforme = { titulo: string; url: string };
export type LibroInforme = { titulo: string; autor: string; anio: number | null; enlace: string };
export type ObraInforme = { titulo: string; anio: number | null; director: string; enlace: string };

export type InformeTema = {
  titulo: string;
  fecha: string;
  resumen: string;
  secciones: SeccionInforme[];
  fotos: FotoInforme[];
  enlaces: EnlaceInforme[];
  libros: LibroInforme[];
  peliculas: ObraInforme[];
  documentales: ObraInforme[];
  fuentes: string[];
};

export type Tema = {
  id: string;
  sort: number;
  titulo: string;
  estado: EstadoTema;
  added_by: AutorTema;
  fecha_deseada: string | null;
  informe: InformeTema | null;
  created_at: string;
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function autorTema(value: unknown): AutorTema {
  if (value === "ateneo" || value === "warren") return value;
  return "alberto";
}

export function estadoTema(value: unknown): EstadoTema {
  if (value === "en_preparacion" || value === "informe_listo") return value;
  return "pendiente";
}

export function etiquetaEstado(estado: EstadoTema): string {
  if (estado === "en_preparacion") return "En preparación";
  if (estado === "informe_listo") return "Informe listo";
  return "Pendiente";
}

export function etiquetaFecha(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Sin fecha";
  const [year, month, day] = value.split("-").map(Number);
  const nombre = MESES[month - 1];
  if (!nombre || day < 1 || day > 31) return "Sin fecha";
  return day + " " + nombre + " " + year;
}

function texto(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function anio(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

function lista(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is Record<string, unknown> => !!item && typeof item === "object" && !Array.isArray(item));
}

export function leerInforme(value: unknown): InformeTema | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const bag = value as Record<string, unknown>;
  const informe: InformeTema = {
    titulo: texto(bag.titulo),
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(texto(bag.fecha)) ? texto(bag.fecha) : "",
    resumen: texto(bag.resumen),
    secciones: lista(bag.secciones).map((item) => ({ titulo: texto(item.titulo), texto: texto(item.texto) })).filter((item) => item.titulo || item.texto),
    fotos: lista(bag.fotos).map((item) => ({ url: texto(item.url), pie: texto(item.pie), fuente: texto(item.fuente) })).filter((item) => item.url),
    enlaces: lista(bag.enlaces).map((item) => ({ titulo: texto(item.titulo), url: texto(item.url) })).filter((item) => item.url),
    libros: lista(bag.libros).map((item) => ({ titulo: texto(item.titulo), autor: texto(item.autor), anio: anio(item.anio), enlace: texto(item.enlace) })).filter((item) => item.titulo),
    peliculas: lista(bag.peliculas).map((item) => ({ titulo: texto(item.titulo), anio: anio(item.anio), director: texto(item.director), enlace: texto(item.enlace) })).filter((item) => item.titulo),
    documentales: lista(bag.documentales).map((item) => ({ titulo: texto(item.titulo), anio: anio(item.anio), director: texto(item.director), enlace: texto(item.enlace) })).filter((item) => item.titulo),
    fuentes: Array.isArray(bag.fuentes) ? bag.fuentes.map(texto).filter(Boolean) : [],
  };
  const vacio = !informe.titulo && !informe.fecha && !informe.resumen && !informe.secciones.length && !informe.fotos.length && !informe.enlaces.length && !informe.libros.length && !informe.peliculas.length && !informe.documentales.length && !informe.fuentes.length;
  return vacio ? null : informe;
}

export function partirTemas(rows: Tema[]): { cola: Tema[]; informes: Tema[] } {
  const cola: Tema[] = [];
  const informes: Tema[] = [];
  for (const row of rows) (row.estado === "informe_listo" ? informes : cola).push(row);
  cola.sort((a, b) => a.sort - b.sort || a.created_at.localeCompare(b.created_at));
  informes.sort((a, b) => (b.informe?.fecha || "").localeCompare(a.informe?.fecha || "") || b.created_at.localeCompare(a.created_at));
  return { cola, informes };
}

export function moverCola<T>(rows: readonly T[], from: number, to: number): T[] | null {
  if (!Number.isInteger(from) || !Number.isInteger(to)) return null;
  if (from === to || from < 0 || to < 0 || from >= rows.length || to >= rows.length) return null;
  const next = rows.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
