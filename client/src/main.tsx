import { createRoot } from "react-dom/client";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import "./index.css";

// Simple app without complex providers to test basic functionality
function SimpleApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen bg-background">
        <header className="border-b">
          <div className="container mx-auto px-4 py-4">
            <h1 className="text-2xl font-bold">Kieki Photo Marketplace</h1>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8">
          <Switch>
            <Route path="/">
              <div>
                <h2 className="text-xl mb-4">Welcome to Kieki</h2>
                <p>Professional event photography marketplace</p>
              </div>
            </Route>
            <Route>
              <div>Page not found</div>
            </Route>
          </Switch>
        </main>
      </div>
    </QueryClientProvider>
  );
}

createRoot(document.getElementById("root")!).render(<SimpleApp />);
