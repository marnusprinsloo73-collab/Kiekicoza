import { Link, useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { LazyModal } from "@/components/lazy-modal";
import { DashboardCard } from "@/components/dashboard-card";
import { ErrorBoundary } from "@/components/error-boundary";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Calendar, Camera, TrendingUp, DollarSign, Plus, Eye, Edit, BarChart3, FileImage } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCurrency } from "@/hooks/use-currency";
import { PullToRefresh } from "@/components/pull-to-refresh";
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

  const { data: userEvents = [], isLoading: eventsLoading } = useQuery<Event[]>({
    queryKey: [`/api/users/${user?.id}/events`],
    enabled: !!user?.id && isAuthenticated,
  });

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats } = useQuery<Stats>({
    queryKey: [`/api/users/${user?.id}/stats`],
    enabled: !!user?.id && isAuthenticated,
    staleTime: 2 * 60 * 1000, // 2 minutes
    retry: 3,
  });

  const { data: photoSales = [], isLoading: salesLoading, error: salesError, refetch: refetchSales } = useQuery<PhotoSale[]>({
    queryKey: [`/api/photographers/${user?.id}/sales`],
    enabled: !!user?.id && isAuthenticated && salesModalOpen,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  const { data: eventBreakdown = [], isLoading: eventBreakdownLoading } = useQuery<EventBreakdown[]>({
    queryKey: [`/api/photographers/${user?.id}/event-breakdown`],
    enabled: !!user?.id && isAuthenticated,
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

  // All hooks must be called before any conditional returns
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

  const handleRefresh = async () => {
    // Invalidate all dashboard-related queries to force refresh
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/events`] }),
      queryClient.invalidateQueries({ queryKey: [`/api/users/${user?.id}/stats`] }),
      queryClient.invalidateQueries({ queryKey: [`/api/events`] })
    ]);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Dialog>
            <DialogTrigger asChild>
              <Card className="cursor-pointer hover:shadow-md transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">
                    Total Events
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-3 w-3 text-gray-400" />
                    <Calendar className="h-4 w-4 text-blue-600" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#2C3E50]">
                    {statsLoading ? "..." : stats?.totalEvents || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Click for event breakdown
                  </p>
                </CardContent>
              </Card>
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

          <Dialog>
            <DialogTrigger asChild>
              <Card className="cursor-pointer hover:shadow-md transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">
                    Photos Sold
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-3 w-3 text-gray-400" />
                    <TrendingUp className="h-4 w-4 text-[#F39C12]" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#2C3E50]">
                    {statsLoading ? "..." : stats?.photosSold || 0}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Click for photo breakdown
                  </p>
                </CardContent>
              </Card>
            </DialogTrigger>
            <DialogContent className="max-w-5xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Camera className="h-5 w-5" />
                  Photo Sales Breakdown
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {photoBreakdownLoading ? (
                  <div className="text-center py-8">Loading photo data...</div>
                ) : photoBreakdown.length === 0 ? (
                  <div className="text-center py-8">
                    <FileImage className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="font-medium mb-2">No Photo Sales Yet</h3>
                    <p className="text-muted-foreground">Your sold photos will appear here with sales statistics.</p>
                  </div>
                ) : (
                  <>
                    {/* Photo Summary */}
                    <div className="grid md:grid-cols-4 gap-4 mb-6">
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Unique Photos Sold</div>
                          <div className="text-xl font-bold">{photoBreakdown.length}</div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Total Sales Count</div>
                          <div className="text-xl font-bold">
                            {photoBreakdown.reduce((sum, photo) => sum + photo.timesSold, 0)}
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Total Revenue</div>
                          <div className="text-xl font-bold">
                            {formatPrice(photoBreakdown.reduce((sum, photo) => sum + parseFloat(photo.totalRevenue.toString()), 0))}
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Your Earnings</div>
                          <div className="text-xl font-bold text-green-600">
                            {formatPrice(photoBreakdown.reduce((sum, photo) => sum + parseFloat(photo.photographerEarnings.toString()), 0))}
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Photos Table */}
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Photo</TableHead>
                          <TableHead>Event</TableHead>
                          <TableHead className="text-right">Times Sold</TableHead>
                          <TableHead className="text-right">Total Revenue</TableHead>
                          <TableHead className="text-right">Your Earnings</TableHead>
                          <TableHead>Last Sold</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {photoBreakdown.map((photo) => (
                          <TableRow key={photo.photoId}>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <img
                                  src={photo.thumbnailUrl || photo.photoUrl}
                                  alt={photo.photoTitle || "Photo"}
                                  className="w-12 h-12 object-cover rounded"
                                />
                                <div>
                                  <div className="font-medium">{photo.photoTitle || `Photo #${photo.photoId}`}</div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Link href={`/events/${photo.eventId}`} className="text-blue-600 hover:underline">
                                {photo.eventName}
                              </Link>
                            </TableCell>
                            <TableCell className="text-right">
                              <Badge variant="outline">{photo.timesSold}x</Badge>
                            </TableCell>
                            <TableCell className="text-right font-medium">
                              {formatPrice(parseFloat(photo.totalRevenue.toString()))}
                            </TableCell>
                            <TableCell className="text-right font-medium text-green-600">
                              {formatPrice(parseFloat(photo.photographerEarnings.toString()))}
                            </TableCell>
                            <TableCell>
                              {new Date(photo.lastSoldDate).toLocaleDateString()}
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

          <Dialog open={salesModalOpen} onOpenChange={setSalesModalOpen}>
            <DialogTrigger asChild>
              <Card className="cursor-pointer hover:shadow-md transition-shadow">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-[#6C757D]">
                    Revenue
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-3 w-3 text-gray-400" />
                    <DollarSign className="h-4 w-4 text-purple-600" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#2C3E50]">
                    {statsLoading ? "..." : formatPrice(stats?.revenue || 0)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Click to view sales details
                  </p>
                </CardContent>
              </Card>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Photo Sales Statistics
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {salesLoading ? (
                  <div className="text-center py-8">Loading sales data...</div>
                ) : photoSales.length === 0 ? (
                  <div className="text-center py-8">
                    <FileImage className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="font-medium mb-2">No Sales Yet</h3>
                    <p className="text-muted-foreground">
                      Your photo sales will appear here once customers make purchases.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Sales Summary */}
                    <div className="grid md:grid-cols-3 gap-4 mb-6">
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Total Sales</div>
                          <div className="text-xl font-bold">
                            {formatPrice(photoSales.reduce((sum, sale) => sum + parseFloat(sale.saleAmount.toString()), 0))}
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Your Earnings (75%)</div>
                          <div className="text-xl font-bold text-green-600">
                            {formatPrice(photoSales.reduce((sum, sale) => sum + parseFloat(sale.photographerEarnings.toString()), 0))}
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="text-sm text-muted-foreground">Photos Sold</div>
                          <div className="text-xl font-bold">{photoSales.length}</div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Sales Table */}
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Photo</TableHead>
                          <TableHead>Event</TableHead>
                          <TableHead>Sale Date</TableHead>
                          <TableHead className="text-right">Sale Amount</TableHead>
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
                                  alt={sale.photoTitle || "Photo"}
                                  className="w-12 h-12 object-cover rounded"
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
                  </>
                )}
              </div>
            </DialogContent>
          </Dialog>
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
