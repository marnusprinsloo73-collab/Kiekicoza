import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { 
  Mail, 
  ShoppingCart, 
  TrendingUp, 
  Users, 
  Send, 
  CheckCircle, 
  AlertCircle,
  Clock,
  BarChart3
} from "lucide-react";

interface EmailConfig {
  configured: boolean;
  host: string;
  port: string;
  user: string;
}

interface AbandonedCartStats {
  totalAbandoned: number;
  converted: number;
  conversionRate: number;
  remindersSent: number;
}

export default function AdminDashboard() {
  const [testEmail, setTestEmail] = useState("ddpvanwyk@gmail.com");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Email configuration query
  const { data: emailConfig, isLoading: emailLoading } = useQuery<EmailConfig>({
    queryKey: ['/api/admin/email/config'],
    retry: false
  });

  // Abandoned cart stats query
  const { data: cartStats, isLoading: statsLoading } = useQuery<AbandonedCartStats>({
    queryKey: ['/api/admin/abandoned-carts/stats'],
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  // Test email mutation
  const testEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await fetch('/api/admin/email/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send test email');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Test Email Sent",
        description: `Order confirmation test email sent to ${testEmail}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Email Test Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  // Process reminders mutation
  const processRemindersMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/admin/abandoned-carts/process-reminders', {
        method: 'POST',
        credentials: 'include'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to process reminders');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Reminders Processed",
        description: `Processed ${data.processed} carts, sent ${data.sent} reminder emails`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/abandoned-carts/stats'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Processing Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  });

  const handleSendTestEmail = () => {
    if (!testEmail.trim()) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }
    testEmailMutation.mutate(testEmail);
  };

  if (emailLoading || statsLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] p-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="text-[#6C757D]">Loading admin dashboard...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] p-6">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50] mb-2">Admin Dashboard</h1>
          <p className="text-[#6C757D]">Monitor email system and abandoned cart performance</p>
        </div>

        <Tabs defaultValue="email" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="email">Email System</TabsTrigger>
            <TabsTrigger value="abandoned-carts">Abandoned Carts</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Email System Tab */}
          <TabsContent value="email" className="space-y-6">
            {/* Email Configuration Status */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5" />
                  Email Service Configuration
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="space-y-2">
                    <p className="text-sm text-[#6C757D]">Status</p>
                    <Badge variant={emailConfig?.configured ? "default" : "destructive"}>
                      {emailConfig?.configured ? "Configured" : "Not Configured"}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-[#6C757D]">SMTP Host</p>
                    <p className="font-mono text-sm">{emailConfig?.host || "Not set"}</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-[#6C757D]">Port</p>
                    <p className="font-mono text-sm">{emailConfig?.port || "Not set"}</p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-sm text-[#6C757D]">From Address</p>
                    <p className="font-mono text-sm">{emailConfig?.user || "Not set"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Test Email Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Send className="w-5 h-5" />
                  Test Email Functionality
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-4">
                  <Input
                    type="email"
                    placeholder="Enter email address"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="flex-1"
                  />
                  <Button 
                    onClick={handleSendTestEmail}
                    disabled={testEmailMutation.isPending || !emailConfig?.configured}
                    className="bg-[#E74C3C] hover:bg-[#C0392B]"
                  >
                    {testEmailMutation.isPending ? "Sending..." : "Send Test Email"}
                  </Button>
                </div>
                <p className="text-sm text-[#6C757D]">
                  This will send a sample order confirmation email with test data
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Abandoned Carts Tab */}
          <TabsContent value="abandoned-carts" className="space-y-6">
            {/* Abandoned Cart Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Abandoned</CardTitle>
                  <ShoppingCart className="w-4 h-4 text-[#6C757D]" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#2C3E50]">
                    {cartStats?.totalAbandoned || 0}
                  </div>
                  <p className="text-xs text-[#6C757D]">Shopping carts abandoned</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Converted</CardTitle>
                  <CheckCircle className="w-4 h-4 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {cartStats?.converted || 0}
                  </div>
                  <p className="text-xs text-[#6C757D]">Carts converted to sales</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
                  <TrendingUp className="w-4 h-4 text-[#F39C12]" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#F39C12]">
                    {cartStats?.conversionRate?.toFixed(1) || 0}%
                  </div>
                  <p className="text-xs text-[#6C757D]">Success rate</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Reminders Sent</CardTitle>
                  <Mail className="w-4 h-4 text-[#E74C3C]" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-[#E74C3C]">
                    {cartStats?.remindersSent || 0}
                  </div>
                  <p className="text-xs text-[#6C757D]">Email reminders sent</p>
                </CardContent>
              </Card>
            </div>

            {/* Reminder Management */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Abandoned Cart Reminders
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-[#F8F9FA] rounded-lg">
                  <div className="text-center">
                    <div className="font-semibold text-[#2C3E50]">1 Hour</div>
                    <div className="text-sm text-[#6C757D]">Initial reminder</div>
                  </div>
                  <div className="text-center">
                    <div className="font-semibold text-[#2C3E50]">24 Hours</div>
                    <div className="text-sm text-[#6C757D]">Follow-up reminder</div>
                  </div>
                  <div className="text-center">
                    <div className="font-semibold text-[#2C3E50]">3 Days</div>
                    <div className="text-sm text-[#6C757D]">Persistence reminder</div>
                  </div>
                  <div className="text-center">
                    <div className="font-semibold text-[#2C3E50]">7 Days</div>
                    <div className="text-sm text-[#6C757D]">Final reminder</div>
                  </div>
                </div>
                
                <div className="flex justify-between items-center">
                  <p className="text-sm text-[#6C757D]">
                    Reminders are processed automatically every 15 minutes
                  </p>
                  <Button 
                    onClick={() => processRemindersMutation.mutate()}
                    disabled={processRemindersMutation.isPending}
                    variant="outline"
                  >
                    {processRemindersMutation.isPending ? "Processing..." : "Process Now"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5" />
                  Email Performance Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center p-6 bg-[#F8F9FA] rounded-lg">
                    <div className="text-3xl font-bold text-[#2C3E50] mb-2">
                      {emailConfig?.configured ? "Active" : "Inactive"}
                    </div>
                    <div className="text-[#6C757D]">Email Service Status</div>
                  </div>
                  
                  <div className="text-center p-6 bg-[#F8F9FA] rounded-lg">
                    <div className="text-3xl font-bold text-[#E74C3C] mb-2">
                      {cartStats?.totalAbandoned || 0}
                    </div>
                    <div className="text-[#6C757D]">Total Opportunities</div>
                  </div>
                  
                  <div className="text-center p-6 bg-[#F8F9FA] rounded-lg">
                    <div className="text-3xl font-bold text-green-600 mb-2">
                      {cartStats?.conversionRate?.toFixed(1) || 0}%
                    </div>
                    <div className="text-[#6C757D]">Recovery Success Rate</div>
                  </div>
                </div>
                
                <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                  <h4 className="font-semibold text-[#2C3E50] mb-2">System Status</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      {emailConfig?.configured ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 text-red-600" />
                      )}
                      <span>SMTP Email Service: {emailConfig?.configured ? "Connected" : "Not Connected"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-600" />
                      <span>Abandoned Cart Tracking: Active</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#F39C12]" />
                      <span>Reminder Processing: Every 15 minutes</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}