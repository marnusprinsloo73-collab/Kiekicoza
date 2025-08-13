import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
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
  Twitter,
  DollarSign
} from "lucide-react";
import { EventCard } from "@/components/event-card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import WhatsAppService from "@/lib/whatsapp";
import { OnboardingTour } from "@/components/onboarding-tour";
import { PhotographerProfilePrompt } from "@/components/photographer-profile-prompt";
import { SchoolProfileSetup } from "@/components/school-profile-setup";
import { ProfileCompletionDialog } from "@/components/profile-completion-dialog";
import { CreateEventModal } from "@/components/create-event-modal";
import { PerformanceMonitor } from "@/components/performance-monitor";
import { AnalyticsDashboard } from "@/components/analytics-dashboard";
import { SimpleSalesReport } from "@/components/simple-sales-report";
import { SchoolDashboard } from "@/components/school-dashboard-enhanced";

// Delete Event Button Component
function DeleteEventButton({ eventId, eventName }: { eventId: number; eventName: string }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const deleteEventMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/events/${eventId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to delete event: ${response.status} ${response.statusText}`);
      }
      
      return response;
    },
    onSuccess: () => {
      toast({
        title: "Event Deleted",
        description: `"${eventName}" has been permanently deleted.`,
      });
      // Invalidate and refetch events
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/events`] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to delete event. Please try again.",
      });
    },
  });

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
          title="Delete Event"
          disabled={deleteEventMutation.isPending}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Event</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <p>
              Are you sure you want to delete <strong>"{eventName}"</strong>?
            </p>
            <p className="text-red-600 font-medium">
              This action cannot be reversed. All photos, folders, and data associated with this event will be permanently deleted.
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => deleteEventMutation.mutate()}
            disabled={deleteEventMutation.isPending}
            className="bg-red-600 hover:bg-red-700"
          >
            {deleteEventMutation.isPending ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Deleting...
              </>
            ) : (
              'Delete Event'
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Photographer Profile Tab Component
function PhotographerProfileTab({ userId }: { userId: number }) {
  const { data: photographerProfile, isLoading, error } = useQuery({
    queryKey: [`/api/photographer-profiles/${userId}`],
    enabled: !!userId,
    queryFn: async () => {
      try {
        const response = await fetch(`/api/photographer-profiles/${userId}`, {
          credentials: 'include',
        });
        
        if (response.status === 404 || response.status === 403) {
          // Silently return null for expected 404/403 errors
          return null;
        }
        
        if (!response.ok) {
          throw new Error(`${response.status}: ${response.statusText}`);
        }
        
        return response.json();
      } catch (error) {
        // Only throw for unexpected errors
        if (error instanceof TypeError || (error instanceof Error && error.message.includes('fetch'))) {
          throw error;
        }
        return null;
      }
    },
    retry: false,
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
            <h3 className="text-xl font-semibold text-[#2C3E50] mb-2">
              Create Your Photographer Profile
            </h3>
            <p className="text-[#6C757D] mb-6">
              Set up your photographer profile to start showcasing your work and connecting with clients.
            </p>
            <ProfileCompletionDialog
              profile={null}
              completionPercentage={0}
              trigger={
                <Button className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                  <User className="w-4 h-4 mr-2" />
                  Start Profile Setup
                </Button>
              }
            />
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
              <div className="flex flex-col gap-2">
                <Button 
                  variant="outline"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setLocation("/photographer-onboarding");
                  }}
                  className="mb-2"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </Button>
                <ProfileCompletionDialog
                  profile={photographerProfile}
                  completionPercentage={completionPercentage}
                  trigger={
                    <Button 
                      variant="outline"
                      size="sm"
                      className="text-[#F39C12] border-[#F39C12] hover:bg-[#F39C12]/10"
                    >
                      <User className="w-4 h-4 mr-2" />
                      View Steps
                    </Button>
                  }
                />
              </div>
              {photographerProfile.onboarding_completed && (
                <p className="text-xs text-green-600 flex items-center mt-2">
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
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setLocation(`/photographer/${userId}`);
              }}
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
                    
                    {photographerEvents && Array.isArray(photographerEvents) && photographerEvents.length > 0 && (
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
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      window.open(WhatsAppService.generateChatUrl(photographerProfile.whatsappNumber || '', 'Hi! I found your profile on Kieki and would like to discuss photography services.'), '_blank');
                    }}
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
                  <div className="text-xl font-bold text-[#F39C12]">{Array.isArray(photographerEvents) ? photographerEvents.length : 0}</div>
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
  const { user, isAuthenticated, loading } = useAuth();
  const [, setLocation] = useLocation();

  const [showOnboardingTour, setShowOnboardingTour] = useState(false);
  const [showProfilePrompt, setShowProfilePrompt] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get photographer profile for checking completion
  const { data: photographerProfile, isLoading: profileLoading } = useQuery({
    queryKey: [`/api/photographer-profiles/${user?.id}`],
    enabled: !!user?.id,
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
      
      if ((user.role === 'photographer' || user.role === 'super_admin' || user.role === 'superadmin') && (!hasSeenProfilePrompt || user.email === 'dana@nomadsky.online')) {
        // Show profile prompt for new photographers/super admins or for dana@nomadsky.online (testing)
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
    // Add a small delay to prevent navigation conflicts
    setTimeout(() => {
      setLocation('/photographer-onboarding');
    }, 100);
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
    if (!loading && !isAuthenticated) {
      console.log('Dashboard: Redirecting to auth page, isAuthenticated:', isAuthenticated, 'loading:', loading);
      setLocation("/auth");
    }
  }, [loading, isAuthenticated, setLocation]);

  // Get user's own events
  const { data: ownEvents, isLoading: ownEventsLoading } = useQuery({
    queryKey: [`/api/users/${user?.id}/events`],
    queryFn: async () => {
      const response = await fetch(`/api/users/${user?.id}/events`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch events');
      }
      return response.json();
    },
    enabled: !!user?.id,
  });

  // Get collaboration events
  const { data: collaborationEvents, isLoading: collaborationEventsLoading } = useQuery({
    queryKey: [`/api/users/${user?.id}/collaboration-events`],
    queryFn: async () => {
      const response = await fetch(`/api/users/${user?.id}/collaboration-events`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch collaboration events');
      }
      return response.json();
    },
    enabled: !!user?.id,
  });

  // Get user stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: [`/api/users/${user?.id}/stats`],
    queryFn: async () => {
      const response = await fetch(`/api/users/${user?.id}/stats`, {
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('Failed to fetch stats');
      }
      return response.json();
    },
    enabled: !!user?.id,
  });





  // Show loading while authentication is being checked
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
          <p className="text-[#6C757D]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#6C757D]">Redirecting to login...</p>
        </div>
      </div>
    );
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

  // Show school dashboard for school users
  if (user?.role === 'school') {
    return <SchoolDashboard user={user} />;
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">
              {user?.role === 'school' ? 'School Dashboard' : 'Photographer Dashboard'}
            </h1>
            <p className="text-[#6C757D]">
              Welcome back, {user?.firstName || user?.email}!
            </p>
          </div>
        </div>
        
        {/* Quick Actions for Photographers, Schools and Admins */}
        {(user?.role === 'photographer' || user?.role === 'admin' || user?.role === 'school') && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-[#2C3E50] mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Button
                onClick={() => setLocation('/price-management')}
                variant="outline"
                className="h-16 flex flex-col items-center justify-center gap-2 hover:bg-[#F39C12]/10 hover:border-[#F39C12]"
              >
                <DollarSign className="h-6 w-6 text-[#F39C12]" />
                <span className="text-sm font-medium">Price Management</span>
              </Button>
              
              <Button
                onClick={() => setLocation('/upload')}
                variant="outline"
                className="h-16 flex flex-col items-center justify-center gap-2 hover:bg-[#F39C12]/10 hover:border-[#F39C12]"
              >
                <Camera className="h-6 w-6 text-[#F39C12]" />
                <span className="text-sm font-medium">Upload Photos</span>
              </Button>
              
              <CreateEventModal>
                <Button
                  variant="outline"
                  className="h-16 flex flex-col items-center justify-center gap-2 hover:bg-[#F39C12]/10 hover:border-[#F39C12]"
                >
                  <Calendar className="h-6 w-6 text-[#F39C12]" />
                  <span className="text-sm font-medium">Create Event</span>
                </Button>
              </CreateEventModal>
            </div>
          </div>
        )}
        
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
          <TabsList className={`mobile-tabs-list grid w-full grid-cols-5`}>
            <TabsTrigger value="own" data-tab="own" className="mobile-tabs-trigger flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              <span className="hidden sm:inline">My Events</span>
              <span className="sm:hidden">Mine</span>
              <span className="ml-1">({ownEvents?.length || 0})</span>
            </TabsTrigger>
            <TabsTrigger value="collaboration" data-tab="collaboration" className="mobile-tabs-trigger flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Collaboration Events</span>
              <span className="sm:hidden">Collab</span>
              <span className="ml-1">({collaborationEvents?.length || 0})</span>
            </TabsTrigger>
            <TabsTrigger value="profile" data-tab="profile" className="mobile-tabs-trigger flex items-center gap-2">
              <User className="h-4 w-4" />
              <span>Profile</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" data-tab="analytics" className="mobile-tabs-trigger flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Analytics</span>
              <span className="sm:hidden">Stats</span>
            </TabsTrigger>
            <TabsTrigger value="performance" data-tab="performance" className="mobile-tabs-trigger flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Performance</span>
              <span className="sm:hidden">Perf</span>
            </TabsTrigger>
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
                    <CreateEventModal>
                      <Button className="mt-4 bg-[#F39C12] hover:bg-[#F39C12]/90">
                        Create Your First Event
                      </Button>
                    </CreateEventModal>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {ownEvents.map((event: any) => (
                      <Card key={event.id} className="hover:shadow-lg transition-shadow">
                        <CardContent className="p-4 md:p-6">
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <h3 className="text-lg md:text-xl font-semibold text-[#2C3E50] truncate">
                                  {event.name}
                                </h3>
                                <Badge className={getStatusColor(event.status)}>
                                  {event.status}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-1 flex-shrink-0">
                                <CreateEventModal
                                  event={{
                                    id: event.id,
                                    name: event.name,
                                    description: event.description,
                                    location: event.location,
                                    startDate: event.startDate,
                                    endDate: event.endDate,
                                    isPublic: event.isPublic ?? true,
                                    category: event.category || "general",
                                    schoolAffiliation: event.schoolAffiliation || "none",
                                    tags: event.tags || [],
                                    collaborators: event.collaborators || [],
                                    coverImageUrl: event.coverImageUrl
                                  }}
                                  isEditing={true}
                                >
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="p-2"
                                    title="Edit Event"
                                  >
                                    <Settings className="w-4 h-4" />
                                  </Button>
                                </CreateEventModal>
                                <DeleteEventButton eventId={event.id} eventName={event.name} />
                                <SimpleSalesReport 
                                  eventId={event.id}
                                  eventName={event.name}
                                />
                              </div>
                            </div>
                            
                            {event.description && (
                              <p className="text-[#6C757D] line-clamp-2">
                                {event.description}
                              </p>
                            )}
                            
                            <div className="flex flex-wrap gap-3 text-sm text-[#6C757D]">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                <span>{new Date(event.startDate).toLocaleDateString()}</span>
                              </div>
                              {event.location && (
                                <div className="flex items-center gap-1">
                                  <MapPin className="w-4 h-4" />
                                  <span className="truncate">{event.location}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-1">
                                <Image className="w-4 h-4" />
                                <span>{event.photoCount || 0} photos</span>
                              </div>
                            </div>
                            
                            <div className="flex gap-2 pt-2">
                              <Button 
                                onClick={() => setLocation(`/events/${event.id}`)}
                                className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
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
                        <CardContent className="p-4 md:p-6">
                          <div className="space-y-4">
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-3">
                                  <h3 className="text-lg md:text-xl font-semibold text-[#2C3E50] truncate">
                                    {event.name}
                                  </h3>
                                  <Badge className={getStatusColor(event.status)}>
                                    {event.status}
                                  </Badge>
                                  <Badge className={getRoleColor(event.role)}>
                                    {event.role}
                                  </Badge>
                                </div>
                                
                                <div className="text-sm text-[#6C757D] mb-2">
                                  <span className="font-medium">Organizer:</span> {event.organizerName}
                                </div>
                              </div>
                              
                              {event.isOwner && (
                                <div className="flex gap-1 flex-shrink-0">
                                  <CreateEventModal
                                    event={{
                                      id: event.id,
                                      name: event.name,
                                      description: event.description,
                                      location: event.location,
                                      startDate: event.startDate,
                                      endDate: event.endDate,
                                      isPublic: event.isPublic ?? true,
                                      category: event.category || "general",
                                      schoolAffiliation: event.schoolAffiliation || "none",
                                      tags: event.tags || [],
                                      collaborators: event.collaborators || [],
                                      coverImageUrl: event.coverImageUrl
                                    }}
                                    isEditing={true}
                                  >
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="p-2"
                                      title="Edit Event"
                                    >
                                      <Settings className="w-4 h-4" />
                                    </Button>
                                  </CreateEventModal>
                                  <DeleteEventButton eventId={event.id} eventName={event.name} />
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="p-2"
                                    title="Manage Collaborators"
                                    onClick={() => setLocation(`/events/${event.id}/collaborators`)}
                                  >
                                    <Users className="w-4 h-4" />
                                  </Button>
                                </div>
                              )}
                              
                              {/* Sales Report Icon for all collaboration events */}
                              <SimpleSalesReport 
                                eventId={event.id}
                                eventName={event.name}
                              />
                            </div>
                            
                            {event.description && (
                              <p className="text-[#6C757D] line-clamp-2">
                                {event.description}
                              </p>
                            )}
                            
                            <div className="flex flex-wrap gap-3 text-sm text-[#6C757D]">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                <span>{new Date(event.startDate).toLocaleDateString()}</span>
                              </div>
                              {event.location && (
                                <div className="flex items-center gap-1">
                                  <MapPin className="w-4 h-4" />
                                  <span className="truncate">{event.location}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-1">
                                <Image className="w-4 h-4" />
                                <span>{event.photoCount || 0} photos</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>Joined {new Date(event.joinedAt).toLocaleDateString()}</span>
                              </div>
                            </div>
                            
                            <div className="flex gap-2 pt-2">
                              <Button 
                                onClick={() => setLocation(`/events/${event.id}`)}
                                className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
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
          
          {/* Profile Tab - For all users */}
          <TabsContent value="profile" className="space-y-6">
            {user && <PhotographerProfileTab userId={user.id} />}
          </TabsContent>

          {/* Analytics Tab - For photographers and admins */}
          <TabsContent value="analytics" className="space-y-6">
            {user && (user.role === 'photographer' || user.role === 'admin' || user.role === 'school') ? (
              <AnalyticsDashboard userId={user.id} />
            ) : (
              <Card>
                <CardContent className="p-8 text-center">
                  <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">
                    Analytics Not Available
                  </h3>
                  <p className="text-[#6C757D]">
                    Analytics are only available for photographers and administrators.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Performance Tab - For all users */}
          <TabsContent value="performance" className="space-y-6">
            <PerformanceMonitor />
          </TabsContent>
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
        <PhotographerProfilePrompt
          onStartOnboarding={handleProfilePromptStart}
          onDismiss={handleProfilePromptDismiss}
          isVisible={showProfilePrompt}
          profile={photographerProfile}
        />
      </div>


    </div>
  );
}