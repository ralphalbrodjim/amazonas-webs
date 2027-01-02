// La línea del día de Warren: al abrir, una sola frase con lo que
// importa hoy, sin tener que buscarlo. Criterio propio, sin trading
// ni semáforos: amplitud de la cartera en el día, quién tira (y quién
// cae fuerte, solo si la caída es notable), noticias sin leer y el
// próximo resultado cercano; si no hay resultado cerca, cómo va
// frente al plan.

export type FilaLineaDia = { ticker: string; name?: string; dia: number | null };

export type EntradaLineaDia = {
  rows: FilaLineaDia[];
  hayNoticiasSinLeer: boolean;
  proximoResultado: { ticker: string; iso: string } | null;
  vsPlan: number | null;
  today: string;
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];

function pct(value: number): string {
  const text = (value * 100).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return (value > 0 ? "+" : "") + text + " %";
}

function fechaCorta(iso: string): string {
  const day = Number(iso.slice(8, 10));
  const month = MESES[Number(iso.slice(5, 7)) - 1] ?? "";
  return day + " " + month;
}

function diasEntre(desde: string, hasta: string): number {
  const a = Date.parse(desde.slice(0, 10) + "T00:00:00Z");
  const b = Date.parse(hasta.slice(0, 10) + "T00:00:00Z");
  return Math.round((b - a) / 86400000);
}

export function lineaDelDia(entrada: EntradaLineaDia): string {
  const partes: string[] = [];
  const conDia = entrada.rows.filter(
    (row): row is { ticker: string; name?: string; dia: number } =>
      row.dia !== null && Number.isFinite(row.dia),
  );

  if (conDia.length === 0) {
    partes.push("sin cotizaciones del día");
  } else {
    const suben = conDia.filter((row) => row.dia > 0.0005).length;
    const bajan = conDia.filter((row) => row.dia < -0.0005).length;
    partes.push(
      suben + " de " + conDia.length + " en verde" + (bajan > 0 ? " · " + bajan + " en rojo" : ""),
    );
    const ordenadas = [...conDia].sort((a, b) => b.dia - a.dia);
    const tira = ordenadas[0];
    const cae = ordenadas[ordenadas.length - 1];
    if (tira && tira.dia > 0.0005) {
      partes.push("tira " + (tira.name ?? tira.ticker) + " " + pct(tira.dia));
    }
    // Solo se canta la caída si es notable: ruido no, señal sí.
    if (cae && cae !== tira && cae.dia <= -0.03) {
      partes.push("ojo " + (cae.name ?? cae.ticker) + " " + pct(cae.dia));
    }
  }

  if (entrada.hayNoticiasSinLeer) partes.push("🗞️ noticias sin leer");

  const proximo = entrada.proximoResultado;
  const dias = proximo ? diasEntre(entrada.today, proximo.iso) : null;
  if (proximo && dias !== null && dias >= 0 && dias <= 14) {
    partes.push(
      dias === 0
        ? "📅 " + proximo.ticker + " presenta hoy"
        : "📅 " + proximo.ticker + " presenta el " + fechaCorta(proximo.iso),
    );
  } else if (entrada.vsPlan !== null && Number.isFinite(entrada.vsPlan)) {
    partes.push("vs plan " + pct(entrada.vsPlan));
  }

  return "☀️ Hoy: " + partes.join(" · ");
}
