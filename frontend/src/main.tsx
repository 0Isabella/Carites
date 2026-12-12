import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import App from "./App.tsx";
import { MusicaProvider } from "./lib/musica";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MusicaProvider>
      <App />
    </MusicaProvider>
  </StrictMode>,
);