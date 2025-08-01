import { Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, Camera, TrendingUp, DollarSign, Plus, Eye, Edit, BarChart3, FileImage } from "lucide-react";
import { useAuth } from "@/hooks/use-auth-fixed";
import { useCurrency } from "@/hooks/use-currency";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { OfflineDetector } from "@/components/offline-detector";
import { DashboardCard } from "@/components/dashboard-card";
import { ErrorBoundary } from "@/components/error-boundary";
import { useRetry } from "@/hooks/use-retry";
import { useEffect, useState } from "react";
import type { Event } from "@shared/schema";

interface Stats {
  totalEvents: number;
  totalPhotos: number;
  photosSold: number;
  revenue: number;
}

interface PhotoSale {
  id: number;
  photoId: number;
  photoTitle: string;
  photoUrl: string;
  thumbnailUrl: string;
  eventName: string;
  saleAmount: number;
  photographerEarnings: number;
  platformCommission: number;
  orderDate: string;
  buyerName: string;
}

interface EventBreakdown {
  eventId: number;
  eventName: string;
  eventDate: string;
  photoCount: number;
  photosSold: number;
  totalRevenue: number;
  photographerEarnings: number;
  status: string;
}

interface PhotoBreakdown {
  photoId: number;
  photoTitle: string;
  photoUrl: string;
  thumbnailUrl: string;
  eventName: string;
  eventId: number;
  timesSold: number;
  totalRevenue: number;
  photographerEarnings: number;
  lastSoldDate: string;
}

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const { formatPrice } = useCurrency();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [salesModalOpen, setSalesModalOpen] = useState(false);
  const [eventsModalOpen, setEventsModalOpen] = useState(false);
  const { retry, isRetrying } = useRetry();

  const { data: userEvents = [], isLoading: eventsLoading } = useQuery<Event[]>({
    queryKey: [`/api/users/${user?.id}/events`],
    enabled: !!user?.id && isAuthenticated,
  });

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useQuery<Stats>({
    queryKey: [`/api/users/${user?.id}/stats`],
    enabled: !!user?.id && isAuthenticated,
    staleTime: 2 * 60 * 1000,
    retry: 3,
  });

  const { data: photoSales = [], isLoading: salesLoading, error: salesError, refetch: refetchSales } = useQuery<PhotoSale[]>({
    queryKey: [`/api/photographers/${user?.id}/sales`],
    enabled: !!user?.id && isAuthenticated && salesModalOpen,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const { data: eventBreakdown = [], isLoading: eventBreakdownLoading } = useQuery<EventBreakdown[]>({
    queryKey: [`/api/photographers/${user?.id}/event-breakdown`],
    enabled: !!user?.id && isAuthenticated && eventsModalOpen,
  });

  const { data: photoBreakdown = [], isLoading: photoBreakdownLoading } = useQuery<PhotoBreakdown[]>({
    queryKey: [`/api/photographers/${user?.id}/photo-breakdown`],
    enabled: !!user?.id && isAuthenticated,
  });

  useEffect(() => {
    if (!isAuthenticated) {
      setLocation('/auth');
    }
  }, [isAuthenticated, setLocation]);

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

  const handleRefresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] }),
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/stats`] }),
      queryClient.invalidateQueries({ queryKey: [`/api/events`] })
    ]);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <OfflineDetector />
      <PullToRefresh onRefresh={handleRefresh}>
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
              <Button asChild variant="outline">
                <Link href="/price-management">
                  <DollarSign className="w-4 h-4 mr-2" />
                  Manage Prices
                </Link>
              </Button>
            </div>
          </div>

          {/* Stats Cards */}
          <ErrorBoundary>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {/* Total Events Card */}
              <Dialog open={eventsModalOpen} onOpenChange={setEventsModalOpen}>
                <DialogTrigger asChild>
                  <DashboardCard
                    title="Total Events"
                    value={statsLoading ? "..." : stats?.totalEvents || 0}
                    subtitle="Click for event breakdown"
                    icon={
                      <div className="flex items-center gap-2">
                        <BarChart3 className="h-3 w-3 text-gray-400" />
                        <Calendar className="h-4 w-4 text-blue-600" />
                      </div>
                    }
                    loading={statsLoading}
                    error={statsError ? "Failed to load events" : undefined}
                    onRetry={refetchStats}
                    onClick={() => setEventsModalOpen(true)}
                  />
                </DialogTrigger>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Calendar className="h-5 w-5" />
                      Event Performance Overview
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    {eventBreakdownLoading ? (
                      <div className="text-center py-8">Loading event data...</div>
                    ) : eventBreakdown.length === 0 ? (
                      <div className="text-center py-8">
                        <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="font-medium mb-2">No Events Yet</h3>
                        <p className="text-muted-foreground">Create your first event to see performance data.</p>
                      </div>
                    ) : (
                      <>
                        {/* Event Summary */}
                        <div className="grid md:grid-cols-3 gap-4 mb-6">
                          <Card>
                            <CardContent className="p-4">
                              <div className="text-sm text-muted-foreground">Total Photos</div>
                              <div className="text-xl font-bold">
                                {eventBreakdown.reduce((sum, event) => sum + event.photoCount, 0)}
                              </div>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4">
                              <div className="text-sm text-muted-foreground">Photos Sold</div>
                              <div className="text-xl font-bold text-green-600">
                                {eventBreakdown.reduce((sum, event) => sum + event.photosSold, 0)}
                              </div>
                            </CardContent>
                          </Card>
                          <Card>
                            <CardContent className="p-4">
                              <div className="text-sm text-muted-foreground">Total Revenue</div>
                              <div className="text-xl font-bold">
                                {formatPrice(eventBreakdown.reduce((sum, event) => sum + parseFloat(event.totalRevenue.toString()), 0))}
                              </div>
                            </CardContent>
                          </Card>
                        </div>

                        {/* Events Table */}
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Event</TableHead>
                              <TableHead>Date</TableHead>
                              <TableHead className="text-right">Photos</TableHead>
                              <TableHead className="text-right">Sold</TableHead>
                              <TableHead className="text-right">Revenue</TableHead>
                              <TableHead className="text-right">Your Earnings</TableHead>
                              <TableHead>Status</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {eventBreakdown.map((event) => (
                              <TableRow key={event.eventId}>
                                <TableCell>
                                  <div className="font-medium">{event.eventName}</div>
                                </TableCell>
                                <TableCell>
                                  {new Date(event.eventDate).toLocaleDateString()}
                                </TableCell>
                                <TableCell className="text-right">{event.photoCount}</TableCell>
                                <TableCell className="text-right">
                                  <Badge variant="outline">{event.photosSold}</Badge>
                                </TableCell>
                                <TableCell className="text-right font-medium">
                                  {formatPrice(parseFloat(event.totalRevenue.toString()))}
                                </TableCell>
                                <TableCell className="text-right font-medium text-green-600">
                                  {formatPrice(parseFloat(event.photographerEarnings.toString()))}
                                </TableCell>
                                <TableCell>
                                  <Badge variant={event.status === 'active' ? 'default' : 'secondary'}>
                                    {event.status}
                                  </Badge>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </>
                    )}
                  </div>
                </DialogContent>
              </Dialog>

              {/* Photos Uploaded Card */}
              <DashboardCard
                title="Photos Uploaded"
                value={statsLoading ? "..." : stats?.totalPhotos || 0}
                icon={<Camera className="h-4 w-4 text-green-600" />}
                loading={statsLoading}
                error={statsError ? "Failed to load photos" : undefined}
                onRetry={refetchStats}
              />

              {/* Photos Sold Card */}
              <DashboardCard
                title="Photos Sold"
                value={statsLoading ? "..." : stats?.photosSold || 0}
                subtitle="Click for sales breakdown"
                icon={
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-3 w-3 text-gray-400" />
                    <TrendingUp className="h-4 w-4 text-[#F39C12]" />
                  </div>
                }
                loading={statsLoading}
                error={statsError ? "Failed to load sales" : undefined}
                onRetry={refetchStats}
                onClick={() => setSalesModalOpen(true)}
              />

              {/* Total Revenue Card */}
              <DashboardCard
                title="Total Revenue"
                value={statsLoading ? "..." : formatPrice(stats?.revenue || 0)}
                icon={<DollarSign className="h-4 w-4 text-green-600" />}
                loading={statsLoading}
                error={statsError ? "Failed to load revenue" : undefined}
                onRetry={refetchStats}
              />
            </div>
          </ErrorBoundary>

          {/* Sales Modal */}
          <Dialog open={salesModalOpen} onOpenChange={setSalesModalOpen}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Sales Breakdown
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {salesLoading ? (
                  <div className="text-center py-8">Loading sales data...</div>
                ) : photoSales.length === 0 ? (
                  <div className="text-center py-8">
                    <FileImage className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="font-medium mb-2">No Sales Yet</h3>
                    <p className="text-muted-foreground">Your photo sales will appear here.</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Photo</TableHead>
                        <TableHead>Event</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Your Earnings</TableHead>
                        <TableHead>Buyer</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {photoSales.map((sale) => (
                        <TableRow key={sale.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <img
                                src={sale.thumbnailUrl || sale.photoUrl}
                                alt={sale.photoTitle}
                                className="w-10 h-10 rounded object-cover"
                              />
                              <div>
                                <div className="font-medium">{sale.photoTitle || `Photo #${sale.photoId}`}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium">{sale.eventName}</div>
                          </TableCell>
                          <TableCell>
                            {new Date(sale.orderDate).toLocaleDateString()}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {formatPrice(parseFloat(sale.saleAmount.toString()))}
                          </TableCell>
                          <TableCell className="text-right font-medium text-green-600">
                            {formatPrice(parseFloat(sale.photographerEarnings.toString()))}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{sale.buyerName}</div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </DialogContent>
          </Dialog>

          {/* Events List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Your Events</span>
                <Button asChild size="sm">
                  <Link href="/create-event">
                    <Plus className="w-4 h-4 mr-2" />
                    Create New Event
                  </Link>
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {eventsLoading ? (
                <div className="text-center py-8">Loading events...</div>
              ) : userEvents.length === 0 ? (
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="font-medium mb-2">No Events Yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first event to start uploading and selling photos.
                  </p>
                  <Button asChild>
                    <Link href="/create-event">
                      <Plus className="w-4 h-4 mr-2" />
                      Create Your First Event
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium">Event Name</th>
                        <th className="text-left py-3 px-4 font-medium">Location</th>
                        <th className="text-left py-3 px-4 font-medium">Date</th>
                        <th className="text-left py-3 px-4 font-medium">Status</th>
                        <th className="text-left py-3 px-4 font-medium">Photos</th>
                        <th className="text-right py-3 px-4 font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {userEvents.map((event) => (
                        <tr key={event.id} className="border-b border-gray-100">
                          <td className="py-4 px-4">
                            <div className="font-medium text-[#2C3E50]">{event.name}</div>
                            <div className="text-sm text-gray-500 mt-1">
                              {event.description ? 
                                (event.description.length > 60 ? 
                                  `${event.description.substring(0, 60)}...` : 
                                  event.description
                                ) : 
                                'No description'
                              }
                            </div>
                          </td>
                          <td className="py-4 px-4 text-gray-600">{event.location}</td>
                          <td className="py-4 px-4 text-gray-600">
                            {event.startDate ? new Date(event.startDate).toLocaleDateString() : 'Not set'}
                          </td>
                          <td className="py-4 px-4">
                            <Badge className={getStatusColor(event.status)}>
                              {event.status}
                            </Badge>
                          </td>
                          <td className="py-4 px-4 text-gray-600">
                            {(event as any).photoCount || 0} photos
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
      </PullToRefresh>
    </div>
  );
}