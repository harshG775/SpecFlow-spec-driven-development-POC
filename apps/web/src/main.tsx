import "@xyflow/react/dist/style.css";
import "./index.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

/** The shadcn dark tokens hang off a `.dark` class; keep it in step with the OS setting. */
const scheme = window.matchMedia("(prefers-color-scheme: dark)");
const applyScheme = () => document.documentElement.classList.toggle("dark", scheme.matches);
applyScheme();
scheme.addEventListener("change", applyScheme);

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");
createRoot(root).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
