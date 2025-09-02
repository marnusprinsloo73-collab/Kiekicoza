import { useState } from "react";
import { CreateEventModal } from "./create-event-modal";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { 
  Users, 
  BarChart3, 
  Calendar, 
  Camera, 
  Settings,
  Shield,
  UserPlus,
  Activity,
  Eye,
  EyeOff,
  ExternalLink,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  AlertCircle,
  TrendingUp,
  Download,
  Mail,
  Search,
  Filter,
  SortAsc,
  SortDesc,
  MoreHorizontal,
  MapPin,
  Clock
} from "lucide-react";

interface SchoolAdminDashboardProps {
  schoolProfile: any;
  user: any;
}

export function SchoolAdminDashboard({ schoolProfile, user }: SchoolAdminDashboardProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminRole, setNewAdminRole] = useState("admin");
  
  // Event filtering state
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [sortOrder, setSortOrder] = useState("desc");

  // Get school analytics
  const { data: analytics } = useQuery({
    queryKey: [`/api/schools/${schoolProfile.id}/analytics`],
    queryFn: async () => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/analytics`);
      if (response.ok) {
        return response.json();
      }
      return {
        totalEvents: 0,
        totalPhotos: 0,
        totalViews: 0,
        totalDownloads: 0,
        recentActivity: [],
        monthlyStats: []
      };
    }
  });

  // Get school admins
  const { data: admins } = useQuery({
    queryKey: [`/api/schools/${schoolProfile.id}/admins`],
    queryFn: async () => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/admins`);
      if (response.ok) {
        return response.json();
      }
      return [];
    }
  });

  // Get pending photo approvals
  const { data: pendingPhotos } = useQuery({
    queryKey: [`/api/schools/${schoolProfile.id}/pending-photos`],
    queryFn: async () => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/pending-photos`);
      if (response.ok) {
        return response.json();
      }
      return [];
    }
  });

  // Get activity logs
  const { data: activityLogs } = useQuery({
    queryKey: [`/api/schools/${schoolProfile.id}/activity-logs`],
    queryFn: async () => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/activity-logs`);
      if (response.ok) {
        return response.json();
      }
      return [];
    }
  });

  // Get school events
  const { data: events } = useQuery({
    queryKey: [`/api/schools/${schoolProfile.schoolCode}/events`],
    queryFn: async () => {
      const response = await fetch(`/api/schools/${schoolProfile.schoolCode}/events`);
      if (response.ok) {
        return response.json();
      }
      return [];
    }
  });

  // Invite admin mutation
  const inviteAdminMutation = useMutation({
    mutationFn: async (data: { email: string; role: string }) => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/invite-admin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to invite admin');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Admin Invited",
        description: "Invitation sent successfully. They will receive an email with access instructions.",
        duration: 4000,
      });
      setNewAdminEmail("");
      queryClient.invalidateQueries({ queryKey: [`/api/schools/${schoolProfile.id}/admins`] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Remove admin mutation
  const removeAdminMutation = useMutation({
    mutationFn: async (adminId: number) => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/admins/${adminId}`, {
        method: 'DELETE'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to remove admin');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Admin Removed",
        description: "Admin access has been revoked successfully.",
        duration: 4000,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/schools/${schoolProfile.id}/admins`] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Approve/reject photo mutations
  const photoActionMutation = useMutation({
    mutationFn: async ({ photoId, action }: { photoId: number; action: 'approve' | 'reject' }) => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/photos/${photoId}/${action}`, {
        method: 'POST'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || `Failed to ${action} photo`);
      }
      
      return response.json();
    },
    onSuccess: (_, { action }) => {
      toast({
        title: `Photo ${action === 'approve' ? 'Approved' : 'Rejected'}`,
        description: `Photo has been ${action}d successfully.`,
        duration: 4000,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/schools/${schoolProfile.id}/pending-photos`] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Toggle school visibility mutation
  const toggleVisibilityMutation = useMutation({
    mutationFn: async (isPublic: boolean) => {
      const response = await fetch(`/api/schools/${schoolProfile.id}/toggle-visibility`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update visibility');
      }
      
      return response.json();
    },
    onSuccess: (_, isPublic) => {
      toast({
        title: isPublic ? "School Page Published" : "School Page Hidden",
        description: isPublic 
          ? "Your school page is now visible to the public." 
          : "Your school page is now hidden from public view.",
        duration: 4000,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/schools/my-profile'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'super_admin': return 'bg-red-100 text-red-800 border-red-200';
      case 'admin': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'editor': return 'bg-green-100 text-green-800 border-green-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Analytics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-[#6C757D] flex items-center">
              <Calendar className="h-4 w-4 mr-2" />
              Total Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#2C3E50]">{analytics?.totalEvents || 0}</div>
            <p className="text-xs text-[#6C757D] mt-1">
              {analytics?.eventsThisMonth || 0} this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-[#6C757D] flex items-center">
              <Camera className="h-4 w-4 mr-2" />
              Total Photos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#F39C12]">{analytics?.totalPhotos || 0}</div>
            <p className="text-xs text-[#6C757D] mt-1">
              {analytics?.photosThisMonth || 0} this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-[#6C757D] flex items-center">
              <Eye className="h-4 w-4 mr-2" />
              Page Views
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#1e3a8a]">{analytics?.totalViews || 0}</div>
            <p className="text-xs text-[#6C757D] mt-1">
              {analytics?.viewsThisMonth || 0} this month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-[#6C757D] flex items-center">
              <Download className="h-4 w-4 mr-2" />
              Downloads
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-[#28a745]">{analytics?.totalDownloads || 0}</div>
            <p className="text-xs text-[#6C757D] mt-1">
              {analytics?.downloadsThisMonth || 0} this month
            </p>
          </CardContent>
        </Card>
      </div>

      {/* School Page Visibility Controls */}
      <Card className="border-2 border-dashed border-[#F39C12]">
        <CardHeader>
          <CardTitle className="text-xl text-[#2C3E50] flex items-center justify-between">
            <span className="flex items-center">
              {schoolProfile.isPublic ? (
                <Eye className="h-5 w-5 mr-2 text-green-600" />
              ) : (
                <EyeOff className="h-5 w-5 mr-2 text-orange-600" />
              )}
              School Page Visibility
            </span>
            <Badge variant={schoolProfile.isPublic ? "default" : "secondary"} className={
              schoolProfile.isPublic 
                ? "bg-green-100 text-green-800 border-green-200" 
                : "bg-orange-100 text-orange-800 border-orange-200"
            }>
              {schoolProfile.isPublic ? "Public" : "Private"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between space-y-4 md:space-y-0">
            <div className="flex-1">
              <p className="text-[#6C757D] text-sm mb-2">
                {schoolProfile.isPublic ? (
                  <>
                    <span className="text-green-600 font-medium">Your school page is currently visible to the public.</span>
                    <br />
                    Parents and visitors can find your school at: 
                    <span className="font-mono text-[#F39C12] ml-1">kieki.co.za/schools/{schoolProfile.schoolCode}</span>
                  </>
                ) : (
                  <>
                    <span className="text-orange-600 font-medium">Your school page is currently private.</span>
                    <br />
                    Only you and your admins can access the page. When ready, make it public for parents to find your events and photos.
                  </>
                )}
              </p>
            </div>
            
            <div className="flex space-x-3">
              <Button
                variant="outline"
                size="sm"
                className="flex items-center space-x-2"
                onClick={() => window.open(`/schools/${schoolProfile.schoolCode}?preview=true`, '_blank')}
              >
                <ExternalLink className="h-4 w-4" />
                <span>Preview Page</span>
              </Button>
              
              <Button
                size="sm"
                className={schoolProfile.isPublic 
                  ? "bg-orange-600 hover:bg-orange-700 text-white" 
                  : "bg-green-600 hover:bg-green-700 text-white"
                }
                onClick={() => toggleVisibilityMutation.mutate(!schoolProfile.isPublic)}
                disabled={toggleVisibilityMutation.isPending}
              >
                {toggleVisibilityMutation.isPending ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                ) : schoolProfile.isPublic ? (
                  <EyeOff className="h-4 w-4 mr-2" />
                ) : (
                  <Eye className="h-4 w-4 mr-2" />
                )}
                <span>{schoolProfile.isPublic ? "Hide Page" : "Publish Page"}</span>
              </Button>
            </div>
          </div>
          
          {schoolProfile.completionPercentage < 80 && !schoolProfile.isPublic && (
            <Alert className="mt-4 border-orange-200 bg-orange-50">
              <AlertCircle className="h-4 w-4 text-orange-600" />
              <AlertDescription className="text-orange-800">
                Consider completing your school profile ({schoolProfile.completionPercentage}% complete) before publishing your page for the best parent experience.
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="admins">Admin Management</TabsTrigger>
          <TabsTrigger value="photos">Photo Approval</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="activity">Activity Log</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                  <Settings className="h-5 w-5 mr-2" />
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <CreateEventModal>
                  <Button className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white">
                    <Calendar className="h-4 w-4 mr-2" />
                    Create New Event
                  </Button>
                </CreateEventModal>
                
                <Button variant="outline" className="w-full">
                  <Camera className="h-4 w-4 mr-2" />
                  Bulk Upload Photos
                </Button>
                
                <Button variant="outline" className="w-full">
                  <Users className="h-4 w-4 mr-2" />
                  Invite Admin User
                </Button>
                
                <Button variant="outline" className="w-full">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Export Analytics Report
                </Button>
              </CardContent>
            </Card>

            {/* Pending Approvals */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50] flex items-center justify-between">
                  <span className="flex items-center">
                    <AlertCircle className="h-5 w-5 mr-2" />
                    Pending Approvals
                  </span>
                  <Badge variant="outline">{pendingPhotos?.length || 0}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pendingPhotos && pendingPhotos.length > 0 ? (
                  <div className="space-y-3">
                    {pendingPhotos.slice(0, 3).map((photo: any) => (
                      <div key={photo.id} className="flex items-center justify-between p-2 border rounded">
                        <div className="flex items-center space-x-3">
                          <div className="w-12 h-12 bg-gray-200 rounded overflow-hidden">
                            <img src={photo.thumbnailUrl} alt="Photo" className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{photo.title || 'Untitled'}</p>
                            <p className="text-xs text-[#6C757D]">Event: {photo.eventName}</p>
                          </div>
                        </div>
                        <div className="flex space-x-1">
                          <Button 
                            size="sm" 
                            className="bg-green-600 hover:bg-green-700 text-white"
                            onClick={() => photoActionMutation.mutate({ photoId: photo.id, action: 'approve' })}
                          >
                            <CheckCircle className="h-3 w-3" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="destructive"
                            onClick={() => photoActionMutation.mutate({ photoId: photo.id, action: 'reject' })}
                          >
                            <XCircle className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    {pendingPhotos.length > 3 && (
                      <Button variant="outline" className="w-full" size="sm">
                        View All {pendingPhotos.length} Pending Photos
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
                    <p className="text-[#6C757D]">No photos pending approval</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Admin Management Tab */}
        <TabsContent value="admins" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Invite New Admin */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                  <UserPlus className="h-5 w-5 mr-2" />
                  Invite New Admin
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="adminEmail">Email Address</Label>
                  <Input
                    id="adminEmail"
                    placeholder="admin@school.edu"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="adminRole">Role</Label>
                  <Select value={newAdminRole} onValueChange={setNewAdminRole}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="admin">Admin - Full access to events and photos</SelectItem>
                      <SelectItem value="editor">Editor - Can edit content and approve photos</SelectItem>
                      <SelectItem value="viewer">Viewer - Read-only access to analytics</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <Button 
                  onClick={() => inviteAdminMutation.mutate({ email: newAdminEmail, role: newAdminRole })}
                  disabled={!newAdminEmail || inviteAdminMutation.isPending}
                  className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white"
                >
                  {inviteAdminMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Sending Invite...
                    </>
                  ) : (
                    <>
                      <Mail className="h-4 w-4 mr-2" />
                      Send Invitation
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Current Admins */}
            <Card>
              <CardHeader>
                <CardTitle className="text-xl text-[#2C3E50] flex items-center justify-between">
                  <span className="flex items-center">
                    <Shield className="h-5 w-5 mr-2" />
                    Current Admins
                  </span>
                  <Badge variant="outline">{admins?.length || 0}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {admins && admins.length > 0 ? (
                  <div className="space-y-3">
                    {admins.map((admin: any) => (
                      <div key={admin.id} className="flex items-center justify-between p-3 border rounded">
                        <div>
                          <p className="font-medium">{admin.user?.firstName} {admin.user?.lastName}</p>
                          <p className="text-sm text-[#6C757D]">{admin.user?.email}</p>
                          <Badge className={`mt-1 ${getRoleBadgeColor(admin.role)}`}>
                            {admin.role.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                        <div className="flex space-x-2">
                          <Button size="sm" variant="outline">
                            <Edit className="h-3 w-3" />
                          </Button>
                          {admin.userId !== user.id && (
                            <Button 
                              size="sm" 
                              variant="destructive"
                              onClick={() => removeAdminMutation.mutate(admin.id)}
                              disabled={removeAdminMutation.isPending}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <Users className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                    <p className="text-[#6C757D]">No additional admins yet</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Photo Approval Tab */}
        <TabsContent value="photos" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl text-[#2C3E50]">Photo Approval Workflow</CardTitle>
              <p className="text-[#6C757D]">Review and approve photos before they appear publicly</p>
            </CardHeader>
            <CardContent>
              {pendingPhotos && pendingPhotos.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pendingPhotos.map((photo: any) => (
                    <Card key={photo.id} className="overflow-hidden">
                      <div className="aspect-square bg-gray-200">
                        <img 
                          src={photo.thumbnailUrl} 
                          alt={photo.title || 'Photo'} 
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <CardContent className="p-3">
                        <h4 className="font-medium text-sm">{photo.title || 'Untitled Photo'}</h4>
                        <p className="text-xs text-[#6C757D] mb-2">Event: {photo.eventName}</p>
                        <div className="flex space-x-2">
                          <Button 
                            size="sm" 
                            className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                            onClick={() => photoActionMutation.mutate({ photoId: photo.id, action: 'approve' })}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Approve
                          </Button>
                          <Button 
                            size="sm" 
                            variant="destructive"
                            className="flex-1"
                            onClick={() => photoActionMutation.mutate({ photoId: photo.id, action: 'reject' })}
                          >
                            <XCircle className="h-3 w-3 mr-1" />
                            Reject
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[#6C757D] mb-2">All Caught Up!</h3>
                  <p className="text-[#6C757D]">No photos are waiting for approval.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                <TrendingUp className="h-5 w-5 mr-2" />
                School Analytics Dashboard
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Monthly Growth */}
                <div>
                  <h4 className="font-medium mb-3">Monthly Growth</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">+{analytics?.monthlyGrowth?.events || 0}%</div>
                      <div className="text-sm text-blue-600">Events Growth</div>
                    </div>
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">+{analytics?.monthlyGrowth?.photos || 0}%</div>
                      <div className="text-sm text-green-600">Photos Growth</div>
                    </div>
                    <div className="text-center p-4 bg-orange-50 rounded-lg">
                      <div className="text-2xl font-bold text-orange-600">+{analytics?.monthlyGrowth?.views || 0}%</div>
                      <div className="text-sm text-orange-600">Views Growth</div>
                    </div>
                  </div>
                </div>

                {/* Top Events */}
                <div>
                  <h4 className="font-medium mb-3">Most Popular Events</h4>
                  <div className="space-y-2">
                    {(analytics?.topEvents || []).map((event: any, index: number) => (
                      <div key={event.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                        <div>
                          <span className="font-medium">#{index + 1} {event.name}</span>
                          <span className="text-sm text-[#6C757D] ml-2">({event.photoCount} photos)</span>
                        </div>
                        <Badge variant="outline">{event.views} views</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Events Management Tab */}
        <TabsContent value="events" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                <Calendar className="h-5 w-5 mr-2" />
                Event Management
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Filters and Search */}
              <div className="mb-6 space-y-4">
                <div className="flex flex-col lg:flex-row gap-4">
                  {/* Search */}
                  <div className="flex-1">
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-[#6C757D]" />
                      <Input
                        placeholder="Search events..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  
                  {/* Status Filter */}
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full lg:w-48">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  {/* Category Filter */}
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-full lg:w-48">
                      <SelectValue placeholder="Filter by category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Categories</SelectItem>
                      <SelectItem value="sports">Sports</SelectItem>
                      <SelectItem value="culture">Culture</SelectItem>
                      <SelectItem value="academic">Academic</SelectItem>
                      <SelectItem value="social">Social</SelectItem>
                      <SelectItem value="general">General</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  {/* Sort */}
                  <Select value={`${sortBy}-${sortOrder}`} onValueChange={(value) => {
                    const [by, order] = value.split('-');
                    setSortBy(by);
                    setSortOrder(order);
                  }}>
                    <SelectTrigger className="w-full lg:w-48">
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="date-desc">Date (Newest)</SelectItem>
                      <SelectItem value="date-asc">Date (Oldest)</SelectItem>
                      <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                      <SelectItem value="name-desc">Name (Z-A)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Events List */}
              <div className="space-y-4">
                {events && events.length > 0 ? (
                  events
                    .filter((event: any) => {
                      // Apply search filter
                      if (searchTerm && !event.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
                          !event.description?.toLowerCase().includes(searchTerm.toLowerCase())) {
                        return false;
                      }
                      // Apply status filter
                      if (statusFilter !== 'all' && event.status !== statusFilter) {
                        return false;
                      }
                      // Apply category filter
                      if (categoryFilter !== 'all' && event.category !== categoryFilter) {
                        return false;
                      }
                      return true;
                    })
                    .sort((a: any, b: any) => {
                      if (sortBy === 'date') {
                        const dateA = new Date(a.startDate).getTime();
                        const dateB = new Date(b.startDate).getTime();
                        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
                      } else if (sortBy === 'name') {
                        return sortOrder === 'asc' 
                          ? a.name.localeCompare(b.name)
                          : b.name.localeCompare(a.name);
                      }
                      return 0;
                    })
                    .map((event: any) => (
                      <Card key={event.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-6">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center space-x-3 mb-2">
                                <h3 className="text-lg font-semibold text-[#2C3E50]">{event.name}</h3>
                                <Badge variant={
                                  event.status === 'active' ? 'default' :
                                  event.status === 'upcoming' ? 'secondary' : 'outline'
                                } className={
                                  event.status === 'active' ? 'bg-green-100 text-green-800' :
                                  event.status === 'upcoming' ? 'bg-blue-100 text-blue-800' :
                                  'bg-gray-100 text-gray-800'
                                }>
                                  {event.status}
                                </Badge>
                                <Badge variant="outline" className="capitalize">
                                  {event.category || 'general'}
                                </Badge>
                              </div>
                              
                              {event.description && (
                                <p className="text-[#6C757D] mb-3 line-clamp-2">{event.description}</p>
                              )}
                              
                              <div className="flex items-center space-x-4 text-sm text-[#6C757D]">
                                <div className="flex items-center">
                                  <Clock className="h-4 w-4 mr-1" />
                                  {new Date(event.startDate).toLocaleDateString()} - {new Date(event.endDate).toLocaleDateString()}
                                </div>
                                {event.location && (
                                  <div className="flex items-center">
                                    <MapPin className="h-4 w-4 mr-1" />
                                    {event.location}
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            <div className="flex items-center space-x-2 ml-4">
                              <CreateEventModal event={{
                                id: event.id,
                                name: event.name,
                                description: event.description,
                                location: event.location,
                                startDate: event.startDate,
                                endDate: event.endDate,
                                isPublic: event.isPublic,
                                category: event.category,
                                schoolAffiliation: event.schoolAffiliation,
                                tags: event.tags,
                                collaborators: event.collaboratorIds?.map((id: number) => id.toString()),
                                coverImageUrl: event.coverImageUrl,
                                defaultPhotoPrice: event.defaultPhotoPrice,
                                schoolPassword: event.schoolPassword
                              }} isEditing={true}>
                                <Button variant="outline" size="sm">
                                  <Edit className="h-4 w-4" />
                                </Button>
                              </CreateEventModal>
                              
                              <Button variant="outline" size="sm">
                                <Eye className="h-4 w-4" />
                              </Button>
                              
                              <Button variant="outline" size="sm">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                ) : (
                  <div className="text-center py-12">
                    <Calendar className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-[#6C757D] mb-2">No Events Yet</h3>
                    <p className="text-[#6C757D] mb-4">Start creating events to showcase your school activities.</p>
                    <CreateEventModal>
                      <Button className="bg-[#F39C12] hover:bg-[#E67E22] text-white">
                        <Calendar className="h-4 w-4 mr-2" />
                        Create Your First Event
                      </Button>
                    </CreateEventModal>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Activity Log Tab */}
        <TabsContent value="activity" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activityLogs && activityLogs.length > 0 ? (
                <div className="space-y-3">
                  {activityLogs.map((log: any) => (
                    <div key={log.id} className="flex items-start space-x-3 p-3 border-l-2 border-[#F39C12] bg-orange-50">
                      <div className="flex-1">
                        <p className="text-sm font-medium">{log.action}</p>
                        <p className="text-xs text-[#6C757D]">
                          by {log.adminUser?.firstName} {log.adminUser?.lastName} • {new Date(log.createdAt).toLocaleString()}
                        </p>
                        {log.details && (
                          <p className="text-xs text-[#6C757D] mt-1">{log.details}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Activity className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[#6C757D] mb-2">No Activity Yet</h3>
                  <p className="text-[#6C757D]">Admin activity will appear here as actions are performed.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}