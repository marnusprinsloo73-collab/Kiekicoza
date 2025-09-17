import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, getQueryFn } from "@/lib/queryClient";
import { Users, Calendar, Image, ShoppingCart, Shield, AlertTriangle, Settings, Ban, RotateCcw, Key, Trash2, DollarSign, TrendingUp, School, Edit } from "lucide-react";

interface AdminStats {
  users: {
    total: number;
    blocked: number;
    admins: number;
    photographers: number;
    organizers: number;
    buyers: number;
  };
  events: {
    total: number;
    active: number;
    archived: number;
    upcoming: number;
  };
  photos: {
    total: number;
  };
  orders: {
    total: number;
    completed: number;
    pending: number;
    failed: number;
  };
}

interface User {
  id: number;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
  isBlocked: boolean;
  blockReason: string | null;
  blockedAt: string | null;
  lastLogin: string | null;
  failedLoginAttempts: number;
  createdAt: string;
}

interface Event {
  id: number;
  name: string;
  description: string;
  location: string;
  status: string;
  createdAt: string;
  userId: number;
}

interface AdminLog {
  id: number;
  adminUserId: number;
  action: string;
  targetType: string;
  targetId: string;
  details: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

interface AccountingData {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
  totalPhotosSold: number;
  totalSalesAmount: number;
  totalEarnings: number;
  serviceFeeAmount: number;
  createdAt: string;
}

interface SchoolCredential {
  id: number;
  schoolName: string;
  schoolCode: string;
  isActive: boolean;
  description: string;
  contactEmail: string;
  contactPhone: string;
  createdAt: string;
  lastPasswordUpdate: string;
  updatedBy: number;
}

export default function AdminDashboard() {
  const { user, isAuthenticated, isAdmin, loading } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [searchUsers, setSearchUsers] = useState("");
  const [searchEvents, setSearchEvents] = useState("");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [editUser, setEditUser] = useState<User | null>(null);
  const [schoolPassword, setSchoolPassword] = useState("");
  const [selectedSchool, setSelectedSchool] = useState<SchoolCredential | null>(null);
  const [newSchoolName, setNewSchoolName] = useState("");
  const [newSchoolCode, setNewSchoolCode] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Show loading while checking authentication
  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold mb-4">Loading...</h1>
        <p className="text-gray-600">Checking authentication status...</p>
        <div className="text-sm text-gray-500 mt-2">
          Loading: {loading ? 'Yes' : 'No'} | 
          User: {user?.email || 'None'}
        </div>
      </div>
    );
  }

  // Redirect if not authenticated or not admin
  if (!isAuthenticated || !isAdmin) {
    return (
      <div className="container mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h1>
        <p className="text-gray-600">Admin access required. Please log in with admin credentials.</p>
        <p className="text-sm text-gray-500 mt-2">Current user: {user?.email || 'Not logged in'}</p>
        <p className="text-sm text-gray-500">Role: {user?.role || 'None'}</p>
      </div>
    );
  }

  // Fetch admin overview stats
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ["/api/admin/overview"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Debug logging
  console.log("Admin Dashboard Debug:", { 
    stats, 
    statsLoading, 
    statsError, 
    isAuthenticated, 
    isAdmin,
    user: user?.email 
  });

  // Fetch users with search
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ["/api/admin/users", { search: searchUsers, limit: "50" }],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Fetch events with search
  const { data: eventsData, isLoading: eventsLoading } = useQuery({
    queryKey: ["/api/admin/events", { search: searchEvents, limit: "50" }],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Fetch admin logs
  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ["/api/admin/logs", { limit: "100" }],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Fetch security alerts
  const { data: securityData, isLoading: securityLoading } = useQuery({
    queryKey: ["/api/admin/security"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Check super admin status
  const { data: superAdminStatus } = useQuery({
    queryKey: ["/api/admin/super-admin-status"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Fetch system health (super admin only)
  const { data: systemHealth } = useQuery({
    queryKey: ["/api/admin/system/health"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin && superAdminStatus?.isSuperAdmin
  });

  // Fetch school credentials for super admin
  const { data: schoolsData, isLoading: schoolsLoading, refetch: refetchSchools } = useQuery({
    queryKey: ["/api/admin/schools"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin && superAdminStatus?.isSuperAdmin
  });

  // Fetch accounting data
  const { data: accountingData, isLoading: accountingLoading } = useQuery({
    queryKey: ["/api/admin/accounting"],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: isAuthenticated && isAdmin
  });

  // Block user mutation
  const blockUserMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: number; reason: string }) =>
      apiRequest(`/api/admin/users/${userId}/block`, {
        method: "POST",
        body: JSON.stringify({ reason }),
        headers: { "Content-Type": "application/json" }
      }),
    onSuccess: () => {
      toast({ title: "Success", description: "User blocked successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setSelectedUser(null);
      setBlockReason("");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to block user", variant: "destructive" });
    }
  });

  // Unblock user mutation
  const unblockUserMutation = useMutation({
    mutationFn: (userId: number) =>
      apiRequest(`/api/admin/users/${userId}/unblock`, { method: "POST" }),
    onSuccess: () => {
      toast({ title: "Success", description: "User unblocked successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to unblock user", variant: "destructive" });
    }
  });

  // Reset password mutation
  const resetPasswordMutation = useMutation({
    mutationFn: ({ userId, newPassword }: { userId: number; newPassword: string }) =>
      apiRequest(`/api/admin/users/${userId}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword }),
        headers: { "Content-Type": "application/json" }
      }),
    onSuccess: () => {
      toast({ title: "Success", description: "Password reset successfully" });
      setNewPassword("");
      setSelectedUser(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to reset password", variant: "destructive" });
    }
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: ({ userId, updates }: { userId: number; updates: Partial<User> }) =>
      apiRequest(`/api/admin/users/${userId}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
        headers: { "Content-Type": "application/json" }
      }),
    onSuccess: () => {
      toast({ title: "Success", description: "User updated successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setEditUser(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update user", variant: "destructive" });
    }
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: (userId: number) =>
      apiRequest(`/api/admin/users/${userId}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({ title: "Success", description: "User deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete user", variant: "destructive" });
    }
  });

  // Update school password mutation
  const updateSchoolPasswordMutation = useMutation({
    mutationFn: ({ schoolId, newPassword }: { schoolId: number; newPassword: string }) =>
      apiRequest(`/api/admin/schools/${schoolId}/password`, {
        method: "PUT",
        body: JSON.stringify({ newPassword }),
        headers: { "Content-Type": "application/json" }
      }),
    onSuccess: () => {
      toast({ title: "Success", description: "School password updated successfully" });
      setSchoolPassword("");
      setSelectedSchool(null);
      refetchSchools();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update school password", variant: "destructive" });
    }
  });

  // Toggle school status mutation
  const toggleSchoolStatusMutation = useMutation({
    mutationFn: (schoolId: number) =>
      apiRequest(`/api/admin/schools/${schoolId}/toggle`, { method: "PUT" }),
    onSuccess: () => {
      toast({ title: "Success", description: "School status updated successfully" });
      refetchSchools();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update school status", variant: "destructive" });
    }
  });

  // Delete event mutation
  const deleteEventMutation = useMutation({
    mutationFn: (eventId: number) =>
      apiRequest(`/api/admin/events/${eventId}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({ title: "Success", description: "Event deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/events"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete event", variant: "destructive" });
    }
  });

  const handleBlockUser = () => {
    if (!selectedUser || !blockReason.trim()) return;
    blockUserMutation.mutate({ userId: selectedUser.id, reason: blockReason });
  };

  const handleResetPassword = () => {
    if (!selectedUser || !newPassword.trim()) return;
    resetPasswordMutation.mutate({ userId: selectedUser.id, newPassword });
  };

  const handleUpdateUser = () => {
    if (!editUser) return;
    updateUserMutation.mutate({ 
      userId: editUser.id, 
      updates: {
        firstName: editUser.firstName,
        lastName: editUser.lastName,
        email: editUser.email,
        role: editUser.role
      }
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'photographer': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'organizer': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      case 'buyer': return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Admin Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2">Comprehensive system management and oversight</p>
        </div>
        <div className="flex items-center space-x-2">
          <Shield className="h-8 w-8 text-red-600" />
          <Badge variant="destructive">
            {superAdminStatus?.isSuperAdmin ? 'Super Admin' : 'Admin Access'}
          </Badge>
          {superAdminStatus?.isSuperAdmin && (
            <Badge variant="outline" className="bg-yellow-50 text-yellow-800 border-yellow-200">
              {superAdminStatus.email}
            </Badge>
          )}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className={`grid w-full ${superAdminStatus?.isSuperAdmin ? 'grid-cols-7' : 'grid-cols-5'}`}>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="logs">Activity Logs</TabsTrigger>
          {superAdminStatus?.isSuperAdmin && (
            <TabsTrigger value="accounting">Accounting</TabsTrigger>
          )}
          {superAdminStatus?.isSuperAdmin && (
            <TabsTrigger value="system">System Control</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview">
          {statsLoading ? (
            <div className="text-center py-8">
              <div>Loading dashboard data...</div>
              <div className="text-sm text-gray-500 mt-2">
                Auth Status: {isAuthenticated ? 'Authenticated' : 'Not authenticated'} | 
                Admin: {isAdmin ? 'Yes' : 'No'} | 
                User: {user?.email || 'None'}
              </div>
            </div>
          ) : statsError ? (
            <div className="text-center py-8 text-red-600">
              <div>Error loading data: {statsError.message || 'Please ensure you are logged in as an admin'}</div>
              <div className="text-sm text-gray-500 mt-2">
                Auth Status: {isAuthenticated ? 'Authenticated' : 'Not authenticated'} | 
                Admin: {isAdmin ? 'Yes' : 'No'} | 
                User: {user?.email || 'None'}
              </div>
            </div>
          ) : !stats ? (
            <div className="text-center py-8">
              <div>No data available</div>
              <div className="text-sm text-gray-500 mt-2">
                Auth Status: {isAuthenticated ? 'Authenticated' : 'Not authenticated'} | 
                Admin: {isAdmin ? 'Yes' : 'No'} | 
                User: {user?.email || 'None'}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.users?.total || 0}</div>
                <div className="text-xs text-muted-foreground mt-2">
                  <div>Admins: {stats?.users?.admins || 0}</div>
                  <div>Photographers: {stats?.users?.photographers || 0}</div>
                  <div>Organizers: {stats?.users?.organizers || 0}</div>
                  <div>Buyers: {stats?.users?.buyers || 0}</div>
                  <div className="text-red-600">Blocked: {stats?.users?.blocked || 0}</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Events</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.events?.total || 0}</div>
                <div className="text-xs text-muted-foreground mt-2">
                  <div>Active: {stats?.events?.active || 0}</div>
                  <div>Upcoming: {stats?.events?.upcoming || 0}</div>
                  <div>Archived: {stats?.events?.archived || 0}</div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Photos</CardTitle>
                <Image className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.photos?.total || 0}</div>
                <p className="text-xs text-muted-foreground">Total uploaded</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Orders</CardTitle>
                <ShoppingCart className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.orders?.total || 0}</div>
                <div className="text-xs text-muted-foreground mt-2">
                  <div>Completed: {stats?.orders?.completed || 0}</div>
                  <div>Pending: {stats?.orders?.pending || 0}</div>
                  <div className="text-red-600">Failed: {stats?.orders?.failed || 0}</div>
                </div>
              </CardContent>
            </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>User Management</CardTitle>
                <div className="flex items-center space-x-2">
                  <Input
                    placeholder="Search users..."
                    value={searchUsers}
                    onChange={(e) => setSearchUsers(e.target.value)}
                    className="w-64"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <div className="text-center py-4">Loading users...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Last Login</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usersData?.users?.map((user: User) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{user.firstName} {user.lastName}</div>
                            <div className="text-sm text-muted-foreground">{user.email}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className={getRoleBadgeColor(user.role)}>
                            {user.role}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {user.isBlocked ? (
                            <Badge variant="destructive">Blocked</Badge>
                          ) : (
                            <Badge variant="outline">Active</Badge>
                          )}
                          {user.failedLoginAttempts > 0 && (
                            <div className="text-xs text-red-600 mt-1">
                              {user.failedLoginAttempts} failed attempts
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {user.lastLogin ? formatDate(user.lastLogin) : 'Never'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button variant="outline" size="sm" onClick={() => setEditUser(user)}>
                                  <Settings className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Edit User</DialogTitle>
                                </DialogHeader>
                                {editUser && (
                                  <div className="space-y-4">
                                    <div>
                                      <Label htmlFor="firstName">First Name</Label>
                                      <Input
                                        id="firstName"
                                        value={editUser.firstName}
                                        onChange={(e) => setEditUser({...editUser, firstName: e.target.value})}
                                      />
                                    </div>
                                    <div>
                                      <Label htmlFor="lastName">Last Name</Label>
                                      <Input
                                        id="lastName"
                                        value={editUser.lastName}
                                        onChange={(e) => setEditUser({...editUser, lastName: e.target.value})}
                                      />
                                    </div>
                                    <div>
                                      <Label htmlFor="email">Email</Label>
                                      <Input
                                        id="email"
                                        value={editUser.email}
                                        onChange={(e) => setEditUser({...editUser, email: e.target.value})}
                                      />
                                    </div>
                                    <div>
                                      <Label htmlFor="role">Role</Label>
                                      <Select value={editUser.role} onValueChange={(value) => setEditUser({...editUser, role: value})}>
                                        <SelectTrigger>
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="buyer">Buyer</SelectItem>
                                          <SelectItem value="organizer">Organizer</SelectItem>
                                          <SelectItem value="photographer">Photographer</SelectItem>
                                          <SelectItem value="admin">Admin</SelectItem>
                                        </SelectContent>
                                      </Select>
                                    </div>
                                    <Button onClick={handleUpdateUser} disabled={updateUserMutation.isPending}>
                                      Update User
                                    </Button>
                                  </div>
                                )}
                              </DialogContent>
                            </Dialog>

                            {user.isBlocked ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => unblockUserMutation.mutate(user.id)}
                                disabled={unblockUserMutation.isPending}
                              >
                                <RotateCcw className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button variant="outline" size="sm" onClick={() => setSelectedUser(user)}>
                                    <Ban className="h-4 w-4" />
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Block User</DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-4">
                                    <div>
                                      <Label htmlFor="blockReason">Reason for blocking</Label>
                                      <Textarea
                                        id="blockReason"
                                        placeholder="Enter reason for blocking this user..."
                                        value={blockReason}
                                        onChange={(e) => setBlockReason(e.target.value)}
                                      />
                                    </div>
                                    <Button 
                                      onClick={handleBlockUser} 
                                      disabled={blockUserMutation.isPending || !blockReason.trim()}
                                      variant="destructive"
                                    >
                                      Block User
                                    </Button>
                                  </div>
                                </DialogContent>
                              </Dialog>
                            )}

                            <Dialog>
                              <DialogTrigger asChild>
                                <Button variant="outline" size="sm" onClick={() => setSelectedUser(user)}>
                                  <Key className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Reset Password</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div>
                                    <Label htmlFor="newPassword">New Password</Label>
                                    <Input
                                      id="newPassword"
                                      type="password"
                                      placeholder="Enter new password..."
                                      value={newPassword}
                                      onChange={(e) => setNewPassword(e.target.value)}
                                    />
                                  </div>
                                  <Button 
                                    onClick={handleResetPassword} 
                                    disabled={resetPasswordMutation.isPending || !newPassword.trim()}
                                  >
                                    Reset Password
                                  </Button>
                                </div>
                              </DialogContent>
                            </Dialog>

                            {user.role !== 'admin' && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="outline" size="sm">
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete User</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will permanently delete the user and all their content. This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteUserMutation.mutate(user.id)}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="accounting">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  User Accounting & Earnings
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="bg-green-50 text-green-700">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    10% Service Fee Applied
                  </Badge>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                View photographer earnings after 10% platform service fee deduction
              </p>
            </CardHeader>
            <CardContent>
              {accountingLoading ? (
                <div className="text-center py-8">
                  <div>Loading accounting data...</div>
                </div>
              ) : (
                <>
                  {/* Summary Cards */}
                  <div className="grid md:grid-cols-4 gap-4 mb-6">
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Sales</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          R{accountingData?.accountingData?.reduce((sum: number, user: AccountingData) => sum + parseFloat(user.totalSalesAmount.toString()), 0).toFixed(2) || "0.00"}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Total Earnings (90%)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-green-600">
                          R{accountingData?.accountingData?.reduce((sum: number, user: AccountingData) => sum + parseFloat(user.totalEarnings.toString()), 0).toFixed(2) || "0.00"}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Service Fees (10%)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold text-blue-600">
                          R{accountingData?.accountingData?.reduce((sum: number, user: AccountingData) => sum + parseFloat(user.serviceFeeAmount.toString()), 0).toFixed(2) || "0.00"}
                        </div>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">Active Photographers</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="text-2xl font-bold">
                          {accountingData?.accountingData?.filter((user: AccountingData) => parseFloat(user.totalSalesAmount.toString()) > 0).length || 0}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* User Accounting Table */}
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Photographer</TableHead>
                        <TableHead className="text-right">Photos Sold</TableHead>
                        <TableHead className="text-right">Total Sales</TableHead>
                        <TableHead className="text-right">Earnings (90%)</TableHead>
                        <TableHead className="text-right">Service Fee (10%)</TableHead>
                        <TableHead className="text-right">Join Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {accountingData?.accountingData?.map((user: AccountingData) => (
                        <TableRow key={user.userId}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{user.firstName} {user.lastName}</div>
                              <div className="text-sm text-muted-foreground">{user.email}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge variant="outline">
                              {user.totalPhotosSold} photos
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            R{parseFloat(user.totalSalesAmount.toString()).toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right font-medium text-green-600">
                            R{parseFloat(user.totalEarnings.toString()).toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right font-medium text-blue-600">
                            R{parseFloat(user.serviceFeeAmount.toString()).toFixed(2)}
                          </TableCell>
                          <TableCell className="text-right text-sm text-muted-foreground">
                            {formatDate(user.createdAt)}
                          </TableCell>
                        </TableRow>
                      ))}
                      {(!accountingData?.accountingData || accountingData.accountingData.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                            No photographer sales data available
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="events">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Event Management</CardTitle>
                <Input
                  placeholder="Search events..."
                  value={searchEvents}
                  onChange={(e) => setSearchEvents(e.target.value)}
                  className="w-64"
                />
              </div>
            </CardHeader>
            <CardContent>
              {eventsLoading ? (
                <div className="text-center py-4">Loading events...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Event</TableHead>
                      <TableHead>Location</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {eventsData?.events?.map((event: Event) => (
                      <TableRow key={event.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{event.name}</div>
                            <div className="text-sm text-muted-foreground">{event.description}</div>
                          </div>
                        </TableCell>
                        <TableCell>{event.location}</TableCell>
                        <TableCell>
                          <Badge variant={event.status === 'active' ? 'default' : 'secondary'}>
                            {event.status}
                          </Badge>
                        </TableCell>
                        <TableCell>{formatDate(event.createdAt)}</TableCell>
                        <TableCell>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Event</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete the event and all its photos. This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteEventMutation.mutate(event.id)}
                                  className="bg-red-600 hover:bg-red-700"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <AlertTriangle className="h-5 w-5 text-orange-600" />
                  <span>Suspicious Users</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {securityLoading ? (
                  <div className="text-center py-4">Loading security data...</div>
                ) : (
                  <div className="space-y-3">
                    {securityData?.suspiciousUsers?.length > 0 ? (
                      securityData.suspiciousUsers.map((user: any) => (
                        <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div>
                            <div className="font-medium">{user.email}</div>
                            <div className="text-sm text-red-600">
                              {user.failedLoginAttempts} failed login attempts
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedUser(user)}
                          >
                            Review
                          </Button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-muted-foreground py-4">
                        No suspicious activity detected
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Ban className="h-5 w-5 text-red-600" />
                  <span>Recently Blocked Users</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {securityLoading ? (
                  <div className="text-center py-4">Loading security data...</div>
                ) : (
                  <div className="space-y-3">
                    {securityData?.recentlyBlocked?.length > 0 ? (
                      securityData.recentlyBlocked.map((user: any) => (
                        <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div>
                            <div className="font-medium">{user.email}</div>
                            <div className="text-sm text-muted-foreground">
                              Blocked {formatDate(user.blockedAt)}
                            </div>
                            <div className="text-sm text-red-600">{user.blockReason}</div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => unblockUserMutation.mutate(user.id)}
                          >
                            Unblock
                          </Button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-muted-foreground py-4">
                        No recent blocks
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle>Admin Activity Logs</CardTitle>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="text-center py-4">Loading logs...</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead>Details</TableHead>
                      <TableHead>IP Address</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logsData?.logs?.map((log: AdminLog) => (
                      <TableRow key={log.id}>
                        <TableCell>{formatDate(log.createdAt)}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{log.action}</Badge>
                        </TableCell>
                        <TableCell>{log.targetType}:{log.targetId}</TableCell>
                        <TableCell>
                          {log.details ? (
                            <pre className="text-xs max-w-xs overflow-hidden">
                              {(() => {
                                try {
                                  // Try to parse as JSON and format it
                                  return JSON.stringify(JSON.parse(log.details), null, 2);
                                } catch {
                                  // If not valid JSON, display raw string
                                  return log.details;
                                }
                              })()}
                            </pre>
                          ) : (
                            '-'
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm">{log.ipAddress || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {superAdminStatus?.isSuperAdmin && (
          <TabsContent value="system">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Shield className="h-5 w-5 text-red-600" />
                    <span>Super Admin System Control</span>
                  </CardTitle>
                  <p className="text-sm text-muted-foreground">
                    Restricted access for Dana van Wyk & Marnus Prinsloo only
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* System Health */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">System Health</CardTitle>
                      </CardHeader>
                      <CardContent>
                        {systemHealth ? (
                          <div className="space-y-3">
                            <div className="flex justify-between">
                              <span>Database:</span>
                              <Badge className="bg-green-100 text-green-800">
                                {systemHealth.database}
                              </Badge>
                            </div>
                            <div className="flex justify-between">
                              <span>Storage:</span>
                              <Badge className="bg-green-100 text-green-800">
                                {systemHealth.storage}
                              </Badge>
                            </div>
                            <div className="flex justify-between">
                              <span>Email Service:</span>
                              <Badge className="bg-green-100 text-green-800">
                                {systemHealth.email}
                              </Badge>
                            </div>
                            <div className="flex justify-between">
                              <span>Uptime:</span>
                              <span className="text-sm">
                                {Math.floor(systemHealth.uptime / 3600)}h {Math.floor((systemHealth.uptime % 3600) / 60)}m
                              </span>
                            </div>
                            <div className="text-xs text-muted-foreground mt-2">
                              Last check: {new Date(systemHealth.timestamp).toLocaleString()}
                            </div>
                          </div>
                        ) : (
                          <div className="text-center py-4">Loading system health...</div>
                        )}
                      </CardContent>
                    </Card>

                    {/* System Controls */}
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">System Controls</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" className="w-full">
                              <RotateCcw className="h-4 w-4 mr-2" />
                              Restart System
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Restart System</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will restart the entire application. All active sessions will be terminated.
                                Are you sure you want to proceed?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => {
                                  // System restart logic would go here
                                  toast({ 
                                    title: "System Restart", 
                                    description: "System restart initiated. Please wait..." 
                                  });
                                }}
                              >
                                Restart
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>

                        <Button variant="outline" className="w-full">
                          <Settings className="h-4 w-4 mr-2" />
                          System Configuration
                        </Button>

                        <Button variant="outline" className="w-full">
                          <Image className="h-4 w-4 mr-2" />
                          Storage Management
                        </Button>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Quick School Creation */}
                  <Card className="mt-6">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <School className="h-5 w-5" />
                        Quick School Creation
                      </CardTitle>
                      <p className="text-sm text-muted-foreground">
                        Create a new school for testing purposes
                      </p>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <Input
                          placeholder="School Name (e.g., Test High School)"
                          value={newSchoolName}
                          onChange={(e) => setNewSchoolName(e.target.value)}
                        />
                        <Input
                          placeholder="School Code (e.g., THS)"
                          value={newSchoolCode}
                          onChange={(e) => setNewSchoolCode(e.target.value.toUpperCase())}
                          className="uppercase"
                        />
                        <Button 
                          onClick={() => {
                            if (newSchoolName && newSchoolCode) {
                              // Navigate to registration with pre-filled data
                              window.location.href = `/auth?register=school&name=${encodeURIComponent(newSchoolName)}&code=${newSchoolCode}`;
                            }
                          }}
                          disabled={!newSchoolName || !newSchoolCode}
                          className="bg-[#F39C12] hover:bg-[#F39C12]/90"
                        >
                          Create School
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* School Management */}
                  <Card className="mt-6">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <School className="h-5 w-5" />
                        School Management
                      </CardTitle>
                      <p className="text-sm text-muted-foreground">
                        Manage school access credentials and passwords for child protection
                      </p>
                    </CardHeader>
                    <CardContent>
                      {schoolsLoading ? (
                        <div className="text-center py-4">Loading schools...</div>
                      ) : (
                        <div className="space-y-4">
                          {schoolsData?.schools?.map((school: SchoolCredential) => (
                            <div key={school.id} className="flex items-center justify-between p-3 border rounded-lg">
                              <div className="flex-1">
                                <h4 className="font-medium">{school.schoolName}</h4>
                                <p className="text-sm text-muted-foreground">
                                  Code: {school.schoolCode}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {school.lastPasswordUpdate 
                                    ? `Last updated: ${formatDate(school.lastPasswordUpdate)}`
                                    : 'Never updated'
                                  }
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge 
                                  variant={school.isActive ? "default" : "secondary"}
                                  className={school.isActive ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}
                                >
                                  {school.isActive ? 'Active' : 'Inactive'}
                                </Badge>
                                
                                <Dialog>
                                  <DialogTrigger asChild>
                                    <Button 
                                      variant="outline" 
                                      size="sm"
                                      onClick={() => setSelectedSchool(school)}
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                  </DialogTrigger>
                                  <DialogContent>
                                    <DialogHeader>
                                      <DialogTitle>Update School Password</DialogTitle>
                                    </DialogHeader>
                                    <div className="space-y-4">
                                      <div>
                                        <Label htmlFor="schoolPassword">New Password</Label>
                                        <Input
                                          id="schoolPassword"
                                          type="password"
                                          placeholder="Enter new password (min 8 characters)"
                                          value={schoolPassword}
                                          onChange={(e) => setSchoolPassword(e.target.value)}
                                        />
                                      </div>
                                      <div className="flex justify-between">
                                        <Button 
                                          variant="outline"
                                          onClick={() => toggleSchoolStatusMutation.mutate(school.id)}
                                          disabled={toggleSchoolStatusMutation.isPending}
                                        >
                                          {school.isActive ? 'Deactivate' : 'Activate'}
                                        </Button>
                                        <Button 
                                          onClick={() => {
                                            if (selectedSchool && schoolPassword.trim()) {
                                              updateSchoolPasswordMutation.mutate({
                                                schoolId: selectedSchool.id,
                                                newPassword: schoolPassword
                                              });
                                            }
                                          }}
                                          disabled={updateSchoolPasswordMutation.isPending || !schoolPassword.trim() || schoolPassword.length < 8}
                                        >
                                          Update Password
                                        </Button>
                                      </div>
                                    </div>
                                  </DialogContent>
                                </Dialog>
                              </div>
                            </div>
                          ))}
                          
                          {(!schoolsData?.schools || schoolsData.schools.length === 0) && (
                            <div className="text-center py-8 text-muted-foreground">
                              No schools configured
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Super Admin Actions Log */}
                  <Card className="mt-6">
                    <CardHeader>
                      <CardTitle>Super Admin Actions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {logsData?.logs?.filter((log: AdminLog) => 
                          ['dana@nomadsky.online', 'marnus@nomadsky.online'].includes(log.adminUserId?.toString())
                        )?.slice(0, 10)?.map((log: AdminLog) => (
                          <div key={log.id} className="flex justify-between items-center p-2 bg-yellow-50 rounded">
                            <div>
                              <span className="font-medium">{log.action}</span>
                              <span className="text-sm text-muted-foreground ml-2">
                                on {log.targetType} #{log.targetId}
                              </span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {formatDate(log.createdAt)}
                            </span>
                          </div>
                        )) || (
                          <div className="text-center py-4 text-muted-foreground">
                            No super admin actions recorded
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}