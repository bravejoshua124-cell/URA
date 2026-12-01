import * as XLSX from 'xlsx';
import { MonthlySalesPurchaseRecord, SalesPurchaseAnalysisSummary, TaxpayerProfile } from '../types/salesPurchaseTypes';

export function exportSalesPurchaseToExcel(
  records: MonthlySalesPurchaseRecord[],
  summary: SalesPurchaseAnalysisSummary,
  profile: TaxpayerProfile
) {
  // 1. Prepare Taxpayer Info Header Rows
  const rows: (string | number | null)[][] = [
    ['UGANDA REVENUE AUTHORITY - DOMESTIC TAXES DEPARTMENT'],
    ['VALUE ADDED TAX ACT (CAP 349) • SALES AND PURCHASES AUDIT RECONCILIATION SCHEDULE'],
    [''],
    ['Taxpayer Name:', profile.taxpayerName, '', 'TIN:', profile.taxpayerTin],
    ['VAT Reg. Number:', profile.vatRegNumber, '', 'Tax Station:', profile.taxStation],
    ['Financial Year:', profile.financialYear, '', 'Sector:', profile.sector],
    ['Audit Date:', new Date().toLocaleDateString('en-GB'), '', 'Currency:', 'UGX'],
    [''],
    [
      'Tax Period',
      'Sales per EFRIS (UGX)',
      'Sales per Return (UGX)',
      'Sales Variance (UGX)',
      'Standard Rated Sales (18%)',
      'Zero-Rated Sales (0%)',
      'Exempt Sales',
      'Total Gross Sales (UGX)',
      'Output VAT (18%) (UGX)',
      'Purchases per EFRIS (UGX)',
      'Purchases per Return (UGX)',
      'Purchases Variance (UGX)',
      'Standard Taxable Purchases (UGX)',
      'Input VAT Incurred (UGX)',
      'Disallowed Input VAT (Sec 28) (UGX)',
      'Allowable Input VAT (UGX)',
      'Value Addition (Margin) (UGX)',
      'Gross Margin %',
      'Net VAT Position (Payable / Credit) (UGX)',
      'WHT VAT 6% (UGX)',
      'Net Paid / Carried Forward (UGX)',
      'Audit Risk Classification',
      'Audit Flags & Remarks'
    ]
  ];

  // 2. Add Monthly Data Rows
  records.forEach(r => {
    rows.push([
      r.month,
      r.salesEfris,
      r.salesReturn,
      r.salesVariance,
      r.standardRatedSales,
      r.zeroRatedSales,
      r.exemptSales,
      r.grossSales,
      r.outputVat,
      r.purchasesEfris,
      r.purchasesReturn,
      r.purchasesVariance,
      r.standardRatedPurchases,
      r.inputVatIncurred,
      r.disallowedInputVat,
      r.allowableInputVat,
      r.valueAddition,
      `${r.marginPercentage.toFixed(2)}%`,
      r.netVatPosition,
      r.withholdingVatDeducted,
      r.vatPaidOrRefundable,
      r.riskLevel,
      r.auditFlags.join('; ') + (r.auditRemarks ? ` | ${r.auditRemarks}` : '')
    ]);
  });

  // 3. Add Annual Totals Row
  rows.push([
    'ANNUAL TOTALS / BENCHMARK',
    summary.totalSalesEfris,
    summary.totalGrossSales,
    summary.totalSalesVariance,
    summary.totalStandardRatedSales,
    summary.totalZeroRatedSales,
    summary.totalExemptSales,
    summary.totalGrossSales,
    summary.totalOutputVat,
    summary.totalPurchasesEfris,
    summary.totalGrossPurchases,
    summary.totalPurchasesVariance,
    summary.totalStandardRatedPurchases,
    summary.totalInputVatIncurred,
    summary.totalDisallowedInputVat,
    summary.totalAllowableInputVat,
    summary.totalValueAddition,
    `${summary.averageMarginPercentage.toFixed(2)}%`,
    summary.netFiscalPosition,
    summary.totalWhtVat,
    summary.netFiscalPosition - summary.totalWhtVat,
    summary.flaggedMonthsCount > 0 ? 'HIGH RISK' : 'LOW RISK',
    `Flagged Months: ${summary.flaggedMonthsCount} of ${summary.monthsCount}; Negative Margin: ${summary.negativeMarginMonthsCount}`
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet(rows);

  // Set column widths for readability
  worksheet['!cols'] = [
    { wch: 16 }, // Month
    { wch: 22 }, // Sales EFRIS
    { wch: 22 }, // Sales Return
    { wch: 20 }, // Sales Variance
    { wch: 24 }, // Std Sales
    { wch: 20 }, // Zero Sales
    { wch: 18 }, // Exempt Sales
    { wch: 22 }, // Gross Sales
    { wch: 20 }, // Output VAT
    { wch: 22 }, // Purchases EFRIS
    { wch: 22 }, // Purchases Return
    { wch: 20 }, // Purchases Variance
    { wch: 24 }, // Std Purchases
    { wch: 20 }, // Input VAT Incurred
    { wch: 24 }, // Disallowed Input
    { wch: 22 }, // Allowable Input
    { wch: 24 }, // Value Addition
    { wch: 16 }, // Margin %
    { wch: 26 }, // Net VAT Position
    { wch: 18 }, // WHT VAT
    { wch: 24 }, // Net Paid
    { wch: 24 }, // Risk
    { wch: 45 }  // Remarks
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sales & Purchases Analysis');

  const fileName = `URA_VAT_Sales_Purchases_Analysis_${profile.taxpayerTin}_${Date.now()}.xlsx`;
  XLSX.writeFile(workbook, fileName);
}

export function exportSalesPurchaseToCsv(
  records: MonthlySalesPurchaseRecord[],
  summary: SalesPurchaseAnalysisSummary,
  profile: TaxpayerProfile
) {
  const headers = [
    'Month',
    'Sales_EFRIS_UGX',
    'Sales_Return_UGX',
    'Sales_Variance_UGX',
    'Standard_Rated_Sales_UGX',
    'Zero_Rated_Sales_UGX',
    'Exempt_Sales_UGX',
    'Gross_Sales_UGX',
    'Output_VAT_18pct_UGX',
    'Purchases_EFRIS_UGX',
    'Purchases_Return_UGX',
    'Purchases_Variance_UGX',
    'Standard_Rated_Purchases_UGX',
    'Input_VAT_Incurred_UGX',
    'Disallowed_Input_VAT_UGX',
    'Allowable_Input_VAT_UGX',
    'Value_Addition_UGX',
    'Gross_Margin_Pct',
    'Net_VAT_Position_UGX',
    'WHT_VAT_6pct_UGX',
    'Risk_Level',
    'Audit_Flags',
    'Audit_Remarks'
  ];

  const lines: string[] = [];
  lines.push(`# URA Domestic Taxes Department - Sales & Purchases Analysis Schedule`);
  lines.push(`# Taxpayer: ${profile.taxpayerName} | TIN: ${profile.taxpayerTin} | FY: ${profile.financialYear}`);
  lines.push(headers.join(','));

  records.forEach(r => {
    const row = [
      `"${r.month}"`,
      r.salesEfris,
      r.salesReturn,
      r.salesVariance,
      r.standardRatedSales,
      r.zeroRatedSales,
      r.exemptSales,
      r.grossSales,
      r.outputVat,
      r.purchasesEfris,
      r.purchasesReturn,
      r.purchasesVariance,
      r.standardRatedPurchases,
      r.inputVatIncurred,
      r.disallowedInputVat,
      r.allowableInputVat,
      r.valueAddition,
      r.marginPercentage.toFixed(2),
      r.netVatPosition,
      r.withholdingVatDeducted,
      `"${r.riskLevel}"`,
      `"${r.auditFlags.join('; ')}"`,
      `"${(r.auditRemarks || '').replace(/"/g, '""')}"`
    ];
    lines.push(row.join(','));
  });

  // Totals line
  const totalsRow = [
    '"TOTALS"',
    summary.totalSalesEfris,
    summary.totalGrossSales,
    summary.totalSalesVariance,
    summary.totalStandardRatedSales,
    summary.totalZeroRatedSales,
    summary.totalExemptSales,
    summary.totalGrossSales,
    summary.totalOutputVat,
    summary.totalPurchasesEfris,
    summary.totalGrossPurchases,
    summary.totalPurchasesVariance,
    summary.totalStandardRatedPurchases,
    summary.totalInputVatIncurred,
    summary.totalDisallowedInputVat,
    summary.totalAllowableInputVat,
    summary.totalValueAddition,
    summary.averageMarginPercentage.toFixed(2),
    summary.netFiscalPosition,
    summary.totalWhtVat,
    `"${summary.flaggedMonthsCount > 0 ? 'HIGH RISK' : 'LOW RISK'}"`,
    `"${summary.flaggedMonthsCount} Flagged Months"`,
    '""'
  ];
  lines.push(totalsRow.join(','));

  const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(lines.join('\n'));
  const link = document.createElement('a');
  link.setAttribute('href', csvContent);
  link.setAttribute('download', `URA_VAT_Sales_Purchases_${profile.taxpayerTin}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
