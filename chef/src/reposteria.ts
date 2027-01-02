// Repostería añadida el 2027-01-02 a petición de Alberto, de
// «Repostería con Thermomix» del Equipo Susaeta. Solo las fáciles y no muy
// gordas, aligeradas de azúcar y grasa, reescritas con cantidades.
import type { Bebida } from "./bebidas";

const COM = "De Equipo Susaeta (repostería con Thermomix): ";
function rec(n: string, t: number, rac: number, com: string, ut: string, ing: string[][], pasos: string[]): Bebida {
  return { n, pr: "Repostería", sana: "Moderado", dif: "Fácil", t, val: "", com: COM + com, cc: "Comida", rac, cong: "No", nev: "1", tm: "Sí", ut, ing, pasos, subida: "2027-01-02" };
}
const TM = "Thermomix (vale batidora de varillas) · molde de 20 cm · papel de horno · rejilla";

export const REPOSTERIA: Bebida[] = [
  rec("Bizcocho de yogur ligero", 45, 8, "el bizcocho de yogur de siempre, con menos azúcar y menos aceite. Para desayuno de toda la semana.", TM,
    [["1 (125 g)", "Yogur natural"], ["3", "Huevos"], ["120 g", "Azúcar"], ["60 ml", "Aceite de oliva suave"], ["200 g", "Harina"], ["1 sobre (16 g)", "Levadura química"], ["1", "Limón (solo la ralladura)"], ["1 pizca", "Sal"]],
    ["MEZCLA (3 min): huevos y azúcar al vaso, 2 min a 40 °C velocidad 3, hasta que blanqueen. Añadir yogur, aceite y ralladura, 20 segundos velocidad 3.",
     "HARINA (1 min): harina, levadura y sal, 6 segundos velocidad 3. Terminar de mezclar con la espátula, sin batir de más.",
     "HORNO (35 min): horno a 180 °C. Molde forrado con papel, masa dentro, 30-35 min. Pinchar con un palillo: si sale limpio, está. Enfriar sobre rejilla antes de cortar."]),
  rec("Bizcocho de naranja ligero", 50, 8, "bizcocho de naranja con la fruta entera triturada y poco aceite. Huele a gloria y no empalaga.", TM,
    [["1 (unos 200 g)", "Naranja de zumo, con piel fina"], ["3", "Huevos"], ["120 g", "Azúcar"], ["60 ml", "Aceite de oliva suave"], ["200 g", "Harina"], ["1 sobre (16 g)", "Levadura química"], ["1 pizca", "Sal"]],
    ["NARANJA (2 min): naranja lavada, en cuartos sin pepitas, al vaso con huevos y azúcar. 2 min a 40 °C velocidad 4, hasta triturar bien la piel.",
     "MASA (1 min): aceite, 10 segundos velocidad 3. Harina, levadura y sal, 6 segundos velocidad 3 y espátula para terminar.",
     "HORNO (35 min): horno a 180 °C, molde forrado, 30-35 min hasta que el palillo salga limpio. Enfriar sobre rejilla."]),
  rec("Bizcocho de quesitos", 45, 8, "bizcocho jugoso con quesitos, sin mantequilla. Queda húmedo varios días.", TM,
    [["6 (unos 100 g)", "Quesitos en porciones"], ["3", "Huevos"], ["120 g", "Azúcar"], ["60 ml", "Aceite de oliva suave"], ["180 g", "Harina"], ["1 sobre (16 g)", "Levadura química"], ["1 pizca", "Sal"]],
    ["MEZCLA (3 min): huevos y azúcar, 2 min a 40 °C velocidad 3. Quesitos y aceite, 30 segundos velocidad 4, hasta que no queden grumos.",
     "HARINA (1 min): harina, levadura y sal, 6 segundos velocidad 3. Espátula para terminar.",
     "HORNO (35 min): horno a 180 °C, molde forrado, 30-35 min. Palillo limpio y a enfriar sobre rejilla."]),
  rec("Natillas ligeras con canela", 20, 4, "natillas de leche con poco azúcar y canela. Postre de cuchara de los de antes, sin nata.", "Thermomix (vale cazo y varillas) · 4 cuencos pequeños",
    [["600 ml", "Leche semidesnatada"], ["3", "Yemas de huevo"], ["50 g", "Azúcar"], ["15 g", "Maicena"], ["1 rama", "Canela"], ["1/2", "Limón (solo la piel, sin lo blanco)"], ["Al gusto", "Canela en polvo para servir"]],
    ["COCER (10 min): todo al vaso menos la canela en polvo. 8 min a 90 °C velocidad 3, con la mariposa puesta. Sin Thermomix: cazo a fuego 4 de 9 removiendo sin parar hasta que espese, sin hervir.",
     "COLAR Y ENFRIAR: retirar la rama y la piel, repartir en 4 cuencos y dejar templar. Nevera al menos 2 h.",
     "SERVIR con canela en polvo por encima."]),
  rec("Pudin de limón ligero", 40, 4, "pudin de limón fresco, con yogur y poco azúcar. Para después de una comida fuerte.", "Thermomix (vale batidora) · molde de 18 cm · bandeja honda para baño maría",
    [["3", "Huevos"], ["200 g", "Yogur natural"], ["200 ml", "Leche semidesnatada"], ["60 g", "Azúcar"], ["2", "Limones (zumo y ralladura)"], ["30 g", "Maicena"]],
    ["MEZCLA (2 min): todo al vaso, 30 segundos velocidad 5. Sin Thermomix: batidora hasta que no queden grumos.",
     "HORNO (30 min): horno a 170 °C. Molde dentro de la bandeja con agua caliente hasta la mitad (baño maría), 30 min hasta que cuaje y tiemble solo el centro.",
     "ENFRIAR: templar fuera y nevera al menos 3 h antes de desmoldar. Ralladura de limón por encima."]),
  rec("Pudin de manzana y canela", 45, 4, "pudin de manzana con canela, aprovechando pan del día anterior. Dulce casi solo de la fruta.", "Thermomix (vale batidora) · molde de 18 cm · bandeja honda para baño maría · tabla y cuchillo",
    [["2 (unos 350 g)", "Manzanas"], ["2", "Huevos"], ["300 ml", "Leche semidesnatada"], ["80 g", "Pan del día anterior"], ["40 g", "Azúcar moreno"], ["1 cdita (3 g)", "Canela en polvo"]],
    ["MANZANA (5 min): manzanas peladas en dados, al vaso con la leche. 5 min a 90 °C velocidad 2, hasta que se ablanden.",
     "MEZCLA (2 min): pan en trozos, huevos, azúcar y canela. 30 segundos velocidad 5. Dejar reposar 5 min para que el pan se empape.",
     "HORNO (30 min): horno a 170 °C, molde en baño maría con agua caliente hasta la mitad, 30 min hasta cuajar. Templar y nevera 3 h."]),
  rec("Hojaldre templado de manzana", 35, 4, "lámina de hojaldre con manzana laminada y canela, sin crema. El postre rápido que parece de pastelería.", "Horno · bandeja de horno con papel · tabla y cuchillo · pelador",
    [["1 lámina (unos 230 g)", "Hojaldre fresco rectangular"], ["2 (unos 350 g)", "Manzanas"], ["2 cdas (30 g)", "Mermelada de albaricoque o melocotón"], ["1 cda (15 g)", "Azúcar moreno"], ["1 cdita (3 g)", "Canela en polvo"], ["1/2", "Limón (solo el zumo)"]],
    ["MONTAR (8 min): horno a 200 °C. Hojaldre sobre el papel en la bandeja, pinchar el centro con un tenedor dejando 2 cm de borde sin pinchar. Mermelada untada fina por el centro.",
     "MANZANA (5 min): manzanas peladas en láminas finas, con zumo de limón para que no se pongan negras. Colocar en filas solapadas sobre la mermelada. Azúcar y canela por encima.",
     "HORNO (20 min): 18-20 min hasta que el borde suba y se dore y la manzana esté tierna. Servir templado, tal cual o con yogur natural."]),
  rec("Pudin de piña ligero", 40, 4, "pudin de piña con yogur, fresco y con poco azúcar. Aprovecha la piña en su jugo.", "Thermomix (vale batidora) · molde de 18 cm · bandeja honda para baño maría",
    [["300 g (escurrida)", "Piña en su jugo"], ["3", "Huevos"], ["200 g", "Yogur natural"], ["50 g", "Azúcar"], ["30 g", "Maicena"], ["100 ml", "Jugo de la piña"]],
    ["MEZCLA (2 min): todo al vaso, 30 segundos velocidad 5, que quede la piña en trocitos pequeños, no puré fino.",
     "HORNO (30 min): horno a 170 °C, molde en baño maría con agua caliente hasta la mitad, 30 min hasta cuajar.",
     "ENFRIAR: templar y nevera al menos 3 h. Desmoldar y servir frío."]),
];
