import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth-fixed";
import { CartProvider } from "@/hooks/use-cart";
import { CurrencyProvider } from "@/hooks/use-currency";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { BottomMobileNav } from "@/components/bottom-mobile-nav";
import { NotificationToast } from "@/components/notification-toast";
import { ScrollToTop } from "@/hooks/use-scroll-to-top";
import { PWAInstallButton } from "@/components/pwa-install-button";
import { PWAUpdateNotification } from "@/components/pwa-update-notification";
import { OfflineIndicator } from "@/components/offline-indicator";
import { MobileToastContainer, useMobileToast } from "@/components/mobile-toast";
import Home from "@/pages/home";
import Events from "@/pages/events";
import EventDetail from "@/pages/event-detail";
import Dashboard from "@/pages/dashboard";
import Upload from "@/pages/upload";
import PhotoUpload from "@/pages/photo-upload";
import PhotographerOnboarding from "@/pages/photographer-onboarding";
import PhotographerProfile from "@/pages/photographer-profile";
import SearchPage from "@/pages/search";
import Checkout from "@/pages/checkout";
import Analytics from "@/pages/analytics";
import Auth from "@/pages/auth";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import CreateEvent from "@/pages/create-event-fixed";
import EditEvent from "@/pages/edit-event-fixed";
import CheckoutSuccess from "@/pages/checkout-success";
import CheckoutCancel from "@/pages/checkout-cancel";
import Downloads from "@/pages/downloads";
import PurchaseHistory from "@/pages/purchase-history";
import OMS from "@/pages/oms";
import AdminMigration from "@/pages/admin-migration";
import AdminDashboard from "@/pages/admin-dashboard";
import Collaborators from "@/pages/collaborators";
import { ShareEventPage } from "@/pages/share-event";
import EnhancedFolderManagement from "@/pages/enhanced-folder-management";
import PriceManagement from "@/pages/price-management";
import AcceptCollaborationInvite from "@/pages/accept-collaboration-invite";
import LegalPage from "@/pages/legal";
import NotFound from "@/pages/not-found";
import SchoolPage from "@/pages/school-page";
import PhotoDetail from "@/pages/photo-detail";
import SchoolSetupTest from "@/pages/school-setup-test";
import ParentCommunicationTest from "@/pages/parent-communication-test";
import PrivacySafetyTest from "@/pages/privacy-safety-test";

function Router() {
  const { toasts, removeToast } = useMobileToast();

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
          <Route path="/events/:eventId/folders" component={EnhancedFolderManagement} />
          <Route path="/events/:eventId/accept-invite/:token" component={AcceptCollaborationInvite} />
          <Route path="/events/:eventSlug/photo/:photoId" component={PhotoDetail} />
          <Route path="/photo/:photoId" component={PhotoDetail} />
          <Route path="/search" component={SearchPage} />
          <Route path="/checkout" component={Checkout} />
          <Route path="/checkout-success" component={CheckoutSuccess} />
          <Route path="/checkout-cancel" component={CheckoutCancel} />
          <Route path="/downloads" component={Downloads} />
          <Route path="/purchase-history" component={PurchaseHistory} />
          <Route path="/oms" component={OMS} />
          <Route path="/analytics" component={Analytics} />
          <Route path="/admin/migration" component={AdminMigration} />
          <Route path="/admin/dashboard" component={AdminDashboard} />
          <Route path="/dashboard" component={Dashboard} />
          <Route path="/upload" component={Upload} />
          <Route path="/photographer-onboarding" component={PhotographerOnboarding} />
          <Route path="/photographer/:photographerId" component={PhotographerProfile} />
          <Route path="/auth" component={Auth} />
          <Route path="/forgot-password" component={ForgotPassword} />
          <Route path="/reset-password" component={ResetPassword} />
          <Route path="/create-event" component={CreateEvent} />
          <Route path="/edit-event/:id" component={EditEvent} />
          <Route path="/events/:eventId/collaborators" component={Collaborators} />
          <Route path="/price-management" component={PriceManagement} />
          <Route path="/legal" component={LegalPage} />
          <Route path="/schools/:schoolCode" component={SchoolPage} />
          <Route path="/school-setup-test" component={SchoolSetupTest} />
          <Route path="/parent-communication-test" component={ParentCommunicationTest} />
          <Route path="/privacy-safety-test" component={PrivacySafetyTest} />
          <Route component={NotFound} />
        </Switch>
      </main>
      <Footer />
      <BottomMobileNav />
      <NotificationToast />
      <MobileToastContainer toasts={toasts} onRemove={removeToast} />
      <PWAInstallButton />
      <PWAUpdateNotification />
      <OfflineIndicator />
    </div>
  );
}

function App() {
  return (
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
  );
}

export default App;
