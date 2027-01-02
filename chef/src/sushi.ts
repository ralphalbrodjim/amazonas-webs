// Sushi para principiantes, añadido el 2027-01-02 a petición de Alberto.
// El libro que subió es una novela sin recetas, así que estas son básicas y
// caseras, con ingredientes de súper. Tipo «Sushi» en los dos filtros.
import type { Bebida } from "./bebidas";

const COM = "Sushi para principiantes: ";
function rec(n: string, t: number, com: string, ing: string[][], pasos: string[], sana = "Sí"): Bebida {
  return { n, pr: "Sushi", sana, dif: "Fácil", t, val: "", com: COM + com, cc: "Cena", rac: 2, cong: "No", nev: "1", tm: "No", ut: "Esterilla de bambú (vale un paño limpio) · cazo con tapa · bol grande · tabla y cuchillo bien afilado · bol pequeño con agua", ing, pasos, subida: "2027-01-02" };
}
const ARROZ: string[][] = [["300 g", "Arroz para sushi (o redondo)"], ["360 ml", "Agua"], ["4 cdas", "Vinagre de arroz (vale de manzana)"], ["2 cdas", "Azúcar"], ["1 cdita", "Sal"]];
const PASO_ARROZ = "ARROZ (30 min): lavar el arroz en un colador hasta que el agua salga casi clara. Cazo con 360 ml de agua, hervir, bajar a fuego 3 de 9, tapar y 12 min sin destapar. Reposar 10 min tapado. Mezclar vinagre, azúcar y sal hasta disolver, echar sobre el arroz caliente y remover cortando con una cuchara, sin aplastar. Tapar con un paño húmedo hasta usar.";

