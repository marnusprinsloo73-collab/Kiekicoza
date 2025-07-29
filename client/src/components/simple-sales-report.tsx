import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, FileText, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SimpleSalesReportProps {
  eventId: number;
  eventName: string;
}

export function SimpleSalesReport({ eventId, eventName }: SimpleSalesReportProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const { toast } = useToast();

  const downloadReport = async () => {
    try {
      setIsDownloading(true);
      
      const response = await fetch(`/api/reports/sales/${eventId}?format=html`);
      if (!response.ok) {
        throw new Error('Failed to generate report');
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
    <Button
      onClick={downloadReport}
      disabled={isDownloading}
      variant="outline"
      size="sm"
      className="flex items-center gap-2"
    >
      {isDownloading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <FileText className="h-4 w-4" />
      )}
      {isDownloading ? 'Generating...' : 'Sales Report'}
    </Button>
  );
}