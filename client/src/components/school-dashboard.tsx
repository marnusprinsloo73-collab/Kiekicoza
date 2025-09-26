import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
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
  Shield
} from "lucide-react";

interface SchoolDashboardProps {
  user: any;
}

export function SchoolDashboard({ user }: SchoolDashboardProps) {
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [, setLocation] = useLocation();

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
          <SchoolOnboarding onComplete={() => setShowOnboarding(false)} />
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

          <TabsContent value="overview" className="space-y-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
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
                  <CardTitle className="text-sm font-medium text-[#6C757D]">Profile Completion</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#28a745]">{schoolProfile?.completionPercentage || 0}%</div>
                  <Progress value={schoolProfile?.completionPercentage || 0} className="mt-2" />
                </CardContent>
              </Card>
            </div>

            {/* Action Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Quick Actions */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                    <Settings className="h-5 w-5 mr-2" />
                    Quick Actions
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <CreateEventModal>
                    <Button 
                      className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white"
                      data-testid="button-create-event"
                    >
                      <Calendar className="h-4 w-4 mr-2" />
                      Create New Event
                    </Button>
                  </CreateEventModal>
                  
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => events && events.length > 0 ? setLocation(`/upload/${events[0].id}`) : null}
                    disabled={!events || events.length === 0}
                    data-testid="button-upload-photos"
                  >
                    <Camera className="h-4 w-4 mr-2" />
                    Upload Photos to Event
                  </Button>
                  
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => setShowOnboarding(true)}
                    data-testid="button-edit-profile"
                  >
                    <School className="h-4 w-4 mr-2" />
                    Edit School Profile
                  </Button>
                  
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => setActiveTab("admin")}
                    data-testid="button-manage-admins"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    Manage School Admins
                  </Button>
                </CardContent>
              </Card>

              {/* Profile Status */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                    <BarChart3 className="h-5 w-5 mr-2" />
                    School Profile Status
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[#6C757D]">Basic Information</span>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[#6C757D]">Contact Details</span>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[#6C757D]">Page Customization</span>
                      {schoolProfile?.completionPercentage >= 90 ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-yellow-500" />
                      )}
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[#6C757D]">Email Verification</span>
                      {schoolProfile?.isVerified ? (
                        <CheckCircle className="h-4 w-4 text-green-500" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-yellow-500" />
                      )}
                    </div>
                  </div>

                  {schoolProfile?.completionPercentage < 100 && (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        <div className="flex items-center justify-between">
                          <span>Complete your profile to unlock all features</span>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => setShowOnboarding(true)}
                          >
                            Complete
                            <ArrowRight className="h-3 w-3 ml-1" />
                          </Button>
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Events */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                  <Calendar className="h-5 w-5 mr-2" />
                  Recent Events
                </CardTitle>
              </CardHeader>
              <CardContent>
                {events && events.length > 0 ? (
                  <div className="space-y-3">
                    {events.slice(0, 5).map((event: any) => (
                      <div key={event.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <h4 className="font-medium text-[#2C3E50]">{event.name}</h4>
                          <p className="text-sm text-[#6C757D]">
                            {new Date(event.startDate).toLocaleDateString()} - {new Date(event.endDate).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge variant="outline">
                          {event.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[#6C757D] mb-2">No Events Yet</h3>
                    <p className="text-[#6C757D] mb-4">
                      Create your first school event to start building your photo gallery.
                    </p>
                    <CreateEventModal>
                      <Button className="bg-[#F39C12] hover:bg-[#E67E22] text-white">
                        <Calendar className="h-4 w-4 mr-2" />
                        Create First Event
                      </Button>
                    </CreateEventModal>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="admin" className="space-y-6">
            <SchoolAdminDashboard schoolProfile={schoolProfile} user={user} />
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                  <Settings className="h-5 w-5 mr-2" />
                  School Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button 
                  onClick={() => setShowOnboarding(true)}
                  variant="outline" 
                  className="w-full"
                >
                  <School className="h-4 w-4 mr-2" />
                  Edit School Profile & Page Settings
                </Button>
                
                <Button 
                  onClick={() => window.open(`/schools/${schoolProfile?.schoolCode}?preview=true`, '_blank')}
                  variant="outline" 
                  className="w-full"
                  disabled={!schoolProfile?.schoolCode}
                >
                  <Camera className="h-4 w-4 mr-2" />
                  Preview School Page
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}