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
  Trash2
} from "lucide-react";
import { EventCard } from "@/components/event-card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [eventSettingsOpen, setEventSettingsOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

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
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="own" className="flex items-center gap-2">
              <UserCheck className="h-4 w-4" />
              My Events ({ownEvents?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="collaboration" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              Collaboration Events ({collaborationEvents?.length || 0})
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
        </Tabs>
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