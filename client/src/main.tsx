import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// Remove problematic imports temporarily to fix rollback
// import "./lib/simple-compat";
// import "./lib/pwa";

createRoot(document.getElementById("root")!).render(<App />);
