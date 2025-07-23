import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Bell, BellRing, Check } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Event } from "@shared/schema";

interface EventSubscribeButtonProps {
  event: Event;
  className?: string;
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
}

const subscribeFormSchema = z.object({
  subscriberEmail: z.string().email("Please enter a valid email address"),
  subscriberName: z.string().min(1, "Name is required"),
});

type SubscribeFormData = z.infer<typeof subscribeFormSchema>;

export function EventSubscribeButton({ event, className, externalOpen, onExternalOpenChange }: EventSubscribeButtonProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Use external control if provided, otherwise use internal state
  const isOpen = externalOpen !== undefined ? externalOpen : internalOpen;
  const setIsOpen = (open: boolean) => {
    if (onExternalOpenChange) {
      onExternalOpenChange(open);
    } else {
      setInternalOpen(open);
    }
  };

  const form = useForm<SubscribeFormData>({
    resolver: zodResolver(subscribeFormSchema),
    defaultValues: {
      subscriberEmail: "",
      subscriberName: "",
    },
  });

  const subscribeMutation = useMutation({
    mutationFn: async (data: SubscribeFormData) => {
      const response = await apiRequest("POST", `/api/events/${event.id}/subscribe`, data);
      return response.json();
    },
    onSuccess: () => {
      setIsSubscribed(true);
      setIsOpen(false);
      form.reset();
      toast({
        title: "Subscription confirmed!",
        description: `You'll receive email notifications when new photos are added to ${event.name}`,
        variant: "success",
      });
    },
    onError: (error: any) => {
      if (error.message?.includes("Already subscribed")) {
        setIsSubscribed(true);
        setIsOpen(false);
        toast({
          title: "Already subscribed",
          description: "You're already receiving notifications for this event",
          variant: "default",
        });
      } else {
        toast({
          title: "Subscription failed",
          description: error.message || "Failed to subscribe to event notifications",
          variant: "destructive",
        });
      }
    },
  });

  const onSubmit = (data: SubscribeFormData) => {
    subscribeMutation.mutate(data);
  };

  if (isSubscribed) {
    return (
      <Button variant="outline" disabled className={`border-green-500 text-green-600 ${className}`}>
        <Check className="w-4 h-4 mr-2" />
        Subscribed
      </Button>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className={`border-[#F39C12] text-[#F39C12] hover:bg-[#F39C12]/10 ${className}`}>
          <Bell className="w-4 h-4 mr-2" />
          Get Notified
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#F39C12]" />
            Get Photo Updates
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-medium text-blue-900 mb-2">📸 What you'll receive:</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Email alerts when new photos are uploaded</li>
              <li>• Early access to view event photos</li>
              <li>• Updates on photo availability</li>
            </ul>
          </div>

          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-1">{event.name}</h4>
            <p className="text-sm text-gray-600">
              {new Date(event.startDate).toLocaleDateString()}
              {event.location && ` • ${event.location}`}
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="subscriberName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter your name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="subscriberEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter your email" type="email" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsOpen(false)}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={subscribeMutation.isPending}
                  className="flex-1 bg-[#F39C12] hover:bg-[#F39C12]/90"
                >
                  {subscribeMutation.isPending ? "Subscribing..." : "Subscribe"}
                </Button>
              </div>
            </form>
          </Form>

          <p className="text-xs text-gray-500 text-center">
            You can unsubscribe at any time from the emails we send.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}