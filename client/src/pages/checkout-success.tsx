import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { CheckCircle, Download, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";

export default function CheckoutSuccess() {
  const [orderId, setOrderId] = useState<string>("");
  const [countdown, setCountdown] = useState<number>(3);
  const [isRedirecting, setIsRedirecting] = useState<boolean>(false);
  const [, setLocation] = useLocation();
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get("orderId") || params.get("m_payment_id");
    
    if (orderIdParam && orderIdParam !== "undefined") {
      setOrderId(orderIdParam);
    }
  }, []);

  useEffect(() => {
    if (!orderId) return;
    
    const startRedirect = () => {
      setIsRedirecting(true);
      
      const countdownInterval = setInterval(() => {
        setCountdown(prev => {
          if (prev <= 1) {
            clearInterval(countdownInterval);
            setLocation(`/downloads?orderId=${orderId}`);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      
      return () => clearInterval(countdownInterval);
    };
    
    // Start redirect process after component is mounted
    const timeoutId = setTimeout(startRedirect, 500);
    return () => clearTimeout(timeoutId);
  }, [orderId, setLocation]);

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
              Your payment has been processed successfully. Your photos are ready for download!
            </p>
            
            {orderId && (
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm text-gray-500">Order ID</p>
                <p className="font-mono text-sm font-medium">{orderId}</p>
              </div>
            )}
            
            {isRedirecting && orderId ? (
              <div className="space-y-3">
                <p className="text-sm text-blue-600">
                  Redirecting to downloads in {countdown} seconds...
                </p>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-[#E74C3C] h-2 rounded-full transition-all duration-1000"
                    style={{ width: `${((3 - countdown) / 3) * 100}%` }}
                  ></div>
                </div>
                <Button 
                  onClick={() => setLocation(`/downloads?orderId=${orderId}`)}
                  className="w-full bg-[#E74C3C] hover:bg-[#C0392B]"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Go to Downloads Now
                </Button>
              </div>
            ) : (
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
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}