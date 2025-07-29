import { db } from "./db";
import { eq, and, sql, desc } from "drizzle-orm";
import { 
  photographerSales, 
  photos, 
  events, 
  users, 
  photographerProfiles,
  eventCollaborators
} from "@shared/schema";

interface SalesReportData {
  photographer: {
    id: number;
    name: string;
    email: string;
    businessName?: string;
    businessAddress?: string;
    businessRegistration?: string;
    bankDetails?: {
      accountHolder: string;
      bankName: string;
      accountNumber: string;
      branchCode: string;
    };
  };
  event: {
    id: number;
    name: string;
    date: string;
    location?: string;
    isCollaboration: boolean;
    organizerName?: string;
  };
  reportDetails: {
    reportDate: string;
    reportPeriod: string;
    reportNumber: string;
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
  platformInfo: {
    name: string;
    website: string;
    supportEmail: string;
    terms: string;
  };
}

export class ReportGenerator {
  private static readonly COMMISSION_RATE = 0.10; // 10% platform fee
  private static readonly PHOTOGRAPHER_SHARE = 0.90; // 90% to photographer

  static async generateSalesReport(photographerId: number, eventId: number): Promise<SalesReportData> {
    // Get photographer details and profile
    const photographer = await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        businessName: photographerProfiles.businessName,
        businessAddress: photographerProfiles.businessAddress,
        businessType: photographerProfiles.businessType,
        businessRegistration: photographerProfiles.businessRegistration,
        bankAccountName: photographerProfiles.bankAccountName,
        bankName: photographerProfiles.bankName,
        bankAccountNumber: photographerProfiles.bankAccountNumber,
        bankBranchCode: photographerProfiles.bankBranchCode,
      })
      .from(users)
      .leftJoin(photographerProfiles, eq(users.id, photographerProfiles.userId))
      .where(eq(users.id, photographerId))
      .limit(1);

    if (!photographer[0]) {
      throw new Error('Photographer not found');
    }

    // Get event details and check if it's a collaboration
    const eventData = await db
      .select({
        id: events.id,
        name: events.name,
        startDate: events.startDate,
        location: events.location,
        organizerId: events.organizerId,
        organizerName: sql<string>`CONCAT(${users.firstName}, ' ', ${users.lastName})`,
      })
      .from(events)
      .leftJoin(users, eq(events.organizerId, users.id))
      .where(eq(events.id, eventId))
      .limit(1);

    if (!eventData[0]) {
      throw new Error('Event not found');
    }

    // Check if this is a collaboration event
    const isCollaboration = eventData[0].organizerId !== photographerId;
    let collaborationInfo = null;
    
    if (isCollaboration) {
      collaborationInfo = await db
        .select()
        .from(eventCollaborators)
        .where(
          and(
            eq(eventCollaborators.eventId, eventId),
            eq(eventCollaborators.photographerId, photographerId)
          )
        )
        .limit(1);

      if (!collaborationInfo[0]) {
        throw new Error('Photographer is not a collaborator on this event');
      }
    }

    // Get photographer's sales for this event
    const salesData = await db
      .select({
        saleId: photographerSales.id,
        photoId: photographerSales.photoId,
        saleAmount: photographerSales.saleAmount,
        createdAt: photographerSales.createdAt,
        photoTitle: photos.title,
        photoPrice: photos.price,
        orderId: photographerSales.orderId,
      })
      .from(photographerSales)
      .innerJoin(photos, eq(photographerSales.photoId, photos.id))
      .where(
        and(
          eq(photographerSales.photographerId, photographerId),
          eq(photos.eventId, eventId)
        )
      )
      .orderBy(desc(photographerSales.createdAt));

    // Get total photos uploaded by photographer for this event
    const totalPhotosData = await db
      .select({
        totalPhotos: sql<number>`COUNT(${photos.id})`,
      })
      .from(photos)
      .where(
        and(
          eq(photos.uploaderId, photographerId),
          eq(photos.eventId, eventId)
        )
      );

    // Calculate sales summary
    const totalRevenue = salesData.reduce((sum, sale) => sum + parseFloat(sale.photoPrice), 0);
    const photographerShare = totalRevenue * this.PHOTOGRAPHER_SHARE;
    const platformFee = totalRevenue * this.COMMISSION_RATE;

