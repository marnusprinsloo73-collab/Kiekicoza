import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SchoolOnboarding } from "./school-onboarding";
import { SchoolAdminDashboard } from "./school-admin-dashboard";
import { CreateEventModal } from "./create-event-modal";
import { 
  School, 
  Users, 
  Calendar, 
  Settings, 
  BarChart3, 
  Camera,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  Shield,
  Plus,
  Upload,
  Eye
} from "lucide-react";

interface SchoolDashboardProps {
  user: any;
}

export function SchoolDashboard({ user }: SchoolDashboardProps) {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [activeTab, setActiveTab] = useState("overview");

  // Get school profile data
  const { data: schoolProfile, isLoading } = useQuery({
    queryKey: ['/api/schools/my-profile'],
    queryFn: async () => {
      const response = await fetch('/api/schools/my-profile');
      if (response.ok) {
        return response.json();
      }
      return null;
    }
  });

  // Get school events
  const { data: events } = useQuery({
    queryKey: ['/api/events?organizerId=' + user.id],
    queryFn: async () => {
      const response = await fetch(`/api/events?organizerId=${user.id}`);
      if (response.ok) {
        return response.json();
      }
      return [];
    }
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12]"></div>
      </div>
    );
  }

  // Show onboarding if profile is incomplete
  const shouldShowOnboarding = !schoolProfile || schoolProfile.completionPercentage < 90;

  if (showOnboarding || shouldShowOnboarding) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] py-8">
        <div className="max-w-6xl mx-auto px-4">
          <SchoolOnboarding 
            onComplete={() => {
              setShowOnboarding(false);
              setOnboardingStep(1);
            }}
            initialStep={onboardingStep}
          />
        </div>
      </div>
    );
  }

  const activeEvents = events?.filter((event: any) => 
    new Date(event.startDate) <= new Date() && new Date(event.endDate) >= new Date()
  ) || [];

  const upcomingEvents = events?.filter((event: any) => 
    new Date(event.startDate) > new Date()
  ) || [];

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-[#2C3E50]">
                {schoolProfile?.schoolName} Dashboard
              </h1>
              <p className="text-[#6C757D] mt-1">
                Manage your school's events and photo gallery
              </p>
            </div>
            
            <div className="flex items-center space-x-4">
              <Badge 
                className={schoolProfile?.isVerified ? 'bg-green-100 text-green-800 border-green-200' : 'bg-yellow-100 text-yellow-800 border-yellow-200'}
              >
                {schoolProfile?.isVerified ? 'Verified School' : 'Pending Verification'}
              </Badge>
              
              <Button
                onClick={() => window.open(`/schools/${schoolProfile?.schoolCode}`, '_blank')}
                variant="outline"
                className="flex items-center"
              >
                <Camera className="h-4 w-4 mr-2" />
                View School Page
              </Button>
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-8">
            <TabsTrigger value="overview" className="flex items-center">
              <BarChart3 className="h-4 w-4 mr-2" />
              School Overview
            </TabsTrigger>
            <TabsTrigger value="admin" className="flex items-center">
              <Shield className="h-4 w-4 mr-2" />
              Admin Dashboard
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center">
              <Settings className="h-4 w-4 mr-2" />
              School Settings
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">Total Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#2C3E50]">{events?.length || 0}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">Active Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#F39C12]">{activeEvents.length}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">Upcoming Events</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#1e3a8a]">{upcomingEvents.length}</div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">Profile Complete</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#28a745]">{schoolProfile?.completionPercentage || 0}%</div>
                  <Progress value={schoolProfile?.completionPercentage || 0} className="mt-2" />
                </CardContent>
              </Card>
            </div>

            {/* Profile Status Alert */}
            {schoolProfile?.completionPercentage < 100 && (
              <Alert className="border-orange-200 bg-orange-50">
                <AlertCircle className="h-4 w-4 text-orange-600" />
                <AlertDescription className="text-orange-800">
                  <div className="flex items-center justify-between">
                    <span>Your school profile is {schoolProfile?.completionPercentage || 0}% complete</span>
                    <Button 
                      size="sm" 
                      onClick={() => {
                        setOnboardingStep(1);
                        setShowOnboarding(true);
                      }}
                      className="bg-[#F39C12] hover:bg-[#E67E22] text-white"
                    >
                      Complete Setup
                    </Button>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl text-[#2C3E50]">Quick Actions</CardTitle>
                  <p className="text-[#6C757D]">Common tasks for your school</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <CreateEventModal>
                    <Button className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white justify-start">
                      <Plus className="h-4 w-4 mr-2" />
                      Create New Event
                    </Button>
                  </CreateEventModal>
                  
                  <Button variant="outline" className="w-full justify-start" onClick={() => setActiveTab("admin")}>
                    <Users className="h-4 w-4 mr-2" />
                    Manage Admin Users
                  </Button>
                  
                  <Button variant="outline" className="w-full justify-start" onClick={() => {
                    setOnboardingStep(1);
                    setShowOnboarding(true);
                  }}>
                    <Settings className="h-4 w-4 mr-2" />
                    Update School Profile
                  </Button>
                </CardContent>
              </Card>

              {/* Recent Events */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl text-[#2C3E50]">Recent Events</CardTitle>
                  <p className="text-[#6C757D]">Your latest school events</p>
                </CardHeader>
                <CardContent>
                  {events && events.length > 0 ? (
                    <div className="space-y-3">
                      {events.slice(0, 4).map((event: any) => (
                        <div key={event.id} className="flex items-center justify-between p-3 border rounded">
                          <div>
                            <h4 className="font-medium">{event.name}</h4>
                            <p className="text-sm text-[#6C757D]">
                              {new Date(event.startDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge variant="outline">
                              {event.photos?.length || 0} photos
                            </Badge>
                            <Button size="sm" variant="outline">
                              <Eye className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6">
                      <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                      <p className="text-[#6C757D]">No events created yet</p>
                      <CreateEventModal>
                        <Button className="mt-2 bg-[#F39C12] hover:bg-[#E67E22] text-white">
                          Create Your First Event
                        </Button>
                      </CreateEventModal>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Admin Dashboard Tab */}
          <TabsContent value="admin" className="space-y-6">
            {schoolProfile ? (
              <SchoolAdminDashboard schoolProfile={schoolProfile} user={user} />
            ) : (
              <Card>
                <CardContent className="text-center py-12">
                  <AlertCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[#6C757D] mb-2">Complete Profile Setup</h3>
                  <p className="text-[#6C757D] mb-4">
                    Please complete your school profile setup to access admin features.
                  </p>
                  <Button 
                    onClick={() => {
                      setOnboardingStep(1);
                      setShowOnboarding(true);
                    }}
                    className="bg-[#F39C12] hover:bg-[#E67E22] text-white"
                  >
                    Complete Setup
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50]">School Settings</CardTitle>
                <p className="text-[#6C757D]">Manage your school configuration</p>
              </CardHeader>
              <CardContent className="space-y-6">
                <Button 
                  onClick={() => {
                    setOnboardingStep(1);
                    setShowOnboarding(true);
                  }}
                  className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white"
                >
                  Update School Profile
                </Button>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => {
                      setOnboardingStep(2);
                      setShowOnboarding(true);
                    }}
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    Page Customization
                  </Button>
                  
                  <Button variant="outline" className="w-full">
                    <Shield className="h-4 w-4 mr-2" />
                    Privacy Settings
                  </Button>
                  
                  <Button variant="outline" className="w-full">
                    <Users className="h-4 w-4 mr-2" />
                    User Management
                  </Button>
                  
                  <Button variant="outline" className="w-full">
                    <BarChart3 className="h-4 w-4 mr-2" />
                    Analytics Settings
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}