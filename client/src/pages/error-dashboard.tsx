import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  AlertTriangle, 
  Bug, 
  Wifi, 
  Shield, 
  AlertCircle, 
  RefreshCw,
  Download,
  Trash2,
  Filter,
  Search
} from 'lucide-react';
import { errorHandler, type ErrorLog } from '@/lib/error-handler';
import { useAuth } from '@/hooks/use-auth';
import { format } from 'date-fns';

export default function ErrorDashboard() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<ErrorLog[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<ErrorLog[]>([]);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [resolvedFilter, setResolvedFilter] = useState<string>('all');

  // Check if user is admin
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Alert className="max-w-md">
          <Shield className="w-4 h-4" />
          <AlertDescription>
            You need administrator privileges to access this page.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  useEffect(() => {
    // Load logs from error handler
    const loadLogs = () => {
      const allLogs = errorHandler.getLogs();
      setLogs(allLogs);
      setFilteredLogs(allLogs);
    };

    loadLogs();
    
    // Refresh logs every 30 seconds
    const interval = setInterval(loadLogs, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Apply filters
    let filtered = logs;

    if (typeFilter !== 'all') {
      filtered = filtered.filter(log => log.type === typeFilter);
    }

    if (severityFilter !== 'all') {
      filtered = filtered.filter(log => log.severity === severityFilter);
    }

    if (resolvedFilter !== 'all') {
      const isResolved = resolvedFilter === 'resolved';
      filtered = filtered.filter(log => Boolean(log.resolved) === isResolved);
    }

    if (searchTerm) {
      filtered = filtered.filter(log => 
        log.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.userFriendlyMessage.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (log.url && log.url.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredLogs(filtered);
  }, [logs, typeFilter, severityFilter, searchTerm, resolvedFilter]);

  const stats = errorHandler.getStats();

  const getErrorIcon = (type: string) => {
    switch (type) {
      case 'network':
        return <Wifi className="w-4 h-4" />;
      case 'auth':
        return <Shield className="w-4 h-4" />;
      case 'validation':
        return <AlertCircle className="w-4 h-4" />;
      case 'javascript':
      case 'unhandled':
        return <Bug className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'low':
        return 'bg-blue-100 text-blue-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'critical':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const markResolved = (errorId: string) => {
    errorHandler.markResolved(errorId);
    setLogs(prev => prev.map(log => 
      log.id === errorId ? { ...log, resolved: true } : log
    ));
  };

  const clearAllLogs = () => {
    if (confirm('Are you sure you want to clear all error logs?')) {
      errorHandler.clearLogs();
      setLogs([]);
      setFilteredLogs([]);
    }
  };

  const exportLogs = () => {
    const dataStr = JSON.stringify(logs, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `kieki-error-logs-${format(new Date(), 'yyyy-MM-dd-HH-mm-ss')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#2C3E50]">Error Dashboard</h1>
            <p className="text-[#6C757D] mt-1">Monitor and analyze application errors</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={exportLogs} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Export Logs
            </Button>
            <Button onClick={clearAllLogs} variant="destructive">
              <Trash2 className="w-4 h-4 mr-2" />
              Clear All
            </Button>
          </div>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-[#2C3E50]">{stats.total}</div>
              <div className="text-sm text-[#6C757D]">Total Errors</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-red-600">{stats.bySeverity.critical || 0}</div>
              <div className="text-sm text-[#6C757D]">Critical</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-orange-600">{stats.bySeverity.high || 0}</div>
              <div className="text-sm text-[#6C757D]">High Priority</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <div className="text-2xl font-bold text-green-600">{stats.resolved}</div>
              <div className="text-sm text-[#6C757D]">Resolved</div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="w-4 h-4" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div>
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
                  <Input
                    id="search"
                    placeholder="Search errors..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="type-filter">Type</Label>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="javascript">JavaScript</SelectItem>
                    <SelectItem value="network">Network</SelectItem>
                    <SelectItem value="auth">Authentication</SelectItem>
                    <SelectItem value="validation">Validation</SelectItem>
                    <SelectItem value="api">API</SelectItem>
                    <SelectItem value="unhandled">Unhandled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="severity-filter">Severity</Label>
                <Select value={severityFilter} onValueChange={setSeverityFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Severities</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="resolved-filter">Status</Label>
                <Select value={resolvedFilter} onValueChange={setResolvedFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="unresolved">Unresolved</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button
                  onClick={() => {
                    setTypeFilter('all');
                    setSeverityFilter('all');
                    setResolvedFilter('all');
                    setSearchTerm('');
                  }}
                  variant="outline"
                  className="w-full"
                >
                  Clear Filters
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Error Logs */}
        <Card>
          <CardHeader>
            <CardTitle>Error Logs ({filteredLogs.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {filteredLogs.length === 0 ? (
              <div className="text-center py-8 text-[#6C757D]">
                No errors found matching the current filters.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className={`border rounded-lg p-4 ${log.resolved ? 'bg-green-50 border-green-200' : 'bg-white'}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          {getErrorIcon(log.type)}
                          <span className="font-medium capitalize">{log.type}</span>
                          <Badge className={getSeverityColor(log.severity)}>
                            {log.severity}
                          </Badge>
                          {log.resolved && (
                            <Badge variant="outline" className="bg-green-100 text-green-800">
                              Resolved
                            </Badge>
                          )}
                        </div>
                        
                        <div className="mb-2">
                          <div className="font-medium text-[#2C3E50]">
                            {log.userFriendlyMessage}
                          </div>
                          <div className="text-sm text-[#6C757D] mt-1">
                            {log.message}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs text-[#6C757D]">
                          <div>
                            <strong>Time:</strong> {format(new Date(log.timestamp), 'PPp')}
                          </div>
                          <div>
                            <strong>Page:</strong> {log.pathname}
                          </div>
                          {log.url && (
                            <div>
                              <strong>URL:</strong> {log.url}
                            </div>
                          )}
                          {log.userId && (
                            <div>
                              <strong>User ID:</strong> {log.userId}
                            </div>
                          )}
                        </div>

                        {log.stack && (
                          <details className="mt-3">
                            <summary className="cursor-pointer text-sm text-[#6C757D] hover:text-[#2C3E50]">
                              Show Stack Trace
                            </summary>
                            <pre className="mt-2 p-3 bg-gray-100 rounded text-xs overflow-x-auto">
                              {log.stack}
                            </pre>
                          </details>
                        )}
                      </div>

                      {!log.resolved && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => markResolved(log.id)}
                          className="ml-4"
                        >
                          Mark Resolved
                        </Button>
                      )}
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