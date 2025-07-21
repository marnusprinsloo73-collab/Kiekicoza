import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./lib/simple-compat";
// Import Service Worker manager
import "./lib/service-worker";
import { DataPersistenceManager } from "./lib/data-persistence";
import { MobileOptimizationManager } from "./lib/mobile-optimizations";

// Initialize mobile optimizations and data persistence
MobileOptimizationManager.init();
DataPersistenceManager.init();

// Service worker is handled by imported module above

createRoot(document.getElementById("root")!).render(<App />);
