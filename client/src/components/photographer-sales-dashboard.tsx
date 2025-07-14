import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DollarSign, TrendingUp, Camera, Calendar } from "lucide-react";
import { format } from "date-fns";

interface PhotographerSalesDashboardProps {
  eventId: number;
  photographerId: number;
}

export function PhotographerSalesDashboard({ eventId, photographerId }: PhotographerSalesDashboardProps) {
  const { data: earnings, isLoading } = useQuery({
    queryKey: [`/api/events/${eventId}/photographer-earnings`],
    enabled: !!eventId
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-16" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!earnings) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Camera className="w-5 h-5" />
            Photographer Earnings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500">No earnings data available yet.</p>
        </CardContent>
      </Card>
    );
  }

  const { totalEarnings, totalSales, commissionRate, earnings: salesList } = earnings;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-green-600" />
              Total Earnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              R{totalEarnings.toFixed(2)}
            </div>
            <p className="text-xs text-gray-500">
              {commissionRate}% commission rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              Total Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {totalSales}
            </div>
            <p className="text-xs text-gray-500">
              Photos sold
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Camera className="w-4 h-4 text-purple-600" />
              Avg. per Photo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">
              R{totalSales > 0 ? (totalEarnings / totalSales).toFixed(2) : '0.00'}
            </div>
            <p className="text-xs text-gray-500">
              Average earnings
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Sales List */}
      {salesList && salesList.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Recent Sales
            </CardTitle>
            <CardDescription>
              Individual photo sales with earnings breakdown
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {salesList.map((sale: any, index: number) => (
                <div key={index} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                      <Camera className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">Photo #{sale.photoId}</p>
                      <p className="text-sm text-gray-500">
                        {format(new Date(sale.createdAt), 'MMM dd, yyyy')}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-green-600">
                      R{parseFloat(sale.photographerEarnings).toFixed(2)}
                    </div>
                    <div className="text-sm text-gray-500">
                      from R{parseFloat(sale.saleAmount).toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}