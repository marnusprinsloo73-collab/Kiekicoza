import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Mail, MessageCircle, Users, CalendarDays } from 'lucide-react';

interface CollaborationInviteModalProps {
  eventId: number;
  eventName: string;
  trigger?: React.ReactNode;
}

export function CollaborationInviteModal({ eventId, eventName, trigger }: CollaborationInviteModalProps) {
  const [open, setOpen] = useState(false);
  const [inviteeEmail, setInviteeEmail] = useState('');
  const [message, setMessage] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const inviteMutation = useMutation({
    mutationFn: async (data: { inviteeEmail: string; message?: string }) => {
      return await apiRequest(`/api/events/${eventId}/invite`, {
        method: 'POST',
        body: JSON.stringify(data)
      });
    },
    onSuccess: () => {
      toast({
        title: "Invitation Sent!",
        description: `Collaboration invitation sent to ${inviteeEmail}`,
      });
      setOpen(false);
      setInviteeEmail('');
      setMessage('');
      // Invalidate collaborators query to refresh the list
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/collaborators`] });
    },
    onError: (error: any) => {
      console.error('Error sending invitation:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to send invitation",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteeEmail.trim()) {
      toast({
        title: "Error",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }

    if (!inviteeEmail.includes('@')) {
      toast({
        title: "Error",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    inviteMutation.mutate({ inviteeEmail, message });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button className="bg-[#F39C12] hover:bg-[#F39C12]/90">
            <UserPlus className="w-4 h-4 mr-2" />
            Invite Collaborator
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center text-[#2C3E50]">
            <Users className="w-5 h-5 mr-2 text-[#F39C12]" />
            Invite Collaborator
          </DialogTitle>
        </DialogHeader>
        
        <Card className="border-l-4 border-l-[#F39C12] bg-[#F39C12]/5">
          <CardContent className="p-4">
            <div className="flex items-center mb-2">
              <CalendarDays className="w-4 h-4 mr-2 text-[#F39C12]" />
              <span className="font-semibold text-[#2C3E50]">{eventName}</span>
            </div>
            <p className="text-sm text-[#6C757D]">
              Invite a photographer to collaborate on this event. They'll be able to create folders, upload photos, and earn revenue from their contributions.
            </p>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inviteeEmail" className="flex items-center text-[#2C3E50]">
              <Mail className="w-4 h-4 mr-2 text-[#F39C12]" />
              Email Address *
            </Label>
            <Input
              id="inviteeEmail"
              type="email"
              value={inviteeEmail}
              onChange={(e) => setInviteeEmail(e.target.value)}
              placeholder="photographer@example.com"
              required
              className="focus:border-[#F39C12] focus:ring-[#F39C12]"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="message" className="flex items-center text-[#2C3E50]">
              <MessageCircle className="w-4 h-4 mr-2 text-[#F39C12]" />
              Personal Message (Optional)
            </Label>
            <Textarea
              id="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Hi! I'd like to invite you to collaborate on this event. Looking forward to working together!"
              rows={3}
              className="focus:border-[#F39C12] focus:ring-[#F39C12]"
            />
          </div>

          <div className="bg-blue-50 rounded-lg p-4">
            <h4 className="font-semibold text-[#2C3E50] mb-2">Collaboration Benefits:</h4>
            <ul className="text-sm text-[#6C757D] space-y-1">
              <li>• Create and manage their own folders</li>
              <li>• Upload photos to assigned folders</li>
              <li>• Earn 85% revenue share from photo sales</li>
              <li>• Access real-time analytics and reporting</li>
            </ul>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={inviteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={inviteMutation.isPending}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              {inviteMutation.isPending ? 'Sending...' : 'Send Invitation'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}