import { useState } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Settings, BarChart3, Archive, FolderTree } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth-fixed";
import { EnhancedFolderTreeDnd } from "@/components/enhanced-folder-tree-dnd";
import type { Event, Folder as FolderType } from "@shared/schema";

export default function EnhancedFolderManagement() {
  const { eventId } = useParams<{ eventId: string }>();
  const [selectedFolder, setSelectedFolder] = useState<FolderType | null>(null);
  const [activeTab, setActiveTab] = useState("tree");

  const { user, isAuthenticated } = useAuth();

  const { data: event } = useQuery<Event>({
    queryKey: [`/api/events/${eventId}`],
    enabled: !!eventId,
  });

  const { data: folders = [] } = useQuery<FolderType[]>({
    queryKey: [`/api/events/${eventId}/folders`],
    enabled: !!eventId,
  });

  if (!isAuthenticated) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">Authentication Required</h2>
            <p className="text-muted-foreground mb-4">Please log in to manage folders.</p>
            <Link href="/auth">
              <Button>Go to Login</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <h2 className="text-2xl font-bold mb-4">Event Not Found</h2>
            <p className="text-muted-foreground mb-4">The requested event could not be found.</p>
            <Link href="/events">
              <Button>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Events
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/events/${eventId}`}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Event
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{event.name}</h1>
            <p className="text-muted-foreground">Enhanced Folder Management</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">
            {folders.length} folder{folders.length !== 1 ? 's' : ''} total
          </Badge>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="tree">
            <FolderTree className="w-4 h-4 mr-2" />
            Folder Tree
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart3 className="w-4 h-4 mr-2" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="archived">
            <Archive className="w-4 h-4 mr-2" />
            Archived
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tree" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Folder Structure</CardTitle>
              <p className="text-sm text-muted-foreground">
                Manage your event's folder hierarchy with enhanced features including search, move, duplicate, and archive.
              </p>
            </CardHeader>
            <CardContent>
              <EnhancedFolderTreeDnd
                eventId={parseInt(eventId!)}
                onSelectFolder={setSelectedFolder}
                selectedFolderId={selectedFolder?.id || null}
                isPhotographerView={user?.role === 'photographer' || user?.role === 'organizer' || user?.role === 'admin'}
                showBreadcrumbs={true}
              />
            </CardContent>
          </Card>

          {selectedFolder && (
            <Card>
              <CardHeader>
                <CardTitle>Selected Folder Details</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="font-semibold mb-2">Basic Information</h4>
                    <div className="space-y-2 text-sm">
                      <div><span className="font-medium">Name:</span> {selectedFolder.name}</div>
                      <div><span className="font-medium">Type:</span> {selectedFolder.type}</div>
                      <div><span className="font-medium">Path:</span> {selectedFolder.path || '/'}</div>
                      <div><span className="font-medium">Depth:</span> {selectedFolder.depth}</div>
                      {selectedFolder.description && (
                        <div><span className="font-medium">Description:</span> {selectedFolder.description}</div>
                      )}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-2">Metadata</h4>
                    <div className="space-y-2 text-sm">
                      <div><span className="font-medium">Created:</span> {selectedFolder.createdAt ? new Date(selectedFolder.createdAt).toLocaleDateString() : 'N/A'}</div>
                      <div><span className="font-medium">Updated:</span> {selectedFolder.updatedAt ? new Date(selectedFolder.updatedAt).toLocaleDateString() : (selectedFolder.createdAt ? new Date(selectedFolder.createdAt).toLocaleDateString() : 'N/A')}</div>
                      <div><span className="font-medium">Public:</span> {selectedFolder.isPublic ? 'Yes' : 'No'}</div>
                      <div><span className="font-medium">Sort Order:</span> {selectedFolder.sortOrder}</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Total Folders</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{folders.filter(f => f.type === 'folder').length}</div>
                <p className="text-sm text-muted-foreground">Organizational folders</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Total Galleries</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{folders.filter(f => f.type === 'gallery').length}</div>
                <p className="text-sm text-muted-foreground">Photo galleries</p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader>
                <CardTitle>Max Depth</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {folders.length > 0 ? Math.max(...folders.map(f => f.depth)) + 1 : 0}
                </div>
                <p className="text-sm text-muted-foreground">Folder hierarchy levels</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Folder Distribution</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[0, 1, 2, 3, 4].map(depth => {
                  const foldersAtDepth = folders.filter(f => f.depth === depth);
                  if (foldersAtDepth.length === 0) return null;
                  
                  return (
                    <div key={depth} className="flex items-center gap-4">
                      <div className="w-20 text-sm font-medium">Level {depth + 1}</div>
                      <div className="flex-1 bg-muted rounded-full h-2">
                        <div 
                          className="bg-primary h-2 rounded-full" 
                          style={{ width: `${(foldersAtDepth.length / folders.length) * 100}%` }}
                        />
                      </div>
                      <div className="w-12 text-sm text-right">{foldersAtDepth.length}</div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="archived" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Archived Folders</CardTitle>
              <p className="text-sm text-muted-foreground">
                Folders that have been archived but not permanently deleted.
              </p>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <Archive className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No archived folders found.</p>
                <p className="text-sm">Archived folders will appear here when you archive them from the folder tree.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Folder Management Settings</CardTitle>
              <p className="text-sm text-muted-foreground">
                Configure how folders behave in this event.
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Auto-sort folders</h4>
                    <p className="text-sm text-muted-foreground">Automatically sort folders alphabetically</p>
                  </div>
                  <Button variant="outline" size="sm">Configure</Button>
                </div>
                
                <Separator />
                
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Default folder type</h4>
                    <p className="text-sm text-muted-foreground">Choose the default type when creating new folders</p>
                  </div>
                  <Button variant="outline" size="sm">Set Default</Button>
                </div>
                
                <Separator />
                
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium">Bulk operations</h4>
                    <p className="text-sm text-muted-foreground">Enable bulk folder creation and management</p>
                  </div>
                  <Button variant="outline" size="sm">Configure</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}