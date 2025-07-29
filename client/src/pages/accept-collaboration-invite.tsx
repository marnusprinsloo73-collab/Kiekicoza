import { useEffect, useState } from 'react';
import { useParams, useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, XCircle, Clock, Users, MapPin, Calendar } from 'lucide-react';
import { useAuth } from "@/hooks/use-auth-fixed";
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { useQuery } from '@tanstack/react-query';

interface InvitationData {
  id: number;
  eventId: number;
  inviterUserId: number;
  inviteeEmail: string;
  status: string;
  expiresAt: string;
  createdAt: string;
  eventName: string;
  eventDate: string;
  location: string;
  inviterName: string;
  message?: string;
}

export default function AcceptCollaborationInvite() {
  const params = useParams();
  const eventId = params.eventId;
  const token = params.token;
  const [, setLocation] = useLocation();
  const { user, isAuthenticated, loading } = useAuth();
  const { toast } = useToast();
  const [processing, setProcessing] = useState(false);
  const [invitationStatus, setInvitationStatus] = useState<'pending' | 'accepted' | 'declined' | 'expired' | 'error'>('pending');

  const { data: invitationData, isLoading, error } = useQuery<InvitationData>({
    queryKey: [`/api/events/${eventId}/invite-details/${token}`],
    enabled: !!eventId && !!token,
    retry: false
  });

  // Check if invitation has expired
  useEffect(() => {
    if (invitationData && new Date() > new Date(invitationData.expiresAt)) {
      setInvitationStatus('expired');
    }
  }, [invitationData]);

  // Redirect to auth if not authenticated or wrong email
  useEffect(() => {
    if (!loading && !isAuthenticated) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to accept this collaboration invitation",
        variant: "default",
      });
      setLocation('/auth?redirect=' + encodeURIComponent(window.location.pathname));
    } else if (!loading && isAuthenticated && user && invitationData) {
      // Check if logged in user's email matches the invited email
      if (user.email !== invitationData.inviteeEmail) {
        toast({
          title: "Wrong Account",
          description: `This invitation was sent to ${invitationData.inviteeEmail}. Please sign in with that email address.`,
          variant: "destructive",
          duration: 8000,
        });
        // Sign out current user and redirect to auth
        setTimeout(() => {
          // Sign out and redirect to auth with the invitation URL
          fetch('/api/auth/logout', { method: 'POST' }).then(() => {
            setLocation('/auth?redirect=' + encodeURIComponent(window.location.pathname));
          });
        }, 3000);
      }
    }
  }, [loading, isAuthenticated, user, invitationData, setLocation, toast]);

  const handleAccept = async () => {
    if (!isAuthenticated) {
      toast({
        title: "Authentication Required",
        description: "Please sign in to accept this invitation",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      await apiRequest('POST', `/api/events/${eventId}/accept-invite/${token}`);

      setInvitationStatus('accepted');
      toast({
        title: "Invitation Accepted!",
        description: "You've been added as a collaborator to this event",
      });

      // Redirect logged-in users directly to event page
      setTimeout(() => {
        setLocation(`/events/${eventId}`);
      }, 2000);
    } catch (error) {
      console.error('Error accepting invitation:', error);
      setInvitationStatus('error');
      toast({
        title: "Error",
        description: "Failed to accept invitation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDecline = async () => {
    setProcessing(true);
    try {
      await apiRequest('POST', `/api/events/${eventId}/decline-invite/${token}`);

      setInvitationStatus('declined');
      toast({
        title: "Invitation Declined",
        description: "You've declined the collaboration invitation",
      });

      // Redirect to home after 2 seconds
      setTimeout(() => {
        setLocation('/');
      }, 2000);
    } catch (error) {
      console.error('Error declining invitation:', error);
      toast({
        title: "Error",
        description: "Failed to decline invitation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  if (loading || isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <div className="text-center">
              <Clock className="w-12 h-12 text-[#F39C12] mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Loading...</h3>
              <p className="text-[#6C757D]">Please wait while we load your invitation</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !invitationData) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <div className="text-center">
              <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Invitation Not Found</h3>
              <p className="text-[#6C757D] mb-4">This invitation link is invalid or has expired.</p>
              <Button onClick={() => setLocation('/')} className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                Go to Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (invitationStatus === 'expired') {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <div className="text-center">
              <Clock className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Invitation Expired</h3>
              <p className="text-[#6C757D] mb-4">This collaboration invitation has expired.</p>
              <Button onClick={() => setLocation('/')} className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                Go to Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (invitationStatus === 'accepted') {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <div className="text-center">
              <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Invitation Accepted!</h3>
              <p className="text-[#6C757D] mb-4">You've been added as a collaborator to {invitationData.eventName}</p>
              <p className="text-sm text-[#6C757D]">Redirecting to event page...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (invitationStatus === 'declined') {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <div className="text-center">
              <XCircle className="w-12 h-12 text-[#6C757D] mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Invitation Declined</h3>
              <p className="text-[#6C757D] mb-4">You've declined the collaboration invitation</p>
              <p className="text-sm text-[#6C757D]">Redirecting to home page...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if user email matches invitation email
  const emailMatches = user?.email === invitationData.inviteeEmail;

  if (!emailMatches) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardContent className="p-8">
            <div className="text-center">
              <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-[#2C3E50] mb-2">Wrong Account</h3>
              <p className="text-[#6C757D] mb-4">
                This invitation was sent to {invitationData.inviteeEmail}, but you're signed in as {user?.email}
              </p>
              <div className="space-y-2">
                <Button onClick={() => setLocation('/auth')} className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
                  Sign in with correct account
                </Button>
                <Button onClick={() => setLocation('/')} variant="outline" className="w-full">
                  Go to Home
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-[#2C3E50] mb-2">
            <Users className="w-8 h-8 inline-block mr-2" />
            Collaboration Invitation
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8">
          <div className="bg-gradient-to-r from-[#F39C12]/10 to-[#F39C12]/5 rounded-lg p-6 mb-6">
            <h3 className="text-xl font-semibold text-[#2C3E50] mb-4">
              {invitationData.inviterName} has invited you to collaborate on:
            </h3>
            <div className="space-y-3">
              <div className="flex items-center text-[#2C3E50]">
                <Calendar className="w-5 h-5 mr-3 text-[#F39C12]" />
                <div>
                  <p className="font-semibold text-lg">{invitationData.eventName}</p>
                  <p className="text-sm text-[#6C757D]">
                    {new Date(invitationData.eventDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              {invitationData.location && (
                <div className="flex items-center text-[#2C3E50]">
                  <MapPin className="w-5 h-5 mr-3 text-[#F39C12]" />
                  <p>{invitationData.location}</p>
                </div>
              )}
            </div>
          </div>

          {invitationData.message && (
            <div className="bg-[#F8F9FA] rounded-lg p-4 mb-6">
              <h4 className="font-semibold text-[#2C3E50] mb-2">Message from {invitationData.inviterName}:</h4>
              <p className="text-[#6C757D] italic">"{invitationData.message}"</p>
            </div>
          )}

          <div className="bg-blue-50 rounded-lg p-4 mb-6">
            <h4 className="font-semibold text-[#2C3E50] mb-2">As a collaborator, you'll be able to:</h4>
            <ul className="text-[#6C757D] space-y-1 text-sm">
              <li>• Create and manage your own folders</li>
              <li>• Upload photos to your folders</li>
              <li>• Earn from your photo sales</li>
              <li>• Access collaboration tools and features</li>
            </ul>
          </div>

          <Alert className="mb-6">
            <Clock className="w-4 h-4" />
            <AlertDescription>
              This invitation expires on{' '}
              {new Date(invitationData.expiresAt).toLocaleDateString()} at{' '}
              {new Date(invitationData.expiresAt).toLocaleTimeString()}
            </AlertDescription>
          </Alert>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              onClick={handleAccept}
              disabled={processing}
              className="bg-green-600 hover:bg-green-700 text-white px-8 py-3 text-lg"
            >
              {processing ? 'Processing...' : 'Accept Invitation'}
            </Button>
            <Button
              onClick={handleDecline}
              disabled={processing}
              variant="outline"
              className="px-8 py-3 text-lg"
            >
              {processing ? 'Processing...' : 'Decline'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}