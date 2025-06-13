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

// Handle app updates and data migration
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // App has been updated, backup current data
    DataPersistenceManager.backupToIndexedDB();
    window.location.reload();
  });
}

createRoot(document.getElementById("root")!).render(<App />);
