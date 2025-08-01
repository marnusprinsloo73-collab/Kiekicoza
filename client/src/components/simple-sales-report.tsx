import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Download, FileText, Loader2, ScrollText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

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
      
      // Create a temporary div to render the HTML content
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
    <div data-testid="sales-report-button">
      <Button
        onClick={downloadReport}
        disabled={isDownloading}
        variant="outline"
        size="sm"
        className="p-2 flex-shrink-0 border-[#F39C12] hover:bg-[#F39C12]/10 bg-white"
        title="Download PDF Report"
      >
        {isDownloading ? (
          <Loader2 className="h-4 w-4 animate-spin text-[#F39C12]" />
        ) : (
          <ScrollText className="h-4 w-4 text-[#F39C12]" />
        )}
        <span className="ml-1 text-xs text-[#F39C12] font-medium">PDF</span>
      </Button>
    </div>
  );
}