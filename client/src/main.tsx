import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./lib/simple-compat";
import "./lib/pwa";
import "./lib/pwa-utils";
import { DataPersistenceManager } from "./lib/data-persistence";
import { MobileOptimizationManager } from "./lib/mobile-optimizations";

// Initialize mobile optimizations and data persistence
MobileOptimizationManager.init();
DataPersistenceManager.init();

// Service worker disabled to fix routing issues
// if ('serviceWorker' in navigator) {
//   navigator.serviceWorker.addEventListener('controllerchange', () => {
//     DataPersistenceManager.backupToIndexedDB();
//     window.location.reload();
//   });
// }

createRoot(document.getElementById("root")!).render(<App />);
