import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { EventCard } from "@/components/event-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, GraduationCap, Users, Camera, Trophy, Music } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Event } from "@shared/schema";

// Using online images for OMS gallery
const omsImages = [
  "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=800", // Tennis courts
  "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=800", // School ceremony
  "https://images.unsplash.com/photo-1577896851231-70ef18881754?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=800", // Students gathering
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&h=800"  // School activities
];

export default function OMS() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isBlurred, setIsBlurred] = useState(true);

  // Note: This should be moved to server-side authentication for better security
  const OMS_PASSWORD = import.meta.env.VITE_OMS_PASSWORD || "oranje2025";

  const { data: omsEvents = [], isLoading } = useQuery<Event[]>({
    queryKey: ["/api/events", { schoolAffiliation: "oranje_meisieskool" }],
    enabled: isAuthenticated,
  });

  // Image rotation effect
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % omsImages.length);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === OMS_PASSWORD) {
      setIsAuthenticated(true);
      setIsBlurred(false);
      localStorage.setItem('oms-authenticated', 'true');
    } else {
      alert("Incorrect password. Please try again.");
    }
  };

  // Check if already authenticated
  useEffect(() => {
    const savedAuth = localStorage.getItem('oms-authenticated');
    if (savedAuth === 'true') {
      setIsAuthenticated(true);
      setIsBlurred(false);
    }
  }, []);

  const categoryStats = omsEvents.reduce((acc, event) => {
    const category = (event as any).category || 'general';
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Hero Section - Always Visible */}
      <section className="relative h-[70vh] overflow-hidden">
        {/* Background Images with Transition */}
        <div className="absolute inset-0">
          {omsImages.map((image, index) => (
            <div
              key={index}
              className={cn(
                "absolute inset-0 transition-opacity duration-1000",
                index === currentImageIndex ? "opacity-100" : "opacity-0"
              )}
            >
              <img
                src={image}
                alt={`Oranje Meisieskool ${index + 1}`}
                className="w-full h-full object-cover"
              />
            </div>
          ))}
          <div className="absolute inset-0 bg-gradient-to-r from-[#2C3E50]/80 to-[#2C3E50]/60"></div>
        </div>

        {/* Hero Content */}
        <div className="relative z-10 flex items-center justify-center h-full">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="flex items-center justify-center mb-6">
              <GraduationCap className="w-16 h-16 text-[#F39C12] mr-4" />
              <div>
                <h1 className="text-4xl md:text-6xl font-bold text-white mb-2">
                  Oranje Meisieskool
                </h1>
                <p className="text-xl md:text-2xl text-[#F39C12] font-semibold">
                  Tradisie • Uitnemendheid • Trots
                </p>
              </div>
            </div>
            
            <p className="text-lg md:text-xl text-gray-200 mb-8 max-w-3xl mx-auto">
              Welkom by die amptelike foto-galery van Oranje Meisieskool. 
              Hier kan jy al ons spesiale oomblikke, prestasies en tradisies herbeleef.
            </p>

            <div className="flex flex-wrap justify-center gap-6 text-white">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#F39C12]" />
                <span className="text-sm md:text-base">Sport Uitnemendheid</span>
              </div>
              <div className="flex items-center gap-2">
                <Music className="w-5 h-5 text-[#F39C12]" />
                <span className="text-sm md:text-base">Kulturele Tradisies</span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#F39C12]" />
                <span className="text-sm md:text-base">Gemeenskapsbetrokkenheid</span>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2">
          <div className="w-6 h-10 border-2 border-white rounded-full flex justify-center">
            <div className="w-1 h-3 bg-white rounded-full mt-2 animate-bounce"></div>
          </div>
        </div>
      </section>

      {/* Authentication Overlay - Always on top and not blurred */}
      {!isAuthenticated && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <Shield className="w-12 h-12 text-[#F39C12]" />
              </div>
              <CardTitle className="text-2xl text-[#2C3E50]">
                Toegang Beperk
              </CardTitle>
              <p className="text-[#6C757D]">
                Hierdie afdeling is slegs beskikbaar vir gemagtigde gebruikers van Oranje Meisieskool
              </p>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="password">Wagwoord</Label>
                  <Input
                    id="password"
                    type="password"
                    placeholder="Voer wagwoord in"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  Toegang Verkry
                </Button>
                <Button 
                  type="button"
                  variant="outline"
                  className="w-full mt-2 border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/5"
                  onClick={() => window.location.href = '/'}
                >
                  Terug na Tuisblad
                </Button>
              </form>
              <p className="text-xs text-[#6C757D] mt-4 text-center">
                Kontak die skool administrateur vir toegang
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Content Section - Blurred if not authenticated */}
      <div className={cn("relative", isBlurred && "filter blur-sm pointer-events-none")}>
        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          {/* Statistics Section */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-12">
            <Card>
              <CardContent className="p-6 text-center">
                <Camera className="w-8 h-8 text-[#F39C12] mx-auto mb-2" />
                <div className="text-2xl font-bold text-[#2C3E50]">{omsEvents.length}</div>
                <div className="text-sm text-[#6C757D]">Gebeure</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6 text-center">
                <Trophy className="w-8 h-8 text-[#F39C12] mx-auto mb-2" />
                <div className="text-2xl font-bold text-[#2C3E50]">{categoryStats.sports || 0}</div>
                <div className="text-sm text-[#6C757D]">Sport</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6 text-center">
                <Music className="w-8 h-8 text-[#F39C12] mx-auto mb-2" />
                <div className="text-2xl font-bold text-[#2C3E50]">{categoryStats.culture || 0}</div>
                <div className="text-sm text-[#6C757D]">Kultuur</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6 text-center">
                <GraduationCap className="w-8 h-8 text-[#F39C12] mx-auto mb-2" />
                <div className="text-2xl font-bold text-[#2C3E50]">{categoryStats.academic || 0}</div>
                <div className="text-sm text-[#6C757D]">Akademies</div>
              </CardContent>
            </Card>
          </div>

          {/* Events Section */}
          <div className="mb-12">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-[#2C3E50] mb-4">
                Ons Spesiale Oomblikke
              </h2>
              <p className="text-lg text-[#6C757D] max-w-2xl mx-auto">
                Ontdek die wonderlike gebeure en prestasies van ons skool gemeenskap
              </p>
            </div>

            {isLoading ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} className="animate-pulse">
                    <div className="bg-gray-200 h-48 rounded-lg mb-4"></div>
                    <div className="bg-gray-200 h-4 rounded mb-2"></div>
                    <div className="bg-gray-200 h-4 rounded w-3/4"></div>
                  </div>
                ))}
              </div>
            ) : omsEvents.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                {omsEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
                    Geen Gebeure Nog Nie
                  </h3>
                  <p className="text-[#6C757D]">
                    Nuwe gebeure sal binnekort beskikbaar wees
                  </p>
                </CardContent>
              </Card>
            )}
          </div>

          {/* School Information */}
          <Card className="bg-gradient-to-r from-[#2C3E50] to-[#2C3E50]/80 text-white">
            <CardContent className="p-8">
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div>
                  <h3 className="text-2xl font-bold mb-4">Oor Oranje Meisieskool</h3>
                  <p className="text-gray-200 mb-4">
                    Oranje Meisieskool is 'n trotse instelling wat uitnemendheid in alle aspekte 
                    van onderwys bevorder. Ons leerders presteer uitstekend in sport, kultuur en akademie.
                  </p>
                  <Button 
                    variant="outline" 
                    className="border-white text-white hover:bg-white hover:text-[#2C3E50]"
                    onClick={() => window.open('https://oranjemeisies.co.za/', '_blank')}
                  >
                    Besoek Ons Webwerf
                  </Button>
                </div>
                <div className="text-center">
                  <GraduationCap className="w-32 h-32 text-[#F39C12] mx-auto mb-4" />
                  <p className="text-lg font-semibold">Tradisie sedert 1904</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}