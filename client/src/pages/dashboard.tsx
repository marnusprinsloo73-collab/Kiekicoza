import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Calendar, 
  MapPin, 
  Users, 
  Image, 
  Star, 
  ExternalLink,
  Camera,
  UserCheck,
  Clock,
  TrendingUp,
  Settings,
  X,
  User,
  Trash2,
  MessageCircle, 
  Phone, 
  Globe, 
  Share2, 
  Edit, 
  CheckCircle, 
  Award, 
  Instagram, 
  Facebook, 
  Twitter
} from "lucide-react";
import { EventCard } from "@/components/event-card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import WhatsAppService from "@/lib/whatsapp";
import { OnboardingTour } from "@/components/onboarding-tour";
import { PhotographerProfilePrompt } from "@/components/photographer-profile-prompt";

// Photographer Profile Tab Component
function PhotographerProfileTab({ userId }: { userId: number }) {
  const { data: photographerProfile, isLoading } = useQuery({
    queryKey: [`/api/photographer-profiles/${userId}`],
    enabled: !!userId,
  });

  const { data: photographerEvents } = useQuery({
    queryKey: [`/api/users/${userId}/events`],
    enabled: !!userId,
  });

  const [, setLocation] = useLocation();

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
            <p className="text-[#6C757D]">Loading your profile...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!photographerProfile) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="text-center">
            <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-[#6C757D] mb-4">Complete your photographer profile to showcase your work</p>
            <Button 
              onClick={() => setLocation("/photographer-onboarding")}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              Complete Profile Setup
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const completionPercentage = calculateProfileCompletion(photographerProfile);

  return (
    <div className="space-y-6">
      {/* Profile Completion Status */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-[#2C3E50]">Profile Status</h3>
              <p className="text-sm text-[#6C757D]">
                {completionPercentage}% complete
              </p>
            </div>
            <div className="text-right">
              <Button 
                variant="outline"
                onClick={() => setLocation("/photographer-onboarding")}
                className="mb-2"
              >
                <Edit className="w-4 h-4 mr-2" />
                Edit Profile
              </Button>
              {photographerProfile.onboarding_completed && (
                <p className="text-xs text-green-600 flex items-center">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Profile Complete
                </p>
              )}
            </div>
          </div>
          
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-[#F39C12] h-2 rounded-full transition-all duration-300"
              style={{ width: `${completionPercentage}%` }}
            ></div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Preview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Public Profile Preview
            </CardTitle>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setLocation(`/photographer/${userId}`)}
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              View Public Page
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-[#F8F9FA] rounded-lg overflow-hidden">
            {/* Cover Image */}
            <div className="relative h-32 bg-gradient-to-r from-[#F39C12] to-[#E67E22]">
              {photographerProfile.coverImageUrl && (
                <img
                  src={photographerProfile.coverImageUrl}
                  alt="Cover"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-black bg-opacity-20"></div>
            </div>
            
            {/* Profile Content */}
            <div className="p-6">
              {/* Profile Header */}
              <div className="flex items-start gap-6 mb-6 -mt-12">
                <div className="relative">
                  <Avatar className="w-24 h-24 border-4 border-white">
                    <AvatarImage src={photographerProfile.profileImageUrl} />
                    <AvatarFallback className="bg-[#F39C12] text-white text-lg">
                      {photographerProfile.displayName?.[0] || 'P'}
                    </AvatarFallback>
                  </Avatar>
                </div>
                
                <div className="flex-1 mt-12">
                  <h2 className="text-2xl font-bold text-[#2C3E50] mb-2">
                    {photographerProfile.displayName || 'Photographer'}
                  </h2>
                  
                  {photographerProfile.bio && (
                    <p className="text-[#6C757D] mb-4 leading-relaxed">
                      {photographerProfile.bio}
                    </p>
                  )}
                  
                  <div className="flex flex-wrap gap-2 mb-4">
                    {photographerProfile.specialties?.map((specialty: string, index: number) => (
                      <Badge key={index} variant="secondary" className="bg-[#F39C12]/10 text-[#F39C12]">
                        {specialty}
                      </Badge>
                    ))}
                  </div>
                  
                  <div className="flex items-center gap-4 text-sm text-[#6C757D]">
                    {photographerProfile.location && (
                      <div className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        <span>{photographerProfile.location}</span>
                      </div>
                    )}
                    
                    {photographerProfile.yearsExperience && (
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4" />
                        <span>{photographerProfile.yearsExperience} years experience</span>
                      </div>
                    )}
                    
                    {photographerEvents && photographerEvents.length > 0 && (
                      <div className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        <span>{photographerEvents.length} events</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Contact Options */}
              <div className="flex flex-wrap gap-3 mb-6">
                {photographerProfile.whatsappNumber && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => WhatsAppService.sendMessage(photographerProfile.whatsappNumber || '', 'Hi! I found your profile on Kieki and would like to discuss photography services.')}
                  >
                    <MessageCircle className="w-4 h-4 mr-2" />
                    WhatsApp
                  </Button>
                )}
                
                {photographerProfile.phoneNumber && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={`tel:${photographerProfile.phoneNumber}`}>
                      <Phone className="w-4 h-4 mr-2" />
                      Call
                    </a>
                  </Button>
                )}
                
                {photographerProfile.website && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={photographerProfile.website} target="_blank" rel="noopener noreferrer">
                      <Globe className="w-4 h-4 mr-2" />
                      Website
                    </a>
                  </Button>
                )}
              </div>
              
              {/* Stats */}
              <div className="grid grid-cols-4 gap-4 pt-4 border-t border-[#E9ECEF]">
                <div className="text-center">
                  <div className="text-xl font-bold text-[#F39C12]">{photographerProfile.totalPhotos || 0}</div>
                  <div className="text-sm text-[#6C757D]">Photos</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-[#F39C12]">{photographerEvents?.length || 0}</div>
                  <div className="text-sm text-[#6C757D]">Events</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-[#F39C12]">{photographerProfile.profileViews || 0}</div>
                  <div className="text-sm text-[#6C757D]">Views</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-[#F39C12]">{photographerProfile.avgRating || 0}</div>
                  <div className="text-sm text-[#6C757D]">Rating</div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Helper function to calculate profile completion
function calculateProfileCompletion(profile: any): number {
  const requiredFields = [
    'firstName', 'lastName', 'bio', 'specialties', 'location', 
    'phone_number', 'profileImage', 'bank_account_name', 'bank_account_number',
    'terms_accepted'
  ];
  
  const completedFields = requiredFields.filter(field => {
    const value = profile[field];
    return value !== null && value !== undefined && value !== '' && 
           (Array.isArray(value) ? value.length > 0 : true);
  });
  
  return Math.round((completedFields.length / requiredFields.length) * 100);
}

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [eventSettingsOpen, setEventSettingsOpen] = useState(false);
  const [showOnboardingTour, setShowOnboardingTour] = useState(false);
  const [showProfilePrompt, setShowProfilePrompt] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get photographer profile for checking completion
  const { data: photographerProfile } = useQuery({
    queryKey: [`/api/photographer-profiles/${user?.id}`],
    enabled: !!user?.id && user?.role === 'photographer',
  });

  // Show welcome message for new users coming from collaboration invites
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('from') === 'collaboration-invite') {
      toast({
        title: "Welcome to Kieki!",
        description: "Complete your photographer profile to see collaboration events and start working with other photographers.",
        duration: 5000,
      });
    }
  }, [toast]);

  // Check if user is new and should see onboarding tour or profile prompt
  useEffect(() => {
    if (user) {
      const hasSeenTour = localStorage.getItem(`onboarding_tour_${user.id}`);
      const hasSeenProfilePrompt = localStorage.getItem(`profile_prompt_${user.id}`);
      
      if (user.role === 'photographer' && !hasSeenProfilePrompt) {
        // Show profile prompt for new photographers
        setTimeout(() => setShowProfilePrompt(true), 2000);
      } else if (!hasSeenTour) {
        // Show tour after a brief delay to let the UI render
        setTimeout(() => setShowOnboardingTour(true), 1000);
      }
    }
  }, [user]);

  const handleTourComplete = () => {
    setShowOnboardingTour(false);
    if (user) {
      localStorage.setItem(`onboarding_tour_${user.id}`, 'completed');
    }
  };

  const handleProfilePromptStart = () => {
    setShowProfilePrompt(false);
    if (user) {
      localStorage.setItem(`profile_prompt_${user.id}`, 'dismissed');
    }
    setLocation('/photographer-onboarding');
  };

  const handleProfilePromptDismiss = () => {
    setShowProfilePrompt(false);
    if (user) {
      localStorage.setItem(`profile_prompt_${user.id}`, 'dismissed');
    }
    // Show regular onboarding tour after dismissing profile prompt
    setTimeout(() => setShowOnboardingTour(true), 500);
  };

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation("/login");
    }
  }, [isAuthenticated, setLocation]);

  // Get user's own events
  const { data: ownEvents, isLoading: ownEventsLoading } = useQuery({
    queryKey: [`/api/users/${user?.id}/events`],
    enabled: !!user?.id,
  });

  // Get collaboration events
  const { data: collaborationEvents, isLoading: collaborationEventsLoading } = useQuery({
    queryKey: [`/api/users/${user?.id}/collaboration-events`],
    enabled: !!user?.id,
  });

  // Get user stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: [`/api/users/${user?.id}/stats`],
    enabled: !!user?.id,
  });

  // Get event collaborators for selected event
  const { data: eventCollaborators, isLoading: collaboratorsLoading } = useQuery({
    queryKey: [`/api/events/${selectedEvent?.id}/collaborators`],
    enabled: !!selectedEvent?.id,
  });

  // Remove collaborator mutation
  const removeCollaboratorMutation = useMutation({
    mutationFn: async ({ eventId, collaboratorId }: { eventId: number; collaboratorId: number }) => {
      return await apiRequest(`/api/events/${eventId}/collaborators/${collaboratorId}`, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Collaborator removed successfully",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${selectedEvent?.id}/collaborators`] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove collaborator",
        variant: "destructive",
      });
    },
  });

  // Update event mutation
  const updateEventMutation = useMutation({
    mutationFn: async ({ eventId, data }: { eventId: number; data: any }) => {
      return await apiRequest(`/api/events/${eventId}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Event updated successfully",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/collaboration-events`] });
      setEventSettingsOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error", 
        description: error.message || "Failed to update event",
        variant: "destructive",
      });
    },
  });

  if (!isAuthenticated) {
    return null;
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'upcoming':
        return 'bg-blue-100 text-blue-800';
      case 'archived':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'owner':
        return 'bg-purple-100 text-purple-800';
      case 'collaborator':
        return 'bg-blue-100 text-blue-800';
      case 'lead':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">
              Photographer Dashboard
            </h1>
            <p className="text-[#6C757D]">
              Welcome back, {user?.firstName || user?.email}!
            </p>
          </div>
        </div>
        
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#6C757D]">Total Events</p>
                  <p className="text-3xl font-bold text-[#F39C12]">
                    {statsLoading ? "..." : (stats?.totalEvents || 0)}
                  </p>
                </div>
                <Calendar className="h-8 w-8 text-[#F39C12]" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#6C757D]">Total Photos</p>
                  <p className="text-3xl font-bold text-[#F39C12]">
                    {statsLoading ? "..." : (stats?.totalPhotos || 0)}
                  </p>
                </div>
                <Camera className="h-8 w-8 text-[#F39C12]" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#6C757D]">Photos Sold</p>
                  <p className="text-3xl font-bold text-[#F39C12]">
                    {statsLoading ? "..." : (stats?.photosSold || 0)}
                  </p>
                </div>
                <TrendingUp className="h-8 w-8 text-[#F39C12]" />
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-[#6C757D]">Revenue</p>
                  <p className="text-3xl font-bold text-[#F39C12]">
                    R{statsLoading ? "..." : (stats?.revenue?.toFixed(2) || "0.00")}
                  </p>
                </div>
                <Star className="h-8 w-8 text-[#F39C12]" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Events Tabs */}
        <Tabs defaultValue="own" className="space-y-6">
          <TabsList className={`grid w-full ${user?.role === 'photographer' ? 'grid-cols-3' : 'grid-cols-2'}`}>
            <TabsTrigger value="own" data-tab="own" className="flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              My Events ({ownEvents?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="collaboration" data-tab="collaboration" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Collaboration Events ({collaborationEvents?.length || 0})
            </TabsTrigger>
            {user?.role === 'photographer' && (
              <TabsTrigger value="profile" data-tab="profile" className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Profile
              </TabsTrigger>
            )}
          </TabsList>
          
          <TabsContent value="own" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5" />
                  My Events
                </CardTitle>
              </CardHeader>
              <CardContent>
                {ownEventsLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
                    <p className="text-[#6C757D]">Loading your events...</p>
                  </div>
                ) : !ownEvents || ownEvents.length === 0 ? (
                  <div className="text-center py-8">
                    <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-[#6C757D]">No events created yet</p>
                    <Button 
                      onClick={() => setLocation("/events/create")}
                      className="mt-4 bg-[#F39C12] hover:bg-[#F39C12]/90"
                    >
                      Create Your First Event
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {ownEvents.map((event: any) => (
                      <EventCard key={event.id} event={event} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="collaboration" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Collaboration Events
                </CardTitle>
              </CardHeader>
              <CardContent>
                {collaborationEventsLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
                    <p className="text-[#6C757D]">Loading collaboration events...</p>
                  </div>
                ) : !collaborationEvents || collaborationEvents.length === 0 ? (
                  <div className="text-center py-8">
                    <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-[#6C757D]">No collaboration events yet</p>
                    <p className="text-sm text-[#6C757D] mt-2">
                      You'll see events here when other photographers invite you to collaborate
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {collaborationEvents.map((event: any) => (
                      <Card key={event.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-3">
                                <h3 className="text-xl font-semibold text-[#2C3E50]">
                                  {event.name}
                                </h3>
                                <Badge className={getStatusColor(event.status)}>
                                  {event.status}
                                </Badge>
                                <Badge className={getRoleColor(event.role)}>
                                  {event.role}
                                </Badge>
                              </div>
                              
                              {event.description && (
                                <p className="text-[#6C757D] mb-4 line-clamp-2">
                                  {event.description}
                                </p>
                              )}
                              
                              <div className="flex items-center gap-4 text-sm text-[#6C757D] mb-4">
                                <div className="flex items-center gap-1">
                                  <Calendar className="w-4 h-4" />
                                  <span>{new Date(event.startDate).toLocaleDateString()}</span>
                                </div>
                                {event.location && (
                                  <div className="flex items-center gap-1">
                                    <MapPin className="w-4 h-4" />
                                    <span>{event.location}</span>
                                  </div>
                                )}
                                <div className="flex items-center gap-1">
                                  <Image className="w-4 h-4" />
                                  <span>{event.photoCount || 0} photos</span>
                                </div>
                              </div>
                              
                              <div className="text-sm text-[#6C757D] mb-4">
                                <span className="font-medium">Organizer:</span> {event.organizerName}
                              </div>
                              
                              <div className="text-xs text-[#6C757D]">
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  Joined {new Date(event.joinedAt).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2 ml-4">
                              {event.isOwner && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setSelectedEvent(event);
                                    setEventSettingsOpen(true);
                                  }}
                                  className="p-2"
                                >
                                  <Settings className="w-4 h-4" />
                                </Button>
                              )}
                              <Button 
                                onClick={() => setLocation(`/events/${event.id}`)}
                                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                              >
                                <ExternalLink className="w-4 h-4 mr-2" />
                                View Event
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
          
          {/* Profile Tab - Only for photographers */}
          {user?.role === 'photographer' && (
            <TabsContent value="profile" className="space-y-6">
              <PhotographerProfileTab userId={user.id} />
            </TabsContent>
          )}
        </Tabs>
        
        {/* Onboarding Tour */}
        {user && (
          <OnboardingTour
            userRole={user.role as 'photographer' | 'customer'}
            onComplete={handleTourComplete}
            isVisible={showOnboardingTour}
          />
        )}
        
        {/* Photographer Profile Prompt */}
        {user?.role === 'photographer' && (
          <PhotographerProfilePrompt
            onStartOnboarding={handleProfilePromptStart}
            onDismiss={handleProfilePromptDismiss}
            isVisible={showProfilePrompt}
          />
        )}
      </div>

      {/* Event Settings Modal */}
      <Dialog open={eventSettingsOpen} onOpenChange={setEventSettingsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Event Settings - {selectedEvent?.name}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            <form id="eventSettingsForm" className="space-y-4">
              {/* Event Details Form */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="eventName">Event Name</Label>
                    <Input 
                      id="eventName"
                      name="name"
                      defaultValue={selectedEvent?.name}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="eventDate">Event Date</Label>
                    <Input 
                      id="eventDate"
                      name="startDate"
                      type="date"
                      defaultValue={selectedEvent?.startDate?.split('T')[0]}
                      className="mt-1"
                    />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="eventLocation">Location</Label>
                  <Input 
                    id="eventLocation"
                    name="location"
                    defaultValue={selectedEvent?.location}
                    className="mt-1"
                  />
                </div>
                
                <div>
                  <Label htmlFor="eventDescription">Description</Label>
                  <Textarea 
                    id="eventDescription"
                    name="description"
                    defaultValue={selectedEvent?.description}
                    rows={3}
                    className="mt-1"
                  />
                </div>
              </div>
            </form>

            {/* Collaborators Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Collaborators</h3>
                <Badge variant="outline">
                  {eventCollaborators?.collaborators?.length || 0} active
                </Badge>
              </div>
              
              {collaboratorsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#F39C12]"></div>
                </div>
              ) : !eventCollaborators?.collaborators?.length ? (
                <div className="text-center py-8 text-gray-500">
                  <Users className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                  <p>No collaborators yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {eventCollaborators.collaborators.map((collaborator: any) => (
                    <div
                      key={collaborator.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-[#F39C12] rounded-full flex items-center justify-center">
                          <User className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">
                            {collaborator.firstName} {collaborator.lastName}
                          </p>
                          <p className="text-xs text-gray-500">{collaborator.email}</p>
                        </div>
                      </div>
                      
                      <div className="flex items-center space-x-2">
                        <Badge variant="outline" className="text-xs">
                          {collaborator.role}
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => removeCollaboratorMutation.mutate({
                            eventId: selectedEvent.id,
                            collaboratorId: collaborator.id
                          })}
                          disabled={removeCollaboratorMutation.isPending}
                          className="p-1 h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                        >
                          {removeCollaboratorMutation.isPending ? (
                            <div className="animate-spin rounded-full h-3 w-3 border-b border-red-500"></div>
                          ) : (
                            <X className="h-3 w-3" />
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => setEventSettingsOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  const form = document.getElementById('eventSettingsForm') as HTMLFormElement;
                  if (form) {
                    const formData = new FormData(form);
                    const data = Object.fromEntries(formData);
                    updateEventMutation.mutate({
                      eventId: selectedEvent.id,
                      data
                    });
                  }
                }}
                disabled={updateEventMutation.isPending}
                className="bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                {updateEventMutation.isPending ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                ) : null}
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}