// Recetas exprés añadidas el 2027-01-02 a petición de Alberto, de
// «84 recetas de comida express» de Mariano Orzola. Selección propia de las
// fáciles y más sanas, reescritas con cantidades.
import type { Bebida } from "./bebidas";

const COM = "De Mariano Orzola (comida exprés): ";
function rec(n: string, pr: string, cc: string, t: number, com: string, ut: string, ing: string[][], pasos: string[], sana = "Sí"): Bebida {
  return { n, pr, sana, dif: "Fácil", t, val: "", com: COM + com, cc, rac: 2, cong: "No", nev: "1", tm: "No", ut, ing, pasos, subida: "2027-01-02" };
}

export const EXPRESS: Bebida[] = [
  rec("Sándwich mediterráneo de verduras y queso", "Calabacín", "Cena", 20, "verduras a la plancha con queso en pan tostado. Cena en 15 minutos.", "Sartén grande · tostadora · tabla y cuchillo",
    [["4 rebanadas", "Pan integral o de hogaza"], ["1 (unos 250 g)", "Calabacín"], ["1 (unos 150 g)", "Pimiento rojo"], ["1/2 (unos 75 g)", "Cebolla"], ["80 g", "Queso tierno o mozzarella"], ["2 cdas (20 g)", "Aceite de oliva virgen extra"], ["Al gusto", "Sal, pimienta negra y orégano"]],
    ["VERDURAS (10 min): calabacín en rodajas de medio cm, pimiento en tiras, cebolla en tiras. Sartén con 20 g de aceite a fuego 7 de 9, saltear 10 min hasta dorar. Sal, pimienta y orégano.",
     "MONTAR (3 min): pan tostado, verduras calientes encima y queso en lonchas.",
     "FUNDIR (2 min): tapar con la otra rebanada y pasar por la sartén caliente 1 min por cada lado, hasta que el queso se funda."]),
  rec("Tostado de calabacín y mozzarella", "Calabacín", "Cena", 15, "calabacín a la plancha con mozzarella fundida en pan tostado.", "Sartén grande · tostadora · tabla y cuchillo",
    [["4 rebanadas", "Pan de molde integral o hogaza"], ["1 (unos 250 g)", "Calabacín"], ["100 g", "Mozzarella"], ["1 diente", "Ajo"], ["2 cdas (20 g)", "Aceite de oliva virgen extra"], ["Al gusto", "Sal y orégano"]],
    ["CALABACÍN (6 min): rodajas de medio cm, sartén con 20 g de aceite a fuego 7 de 9, 3 min por cada lado hasta dorar. Sal al final.",
     "MONTAR: pan tostado frotado con el ajo partido, calabacín encima y mozzarella en lonchas con orégano.",
     "FUNDIR (2 min): tapar y sartén caliente 1 min por cada lado, hasta que el queso se funda."]),
  rec("Sándwich de aguacate, tomate y huevo", "Huevo", "Cena", 15, "aguacate machacado con limón, tomate y huevo cocido. Fresco y saciante.", "Cazo pequeño · tostadora · bol pequeño · tenedor · tabla y cuchillo",
    [["4 rebanadas", "Pan integral"], ["1 (unos 180 g)", "Aguacate maduro"], ["2", "Huevos"], ["1 (unos 150 g)", "Tomate"], ["1/2", "Limón (solo el zumo)"], ["Al gusto", "Sal y pimienta negra"]],
    ["HUEVOS (12 min): cocer 10 min en agua hirviendo, enfriar, pelar y cortar en rodajas.",
     "AGUACATE (2 min): machacar con tenedor en el bol con zumo de limón, sal y pimienta. Que quede con trozos, no puré fino.",
     "MONTAR: pan tostado, aguacate untado grueso, rodajas de tomate y de huevo. Tapar y servir enseguida."]),
  rec("Panini de pollo al pesto", "Pollo", "Cena", 20, "pollo a la plancha con pesto y mozzarella en pan crujiente.", "Sartén grande · tabla y cuchillo · termómetro de cocina",
    [["2", "Panecillos tipo chapata"], ["300 g", "Pechuga de pollo en filetes finos"], ["4 cdas", "Pesto de albahaca (de bote)"], ["80 g", "Mozzarella"], ["1 (unos 150 g)", "Tomate"], ["1 cda (10 g)", "Aceite de oliva"], ["Al gusto", "Sal y pimienta negra"]],
    ["POLLO (8 min): filetes salpimentados, sartén con 10 g de aceite a fuego 7 de 9, 4 min por cada lado, 74 °C en el centro.",
     "MONTAR: panecillos abiertos, pesto untado en ambas caras, pollo, rodajas de tomate y mozzarella.",
     "TOSTAR (3 min): en la misma sartén caliente, apretando suave con una espátula, 1-2 min por cada lado hasta que el pan cruja y el queso se funda."]),
  rec("Pizza de espinacas y cebolla", "Masa de pizza", "Cena", 30, "pizza casera de espinacas salteadas y cebolla dulce, con base comprada.", "Horno · bandeja de horno con papel · sartén grande · tabla y cuchillo",
    [["1", "Base de pizza fresca"], ["200 g", "Espinacas frescas"], ["1 (unos 150 g)", "Cebolla"], ["150 g", "Tomate triturado"], ["125 g", "Mozzarella"], ["2 cdas (20 g)", "Aceite de oliva virgen extra"], ["Al gusto", "Sal y orégano"]],
    ["SALTEAR (8 min): cebolla en tiras con 20 g de aceite a fuego 5 de 9, 6 min. Añadir espinacas y saltear 2 min hasta que bajen de volumen. Escurrir el líquido.",
     "MONTAR (3 min): horno a 220 °C. Base sobre papel, tomate triturado con sal y orégano, espinacas con cebolla y mozzarella troceada.",
     "HORNEAR (12 min): altura baja del horno, 10-12 min hasta que la base cruja y el queso se dore por los bordes."],
    "Moderado"),
  rec("Pizza de berenjena y tomate", "Masa de pizza", "Cena", 35, "berenjena asada sobre pizza, tipo parmigiana pero en 30 minutos.", "Horno · bandeja de horno con papel · tabla y cuchillo",
    [["1", "Base de pizza fresca"], ["1 (unos 300 g)", "Berenjena"], ["150 g", "Tomate triturado"], ["125 g", "Mozzarella"], ["30 g", "Parmesano rallado"], ["2 cdas (20 g)", "Aceite de oliva virgen extra"], ["Al gusto", "Sal, orégano y albahaca"]],
    ["BERENJENA (15 min): horno a 200 °C. Rodajas de 1 cm con sal y 20 g de aceite, bandeja en una capa, 15 min dando la vuelta a mitad.",
     "MONTAR (3 min): subir el horno a 220 °C. Base con tomate y orégano, berenjena asada, mozzarella y parmesano.",
     "HORNEAR (12 min): altura baja, 10-12 min hasta dorar. Albahaca por encima al salir."],
    "Moderado"),
  rec("Escalivada de pimientos y berenjena", "Pimiento", "Comida", 50, "verduras asadas al horno con aceite y ajo, para tostas o de guarnición.", "Horno · bandeja de horno · bol grande · tabla y cuchillo",
    [["2 (unos 300 g)", "Pimientos rojos"], ["1 (unos 300 g)", "Berenjena"], ["1 (unos 150 g)", "Cebolla"], ["2 dientes", "Ajo"], ["4 cdas (40 g)", "Aceite de oliva virgen extra"], ["Al gusto", "Sal"]],
    ["ASAR (40 min): horno a 200 °C. Pimientos enteros, berenjena partida en dos a lo largo y cebolla en cuartos, todo en la bandeja con un hilo de aceite, 40 min dando la vuelta a mitad. La piel del pimiento debe ennegrecer un poco.",
     "PELAR (8 min): tapar los pimientos calientes en un bol 10 min para que suden, pelar y quitar semillas. Pelar la berenjena con una cuchara.",
     "ALIÑAR: todo en tiras en el bol con ajo picado, 40 g de aceite y sal. Reposar al menos 30 min: mejor de un día para otro, sobre tostas."]),
  rec("Ensalada Waldorf de manzana y apio", "Manzana", "Comida", 15, "manzana, apio y nueces con salsa de yogur. Crujiente y fresca.", "Bol grande · tabla y cuchillo · bol pequeño",
    [["2 (unos 300 g)", "Manzanas"], ["3 ramas (unos 180 g)", "Apio"], ["60 g", "Nueces"], ["125 g", "Yogur natural"], ["1 cda", "Mayonesa"], ["1/2", "Limón (solo el zumo)"], ["Al gusto", "Sal y pimienta negra"]],
    ["CORTAR (6 min): manzana con piel en dados de 1 cm, apio en rodajas finas sin hebras, nueces troceadas.",
     "SALSA (2 min): yogur, mayonesa, zumo de limón, sal y pimienta en el bol pequeño.",
     "MEZCLAR: todo en el bol grande, remover y reposar 10 min en la nevera. Servir sobre hojas de lechuga si hay."]),
];
