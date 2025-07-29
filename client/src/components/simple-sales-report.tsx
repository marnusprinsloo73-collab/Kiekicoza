import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, FileText, Loader2, ScrollText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SimpleSalesReportProps {
  eventId: number;
  eventName: string;
}

export function SimpleSalesReport({ eventId, eventName }: SimpleSalesReportProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const { toast } = useToast();

  // Debug log to see if component is rendering
  console.log('🔵 SimpleSalesReport rendering for event:', eventId, eventName);
  console.log('🔵 Props received:', { eventId, eventName, typeOfEventId: typeof eventId });
  
  // Don't render if missing required props
  if (!eventId || !eventName) {
    console.warn('🔴 SimpleSalesReport: Missing required props', { eventId, eventName });
    return null;
  }

  const downloadReport = async () => {
    try {
      setIsDownloading(true);
      
      console.log('Fetching sales report for event:', eventId);
      const response = await fetch(`/api/reports/sales/${eventId}?format=html`);
      console.log('Sales report response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Sales report error:', errorText);
        throw new Error(`Failed to generate report: ${response.status} ${errorText}`);
      }

      const htmlContent = await response.text();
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
        title: "Report Downloaded",
        description: `Sales report for ${eventName} has been downloaded. You can print this as a PDF if needed.`,
      });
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

  return (
    <div data-testid="sales-report-button" style={{ border: '2px solid red', padding: '2px' }}>
      <Button
        onClick={downloadReport}
        disabled={isDownloading}
        variant="outline"
        size="sm"
        className="p-2 flex-shrink-0 border-blue-500 hover:bg-blue-50"
        title="Download Sales Report"
        style={{ backgroundColor: isDownloading ? '#f0f8ff' : 'yellow' }}
      >
        {isDownloading ? (
          <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
        ) : (
          <ScrollText className="h-4 w-4 text-red-500" />
        )}
        <span className="ml-1 text-xs text-red-500">REPORT</span>
      </Button>
    </div>
  );
}