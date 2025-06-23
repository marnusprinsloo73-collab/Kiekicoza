import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getQueryFn } from "@/lib/queryClient";
import { DollarSign, TrendingUp, Camera, Award } from "lucide-react";

interface PhotographerEarningsProps {
  photographerId: number;
  eventId?: number;
}

export function PhotographerEarnings({ photographerId, eventId }: PhotographerEarningsProps) {
  const { data: earnings, isLoading } = useQuery({
    queryKey: [`/api/photographers/${photographerId}/earnings`, { eventId: eventId?.toString() }],
    queryFn: getQueryFn({ on401: "throw" })
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div>Loading earnings data...</div>
        </CardContent>
      </Card>
    );
  }

  if (!earnings) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-muted-foreground">No earnings data available</div>
        </CardContent>
      </Card>
    );
  }

  const totalEarnings = parseFloat(earnings.totalEarnings || 0);
  const totalSales = parseFloat(earnings.totalSales || 0);
  const salesCount = parseInt(earnings.salesCount || 0);
  const platformCommission = totalSales - totalEarnings;
  const commissionRate = 85; // 85% to photographer

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Earnings */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
          <DollarSign className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold text-green-600">R{totalEarnings.toFixed(2)}</div>
          <p className="text-xs text-muted-foreground">
            {commissionRate}% of total sales
          </p>
        </CardContent>
      </Card>

      {/* Total Sales */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Sales</CardTitle>
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">R{totalSales.toFixed(2)}</div>
          <p className="text-xs text-muted-foreground">
            Gross sales volume
          </p>
        </CardContent>
      </Card>

      {/* Number of Sales */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Photos Sold</CardTitle>
          <Camera className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{salesCount}</div>
          <p className="text-xs text-muted-foreground">
            Individual photo sales
          </p>
        </CardContent>
      </Card>

      {/* Average Sale Price */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Avg. Sale Price</CardTitle>
          <Award className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            R{salesCount > 0 ? (totalSales / salesCount).toFixed(2) : "0.00"}
          </div>
          <p className="text-xs text-muted-foreground">
            Per photo sold
          </p>
        </CardContent>
      </Card>

      {/* Commission Breakdown */}
      <Card className="md:col-span-2 lg:col-span-4">
        <CardHeader>
          <CardTitle className="text-lg">Commission Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="default">Photographer ({commissionRate}%)</Badge>
                <span className="text-sm text-muted-foreground">Your earnings</span>
              </div>
              <span className="font-medium text-green-600">R{totalEarnings.toFixed(2)}</span>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline">Platform (15%)</Badge>
                <span className="text-sm text-muted-foreground">Platform commission</span>
              </div>
              <span className="font-medium">R{platformCommission.toFixed(2)}</span>
            </div>
            
            <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
              <div 
                className="h-full bg-green-500 transition-all duration-300"
                style={{ width: `${commissionRate}%` }}
              />
            </div>
            
            <div className="text-xs text-muted-foreground">
              Commission structure: {commissionRate}% to photographer, 15% platform fee
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}