import { Link, useLocation } from "wouter";
import { Home, Calendar, Upload, User, ShoppingCart, Shield, Search, Plus, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth-fixed";
import { useCart } from "@/hooks/use-cart";
import { CreateEventModal } from "@/components/create-event-modal";
import { Badge } from "@/components/ui/badge";

export function BottomMobileNav() {
  const [location] = useLocation();
  const { user, isAuthenticated, isPhotographer } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isSuperAdmin = user?.role === 'super_admin';
  const isSchoolAdmin = user?.role === 'school';
  const canUpload = isPhotographer || isAdmin || isSuperAdmin || isSchoolAdmin;
  const { totalItems } = useCart();

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  interface NavItem {
    name: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    badge?: number;
  }

  // Streamlined navigation items - only essential actions
  const getNavItems = (): NavItem[] => {
    const baseItems: NavItem[] = [
      { name: "Home", href: "/", icon: Home, label: "Home" },
      { name: "Events", href: "/events", icon: Calendar, label: "Events" },
    ];

    if (isAuthenticated) {
      baseItems.push({ name: "Dashboard", href: "/dashboard", icon: User, label: "Profile" });
    } else {
      baseItems.push({ name: "Login", href: "/auth", icon: User, label: "Login" });
    }

    // Cart with badge
    baseItems.push({ 
      name: "Cart", 
      href: "/checkout", 
      icon: ShoppingCart, 
      label: "Cart",
      badge: totalItems > 0 ? totalItems : undefined
    });

    return baseItems;
  };

  const navItems = getNavItems();

  // Don't show on desktop
  return (
    <div className="md:hidden">
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 shadow-lg z-50 safe-area-bottom">
        <div className="flex items-center justify-between px-4 py-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            
            return (
              <Link key={item.name} href={item.href}>
                <div className={`flex flex-col items-center justify-center min-w-[56px] py-1 px-2 rounded-xl transition-all duration-200 ${
                  active 
                    ? 'bg-[#F39C12]/10 text-[#F39C12]' 
                    : 'text-gray-500 hover:text-[#F39C12] hover:bg-gray-50'
                }`}>
                  <div className="relative mb-1">
                    <Icon className={`w-6 h-6 ${active ? 'scale-110' : ''} transition-transform`} />
                    {item.badge && (
                      <Badge className="absolute -top-2 -right-2 bg-[#F39C12] text-white text-xs min-w-[18px] h-[18px] rounded-full flex items-center justify-center p-0 font-medium">
                        {item.badge > 99 ? '99+' : item.badge}
                      </Badge>
                    )}
                  </div>
                  <span className={`text-xs font-medium ${active ? 'text-[#F39C12]' : 'text-gray-600'}`}>
                    {item.label}
                  </span>
                </div>
              </Link>
            );
          })}
          
          {/* Central Action Button - Context Aware */}
          {isAuthenticated && (
            <div className="flex flex-col items-center justify-center">
              {canUpload ? (
                <CreateEventModal>
                  <div className="w-14 h-14 bg-[#F39C12] hover:bg-[#F39C12]/90 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 hover:scale-105">
                    <Plus className="w-7 h-7 text-white" />
                  </div>
                </CreateEventModal>
              ) : (
                <Link href="/search">
                  <div className={`w-14 h-14 bg-[#F39C12] hover:bg-[#F39C12]/90 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 hover:scale-105 ${
                    isActive("/search") ? 'bg-[#E67E22]' : ''
                  }`}>
                    <Search className="w-7 h-7 text-white" />
                  </div>
                </Link>
              )}
              <span className="text-xs font-medium text-[#F39C12] mt-1">
                {canUpload ? 'Create' : 'Search'}
              </span>
            </div>
          )}
        </div>
        
        {/* Secondary Actions - Slide Up Overlay */}
        {isAuthenticated && (
          <div className="absolute bottom-full left-0 right-0 transform translate-y-2 opacity-0 hover:opacity-100 hover:translate-y-0 transition-all duration-300 pointer-events-none hover:pointer-events-auto">
            <div className="flex justify-center mb-2">
              <div className="flex items-center gap-3 bg-white rounded-full shadow-lg border border-gray-100 px-4 py-2">
                {canUpload && (
                  <Link href="/upload">
                    <div className={`p-3 rounded-full transition-colors ${
                      isActive("/upload") ? 'bg-[#F39C12] text-white' : 'text-gray-500 hover:text-[#F39C12] hover:bg-gray-50'
                    }`}>
                      <Upload className="w-5 h-5" />
                    </div>
                  </Link>
                )}
                
                {isAdmin && (
                  <Link href="/admin/dashboard">
                    <div className={`p-3 rounded-full transition-colors ${
                      isActive("/admin") ? 'bg-[#F39C12] text-white' : 'text-gray-500 hover:text-[#F39C12] hover:bg-gray-50'
                    }`}>
                      <Shield className="w-5 h-5" />
                    </div>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}