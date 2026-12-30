export type DestinoInicio =
  | { screen: "detalle"; pane: "listado" | "informes" }
  | { screen: "resumen" | "cartera" | "objetivo" | "realizados" | "clasificacion" };

/** Home menu id → the screen that actually renders. Realizadas is the € realizados view. */
export function destinoDeInicio(id: string): DestinoInicio | null {
  if (id === "detalle") return { screen: "detalle", pane: "listado" };
  if (id === "informes") return { screen: "detalle", pane: "informes" };
  if (id === "realizadas" || id === "realizados") return { screen: "realizados" };
  if (id === "resumen" || id === "cartera" || id === "objetivo" || id === "clasificacion") return { screen: id };
  return null;
}