    // Group sales by price point
    const priceGroups = salesData.reduce((groups, sale) => {
      const price = parseFloat(sale.photoPrice);
      if (!groups[price]) {
        groups[price] = {
          pricePoint: price,
          quantity: 0,
          subtotal: 0,
          photographerEarnings: 0,
          platformFee: 0,
        };
      }
      groups[price].quantity += 1;
      groups[price].subtotal += price;
      groups[price].photographerEarnings += price * this.PHOTOGRAPHER_SHARE;
      groups[price].platformFee += price * this.COMMISSION_RATE;
      return groups;
    }, {} as Record<number, any>);

    const salesBreakdown = Object.values(priceGroups).sort((a: any, b: any) => b.pricePoint - a.pricePoint);

    // Format individual sales
    const individualSales = salesData.map(sale => ({
      photoId: sale.photoId,
      photoTitle: sale.photoTitle || `Photo ${sale.photoId}`,
      saleDate: sale.createdAt ? sale.createdAt.toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      price: parseFloat(sale.photoPrice),
      photographerEarnings: parseFloat(sale.photoPrice) * this.PHOTOGRAPHER_SHARE,
      platformFee: parseFloat(sale.photoPrice) * this.COMMISSION_RATE,
      orderId: parseInt(sale.orderId) || 0,
    }));

    // Generate report number
    const reportNumber = `KRP-${eventId}-${photographerId}-${Date.now()}`;

