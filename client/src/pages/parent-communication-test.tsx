import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ParentNotificationSettings } from "@/components/parent-notification-settings";
import { Mail, Bell, Users, ArrowLeft, Send, CheckCircle } from "lucide-react";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function ParentCommunicationTest() {
  const [, setLocation] = useLocation();
  const [currentView, setCurrentView] = useState<'menu' | 'notifications' | 'subscription'>('menu');
  const [testEmail, setTestEmail] = useState("parent@example.com");
  const [testEventId, setTestEventId] = useState("26");
  const { toast } = useToast();

  // Test subscription mutation
  const subscriptionMutation = useMutation({
    mutationFn: async (data: { eventId: string; email: string; parentName: string }) => {
      const response = await fetch(`/api/parent/subscribe/${data.eventId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email, parentName: data.parentName })
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to subscribe');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Test Subscription Successful",
        description: "Email subscription has been created for testing.",
        duration: 4000,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Subscription Test Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Test photo notification mutation
  const photoNotificationMutation = useMutation({
    mutationFn: async (data: { eventId: string; photoCount: number; schoolName: string }) => {
      const response = await fetch('/api/parent/notify-new-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send notifications');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Test Notifications Sent",
        description: `Sent ${data.notificationsSent} test email notifications.`,
        duration: 4000,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Notification Test Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  const handleTestSubscription = () => {
    subscriptionMutation.mutate({
      eventId: testEventId,
      email: testEmail,
      parentName: "Test Parent"
    });
  };

  const handleTestNotification = () => {
    photoNotificationMutation.mutate({
      eventId: testEventId,
      photoCount: 5,
      schoolName: "Test School"
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Header */}
      <div className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setLocation('/')}
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
              <h1 className="text-2xl font-bold text-[#2C3E50]">
                Parent Communication System - Phase 3 Testing
              </h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === 'menu' && (
          <div className="max-w-4xl mx-auto">
            <Card>
              <CardHeader className="text-center">
                <CardTitle className="text-3xl text-[#2C3E50]">
                  Phase 3: Parent/Student Communication Features
                </CardTitle>
                <p className="text-[#6C757D] text-lg mt-2">
                  Test the comprehensive parent notification system with email alerts, subscription management, and unsubscribe functionality
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Notification Settings Test */}
                  <Card className="border-2 border-[#F39C12]">
                    <CardHeader>
                      <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                        <Bell className="h-6 w-6 mr-2 text-[#F39C12]" />
                        Notification Settings
                      </CardTitle>
                      <p className="text-[#6C757D]">
                        Test parent notification preferences and email management
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Email preference management
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Notification type toggles (photos, events, reminders)
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Frequency settings (immediate, daily, weekly)
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Individual event subscription management
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Global and selective unsubscribe options
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => setCurrentView('notifications')}
                        className="w-full bg-[#F39C12] hover:bg-[#E67E22] text-white"
                      >
                        Test Notification Settings
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Subscription Management Test */}
                  <Card className="border-2 border-[#1e3a8a]">
                    <CardHeader>
                      <CardTitle className="text-xl text-[#2C3E50] flex items-center">
                        <Mail className="h-6 w-6 mr-2 text-[#1e3a8a]" />
                        Subscription & Email System
                      </CardTitle>
                      <p className="text-[#6C757D]">
                        Test event subscriptions and email notifications
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3 mb-4">
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Event subscription with email confirmation
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Automated photo notification emails
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Professional email templates with school branding
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Unsubscribe links in all emails
                        </div>
                        <div className="flex items-center text-sm text-[#6C757D]">
                          ✅ Subscription status tracking
                        </div>
                      </div>
                      
                      <Button 
                        onClick={() => setCurrentView('subscription')}
                        className="w-full bg-[#1e3a8a] hover:bg-[#1e40af] text-white"
                      >
                        Test Email System
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                {/* Quick Testing Section */}
                <Card className="mt-8 bg-blue-50 border-blue-200">
                  <CardHeader>
                    <CardTitle className="text-xl text-blue-800">
                      ⚡ Quick Testing Tools
                    </CardTitle>
                    <p className="text-blue-700">
                      Test email functionality with sample data
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <Label htmlFor="testEmail">Test Email Address</Label>
                        <Input
                          id="testEmail"
                          value={testEmail}
                          onChange={(e) => setTestEmail(e.target.value)}
                          placeholder="parent@example.com"
                          className="mt-1"
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="testEventId">Test Event ID</Label>
                        <Input
                          id="testEventId"
                          value={testEventId}
                          onChange={(e) => setTestEventId(e.target.value)}
                          placeholder="26"
                          className="mt-1"
                        />
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-3 mt-4">
                      <Button 
                        onClick={handleTestSubscription}
                        disabled={subscriptionMutation.isPending}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        {subscriptionMutation.isPending ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Subscribing...
                          </>
                        ) : (
                          <>
                            <Users className="h-4 w-4 mr-2" />
                            Test Subscription
                          </>
                        )}
                      </Button>
                      
                      <Button 
                        onClick={handleTestNotification}
                        disabled={photoNotificationMutation.isPending}
                        className="bg-orange-600 hover:bg-orange-700 text-white"
                      >
                        {photoNotificationMutation.isPending ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                            Sending...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-2" />
                            Test Photo Alert
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Phase 3 Feature Summary */}
                <Card className="mt-8 bg-green-50 border-green-200">
                  <CardHeader>
                    <CardTitle className="text-xl text-green-800">
                      🎉 Phase 3 Implementation Complete
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Communication System</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Parent notification preferences management</li>
                          <li>• Event subscription system with email alerts</li>
                          <li>• Professional email templates with school branding</li>
                          <li>• Automated photo upload notifications</li>
                          <li>• Event reminder system</li>
                          <li>• Weekly digest options</li>
                        </ul>
                      </div>
                      
                      <div>
                        <h4 className="font-semibold text-green-800 mb-2">Unsubscribe Management</h4>
                        <ul className="text-sm text-green-700 space-y-1">
                          <li>• Individual event unsubscribe options</li>
                          <li>• Global unsubscribe functionality</li>
                          <li>• Unsubscribe links in all emails</li>
                          <li>• Subscription status tracking</li>
                          <li>• Email preference customization</li>
                          <li>• Re-subscription capabilities</li>
                        </ul>
                      </div>
                    </div>
                    
                    <div className="mt-4 p-3 bg-white rounded-lg border border-green-200">
                      <p className="text-sm text-green-700">
                        <strong>Ready for Phase 4:</strong> Advanced Features including family photo sharing, 
                        download codes, payment integration, and enhanced parent-school communication tools.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </CardContent>
            </Card>
          </div>
        )}

        {currentView === 'notifications' && (
          <div>
            <Button 
              onClick={() => setCurrentView('menu')}
              variant="outline"
              className="mb-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Menu
            </Button>
            <ParentNotificationSettings userEmail={testEmail} />
          </div>
        )}

        {currentView === 'subscription' && (
          <div>
            <Button 
              onClick={() => setCurrentView('menu')}
              variant="outline"
              className="mb-6"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Menu
            </Button>
            
            <Card>
              <CardHeader>
                <CardTitle className="text-2xl text-[#2C3E50]">Email System Testing</CardTitle>
                <p className="text-[#6C757D]">Test the complete email notification workflow</p>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-blue-50 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-blue-800 mb-4">Email Testing Instructions</h3>
                  <div className="space-y-3 text-sm text-blue-700">
                    <p><strong>1. Test Subscription:</strong> Use the "Test Subscription" button to create a sample parent subscription</p>
                    <p><strong>2. Test Photo Notifications:</strong> Use "Test Photo Alert" to send sample new photo notifications</p>
                    <p><strong>3. Check Email Templates:</strong> Emails include school branding, event details, and unsubscribe links</p>
                    <p><strong>4. Test Unsubscribe:</strong> Click unsubscribe links to test the removal process</p>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-[#2C3E50] mb-2">Email Template Features</h4>
                    <ul className="text-sm text-[#6C757D] space-y-1">
                      <li>• Professional HTML formatting</li>
                      <li>• School name and event details</li>
                      <li>• Direct links to view photos</li>
                      <li>• Unsubscribe options</li>
                      <li>• Mobile-responsive design</li>
                    </ul>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-[#2C3E50] mb-2">Notification Types</h4>
                    <ul className="text-sm text-[#6C757D] space-y-1">
                      <li>• New photo uploads</li>
                      <li>• Event announcements</li>
                      <li>• Event reminders</li>
                      <li>• Weekly activity digest</li>
                      <li>• School updates</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}