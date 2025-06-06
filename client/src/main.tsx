import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./lib/simple-compat";
import "./lib/pwa";

createRoot(document.getElementById("root")!).render(<App />);
