import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth-fixed";
import { 
  UserPlus, 
  Users, 
  Mail, 
  Check, 
  X, 
  Clock, 
  ArrowLeft,
  AlertCircle
} from "lucide-react";

export default function Collaborators() {
  const { eventId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [newCollaboratorEmail, setNewCollaboratorEmail] = useState("");

  const { data: event } = useQuery({
    queryKey: ['/api/events', eventId],
    enabled: !!eventId && isAuthenticated
  });

  const { data: invites = [] } = useQuery({
    queryKey: ['/api/events', eventId, 'invites'],
    enabled: !!eventId && event?.organizerId === user?.id && isAuthenticated
  });

  const { data: collaborators = [] } = useQuery({
    queryKey: ['/api/events', eventId, 'collaborators'],
    enabled: !!eventId && isAuthenticated
  });

  const inviteCollaboratorMutation = useMutation({
    mutationFn: async (email: string) => {
      const response = await fetch(`/api/events/${eventId}/invites`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send invitation');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/events', eventId, 'invites'] });
      setNewCollaboratorEmail("");
      toast({
        title: "Invitation Sent",
        description: "Collaboration invitation has been sent successfully"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send Invitation",
        description: error.message || "Could not send collaboration invitation",
        variant: "destructive"
      });
    }
  });

  // All hooks must be called before any conditional returns
  if (!isAuthenticated) {
    return null;
  }

  const handleInviteCollaborator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCollaboratorEmail.trim()) return;
    
    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newCollaboratorEmail)) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive"
      });
      return;
    }

    inviteCollaboratorMutation.mutate(newCollaboratorEmail);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'accepted': return 'bg-green-100 text-green-800';
      case 'declined': return 'bg-red-100 text-red-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'accepted': return <Check className="w-3 h-3" />;
      case 'declined': return <X className="w-3 h-3" />;
      case 'pending': return <Clock className="w-3 h-3" />;
      default: return <AlertCircle className="w-3 h-3" />;
    }
  };

  if (!event) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Event Not Found</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">The event you're looking for doesn't exist.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Check if user owns this event
  if (event.organizerId !== user?.id) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Denied</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">You don't have permission to manage collaborators for this event.</p>
            <Button asChild className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <Button variant="ghost" size="sm" asChild>
              <Link href={`/events/${eventId}`}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Event
              </Link>
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <Users className="w-8 h-8 text-[#F39C12]" />
            <div>
              <h1 className="text-3xl font-bold text-[#2C3E50]">Collaborators</h1>
              <p className="text-[#6C757D]">{event.name}</p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Invite New Collaborator */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                Invite Collaborator
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInviteCollaborator} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="photographer@example.com"
                    value={newCollaboratorEmail}
                    onChange={(e) => setNewCollaboratorEmail(e.target.value)}
                    className="mt-1"
                  />
                  <p className="text-sm text-[#6C757D] mt-1">
                    Photographers will receive an invitation email to collaborate on this event
                  </p>
                </div>
                <Button 
                  type="submit" 
                  className="w-full bg-[#F39C12] hover:bg-[#F39C12]/90"
                  disabled={inviteCollaboratorMutation.isPending}
                >
                  {inviteCollaboratorMutation.isPending ? (
                    "Sending Invitation..."
                  ) : (
                    <>
                      <Mail className="w-4 h-4 mr-2" />
                      Send Invitation
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Current Collaborators */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                Active Collaborators ({collaborators.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {collaborators.length === 0 ? (
                <p className="text-[#6C757D] text-center py-4">
                  No active collaborators yet. Send invitations to get started.
                </p>
              ) : (
                <div className="space-y-3">
                  {collaborators.map((collaborator) => (
                    <div 
                      key={collaborator.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-[#F39C12] rounded-full flex items-center justify-center text-white font-semibold">
                          {collaborator.email.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-[#2C3E50]">{collaborator.email}</p>
                          <p className="text-sm text-[#6C757D]">{collaborator.role}</p>
                        </div>
                      </div>
                      <Badge variant="outline" className="bg-green-100 text-green-800">
                        Active
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Invitation History */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Invitation History
            </CardTitle>
          </CardHeader>
          <CardContent>
            {invites.length === 0 ? (
              <p className="text-[#6C757D] text-center py-8">
                No invitations sent yet. Use the form above to invite photographers.
              </p>
            ) : (
              <div className="space-y-3">
                {invites.map((invite) => (
                  <div 
                    key={invite.id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                        <Mail className="w-5 h-5 text-gray-600" />
                      </div>
                      <div>
                        <p className="font-medium text-[#2C3E50]">{invite.inviteeEmail}</p>
                        <p className="text-sm text-[#6C757D]">
                          Invited {new Date(invite.createdAt).toLocaleDateString()}
                        </p>
                        {invite.expiresAt && (
                          <p className="text-xs text-[#6C757D]">
                            Expires {new Date(invite.expiresAt).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge 
                        variant="outline" 
                        className={`flex items-center gap-1 ${getStatusColor(invite.status)}`}
                      >
                        {getStatusIcon(invite.status)}
                        {invite.status.charAt(0).toUpperCase() + invite.status.slice(1)}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}