    return {
      photographer: {
        id: photographer[0].id,
        name: `${photographer[0].firstName || ''} ${photographer[0].lastName || ''}`.trim(),
        email: photographer[0].email,
        businessName: photographer[0].businessName || undefined,
        businessAddress: photographer[0].businessAddress || undefined,
        businessRegistration: photographer[0].businessRegistration || undefined,
        bankDetails: photographer[0].bankAccountName ? {
          accountHolder: photographer[0].bankAccountName,
          bankName: photographer[0].bankName || '',
          accountNumber: photographer[0].bankAccountNumber || '',
          branchCode: photographer[0].bankBranchCode || '',
        } : undefined,
      },
      event: {
        id: eventData[0].id,
        name: eventData[0].name,
        date: eventData[0].startDate.toISOString().split('T')[0],
        location: eventData[0].location || undefined,
        isCollaboration,
        organizerName: isCollaboration ? eventData[0].organizerName || undefined : undefined,
      },
      reportDetails: {
        reportDate: new Date().toISOString().split('T')[0],
        reportPeriod: `Event: ${eventData[0].name}`,
        reportNumber,
      },
      salesSummary: {
        totalPhotos: totalPhotosData[0]?.totalPhotos || 0,
        totalSold: salesData.length,
        totalRevenue,
        photographerShare,
        platformFee,
        commissionRate: this.COMMISSION_RATE,
      },
      salesBreakdown,
      individualSales,
      platformInfo: {
        name: 'Kieki Photo Marketplace',
        website: 'https://kieki.co.za',
        supportEmail: 'info@kieki.co.za',
        terms: 'Terms and conditions apply. Commission rate: 10% platform fee, 90% photographer share.',
      },
    };
  }

  static generatePDFHTML(reportData: SalesReportData): string {
    const formatCurrency = (amount: number) => `R${amount.toFixed(2)}`;
    const formatDate = (dateStr: string) => new Date(dateStr).toLocaleDateString('en-ZA');

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Sales Report - ${reportData.event.name}</title>
    <style>
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 20px;
        }
        .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 3px solid #f97316;
            padding-bottom: 20px;
            margin-bottom: 30px;
        }
        .logo {
            font-size: 28px;
            font-weight: bold;
            color: #1e3a8a;
        }
        .logo-accent {
            color: #f97316;
        }
        .report-info {
            text-align: right;
            font-size: 14px;
            color: #666;
        }
        .section {
            margin-bottom: 30px;
        }
        .section-title {
            background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
            color: white;
            padding: 12px 20px;
            margin: 0 -20px 15px -20px;
            font-size: 18px;
            font-weight: bold;
        }
        .info-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 20px;
            margin-bottom: 20px;
        }
        .info-box {
            background: #f8f9fa;
            padding: 15px;
            border-radius: 8px;
            border-left: 4px solid #f97316;
        }
        .info-box h4 {
            margin: 0 0 10px 0;
            color: #1e3a8a;
            font-size: 16px;
        }
        .info-box p {
            margin: 5px 0;
            font-size: 14px;
        }
        .summary-cards {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
            gap: 15px;
            margin-bottom: 20px;
        }
        .summary-card {
            background: white;
            border: 2px solid #e5e7eb;
            border-radius: 8px;
            padding: 15px;
            text-align: center;
        }
        .summary-card.highlight {
            border-color: #f97316;
            background: linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%);
        }
        .summary-card h4 {
            margin: 0 0 5px 0;
            font-size: 14px;
            color: #666;
            font-weight: normal;
        }
        .summary-card .value {
            font-size: 24px;
            font-weight: bold;
            color: #1e3a8a;
        }
        .summary-card.highlight .value {
            color: #f97316;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 15px;
            background: white;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        th {
            background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%);
            color: white;
            padding: 12px;
            text-align: left;
            font-weight: bold;
        }
        td {
            padding: 12px;
            border-bottom: 1px solid #e5e7eb;
        }
        tr:hover {
            background: #f8f9fa;
        }
        .text-right {
            text-align: right;
        }
        .text-center {
            text-align: center;
        }
        .currency {
            font-weight: bold;
            color: #059669;
        }
        .platform-fee {
            color: #dc2626;
        }
        .footer {
            margin-top: 40px;
            padding-top: 20px;
            border-top: 2px solid #e5e7eb;
            font-size: 12px;
            color: #666;
            text-align: center;
        }
        .collaboration-notice {
            background: #dbeafe;
            border: 1px solid #3b82f6;
            border-radius: 8px;
            padding: 12px;
            margin-bottom: 20px;
            color: #1e40af;
        }
        @media print {
            body { padding: 0; }
            .section-title { margin: 0 0 15px 0; }
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo">
            <span class="logo-accent">Kieki</span> Photo Marketplace
        </div>
        <div class="report-info">
            <strong>SALES REPORT</strong><br>
            Report #: ${reportData.reportDetails.reportNumber}<br>
            Generated: ${formatDate(reportData.reportDetails.reportDate)}
        </div>
    </div>

    ${reportData.event.isCollaboration ? `
    <div class="collaboration-notice">
        <strong>📸 Collaboration Event Report</strong><br>
        This report shows your individual sales for a collaboration event organized by ${reportData.event.organizerName}.
        Only sales from photos you uploaded are included in this report.
    </div>
    ` : ''}

    <div class="section">
        <div class="section-title">📋 Report Information</div>
        <div class="info-grid">
            <div class="info-box">
                <h4>Event Details</h4>
                <p><strong>Event:</strong> ${reportData.event.name}</p>
                <p><strong>Date:</strong> ${formatDate(reportData.event.date)}</p>
                ${reportData.event.location ? `<p><strong>Location:</strong> ${reportData.event.location}</p>` : ''}
                <p><strong>Report Period:</strong> ${reportData.reportDetails.reportPeriod}</p>
            </div>
            <div class="info-box">
                <h4>Photographer Details</h4>
                <p><strong>Name:</strong> ${reportData.photographer.name}</p>
                <p><strong>Email:</strong> ${reportData.photographer.email}</p>
                ${reportData.photographer.businessName ? `<p><strong>Business:</strong> ${reportData.photographer.businessName}</p>` : ''}
                ${reportData.photographer.taxNumber ? `<p><strong>Tax Number:</strong> ${reportData.photographer.taxNumber}</p>` : ''}
            </div>
        </div>
    </div>

    <div class="section">
        <div class="section-title">📊 Sales Summary</div>
        <div class="summary-cards">
            <div class="summary-card">
                <h4>Photos Uploaded</h4>
                <div class="value">${reportData.salesSummary.totalPhotos}</div>
            </div>
            <div class="summary-card">
                <h4>Photos Sold</h4>
                <div class="value">${reportData.salesSummary.totalSold}</div>
            </div>
            <div class="summary-card">
                <h4>Total Revenue</h4>
                <div class="value">${formatCurrency(reportData.salesSummary.totalRevenue)}</div>
            </div>
            <div class="summary-card highlight">
                <h4>Your Earnings (90%)</h4>
                <div class="value">${formatCurrency(reportData.salesSummary.photographerShare)}</div>
            </div>
            <div class="summary-card">
                <h4>Platform Fee (10%)</h4>
                <div class="value">${formatCurrency(reportData.salesSummary.platformFee)}</div>
            </div>
            <div class="summary-card">
                <h4>Conversion Rate</h4>
                <div class="value">${((reportData.salesSummary.totalSold / reportData.salesSummary.totalPhotos) * 100 || 0).toFixed(1)}%</div>
            </div>
        </div>
    </div>

    ${reportData.salesBreakdown.length > 0 ? `
    <div class="section">
        <div class="section-title">💰 Sales Breakdown by Price Point</div>
        <table>
            <thead>
                <tr>
                    <th>Price Point</th>
                    <th class="text-center">Quantity Sold</th>
                    <th class="text-right">Subtotal</th>
                    <th class="text-right">Your Earnings</th>
                    <th class="text-right">Platform Fee</th>
                </tr>
            </thead>
            <tbody>
                ${reportData.salesBreakdown.map(breakdown => `
                <tr>
                    <td class="currency">${formatCurrency(breakdown.pricePoint)}</td>
                    <td class="text-center">${breakdown.quantity}</td>
                    <td class="text-right currency">${formatCurrency(breakdown.subtotal)}</td>
                    <td class="text-right currency">${formatCurrency(breakdown.photographerEarnings)}</td>
                    <td class="text-right platform-fee">${formatCurrency(breakdown.platformFee)}</td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    </div>
    ` : ''}

    ${reportData.individualSales.length > 0 ? `
    <div class="section">
        <div class="section-title">📋 Individual Sales Details</div>
        <table>
            <thead>
                <tr>
                    <th>Sale Date</th>
                    <th>Photo Title</th>
                    <th class="text-right">Sale Price</th>
                    <th class="text-right">Your Earnings</th>
                    <th class="text-right">Platform Fee</th>
                    <th class="text-center">Order ID</th>
                </tr>
            </thead>
            <tbody>
                ${reportData.individualSales.map(sale => `
                <tr>
                    <td>${formatDate(sale.saleDate)}</td>
                    <td>${sale.photoTitle}</td>
                    <td class="text-right currency">${formatCurrency(sale.price)}</td>
                    <td class="text-right currency">${formatCurrency(sale.photographerEarnings)}</td>
                    <td class="text-right platform-fee">${formatCurrency(sale.platformFee)}</td>
                    <td class="text-center">#${sale.orderId}</td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    </div>
    ` : `
    <div class="section">
        <div class="section-title">📋 Individual Sales Details</div>
        <div style="text-align: center; padding: 40px; color: #666;">
            <p>No sales recorded for this event yet.</p>
            <p>Sales data will appear here once customers purchase your photos.</p>
        </div>
    </div>
    `}

    ${reportData.photographer.bankDetails ? `
    <div class="section">
        <div class="section-title">🏦 Payment Information</div>
        <div class="info-box">
            <h4>Bank Details on File</h4>
            <p><strong>Account Holder:</strong> ${reportData.photographer.bankDetails.accountHolder}</p>
            <p><strong>Bank:</strong> ${reportData.photographer.bankDetails.bankName}</p>
            <p><strong>Account Number:</strong> ${'*'.repeat(Math.max(0, reportData.photographer.bankDetails.accountNumber.length - 4)) + reportData.photographer.bankDetails.accountNumber.slice(-4)}</p>
            <p><strong>Branch Code:</strong> ${reportData.photographer.bankDetails.branchCode}</p>
            <p style="font-size: 12px; color: #666; margin-top: 10px;">
                Earnings will be transferred to this account according to our payment schedule.
            </p>
        </div>
    </div>
    ` : ''}

    <div class="footer">
        <p><strong>${reportData.platformInfo.name}</strong> | ${reportData.platformInfo.website}</p>
        <p>Support: ${reportData.platformInfo.supportEmail}</p>
        <p>${reportData.platformInfo.terms}</p>
        <p style="margin-top: 15px; font-size: 11px;">
            This report was generated on ${formatDate(reportData.reportDetails.reportDate)} and reflects sales data up to this date.
            All amounts are in South African Rand (ZAR). ${reportData.event.isCollaboration ? 'This is a collaboration event report showing only your individual contributions.' : ''}
        </p>
    </div>
</body>
</html>`;
  }
}