import { INICIO, fechasDelMes, sumaHecha } from "./planSemana.ts";

/** Km de 2026: meses redondeados según Adidas (captura 29 dic 2026), con diciembre cerrado en 45 km (29 + 6,5 el 29 + 3 el 30 + 10 San Silvestre el 31). Total 2026: 240,5 km. */
export const KM_2026 = [6, 23, 12, 15, 17, 15, 8, 14, 30, 36, 17, 45];
export const TOTAL_2026 = 240.5;

/** Año que se compara contra 2026: 2027 mientras 2026 no ha terminado. */
export function anioComparado(hoy: string): number {
  return Math.max(2027, Number(hoy.slice(0, 4)));
}

/**
 * Km hechos en Mi Semana por mes del año comparado.
 * null = mes aún sin datos (futuro o anterior al inicio de Mi Semana): no se inventa.
 */
export function kmPorMes(weeks: { monday: string; value: unknown }[], hoy: string): (number | null)[] {
  const anio = anioComparado(hoy);
  return KM_2026.map((_, index) => {
    const mes = anio + "-" + String(index + 1).padStart(2, "0");
    if (mes < INICIO.slice(0, 7) || mes > hoy.slice(0, 7)) return null;
    return sumaHecha(weeks, "run", new Set(fechasDelMes(mes)));
  });
}
