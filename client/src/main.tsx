import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./lib/simple-compat";
import "./lib/pwa";
import "./lib/pwa-utils";
import "./lib/error-handler";
import "./lib/pwa-enhanced";

createRoot(document.getElementById("root")!).render(<App />);
