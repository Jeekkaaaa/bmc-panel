import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@/shared/styles/fonts";
import "@/shared/styles/tokens.css";
import "@/shared/styles/global.css";
import { App } from "@/app/App";
import { basePath } from "@/shared/config/base";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <BrowserRouter basename={basePath() || "/"}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
