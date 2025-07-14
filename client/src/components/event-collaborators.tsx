import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { CollaborationInviteModal } from './collaboration-invite-modal';
import { isUnauthorizedError } from '@/lib/authUtils';
import { 
  Users, 
  UserPlus, 
  Clock, 
  Mail, 
  Shield, 
  Star, 
  CheckCircle,
  AlertCircle,
  Calendar 
} from 'lucide-react';

interface EventCollaboratorsProps {
  eventId: number;
  eventName: string;
  isOwner: boolean;
}

interface Collaborator {
  id: number;
  role: string;
  permissions: string;
  joinedAt: string;
  status: string;
  userId: number;
  email: string;
  firstName: string;
  lastName: string;
}

interface PendingInvite {
  id: number;
  inviteeEmail: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

interface CollaboratorsData {
  eventId: number;
  eventName: string;
  collaborators: Collaborator[];
  pendingInvites: PendingInvite[];
  isOwner: boolean;
}

export function EventCollaborators({ eventId, eventName, isOwner }: EventCollaboratorsProps) {
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const [showInviteModal, setShowInviteModal] = useState(false);

  const { data: collaboratorsData, isLoading, error } = useQuery<CollaboratorsData>({
    queryKey: [`/api/events/${eventId}/collaborators`],
    retry: 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!eventId && isAuthenticated
  });

  // Debug logging
  console.log('EventCollaborators Debug:', {
    eventId,
    isAuthenticated,
    collaboratorsData,
    isLoading,
    error,
    hasCollaborators: collaboratorsData?.collaborators?.length,
    hasPendingInvites: collaboratorsData?.pendingInvites?.length
  });

  // If not authenticated, show login prompt
  if (!isAuthenticated) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-[#2C3E50]">
            <Users className="w-5 h-5 mr-2 text-[#F39C12]" />
            Event Collaborators
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
              <p className="text-[#6C757D]">Please log in to view collaborators</p>
              <Button 
                onClick={() => window.location.href = '/api/login'} 
                className="mt-4 bg-[#F39C12] hover:bg-[#F39C12]/90"
              >
                Log In
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getInitials = (firstName: string, lastName: string) => {
    return `${firstName?.charAt(0) || ''}${lastName?.charAt(0) || ''}`.toUpperCase() || '?';
  };

  const getFullName = (firstName: string, lastName: string, email: string) => {
    const name = `${firstName || ''} ${lastName || ''}`.trim();
    return name || email;
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'owner':
        return 'bg-yellow-100 text-yellow-800';
      case 'collaborator':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'text-green-600';
      case 'pending':
        return 'text-yellow-600';
      case 'inactive':
        return 'text-gray-600';
      default:
        return 'text-gray-600';
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-[#2C3E50]">
            <Users className="w-5 h-5 mr-2 text-[#F39C12]" />
            Event Collaborators
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#F39C12] mx-auto mb-4"></div>
              <p className="text-[#6C757D]">Loading collaborators...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    // Handle unauthorized errors specifically
    if (isUnauthorizedError(error)) {
      return (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center text-[#2C3E50]">
              <Users className="w-5 h-5 mr-2 text-[#F39C12]" />
              Event Collaborators
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <AlertCircle className="w-12 h-12 text-yellow-500 mx-auto mb-4" />
                <p className="text-[#6C757D]">Please log in to view collaborators</p>
                <Button 
                  onClick={() => window.location.href = '/api/login'} 
                  className="mt-4 bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  Log In
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-[#2C3E50]">
            <Users className="w-5 h-5 mr-2 text-[#F39C12]" />
            Event Collaborators
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <p className="text-[#6C757D]">Failed to load collaborators</p>
              <p className="text-xs text-[#6C757D] mt-2">
                {error?.message || 'Unknown error occurred'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle className="flex items-center text-[#2C3E50]">
            <Users className="w-5 h-5 mr-2 text-[#F39C12]" />
            Event Collaborators
          </CardTitle>
          {isOwner && (
            <CollaborationInviteModal 
              eventId={eventId} 
              eventName={eventName}
              trigger={
                <Button size="sm" className="bg-[#F39C12] hover:bg-[#F39C12]/90">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Invite
                </Button>
              }
            />
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Active Collaborators */}
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-[#2C3E50] mb-3">Active Collaborators</h3>
            {!collaboratorsData?.collaborators || collaboratorsData.collaborators.length === 0 ? (
              <div className="text-center py-6 text-[#6C757D]">
                <Users className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                <p>No collaborators yet</p>
                {isOwner && (
                  <p className="text-sm mt-1">Invite photographers to collaborate on this event</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {collaboratorsData?.collaborators?.map((collaborator) => (
                  <div key={collaborator.id} className="flex items-center justify-between p-3 bg-[#F8F9FA] rounded-lg">
                    <div className="flex items-center space-x-3">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-[#F39C12] text-white">
                          {getInitials(collaborator.firstName, collaborator.lastName)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-[#2C3E50]">
                          {getFullName(collaborator.firstName, collaborator.lastName, collaborator.email)}
                        </p>
                        <div className="flex items-center space-x-2 text-sm text-[#6C757D]">
                          <Mail className="w-3 h-3" />
                          <span>{collaborator.email}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge className={`${getRoleColor(collaborator.role)}`}>
                        {collaborator.role === 'owner' && <Shield className="w-3 h-3 mr-1" />}
                        {collaborator.role}
                      </Badge>
                      <div className={`flex items-center ${getStatusColor(collaborator.status)}`}>
                        <CheckCircle className="w-4 h-4 mr-1" />
                        <span className="text-xs font-medium">{collaborator.status}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Invitations */}
          {collaboratorsData?.pendingInvites && collaboratorsData.pendingInvites.length > 0 && (
            <>
              <Separator />
              <div>
                <h3 className="font-semibold text-[#2C3E50] mb-3">Pending Invitations</h3>
                <div className="space-y-3">
                  {collaboratorsData.pendingInvites.map((invite) => (
                    <div key={invite.id} className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-yellow-500 text-white">
                            <Mail className="w-4 h-4" />
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-[#2C3E50]">{invite.inviteeEmail}</p>
                          <div className="flex items-center space-x-2 text-sm text-[#6C757D]">
                            <Calendar className="w-3 h-3" />
                            <span>Invited {new Date(invite.createdAt).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge className="bg-yellow-100 text-yellow-800">
                          <Clock className="w-3 h-3 mr-1" />
                          Pending
                        </Badge>
                        <div className="text-xs text-[#6C757D]">
                          Expires {new Date(invite.expiresAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Collaboration Info */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <h4 className="font-semibold text-[#2C3E50] mb-2">Collaboration Benefits</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-[#6C757D]">
            <div className="flex items-center">
              <Star className="w-4 h-4 mr-2 text-[#F39C12]" />
              85% revenue share for photographers
            </div>
            <div className="flex items-center">
              <CheckCircle className="w-4 h-4 mr-2 text-[#F39C12]" />
              Individual folder management
            </div>
            <div className="flex items-center">
              <Users className="w-4 h-4 mr-2 text-[#F39C12]" />
              Real-time collaboration tools
            </div>
            <div className="flex items-center">
              <Shield className="w-4 h-4 mr-2 text-[#F39C12]" />
              Role-based permissions
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}