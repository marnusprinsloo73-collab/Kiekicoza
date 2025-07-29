import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Link } from "wouter";
import { Download, Calendar, CreditCard, Image, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/use-auth-fixed";
import { useCurrency } from "@/hooks/use-currency";
import type { PhotoOrder as Order } from "@shared/schema";

interface PurchaseHistoryData {
  orders: Order[];
  totalPurchases: number;
  totalSpent: string;
}

export default function PurchaseHistory() {
  const { user } = useAuth();
  const { formatPrice } = useCurrency();

  const { data: historyData, isLoading } = useQuery<PurchaseHistoryData>({
    queryKey: [`/api/users/${user?.email}/purchase-history`],
    enabled: !!user?.email,
  });

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center text-[#2C3E50]">Sign In Required</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-[#6C757D] mb-4">
              Please sign in to view your purchase history.
            </p>
            <Button asChild className="bg-[#E74C3C] hover:bg-[#C0392B]">
              <Link href="/auth">Sign In</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#E74C3C] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#6C757D]">Loading your purchase history...</p>
        </div>
      </div>
    );
  }

  if (!historyData || historyData.orders.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] py-8">
        <div className="max-w-4xl mx-auto px-4">
          <div className="mb-8">
            <Button asChild variant="outline" size="sm" className="mb-4">
              <Link href="/dashboard">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
            <h1 className="text-3xl font-bold text-[#2C3E50]">Purchase History</h1>
          </div>

          <Card>
            <CardContent className="p-8 text-center">
              <CreditCard className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <h3 className="font-medium text-[#2C3E50] mb-2">No Purchases Yet</h3>
              <p className="text-[#6C757D] mb-4">
                You haven't made any purchases yet. Start by browsing our events and photos.
              </p>
              <Button asChild className="bg-[#E74C3C] hover:bg-[#C0392B]">
                <Link href="/events">Browse Events</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] py-8">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <Button asChild variant="outline" size="sm" className="mb-4">
            <Link href="/dashboard">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Link>
          </Button>
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-4">Purchase History</h1>
          
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <CreditCard className="w-8 h-8 text-[#E74C3C]" />
                  <div>
                    <p className="text-sm text-[#6C757D]">Total Orders</p>
                    <p className="text-2xl font-bold text-[#2C3E50]">{historyData.totalPurchases}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Image className="w-8 h-8 text-[#E74C3C]" />
                  <div>
                    <p className="text-sm text-[#6C757D]">Total Photos</p>
                    <p className="text-2xl font-bold text-[#2C3E50]">
                      {historyData.orders.reduce((sum, order) => sum + order.photoIds.length, 0)}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Download className="w-8 h-8 text-[#E74C3C]" />
                  <div>
                    <p className="text-sm text-[#6C757D]">Total Spent</p>
                    <p className="text-2xl font-bold text-[#2C3E50]">
                      {formatPrice(parseFloat(historyData.totalSpent))}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-[#2C3E50]">Your Orders</h2>
          
          {historyData.orders.map((order) => (
            <Card key={order.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg text-[#2C3E50]">
                      Order #{order.id}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-1">
                      <Calendar className="w-4 h-4 text-[#6C757D]" />
                      <span className="text-sm text-[#6C757D]">
                        {order.createdAt ? new Date(order.createdAt.toString()).toLocaleDateString() : 'Unknown date'}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge 
                      variant={order.status === 'completed' ? 'default' : 
                               order.status === 'pending' ? 'secondary' : 'destructive'}
                    >
                      {order.status}
                    </Badge>
                    <p className="text-lg font-semibold text-[#2C3E50] mt-1">
                      {formatPrice(parseFloat(order.total))}
                    </p>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-4">
                  {/* Order Details */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-[#6C757D]">Photos</p>
                      <p className="font-medium">{order.photoIds.length} items</p>
                    </div>
                    <div>
                      <p className="text-[#6C757D]">Payment Method</p>
                      <p className="font-medium capitalize">{order.paymentMethod}</p>
                    </div>
                    <div>
                      <p className="text-[#6C757D]">Currency</p>
                      <p className="font-medium">{order.currency}</p>
                    </div>
                    <div>
                      <p className="text-[#6C757D]">Payment ID</p>
                      <p className="font-mono text-xs">{order.paymentIntentId}</p>
                    </div>
                  </div>

                  <Separator />

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    {order.status === 'completed' && (
                      <Button asChild className="bg-[#E74C3C] hover:bg-[#C0392B]">
                        <Link href={`/downloads?orderId=${order.id}`}>
                          <Download className="w-4 h-4 mr-2" />
                          Download Photos
                        </Link>
                      </Button>
                    )}
                    
                    <Button variant="outline" size="sm">
                      View Order Details
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Help Section */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="text-lg text-[#2C3E50]">Need Help?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#6C757D]">
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>Download links are valid for 30 days from the date of purchase.</p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>Each photo can be downloaded up to 5 times before the link expires.</p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>For technical support or order issues, please contact our customer service team.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}