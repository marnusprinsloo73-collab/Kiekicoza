import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Download, Package, CheckCircle, ArrowLeft, File, Image, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/use-currency";
import type { PhotoDownload as DownloadType, Photo, PhotoOrder as Order } from "@shared/schema";

interface DownloadData {
  order: Order;
  downloads: (DownloadType & { photo: Photo })[];
}

export default function Downloads() {
  const [location] = useLocation();
  const [orderId, setOrderId] = useState<string>("");
  const [downloadProgress, setDownloadProgress] = useState<Record<number, number>>({});
  const [waitTime, setWaitTime] = useState<number>(0);
  const [isPolling, setIsPolling] = useState<boolean>(false);
  const { toast } = useToast();
  const { formatPrice } = useCurrency();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get("orderId");
    if (orderIdParam) {
      setOrderId(orderIdParam);
    }
  }, [location]);

  const { data: downloadData, isLoading, refetch } = useQuery<DownloadData>({
    queryKey: [`/api/orders/${orderId}/downloads`],
    enabled: !!orderId,
    refetchInterval: (data) => (!data && orderId && isPolling) ? 3000 : false, // Poll every 3 seconds when processing
  });

  // Start polling when orderId is available but no download data yet
  useEffect(() => {
    if (orderId && !downloadData && !isLoading) {
      setIsPolling(true);
      setWaitTime(0);
    } else if (downloadData) {
      setIsPolling(false);
    }
  }, [orderId, downloadData, isLoading]);

  // Track wait time
  useEffect(() => {
    if (!isPolling) return;
    
    const interval = setInterval(() => {
      setWaitTime(prev => prev + 1);
    }, 1000);
    
    return () => clearInterval(interval);
  }, [isPolling]);

  // Stop polling after 2 minutes to prevent indefinite polling
  useEffect(() => {
    if (waitTime >= 120) {
      setIsPolling(false);
      toast({
        title: "Processing Taking Longer Than Expected",
        description: "Please contact support if your order doesn't appear soon.",
        variant: "destructive",
      });
    }
  }, [waitTime, toast]);

  const handleDownloadPhoto = async (download: DownloadType & { photo: Photo }) => {
    try {
      setDownloadProgress(prev => ({ ...prev, [download.id]: 0 }));

      const response = await fetch(`/api/downloads/${downloadData?.order.id}/${download.photoId}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Download failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `${download.photo?.title || 'photo'}.jpg`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      setDownloadProgress(prev => ({ ...prev, [download.id]: 100 }));
      
      toast({
        title: "Download Complete",
        description: `${download.photo?.title || 'Photo'} has been downloaded successfully.`,
      });

      // Remove progress after a delay
      setTimeout(() => {
        setDownloadProgress(prev => {
          const newProgress = { ...prev };
          delete newProgress[download.id];
          return newProgress;
        });
      }, 2000);

    } catch (error) {
      console.error("Download error:", error);
      toast({
        title: "Download Failed",
        description: error instanceof Error ? error.message : "Failed to download photo",
        variant: "destructive",
      });
    }
  };

  const handleDownloadAll = async () => {
    if (!downloadData?.downloads) return;

    toast({
      title: "Starting Downloads",
      description: `Downloading ${downloadData.downloads.length} photos...`,
    });

    for (const download of downloadData.downloads) {
      await handleDownloadPhoto(download);
      // Add small delay between downloads
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#E74C3C] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#6C757D]">Loading your downloads...</p>
        </div>
      </div>
    );
  }

  if (!downloadData) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] flex items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-center text-[#2C3E50]">
              {orderId ? "Processing Your Order" : "Order Not Found"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center">
            {orderId ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 justify-center mb-6">
                  <Clock className="w-5 h-5 text-blue-500 animate-pulse" />
                  <p className="text-lg font-medium text-[#2C3E50]">
                    Processing payment... {Math.floor(waitTime / 60)}:{(waitTime % 60).toString().padStart(2, '0')}
                  </p>
                </div>
                
                <div className="space-y-3">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-500 h-2 rounded-full transition-all duration-1000 animate-pulse"
                      style={{ width: `${Math.min((waitTime / 30) * 100, 100)}%` }}
                    ></div>
                  </div>
                  
                  <div className="text-center space-y-2">
                    <p className="text-base font-medium text-[#2C3E50]">
                      {waitTime < 10 ? "🔐 Confirming payment with PayFast" :
                       waitTime < 20 ? "⚙️ Processing your order" :
                       waitTime < 30 ? "📦 Preparing your downloads" :
                       waitTime < 60 ? "🎯 Almost ready" :
                       "⏳ Please wait while we finalize your order"}
                    </p>
                    <p className="text-sm text-[#6C757D]">
                      {waitTime < 15 ? "This usually takes just a few moments..." :
                       waitTime < 45 ? "We're processing your payment securely." :
                       "Thank you for your patience."}
                    </p>
                  </div>
                </div>
                
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Order ID</p>
                  <p className="font-mono text-sm font-medium">{orderId}</p>
                </div>
                
                <div className="flex gap-2">
                  <Button 
                    onClick={() => refetch()} 
                    variant="outline"
                    className="flex-1"
                  >
                    Check Status
                  </Button>
                  <Button 
                    onClick={() => window.location.reload()} 
                    className="flex-1 bg-[#E74C3C] hover:bg-[#C0392B]"
                  >
                    Refresh Page
                  </Button>
                </div>
                
                {waitTime > 60 && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Clock className="w-4 h-4 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-blue-900 mb-1">
                          Taking a bit longer than usual?
                        </p>
                        <p className="text-sm text-blue-800">
                          This can happen during peak times or while our payment provider processes your transaction. 
                          Your payment is completely safe and we're working on completing your order.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-[#6C757D] mb-4">
                  We couldn't find the order you're looking for.
                </p>
                <Button asChild className="bg-[#E74C3C] hover:bg-[#C0392B]">
                  <Link href="/events">Browse Events</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] py-8">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-4">
            <Button asChild variant="outline" size="sm">
              <Link href="/events">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Events
              </Link>
            </Button>
          </div>
          
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <CardTitle className="text-2xl text-[#2C3E50]">
                    Download Your Photos
                  </CardTitle>
                  <p className="text-[#6C757D]">
                    Your purchase is complete! Download your high-quality photos below.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Order ID</p>
                  <p className="font-mono text-sm font-medium">{downloadData.order.id}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Total Amount</p>
                  <p className="font-medium">{formatPrice(parseFloat(downloadData.order.total))}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded-lg">
                  <p className="text-sm text-gray-500">Photos</p>
                  <p className="font-medium">{downloadData.downloads.length} items</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Download Actions */}
        <div className="mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
                <div className="flex items-center gap-3">
                  <Package className="w-5 h-5 text-[#E74C3C]" />
                  <div>
                    <h3 className="font-semibold text-[#2C3E50]">Bulk Download</h3>
                    <p className="text-sm text-[#6C757D]">Download all photos at once</p>
                  </div>
                </div>
                <Button 
                  onClick={handleDownloadAll}
                  className="bg-[#E74C3C] hover:bg-[#C0392B]"
                  disabled={downloadData.downloads.length === 0}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download All ({downloadData.downloads.length})
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Individual Downloads */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-[#2C3E50] mb-4">Individual Downloads</h3>
          
          {downloadData.downloads.map((download) => (
            <Card key={download.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-4">
                  {/* Photo Preview */}
                  <div className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    {download.photo?.thumbnailUrl ? (
                      <img
                        src={download.photo.thumbnailUrl}
                        alt={download.photo.title || 'Photo'}
                        className="w-full h-full object-cover rounded-lg"
                      />
                    ) : (
                      <Image className="w-8 h-8 text-gray-400" />
                    )}
                  </div>

                  {/* Photo Details */}
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-[#2C3E50] truncate">
                      {download.photo?.title || `Photo ${download.photoId}`}
                    </h4>
                    <div className="flex items-center gap-4 mt-1">
                      <span className="text-sm text-[#6C757D]">
                        High Resolution
                      </span>
                      <Badge variant="secondary">
                        JPEG
                      </Badge>
                      {download.maxDownloads && (
                        <span className="text-xs text-[#6C757D]">
                          {download.maxDownloads - download.downloadCount} downloads left
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Download Progress */}
                  {downloadProgress[download.id] !== undefined && (
                    <div className="w-32">
                      <Progress value={downloadProgress[download.id]} className="h-2" />
                      <p className="text-xs text-center mt-1 text-[#6C757D]">
                        {downloadProgress[download.id]}%
                      </p>
                    </div>
                  )}

                  {/* Download Button */}
                  <Button
                    onClick={() => handleDownloadPhoto(download)}
                    variant="outline"
                    size="sm"
                    disabled={downloadProgress[download.id] !== undefined}
                    className="flex-shrink-0"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {downloadData.downloads.length === 0 && (
            <Card>
              <CardContent className="p-8 text-center">
                <File className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="font-medium text-[#2C3E50] mb-2">No Downloads Available</h3>
                <p className="text-[#6C757D]">
                  There are no photos available for download in this order.
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Important Notes */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="text-lg text-[#2C3E50]">Important Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#6C757D]">
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>Download links are valid for 30 days from the date of purchase.</p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>Photos are provided in their original high-resolution format.</p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>Each photo can be downloaded up to 5 times before the link expires.</p>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-[#E74C3C] rounded-full mt-2 flex-shrink-0"></div>
              <p>For technical support, please contact our customer service team.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}