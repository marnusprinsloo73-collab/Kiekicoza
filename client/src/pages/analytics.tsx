import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, TrendingUp, DollarSign, Eye, Download, Users, Camera, Star } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useCurrency } from "@/hooks/use-currency";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { Event, Photo, Order } from "@shared/schema";

interface AnalyticsData {
  totalRevenue: number;
  totalSales: number;
  totalViews: number;
  totalDownloads: number;
  averageOrderValue: number;
  topPerformingEvents: Event[];
  topSellingPhotos: Photo[];
  recentOrders: Order[];
  salesByMonth: { month: string; revenue: number; sales: number }[];
  popularTags: { tag: string; count: number }[];
}

export default function Analytics() {
  const { user, isAuthenticated } = useAuth();
  const { formatPrice } = useCurrency();

  const { data: analytics, isLoading } = useQuery<AnalyticsData>({
    queryKey: [`/api/users/${user?.id}/analytics`],
    enabled: !!user?.id && isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">Please sign in to view analytics.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-8">
            <div className="h-8 bg-gray-200 rounded w-1/4"></div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">Analytics Dashboard</h1>
          <p className="text-[#6C757D]">Track your photo sales and performance</p>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {formatCurrency(analytics?.totalRevenue || 0)}
              </div>
              <p className="text-xs text-[#6C757D]">+20.1% from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">Total Sales</CardTitle>
              <TrendingUp className="h-4 w-4 text-[#F39C12]" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {analytics?.totalSales || 0}
              </div>
              <p className="text-xs text-[#6C757D]">+15.3% from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">Photo Views</CardTitle>
              <Eye className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {analytics?.totalViews || 0}
              </div>
              <p className="text-xs text-[#6C757D]">+8.7% from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-[#6C757D]">Downloads</CardTitle>
              <Download className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-[#2C3E50]">
                {analytics?.totalDownloads || 0}
              </div>
              <p className="text-xs text-[#6C757D]">+12.5% from last month</p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Analytics */}
        <Tabs defaultValue="performance" className="space-y-6">
          <TabsList>
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="sales">Sales</TabsTrigger>
            <TabsTrigger value="content">Content</TabsTrigger>
          </TabsList>

          {/* Performance Tab */}
          <TabsContent value="performance" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Performing Events */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Star className="w-5 h-5" />
                    Top Performing Events
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {analytics?.topPerformingEvents?.map((event, index) => (
                      <div key={event.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="font-medium text-[#2C3E50]">{event.name}</p>
                          <p className="text-sm text-[#6C757D]">{formatDate(event.startDate)}</p>
                        </div>
                        <Badge variant="secondary">#{index + 1}</Badge>
                      </div>
                    )) || (
                      <p className="text-[#6C757D] text-center py-4">No events yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Top Selling Photos */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="w-5 h-5" />
                    Top Selling Photos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {analytics?.topSellingPhotos?.map((photo, index) => (
                      <div key={photo.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <img
                            src={photo.thumbnailUrl || photo.url}
                            alt={photo.title || 'Photo'}
                            className="w-12 h-12 object-cover rounded"
                          />
                          <div>
                            <p className="font-medium text-[#2C3E50]">{photo.title || `Photo ${photo.id}`}</p>
                            <p className="text-sm text-[#6C757D]">{formatPrice(parseFloat(photo.price))}</p>
                          </div>
                        </div>
                        <Badge variant="secondary">#{index + 1}</Badge>
                      </div>
                    )) || (
                      <p className="text-[#6C757D] text-center py-4">No sales yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Sales Tab */}
          <TabsContent value="sales" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Sales Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>Sales Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Average Order Value</span>
                    <span className="font-medium">{formatCurrency(analytics?.averageOrderValue || 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Total Orders</span>
                    <span className="font-medium">{analytics?.totalSales || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Conversion Rate</span>
                    <span className="font-medium">2.4%</span>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Orders */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Recent Orders</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {analytics?.recentOrders?.map((order) => (
                      <div key={order.id} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-medium text-[#2C3E50]">{order.buyerName}</p>
                          <p className="text-sm text-[#6C757D]">{order.buyerEmail}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-medium">{formatCurrency(parseFloat(order.total))}</p>
                          <Badge variant={order.status === 'completed' ? 'default' : 'secondary'}>
                            {order.status}
                          </Badge>
                        </div>
                      </div>
                    )) || (
                      <p className="text-[#6C757D] text-center py-4">No orders yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Content Tab */}
          <TabsContent value="content" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Popular Tags */}
              <Card>
                <CardHeader>
                  <CardTitle>Popular Tags</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {analytics?.popularTags?.map((tag, index) => (
                      <div key={tag.tag} className="flex items-center justify-between">
                        <Badge variant="outline">{tag.tag}</Badge>
                        <span className="text-sm text-[#6C757D]">{tag.count} photos</span>
                      </div>
                    )) || (
                      <p className="text-[#6C757D] text-center py-4">No tags yet</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Content Performance */}
              <Card>
                <CardHeader>
                  <CardTitle>Content Performance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Total Photos</span>
                    <span className="font-medium">124</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Photos Sold</span>
                    <span className="font-medium">47</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Sale Rate</span>
                    <span className="font-medium">37.9%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#6C757D]">Avg. Price</span>
                    <span className="font-medium">{formatCurrency(15.50)}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}