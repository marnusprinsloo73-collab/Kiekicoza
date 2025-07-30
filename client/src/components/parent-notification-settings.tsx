import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { 
  Mail, 
  Bell, 
  Settings,
  Calendar,
  Camera,
  Users,
  CheckCircle,
  XCircle,
  AlertCircle,
  Edit,
  Save,
  Phone
} from "lucide-react";

interface ParentNotificationSettingsProps {
  userEmail?: string;
}

export function ParentNotificationSettings({ userEmail }: ParentNotificationSettingsProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [email, setEmail] = useState(userEmail || "");

  // Get current notification preferences
  const { data: preferences, isLoading } = useQuery({
    queryKey: ['/api/parent/notification-preferences'],
    queryFn: async () => {
      const response = await fetch('/api/parent/notification-preferences');
      if (response.ok) {
        return response.json();
      }
      return {
        email: userEmail || "",
        newPhotos: true,
        newEvents: true,
        eventReminders: true,
        weeklyDigest: false,
        schoolUpdates: true,
        frequency: "immediate"
      };
    }
  });

  // Get active subscriptions
  const { data: subscriptions } = useQuery({
    queryKey: ['/api/parent/event-subscriptions'],
    queryFn: async () => {
      const response = await fetch('/api/parent/event-subscriptions');
      if (response.ok) {
        return response.json();
      }
      return [];
    }
  });

  // Update preferences mutation
  const updatePreferencesMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/parent/notification-preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update preferences');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Preferences Updated",
        description: "Your notification preferences have been saved successfully.",
        duration: 4000,
      });
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ['/api/parent/notification-preferences'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  // Unsubscribe from event mutation
  const unsubscribeMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const response = await fetch(`/api/parent/unsubscribe/${eventId}`, {
        method: 'POST'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to unsubscribe');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Unsubscribed",
        description: "You will no longer receive notifications for this event.",
        duration: 4000,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/parent/event-subscriptions'] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
        duration: 4000,
      });
    }
  });

  const handleSavePreferences = () => {
    updatePreferencesMutation.mutate({
      ...preferences,
      email
    });
  };

  const handleTogglePreference = (key: string, value: boolean) => {
    updatePreferencesMutation.mutate({
      ...preferences,
      [key]: value
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12]"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Email Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl text-[#2C3E50] flex items-center">
            <Mail className="h-5 w-5 mr-2" />
            Email Settings
          </CardTitle>
          <p className="text-[#6C757D]">Manage your email preferences for school notifications</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex-1 mr-4">
              <Label htmlFor="email">Email Address</Label>
              {isEditing ? (
                <Input
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="mt-1"
                />
              ) : (
                <p className="mt-1 text-[#2C3E50] font-medium">{preferences?.email || "No email set"}</p>
              )}
            </div>
            
            <div className="flex space-x-2">
              {isEditing ? (
                <Button 
                  size="sm" 
                  onClick={handleSavePreferences}
                  disabled={updatePreferencesMutation.isPending}
                  className="bg-[#28a745] hover:bg-[#218838] text-white"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
              ) : (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => setIsEditing(true)}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              )}
            </div>
          </div>

          {preferences?.email && (
            <Alert className="border-green-200 bg-green-50">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800">
                Email verified and ready to receive notifications
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl text-[#2C3E50] flex items-center">
            <Bell className="h-5 w-5 mr-2" />
            Notification Preferences
          </CardTitle>
          <p className="text-[#6C757D]">Choose what types of notifications you'd like to receive</p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Photo Notifications */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Camera className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-medium text-[#2C3E50]">New Photos</h4>
                  <p className="text-sm text-[#6C757D]">When new photos are uploaded</p>
                </div>
              </div>
              <Switch
                checked={preferences?.newPhotos || false}
                onCheckedChange={(checked) => handleTogglePreference('newPhotos', checked)}
              />
            </div>

            {/* Event Notifications */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Calendar className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h4 className="font-medium text-[#2C3E50]">New Events</h4>
                  <p className="text-sm text-[#6C757D]">When new events are created</p>
                </div>
              </div>
              <Switch
                checked={preferences?.newEvents || false}
                onCheckedChange={(checked) => handleTogglePreference('newEvents', checked)}
              />
            </div>

            {/* Event Reminders */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-orange-100 rounded-lg">
                  <Bell className="h-5 w-5 text-orange-600" />
                </div>
                <div>
                  <h4 className="font-medium text-[#2C3E50]">Event Reminders</h4>
                  <p className="text-sm text-[#6C757D]">Reminders before events start</p>
                </div>
              </div>
              <Switch
                checked={preferences?.eventReminders || false}
                onCheckedChange={(checked) => handleTogglePreference('eventReminders', checked)}
              />
            </div>

            {/* Weekly Digest */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <Mail className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <h4 className="font-medium text-[#2C3E50]">Weekly Digest</h4>
                  <p className="text-sm text-[#6C757D]">Summary of weekly activity</p>
                </div>
              </div>
              <Switch
                checked={preferences?.weeklyDigest || false}
                onCheckedChange={(checked) => handleTogglePreference('weeklyDigest', checked)}
              />
            </div>

            {/* School Updates */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-indigo-100 rounded-lg">
                  <Users className="h-5 w-5 text-indigo-600" />
                </div>
                <div>
                  <h4 className="font-medium text-[#2C3E50]">School Updates</h4>
                  <p className="text-sm text-[#6C757D]">Important school announcements</p>
                </div>
              </div>
              <Switch
                checked={preferences?.schoolUpdates || false}
                onCheckedChange={(checked) => handleTogglePreference('schoolUpdates', checked)}
              />
            </div>

            {/* Notification Frequency */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-yellow-100 rounded-lg">
                  <Settings className="h-5 w-5 text-yellow-600" />
                </div>
                <div>
                  <h4 className="font-medium text-[#2C3E50]">Frequency</h4>
                  <p className="text-sm text-[#6C757D]">How often to receive notifications</p>
                </div>
              </div>
              <Badge variant="outline">
                {preferences?.frequency === 'immediate' ? 'Immediate' : 
                 preferences?.frequency === 'daily' ? 'Daily Digest' : 'Weekly Digest'}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Event Subscriptions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl text-[#2C3E50] flex items-center">
            <Calendar className="h-5 w-5 mr-2" />
            Event Subscriptions
          </CardTitle>
          <p className="text-[#6C757D]">Manage notifications for specific events</p>
        </CardHeader>
        <CardContent>
          {subscriptions && subscriptions.length > 0 ? (
            <div className="space-y-3">
              {subscriptions.map((subscription: any) => (
                <div key={subscription.eventId} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className="w-12 h-12 bg-gray-200 rounded-lg flex items-center justify-center">
                      <Calendar className="h-6 w-6 text-gray-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-[#2C3E50]">{subscription.eventName}</h4>
                      <p className="text-sm text-[#6C757D]">
                        {subscription.schoolName} • {new Date(subscription.eventDate).toLocaleDateString()}
                      </p>
                      <div className="flex items-center space-x-2 mt-1">
                        <Badge 
                          className={subscription.notificationsEnabled ? 
                            'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}
                        >
                          {subscription.notificationsEnabled ? 'Notifications On' : 'Notifications Off'}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex space-x-2">
                    <Button 
                      size="sm" 
                      variant="outline"
                      onClick={() => unsubscribeMutation.mutate(subscription.eventId)}
                      disabled={unsubscribeMutation.isPending}
                    >
                      <XCircle className="h-4 w-4 mr-2" />
                      Unsubscribe
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Calendar className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-[#6C757D] mb-2">No Event Subscriptions</h3>
              <p className="text-[#6C757D]">
                You're not currently subscribed to any events. Subscribe to events to receive photo notifications.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Unsubscribe Information */}
      <Card className="border-gray-200 bg-gray-50">
        <CardHeader>
          <CardTitle className="text-lg text-[#6C757D] flex items-center">
            <AlertCircle className="h-5 w-5 mr-2" />
            Unsubscribe Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3 text-sm text-[#6C757D]">
            <p>
              • You can unsubscribe from all notifications by clicking the unsubscribe link in any email
            </p>
            <p>
              • To unsubscribe from specific events, use the "Unsubscribe" button above
            </p>
            <p>
              • Changes to notification preferences take effect immediately
            </p>
            <p>
              • You can re-subscribe to events at any time by visiting the event page
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}