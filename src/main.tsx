
import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import { initI18n } from "./lib/i18n";
import "./styles/index.css";

void initI18n().then(() => {
  createRoot(document.getElementById("root")!).render(<App />);
});
