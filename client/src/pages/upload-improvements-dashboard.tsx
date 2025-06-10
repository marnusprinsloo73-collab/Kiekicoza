import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Shield, 
  Cloud, 
  Upload, 
  RefreshCw, 
  CheckCircle, 
  AlertTriangle, 
  Clock,
  HardDrive,
  FileText,
  Settings,
  BarChart3
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface JobStatus {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'partial';
  totalFiles?: number;
  completedFiles?: number;
  failedFiles?: number;
  createdAt: string;
  files?: Array<{
    status: string;
    progress: number;
    error?: string;
  }>;
}

interface SecuritySummary {
  totalScanned: number;
  threatsDetected: number;
  quarantinedFiles: number;
  lastScanTime: string;
}

interface StorageHealth {
  healthy: boolean;
  latency?: number;
  error?: string;
  provider: string;
}

export default function UploadImprovementsDashboard() {
  const { user, isAuthenticated } = useAuth();
  const [activeJobs, setActiveJobs] = useState<JobStatus[]>([]);

  // Fetch user jobs
  const { data: jobs = [], refetch: refetchJobs } = useQuery<JobStatus[]>({
    queryKey: ['/api/jobs'],
    enabled: isAuthenticated,
    refetchInterval: 2000, // Poll every 2 seconds for active jobs
  });

  // Fetch storage health (admin only)
  const { data: storageHealth } = useQuery<StorageHealth>({
    queryKey: ['/api/storage/health'],
    enabled: isAuthenticated && user?.role === 'admin',
  });

  // Fetch security quarantine (admin only)
  const { data: quarantineFiles = [] } = useQuery({
    queryKey: ['/api/security/quarantine'],
    enabled: isAuthenticated && user?.role === 'admin',
  });

  useEffect(() => {
    const activeJobsList = jobs.filter(job => 
      job.status === 'pending' || job.status === 'processing'
    );
    setActiveJobs(activeJobsList);
  }, [jobs]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      case 'processing':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'partial':
        return <AlertTriangle className="w-4 h-4 text-orange-500" />;
      default:
        return <Clock className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'partial':
        return 'bg-orange-100 text-orange-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Required</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[#6C757D] mb-4">Please sign in to view upload improvements.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#2C3E50]">Upload System Improvements</h1>
          <p className="text-[#6C757D] mt-2">
            Enhanced photo upload system with security scanning, cloud storage, and bulk operations
          </p>
        </div>

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="storage">Storage</TabsTrigger>
            <TabsTrigger value="jobs">Jobs</TabsTrigger>
            <TabsTrigger value="bulk">Bulk Ops</TabsTrigger>
            <TabsTrigger value="docs">Documentation</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* HEIC Compatibility */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">HEIC Support</CardTitle>
                  <FileText className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">✓ Active</div>
                  <p className="text-xs text-muted-foreground">
                    HEIC, HEIF files now supported with proper validation
                  </p>
                </CardContent>
              </Card>

              {/* Cloud Storage */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Cloud Storage</CardTitle>
                  <Cloud className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {storageHealth?.healthy ? '✓ Healthy' : '⚠ Issues'}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    AWS S3 with local fallback
                    {storageHealth?.latency && ` (${storageHealth.latency}ms)`}
                  </p>
                </CardContent>
              </Card>

              {/* Security Scanning */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Security</CardTitle>
                  <Shield className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">✓ Protected</div>
                  <p className="text-xs text-muted-foreground">
                    Advanced threat detection active
                    {quarantineFiles.length > 0 && ` (${quarantineFiles.length} quarantined)`}
                  </p>
                </CardContent>
              </Card>

              {/* Active Jobs */}
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{activeJobs.length}</div>
                  <p className="text-xs text-muted-foreground">
                    {activeJobs.length === 0 ? 'No active uploads' : 'Processing uploads'}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Feature Improvements */}
            <Card>
              <CardHeader>
                <CardTitle>Implemented Improvements</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <h4 className="font-semibold text-green-600">✓ HEIC Compatibility Enhanced</h4>
                    <ul className="text-sm space-y-1 text-[#6C757D]">
                      <li>• Frontend now accepts HEIC/HEIF files</li>
                      <li>• Enhanced MIME type validation</li>
                      <li>• File extension fallback detection</li>
                    </ul>

                    <h4 className="font-semibold text-green-600">✓ Cloud Storage Integration</h4>
                    <ul className="text-sm space-y-1 text-[#6C757D]">
                      <li>• AWS S3 with automatic failover to local storage</li>
                      <li>• Automated backup system</li>
                      <li>• CDN-ready file serving</li>
                      <li>• Health monitoring</li>
                    </ul>

                    <h4 className="font-semibold text-green-600">✓ Enhanced Security</h4>
                    <ul className="text-sm space-y-1 text-[#6C757D]">
                      <li>• Advanced virus scanning integration</li>
                      <li>• File signature validation</li>
                      <li>• Entropy analysis for threat detection</li>
                      <li>• Automatic quarantine system</li>
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-semibold text-green-600">✓ Enhanced User Experience</h4>
                    <ul className="text-sm space-y-1 text-[#6C757D]">
                      <li>• Drag-and-drop with visual feedback</li>
                      <li>• Real-time upload progress</li>
                      <li>• File preview generation</li>
                      <li>• Better error handling</li>
                    </ul>

                    <h4 className="font-semibold text-green-600">✓ Bulk Operations</h4>
                    <ul className="text-sm space-y-1 text-[#6C757D]">
                      <li>• Batch upload with resume capability</li>
                      <li>• Bulk delete, tag, and move operations</li>
                      <li>• Job queue management</li>
                      <li>• Progress tracking for large operations</li>
                    </ul>

                    <h4 className="font-semibold text-green-600">✓ Resume Capability</h4>
                    <ul className="text-sm space-y-1 text-[#6C757D]">
                      <li>• Interrupted upload recovery</li>
                      <li>• Job state persistence</li>
                      <li>• Retry failed uploads</li>
                      <li>• Network failure resilience</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Scanning System
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 bg-green-50 rounded-lg">
                      <div className="text-2xl font-bold text-green-600">Active</div>
                      <div className="text-sm text-green-700">Threat Detection</div>
                    </div>
                    <div className="text-center p-4 bg-blue-50 rounded-lg">
                      <div className="text-2xl font-bold text-blue-600">{quarantineFiles.length}</div>
                      <div className="text-sm text-blue-700">Quarantined Files</div>
                    </div>
                    <div className="text-center p-4 bg-purple-50 rounded-lg">
                      <div className="text-2xl font-bold text-purple-600">Multi-Layer</div>
                      <div className="text-sm text-purple-700">Protection</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h4 className="font-semibold">Security Features</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <strong>File Validation:</strong>
                        <ul className="mt-1 space-y-1 text-[#6C757D]">
                          <li>• MIME type verification</li>
                          <li>• File signature analysis</li>
                          <li>• Extension validation</li>
                          <li>• Size limit enforcement</li>
                        </ul>
                      </div>
                      <div>
                        <strong>Threat Detection:</strong>
                        <ul className="mt-1 space-y-1 text-[#6C757D]">
                          <li>• Virus scanning integration</li>
                          <li>• Entropy analysis</li>
                          <li>• Polyglot file detection</li>
                          <li>• Steganography detection</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="storage" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <HardDrive className="w-5 h-5" />
                  Storage Management
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {storageHealth && (
                    <div className="p-4 rounded-lg bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold">Storage Health</div>
                          <div className="text-sm text-[#6C757D]">
                            Provider: {storageHealth.healthy ? 'AWS S3' : 'Local Fallback'}
                          </div>
                        </div>
                        <Badge className={storageHealth.healthy ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                          {storageHealth.healthy ? 'Healthy' : 'Issues'}
                        </Badge>
                      </div>
                      {storageHealth.latency && (
                        <div className="mt-2 text-sm">
                          Latency: {storageHealth.latency}ms
                        </div>
                      )}
                      {storageHealth.error && (
                        <div className="mt-2 text-sm text-red-600">
                          Error: {storageHealth.error}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-semibold mb-2">Storage Features</h4>
                      <ul className="text-sm space-y-1 text-[#6C757D]">
                        <li>• Multi-provider support (AWS S3, Local)</li>
                        <li>• Automatic thumbnail generation</li>
                        <li>• Optimized image processing</li>
                        <li>• CDN-ready file serving</li>
                        <li>• Automatic backup system</li>
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-semibold mb-2">Configuration</h4>
                      <ul className="text-sm space-y-1 text-[#6C757D]">
                        <li>• Environment-based provider selection</li>
                        <li>• Configurable storage paths</li>
                        <li>• Custom thumbnail sizes</li>
                        <li>• Quality optimization settings</li>
                        <li>• Health monitoring</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="jobs" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Upload className="w-5 h-5" />
                  Upload Jobs
                </CardTitle>
              </CardHeader>
              <CardContent>
                {jobs.length === 0 ? (
                  <div className="text-center py-8 text-[#6C757D]">
                    No upload jobs found
                  </div>
                ) : (
                  <div className="space-y-4">
                    {jobs.slice(0, 10).map((job) => (
                      <div key={job.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex items-center gap-3">
                          {getStatusIcon(job.status)}
                          <div>
                            <div className="font-medium">Job {job.id.slice(-8)}</div>
                            <div className="text-sm text-[#6C757D]">
                              {job.totalFiles} files • {new Date(job.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge className={getStatusColor(job.status)}>
                            {job.status}
                          </Badge>
                          {(job.status === 'processing' || job.status === 'pending') && job.totalFiles && (
                            <div className="w-32">
                              <Progress 
                                value={((job.completedFiles || 0) / job.totalFiles) * 100} 
                                className="h-2"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="bulk" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Bulk Operations</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3">Available Operations</h4>
                    <div className="space-y-3">
                      <div className="p-3 border rounded-lg">
                        <div className="font-medium">Bulk Upload</div>
                        <div className="text-sm text-[#6C757D]">
                          Upload multiple files with resume capability
                        </div>
                      </div>
                      <div className="p-3 border rounded-lg">
                        <div className="font-medium">Bulk Delete</div>
                        <div className="text-sm text-[#6C757D]">
                          Delete multiple photos at once
                        </div>
                      </div>
                      <div className="p-3 border rounded-lg">
                        <div className="font-medium">Bulk Tagging</div>
                        <div className="text-sm text-[#6C757D]">
                          Add, remove, or replace tags on multiple photos
                        </div>
                      </div>
                      <div className="p-3 border rounded-lg">
                        <div className="font-medium">Bulk Move</div>
                        <div className="text-sm text-[#6C757D]">
                          Move multiple photos between folders
                        </div>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-3">Features</h4>
                    <ul className="text-sm space-y-2 text-[#6C757D]">
                      <li>• Progress tracking for all operations</li>
                      <li>• Resume interrupted uploads</li>
                      <li>• Retry failed operations</li>
                      <li>• Job queue management</li>
                      <li>• Real-time status updates</li>
                      <li>• Error handling and reporting</li>
                      <li>• Cancellation support</li>
                      <li>• Job history tracking</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="docs" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Implementation Documentation</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div>
                    <h4 className="font-semibold mb-3">Environment Configuration</h4>
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="text-sm font-mono space-y-1">
                        <div># AWS S3 Configuration (optional)</div>
                        <div>AWS_ACCESS_KEY_ID=your_access_key</div>
                        <div>AWS_SECRET_ACCESS_KEY=your_secret_key</div>
                        <div>AWS_REGION=us-east-1</div>
                        <div>AWS_S3_BUCKET=your-bucket-name</div>
                        <div></div>
                        <div># If not configured, falls back to local storage</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3">API Endpoints</h4>
                    <div className="space-y-3 text-sm">
                      <div className="border rounded p-3">
                        <div className="font-mono text-blue-600">POST /api/photos/bulk-upload</div>
                        <div className="text-[#6C757D]">Start bulk upload job with multiple files</div>
                      </div>
                      <div className="border rounded p-3">
                        <div className="font-mono text-blue-600">GET /api/jobs/:jobId</div>
                        <div className="text-[#6C757D]">Get status of specific job</div>
                      </div>
                      <div className="border rounded p-3">
                        <div className="font-mono text-blue-600">POST /api/jobs/:jobId/resume</div>
                        <div className="text-[#6C757D]">Resume interrupted upload job</div>
                      </div>
                      <div className="border rounded p-3">
                        <div className="font-mono text-orange-600">GET /api/security/quarantine</div>
                        <div className="text-[#6C757D]">List quarantined files (admin only)</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold mb-3">Security Features</h4>
                    <div className="text-sm space-y-2 text-[#6C757D]">
                      <li>• Multi-layer file validation (MIME, signature, extension)</li>
                      <li>• Virus scanning with ClamAV integration (when available)</li>
                      <li>• Advanced threat detection (entropy analysis, polyglot detection)</li>
                      <li>• Automatic quarantine system for suspicious files</li>
                      <li>• File hash tracking for duplicate detection</li>
                      <li>• Steganography detection for hidden content</li>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}