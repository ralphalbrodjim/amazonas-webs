import assert from "node:assert/strict";
import test from "node:test";
import { etiquetaFecha, leerInforme, moverCola, partirTemas, type Tema } from "./monograficosModel.ts";

function tema(partial: Partial<Tema> & Pick<Tema, "id" | "titulo" | "sort">): Tema {
  return {
    estado: "pendiente",
    added_by: "alberto",
    fecha_deseada: null,
    informe: null,
    created_at: "2026-12-05T00:00:00Z",
    ...partial,
  };
}

test("la fecha deseada vacía se lee como Sin fecha", () => {
  assert.equal(etiquetaFecha(null), "Sin fecha");
  assert.equal(etiquetaFecha(""), "Sin fecha");
  assert.equal(etiquetaFecha("2026-12-06"), "6 diciembre 2026");
});

test("los dos primeros de la cola siguen siendo los próximos y el informe listo sale de ella", () => {
  const rows = [
    tema({ id: "a", titulo: "Historia de Japón", sort: 1 }),
    tema({ id: "b", titulo: "Budismo en el mundo", sort: 2, fecha_deseada: null }),
    tema({ id: "c", titulo: "Hecho", sort: 3, estado: "informe_listo", informe: leerInforme({ titulo: "Hecho", fecha: "2026-12-20", resumen: "Nota" }) }),
  ];
  const partes = partirTemas(rows);
  assert.deepEqual(partes.cola.map((item) => item.titulo), ["Historia de Japón", "Budismo en el mundo"]);
  assert.equal(partes.informes.length, 1);
  assert.equal(partes.cola[0].fecha_deseada, null);
});

test("reordenar y un informe vacío no inventan contenido", () => {
  const rows = [tema({ id: "a", titulo: "Uno", sort: 1 }), tema({ id: "b", titulo: "Dos", sort: 2 })];
  assert.deepEqual(moverCola(rows, 0, 1)?.map((item) => item.id), ["b", "a"]);
  assert.equal(moverCola(rows, 0, 0), null);
  assert.equal(leerInforme(null), null);
  assert.equal(leerInforme({ titulo: "  ", secciones: [] }), null);
});
