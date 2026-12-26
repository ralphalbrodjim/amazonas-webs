import { createRoot } from "react-dom/client";
import { Favoritos } from "./favoritos";
import "./favoritos.css";

const root = document.getElementById("root");
if (!root) throw new Error("No se encontró #root");
createRoot(root).render(<Favoritos />);
