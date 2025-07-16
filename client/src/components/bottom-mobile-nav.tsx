import { Link, useLocation } from "wouter";
import { Home, Calendar, Upload, User, ShoppingCart, Shield, Search, Plus, Users } from "lucide-react";
import { useAuth } from "@/hooks/use-auth-new";
import { useCart } from "@/hooks/use-cart";
import { CreateEventModal } from "@/components/create-event-modal";
import { Badge } from "@/components/ui/badge";

export function BottomMobileNav() {
  const [location] = useLocation();
  const { user, isAuthenticated, isPhotographer } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { totalItems } = useCart();

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  const navItems = [
    { name: "Home", href: "/", icon: Home },
    { name: "Events", href: "/events", icon: Calendar },
    { name: "Search", href: "/search", icon: Search },
    ...(isAuthenticated ? [{ name: "Dashboard", href: "/dashboard", icon: User }] : [{ name: "Login", href: "/auth", icon: User }]),
    { name: "Cart", href: "/checkout", icon: ShoppingCart },
  ];

  // Don't show on desktop
  return (
    <div className="md:hidden">
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-50">
        <div className="flex items-center justify-around px-2 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            
            return (
              <Link key={item.name} href={item.href}>
                <div className={`flex flex-col items-center justify-center p-2 rounded-lg transition-colors ${
                  active ? 'text-[#F39C12]' : 'text-gray-500 hover:text-[#F39C12]'
                }`}>
                  <div className="relative">
                    <Icon className="w-6 h-6" />
                    {item.name === "Cart" && totalItems > 0 && (
                      <Badge className="absolute -top-2 -right-2 bg-[#F39C12] text-white text-xs w-5 h-5 rounded-full flex items-center justify-center p-0">
                        {totalItems}
                      </Badge>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
          
          {/* Upload action */}
          {isAuthenticated && (
            <Link href="/upload">
              <div className={`flex flex-col items-center justify-center p-2 rounded-lg transition-colors ${
                isActive("/upload") ? 'text-[#F39C12]' : 'text-gray-500 hover:text-[#F39C12]'
              }`}>
                <Upload className="w-6 h-6" />
              </div>
            </Link>
          )}
          
          {/* Create Event action for photographers */}
          {isAuthenticated && isPhotographer && (
            <CreateEventModal>
              <div className="flex flex-col items-center justify-center p-2 rounded-lg transition-colors text-gray-500 hover:text-[#F39C12]">
                <Plus className="w-6 h-6" />
              </div>
            </CreateEventModal>
          )}
          
          {/* Admin panel for admins */}
          {isAdmin && (
            <Link href="/admin/dashboard">
              <div className={`flex flex-col items-center justify-center p-2 rounded-lg transition-colors ${
                isActive("/admin") ? 'text-[#F39C12]' : 'text-gray-500'
              }`}>
                <Shield className="w-6 h-6" />
              </div>
            </Link>
          )}
        </div>
      </div>
      
      {/* Bottom padding to prevent content from being hidden behind the nav */}
      <div className="h-20"></div>
    </div>
  );
}