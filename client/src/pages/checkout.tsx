import { useState } from "react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, CreditCard, Shield, Download, Loader2, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { useCart } from "@/hooks/use-cart";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/use-currency";
import { formatCurrency } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { cart, clearCart, removeFromCart, sessionId } = useCart();
  const { toast } = useToast();
  const { formatPrice } = useCurrency();

  const [formData, setFormData] = useState({
    buyerName: "",
    buyerEmail: "",
    phone: "",
    paymentMethod: "stripe",
    shippingAddress: "",
    gdprConsent: false
  });

  const [processing, setProcessing] = useState(false);

  const handleRemoveFromCart = async (photoId: number) => {
    try {
      await removeFromCart(photoId);
      toast({
        title: "Photo removed",
        description: "Photo removed from your cart",
        variant: "success"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to remove photo from cart",
        variant: "destructive"
      });
    }
  };

  const checkoutMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const response = await apiRequest('POST', '/api/checkout', orderData);
      return response.json();
    },
    onSuccess: (data: any) => {
      // Create Payfast form and submit it
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = data.paymentUrl;
      form.style.display = 'none';
      
      // Add all payment data as hidden inputs
      if (data.paymentData && typeof data.paymentData === 'object') {
        Object.entries(data.paymentData).forEach(([key, value]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = String(value);
          form.appendChild(input);
        });
      } else {
        console.error('Invalid payment data:', data);
        throw new Error('Invalid payment data received');
      }
      
      document.body.appendChild(form);
      form.submit();
    },
    onError: (error) => {
      toast({
        title: "Checkout Failed",
        description: "Please try again or contact support",
        variant: "destructive"
      });
    }
  });

  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center px-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Cart Empty</CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-[#6C757D] mb-4">Your cart is empty. Add some photos to checkout.</p>
            <Button asChild className="bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/events">Browse Events</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const subtotal = cart.reduce((sum, photo) => sum + parseFloat(photo.price), 0);
  const tax = subtotal * 0.15; // 15% tax
  const total = subtotal + tax;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.buyerName.trim() || !formData.buyerEmail.trim()) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    if (!formData.gdprConsent) {
      toast({
        title: "Consent Required",
        description: "Please agree to the terms and privacy policy",
        variant: "destructive"
      });
      return;
    }

    setProcessing(true);
    
    try {
      console.log('Checkout submission:', { 
        sessionId, 
        cart, 
        cartLength: cart.length, 
        photoIds: cart.map(photo => photo.id),
        formData 
      });
      
      if (cart.length === 0) {
        toast({
          title: "Cart is empty",
          description: "Please add photos to your cart before checkout",
          variant: "destructive"
        });
        return;
      }
      
      await checkoutMutation.mutateAsync({
        sessionId: sessionId,
        ...formData,
        photoIds: cart.map(photo => photo.id),
        total: total.toFixed(2)
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center mb-6 sm:mb-8 gap-4">
          <Button asChild variant="ghost" className="self-start">
            <Link href="/events">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Continue Shopping
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#2C3E50]">Checkout</h1>
            <p className="text-[#6C757D] mt-1">Complete your photo purchase</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Checkout Form */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  Payment Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Buyer Information */}
                  <div className="space-y-4">
                    <h3 className="font-medium text-[#2C3E50]">Contact Information</h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="buyerName">Full Name *</Label>
                        <Input
                          id="buyerName"
                          value={formData.buyerName}
                          onChange={(e) => setFormData({...formData, buyerName: e.target.value})}
                          placeholder="John Doe"
                          required
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="buyerEmail">Email Address *</Label>
                        <Input
                          id="buyerEmail"
                          type="email"
                          value={formData.buyerEmail}
                          onChange={(e) => setFormData({...formData, buyerEmail: e.target.value})}
                          placeholder="john@example.com"
                          required
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <Input
                        id="phone"
                        value={formData.phone}
                        onChange={(e) => setFormData({...formData, phone: e.target.value})}
                        placeholder="+27 123 456 7890"
                      />
                    </div>
                  </div>

                  <Separator />

                  {/* Payment Method */}
                  <div className="space-y-4">
                    <h3 className="font-medium text-[#2C3E50]">Payment Method</h3>
                    
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <CreditCard className="w-5 h-5 text-blue-600" />
                        <span className="font-medium text-blue-800">PayFast - Secure Payment</span>
                      </div>
                      <p className="text-sm text-blue-800">
                        You will be redirected to PayFast to complete your payment securely.
                        PayFast supports EFT, credit cards, and mobile payments.
                      </p>
                    </div>
                  </div>

                  <Separator />

                  {/* Shipping Address (Optional) */}
                  <div className="space-y-4">
                    <h3 className="font-medium text-[#2C3E50]">Delivery Address (Optional)</h3>
                    <p className="text-sm text-[#6C757D]">
                      Photos are delivered digitally. Physical address is only for invoicing.
                    </p>
                    
                    <Textarea
                      value={formData.shippingAddress}
                      onChange={(e) => setFormData({...formData, shippingAddress: e.target.value})}
                      placeholder="Street address, city, postal code..."
                      rows={3}
                    />
                  </div>

                  <Separator />

                  {/* Terms and Consent */}
                  <div className="space-y-4">
                    <div className="flex items-start space-x-2">
                      <Checkbox
                        id="gdprConsent"
                        checked={formData.gdprConsent}
                        onCheckedChange={(checked) => setFormData({...formData, gdprConsent: checked as boolean})}
                      />
                      <div className="grid gap-1.5 leading-none">
                        <label
                          htmlFor="gdprConsent"
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          I agree to the terms and privacy policy *
                        </label>
                        <p className="text-xs text-muted-foreground">
                          Your data will be used to process this order and send download links.
                          We comply with GDPR and will not share your information.
                        </p>
                      </div>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={processing || checkoutMutation.isPending}
                    className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                  >
                    {(processing || checkoutMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Complete Purchase - {formatPrice(total)}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Order Summary */}
          <div className="lg:col-span-1">
            <Card>
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Cart Items */}
                <div className="space-y-3">
                  {cart.map((photo) => (
                    <div key={photo.id} className="flex items-center space-x-3 group">
                      <img
                        src={photo.thumbnailUrl || photo.url}
                        alt={photo.title || 'Photo'}
                        className="w-12 h-12 object-cover rounded"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#2C3E50] truncate">
                          {photo.title || `Photo ${photo.id}`}
                        </p>
                        <p className="text-sm text-[#6C757D]">
                          Digital Download
                        </p>
                      </div>
                      <span className="text-sm font-medium">
                        {formatPrice(parseFloat(photo.price))}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveFromCart(photo.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-red-500 hover:text-red-700 hover:bg-red-50 p-1 h-8 w-8"
                        title="Remove from cart"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Pricing Breakdown */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Subtotal ({cart.length} items)</span>
                    <span>{formatPrice(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Tax (15%)</span>
                    <span>{formatPrice(tax)}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between font-medium text-lg">
                    <span>Total</span>
                    <span>{formatPrice(total)}</span>
                  </div>
                </div>

                <Separator />

                {/* Security Notice */}
                <div className="bg-green-50 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-green-600" />
                    <span className="text-sm font-medium text-green-800">Secure Payment</span>
                  </div>
                  <p className="text-xs text-green-700 mt-1">
                    Your payment information is encrypted and secure
                  </p>
                </div>

                {/* Download Notice */}
                <div className="bg-blue-50 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-800">Digital Delivery</span>
                  </div>
                  <p className="text-xs text-blue-700 mt-1">
                    Download links will be sent to your email within 5 minutes
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}