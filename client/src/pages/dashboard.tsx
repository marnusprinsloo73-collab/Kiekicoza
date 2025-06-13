import { Link, useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Calendar, Camera, TrendingUp, DollarSign, Plus, Eye, Edit, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import type { Event } from "@shared/schema";

interface Stats {
  totalEvents: number;
  totalPhotos: number;
  photosSold: number;
  revenue: number;
}

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: userEvents = [], isLoading: eventsLoading } = useQuery<Event[]>({
    queryKey: [`/api/users/${user?.id}/events`],
    enabled: !!user?.id,
  });

  const { data: stats, isLoading: statsLoading } = useQuery<Stats>({
    queryKey: [`/api/users/${user?.id}/stats`],
    enabled: !!user?.id,
  });

  // Delete event mutation
  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const response = await fetch(`/api/events/${eventId}`, {
        method: 'DELETE',
        credentials: 'include'
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete event');
      }
    },
    onSuccess: () => {
      toast({
        title: "Event Deleted",
        description: "Event has been deleted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] });
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/stats`] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete event. Please try again.",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation('/auth');
    }
  }, [isAuthenticated, setLocation]);

  if (!isAuthenticated) {
    return null; // Will redirect to auth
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

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">
              Photographer Dashboard
            </h1>
            <p className="text-[#6C757D]">
              Manage your events and track your sales
            </p>
          </div>
          <div className="flex gap-3 mt-4 lg:mt-0">
            <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/upload">
                <Plus className="w-4 h-4 mr-2" />
                Upload Photos
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/create-event">
                <Plus className="w-4 h-4 mr-2" />
                Create Event
              </Link>
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">
                Total Events
              </CardTitle>
              <Calendar className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {statsLoading ? "..." : stats?.totalEvents || 0}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">
                Photos Uploaded
              </CardTitle>
              <Camera className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {statsLoading ? "..." : stats?.totalPhotos || 0}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">
                Photos Sold
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-[#F39C12]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {statsLoading ? "..." : stats?.photosSold || 0}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">
                Revenue
              </CardTitle>
              <DollarSign className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                ${statsLoading ? "..." : stats?.revenue || 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Events */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#2C3E50]">Recent Events</CardTitle>
          </CardHeader>
          <CardContent>
            {eventsLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center space-x-4 animate-pulse">
                    <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/6"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/6"></div>
                    <div className="h-4 bg-gray-200 rounded w-1/6"></div>
                  </div>
                ))}
              </div>
            ) : userEvents.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-[#6C757D] mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">
                  No events yet
                </h3>
                <p className="text-[#6C757D] mb-4">
                  Create your first event to start uploading and selling photos.
                </p>
                <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                  <Link href="/create-event">Create Event</Link>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-3 px-4 font-medium text-[#6C757D]">
                        Event Name
                      </th>
                      <th className="text-left py-3 px-4 font-medium text-[#6C757D]">
                        Date
                      </th>
                      <th className="text-left py-3 px-4 font-medium text-[#6C757D]">
                        Status
                      </th>
                      <th className="text-left py-3 px-4 font-medium text-[#6C757D]">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {userEvents.map((event) => (
                      <tr key={event.id} className="border-b">
                        <td className="py-4 px-4">
                          <div>
                            <div className="font-medium text-[#2C3E50]">
                              {event.name}
                            </div>
                            {event.location && (
                              <div className="text-sm text-[#6C757D]">
                                {event.location}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4 text-[#6C757D]">
                          {new Date(event.startDate).toLocaleDateString()}
                        </td>
                        <td className="py-4 px-4">
                          <Badge className={getStatusColor(event.status)}>
                            {event.status}
                          </Badge>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex gap-2">
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="text-[#F39C12] hover:text-[#F39C12]/80"
                            >
                              <Link href={`/events/${event.id}`}>
                                <Eye className="w-4 h-4" />
                              </Link>
                            </Button>
                            <Button
                              asChild
                              variant="ghost"
                              size="sm"
                              className="text-[#2C3E50] hover:text-[#2C3E50]/80"
                            >
                              <Link href={`/edit-event/${event.id}`}>
                                <Edit className="w-4 h-4" />
                              </Link>
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Event</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete "{event.name}"? This action cannot be undone.
                                    All photos and folders associated with this event will also be deleted.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteEventMutation.mutate(event.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                    disabled={deleteEventMutation.isPending}
                                  >
                                    Delete Event
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
