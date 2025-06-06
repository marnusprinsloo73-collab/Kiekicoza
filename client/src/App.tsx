import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth";
import { CartProvider } from "@/hooks/use-cart";
import { CurrencyProvider } from "@/hooks/use-currency";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { RouteGuard } from "@/components/route-guard";
import { NotificationToast } from "@/components/notification-toast";
import { ScrollToTop } from "@/hooks/use-scroll-to-top";
import { PWAInstallPrompt, PWAUpdatePrompt } from "@/components/pwa-install-prompt";
import { NetworkStatus, OfflineBanner } from "@/components/network-status";
import { ErrorNotification, ErrorBoundary } from "@/components/error-notification";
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
import Downloads from "@/pages/downloads";
import OMS from "@/pages/oms";
import PWADashboard from "@/pages/pwa-dashboard";
import { ShareEventPage } from "@/pages/share-event";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      <Header />
      <main className="flex-1">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/events" component={Events} />
          <Route path="/events/:id" component={EventDetail} />
          <Route path="/events/:id/share" component={ShareEventPage} />
          <Route path="/events/:eventId/upload" component={PhotoUpload} />
          <Route path="/search" component={SearchPage} />
          <Route path="/checkout" component={Checkout} />
          <Route path="/checkout/success" component={CheckoutSuccess} />
          <Route path="/checkout/cancel" component={CheckoutCancel} />
          <Route path="/downloads" component={Downloads} />
          <Route path="/oms" component={OMS} />
          <Route path="/pwa" component={PWADashboard} />
          <Route path="/analytics" component={Analytics} />
          <Route path="/dashboard">
            <RouteGuard requireAuth={true} requireRole="photographer">
              <Dashboard />
            </RouteGuard>
          </Route>
          <Route path="/upload">
            <RouteGuard requireAuth={true} requireRole="photographer">
              <Upload />
            </RouteGuard>
          </Route>
          <Route path="/auth" component={Auth} />
          <Route path="/create-event">
            <RouteGuard requireAuth={true} requireRole="photographer">
              <CreateEvent />
            </RouteGuard>
          </Route>
          <Route path="/edit-event/:id">
            <RouteGuard requireAuth={true} requireRole="photographer">
              <EditEvent />
            </RouteGuard>
          </Route>
          <Route component={NotFound} />
        </Switch>
      </main>
      <Footer />
      <NotificationToast />
      <ErrorNotification />
      <PWAInstallPrompt />
      <PWAUpdatePrompt />
      <NetworkStatus />
      <OfflineBanner />
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <CurrencyProvider>
            <CartProvider>
              <TooltipProvider>
                <Toaster />
                <Router />
              </TooltipProvider>
            </CartProvider>
          </CurrencyProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
