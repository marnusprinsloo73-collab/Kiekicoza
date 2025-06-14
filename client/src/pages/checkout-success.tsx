import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { CheckCircle, Download, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

export default function CheckoutSuccess() {
  const [orderId, setOrderId] = useState<string>("");
  const [, setLocation] = useLocation();
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get("orderId");
    
    if (orderIdParam && orderIdParam !== "undefined") {
      setOrderId(orderIdParam);
      // Automatically redirect to downloads page after 2 seconds
      setTimeout(() => {
        setLocation(`/downloads?orderId=${orderIdParam}`);
      }, 2000);
    } else {
      setOrderId("");
    }
  }, [setLocation]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
      <div className="max-w-md mx-auto px-4">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
              <CheckCircle className="w-6 h-6 text-green-600" />
            </div>
            <CardTitle className="text-2xl text-[#2C3E50]">Payment Successful!</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-gray-600">
              Your payment has been processed successfully. You will receive an email with download links for your photos shortly.
            </p>
            
            {orderId && (
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-500">Order ID</p>
                <p className="font-mono text-sm font-medium">{orderId}</p>
              </div>
            )}
            
            <div className="flex flex-col gap-3 pt-4">
              <Button asChild className="bg-[#E74C3C] hover:bg-[#C0392B]">
                <Link href={`/downloads?orderId=${orderId}`}>
                  <Download className="w-4 h-4 mr-2" />
                  Download Your Photos
                </Link>
              </Button>
              
              <Button asChild variant="outline">
                <Link href="/events">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Continue Shopping
                </Link>
              </Button>
              
              <Button asChild variant="ghost">
                <Link href="/">
                  Back to Home
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}