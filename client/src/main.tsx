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

// Enable service worker with proper handling
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    DataPersistenceManager.backupToIndexedDB();
    // Don't auto-reload, just show update notification
    window.dispatchEvent(new CustomEvent('sw-updated'));
  });
}

createRoot(document.getElementById("root")!).render(<App />);
