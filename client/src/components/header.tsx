import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Search, Menu, User, LogOut, ShoppingCart, Globe } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { CurrencySelector } from "@/components/currency-selector";
import { NotificationBell } from "@/components/notification-bell";

export function Header() {
  const [location] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user, logout, isAuthenticated, isPhotographer } = useAuth();
  const { totalItems } = useCart();
  


  const navigation = [
    { name: "Home", href: "/" },
    { name: "Browse Events", href: "/events" },
    { name: "OMS", href: "/oms" },
    ...(isAuthenticated ? [
      { name: "Dashboard", href: "/dashboard" },
      { name: "PWA", href: "/pwa" }
    ] : []),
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
            {location.startsWith("/oms") ? (
              <img 
                src="/assets/oms/Skoolwapen-Oranje.png" 
                alt="Oranje Meisieskool Logo" 
                className="h-10"
                onError={(e) => {
                  console.log("Logo failed to load:", e);
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              <div className="text-2xl font-bold text-[#2C3E50] relative">
                k<span className="relative">i<span className="absolute -top-1 -right-1 w-2 h-2 bg-[#F39C12] rounded-full"></span></span>eki
              </div>
            )}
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
            
            {/* Show Upload button only for authenticated users */}
            {isAuthenticated && (
              <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                <Link href="/upload">Upload</Link>
              </Button>
            )}
            
            {/* Currency Selector */}
            <CurrencySelector />
            
            {/* Notification Bell */}
            <NotificationBell />
            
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
              <SheetContent side="right" className="w-80 p-0">
                <div className="flex flex-col h-full">
                  {/* Header with Logo */}
                  <div className="px-6 py-4 border-b bg-[#F8F9FA]">
                    <div className="text-xl font-bold text-[#2C3E50]">
                      k<span className="relative">i<span className="absolute -top-1 -right-1 w-1.5 h-1.5 bg-[#F39C12] rounded-full"></span></span>eki
                    </div>
                    <p className="text-xs text-[#6C757D] mt-1">Photography Platform</p>
                  </div>

                  {/* User Info Section */}
                  {isAuthenticated && (
                    <div className="px-6 py-4 bg-[#F39C12]/5 border-b">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-[#F39C12] rounded-full flex items-center justify-center">
                          <User className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="font-medium text-[#2C3E50] text-sm">
                            {user?.firstName || user?.email}
                          </p>
                          <p className="text-xs text-[#6C757D] capitalize">
                            {user?.role || 'User'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Search Section */}
                  <div className="px-6 py-4 border-b">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D] w-4 h-4" />
                      <Input
                        type="text"
                        placeholder="Search events, photos..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 bg-[#F8F9FA] border-0"
                      />
                    </div>
                  </div>

                  {/* Navigation Section */}
                  <nav className="flex-1 px-6 py-4">
                    <div className="space-y-1">
                      {navigation.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`flex items-center px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                            isActive(item.href)
                              ? "bg-[#F39C12] text-white shadow-sm"
                              : "text-[#6C757D] hover:text-[#2C3E50] hover:bg-[#F8F9FA]"
                          }`}
                        >
                          {item.name}
                        </Link>
                      ))}
                      
                      {/* Upload link for authenticated users */}
                      {isAuthenticated && (
                        <Link
                          href="/upload"
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={`flex items-center px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                            isActive("/upload")
                              ? "bg-[#F39C12] text-white shadow-sm"
                              : "text-[#6C757D] hover:text-[#2C3E50] hover:bg-[#F8F9FA]"
                          }`}
                        >
                          Upload Photos
                        </Link>
                      )}
                      
                      {/* Cart link with enhanced styling */}
                      <Link
                        href="/checkout"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-3 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                          isActive("/checkout")
                            ? "bg-[#F39C12] text-white shadow-sm"
                            : "text-[#6C757D] hover:text-[#2C3E50] hover:bg-[#F8F9FA]"
                        }`}
                      >
                        <span className="flex items-center">
                          <ShoppingCart className="w-4 h-4 mr-3" />
                          Shopping Cart
                        </span>
                        {totalItems > 0 && (
                          <Badge className={`text-xs px-2 py-1 ${
                            isActive("/checkout") 
                              ? "bg-white text-[#F39C12]" 
                              : "bg-[#F39C12] text-white"
                          }`}>
                            {totalItems}
                          </Badge>
                        )}
                      </Link>
                    </div>
                  </nav>

                  {/* Footer Section */}
                  <div className="px-6 py-4 border-t mt-auto">
                    {/* Currency Display */}
                    <div className="flex items-center justify-center mb-4 text-sm text-[#6C757D]">
                      <Globe className="w-4 h-4 mr-2" />
                      South African Rand (ZAR)
                    </div>
                    
                    {/* Authentication */}
                    {isAuthenticated ? (
                      <Button 
                        className="w-full bg-red-600 hover:bg-red-700 text-white"
                        onClick={() => {
                          logout();
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <LogOut className="w-4 h-4 mr-2" />
                        Sign Out
                      </Button>
                    ) : (
                      <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90 text-white">
                        <Link href="/auth" onClick={() => setIsMobileMenuOpen(false)}>
                          <User className="w-4 h-4 mr-2" />
                          Sign In
                        </Link>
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