export const SUSHI: Bebida[] = [
  rec("Arroz para sushi (la base)", 35, "el arroz avinagrado del que sale todo el sushi. Aprende este y el resto es montar.", ARROZ,
    [PASO_ARROZ, "USAR templado, nunca frío de nevera: frío se endurece y no pega. Si sobra, tapado con paño húmedo a temperatura ambiente unas horas."]),
  rec("Maki de salmón", 50, "el rollo clásico de alga por fuera y salmón dentro. Con salmón ahumado si no hay fresco de confianza.",
    [...ARROZ, ["200 g", "Salmón fresco (previamente congelado 48 h) o ahumado"], ["4 hojas", "Alga nori"], ["Al gusto", "Salsa de soja y wasabi"]],
    [PASO_ARROZ,
     "MONTAR (10 min): esterilla con film, hoja de nori brillante hacia abajo. Manos mojadas, extender una capa fina de arroz dejando 2 cm libres arriba. Tira de salmón en el centro.",
     "ENROLLAR: levantar la esterilla y enrollar apretando suave, sellar el borde con agua. Reposar 2 min con la unión hacia abajo.",
     "CORTAR con cuchillo mojado en 6-8 piezas. Servir con soja y wasabi."]),
  rec("Maki de atún", 50, "maki de atún, el otro clásico. Atún previamente congelado si es crudo.",
    [...ARROZ, ["200 g", "Atún fresco (previamente congelado 48 h)"], ["4 hojas", "Alga nori"], ["Al gusto", "Salsa de soja y wasabi"]],
    [PASO_ARROZ,
     "MONTAR (10 min): nori sobre la esterilla, capa fina de arroz con manos mojadas dejando 2 cm libres, tira de atún en el centro.",
     "ENROLLAR apretando suave, sellar con agua y reposar 2 min con la unión hacia abajo.",
     "CORTAR con cuchillo mojado en 6-8 piezas. Soja y wasabi al lado."]),
  rec("Uramaki California", 55, "el rollo al revés, arroz por fuera, con surimi, aguacate y pepino. El más fácil para empezar.",
    [...ARROZ, ["8 palitos", "Surimi (palitos de cangrejo)"], ["1 (unos 180 g)", "Aguacate"], ["1/2 (unos 100 g)", "Pepino"], ["4 hojas", "Alga nori"], ["2 cdas", "Mayonesa"], ["Al gusto", "Sésamo tostado y salsa de soja"]],
    [PASO_ARROZ,
     "MONTAR (12 min): esterilla con film. Nori, capa fina de arroz encima y dar la vuelta para que el arroz quede contra el film. En el centro: surimi, tiras de aguacate y pepino, y un hilo de mayonesa.",
     "ENROLLAR apretando suave con la esterilla. Pasar el rollo por sésamo tostado.",
     "CORTAR con cuchillo mojado en 8 piezas. Servir con soja."]),
  rec("Nigiri de salmón", 45, "bolita de arroz con lámina de salmón encima. Simple y de restaurante.",
    [...ARROZ, ["200 g", "Salmón fresco (previamente congelado 48 h) o ahumado"], ["Al gusto", "Wasabi y salsa de soja"]],
    [PASO_ARROZ,
     "CORTAR (5 min): salmón en láminas de 3 mm, de unos 6 cm de largo, con cuchillo bien afilado en un solo corte.",
     "FORMAR (8 min): manos mojadas, bolitas de arroz de unos 20 g (una cucharada sopera colmada), ovaladas apretando suave. Pizca de wasabi encima y la lámina de salmón cubriendo.",
     "SERVIR enseguida con soja. Se moja el pescado, no el arroz, o se deshace."]),
  rec("Temaki de atún y aguacate", 40, "cono de alga relleno, se come con las manos y no hay que cortar nada. Perfecto para empezar.",
    [...ARROZ, ["150 g", "Atún fresco (previamente congelado 48 h) o en conserva escurrido"], ["1 (unos 180 g)", "Aguacate"], ["4 hojas", "Alga nori partidas en dos"], ["Al gusto", "Salsa de soja y sésamo"]],
    [PASO_ARROZ,
     "MONTAR (8 min): media hoja de nori en la mano, 2 cucharadas de arroz en una esquina, tiras de atún y aguacate encima.",
     "ENROLLAR en cono girando la esquina sobre el relleno, sellar la punta con un grano de arroz aplastado.",
     "COMER enseguida con las manos, mojando la punta en soja. El alga cruje solo recién hecho."]),
  rec("Maki de pepino y aguacate", 45, "maki vegetal, fresco y sin pescado crudo. Para practicar el enrollado.",
    [...ARROZ, ["1 (unos 200 g)", "Pepino"], ["1 (unos 180 g)", "Aguacate"], ["4 hojas", "Alga nori"], ["Al gusto", "Sésamo tostado y salsa de soja"]],
    [PASO_ARROZ,
     "MONTAR (10 min): nori sobre la esterilla, capa fina de arroz con manos mojadas, tiras de pepino sin semillas y de aguacate en el centro, sésamo por encima.",
     "ENROLLAR apretando suave, sellar con agua y reposar 2 min.",
     "CORTAR con cuchillo mojado en 6-8 piezas. Servir con soja."]),
  rec("Onigiri de atún con mayonesa", 40, "triángulos de arroz rellenos de atún, el bocadillo japonés. Sin esterilla.",
    [...ARROZ, ["2 latas (320 g escurrido)", "Atún en aceite o al natural"], ["3 cdas", "Mayonesa"], ["2 hojas", "Alga nori en tiras"], ["Al gusto", "Sésamo tostado"]],
    [PASO_ARROZ,
     "RELLENO (3 min): atún escurrido desmigado con mayonesa hasta que quede cremoso.",
     "FORMAR (10 min): manos mojadas y con sal, puñado de arroz en la palma, hueco en el centro con una cucharada de atún, cubrir con más arroz y dar forma de triángulo apretando suave.",
     "TERMINAR: tira de nori en la base y sésamo por encima. Comer el mismo día."]),
];
