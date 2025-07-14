import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Mail, MessageCircle, Users, CalendarDays, X, Plus } from 'lucide-react';

interface CollaborationInviteModalProps {
  eventId: number;
  eventName: string;
  trigger?: React.ReactNode;
}

export function CollaborationInviteModal({ eventId, eventName, trigger }: CollaborationInviteModalProps) {
  const [open, setOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [emailList, setEmailList] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const inviteMutation = useMutation({
    mutationFn: async (data: { inviteeEmails: string[]; message?: string }) => {
      console.log('Sending invitations:', data);
      // Send individual invitations for each email
      const results = await Promise.allSettled(
        data.inviteeEmails.map(async email => {
          console.log(`Sending invitation to: ${email}`);
          try {
            const response = await fetch(`/api/events/${eventId}/invite`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                inviteeEmail: email,
                message: data.message
              }),
              credentials: 'include'
            });

            if (!response.ok) {
              const errorText = await response.text();
              throw new Error(`HTTP ${response.status}: ${errorText}`);
            }

            const result = await response.json();
            console.log(`Invitation sent to ${email}:`, result);
            return result;
          } catch (error) {
            console.error(`Failed to send invitation to ${email}:`, error);
            throw error;
          }
        })
      );
      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      const failedCount = results.filter(r => r.status === 'rejected').length;
      
      if (failedCount === 0) {
        toast({
          title: "Invitations Sent!",
          description: `Successfully sent ${successCount} collaboration invitation${successCount > 1 ? 's' : ''}`,
        });
      } else {
        toast({
          title: "Partial Success",
          description: `${successCount} invitations sent successfully, ${failedCount} failed`,
          variant: failedCount > successCount ? "destructive" : "default",
        });
      }
      
      setOpen(false);
      setEmailInput('');
      setEmailList([]);
      setMessage('');
      // Invalidate collaborators query to refresh the list
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/collaborators`] });
    },
    onError: (error: any) => {
      console.error('Error sending invitations:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to send invitations",
        variant: "destructive",
      });
    }
  });

  const addEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const input = emailInput.trim();
    
    if (!input) {
      toast({
        title: "Error",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }

    // Support comma-separated emails
    const emails = input.split(',').map(email => email.trim()).filter(Boolean);
    let addedCount = 0;
    let duplicateCount = 0;
    let invalidCount = 0;

    emails.forEach(email => {
      if (!email.includes('@')) {
        invalidCount++;
        return;
      }

      if (emailList.includes(email)) {
        duplicateCount++;
        return;
      }

      setEmailList(prev => [...prev, email]);
      addedCount++;
    });

    if (addedCount > 0) {
      toast({
        title: "Success",
        description: `Added ${addedCount} email${addedCount > 1 ? 's' : ''}`,
      });
    }

    if (duplicateCount > 0) {
      toast({
        title: "Info",
        description: `${duplicateCount} email${duplicateCount > 1 ? 's' : ''} already in the list`,
        variant: "default",
      });
    }

    if (invalidCount > 0) {
      toast({
        title: "Warning",
        description: `${invalidCount} invalid email${invalidCount > 1 ? 's' : ''} skipped`,
        variant: "destructive",
      });
    }

    setEmailInput('');
  };

  const removeEmail = (emailToRemove: string) => {
    setEmailList(emailList.filter(email => email !== emailToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (emailList.length === 0) {
      toast({
        title: "Error",
        description: "Please add at least one email address",
        variant: "destructive",
      });
      return;
    }

    inviteMutation.mutate({ inviteeEmails: emailList, message });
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
            Invite Collaborators
          </DialogTitle>
        </DialogHeader>
        
        <Card className="border-l-4 border-l-[#F39C12] bg-[#F39C12]/5">
          <CardContent className="p-4">
            <div className="flex items-center mb-2">
              <CalendarDays className="w-4 h-4 mr-2 text-[#F39C12]" />
              <span className="font-semibold text-[#2C3E50]">{eventName}</span>
            </div>
            <p className="text-sm text-[#6C757D]">
              Invite photographers to collaborate on this event. They'll be able to create folders, upload photos, and earn revenue from their contributions.
            </p>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="emailInput" className="flex items-center text-[#2C3E50]">
              <Mail className="w-4 h-4 mr-2 text-[#F39C12]" />
              Email Addresses *
            </Label>
            <p className="text-xs text-[#6C757D] mb-2">
              Add single email or multiple emails separated by commas
            </p>
            <div className="flex gap-2">
              <Input
                id="emailInput"
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="photographer@example.com or email1@example.com, email2@example.com"
                className="focus:border-[#F39C12] focus:ring-[#F39C12]"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    addEmail(e);
                  }
                }}
              />
              <Button
                type="button"
                onClick={addEmail}
                variant="outline"
                size="sm"
                className="px-3"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            
            {/* Email List */}
            {emailList.length > 0 && (
              <div className="space-y-2">
                <Label className="text-sm text-[#6C757D]">
                  Added Emails ({emailList.length})
                </Label>
                <div className="flex flex-wrap gap-2">
                  {emailList.map((email, index) => (
                    <Badge
                      key={index}
                      variant="secondary"
                      className="bg-[#F39C12]/10 text-[#F39C12] border-[#F39C12]/20 px-3 py-1"
                    >
                      <Mail className="w-3 h-3 mr-1" />
                      {email}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeEmail(email)}
                        className="ml-1 h-4 w-4 p-0 hover:bg-red-100"
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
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
              disabled={inviteMutation.isPending || emailList.length === 0}
              className="bg-[#F39C12] hover:bg-[#F39C12]/90"
            >
              {inviteMutation.isPending 
                ? 'Sending...' 
                : `Send Invitation${emailList.length > 1 ? 's' : ''} (${emailList.length})`
              }
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}