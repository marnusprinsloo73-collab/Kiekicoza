import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
// import { Progress } from '@/components/ui/progress';
import { 
  TrendingUp, 
  TrendingDown, 
  Eye, 
  Download, 
  ShoppingCart, 
  DollarSign,
  Users,
  Image,
  Calendar,
  Award,
  Target,
  BarChart3
} from 'lucide-react';
import { useCurrency } from '@/hooks/use-currency';

interface AnalyticsData {
  totalRevenue: number;
  revenueGrowth: number;
  totalPhotos: number;
  totalViews: number;
  totalDownloads: number;
  conversionRate: number;
  topEvents: Array<{
    id: number;
    name: string;
    revenue: number;
    views: number;
    sales: number;
  }>;
  monthlyStats: Array<{
    month: string;
    revenue: number;
    photos: number;
    sales: number;
  }>;
  performanceMetrics: {
    avgPhotoPrice: number;
    bestSellingPrice: number;
    totalCustomers: number;
    repeatCustomers: number;
    avgOrderValue: number;
  };
}

interface AnalyticsDashboardProps {
  userId: number;
  timeRange?: '7d' | '30d' | '90d' | '1y';
}

export function AnalyticsDashboard({ userId, timeRange = '30d' }: AnalyticsDashboardProps) {
  const { formatPrice } = useCurrency();

  const { data: analytics, isLoading } = useQuery({
    queryKey: [`/api/analytics/photographer/${userId}`, timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/photographer/${userId}?timeRange=${timeRange}`, {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return response.json();
    },
    enabled: !!userId,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[...Array(6)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/3 mb-2"></div>
                <div className="h-8 bg-gray-200 rounded w-2/3 mb-4"></div>
                <div className="h-2 bg-gray-200 rounded w-full"></div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!analytics) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">
            No Analytics Data Available
          </h3>
          <p className="text-[#6C757D]">
            Start uploading photos and making sales to see your analytics here.
          </p>
        </CardContent>
      </Card>
    );
  }

  const data: AnalyticsData = analytics;

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#6C757D]">Total Revenue</p>
                <p className="text-2xl font-bold text-[#2C3E50]">
                  {formatPrice(data.totalRevenue)}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                <DollarSign className="w-6 h-6 text-green-600" />
              </div>
            </div>
            <div className="flex items-center mt-4">
              {data.revenueGrowth >= 0 ? (
                <TrendingUp className="w-4 h-4 text-green-500 mr-1" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-500 mr-1" />
              )}
              <span className={`text-sm font-medium ${data.revenueGrowth >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {Math.abs(data.revenueGrowth)}% vs last period
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Total Photos */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#6C757D]">Photos Uploaded</p>
                <p className="text-2xl font-bold text-[#2C3E50]">
                  {data.totalPhotos.toLocaleString()}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Image className="w-6 h-6 text-blue-600" />
              </div>
            </div>
            <div className="flex items-center mt-4">
              <Eye className="w-4 h-4 text-blue-500 mr-1" />
              <span className="text-sm text-[#6C757D]">
                {data.totalViews.toLocaleString()} total views
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Conversion Rate */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#6C757D]">Conversion Rate</p>
                <p className="text-2xl font-bold text-[#2C3E50]">
                  {data.conversionRate.toFixed(1)}%
                </p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                <Target className="w-6 h-6 text-purple-600" />
              </div>
            </div>
            <div className="mt-4">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div 
                  className="bg-purple-600 h-2 rounded-full transition-all duration-300" 
                  style={{ width: `${data.conversionRate}%` }}
                ></div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Average Order Value */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#6C757D]">Avg Order Value</p>
                <p className="text-2xl font-bold text-[#2C3E50]">
                  {formatPrice(data.performanceMetrics.avgOrderValue)}
                </p>
              </div>
              <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center">
                <ShoppingCart className="w-6 h-6 text-orange-600" />
              </div>
            </div>
            <div className="flex items-center mt-4">
              <Users className="w-4 h-4 text-orange-500 mr-1" />
              <span className="text-sm text-[#6C757D]">
                {data.performanceMetrics.totalCustomers} customers
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Performance Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Performing Events */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#F39C12]" />
              Top Performing Events
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.topEvents.slice(0, 5).map((event, index) => (
                <div key={event.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#F39C12] text-white rounded-full flex items-center justify-center text-sm font-bold">
                      {index + 1}
                    </div>
                    <div>
                      <p className="font-medium text-[#2C3E50] truncate max-w-[150px]">
                        {event.name}
                      </p>
                      <p className="text-xs text-[#6C757D]">
                        {event.sales} sales • {event.views} views
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#2C3E50]">
                      {formatPrice(event.revenue)}
                    </p>
                    <p className="text-xs text-[#6C757D]">
                      {((event.sales / event.views) * 100).toFixed(1)}% conversion
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Performance Metrics */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#F39C12]" />
              Performance Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#6C757D]">Average Photo Price</span>
                <Badge variant="outline">
                  {formatPrice(data.performanceMetrics.avgPhotoPrice)}
                </Badge>
              </div>
              
              <div className="flex items-center justify-between">
                <span className="text-sm text-[#6C757D]">Best Selling Price Point</span>
                <Badge className="bg-green-100 text-green-800 border-green-200">
                  {formatPrice(data.performanceMetrics.bestSellingPrice)}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-[#6C757D]">Total Downloads</span>
                <Badge variant="outline">
                  {data.totalDownloads.toLocaleString()}
                </Badge>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-sm text-[#6C757D]">Repeat Customers</span>
                <div className="flex items-center gap-2">
                  <div className="w-16 bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-green-500 h-2 rounded-full transition-all duration-300" 
                      style={{ width: `${(data.performanceMetrics.repeatCustomers / data.performanceMetrics.totalCustomers) * 100}%` }}
                    ></div>
                  </div>
                  <Badge variant="outline">
                    {Math.round((data.performanceMetrics.repeatCustomers / data.performanceMetrics.totalCustomers) * 100)}%
                  </Badge>
                </div>
              </div>
            </div>

            {/* Recommendations */}
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h4 className="text-sm font-semibold text-blue-800 mb-2">💡 Optimization Tips</h4>
              <ul className="text-xs text-blue-700 space-y-1">
                {data.conversionRate < 5 && (
                  <li>• Your conversion rate is below average - consider improving photo titles and descriptions</li>
                )}
                {data.performanceMetrics.avgPhotoPrice < 25 && (
                  <li>• Your average price is low - consider premium pricing for high-quality shots</li>
                )}
                {data.performanceMetrics.repeatCustomers / data.performanceMetrics.totalCustomers < 0.3 && (
                  <li>• Build customer loyalty with consistent quality and follow-up engagement</li>
                )}
                {data.topEvents.length < 3 && (
                  <li>• Participate in more events to diversify your revenue streams</li>
                )}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Trends Chart Placeholder */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#F39C12]" />
            Monthly Performance Trends
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
            <div className="text-center">
              <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-[#6C757D]">
                Interactive charts coming soon - showing revenue, photos, and sales trends
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}