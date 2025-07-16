import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Search, Menu, User, LogOut, ShoppingCart, Shield, Upload, Plus } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { CurrencySelector } from "@/components/currency-selector";
import { NotificationBell } from "@/components/notification-bell";
import { CreateEventModal } from "@/components/create-event-modal";
import logoImage from "@assets/Kieki - Logo-01_1752659032135.png";

export function Header() {
  const [location] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout, isAuthenticated, isPhotographer } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { totalItems } = useCart();

  const navigation = [
    { name: "Home", href: "/" },
    { name: "Browse Events", href: "/events" },
    { name: "OMS", href: "/oms" },
    ...(isAuthenticated ? [{ name: "Dashboard", href: "/dashboard" }] : []),
  ];

  const isActive = (href: string) => {
    if (href === "/") return location === "/";
    return location.startsWith(href);
  };

  return (
    <header className="bg-white shadow-sm border-b sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center">
            <img 
              src={logoImage}
              alt="Kieki Logo"
              className="h-16 w-auto"
            />
          </Link>

          {/* Desktop Search */}
          <div className="hidden md:flex flex-1 max-w-lg mx-8">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D] w-4 h-4" />
              <Input
                type="text"
                placeholder="Search events, photos, or teams..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-6">
            {navigation.slice(1).map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className={`text-sm font-medium transition-colors hover:text-[#2C3E50] ${
                  isActive(item.href) ? "text-[#2C3E50]" : "text-[#6C757D]"
                }`}
              >
                {item.name}
              </Link>
            ))}
            
            {/* Upload icon and Create Event button for authenticated users */}
            {isAuthenticated && (
              <div className="flex items-center space-x-2">
                <Button asChild variant="ghost" size="sm" className="p-2" title="Upload Photos">
                  <Link href="/upload">
                    <Upload className="w-4 h-4" />
                  </Link>
                </Button>
                
                <CreateEventModal>
                  <Button 
                    size="sm" 
                    className="bg-[#F39C12] hover:bg-[#F39C12]/90 text-white rounded-full w-8 h-8 p-0 flex items-center justify-center"
                    title="Create Event"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </CreateEventModal>
              </div>
            )}
            
            {/* Currency Selector */}
            <CurrencySelector />
            
            {/* Notification Bell */}
            <NotificationBell />
            
            {/* Admin icon - only for admin users */}
            {isAdmin && (
              <Button asChild variant="ghost" size="sm" className="p-2" title="Admin Dashboard">
                <Link href="/admin/dashboard">
                  <Shield className="w-4 h-4 text-red-600" />
                </Link>
              </Button>
            )}
            
            {/* Cart indicator */}
            <Button asChild variant="ghost" size="sm" className="relative p-2">
              <Link href="/checkout">
                <ShoppingCart className="w-4 h-4" />
                {totalItems > 0 && (
                  <Badge className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-[#F39C12] hover:bg-[#F39C12] text-xs p-0 flex items-center justify-center">
                    {totalItems}
                  </Badge>
                )}
              </Link>
            </Button>

            {/* Authentication buttons */}
            {isAuthenticated ? (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-[#6C757D]">
                  {user?.firstName || user?.email}
                </span>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="p-2"
                  onClick={() => logout()}
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <Button asChild variant="ghost" size="sm" className="p-2">
                <Link href="/auth">
                  <User className="w-4 h-4" />
                </Link>
              </Button>
            )}
          </div>

          {/* Mobile Menu */}
          <div className="md:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="p-2">
                  <Menu className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-80">
                <div className="flex flex-col space-y-4 mt-6">
                  {/* Mobile Search */}
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D] w-4 h-4" />
                    <Input
                      type="text"
                      placeholder="Search..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>

                  {/* Mobile Navigation */}
                  <nav className="flex flex-col space-y-2">
                    {navigation.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                          isActive(item.href)
                            ? "bg-[#F39C12]/10 text-[#2C3E50]"
                            : "text-[#6C757D] hover:text-[#2C3E50] hover:bg-[#F8F9FA]"
                        }`}
                      >
                        {item.name}
                      </Link>
                    ))}
                    
                    {/* Show Upload link only for authenticated users in mobile menu */}
                    {isAuthenticated && (
                      <Link
                        href="/upload"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                          isActive("/upload")
                            ? "bg-[#F39C12]/10 text-[#2C3E50]"
                            : "text-[#6C757D] hover:text-[#2C3E50] hover:bg-[#F8F9FA]"
                        }`}
                      >
                        Upload
                      </Link>
                    )}
                    
                    {/* Mobile Cart Link */}
                    <Link
                      href="/checkout"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-between ${
                        isActive("/checkout")
                          ? "bg-[#F39C12]/10 text-[#2C3E50]"
                          : "text-[#6C757D] hover:text-[#2C3E50] hover:bg-[#F8F9FA]"
                      }`}
                    >
                      <span className="flex items-center">
                        <ShoppingCart className="w-4 h-4 mr-2" />
                        Cart
                      </span>
                      {totalItems > 0 && (
                        <Badge className="bg-[#F39C12] hover:bg-[#F39C12] text-xs">
                          {totalItems}
                        </Badge>
                      )}
                    </Link>
                  </nav>

                  <div className="pt-4 border-t">
                    {isAuthenticated ? (
                      <div className="space-y-2">
                        <div className="text-sm text-[#6C757D] px-3">
                          Signed in as {user?.firstName || user?.email}
                        </div>
                        <Button 
                          className="w-full bg-red-600 hover:bg-red-700"
                          onClick={() => {
                            logout();
                            setIsMobileMenuOpen(false);
                          }}
                        >
                          Sign Out
                        </Button>
                      </div>
                    ) : (
                      <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
                        <Link href="/auth" onClick={() => setIsMobileMenuOpen(false)}>Sign In</Link>
                      </Button>
                    )}
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Mobile Search */}
        <div className="md:hidden pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D] w-4 h-4" />
            <Input
              type="text"
              placeholder="Search events, photos, or teams..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>
      </div>
    </header>
  );
}
