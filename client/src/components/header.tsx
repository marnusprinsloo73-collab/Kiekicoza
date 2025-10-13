import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Search, User, LogOut, ShoppingCart, Shield, Upload, Plus, ChevronDown, GraduationCap } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { CurrencySelector } from "@/components/currency-selector";
import { NotificationBell } from "@/components/notification-bell";
import { CreateEventModal } from "@/components/create-event-modal";
import logoImage from "@assets/Kieki - Logo-01_1752659032135.png";

export function Header() {
  const [location] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [schools, setSchools] = useState<Array<{id: number, schoolName: string, schoolCode: string}>>([]);
  const [mobileSchoolsOpen, setMobileSchoolsOpen] = useState(false);

  const { user, logout, isAuthenticated, isPhotographer } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isSuperAdmin = user?.role === 'super_admin';
  const isSchoolAdmin = user?.role === 'school';
  const canUpload = isPhotographer || isAdmin || isSuperAdmin || isSchoolAdmin;
  const { totalItems } = useCart();

  // Fetch schools list for dropdown
  useEffect(() => {
    fetch('/api/schools')
      .then(res => res.json())
      .then(data => setSchools(data))
      .catch(err => console.error('Failed to fetch schools:', err));
  }, []);

  const navigation = [
    { name: "Home", href: "/" },
    { name: "Browse Events", href: "/events" },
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
            <form 
              className="relative w-full"
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  window.location.href = `/search?q=${encodeURIComponent(searchQuery)}`;
                }
              }}
            >
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-[#6C757D] w-4 h-4" />
              <Input
                type="text"
                placeholder="Search events, photos, or teams..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    window.location.href = `/search?q=${encodeURIComponent(searchQuery)}`;
                  }
                }}
                className="pl-10"
              />
            </form>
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
            
            {/* Schools Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center text-sm font-medium transition-colors hover:text-[#2C3E50] text-[#6C757D]">
                <GraduationCap className="w-4 h-4 mr-1" />
                Schools
                <ChevronDown className="w-3 h-3 ml-1" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                {schools.length > 0 ? (
                  schools.map((school) => (
                    <DropdownMenuItem key={school.id} asChild>
                      <Link href={`/schools/${school.schoolCode}`} className="w-full">
                        {school.schoolName}
                      </Link>
                    </DropdownMenuItem>
                  ))
                ) : (
                  <DropdownMenuItem disabled>
                    No schools available
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            
            {/* Upload icon and Create Event button for authorized users only */}
            {isAuthenticated && canUpload && (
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

          {/* Mobile Icons */}
          <div className="md:hidden flex items-center space-x-2">
            <Link href="/search">
              <Button variant="ghost" size="sm" className="p-2">
                <Search className="w-5 h-5" />
              </Button>
            </Link>
            
            {/* Mobile Schools Sheet */}
            <Sheet open={mobileSchoolsOpen} onOpenChange={setMobileSchoolsOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="p-2" data-testid="button-mobile-schools">
                  <GraduationCap className="w-5 h-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-80">
                <SheetHeader>
                  <SheetTitle className="flex items-center text-[#2C3E50]">
                    <GraduationCap className="w-5 h-5 mr-2" />
                    School Pages
                  </SheetTitle>
                  <SheetDescription>
                    Browse and access school photo galleries
                  </SheetDescription>
                </SheetHeader>
                <div className="mt-6 space-y-2">
                  {schools.length > 0 ? (
                    schools.map((school) => (
                      <Link 
                        key={school.id} 
                        href={`/schools/${school.schoolCode}`}
                        onClick={() => setMobileSchoolsOpen(false)}
                        data-testid={`link-school-${school.schoolCode}`}
                      >
                        <div className="p-3 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer border border-gray-200">
                          <p className="font-medium text-[#2C3E50]">{school.schoolName}</p>
                          <p className="text-sm text-[#6C757D]">/{school.schoolCode}</p>
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-center py-8 text-[#6C757D]">
                      No schools available
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
