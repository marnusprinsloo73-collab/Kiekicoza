import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getQueryFn } from "@/lib/queryClient";
import { Users, Plus, Folder, Upload, DollarSign } from "lucide-react";

interface CollaborationManagerProps {
  eventId: number;
  isEventOwner: boolean;
}

export function CollaborationManager({ eventId, isEventOwner }: CollaborationManagerProps) {
  const [newCollaboratorEmail, setNewCollaboratorEmail] = useState("");
  const [newCollaboratorRole, setNewCollaboratorRole] = useState("collaborator");
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderDescription, setNewFolderDescription] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showCreateFolderDialog, setShowCreateFolderDialog] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch event collaborators
  const { data: collaborators, isLoading: collaboratorsLoading } = useQuery({
    queryKey: [`/api/events/${eventId}/collaborators`],
    queryFn: getQueryFn({ on401: "throw" })
  });

  // Fetch photographer's folders
  const { data: myFolders, isLoading: foldersLoading } = useQuery({
    queryKey: [`/api/events/${eventId}/folders/mine`],
    queryFn: getQueryFn({ on401: "throw" })
  });

  // Fetch sales breakdown (event owner only)
  const { data: salesBreakdown } = useQuery({
    queryKey: [`/api/events/${eventId}/sales-breakdown`],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isEventOwner
  });

  // Add collaborator mutation
  const addCollaboratorMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/events/${eventId}/collaborators`, {
        photographerEmail: newCollaboratorEmail,
        role: newCollaboratorRole
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Collaborator added successfully" });
      setNewCollaboratorEmail("");
      setNewCollaboratorRole("collaborator");
      setShowAddDialog(false);
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/collaborators`] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to add collaborator",
        variant: "destructive" 
      });
    }
  });

  // Remove collaborator mutation
  const removeCollaboratorMutation = useMutation({
    mutationFn: async (photographerId: number) => {
      await apiRequest("DELETE", `/api/events/${eventId}/collaborators/${photographerId}`);
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Collaborator removed successfully" });
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/collaborators`] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to remove collaborator",
        variant: "destructive" 
      });
    }
  });

  // Create photographer folder mutation
  const createFolderMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/events/${eventId}/folders/photographer`, {
        name: newFolderName,
        description: newFolderDescription
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Folder created successfully" });
      setNewFolderName("");
      setNewFolderDescription("");
      setShowCreateFolderDialog(false);
      queryClient.invalidateQueries({ queryKey: [`/api/events/${eventId}/folders/mine`] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to create folder",
        variant: "destructive" 
      });
    }
  });

  return (
    <div className="space-y-6">
      {/* Collaborators Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Event Collaborators
          </CardTitle>
          {isEventOwner && (
            <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Collaborator
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Collaborator</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="email">Photographer Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={newCollaboratorEmail}
                      onChange={(e) => setNewCollaboratorEmail(e.target.value)}
                      placeholder="photographer@example.com"
                    />
                  </div>
                  <div>
                    <Label htmlFor="role">Role</Label>
                    <Select value={newCollaboratorRole} onValueChange={setNewCollaboratorRole}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="collaborator">Collaborator</SelectItem>
                        <SelectItem value="owner">Co-Owner</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button 
                    onClick={() => addCollaboratorMutation.mutate()}
                    disabled={!newCollaboratorEmail || addCollaboratorMutation.isPending}
                    className="w-full"
                  >
                    {addCollaboratorMutation.isPending ? "Adding..." : "Add Collaborator"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </CardHeader>
        <CardContent>
          {collaboratorsLoading ? (
            <div>Loading collaborators...</div>
          ) : !collaborators?.length ? (
            <div className="text-muted-foreground">No collaborators yet</div>
          ) : (
            <div className="space-y-3">
              {collaborators.map((collab: any) => (
                <div key={collab.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div>
                      <div className="font-medium">
                        {collab.photographer?.firstName} {collab.photographer?.lastName}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {collab.photographer?.email}
                      </div>
                    </div>
                    <Badge variant={collab.role === "owner" ? "default" : "secondary"}>
                      {collab.role}
                    </Badge>
                  </div>
                  {isEventOwner && collab.role !== "owner" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeCollaboratorMutation.mutate(collab.photographerId)}
                      disabled={removeCollaboratorMutation.isPending}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* My Folders Section */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Folder className="h-5 w-5" />
            My Folders
          </CardTitle>
          <Dialog open={showCreateFolderDialog} onOpenChange={setShowCreateFolderDialog}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                Create Folder
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Folder</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="folderName">Folder Name</Label>
                  <Input
                    id="folderName"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="My Photos"
                  />
                </div>
                <div>
                  <Label htmlFor="folderDescription">Description (Optional)</Label>
                  <Textarea
                    id="folderDescription"
                    value={newFolderDescription}
                    onChange={(e) => setNewFolderDescription(e.target.value)}
                    placeholder="Photos from this event..."
                  />
                </div>
                <Button 
                  onClick={() => createFolderMutation.mutate()}
                  disabled={!newFolderName || createFolderMutation.isPending}
                  className="w-full"
                >
                  {createFolderMutation.isPending ? "Creating..." : "Create Folder"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {foldersLoading ? (
            <div>Loading folders...</div>
          ) : !myFolders?.length ? (
            <div className="text-muted-foreground">
              No folders created yet. Create a folder to organize your photos.
            </div>
          ) : (
            <div className="space-y-2">
              {myFolders.map((folder: any) => (
                <div key={folder.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <div className="font-medium">{folder.name}</div>
                    {folder.description && (
                      <div className="text-sm text-muted-foreground">{folder.description}</div>
                    )}
                  </div>
                  <Badge variant="outline">
                    <Upload className="h-3 w-3 mr-1" />
                    Upload Enabled
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sales Breakdown (Event Owner Only) */}
      {isEventOwner && salesBreakdown && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Sales Breakdown by Photographer
            </CardTitle>
          </CardHeader>
          <CardContent>
            {salesBreakdown.length === 0 ? (
              <div className="text-muted-foreground">No sales recorded yet</div>
            ) : (
              <div className="space-y-3">
                {salesBreakdown.map((sale: any) => (
                  <div key={sale.photographerId} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <div className="font-medium">Photographer {sale.photographerId}</div>
                      <div className="text-sm text-muted-foreground">
                        {sale.salesCount} sales
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-medium">R{parseFloat(sale.totalEarnings || 0).toFixed(2)}</div>
                      <div className="text-sm text-muted-foreground">
                        of R{parseFloat(sale.totalSales || 0).toFixed(2)} total
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}