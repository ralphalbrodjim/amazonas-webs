// Recetas de arroces y mariscos añadidas el 2027-01-02 a petición de Alberto,
// de «72 recetas de ocasión: Arroces y mariscos» de Mariano Orzola.
// Selección propia de las fáciles, reescritas con cantidades.
import type { Bebida } from "./bebidas";

const COM = "De Mariano Orzola (arroces y mariscos): ";
function rec(n: string, pr: string, cc: string, t: number, com: string, ut: string, ing: string[][], pasos: string[], rac = 4): Bebida {
  return { n, pr, sana: "Sí", dif: "Fácil", t, val: "", com: COM + com, cc, rac, cong: "No", nev: "1", tm: "No", ut, ing, pasos, subida: "2027-01-02" };
}
const PAELLA = "Paella o sartén ancha de 32 cm · cazo para el caldo · tabla y cuchillo · cuchara de madera · báscula · jarra medidora";
const RISOTTO = "Cazuela ancha de 26 cm · cazo para el caldo caliente · tabla y cuchillo · cuchara de madera · cucharón · rallador";

export const ARROCES: Bebida[] = [
  rec("Paella marinera de gambas y mejillones", "Arroz redondo", "Comida", 45, "paella de marisco en sartén ancha, con caldo caliente y reposo final.", PAELLA,
    [["320 g", "Arroz redondo o bomba"], ["300 g", "Gambas peladas"], ["500 g", "Mejillones frescos"], ["1 (unos 150 g)", "Pimiento rojo"], ["150 g", "Guisantes congelados"], ["2 dientes", "Ajo"], ["800 ml", "Caldo de pescado caliente"], ["1 cdita", "Pimentón dulce"], ["Unas hebras", "Azafrán (o colorante)"], ["4 cdas (40 g)", "Aceite de oliva virgen extra"], ["Al gusto", "Sal y perejil picado"]],
    ["MEJILLONES (5 min): limpiar las barbas, cazo con un dedo de agua tapado a fuego fuerte 4 min hasta que se abran. Tirar los que queden cerrados. Colar y guardar su caldo para sumar al de pescado.",
     "SOFREÍR (8 min): pimiento en tiras y ajo picado en la paella con 40 g de aceite a fuego 6 de 9, 6 min. Gambas 2 min hasta que cambien de color, retirar y reservar.",
     "ARROZ (18 min): añadir el arroz y remover 1 min. Pimentón y azafrán, y enseguida 800 ml de caldo caliente con sal. Repartir el arroz y no remover más. Fuego 7 de 9 durante 8 min, bajar a 4 de 9 otros 10 min. A mitad, repartir guisantes.",
     "TERMINAR (5 min): colocar gambas y mejillones encima los últimos 3 min. Apagar, tapar con un paño y reposar 5 min. Perejil por encima."]),
  rec("Risotto de setas y parmesano", "Arroz redondo", "Comida", 40, "risotto cremoso de setas, removiendo y con caldo caliente a cucharones.", RISOTTO,
    [["320 g", "Arroz arborio o redondo"], ["400 g", "Setas o champiñones"], ["1 (unos 150 g)", "Cebolla"], ["2 dientes", "Ajo"], ["100 ml", "Vino blanco"], ["1 l", "Caldo de verduras caliente"], ["60 g", "Parmesano rallado"], ["40 g", "Mantequilla"], ["2 cdas (20 g)", "Aceite de oliva"], ["Al gusto", "Sal y pimienta negra"]],
    ["SETAS (8 min): setas en láminas, cazuela con 20 g de aceite a fuego 7 de 9, saltear 8 min hasta dorar y que suelten el agua. Reservar la mitad para decorar.",
     "SOFRITO (6 min): cebolla en dados pequeños con mitad de la mantequilla a fuego 5 de 9, 6 min hasta ablandar. Ajo picado 1 min.",
     "ARROZ (18 min): añadir el arroz, remover 2 min hasta que los bordes se vean transparentes. Vino blanco, dejar evaporar. Ir añadiendo caldo caliente a cucharones, removiendo, esperando a que se absorba antes del siguiente, unos 16 min en total. Debe quedar cremoso y el grano al dente.",
     "MANTECAR (2 min): fuera del fuego, resto de mantequilla, parmesano y las setas reservadas. Remover fuerte 1 min, tapar 2 min y servir."]),
  rec("Risotto de espinacas", "Arroz redondo", "Cena", 35, "risotto verde de espinacas con parmesano, fácil y de diario.", RISOTTO,
    [["320 g", "Arroz arborio o redondo"], ["200 g", "Espinacas frescas"], ["1 (unos 150 g)", "Cebolla"], ["100 ml", "Vino blanco"], ["1 l", "Caldo de verduras caliente"], ["60 g", "Parmesano rallado"], ["30 g", "Mantequilla"], ["2 cdas (20 g)", "Aceite de oliva"], ["Al gusto", "Sal y pimienta negra"]],
    ["SOFRITO (6 min): cebolla en dados pequeños con 20 g de aceite a fuego 5 de 9, 6 min hasta ablandar.",
     "ARROZ (16 min): añadir el arroz, remover 2 min, vino blanco y evaporar. Caldo caliente a cucharones removiendo, unos 14 min.",
     "ESPINACAS (4 min): añadir las espinacas en tandas y remover hasta que bajen de volumen, 3 min. El arroz debe quedar cremoso y al dente.",
     "MANTECAR (2 min): fuera del fuego, mantequilla y parmesano, remover fuerte, tapar 2 min y servir."]),
  rec("Arroz con langostinos al curry", "Arroz basmati", "Comida", 30, "arroz basmati con langostinos, curry suave y coco. En una sartén.", "Sartén ancha de 30 cm con tapa · tabla y cuchillo · báscula · jarra medidora",
    [["300 g", "Arroz basmati"], ["300 g", "Langostinos pelados"], ["1 (unos 150 g)", "Cebolla"], ["1 (unos 150 g)", "Pimiento rojo"], ["1 cda", "Curry suave en polvo"], ["200 ml", "Leche de coco ligera"], ["400 ml", "Caldo de pescado o agua caliente"], ["3 cdas (30 g)", "Aceite de oliva"], ["Al gusto", "Sal y cilantro o perejil"]],
    ["SOFREÍR (8 min): cebolla y pimiento en dados con 30 g de aceite a fuego 6 de 9, 8 min hasta ablandar. Curry 30 segundos removiendo.",
     "ARROZ (15 min): añadir el basmati lavado, remover 1 min. Leche de coco, caldo caliente y sal. Tapar, fuego 3 de 9, 12 min sin destapar.",
     "LANGOSTINOS (4 min): repartir los langostinos encima, tapar y cocer 4 min con el vapor hasta que estén rosas y firmes.",
     "REPOSO 5 min tapado, soltar con tenedor y servir con cilantro o perejil."]),
  rec("Ensalada de arroz con guisantes y atún", "Arroz basmati", "Comida", 25, "ensalada fría de arroz con guisantes, atún y huevo. De táper total.", "Cazo con tapa · bol grande · colador · tabla y cuchillo",
    [["250 g", "Arroz basmati o largo"], ["200 g", "Guisantes congelados"], ["2 latas (320 g escurrido)", "Atún en aceite"], ["2", "Huevos"], ["1 (unos 150 g)", "Pimiento rojo"], ["3 cdas (30 g)", "Aceite de oliva virgen extra"], ["1 cda", "Vinagre de Jerez"], ["Al gusto", "Sal"]],
    ["ARROZ (15 min): cocer en agua con sal según el paquete, escurrir y enfriar bajo el grifo. Escurrir muy bien.",
     "GUISANTES Y HUEVOS (10 min): guisantes 3 min en agua hirviendo y enfriar. Huevos cocidos 10 min, pelar y picar.",
     "MEZCLAR: arroz, guisantes, atún escurrido en trozos, huevo picado, pimiento en dados pequeños, aceite, vinagre y sal.",
     "REPOSAR 30 min en la nevera antes de servir."]),
  rec("Ensalada de mejillones y espinacas", "Mejillón", "Comida", 20, "mejillones al vapor sobre espinacas con vinagreta de limón.", "Cazuela con tapa · bol grande · bol pequeño · colador",
    [["1 kg", "Mejillones frescos"], ["100 g", "Espinacas frescas"], ["1/2 (unos 75 g)", "Cebolla morada"], ["1/2", "Limón (solo el zumo)"], ["3 cdas (30 g)", "Aceite de oliva virgen extra"], ["1 cda", "Vinagre de Jerez"], ["Al gusto", "Sal y perejil picado"]],
    ["MEJILLONES (6 min): limpiar las barbas y aclarar. Cazuela con un dedo de agua tapada a fuego fuerte, 4-5 min hasta que se abran. Tirar los cerrados y sacar la carne de la concha.",
     "VINAGRETA (2 min): aceite, vinagre, zumo de limón y sal, batir con tenedor.",
     "MONTAR: espinacas en el bol, cebolla en tiras finas, mejillones encima y vinagreta por encima. Perejil y servir templada."],
    2),
  rec("Salteado de langostinos con miel y jengibre", "Gamba", "Cena", 15, "langostinos salteados con miel, soja y jengibre. Con arroz blanco, cena hecha.", "Sartén grande de 28 cm · bol pequeño · tabla y cuchillo",
    [["400 g", "Langostinos pelados"], ["2 cdas", "Miel"], ["3 cdas", "Salsa de soja"], ["10 g", "Jengibre fresco rallado"], ["2 dientes", "Ajo"], ["1/2", "Lima (solo el zumo)"], ["2 cdas (20 g)", "Aceite de oliva o girasol"], ["Al gusto", "Sésamo y cebollino o perejil"]],
    ["SALSA (2 min): en el bol pequeño, miel, soja, jengibre rallado, ajo picado y zumo de lima.",
     "SALTEAR (4 min): sartén muy caliente a fuego 8 de 9 con 20 g de aceite, langostinos en una capa 2 min por cada lado hasta que estén rosas.",
     "GLASEAR (1 min): echar la salsa y saltear 1 min hasta que brille y se pegue a los langostinos.",
     "SERVIR enseguida con sésamo por encima y arroz blanco al lado."],
    2),
  rec("Risotto de calabacín y limón", "Arroz redondo", "Cena", 35, "risotto ligero de calabacín con ralladura de limón y parmesano.", RISOTTO,
    [["320 g", "Arroz arborio o redondo"], ["2 (unos 500 g)", "Calabacines"], ["1 (unos 150 g)", "Cebolla"], ["1", "Limón (ralladura y zumo)"], ["100 ml", "Vino blanco"], ["1 l", "Caldo de verduras caliente"], ["60 g", "Parmesano rallado"], ["30 g", "Mantequilla"], ["2 cdas (20 g)", "Aceite de oliva"], ["Al gusto", "Sal y pimienta negra"]],
    ["CALABACÍN (8 min): en dados pequeños, cazuela con 20 g de aceite a fuego 7 de 9, saltear 8 min hasta dorar un poco. Reservar.",
     "SOFRITO Y ARROZ (18 min): cebolla en dados con mitad de la mantequilla a fuego 5 de 9, 6 min. Añadir el arroz, remover 2 min, vino blanco y evaporar. Caldo caliente a cucharones removiendo, unos 14 min.",
     "TERMINAR (3 min): calabacín de vuelta, ralladura y zumo de limón, remover 2 min. Fuera del fuego, resto de mantequilla y parmesano, tapar 2 min y servir."]),
];
