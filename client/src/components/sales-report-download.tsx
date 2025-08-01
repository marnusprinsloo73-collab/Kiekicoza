import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Download, 
  FileText, 
  TrendingUp, 
  DollarSign, 
  Image,
  Users,
  Calendar,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useCurrency } from '@/hooks/use-currency';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface SalesReportProps {
  eventId: number;
  eventName: string;
  eventDate: string;
  isCollaboration?: boolean;
  organizerName?: string;
}

interface ReportData {
  photographer: {
    id: number;
    name: string;
    email: string;
    businessName?: string;
  };
  event: {
    id: number;
    name: string;
    date: string;
    location?: string;
    isCollaboration: boolean;
    organizerName?: string;
  };
  salesSummary: {
    totalPhotos: number;
    totalSold: number;
    totalRevenue: number;
    photographerShare: number;
    platformFee: number;
    commissionRate: number;
  };
  salesBreakdown: Array<{
    pricePoint: number;
    quantity: number;
    subtotal: number;
    photographerEarnings: number;
    platformFee: number;
  }>;
  individualSales: Array<{
    photoId: number;
    photoTitle: string;
    saleDate: string;
    price: number;
    photographerEarnings: number;
    platformFee: number;
    orderId: number;
  }>;
}

export function SalesReportDownload({ 
  eventId, 
  eventName, 
  eventDate, 
  isCollaboration = false, 
  organizerName 
}: SalesReportProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const { toast } = useToast();
  const { formatPrice } = useCurrency();

  // Fetch report data preview
  const { data: reportPreview, isLoading } = useQuery({
    queryKey: ['sales-report-preview', eventId],
    queryFn: async () => {
      const response = await fetch(`/api/reports/sales/${eventId}`);
      if (!response.ok) {
        throw new Error('Failed to fetch report data');
      }
      const result = await response.json();
      return result.reportData as ReportData;
    },
  });

  const downloadReport = async (format: 'html' | 'pdf') => {
    try {
      setIsDownloading(true);
      
      const response = await fetch(`/api/reports/sales/${eventId}?format=html`);
      if (!response.ok) {
        throw new Error('Failed to generate report');
      }

      const htmlContent = await response.text();

      if (format === 'html') {
        // For HTML, create a blob and download directly
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sales-report-${eventName.replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        toast({
          title: "HTML Report Downloaded",
          description: `Sales report for ${eventName} has been downloaded as HTML.`,
        });
      } else {
        // Generate PDF using html2canvas and jsPDF
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlContent;
        tempDiv.style.cssText = `
          position: absolute;
          left: -9999px;
          top: -9999px;
          width: 210mm;
          background: white;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          padding: 20px;
          box-sizing: border-box;
        `;
        document.body.appendChild(tempDiv);

        try {
          // Convert the HTML to canvas
          const canvas = await html2canvas(tempDiv, {
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#ffffff',
            width: 794, // A4 width in pixels at 96 DPI
            height: 1123, // A4 height in pixels at 96 DPI
          });

          // Create PDF
          const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
          });

          const imgData = canvas.toDataURL('image/png');
          const imgWidth = 210; // A4 width in mm
          const pageHeight = 295; // A4 height in mm
          const imgHeight = (canvas.height * imgWidth) / canvas.width;
          let heightLeft = imgHeight;

          let position = 0;

          // Add first page
          pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;

          // Add additional pages if needed
          while (heightLeft >= 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
          }

          // Download the PDF
          const fileName = `sales-report-${eventName.replace(/[^a-zA-Z0-9]/g, '-')}-${Date.now()}.pdf`;
          pdf.save(fileName);

          toast({
            title: "PDF Downloaded",
            description: `Sales report for ${eventName} has been downloaded as PDF.`,
          });
        } finally {
          // Clean up the temporary div
          document.body.removeChild(tempDiv);
        }
      }
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "Failed to download the sales report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const openReportPreview = async () => {
    try {
      const response = await fetch(`/api/reports/sales/${eventId}?format=html`);
      if (!response.ok) {
        throw new Error('Failed to generate report');
      }
      
      const htmlContent = await response.text();
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        newWindow.document.write(htmlContent);
        newWindow.document.close();
      }
    } catch (error) {
      console.error('Preview error:', error);
      toast({
        title: "Preview Failed",
        description: "Failed to open report preview. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-[#F39C12]" />
            <span className="ml-2 text-[#6C757D]">Loading report data...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!reportPreview) {
    return null;
  }

  const hasRevenue = reportPreview.salesSummary.totalRevenue > 0;
  const conversionRate = reportPreview.salesSummary.totalPhotos > 0 
    ? (reportPreview.salesSummary.totalSold / reportPreview.salesSummary.totalPhotos * 100)
    : 0;

  return (
    <Card className="border-l-4 border-l-[#F39C12]">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-[#2C3E50]">
              <FileText className="h-5 w-5" />
              Sales Report
            </CardTitle>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="outline" className="text-xs">
                <Calendar className="h-3 w-3 mr-1" />
                {new Date(eventDate).toLocaleDateString()}
              </Badge>
              {isCollaboration && (
                <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700">
                  <Users className="h-3 w-3 mr-1" />
                  Collaboration with {organizerName}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={openReportPreview}
              className="flex items-center gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              Preview
            </Button>
            <Button
              onClick={() => downloadReport('html')}
              disabled={isDownloading}
              className="flex items-center gap-2 bg-[#F39C12] hover:bg-[#F39C12]/90"
              size="sm"
            >
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              Download Report
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-center mb-1">
              <Image className="h-4 w-4 text-gray-600" />
            </div>
            <div className="text-lg font-bold text-[#2C3E50]">
              {reportPreview.salesSummary.totalPhotos}
            </div>
            <div className="text-xs text-gray-600">Photos Uploaded</div>
          </div>
          
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-center mb-1">
              <TrendingUp className="h-4 w-4 text-green-600" />
            </div>
            <div className="text-lg font-bold text-[#2C3E50]">
              {reportPreview.salesSummary.totalSold}
            </div>
            <div className="text-xs text-gray-600">Photos Sold</div>
          </div>
          
          <div className="text-center p-3 bg-orange-50 rounded-lg">
            <div className="flex items-center justify-center mb-1">
              <DollarSign className="h-4 w-4 text-[#F39C12]" />
            </div>
            <div className="text-lg font-bold text-[#F39C12]">
              {formatPrice(reportPreview.salesSummary.photographerShare)}
            </div>
            <div className="text-xs text-gray-600">Your Earnings</div>
          </div>
          
          <div className="text-center p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-center mb-1">
              <TrendingUp className="h-4 w-4 text-gray-600" />
            </div>
            <div className="text-lg font-bold text-[#2C3E50]">
              {conversionRate.toFixed(1)}%
            </div>
            <div className="text-xs text-gray-600">Conversion Rate</div>
          </div>
        </div>

        {hasRevenue ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="h-4 w-4 text-green-600" />
              <span className="font-medium text-green-800">Revenue Summary</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-green-700">Total Revenue:</span>
                <div className="font-bold text-green-800">
                  {formatPrice(reportPreview.salesSummary.totalRevenue)}
                </div>
              </div>
              <div>
                <span className="text-green-700">Your Share (90%):</span>
                <div className="font-bold text-green-800">
                  {formatPrice(reportPreview.salesSummary.photographerShare)}
                </div>
              </div>
              <div>
                <span className="text-green-700">Platform Fee (10%):</span>
                <div className="font-bold text-green-800">
                  {formatPrice(reportPreview.salesSummary.platformFee)}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 text-center">
            <div className="text-gray-600 mb-2">No sales recorded yet for this event</div>
            <div className="text-sm text-gray-500">
              The report will show detailed sales data once customers purchase your photos.
            </div>
          </div>
        )}

        <div className="mt-4 text-xs text-gray-500 space-y-1">
          <div>• Report includes all sales from photos you uploaded to this event</div>
          <div>• Commission rate: 10% platform fee, 90% photographer share</div>
          {isCollaboration && (
            <div>• This collaboration report only shows your individual contributions</div>
          )}
          <div>• Download includes detailed breakdown, payment info, and individual sale records</div>
        </div>
      </CardContent>
    </Card>
  );
}