import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import Home from "@/pages/home";
import Events from "@/pages/events";
import EventDetail from "@/pages/event-detail";
import Dashboard from "@/pages/dashboard";
import Upload from "@/pages/upload";
import PhotoUpload from "@/pages/photo-upload";
import SearchPage from "@/pages/search";
import Checkout from "@/pages/checkout";
import Analytics from "@/pages/analytics";
import Auth from "@/pages/auth";
import CreateEvent from "@/pages/create-event";
import EditEvent from "@/pages/edit-event";
import CheckoutSuccess from "@/pages/checkout-success";
import CheckoutCancel from "@/pages/checkout-cancel";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white border-b">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-xl font-bold">Kieki Photo Marketplace</h1>
        </div>
      </header>
      <main className="flex-1">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/events" component={Events} />
          <Route path="/events/:id" component={EventDetail} />
          <Route path="/events/:eventId/upload" component={PhotoUpload} />
          <Route path="/search" component={SearchPage} />
          <Route path="/checkout" component={Checkout} />
          <Route path="/checkout/success" component={CheckoutSuccess} />
          <Route path="/checkout/cancel" component={CheckoutCancel} />
          <Route path="/analytics" component={Analytics} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/upload" component={Upload} />
          <Route path="/auth" component={Auth} />
          <Route path="/create-event" component={CreateEvent} />
          <Route path="/edit-event/:id" component={EditEvent} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <footer className="bg-gray-100 border-t">
        <div className="container mx-auto px-4 py-4 text-center text-sm text-gray-600">
          Kieki Photo Marketplace - Minimal Mode
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
    </QueryClientProvider>
  );
}

export default App;